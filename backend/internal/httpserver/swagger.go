package httpserver

import (
	_ "embed"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/swaggest/swgui"
	"github.com/swaggest/swgui/v5emb"
)

//go:embed openapi.yaml
var openAPISpec string

func registerSwagger(r *gin.Engine) {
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
	r.GET("/swagger/*asset", gin.WrapH(ui))
}
