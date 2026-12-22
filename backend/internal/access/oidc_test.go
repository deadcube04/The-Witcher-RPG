package access

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestDenyByDefault(t *testing.T) {
	admin := Principal{User: User{Role: "ADMIN"}}
	player := Principal{User: User{Role: "USER"}, Permissions: map[string]bool{"admin": true, "linked": true}}
	if admin.Can("unknown") || !admin.Can("admin") || player.Can("admin") || player.Can("combat") || !player.Can("linked") {
		t.Fatal("invalid policy")
	}
}
func TestFlowBindingAndOutage(t *testing.T) {
	kc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(503) }))
	defer kc.Close()
	t.Setenv("SESSION_KEY", strings.Repeat("01", 32))
	t.Setenv("KC_ORIGIN", kc.URL)
	t.Setenv("NEXUS_ORIGIN", "http://localhost:5173")
	t.Setenv("OIDC_SECRET", strings.Repeat("a", 32))
	t.Setenv("MANAGEMENT_SECRET", strings.Repeat("b", 32))
	ctx := context.Background()
	s, err := New(ctx, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, _, err = s.Login(ctx); !errors.Is(err, ErrUnavailable) {
		t.Fatal(err)
	}
	target, cookie, err := s.begin()
	if err != nil {
		t.Fatal(err)
	}
	u, err := url.Parse(target)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	if q.Get("code_challenge_method") != "S256" || q.Get("nonce") == "" || q.Get("state") == "" || q.Get("response_type") != "code" {
		t.Fatal("invalid authorization parameters")
	}
	if _, err = s.Callback(ctx, cookie, "wrong", "code", ""); !errors.Is(err, ErrDenied) {
		t.Fatal(err)
	}
	if _, err = s.Callback(ctx, cookie, q.Get("state"), "code", "https://other.example"); !errors.Is(err, ErrDenied) {
		t.Fatal(err)
	}
	if _, err = s.Callback(ctx, cookie, q.Get("state"), "code", s.issuer); !errors.Is(err, ErrUnavailable) {
		t.Fatal(err)
	}
	if _, err = s.Session(ctx, ""); !errors.Is(err, ErrExpired) {
		t.Fatal(err)
	}
}
