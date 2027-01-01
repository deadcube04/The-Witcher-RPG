package httpserver

import (
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"

	"github.com/gin-gonic/gin"
)

func (a *API) powerAccess(c *gin.Context) ([]supplements.PowerSource, domain.OrdemData, error) {
	ctx := c.Request.Context()
	id := c.Param("id")
	character, err := a.characters.Get(ctx, id)
	if err != nil {
		return nil, domain.OrdemData{}, err
	}
	powers, err := a.characters.CatalogVisibility(ctx, id, "powers")
	if err != nil {
		return nil, domain.OrdemData{}, err
	}
	trails, err := a.characters.CatalogVisibility(ctx, id, "trails")
	if err != nil {
		return nil, domain.OrdemData{}, err
	}
	sources := map[string]supplements.PowerSource{}
	for _, sid := range powers {
		sources[sid] = supplements.PowerSource{ID: sid, Powers: true}
	}
	for _, sid := range trails {
		entry := sources[sid]
		entry.ID = sid
		entry.Trails = true
		sources[sid] = entry
	}
	out := []supplements.PowerSource{}
	for _, source := range sources {
		out = append(out, source)
	}
	return out, character.SystemData, nil
}

func (a *API) listPowers(c *gin.Context) {
	if !validID(c.Param("id")) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	sources, data, err := a.powerAccess(c)
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	items, err := a.supplements.PowersForSources(c.Request.Context(), sources, c.Param("id"), data)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	base, protection, err := a.characters.AssistedPowers(c.Request.Context(), c.Param("id"))
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	for i := range items {
		items[i].Automatic = protection[items[i].ID].Automatic
		items[i].GuidedChoice = protection[items[i].ID].GuidedChoice
	}
	seen := map[string]bool{}
	for _, item := range items {
		seen[item.ID] = true
	}
	for _, item := range base {
		if !seen[item.ID] {
			items = append(items, item)
		}
	}
	c.JSON(200, items)
}

func (a *API) setPower(c *gin.Context) {
	if !validID(c.Param("id")) || !validID(c.Param("powerId")) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	var input struct {
		Selected            *bool   `json:"selected"`
		TargetID            *string `json:"targetId"`
		Rank                *int    `json:"rank"`
		ConfirmDependencies bool    `json:"confirmDependencies"`
	}
	if c.ShouldBindJSON(&input) != nil || (input.Selected == nil && (input.TargetID == nil || input.Rank == nil)) || (input.TargetID != nil && (!validID(*input.TargetID) || input.Rank == nil || input.Selected != nil)) || (input.Rank != nil && input.TargetID == nil) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	sources, data, err := a.powerAccess(c)
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	if input.TargetID != nil {
		if err := a.supplements.SetPowerChoiceForSources(c.Request.Context(), sources, c.Param("id"), data, c.Param("powerId"), *input.TargetID, *input.Rank, input.ConfirmDependencies); err != nil {
			a.failure(c, err, "CONTENT_NOT_FOUND")
			return
		}
		c.Status(204)
		return
	}
	handled, err := a.characters.SetAssistedPower(c.Request.Context(), c.Param("id"), c.Param("powerId"), *input.Selected)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	if handled {
		c.Status(204)
		return
	}
	if err := a.supplements.SetPowerForSources(c.Request.Context(), sources, c.Param("id"), data, c.Param("powerId"), *input.Selected); err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	c.Status(204)
}
