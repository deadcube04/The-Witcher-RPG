package domain

import "time"

type Resource struct {
	Current       int `json:"current"`
	Temporary     int `json:"temporary"`
	BaseMaximum   int `json:"baseMaximum"`
	MaxAdjustment int `json:"maxAdjustment"`
	Maximum       int `json:"maximum"`
}
type Attributes struct {
	Agility   int `json:"agility"`
	Strength  int `json:"strength"`
	Intellect int `json:"intellect"`
	Presence  int `json:"presence"`
	Vigor     int `json:"vigor"`
}
type Resources struct {
	Health        Resource  `json:"health"`
	Effort        Resource  `json:"effort"`
	Sanity        Resource  `json:"sanity"`
	Determination *Resource `json:"determination"`
}
type OrdemData struct {
	Kind              string      `json:"kind"`
	NEX               int         `json:"nex"`
	ProgressionMode   string      `json:"progressionMode"`
	Level             *int        `json:"level"`
	Patent            *string     `json:"patent"`
	SurvivorClassID   *string     `json:"survivorClassId"`
	SurvivorStage     *int        `json:"survivorStage"`
	SurvivorTrailID   *string     `json:"survivorTrailId"`
	TrailID           *string     `json:"trailId"`
	ClassID           string      `json:"classId"`
	OriginID          *string     `json:"originId"`
	Resistances       Resistances `json:"resistances"`
	DefenseAbilities  int         `json:"defenseAbilities"`
	DefenseConditions int         `json:"defenseConditions"`
	CreditLimit       *string     `json:"creditLimit"`
	Attributes        Attributes  `json:"attributes"`
	Resources         Resources   `json:"resources"`
	PELimit           int         `json:"peLimit"`
}
type Character struct {
	AssistedLevelUp   bool      `json:"assistedLevelUp,omitempty"`
	NPC               bool      `json:"npc,omitempty"`
	Revision          int64     `json:"revision"`
	ID                string    `json:"id"`
	OwnerID           string    `json:"ownerId"`
	Name              string    `json:"name"`
	SystemID          string    `json:"systemId"`
	CampaignID        *string   `json:"campaignId"`
	SupplementID      *string   `json:"supplementId"`
	SupplementIDs     []string  `json:"supplementIds,omitempty"`
	SupplementRuleIDs []string  `json:"supplementRuleIds"`
	Description       string    `json:"description"`
	ImageURL          string    `json:"imageUrl"`
	Appearance        string    `json:"appearance"`
	Personality       string    `json:"personality"`
	Background        string    `json:"background"`
	Objective         string    `json:"objective"`
	SystemData        OrdemData `json:"systemData"`
	CreatedAt         time.Time `json:"createdAt"`
	UpdatedAt         time.Time `json:"updatedAt"`
}

// RuleCampaignID returns nil for NPCs, which keep their own supplement settings.
func (c Character) RuleCampaignID() *string {
	if c.NPC {
		return nil
	}
	return c.CampaignID
}

type CharacterInput struct {
	NPC               bool      `json:"-"`
	ExpectedRevision  int64     `json:"-"`
	Name              string    `json:"name" binding:"required,min=1,max=160"`
	SystemID          string    `json:"systemId" binding:"required,uuid"`
	CampaignID        *string   `json:"campaignId"`
	SupplementID      *string   `json:"supplementId"`
	SupplementIDs     []string  `json:"supplementIds,omitempty"`
	SupplementRuleIDs []string  `json:"supplementRuleIds"`
	Description       string    `json:"description"`
	ImageURL          string    `json:"imageUrl"`
	Appearance        string    `json:"appearance"`
	Personality       string    `json:"personality"`
	Background        string    `json:"background"`
	Objective         string    `json:"objective"`
	SystemData        OrdemData `json:"systemData"`
}
type ClassRule struct {
	InitialPVBase      int
	PVPerNEXBase       int
	InitialPEBase      int
	PEPerNEXBase       int
	InitialSAN         int
	SANPerNEX          int
	InitialPVAttribute *string
	PVPerNEXAttribute  *string
	InitialPEAttribute *string
	PEPerNEXAttribute  *string
}
type CharacterOptions struct {
	Classes        []Option         `json:"classes"`
	Origins        []Option         `json:"origins"`
	Trails         []TrailOption    `json:"trails"`
	Attributes     []Option         `json:"attributes"`
	Resources      []Option         `json:"resources"`
	Skills         []SkillOption    `json:"skills"`
	NEX            []NEXOption      `json:"nex"`
	TrainingLevels []TrainingOption `json:"trainingLevels"`
}
type TrailOption struct {
	ID           string  `json:"id"`
	Name         string  `json:"name"`
	ClassID      string  `json:"classId"`
	SupplementID *string `json:"supplementId"`
}
type Option struct {
	ID           string  `json:"id"`
	Slug         string  `json:"slug"`
	Name         string  `json:"name"`
	SupplementID *string `json:"supplementId"`
}
type SkillOption struct {
	Option
	BaseAttributeID *string `json:"baseAttributeId"`
}
type NEXOption struct {
	Value   int `json:"value"`
	PELimit int `json:"peLimit"`
}
type TrainingOption struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Bonus int    `json:"bonus"`
}
