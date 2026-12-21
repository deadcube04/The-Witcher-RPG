// Package encyclopedia provides read-only, character-independent catalog access.
package encyclopedia

type Supplement struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}
type Reference struct {
	Supplement *Supplement `json:"supplement"`
	PageStart  *int        `json:"pageStart"`
	PageEnd    *int        `json:"pageEnd"`
	SourceRef  *string     `json:"sourceRef"`
}
type Property struct {
	Label string      `json:"label"`
	Value interface{} `json:"value"`
}
type Summary struct {
	ID         string                 `json:"id"`
	Category   string                 `json:"category"`
	Name       string                 `json:"name"`
	Provenance string                 `json:"provenance"`
	Summary    *string                `json:"summary"`
	References []Reference            `json:"references"`
	Attributes map[string]interface{} `json:"attributes"`
}
type Detail struct {
	Summary
	Description *string                `json:"description"`
	Details     map[string]interface{} `json:"details"`
}
type Page struct {
	Items              []Summary `json:"items"`
	NextCursor         *string   `json:"nextCursor"`
	CategoryHasEntries bool      `json:"categoryHasEntries"`
}
type Ability struct {
	ID            string      `json:"id"`
	Name          string      `json:"name"`
	Description   *string     `json:"description"`
	Effect        *string     `json:"effect"`
	Prerequisites *string     `json:"prerequisites"`
	References    []Reference `json:"references"`
}
type Progression struct {
	Kind         string      `json:"kind,omitempty"`
	Bonus        string      `json:"bonus,omitempty"`
	Unit         string      `json:"unit"`
	Value        float64     `json:"value"`
	Name         string      `json:"name"`
	Effect       *string     `json:"effect"`
	Requirements *string     `json:"requirements"`
	AbilityID    *string     `json:"abilityId,omitempty"`
	References   []Reference `json:"references"`
}
type Version struct {
	Version          string      `json:"version"`
	PECost           *int        `json:"peCost"`
	AdditionalPECost *int        `json:"additionalPeCost"`
	RequiredCircle   *int        `json:"requiredCircle"`
	AffinityRequired *bool       `json:"affinityRequired"`
	Effect           *string     `json:"effect"`
	References       []Reference `json:"references"`
}
type RelatedRule struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Relation string `json:"relation"`
}
type Link struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Category string `json:"category"`
}
type ListInput struct {
	Category   string
	Query      string
	Provenance string
	Limit      int
	Cursor     string
}
