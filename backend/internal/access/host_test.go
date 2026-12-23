package access

import (
	"strings"
	"testing"
)

func TestHostIssuer(t *testing.T) {
	const public = "https://nexus.example.ts.net"
	t.Setenv("NEXUS_ORIGIN", public)
	t.Setenv("KC_ORIGIN", public)
	t.Setenv("SESSION_KEY", strings.Repeat("01", 32))
	t.Setenv("OIDC_SECRET", strings.Repeat("a", 32))
	t.Setenv("MANAGEMENT_SECRET", strings.Repeat("b", 32))
	t.Setenv("KC_INTERNAL_ORIGIN", "http://localhost:8180")
	if _, err := New(t.Context(), nil); err == nil {
		t.Fatal("accepted dev transport")
	}
	t.Setenv("KC_INTERNAL_ORIGIN", "http://keycloak:8080")
	s, err := New(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if s.issuer != public+"/realms/rpg-manager" || !strings.HasPrefix(s.oauth.Endpoint.AuthURL, s.issuer+"/") || !strings.HasPrefix(s.oauth.Endpoint.TokenURL, "http://keycloak:8080/realms/rpg-manager/") {
		t.Fatal("incorrect OIDC routing")
	}
}
