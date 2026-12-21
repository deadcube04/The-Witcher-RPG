package encyclopedia

import (
	"context"
	"fmt"
	"sort"
	"strings"

	"gorm.io/gorm"
)

func (r *GORMRepository) relations(ctx context.Context, tx *gorm.DB, out *Detail) error {
	switch out.Category {
	case "origins", "trails", "classes":
		return r.progression(ctx, tx, out)
	case "rituals":
		return r.versions(ctx, tx, out)
	case "powers":
		if err := r.powerLinks(ctx, tx, out); err != nil {
			return err
		}
	case "rules":
		return r.relatedRules(ctx, tx, out)
	case "modifications":
		if applies, ok := out.Attributes["appliesTo"].([]interface{}); ok {
			values := []string{}
			for _, v := range applies {
				if text, ok := v.(string); ok {
					values = append(values, text)
				}
			}
			p, ok := out.Details["properties"].([]Property)
			if ok {
				out.Details["properties"] = append(p, Property{Label: "Aplicabilidade cadastrada", Value: strings.Join(values, ", ")})
			}
		}
	}
	return nil
}

type abilityRow struct {
	Row
	Effect              *string
	Prerequisites       *string
	RequiredProgression *float64
	AbilityType         string
	Slug                string
}

func (r *GORMRepository) progression(ctx context.Context, tx *gorm.DB, out *Detail) error {
	abilities := []Ability{}
	progression := []Progression{}
	var join string
	var required string
	switch out.Category {
	case "origins":
		join = `JOIN core.origin_ability u ON u.ability_id=a.id AND u.origin_id=?`
		required = `NULL::numeric`
	case "classes":
		join = `JOIN core.class_ability_unlock u ON u.ability_id=a.id AND u.class_id=?`
		required = `u.required_progression`
	case "trails":
		join = `JOIN core.archetype_ability_unlock u ON u.ability_id=a.id AND u.archetype_id=?`
		required = `u.required_progression`
	}
	var rows []abilityRow
	query := `WITH identity AS (SELECT ?::uuid AS user_id) SELECT a.id::text,a.name,a.slug,a.ability_type,a.description,a.supplement_id::text,s.name AS supplement_name,a.supplement_page_start AS page_start,a.supplement_page_end AS page_end,a.source_ref,ad.effect_text AS effect,ad.prerequisite_text AS prerequisites,` + required + ` AS required_progression FROM core.ability_definition a ` + join + ` LEFT JOIN core.rpg_supplement s ON s.id=a.supplement_id LEFT JOIN ordem.supplement_ability_detail ad ON ad.ability_id=a.id AND ` + visibleID("ad.supplement_id", "ad.ability_id", "ability", "ability_detail") + ` WHERE ` + system("a") + ` AND ` + owner("a") + ` AND ` + visible("a", "ability", "ability_detail", "ritual") + ` ORDER BY ` + required + ` NULLS FIRST,a.name,a.id`
	if err := tx.WithContext(ctx).Raw(query, r.userID, out.ID).Scan(&rows).Error; err != nil {
		return fmt.Errorf("encyclopedia linked abilities: %w", err)
	}
	schedule, err := classSchedule(ctx, tx, out, &progression)
	if err != nil {
		return err
	}
	powers := []Progression{}
	seen := make(map[string]bool)
	for _, v := range rows {
		if !seen[v.ID] {
			seen[v.ID] = true
			abilities = append(abilities, Ability{ID: v.ID, Name: v.Name, Description: v.Description, Effect: v.Effect, Prerequisites: v.Prerequisites, References: v.references()})
		}
		if v.RequiredProgression != nil {
			effect := v.Effect
			if effect == nil {
				effect = v.Description
			}
			id := v.ID
			step := Progression{Unit: "nex", Value: *v.RequiredProgression, Name: v.Name, Effect: effect, Requirements: v.Prerequisites, AbilityID: &id, References: v.references()}
			if out.Category == "classes" && (v.AbilityType == "CLASS_POWER" || v.AbilityType == "CLASS_POWER_SHARED") {
				powers = append(powers, step)
				continue
			}
			if v.AbilityType == "CLASS_POWER_SLOT" {
				step.Kind = "choice"
			}
			step.Bonus = schedule[featureKey{v.Slug, step.Value}]
			progression = append(progression, step)
		}
	}
	if out.Category == "classes" {
		out.Details["powers"] = powers
	}
	if out.Category == "classes" || out.Category == "trails" {
		if err := r.survivorProgression(ctx, tx, out, &abilities, &progression); err != nil {
			return err
		}
	}
	if err := r.grants(ctx, tx, out); err != nil {
		return err
	}
	sort.SliceStable(progression, func(i, j int) bool {
		a, b := progression[i], progression[j]
		if a.Unit != b.Unit {
			return a.Unit < b.Unit
		}
		if a.Value != b.Value {
			return a.Value < b.Value
		}
		if a.Name != b.Name {
			return a.Name < b.Name
		}
		if a.AbilityID != nil && b.AbilityID != nil {
			return *a.AbilityID < *b.AbilityID
		}
		return false
	})
	out.Details["abilities"] = abilities
	out.Details["progression"] = progression
	return nil
}

type featureKey struct {
	slug string
	nex  float64
}

func classSchedule(ctx context.Context, tx *gorm.DB, out *Detail, progression *[]Progression) (map[featureKey]string, error) {
	if out.Category != "classes" {
		return nil, nil
	}
	slug, ok := out.Attributes["slug"].(string)
	if !ok {
		return nil, fmt.Errorf("missing class slug")
	}
	var rows []struct {
		Nex                      float64
		Kind, AbilitySlug, Bonus string
	}
	if err := tx.WithContext(ctx).Table("ordem.class_schedule").Where("class_slug = ?", slug).Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("class schedule: %w", err)
	}
	bonuses := make(map[featureKey]string)
	for _, row := range rows {
		if row.Kind == "feature" {
			bonuses[featureKey{row.AbilitySlug, row.Nex}] = row.Bonus
			continue
		}
		*progression = append(*progression, Progression{Unit: "nex", Value: row.Nex, Kind: row.Kind, Name: "Habilidade de trilha", References: []Reference{}})
	}
	return bonuses, nil
}

func (r *GORMRepository) survivorProgression(ctx context.Context, tx *gorm.DB, out *Detail, abilities *[]Ability, progression *[]Progression) error {
	var rows []struct {
		ID             string
		Name           string
		Effect         string
		Value          float64
		SupplementID   string
		SupplementName string
		SourcePage     int
	}
	query := `SELECT a.class_id::text||':'||a.stage AS id,a.feature_name AS name,a.effect_text AS effect,a.stage AS value,a.supplement_id::text,s.name AS supplement_name,a.source_page FROM ordem.supplement_survivor_stage a JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE a.class_id=?`
	if out.Category == "trails" {
		query = `SELECT a.trail_id::text||':'||a.stage AS id,a.name,a.effect_text AS effect,a.stage AS value,a.supplement_id::text,s.name AS supplement_name,a.source_page FROM ordem.supplement_survivor_trail_ability a JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE a.trail_id=? AND ` + visibleID("a.supplement_id", "a.trail_id", "trail")
	}
	if err := tx.WithContext(ctx).Raw(query, out.ID).Scan(&rows).Error; err != nil {
		return fmt.Errorf("encyclopedia survivor stages: %w", err)
	}
	for _, v := range rows {
		page := v.SourcePage
		refs := []Reference{{Supplement: &Supplement{ID: v.SupplementID, Name: v.SupplementName}, PageStart: &page, PageEnd: &page}}
		effect := v.Effect
		id := v.ID
		kind := ""
		if out.Category == "classes" && (v.Value == 2 || v.Value == 4) {
			kind = "trail"
		}
		*progression = append(*progression, Progression{Kind: kind, Unit: "stage", Value: v.Value, Name: v.Name, Effect: &effect, AbilityID: &id, References: refs})
		*abilities = append(*abilities, Ability{ID: v.ID, Name: v.Name, Effect: &effect, References: refs})
	}
	if out.Category != "classes" {
		return nil
	}
	var transitions []struct {
		Name           string
		RuleText       string
		Nex            float64
		SupplementID   string
		SupplementName string
		SourcePage     int
	}
	if err := tx.WithContext(ctx).Raw(`SELECT c.name,a.rule_text,a.nex,a.supplement_id::text,s.name AS supplement_name,a.source_page FROM ordem.supplement_survivor_transition a JOIN core.class_definition c ON c.id=a.target_class_id JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE a.class_id=? AND `+system("c"), out.ID).Scan(&transitions).Error; err != nil {
		return fmt.Errorf("encyclopedia survivor transitions: %w", err)
	}
	for _, v := range transitions {
		text := v.RuleText
		page := v.SourcePage
		*progression = append(*progression, Progression{Kind: "transition", Unit: "nex", Value: v.Nex, Name: v.Name, Effect: &text, References: []Reference{{Supplement: &Supplement{ID: v.SupplementID, Name: v.SupplementName}, PageStart: &page, PageEnd: &page}}})
	}
	return nil
}
func (r *GORMRepository) grants(ctx context.Context, tx *gorm.DB, out *Detail) error {
	p, ok := out.Details["properties"].([]Property)
	if !ok {
		return fmt.Errorf("encyclopedia invalid properties")
	}
	if out.Category == "classes" {
		var names []string
		if err := tx.WithContext(ctx).Raw(`SELECT p.name FROM core.class_proficiency g JOIN core.proficiency_definition p ON p.id=g.proficiency_id WHERE g.class_id=? AND `+system("p")+` ORDER BY p.name`, out.ID).Scan(&names).Error; err != nil {
			return fmt.Errorf("encyclopedia proficiencies: %w", err)
		}
		for _, name := range names {
			p = append(p, Property{Label: "Proficiência", Value: name})
		}
	}
	if out.Category == "origins" {
		var grants []struct {
			Name         *string
			Notes        *string
			ChoiceCount  int
			GrantGroup   int
			MasterChoice bool
		}
		if err := tx.WithContext(ctx).Raw(`SELECT s.name,g.notes,g.choice_count,g.grant_group,g.master_choice FROM ordem.origin_skill_grant g LEFT JOIN core.skill_definition s ON s.id=g.skill_id AND `+system("s")+` WHERE g.origin_id=? ORDER BY g.grant_group,s.name,g.id`, out.ID).Scan(&grants).Error; err != nil {
			return fmt.Errorf("encyclopedia origin grants: %w", err)
		}
		for _, g := range grants {
			label := fmt.Sprintf("Perícias — grupo %d", g.GrantGroup)
			if g.Name != nil {
				p = append(p, Property{Label: label, Value: *g.Name})
			}
			p = append(p, Property{Label: label + " — escolhas", Value: g.ChoiceCount}, Property{Label: label + " — escolha do mestre", Value: g.MasterChoice})
			if g.Notes != nil {
				p = append(p, Property{Label: label + " — observações", Value: *g.Notes})
			}
		}
	}
	out.Details["properties"] = p
	return nil
}

func (r *GORMRepository) versions(ctx context.Context, tx *gorm.DB, out *Detail) error {
	var rows []struct {
		Version          string
		PECost           *int
		AdditionalPECost *int
		RequiredCircle   *int
		AffinityRequired *bool
		Effect           *string
		SupplementID     *string
		SupplementName   *string
		SourcePage       *int
	}
	query := `SELECT COALESCE(t.tier,v.version) AS version,t.pe_cost,v.additional_pe_cost,v.required_circle,v.affinity_required,COALESCE(v.effect_text,t.effect) AS effect,v.supplement_id::text,s.name AS supplement_name,v.source_page FROM ordem.ritual_tier t FULL JOIN (SELECT vv.* FROM ordem.supplement_ritual_version vv WHERE ` + visibleID("vv.supplement_id", "vv.ability_id", "ability", "ability_detail", "ritual") + `) v ON v.ability_id=t.ability_id AND v.version=t.tier LEFT JOIN core.rpg_supplement s ON s.id=v.supplement_id WHERE COALESCE(t.ability_id,v.ability_id)=? ORDER BY CASE COALESCE(t.tier,v.version) WHEN 'normal' THEN 0 WHEN 'discente' THEN 1 ELSE 2 END`
	if err := tx.WithContext(ctx).Raw(query, out.ID).Scan(&rows).Error; err != nil {
		return fmt.Errorf("encyclopedia ritual versions: %w", err)
	}
	versions := []Version{}
	for _, v := range rows {
		version := Version{Version: v.Version, PECost: v.PECost, AdditionalPECost: v.AdditionalPECost, RequiredCircle: v.RequiredCircle, AffinityRequired: v.AffinityRequired, Effect: v.Effect, References: []Reference{}}
		if v.SupplementID != nil && v.SupplementName != nil {
			version.References = append(version.References, Reference{Supplement: &Supplement{ID: *v.SupplementID, Name: *v.SupplementName}, PageStart: v.SourcePage, PageEnd: v.SourcePage})
		}
		versions = append(versions, version)
	}
	out.Details["versions"] = versions
	return nil
}
func (r *GORMRepository) powerLinks(ctx context.Context, tx *gorm.DB, out *Detail) error {
	links := []Link{}
	query := `SELECT c.id::text,c.name,'classes' AS category FROM core.class_ability_unlock u JOIN core.class_definition c ON c.id=u.class_id WHERE u.ability_id=? AND ` + system("c") + ` UNION SELECT c.id::text,c.name,'trails' FROM core.archetype_ability_unlock u JOIN core.archetype_definition c ON c.id=u.archetype_id WHERE u.ability_id=? AND ` + system("c") + ` AND ` + visible("c", "trail") + ` ORDER BY category,name,id`
	if err := tx.WithContext(ctx).Raw(query, out.ID, out.ID).Scan(&links).Error; err != nil {
		return fmt.Errorf("encyclopedia power links: %w", err)
	}
	out.Details["links"] = links
	return nil
}
func (r *GORMRepository) relatedRules(ctx context.Context, tx *gorm.DB, out *Detail) error {
	links := []RelatedRule{}
	if strings.HasPrefix(out.ID, "supplement:") {
		id := strings.TrimPrefix(out.ID, "supplement:")
		query := `SELECT DISTINCT 'supplement:'||a.id::text AS id,a.name,l.relation_kind AS relation FROM ordem.supplement_rule_relation l JOIN ordem.supplement_rule a ON a.id=l.target_rule_id JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE l.source_rule_id=? AND ` + system("s") + ` AND ` + visible("a", "rule") + ` UNION SELECT 'supplement:'||a.id::text,a.name,'child' FROM ordem.supplement_rule a JOIN core.rpg_supplement s ON s.id=a.supplement_id WHERE a.parent_id=? AND ` + system("s") + ` AND ` + visible("a", "rule") + ` ORDER BY name,id`
		if err := tx.WithContext(ctx).Raw(query, id, id).Scan(&links).Error; err != nil {
			return fmt.Errorf("encyclopedia related rules: %w", err)
		}
	} else if strings.HasPrefix(out.ID, "condition:") {
		slug := strings.TrimPrefix(out.ID, "condition:")
		if err := tx.WithContext(ctx).Raw(`SELECT 'condition:'||b.slug AS id,b.name,l.relation_type AS relation FROM ordem.condition_relation l JOIN core.condition_definition a ON a.id=l.condition_id JOIN core.condition_definition b ON b.id=l.related_condition_id WHERE a.slug=? AND `+system("a")+` AND `+system("b")+` ORDER BY b.name,b.id`, slug).Scan(&links).Error; err != nil {
			return fmt.Errorf("encyclopedia condition relations: %w", err)
		}
	}
	out.Details["relatedRules"] = links
	return nil
}
func (r *GORMRepository) classificationReferences(ctx context.Context, tx *gorm.DB, ids []string) (map[string][]Reference, error) {
	refs := map[string][]Reference{}
	if len(ids) == 0 {
		return refs, nil
	}
	var rows []struct {
		ID             string
		SupplementID   string
		SupplementName string
		SourcePage     int
	}
	query := `SELECT c.ability_id::text AS id,c.supplement_id::text,s.name AS supplement_name,c.source_page FROM ordem.supplement_ability_classification c JOIN core.rpg_supplement s ON s.id=c.supplement_id WHERE c.ability_id IN ? AND ` + system("s") + ` AND ` + visibleID("c.supplement_id", "c.ability_id", "ability", "ability_detail") + ` ORDER BY c.supplement_id,c.source_page`
	if err := tx.WithContext(ctx).Raw(query, ids).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("encyclopedia classification references: %w", err)
	}
	for _, v := range rows {
		page := v.SourcePage
		refs[v.ID] = append(refs[v.ID], Reference{Supplement: &Supplement{ID: v.SupplementID, Name: v.SupplementName}, PageStart: &page, PageEnd: &page})
	}
	return refs, nil
}
