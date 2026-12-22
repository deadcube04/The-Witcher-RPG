package httpserver

import (
	"RPG-manager/backend/internal/access"
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/goccy/go-yaml"

	"RPG-manager/backend/internal/observability"
)

func swaggerRouter(t *testing.T) *gin.Engine {
	t.Helper()
	h, err := New(Dependencies{
		Session: func(context.Context, string) (access.Principal, error) {
			return access.Principal{User: access.User{Role: "ADMIN"}}, nil
		}, Logger: slog.New(slog.DiscardHandler),
		Errors: observability.NewService(nil),
	}, []string{"http://localhost:5173"})
	if err != nil {
		t.Fatal(err)
	}
	r, ok := h.(*gin.Engine)
	if !ok {
		t.Fatal("expected Gin router")
	}
	return r
}

func TestSwaggerUI(t *testing.T) {
	r := swaggerRouter(t)
	for _, path := range []string{"/swagger/", "/swagger/swagger-ui.css", "/swagger/swagger-ui-bundle.js", "/swagger/swagger-ui-standalone-preset.js", "/openapi.yaml"} {
		t.Run(path, func(t *testing.T) {
			w := httptest.NewRecorder()
			r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "http://127.0.0.1:8080"+path, nil))
			if w.Code != http.StatusOK || w.Body.Len() == 0 {
				t.Fatalf("HTTP %d, %d bytes", w.Code, w.Body.Len())
			}
			switch path {
			case "/swagger/":
				if !strings.Contains(w.Body.String(), "SwaggerUIBundle") || !strings.Contains(w.Body.String(), "/openapi.yaml") {
					t.Error("Swagger UI must load the local spec")
				}
			case "/openapi.yaml":
				if w.Body.String() != openAPISpec {
					t.Error("unexpected OpenAPI document")
				}
			}
		})
	}
}

func TestOpenAPICoversRoutes(t *testing.T) {
	var doc struct {
		Paths map[string]map[string]any `yaml:"paths"`
	}
	if err := yaml.Unmarshal([]byte(openAPISpec), &doc); err != nil {
		t.Fatal(err)
	}
	for _, route := range swaggerRouter(t).Routes() {
		if route.Path == "/swagger/*asset" || route.Path == "/openapi.yaml" {
			continue
		}
		parts := strings.Split(route.Path, "/")
		for i, part := range parts {
			if name, ok := strings.CutPrefix(strings.Replace(part, "*", ":", 1), ":"); ok {
				parts[i] = "{" + name + "}"
			}
		}
		path := strings.Join(parts, "/")
		method := strings.ToLower(route.Method)
		if doc.Paths[path][method] == nil {
			t.Errorf("undocumented route: %s %s", route.Method, path)
		}
		delete(doc.Paths[path], method)
	}
	for path, item := range doc.Paths {
		for key := range item {
			switch key {
			case "get", "post", "patch", "put", "delete", "head", "options", "trace":
				t.Errorf("unregistered operation: %s %s", key, path)
			}
		}
	}
}

func TestSwaggerRequestOrigin(t *testing.T) {
	r := gin.New()
	r.Use(localRequest(map[string]bool{"http://localhost:5173": true}))
	r.POST("/test", func(c *gin.Context) { c.Status(http.StatusNoContent) })
	for origin, want := range map[string]int{
		"http://127.0.0.1:8123": http.StatusNoContent,
		"http://localhost:5173": http.StatusNoContent,
		"http://127.0.0.1:8124": http.StatusForbidden,
		"https://example.org":   http.StatusForbidden,
	} {
		req := httptest.NewRequest(http.MethodPost, "http://127.0.0.1:8123/test", nil)
		req.Header.Set("Origin", origin)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != want {
			t.Errorf("origin %s: got %d, want %d", origin, w.Code, want)
		}
	}
}
