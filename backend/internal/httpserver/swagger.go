package httpserver

import (
	"crypto/rand"
	_ "embed"
	"fmt"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/swaggest/swgui"
	"github.com/swaggest/swgui/v5emb"
)

//go:embed openapi.yaml
var openAPISpec string

func registerSwagger(r *gin.RouterGroup) {
	const specPath = "/openapi.yaml"
	r.GET(specPath, func(c *gin.Context) {
		c.Data(http.StatusOK, "application/yaml; charset=utf-8", []byte(openAPISpec))
	})
	ui := v5emb.NewHandlerWithConfig(swgui.Config{
		Title:       "Nexus RPG",
		BasePath:    "/swagger/",
		SwaggerJSON: specPath,
		SettingsUI: map[string]string{
			"docExpansion":             `"none"`,
			"filter":                   "true",
			"defaultModelsExpandDepth": "0",
		},
	})
	r.GET("/swagger/*asset", func(c *gin.Context) {
		if c.Param("asset") != "/" {
			ui.ServeHTTP(c.Writer, c.Request)
			return
		}
		nonce := rand.Text()
		c.Header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'nonce-"+nonce+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
		c.Data(200, "text/html; charset=utf-8", []byte(fmt.Sprintf(`<!doctype html>
<html lang="pt-BR"><head><title>Nexus RPG</title><link rel="stylesheet" href="/swagger/swagger-ui.css"></head>
<body><div id="swagger-ui"></div><script src="/swagger/swagger-ui-bundle.js"></script>
<script nonce="%s">SwaggerUIBundle({url:"/openapi.yaml",dom_id:"#swagger-ui",docExpansion:"none",filter:true,validatorUrl:null,requestInterceptor(req){req.headers["X-Nexus"]="1";return req}})</script></body></html>`, nonce)))
	})
}
