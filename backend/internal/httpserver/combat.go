package httpserver

import (
	"RPG-manager/backend/internal/access"
	"RPG-manager/backend/internal/combat"
	"context"
	"time"

	"github.com/gin-gonic/gin"
)

func (a *API) registerCombat(v *gin.RouterGroup) {
	v.GET("/combats/active", func(c *gin.Context) {
		s, err := a.scoped(c, access.Scope{}).combat.Active(c.Request.Context())
		a.combatReply(c, 200, gin.H{"scene": s}, err)
	})
	group := v.Group("", func(c *gin.Context) {
		if !validID(c.Param("id")) {
			writeError(c, 400, "INVALID_REQUEST")
			c.Abort()
			return
		}
		ctx, cancel := context.WithTimeout(c.Request.Context(), 24*time.Second)
		defer cancel()
		c.Request = c.Request.WithContext(ctx)
		c.Next()
	})
	group.GET("/campaigns/:id/combats", func(c *gin.Context) {
		var in struct {
			Cursor string `form:"cursor"`
			Limit  int    `form:"limit"`
		}
		if c.ShouldBindQuery(&in) != nil || in.Limit < 0 || in.Limit > 100 {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		if in.Limit == 0 {
			in.Limit = 30
		}
		out, err := a.scoped(c, access.Scope{}).combat.List(c.Request.Context(), c.Param("id"), in.Cursor, in.Limit)
		a.combatReply(c, 200, out, err)
	})
	group.POST("/campaigns/:id/combats", func(c *gin.Context) {
		var in combat.StartInput
		if c.ShouldBindJSON(&in) != nil {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		out, err := a.scoped(c, access.Scope{}).combat.Start(c.Request.Context(), c.Param("id"), in)
		a.combatReply(c, 201, out, err)
	})
	scenes := group.Group("/combats/:id")
	scenes.GET("", func(c *gin.Context) {
		out, err := a.scoped(c, access.Scope{}).combat.Get(c.Request.Context(), c.Param("id"))
		a.combatReply(c, 200, out, err)
	})
	scenes.GET("/effects", func(c *gin.Context) {
		out, err := a.scoped(c, access.Scope{}).combat.Effects(c.Request.Context(), c.Param("id"))
		a.combatReply(c, 200, out, err)
	})
	scenes.GET("/events", func(c *gin.Context) {
		var f combat.Filter
		if c.ShouldBindQuery(&f) != nil || f.Before < 0 || f.Limit < 0 || f.Limit > 100 || f.AuthorID != "" && !validID(f.AuthorID) || f.TargetID != "" && !validID(f.TargetID) {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		if f.Limit == 0 {
			f.Limit = 30
		}
		out, err := a.scoped(c, access.Scope{}).combat.History(c.Request.Context(), c.Param("id"), f)
		a.combatReply(c, 200, out, err)
	})
	scenes.POST("/preview", a.combatCommand(true))
	scenes.POST("/commands", a.combatCommand(false))
	scenes.GET("/changes", a.combatChanges)
}
func (a *API) combatCommand(preview bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		var in combat.Command
		if c.ShouldBindJSON(&in) != nil || in.ExpectedRevision < 1 || in.ExpectedSheets == nil || len(in.Payload) == 0 {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		if preview {
			out, err := a.scoped(c, access.Scope{}).combat.Preview(c.Request.Context(), c.Param("id"), in)
			a.combatReply(c, 200, out, err)
			return
		}
		out, err := a.scoped(c, access.Scope{}).combat.Execute(c.Request.Context(), c.Param("id"), in)
		a.combatReply(c, 200, out, err)
	}
}
func (a *API) combatReply(c *gin.Context, status int, out any, err error) {
	if err != nil {
		a.failure(c, err, "COMBAT_NOT_FOUND")
		return
	}
	c.JSON(status, out)
}
