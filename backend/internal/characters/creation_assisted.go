package characters

import (
	"context"
	"fmt"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

type AssistedCreation struct {
	InitialNEX      int                     `json:"initialNex"`
	InitialLevel    *int                    `json:"initialLevel"`
	TrailAvailable  bool                    `json:"trailAvailable"`
	AutomaticPowers []AssistedCreationPower `json:"automaticPowers"`
	Skills          AssistedCreationSkills  `json:"skills"`
}

type AssistedCreationPower struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Detail    string `json:"detail"`
	Milestone int    `json:"milestone"`
}

type AssistedSkillGroup struct {
	Label        string     `json:"label"`
	Alternatives [][]string `json:"alternatives"`
}
type AssistedCreationSkills struct {
	Total         int                  `json:"total"`
	FixedIDs      []string             `json:"fixedIds"`
	Groups        []AssistedSkillGroup `json:"groups"`
	MasterChoices int                  `json:"masterChoices"`
	Notes         []string             `json:"notes"`
}
type originSkillGrant struct {
	SkillID      *string
	GrantGroup   int
	ChoiceCount  int
	MasterChoice bool
	Notes        *string
}

func assistedCreationTrailAvailable(d domain.OrdemData) bool { return equivalentNEX(d) >= 10 }

// Class and origin each contribute their full grant count. A duplicate fixed
// or mandatory skill still contributes one free training choice to the total.
func planAssistedSkills(classSlug string, intellect int, originSlug string, origin []originSkillGrant, options domain.CharacterOptions) (AssistedCreationSkills, error) {
	out := AssistedCreationSkills{FixedIDs: []string{}, Groups: []AssistedSkillGroup{}, Notes: []string{}}
	ids := map[string]string{}
	for _, s := range options.Skills {
		ids[s.Slug] = s.ID
	}
	fixed := func(id string) error {
		if id == "" {
			return fmt.Errorf("missing skill in assisted creation: %w", apperr.ErrInvalid)
		}
		for _, existing := range out.FixedIDs {
			if existing == id {
				return nil
			}
		}
		out.FixedIDs = append(out.FixedIDs, id)
		return nil
	}
	addGroup := func(label string, alternatives ...[]string) error {
		for _, alternative := range alternatives {
			for _, id := range alternative {
				if id == "" {
					return apperr.ErrInvalid
				}
			}
		}
		out.Groups = append(out.Groups, AssistedSkillGroup{Label: label, Alternatives: alternatives})
		return nil
	}
	switch classSlug {
	case "combatente":
		out.Total = 3 + intellect
		if err := addGroup("Perícia de combate", []string{ids["luta"]}, []string{ids["pontaria"]}); err != nil {
			return out, err
		}
		if err := addGroup("Perícia defensiva", []string{ids["fortitude"]}, []string{ids["reflexos"]}); err != nil {
			return out, err
		}
	case "especialista":
		out.Total = 7 + intellect
	case "ocultista":
		out.Total = 5 + intellect
		if err := fixed(ids["ocultismo"]); err != nil {
			return out, err
		}
		if err := fixed(ids["vontade"]); err != nil {
			return out, err
		}
	}
	groups := map[int][]string{}
	order := []int{}
	groupCounts := map[int]int{}
	seenNotes := map[string]bool{}
	for _, g := range origin {
		if g.Notes != nil && *g.Notes != "" && !seenNotes[*g.Notes] {
			out.Notes = append(out.Notes, *g.Notes)
			seenNotes[*g.Notes] = true
		}
		if g.SkillID == nil {
			out.Total += g.ChoiceCount
			if g.MasterChoice || originSlug == "profetizado" {
				out.MasterChoices += g.ChoiceCount
			}
			continue
		}
		if g.ChoiceCount == 0 {
			out.Total++
			if err := fixed(*g.SkillID); err != nil {
				return out, err
			}
			continue
		}
		if _, ok := groups[g.GrantGroup]; !ok {
			order = append(order, g.GrantGroup)
		}
		groups[g.GrantGroup] = append(groups[g.GrantGroup], *g.SkillID)
		groupCounts[g.GrantGroup] = g.ChoiceCount
	}
	if len(order) > 0 {
		// The catalog currently uses alternative complete pairs for Hell Hunters.
		// Do not interpret different groups as additional independent grants.
		if originSlug != "as09-treinado-pela-hell-hunters" {
			return out, fmt.Errorf("unsupported origin skill choice group: %w", apperr.ErrInvalid)
		}
		alternatives := [][]string{}
		for _, group := range order {
			if len(groups[group]) != 2 || groupCounts[group] != 2 {
				return out, apperr.ErrInvalid
			}
			alternatives = append(alternatives, groups[group])
		}
		out.Total += 2
		if err := addGroup("Par de perícias da origem", alternatives...); err != nil {
			return out, err
		}
	}
	if out.MasterChoices > 0 {
		out.Notes = append(out.Notes, fmt.Sprintf("%d perícia(s) do total devem ser escolhidas em acordo com o mestre.", out.MasterChoices))
	}
	out.Total = max(0, out.Total)
	return out, nil
}

func (r *Repository) assistedCreationSkills(ctx context.Context, in domain.CharacterInput, options domain.CharacterOptions) (AssistedCreationSkills, error) {
	var classSlug, originSlug string
	for _, c := range options.Classes {
		if c.ID == in.SystemData.ClassID {
			classSlug = c.Slug
			break
		}
	}
	grants := []originSkillGrant{}
	if in.SystemData.OriginID != nil {
		for _, o := range options.Origins {
			if o.ID == *in.SystemData.OriginID {
				originSlug = o.Slug
				break
			}
		}
		if originSlug != "" {
			if err := r.DB.WithContext(ctx).Raw(`SELECT g.skill_id,g.grant_group,g.choice_count,g.master_choice,g.notes FROM ordem.origin_skill_grant g
    JOIN core.origin_definition o ON o.id=g.origin_id
    WHERE g.origin_id=? AND o.rpg_system_id=? ORDER BY g.grant_group,g.skill_id,g.id`, *in.SystemData.OriginID, in.SystemID).Scan(&grants).Error; err != nil {
				return AssistedCreationSkills{}, err
			}
		}
	}
	return planAssistedSkills(classSlug, in.SystemData.Attributes.Intellect, originSlug, grants, options)
}

// The wizard can omit fixed skills; fill them using their base attributes.
// The plain create endpoint cannot express these choices and rejects assisted creation.
func validateAssistedCreationSkills(plan AssistedCreationSkills, options domain.CharacterOptions, updates []domain.SkillUpdate) ([]domain.SkillUpdate, error) {
	out := append([]domain.SkillUpdate(nil), updates...)
	available := map[string]domain.SkillOption{}
	for _, s := range options.Skills {
		available[s.ID] = s
	}
	levels := map[string]int{}
	var trainedID string
	for _, level := range options.TrainingLevels {
		levels[level.ID] = level.Bonus
		if level.Bonus == 5 {
			trainedID = level.ID
		}
	}
	if trainedID == "" {
		return nil, apperr.ErrAssistedCreationSkills
	}
	trained := map[string]bool{}
	positions := map[string]int{}
	for i, u := range out {
		if _, ok := positions[u.ID]; ok {
			return nil, apperr.ErrAssistedCreationSkills
		}
		if _, ok := available[u.ID]; !ok {
			return nil, apperr.ErrAssistedCreationSkills
		}
		positions[u.ID] = i
		if u.TrainingLevelID != nil {
			bonus, ok := levels[*u.TrainingLevelID]
			if !ok || (bonus != 0 && bonus != 5) {
				return nil, fmt.Errorf("criação assistida permite apenas Leigo ou Treinado: %w", apperr.ErrAssistedCreationSkills)
			}
			if bonus == 5 {
				trained[u.ID] = true
			}
		}
	}
	for _, id := range plan.FixedIDs {
		if trained[id] {
			continue
		}
		if i, ok := positions[id]; ok {
			out[i].TrainingLevelID = &trainedID
		} else {
			skill, ok := available[id]
			if !ok || skill.BaseAttributeID == nil {
				return nil, apperr.ErrAssistedCreationSkills
			}
			out = append(out, domain.SkillUpdate{ID: id, AttributeID: *skill.BaseAttributeID, TrainingLevelID: &trainedID})
		}
		trained[id] = true
	}
	if len(trained) != plan.Total {
		return nil, fmt.Errorf("criação assistida exige %d perícias treinadas; recebidas %d: %w", plan.Total, len(trained), apperr.ErrAssistedCreationSkills)
	}
	for _, g := range plan.Groups {
		met := false
		for _, a := range g.Alternatives {
			all := true
			for _, id := range a {
				if !trained[id] {
					all = false
					break
				}
			}
			if all {
				met = true
				break
			}
		}
		if !met {
			return nil, fmt.Errorf("selecione uma opção completa de %s: %w", g.Label, apperr.ErrAssistedCreationSkills)
		}
	}
	return out, nil
}

func assistedCreationPowerAllowed(power supplements.Power, d domain.OrdemData) bool {
	effective := equivalentNEX(d)
	if power.NEXBased {
		effective = d.NEX
	}
	if (power.AbilityType == "CLASS_POWER" || power.AbilityType == "CLASS_POWER_SHARED") && !power.NEXBased && equivalentNEX(d) < 15 {
		return false
	}
	if power.AbilityType == "TRAIL_ABILITY" && !assistedCreationTrailAvailable(d) {
		return false
	}
	return assistedPowerEligibleAt(power, effective, d.NEX)
}

func newAssistedCreation(d domain.OrdemData, plan AssistedCreationSkills) *AssistedCreation {
	return &AssistedCreation{InitialNEX: d.NEX, InitialLevel: d.Level, TrailAvailable: assistedCreationTrailAvailable(d), AutomaticPowers: []AssistedCreationPower{}, Skills: plan}
}

func (s *Character) assistedCreationPreview(ctx context.Context, in domain.CharacterInput, options domain.CharacterOptions) (*AssistedCreation, error) {
	if in.CampaignID == nil || in.NPC {
		return nil, nil
	}
	plan, err := s.repo.assistedCreationSkills(ctx, in, options)
	if err != nil {
		return nil, err
	}
	out := newAssistedCreation(in.SystemData, plan)
	ch := domain.Character{SystemID: in.SystemID, CampaignID: in.CampaignID, SupplementID: in.SupplementID, SupplementIDs: in.SupplementIDs, SupplementRuleIDs: in.SupplementRuleIDs, SystemData: in.SystemData}
	// A stale or unauthorized draft trail cannot reveal fixed abilities.
	trailAllowed := false
	for _, trail := range options.Trails {
		if ch.SystemData.TrailID != nil && trail.ID == *ch.SystemData.TrailID {
			trailAllowed = true
			break
		}
	}
	if !out.TrailAvailable || !trailAllowed {
		ch.SystemData.TrailID = nil
	}
	classAllowed := false
	for _, class := range options.Classes {
		if class.ID == ch.SystemData.ClassID {
			classAllowed = true
			break
		}
	}
	if !classAllowed {
		return out, nil
	}
	rows, err := s.repo.fixedProgressionRows(ctx, ch, equivalentNEX(ch.SystemData))
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for _, row := range rows {
		if !seen[row.ID] {
			seen[row.ID] = true
			out.AutomaticPowers = append(out.AutomaticPowers, AssistedCreationPower{ID: row.ID, Name: row.Name, Detail: row.EffectText, Milestone: int(row.RequiredProgression)})
		}
	}
	return out, nil
}

func (r *Repository) assistedCreationUpdates(ctx context.Context, ch domain.Character, updates []domain.SkillUpdate) ([]domain.SkillUpdate, error) {
	options, err := r.CharacterOptions(ctx, ch.SystemID)
	if err != nil {
		return nil, err
	}
	plan, err := r.assistedCreationSkills(ctx, asCharacterInput(ch), options)
	if err != nil {
		return nil, err
	}
	return validateAssistedCreationSkills(plan, options, updates)
}
