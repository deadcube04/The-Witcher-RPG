package access

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"
)

const client = "rpg-manager-api"

var ErrDenied = errors.New("access denied")
var ErrExpired = errors.New("invalid session")
var ErrUnavailable = errors.New("identity provider unavailable")

type Service struct {
	repo                       *Repository
	issuer, origin, management string
	internalIssuer             string
	oauth                      oauth2.Config
	keys                       oidc.KeySet
	seal                       cipher.AEAD
	http                       *http.Client
}

func ValidOrigin(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Hostname() != "" && u.User == nil && raw == u.Scheme+"://"+u.Host && (u.Scheme == "https" || u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1"))
}
func New(ctx context.Context, repo *Repository) (*Service, error) {
	origin, kc := os.Getenv("NEXUS_ORIGIN"), os.Getenv("KC_ORIGIN")
	key, err := hex.DecodeString(os.Getenv("SESSION_KEY"))
	secret, management := os.Getenv("OIDC_SECRET"), os.Getenv("MANAGEMENT_SECRET")
	if err != nil || len(key) != 32 || len(secret) < 32 || len(management) < 32 || !ValidOrigin(origin) || !ValidOrigin(kc) || (origin[:5] == "https" && kc[:5] != "https") {
		return nil, errors.New("invalid SSO configuration")
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	seal, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, err
	}
	h := &http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	issuer := kc + "/realms/rpg-manager"
	transport := kc
	if internal := os.Getenv("KC_INTERNAL_ORIGIN"); internal != "" {
		if internal != "http://keycloak:8080" || origin != kc || !strings.HasPrefix(kc, "https://") || !strings.HasSuffix(kc, ".ts.net") {
			return nil, errors.New("invalid private identity transport")
		}
		transport = internal
	}
	internalIssuer := transport + "/realms/rpg-manager"
	base := internalIssuer + "/protocol/openid-connect"
	return &Service{repo: repo, origin: origin, issuer: issuer, internalIssuer: internalIssuer, management: management, http: h, seal: seal,
		keys:  oidc.NewRemoteKeySet(oidc.ClientContext(ctx, h), base+"/certs"),
		oauth: oauth2.Config{ClientID: client, ClientSecret: secret, Scopes: []string{"openid"}, RedirectURL: origin + "/api/v1/auth/callback", Endpoint: oauth2.Endpoint{AuthURL: issuer + "/protocol/openid-connect/auth", TokenURL: base + "/token", AuthStyle: oauth2.AuthStyleInHeader}}}, nil
}

func (s *Service) transportIssuer() string {
	if s.internalIssuer != "" {
		return s.internalIssuer
	}
	return s.issuer
}

type flow struct {
	State, Nonce, Verifier string
	Until                  time.Time
}

func (s *Service) Login(ctx context.Context) (string, string, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", s.transportIssuer()+"/.well-known/openid-configuration", nil)
	if err != nil {
		return "", "", err
	}
	response, err := s.http.Do(req)
	if err != nil {
		return "", "", ErrUnavailable
	}
	var config struct{ Issuer string }
	err = json.NewDecoder(io.LimitReader(response.Body, 1<<20)).Decode(&config)
	if err = errors.Join(err, response.Body.Close()); err != nil || response.StatusCode != 200 || config.Issuer != s.issuer {
		return "", "", ErrUnavailable
	}
	return s.begin()
}
func (s *Service) begin() (string, string, error) {
	f := flow{rand.Text(), rand.Text(), oauth2.GenerateVerifier(), time.Now().Add(5 * time.Minute)}
	b, err := json.Marshal(f)
	if err != nil {
		return "", "", err
	}
	return s.oauth.AuthCodeURL(f.State, oidc.Nonce(f.Nonce), oauth2.S256ChallengeOption(f.Verifier)), base64.RawURLEncoding.EncodeToString(s.seal.Seal(nil, nil, b, []byte("flow"))), nil
}
func digest(raw string) []byte { h := sha256.Sum256([]byte(raw)); return h[:] }
func (s *Service) encrypt(t *oauth2.Token, id []byte) ([]byte, error) {
	b, err := json.Marshal(t)
	if err != nil {
		return nil, err
	}
	return s.seal.Seal(nil, nil, b, id), nil
}
func (s *Service) verify(ctx context.Context, raw string, logout bool) (*oidc.IDToken, error) {
	cfg := &oidc.Config{ClientID: client, SupportedSigningAlgs: []string{oidc.RS256}, SkipExpiryCheck: logout}
	return oidc.NewVerifier(s.issuer, s.keys, cfg).Verify(oidc.ClientContext(ctx, s.http), raw)
}
func (s *Service) Callback(ctx context.Context, cookie, state, code, issuer string) (string, error) {
	data, err := base64.RawURLEncoding.DecodeString(cookie)
	if err != nil {
		return "", ErrDenied
	}
	plain, err := s.seal.Open(nil, nil, data, []byte("flow"))
	if err != nil {
		return "", ErrDenied
	}
	var f flow
	if json.Unmarshal(plain, &f) != nil || f.State != state || code == "" || time.Now().After(f.Until) || issuer != s.issuer {
		return "", ErrDenied
	}
	t, err := s.oauth.Exchange(oidc.ClientContext(ctx, s.http), code, oauth2.VerifierOption(f.Verifier))
	if err != nil {
		return "", ErrUnavailable
	}
	raw, _ := t.Extra("id_token").(string)
	id, err := s.verify(ctx, raw, false)
	if err != nil || id.Subject == "" || id.Nonce != f.Nonce || id.IssuedAt.IsZero() || id.IssuedAt.After(time.Now().Add(time.Minute)) || t.RefreshToken == "" || t.Expiry.IsZero() {
		return "", ErrDenied
	}
	var claims struct{ Sid, Azp string }
	if id.Claims(&claims) != nil || claims.Sid == "" || claims.Azp != client || id.AccessTokenHash != "" && id.VerifyAccessToken(t.AccessToken) != nil {
		return "", ErrDenied
	}
	u, err := s.repo.Identity(ctx, s.issuer, id.Subject)
	if err != nil {
		return "", err
	}
	if u.Role == "ADMIN" {
		ok, err := s.hasOTP(ctx, id.Subject)
		if err != nil {
			return "", err
		}
		if !ok {
			return "", ErrDenied
		}
	}
	key := rand.Text() + rand.Text()
	encrypted, err := s.encrypt(t, digest(key))
	if err != nil {
		return "", err
	}
	return key, s.repo.Start(ctx, u, digest(key), claims.Sid, encrypted, t.Expiry)
}
func (s *Service) token(id, encrypted []byte) (*oauth2.Token, error) {
	b, err := s.seal.Open(nil, nil, encrypted, id)
	if err != nil {
		return nil, err
	}
	var t oauth2.Token
	if err = json.Unmarshal(b, &t); err != nil {
		return nil, err
	}
	return &t, nil
}
func (s *Service) Session(ctx context.Context, key string) (Principal, error) {
	if key == "" {
		return Principal{}, ErrExpired
	}
	return s.repo.Session(ctx, digest(key), func(row *session) error {
		t, err := s.token(row.Digest, row.Tokens)
		if err != nil {
			return err
		}
		t.Expiry = time.Unix(1, 0)
		next, err := s.oauth.TokenSource(oidc.ClientContext(ctx, s.http), t).Token()
		if err != nil {
			var bad *oauth2.RetrieveError
			if errors.As(err, &bad) && bad.ErrorCode == "invalid_grant" {
				return ErrExpired
			}
			return ErrUnavailable
		}
		if next.RefreshToken == "" || next.Expiry.IsZero() {
			return ErrExpired
		}
		row.RefreshAt = next.Expiry
		row.Tokens, err = s.encrypt(next, row.Digest)
		return err
	})
}
func (s *Service) Logout(ctx context.Context, key string) error {
	row, err := s.repo.End(ctx, digest(key))
	if err != nil {
		return err
	}
	t, err := s.token(row.Digest, row.Tokens)
	if err != nil {
		return err
	}
	form := url.Values{"client_id": {client}, "client_secret": {s.oauth.ClientSecret}, "refresh_token": {t.RefreshToken}}
	req, err := http.NewRequestWithContext(ctx, "POST", s.transportIssuer()+"/protocol/openid-connect/logout", strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	res, err := s.http.Do(req)
	if err != nil {
		return ErrUnavailable
	}
	if err = res.Body.Close(); err != nil {
		return err
	}
	if res.StatusCode >= 300 {
		return ErrUnavailable
	}
	return nil
}
func (s *Service) Backchannel(ctx context.Context, raw string) error {
	id, err := s.verify(ctx, raw, true)
	if err != nil {
		return ErrDenied
	}
	var c struct {
		Sid, Jti string
		Nonce    json.RawMessage
		Events   map[string]json.RawMessage
	}
	if id.Claims(&c) != nil || c.Jti == "" || c.Nonce != nil || c.Sid == "" && id.Subject == "" || time.Since(id.IssuedAt) > 5*time.Minute || time.Until(id.IssuedAt) > time.Minute || !id.Expiry.IsZero() && time.Now().After(id.Expiry) {
		return ErrDenied
	}
	var event map[string]json.RawMessage
	if json.Unmarshal(c.Events["http://schemas.openid.net/event/backchannel-logout"], &event) != nil || event == nil {
		return ErrDenied
	}
	return s.repo.Backchannel(ctx, c.Jti, c.Sid, s.issuer, id.Subject)
}
