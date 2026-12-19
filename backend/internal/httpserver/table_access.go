package httpserver

import (
	"crypto/sha256"
	"crypto/subtle"
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// The table listener is a separate trust boundary. Never pass its credentials
// through the local logging, capture or CORS middleware.
func TableHandler(api http.Handler, assets fs.FS, addr, password string) http.Handler {
	digest := sha256.Sum256([]byte(password))
	host := strings.TrimSuffix(addr, ":443")
	origin := "https://" + host
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
		if r.TLS == nil || (r.Host != host && r.Host != addr) || r.URL.RawPath != "" || path.Clean(r.URL.Path) != r.URL.Path || strings.ContainsAny(r.URL.Path, "\\:") {
			http.Error(w, "Acesso negado", http.StatusForbidden)
			return
		}
		read := r.Method == http.MethodGet || r.Method == http.MethodHead
		from := r.Header.Get("Origin")
		if len(r.Header.Values("Origin")) > 1 || from != origin && (!read || from != "") || r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			http.Error(w, "Origem inválida", http.StatusForbidden)
			return
		}
		user, secret, ok := r.BasicAuth()
		actual := sha256.Sum256([]byte(secret))
		if !ok || user != "mestre" || subtle.ConstantTimeCompare(digest[:], actual[:]) != 1 {
			w.Header().Set("WWW-Authenticate", `Basic realm="Nexus", charset="UTF-8"`)
			http.Error(w, "Acesso restrito", http.StatusUnauthorized)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			if !tableRoute(r.URL.Path, read, r.Method) {
				http.NotFound(w, r)
				return
			}
			local := r.Clone(r.Context())
			local.Header.Del("Authorization")
			local.Header.Del("Origin")
			local.Header.Del("Cookie")
			local.Host = "127.0.0.1:443"
			api.ServeHTTP(w, local)
			return
		}
		if !read || strings.HasPrefix(r.URL.Path, "/admin") {
			http.NotFound(w, r)
			return
		}
		serveTableUI(w, r, assets)
	})
}
func tableRoute(p string, read bool, method string) bool {
	route, ok := strings.CutPrefix(p, "/api/v1/")
	if !ok {
		return false
	}
	parts := strings.Split(route, "/")
	switch parts[0] {
	case "me", "rpg-systems", "ordem":
		return read
	case "campaigns":
		return read || method == "POST" && len(parts) == 3 && parts[2] == "combats"
	case "combats":
		return read || method == "POST"
	case "character-sheets":
		return read || method == "PATCH" && len(parts) == 2
	}
	return false
}
