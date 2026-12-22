package httpserver

import (
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// TLS boundary for the SPA and same-origin API. Authentication is exclusively OIDC.
func TableHandler(api http.Handler, assets fs.FS, addr string) http.Handler {
	host := strings.TrimSuffix(addr, ":443")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.TLS == nil || (r.Host != host && r.Host != addr) || path.Clean(r.URL.Path) != r.URL.Path || strings.ContainsAny(r.URL.Path, "\\:") {
			http.Error(w, "Acesso negado", http.StatusForbidden)
			return
		}
		w.Header().Set("Strict-Transport-Security", "max-age=31536000")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasPrefix(r.URL.Path, "/api/") {
			local := r.Clone(r.Context())
			local.Host = "127.0.0.1:443"
			api.ServeHTTP(w, local)
			return
		}
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' https: data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
		if r.Method != "GET" && r.Method != "HEAD" {
			http.NotFound(w, r)
			return
		}
		serveTableUI(w, r, assets)
	})
}
