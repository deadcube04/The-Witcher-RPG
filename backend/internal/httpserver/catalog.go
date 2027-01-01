package httpserver

import (
	"RPG-manager/backend/internal/apperr"
	"slices"

	"github.com/gin-gonic/gin"
)

func (a *API) inventoryCatalog(c *gin.Context) {
	query, kind := c.Query("query"), c.Query("kind")
	if len(query) > 100 || len(kind) > 30 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	sources, err := a.catalogAccess(c, "items")
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	value, err := a.catalog.Inventory(c.Request.Context(), query, kind, sources)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	hidden, err := a.supplements.HiddenTargetsForSources(c.Request.Context(), sources, []string{"item", "item_detail"})
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	visible := value[:0]
	for _, item := range value {
		if item.SupplementID == nil || (slices.Contains(sources, *item.SupplementID) && !hidden[item.ID]) {
			visible = append(visible, item)
		}
	}
	c.JSON(200, visible)
}
func (a *API) ritualCatalog(c *gin.Context) {
	query, element := c.Query("query"), c.Query("element")
	if len(query) > 100 || len(element) > 30 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	sources, err := a.catalogAccess(c, "rituals")
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	value, err := a.catalog.Rituals(c.Request.Context(), query, element, sources)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	hidden, err := a.supplements.HiddenTargetsForSources(c.Request.Context(), sources, []string{"ability", "ability_detail", "ritual"})
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	visible := value[:0]
	for _, item := range value {
		if item.SupplementID == nil || (slices.Contains(sources, *item.SupplementID) && !hidden[item.ID]) {
			visible = append(visible, item)
		}
	}
	c.JSON(200, visible)
}
func (a *API) catalogAccess(c *gin.Context, category string) ([]string, error) {
	id := c.Query("characterId")
	if id == "" {
		return []string{}, nil
	}
	if !validID(id) {
		return nil, apperr.ErrInvalid
	}
	return a.characters.CatalogVisibility(c.Request.Context(), id, category)
}
func (a *API) attackCatalog(c *gin.Context) {
	query, source := c.Query("query"), c.Query("source")
	if len(query) > 100 || (source != "" && source != "all" && source != "official" && source != "homebrew" && source != "linked" && source != "independent") {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	sources, err := a.catalogAccess(c, "items")
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	value, err := a.catalog.Attacks(c.Request.Context(), query, source, sources)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	hidden, err := a.supplements.HiddenTargetsForSources(c.Request.Context(), sources, []string{"item", "item_detail"})
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	visible := value[:0]
	for _, attack := range value {
		if attack.SupplementID == nil || (slices.Contains(sources, *attack.SupplementID) && (attack.SourceItemDefinitionID == nil || !hidden[*attack.SourceItemDefinitionID])) {
			visible = append(visible, attack)
		}
	}
	c.JSON(200, visible)
}
