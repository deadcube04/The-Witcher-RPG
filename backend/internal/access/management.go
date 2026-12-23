package access

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"path"
	"slices"
	"strings"

	"github.com/coreos/go-oidc/v3/oidc"
	"golang.org/x/oauth2"
	"golang.org/x/oauth2/clientcredentials"
	"gorm.io/gorm"
)

func (s *Service) manage(ctx context.Context, method, suffix string, body, out any) (string, error) {
	cfg := clientcredentials.Config{ClientID: "nexus-provision", ClientSecret: s.management, TokenURL: s.oauth.Endpoint.TokenURL, AuthStyle: oauth2.AuthStyleInHeader}
	data, err := json.Marshal(body)
	if err != nil {
		return "", err
	}
	base := strings.Replace(s.transportIssuer(), "/realms/", "/admin/realms/", 1) + "/users"
	req, err := http.NewRequestWithContext(ctx, method, base+suffix, bytes.NewReader(data))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := cfg.Client(oidc.ClientContext(ctx, s.http)).Do(req)
	if err != nil {
		return "", ErrUnavailable
	}
	data, err = io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if closeErr := res.Body.Close(); closeErr != nil {
		return "", closeErr
	}
	if err != nil {
		return "", err
	}
	if res.StatusCode == 409 {
		return "", ErrConflict
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		return "", ErrUnavailable
	}
	if out != nil {
		if err = json.Unmarshal(data, out); err != nil {
			return "", err
		}
	}
	return path.Base(res.Header.Get("Location")), nil
}
func (s *Service) hasOTP(ctx context.Context, sub string) (bool, error) {
	var list []struct{ Type string }
	if _, err := s.manage(ctx, "GET", "/"+sub+"/credentials", nil, &list); err != nil {
		return false, err
	}
	for _, v := range list {
		if v.Type == "otp" {
			return true, nil
		}
	}
	return false, nil
}

func (s *Service) passwordOnly(ctx context.Context, sub string) error {
	remote := "/" + sub
	var profile struct{ RequiredActions []string }
	if _, err := s.manage(ctx, "GET", remote, nil, &profile); err != nil {
		return err
	}
	actions := make([]string, 0, len(profile.RequiredActions))
	for _, action := range profile.RequiredActions {
		if action != "CONFIGURE_TOTP" {
			actions = append(actions, action)
		}
	}
	if _, err := s.manage(ctx, "PUT", remote, map[string]any{"requiredActions": actions}, nil); err != nil {
		return err
	}
	var credentials []struct{ ID, Type string }
	if _, err := s.manage(ctx, "GET", remote+"/credentials", nil, &credentials); err != nil {
		return err
	}
	for _, credential := range credentials {
		if credential.Type == "otp" {
			if _, err := s.manage(ctx, "DELETE", remote+"/credentials/"+credential.ID, nil, nil); err != nil {
				return err
			}
		}
	}
	return nil
}

type Input struct {
	Name     string `json:"name" binding:"required,max=160"`
	Username string `json:"username" binding:"required,min=2,max=40"`
	Email    string `json:"email" binding:"omitempty,email,max=255"`
	Status   string `json:"status" binding:"required,oneof=ACTIVE INACTIVE SUSPENDED"`
	Role     string `json:"role" binding:"required,oneof=ADMIN USER"`
}

// Patch distinguishes omitted fields from an explicit removal of the email.
type Patch struct {
	Name     *string `json:"name" binding:"omitempty,min=1,max=160"`
	Username *string `json:"username" binding:"omitempty,min=2,max=40"`
	Email    *string `json:"email" binding:"omitzero,email,max=255"`
	Status   *string `json:"status" binding:"omitempty,oneof=ACTIVE INACTIVE SUSPENDED"`
	Role     *string `json:"role" binding:"omitempty,oneof=ADMIN USER"`
}

func (p Patch) apply(u User) Input {
	i := Input{Name: u.Name, Username: u.Username, Email: u.Email, Status: u.Status, Role: u.Role}
	if p.Name != nil {
		i.Name = *p.Name
	}
	if p.Username != nil {
		i.Username = *p.Username
	}
	if p.Email != nil {
		i.Email = *p.Email
	}
	if p.Status != nil {
		i.Status = *p.Status
	}
	if p.Role != nil {
		i.Role = *p.Role
	}
	return i
}

func (i Input) profile() map[string]any {
	return map[string]any{"username": i.Username, "email": i.Email, "enabled": i.Status == "ACTIVE"}
}
func temporary(secret string) map[string]any {
	return map[string]any{"type": "password", "temporary": true, "value": secret}
}

var ErrConflict = errors.New("account conflict")

func (s *Service) Users(ctx context.Context, id string) ([]User, error) {
	list := []User{}
	err := s.repo.db.WithContext(ctx).Raw(users+"AND (?='' OR u.id=CAST(NULLIF(?,'') AS uuid)) ORDER BY u.display_name", id, id).Scan(&list).Error
	return list, err
}
func (s *Service) Create(ctx context.Context, actor, existing string, i Input) (string, error) {
	secret := rand.Text() + "7a!"
	profile := i.profile()
	profile["credentials"] = []any{temporary(secret)}
	actions := []string{"UPDATE_PASSWORD"}
	if i.Role == "ADMIN" {
		actions = append(actions, "CONFIGURE_TOTP")
	}
	profile["requiredActions"] = actions
	sub, err := s.manage(ctx, "POST", "", profile, nil)
	if err != nil {
		return "", err
	}
	if sub == "." || sub == "/" {
		return "", ErrUnavailable
	}
	err = s.repo.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		id := existing
		if id == "" {
			if err := tx.Raw(`INSERT INTO public.users(display_name,username,email,role,status,auth_provider) VALUES(?,?,NULLIF(?,''),?,?,'KEYCLOAK') RETURNING id`, i.Name, i.Username, i.Email, i.Role, i.Status).Scan(&id).Error; err != nil {
				return err
			}
		}
		if err := tx.Exec("INSERT INTO public.user_identities(user_id,issuer,subject) VALUES(?,?,?)", id, s.issuer, sub).Error; err != nil {
			return err
		}
		if err := tx.Exec("UPDATE public.users SET auth_provider='KEYCLOAK' WHERE id=?", id).Error; err != nil {
			return err
		}
		return audit(tx, actor, "provision", id)
	})
	if err != nil {
		_, cleanup := s.manage(ctx, "DELETE", "/"+sub, nil, nil)
		return "", errors.Join(err, cleanup)
	}
	return secret, nil
}

func (s *Service) Change(ctx context.Context, actor, id, action string, patch Patch) (string, error) {
	var secret string
	err := s.repo.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(78415299)").Error; err != nil {
			return err
		}
		var u User
		if err := tx.Raw(users+"AND u.id=? FOR UPDATE OF u", id).Scan(&u).Error; err != nil {
			return err
		}
		if u.Subject == "" {
			return ErrDenied
		}
		remote := "/" + u.Subject
		revoke := true
		switch action {
		case "update":
			i := patch.apply(u)
			if u.Role == "ADMIN" && u.Status == "ACTIVE" && (i.Role != "ADMIN" || i.Status != "ACTIVE") {
				var other bool
				if err := tx.Raw("SELECT EXISTS(SELECT FROM public.users WHERE role='ADMIN' AND status='ACTIVE' AND deleted_at IS NULL AND id<>?)", id).Scan(&other).Error; err != nil {
					return err
				}
				if !other {
					return ErrConflict
				}
			}
			profile := i.profile()
			if i.Role == "ADMIN" && u.Role != "ADMIN" {
				has, err := s.hasOTP(ctx, u.Subject)
				if err != nil {
					return err
				}
				if !has {
					var current struct{ RequiredActions []string }
					if _, err = s.manage(ctx, "GET", remote, nil, &current); err != nil {
						return err
					}
					profile["requiredActions"] = append(current.RequiredActions, "CONFIGURE_TOTP")
				}
			}
			revoke = i.Role != u.Role || i.Status != u.Status
			if err := tx.Exec("UPDATE public.users SET username=?,display_name=?,email=NULLIF(?,''),role=?,status=? WHERE id=?", i.Username, i.Name, i.Email, i.Role, i.Status, id).Error; err != nil {
				return err
			}
			if _, err := s.manage(ctx, "PUT", remote, profile, nil); err != nil {
				return err
			}
			if i.Role == "USER" && u.Role == "ADMIN" {
				if err := s.passwordOnly(ctx, u.Subject); err != nil {
					return err
				}
			}
			action = "update:" + i.Role + ":" + i.Status
		case "reset-credential":
			secret = rand.Text() + "7a!"
			if _, err := s.manage(ctx, "PUT", remote+"/reset-password", temporary(secret), nil); err != nil {
				return err
			}
		case "revoke-sessions":
		default:
			return ErrDenied
		}
		if revoke {
			if _, err := s.manage(ctx, "POST", remote+"/logout", nil, nil); err != nil {
				return err
			}
			if err := tx.Exec("UPDATE public.auth_sessions SET revoked_at=now(),tokens='' WHERE user_id=? AND revoked_at IS NULL", id).Error; err != nil {
				return err
			}
		}
		return audit(tx, actor, action, id)
	})
	return secret, err
}

// Finalize verifies each immutable binding and the provider credentials without
// redeeming anyone's temporary password or enrolling their second factor.
func (s *Service) Finalize(ctx context.Context) error {
	return s.repo.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var accounts []struct {
			ID, Username, Role, Status, Issuer, Subject, Provider string
			SignedIn                                              bool
		}
		if err := tx.Raw(`SELECT u.id,u.username,u.role,u.status,u.auth_provider AS provider,i.issuer,i.subject,
 EXISTS(SELECT FROM public.audit_logs l WHERE l.event='login' AND l.actor=u.id) AS signed_in
 FROM public.users u LEFT JOIN public.user_identities i ON i.user_id=u.id
 WHERE u.password_hash IS NOT NULL FOR UPDATE OF u`).Scan(&accounts).Error; err != nil {
			return err
		}
		for _, u := range accounts {
			if u.Issuer != s.issuer || u.Subject == "" || u.Provider != "KEYCLOAK" || u.Status != "ACTIVE" {
				return ErrDenied
			}
			var remote struct {
				ID, Username    string
				Enabled         bool
				RequiredActions []string
			}
			path := "/" + u.Subject
			if _, err := s.manage(ctx, "GET", path, nil, &remote); err != nil {
				return err
			}
			if !remote.Enabled || remote.ID != u.Subject || !strings.EqualFold(remote.Username, u.Username) {
				return ErrDenied
			}
			var credentials []struct{ Type string }
			if _, err := s.manage(ctx, "GET", path+"/credentials", nil, &credentials); err != nil {
				return err
			}
			var password, otp bool
			for _, credential := range credentials {
				switch credential.Type {
				case "password":
					password = true
				case "otp":
					otp = true
				}
			}
			if !password || (!u.SignedIn && !slices.Contains(remote.RequiredActions, "UPDATE_PASSWORD")) ||
				(u.Role == "ADMIN" && !otp && !slices.Contains(remote.RequiredActions, "CONFIGURE_TOTP")) {
				return ErrDenied
			}
			if err := tx.Exec("UPDATE public.users SET password_hash=NULL WHERE id=?", u.ID).Error; err != nil {
				return err
			}
			if err := audit(tx, "", "provision.finalize", u.ID); err != nil {
				return err
			}
		}
		return nil
	})
}
