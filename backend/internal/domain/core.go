package domain

import "time"

type Profile struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Username  string `json:"username"`
	AvatarURL string `json:"avatarUrl"`
	Role      string `json:"role"`
}

type Preferences struct {
	ActiveSystemID string  `json:"activeSystemId"`
	ActiveThemeID  *string `json:"activeThemeId"`
	SidebarMode    string  `json:"sidebarMode"`
	ColorMode      string  `json:"colorMode"`
}

type System struct {
	ID              string   `json:"id"`
	Slug            string   `json:"slug"`
	Name            string   `json:"name"`
	Description     string   `json:"description"`
	Status          string   `json:"status"`
	AvailableThemes []string `json:"availableThemes"`
}

type Campaign struct {
	InviteCode    string           `json:"inviteCode"`
	ID            string           `json:"id"`
	OwnerID       string           `json:"ownerId"`
	SystemID      string           `json:"systemId"`
	Name          string           `json:"name"`
	Description   string           `json:"description"`
	CoverImageURL string           `json:"coverImageUrl"`
	SheetMode     string           `json:"sheetMode"`
	Settings      CampaignSettings `json:"settings"`
	Status        string           `json:"status"`
	CreatedAt     time.Time        `json:"createdAt"`
	UpdatedAt     time.Time        `json:"updatedAt"`
}

type CampaignInput struct {
	SystemID      string            `json:"systemId" binding:"required,uuid"`
	Name          string            `json:"name" binding:"required,min=1,max=160"`
	Description   string            `json:"description" binding:"max=10000"`
	CoverImageURL string            `json:"coverImageUrl"`
	SheetMode     string            `json:"sheetMode"`
	Settings      *CampaignSettings `json:"settings"`
	ImportStatus  string            `json:"-"`
}

type CampaignSelection struct {
	Mode       string   `json:"mode"`
	AllowedIDs []string `json:"allowedIds"`
}

type AssistedLevelUpSettings struct {
	InitialNEX   int  `json:"initialNex"`
	InitialLevel *int `json:"initialLevel"`
}

type CampaignSettings struct {
	Kind            string                   `json:"kind"`
	AssistedLevelUp *AssistedLevelUpSettings `json:"assistedLevelUp,omitempty"`
	Classes         CampaignSelection        `json:"classes"`
	Origins         CampaignSelection        `json:"origins"`
	Supplement      *SupplementSettings      `json:"supplement"`
	Supplements     []SupplementSettings     `json:"supplements,omitempty"`
}

type SupplementSettings struct {
	ID         string   `json:"id"`
	Categories []string `json:"categories"`
	RuleIDs    []string `json:"ruleIds"`
}

func (s CampaignSettings) EnabledSupplements() []SupplementSettings {
	if s.Supplements != nil {
		return s.Supplements
	}
	if s.Supplement != nil {
		return []SupplementSettings{*s.Supplement}
	}
	return nil
}
func (s CampaignSettings) SupplementByID(id string) *SupplementSettings {
	for _, entry := range s.EnabledSupplements() {
		if entry.ID == id {
			return &entry
		}
	}
	return nil
}
