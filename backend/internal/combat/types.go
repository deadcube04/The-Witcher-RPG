package combat

import (
	"encoding/json"
	"time"
)

type Summary struct {
	ID                   string     `json:"id"`
	CampaignID           string     `json:"campaignId"`
	CampaignName         string     `json:"campaignName"`
	SystemID             string     `json:"systemId"`
	Name                 string     `json:"name"`
	Status               string     `json:"status"`
	Revision             int64      `json:"revision"`
	Round                int        `json:"round"`
	CurrentParticipantID string     `json:"currentParticipantId"`
	StartedAt            time.Time  `json:"startedAt"`
	EndedAt              *time.Time `json:"endedAt"`
}
type Scene struct {
	Summary
	Participants []*Participant `json:"participants"`
	Initial      []*Participant `json:"initial,omitempty"`
}
type Participant struct {
	NPC         bool               `json:"npc,omitempty"`
	Defenses    map[string]Defense `json:"defenses,omitempty"`
	ID          string             `json:"id"`
	Kind        string             `json:"kind"`
	ReferenceID string             `json:"referenceId"`
	Name        string             `json:"name"`
	Position    int                `json:"position"`
	Initiative  int                `json:"initiative"`
	Withdrawn   bool               `json:"withdrawn"`
	Revision    int64              `json:"revision"`
	Resources   map[string]Bar     `json:"resources"`
	Life
	Effects []Effect `json:"effects"`
}
type Life struct {
	Status   string `json:"status"`
	Failures int    `json:"failures"`
	LastHit  string `json:"lastHit"`
	FellBy   string `json:"fellBy"`
	KilledBy string `json:"killedBy"`
}
type Bar struct {
	Current   int `json:"current"`
	Maximum   int `json:"maximum"`
	Temporary int `json:"temporary"`
}
type Definition struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Nature      string `json:"nature"`
}
type Effect struct {
	ID         string     `json:"id"`
	Definition Definition `json:"definition"`
	Started    int        `json:"started"`
	Expires    int        `json:"expires"`
}
type Entry struct {
	Kind        string `json:"kind"`
	ReferenceID string `json:"referenceId"`
	Name        string `json:"name"`
	Initiative  int    `json:"initiative"`
	Health      *int   `json:"health"`
}
type StartInput struct {
	CommandID    string  `json:"commandId"`
	Name         string  `json:"name"`
	Participants []Entry `json:"participants"`
}
type Sheet struct {
	ID       string `json:"id"`
	Revision int64  `json:"revision"`
}
type Command struct {
	CommandID        string          `json:"commandId"`
	ExpectedRevision int64           `json:"expectedRevision"`
	ExpectedSheets   []Sheet         `json:"expectedSheets"`
	Kind             string          `json:"kind"`
	Payload          json.RawMessage `json:"payload"`
	PreviewKey       string          `json:"previewKey,omitempty"`
}
type Receipt struct {
	CommandID string   `json:"commandId"`
	Revision  int64    `json:"revision"`
	Sheets    []string `json:"sheets"`
}
type Response struct {
	Receipt Receipt `json:"receipt"`
	Scene   *Scene  `json:"scene"`
}
type Event struct {
	ReferenceText string          `json:"referenceText,omitempty"`
	Latest        *Correction     `json:"latest,omitempty"`
	ID            string          `json:"id"`
	Sequence      int64           `json:"sequence"`
	Round         int             `json:"round"`
	At            time.Time       `json:"at"`
	Kind          string          `json:"kind"`
	AuthorID      string          `json:"authorId"`
	Author        string          `json:"author"`
	CorrectedID   string          `json:"correctedId"`
	Reason        string          `json:"reason"`
	Action        *Action         `json:"action,omitempty"`
	Adjustment    *Adjustment     `json:"adjustment,omitempty"`
	Entry         *Participant    `json:"entry,omitempty"`
	Effects       []Effect        `json:"effects,omitempty"`
	Results       []Result        `json:"results"`
	Warnings      []string        `json:"warnings"`
	Impact        []Impact        `json:"impact,omitempty"`
	Source        json.RawMessage `json:"source,omitempty"`
}
type Impact struct {
	Sequence int64    `json:"sequence"`
	Before   []Result `json:"before,omitempty"`
	Results  []Result `json:"results"`
}
type Preview struct {
	Event    *Event  `json:"event"`
	Key      string  `json:"key"`
	Revision int64   `json:"revision"`
	Sheets   []Sheet `json:"sheets"`
}
type Result struct {
	ID        string        `json:"id"`
	Name      string        `json:"name"`
	Resource  string        `json:"resource"`
	Before    Bar           `json:"before"`
	After     Bar           `json:"after"`
	Previous  Life          `json:"previous"`
	Life      Life          `json:"life"`
	Damage    int           `json:"damage"`
	Lost      int           `json:"lost"`
	Excess    int           `json:"excess"`
	Recovered int           `json:"recovered"`
	Parts     []Calculation `json:"parts,omitempty"`
}
type Action struct {
	AuthorID    string   `json:"authorId"`
	Type        string   `json:"type"`
	ReferenceID string   `json:"referenceId"`
	Name        string   `json:"name"`
	Version     string   `json:"version"`
	Reaction    bool     `json:"reaction"`
	Outcome     string   `json:"outcome"`
	Attribute   string   `json:"attribute"`
	Skill       string   `json:"skill"`
	DiceCount   int      `json:"diceCount"`
	Rolls       []int    `json:"rolls"`
	Natural     int      `json:"natural"`
	Bonus       int      `json:"bonus"`
	Threshold   int      `json:"threshold"`
	Multiplier  int      `json:"multiplier"`
	Parts       []Part   `json:"parts"`
	Targets     []Target `json:"targets"`
}
type Part struct {
	Type    string `json:"type"`
	Formula string `json:"formula"`
	Dice    []int  `json:"dice"`
	Total   *int   `json:"total"`
	Bonus   int    `json:"bonus"`
}
type Target struct {
	ID       string    `json:"id"`
	Outcome  string    `json:"outcome"`
	Defenses []Defense `json:"defenses"`
}
type Defense struct {
	Vulnerable bool `json:"vulnerable"`
	Resistant  bool `json:"resistant"`
	Immune     bool `json:"immune"`
	Reduction  int  `json:"reduction"`
}
type Calculation struct {
	BonusMultiplied bool    `json:"bonusMultiplied,omitempty"`
	Suggested       Defense `json:"suggested"`
	Type            string  `json:"type"`
	Raw             int     `json:"raw"`
	Multiplier      int     `json:"multiplier"`
	Bonus           int     `json:"bonus"`
	Defense         Defense `json:"defense"`
	Value           int     `json:"value"`
}
type Adjustment struct {
	ID        string `json:"id"`
	Resource  string `json:"resource"`
	Operation string `json:"operation"`
	Value     *int   `json:"value"`
}
type Correction struct {
	EventID    string      `json:"eventId"`
	Reason     string      `json:"reason"`
	Action     *Action     `json:"action,omitempty"`
	Adjustment *Adjustment `json:"adjustment,omitempty"`
}
