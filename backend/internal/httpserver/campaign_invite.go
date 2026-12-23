package httpserver

import "github.com/gin-gonic/gin"

func (a *API) resolveCampaignInvite(c *gin.Context) {
	var in struct {
		Code string `json:"code" binding:"required,max=22"`
	}
	if c.ShouldBindJSON(&in) != nil {
		writeError(c, 400, "INVALID_REQUEST")
		return
	}
	value, err := a.campaigns.ResolveInvite(c.Request.Context(), in.Code)
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.JSON(200, value)
}

func (a *API) characterCampaigns(c *gin.Context) {
	value, err := a.campaigns.CharacterCampaigns(c.Request.Context())
	if err != nil {
		a.failure(c, err, "CAMPAIGN_NOT_FOUND")
		return
	}
	c.JSON(200, value)
}
