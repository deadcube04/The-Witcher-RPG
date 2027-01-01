package httpserver

import (
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/domain"

	"github.com/gin-gonic/gin"
)

func (a *API) creationAllowed(c *gin.Context, in domain.CharacterInput) bool {
	p := principal(c)
	if in.CampaignID == nil && !p.Can("sheets") || in.CampaignID != nil && !p.Can("linked") {
		writeError(c, 403, "FORBIDDEN")
		return false
	}
	return true
}
func (a *API) characterCreationContext(c *gin.Context) {
	var partial struct {
		Name              string           `json:"name"`
		SystemID          string           `json:"systemId"`
		CampaignID        *string          `json:"campaignId"`
		SupplementID      *string          `json:"supplementId"`
		SupplementIDs     []string         `json:"supplementIds"`
		SupplementRuleIDs []string         `json:"supplementRuleIds"`
		SystemData        domain.OrdemData `json:"systemData"`
		ImageURL          string           `json:"imageUrl"`
		Description       string           `json:"description"`
		Appearance        string           `json:"appearance"`
		Personality       string           `json:"personality"`
		Background        string           `json:"background"`
		Objective         string           `json:"objective"`
	}
	if c.ShouldBindJSON(&partial) != nil || !validID(partial.SystemID) || (partial.CampaignID != nil && !validID(*partial.CampaignID)) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	in := domain.CharacterInput{SystemID: partial.SystemID, CampaignID: partial.CampaignID, SupplementID: partial.SupplementID, SupplementIDs: partial.SupplementIDs, SupplementRuleIDs: partial.SupplementRuleIDs, SystemData: partial.SystemData}
	if !a.creationAllowed(c, in) {
		return
	}
	out, err := a.characters.CreationContext(c.Request.Context(), in)
	if err != nil {
		a.failure(c, err, "CONTENT_NOT_FOUND")
		return
	}
	c.JSON(200, out)
}
func (a *API) completeCharacterCreation(c *gin.Context) {
	var in characters.CreationInput
	if c.ShouldBindJSON(&in) != nil || !validID(in.CreationID) || !validCharacterInputIDs(in.Input) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	if len(in.Items) > 300 || len(in.Rituals) > 300 || len(in.Powers) > 300 || len(in.Skills) > 300 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	for _, id := range append(append([]string{}, in.Powers...), in.Rituals...) {
		if !validID(id) {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
	}
	for _, item := range in.Items {
		if !validID(item.ID) || item.Quantity < 1 || item.Quantity > 999 {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
	}
	if !a.creationAllowed(c, in.Input) {
		return
	}
	out, err := a.characters.CreateComplete(c.Request.Context(), in)
	if err != nil {
		a.failure(c, err, "CHARACTER_NOT_FOUND")
		return
	}
	c.JSON(201, out)
}
