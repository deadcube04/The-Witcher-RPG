package httpserver

import "github.com/gin-gonic/gin"

func (a *API) advanceLevelUp(c *gin.Context) {
	if !principal(c).Can("master") {
		writeError(c, 403, "FORBIDDEN")
		return
	}
	var input struct {
		Kind             string `json:"kind"`
		ExpectedRevision int64  `json:"expectedRevision"`
	}
	if c.ShouldBindJSON(&input) != nil || input.ExpectedRevision < 1 || (input.Kind != "nex" && input.Kind != "level") {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	saved, err := a.characters.AdvanceAssisted(c.Request.Context(), c.Param("id"), input.Kind, input.ExpectedRevision)
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.JSON(200, saved)
}
func (a *API) listLevelUps(c *gin.Context) {
	out, err := a.characters.LevelUps(c.Request.Context(), c.Param("id"))
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.JSON(200, out)
}
func (a *API) completeLevelUp(c *gin.Context) {
	eventID := c.Param("eventId")
	if !validID(eventID) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	if err := a.characters.CompleteLevelUp(c.Request.Context(), c.Param("id"), eventID); err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.Status(204)
}

func (a *API) resolveLevelUp(c *gin.Context) {
	eventID := c.Param("eventId")
	var in struct {
		Index *int   `json:"index"`
		Value string `json:"value"`
	}
	if !validID(eventID) || c.ShouldBindJSON(&in) != nil || in.Index == nil || *in.Index < 0 || len(in.Value) > 1000 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	if err := a.characters.ResolveLevelUp(c.Request.Context(), c.Param("id"), eventID, *in.Index, in.Value); err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.Status(204)
}
