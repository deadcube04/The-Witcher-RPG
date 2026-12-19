package httpserver

import (
	"io/fs"
	"net/http"
	"path"
	"strings"
)

func serveTableUI(w http.ResponseWriter, r *http.Request, assets fs.FS) {
	name := strings.TrimPrefix(r.URL.Path, "/")
	if path.Ext(name) == "" {
		name = "index.html"
	}
	switch strings.ToLower(path.Ext(name)) {
	case ".html":
		if name != "index.html" {
			http.NotFound(w, r)
			return
		}
	case ".js", ".css", ".woff", ".woff2", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif", ".ico", ".gif", ".ttf":
	default:
		http.NotFound(w, r)
		return
	}
	if !fs.ValidPath(name) {
		http.NotFound(w, r)
		return
	}
	http.ServeFileFS(w, r, assets, name)
}
