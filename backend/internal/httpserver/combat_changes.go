package httpserver

import (
	"RPG-manager/backend/internal/access"
	"time"

	"github.com/gin-gonic/gin"
)

func (a *API) combatChanges(c *gin.Context) {
	ctx := c.Request.Context()
	tick := time.NewTicker(time.Second)
	defer tick.Stop()
	end := time.NewTimer(20 * time.Second)
	defer end.Stop()
	var sent int64
	for {
		key, _ := c.Cookie(cookieName)
		current, err := a.session(ctx, key)
		if err != nil || current.ID != principal(c).ID || !current.Can("combat") {
			return
		}
		v, err := a.scoped(c, access.Scope{}).combat.Changes(ctx, c.Param("id"))
		if err != nil {
			if sent == 0 && ctx.Err() == nil {
				a.failure(c, err, "COMBAT_NOT_FOUND")
			}
			return
		}
		if sent != v.Revision {
			if sent == 0 {
				c.Header("Cache-Control", "no-store")
				c.Header("X-Accel-Buffering", "no")
			}
			c.SSEvent("revision", v)
			c.Writer.Flush()
			sent = v.Revision
		}
		if v.Ended {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-end.C:
			return
		case <-tick.C:
		}
	}
}
