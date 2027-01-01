package httpserver

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"

	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/httpcommon"

	"github.com/gin-gonic/gin"
)

var usernamePattern = regexp.MustCompile(`^[a-zA-Z0-9_.-]+$`)
var uuidPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

func validID(id string) bool { return uuidPattern.MatchString(id) }

func (a *API) register(r *gin.RouterGroup) {
	r.GET("/media/images/*key", a.route("basic", (*API).privateImage))
	r.POST("/media/images", a.route("basic", (*API).uploadImage))
	r.GET("/me", a.route("basic", (*API).getProfile))
	r.PATCH("/me", a.route("basic", (*API).patchProfile))
	r.GET("/me/preferences", a.route("basic", (*API).getPreferences))
	r.PATCH("/me/preferences", a.route("basic", (*API).patchPreferences))
	r.GET("/rpg-systems", a.route("basic", (*API).getSystems))
	r.GET("/ordem/supplements", a.route("basic", (*API).listSupplements))
	r.GET("/ordem/encyclopedia/:category", a.route("encyclopedia", (*API).listEncyclopedia))
	r.GET("/ordem/encyclopedia/:category/:id", a.route("encyclopedia", (*API).getEncyclopediaDetail))
	r.POST("/campaign-invites/resolve", a.route("linked", (*API).resolveCampaignInvite))
	r.GET("/character-campaigns", a.route("linked", (*API).characterCampaigns))
	r.GET("/campaigns", a.route("campaigns", (*API).listCampaigns))
	r.POST("/campaigns", a.route("campaigns", (*API).createCampaign))
	r.POST("/campaigns/:id/npcs", a.route("master", (*API).createNPC))
	r.POST("/campaigns/:id/npcs/convert", a.route("master", (*API).convertNPC))
	r.GET("/campaigns/:id", a.route("campaigns", (*API).getCampaign))
	r.GET("/campaigns/:id/master-library", a.route("master", (*API).masterLibrary))
	r.GET("/campaigns/:id/operations", a.route("master", (*API).campaignOperations))
	r.POST("/campaigns/:id/operations", a.route("master", (*API).saveCampaignOperation))
	r.PATCH("/campaigns/:id/operations/:recordId", a.route("master", (*API).saveCampaignOperation))
	r.PATCH("/campaigns/:id/settings", a.route("campaigns", (*API).patchCampaignSettings))
	r.DELETE("/campaigns/:id", a.route("campaigns", (*API).deleteCampaign))
	r.GET("/ordem/character-options", a.route("catalog", (*API).characterOptions))
	r.GET("/character-sheets", a.route("personal", (*API).listCharacters))
	r.POST("/character-sheets/creation-context", a.route("personal", (*API).characterCreationContext))
	r.POST("/character-sheets/creation", a.route("personal", (*API).completeCharacterCreation))
	r.POST("/character-sheets", a.route("personal", (*API).createCharacter))
	a.registerSheet(r, "GET", "", (*API).getCharacter)
	a.registerSheet(r, "PATCH", "", (*API).patchCharacter)
	a.registerSheet(r, "DELETE", "", (*API).deleteCharacter)
	a.registerSheet(r, "GET", "/powers", (*API).listPowers)
	a.registerSheet(r, "POST", "/level-ups", (*API).advanceLevelUp)
	a.registerSheet(r, "GET", "/level-ups", (*API).listLevelUps)
	a.registerSheet(r, "POST", "/level-ups/:eventId/complete", (*API).completeLevelUp)
	a.registerSheet(r, "POST", "/level-ups/:eventId/resolve", (*API).resolveLevelUp)
	a.registerSheet(r, "PUT", "/powers/:powerId", (*API).setPower)
	a.registerSheet(r, "GET", "/supplement-reference", (*API).supplementReference)
	a.registerSheet(r, "GET", "/skills", (*API).listSkills)
	a.registerSheet(r, "PUT", "/skills", (*API).updateSkills)
	r.GET("/ordem/catalog/inventory", a.route("catalog", (*API).inventoryCatalog))
	r.GET("/ordem/catalog/rituals", a.route("catalog", (*API).ritualCatalog))
	r.GET("/ordem/catalog/attacks", a.route("catalog", (*API).attackCatalog))
	r.GET("/ordem/bestiary/options", a.route("bestiary", (*API).bestiaryOptions))
	r.GET("/ordem/bestiary", a.route("bestiary", (*API).listBestiary))
	r.GET("/ordem/bestiary/:id", a.route("bestiary", (*API).getBestiaryEntry))
	r.POST("/ordem/homebrew/inventory", a.route("homebrew", (*API).createHomebrewInventory))
	r.PATCH("/ordem/homebrew/inventory/:id", a.route("homebrew", (*API).updateHomebrewInventory))
	r.DELETE("/ordem/homebrew/inventory/:id", a.route("homebrew", (*API).deleteHomebrewInventory))
	r.POST("/ordem/homebrew/rituals", a.route("homebrew", (*API).createHomebrewRitual))
	r.PATCH("/ordem/homebrew/rituals/:id", a.route("homebrew", (*API).updateHomebrewRitual))
	r.DELETE("/ordem/homebrew/rituals/:id", a.route("homebrew", (*API).deleteHomebrewRitual))
	r.POST("/ordem/homebrew/attacks", a.route("homebrew", (*API).createHomebrewAttack))
	r.PATCH("/ordem/homebrew/attacks/:id", a.route("homebrew", (*API).updateHomebrewAttack))
	r.DELETE("/ordem/homebrew/attacks/:id", a.route("homebrew", (*API).deleteHomebrewAttack))
	a.registerSheet(r, "GET", "/defense", (*API).sheetDefense)
	a.registerSheet(r, "GET", "/inventory", (*API).listInventory)
	a.registerSheet(r, "POST", "/inventory", (*API).addInventory)
	a.registerSheet(r, "PATCH", "/inventory/:entryId", (*API).updateInventory)
	a.registerSheet(r, "DELETE", "/inventory/:entryId", (*API).deleteInventory)
	a.registerSheet(r, "GET", "/inventory/:entryId/modifications", (*API).listItemModifications)
	a.registerSheet(r, "PUT", "/inventory/:entryId/modifications/:modificationId", (*API).setItemModification)
	a.registerSheet(r, "GET", "/rituals", (*API).listRituals)
	a.registerSheet(r, "POST", "/rituals", (*API).addRitual)
	a.registerSheet(r, "PATCH", "/rituals/:entryId", (*API).updateRitual)
	a.registerSheet(r, "DELETE", "/rituals/:entryId", (*API).deleteRitual)
	a.registerSheet(r, "GET", "/attacks", (*API).listAttacks)
	a.registerSheet(r, "POST", "/attacks", (*API).addAttack)
	a.registerSheet(r, "POST", "/attacks/from-inventory", (*API).addAttackFromInventory)
	a.registerSheet(r, "PATCH", "/attacks/:entryId", (*API).updateAttack)
	a.registerSheet(r, "DELETE", "/attacks/:entryId", (*API).deleteAttack)
	r.POST("/local-import/preview", a.route("import", (*API).previewImport))
	r.POST("/local-import/apply", a.route("import", (*API).applyImport))
}

// 499 is for the access log only. The client has already disconnected.
const statusClientClosedRequest = 499

func (a *API) failure(c *gin.Context, err error, missing string) {
	if errors.Is(err, context.Canceled) && errors.Is(c.Request.Context().Err(), context.Canceled) {
		c.AbortWithStatus(statusClientClosedRequest)
		return
	}
	c.Set("failure_error", err)
	httpcommon.Failure(c, a.logger, err, missing)
}

func (a *API) getProfile(c *gin.Context) {
	value, err := a.account.Profile(c.Request.Context())
	if err != nil {
		a.failure(c, err, "USER_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) patchProfile(c *gin.Context) {
	var in struct {
		Name      string `json:"name" binding:"required"`
		Username  string `json:"username" binding:"required"`
		AvatarURL string `json:"avatarUrl"`
	}
	if c.ShouldBindJSON(&in) != nil || !usernamePattern.MatchString(in.Username) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	if !strings.EqualFold(in.Username, principal(c).Username) && principal(c).Username != "" {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	value, err := a.account.UpdateProfile(c.Request.Context(), in.Name, in.Username, in.AvatarURL)
	if err != nil {
		a.failure(c, err, "USER_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) getPreferences(c *gin.Context) {
	value, err := a.account.Preferences(c.Request.Context())
	if err != nil {
		a.failure(c, err, "USER_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) patchPreferences(c *gin.Context) {
	var in map[string]json.RawMessage
	if c.ShouldBindJSON(&in) != nil || len(in) == 0 {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	s := a.account
	p, err := s.Preferences(c.Request.Context())
	if err != nil {
		a.failure(c, err, "USER_NOT_FOUND")
		return
	}
	previousSystemID := p.ActiveSystemID
	for key, raw := range in {
		if bytes.Equal(raw, []byte("null")) && key == "activeThemeId" {
			p.ActiveThemeID = nil
			continue
		}
		var value string
		if json.Unmarshal(raw, &value) != nil || value == "" {
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
		switch key {
		case "activeSystemId":
			if !validID(value) {
				writeError(c, 400, "INVALID_REQUEST")
				return
			}
			p.ActiveSystemID = value
		case "activeThemeId":
			p.ActiveThemeID = &value
		case "colorMode":
			p.ColorMode = value
		case "sidebarMode":
			p.SidebarMode = value
		default:
			writeError(c, 400, "INVALID_REQUEST")
			return
		}
	}
	_, themeSpecified := in["activeThemeId"]
	p, err = s.UpdatePreferences(c.Request.Context(), p, p.ActiveSystemID != previousSystemID && !themeSpecified)
	if err != nil {
		a.failure(c, err, "RPG_SYSTEM_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, p)
}
func (a *API) getSystems(c *gin.Context) {
	value, err := a.systems.List(c.Request.Context())
	if err != nil {
		a.failure(c, err, "RPG_SYSTEM_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) listCampaigns(c *gin.Context) {
	value, err := a.campaigns.List(c.Request.Context())
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) getCampaign(c *gin.Context) {
	id := c.Param("id")
	if !validID(id) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	value, err := a.campaigns.Get(c.Request.Context(), id)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.JSON(http.StatusOK, value)
}
func (a *API) createCampaign(c *gin.Context) {
	var in domain.CampaignInput
	if c.ShouldBindJSON(&in) != nil || in.Settings == nil {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	value, err := a.campaigns.Create(c.Request.Context(), in)
	if err != nil {
		a.failure(c, err, "RPG_SYSTEM_NOT_FOUND")
		return
	}
	c.JSON(http.StatusCreated, value)
}
func (a *API) deleteCampaign(c *gin.Context) {
	id := c.Param("id")
	if !validID(id) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	if err := a.campaigns.Delete(c.Request.Context(), id); err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.Status(http.StatusNoContent)
}

func (a *API) masterLibrary(c *gin.Context) {
	id := c.Param("id")
	if !validID(id) {
		writeError(c, http.StatusBadRequest, "INVALID_REQUEST")
		return
	}
	entries, err := a.campaigns.MasterLibrary(c.Request.Context(), id)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusOK, entries)
}

func (a *API) campaignOperations(c *gin.Context) {
	id := c.Param("id")
	if !validID(id) {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	entries, err := a.campaigns.Operations(c.Request.Context(), id)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(http.StatusOK, entries)
}
func (a *API) saveCampaignOperation(c *gin.Context) {
	id, recordID := c.Param("id"), c.Param("recordId")
	var in campaigns.OperationInput
	if !validID(id) || (recordID != "" && !validID(recordID)) || c.ShouldBindJSON(&in) != nil {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	record, err := a.campaigns.SaveOperation(c.Request.Context(), id, recordID, in)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.Header("Cache-Control", "no-store")
	status := http.StatusOK
	if recordID == "" {
		status = http.StatusCreated
	}
	c.JSON(status, record)
}
