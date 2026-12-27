package httpserver

import (
	"RPG-manager/backend/internal/domain"

	"github.com/gin-gonic/gin"
)

func (a *API) createNPC(c *gin.Context) {
	var in domain.CharacterInput
	id := c.Param("id")
	if !validID(id) || c.ShouldBindJSON(&in) != nil || !validCharacterInputIDs(in) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	saved, err := a.characters.CreateNPC(c.Request.Context(), id, in)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.JSON(201, saved)
}

func (a *API) convertNPC(c *gin.Context) {
	var in struct {
		CharacterID string `json:"characterId" binding:"required,uuid"`
		Revision    int64  `json:"expectedRevision" binding:"required,gt=0"`
	}
	id := c.Param("id")
	if !validID(id) || c.ShouldBindJSON(&in) != nil {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	p := principal(c)
	saved, err := a.characters.ConvertNPC(c.Request.Context(), id, in.CharacterID, in.Revision, p.Can("sheets"), p.Can("linked"))
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.JSON(200, saved)
}
