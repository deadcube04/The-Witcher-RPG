package httpserver

import (
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestHostBoundary(t *testing.T) {
	t.Setenv("KC_INTERNAL_ORIGIN", "http://keycloak:8080")
	t.Setenv("NEXUS_ORIGIN", "https://nexus.example.ts.net")
	r := gin.New()
	r.Use(localRequest(map[string]bool{"https://nexus.example.ts.net": true}))
	for _, p := range []string{"/api/ready", "/api/v1/auth/backchannel-logout", "/api/data"} {
		r.GET(p, func(c *gin.Context) { c.Status(204) })
	}
	for _, tc := range []struct {
		host, path, origin string
		status             int
	}{
		{"nexus.example.ts.net", "/api/data", "", 204},
		{"localhost:8080", "/api/data", "", 400},
		{"api:8080", "/api/data", "", 400},
		{"nexus.example.ts.net", "/api/data", "http://localhost:5173", 403},
		{"api:8080", "/api/v1/auth/backchannel-logout", "", 204},
		{"127.0.0.1:8080", "/api/ready", "", 204},
	} {
		w := httptest.NewRecorder()
		q := httptest.NewRequest("GET", "http://"+tc.host+tc.path, nil)
		q.Header.Set("Origin", tc.origin)
		r.ServeHTTP(w, q)
		if w.Code != tc.status {
			t.Errorf("%+v got %d", tc, w.Code)
		}
	}
}
