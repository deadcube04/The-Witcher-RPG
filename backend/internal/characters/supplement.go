package characters

import (
	"context"
	"errors"
	"fmt"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"

	"gorm.io/gorm"
)

type supplementAccess struct {
	IDs        []string
	Sources    map[string]map[string]bool
	Categories map[string]bool
	Rules      map[string]bool
}

func (r *Repository) ExpandRuleIDs(ctx context.Context, supplementID string, ruleIDs []string) ([]string, error) {
	if len(ruleIDs) == 0 {
		return []string{}, nil
	}
	var rules []supplements.Rule
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_rule").
		Select("id, parent_id, slug, is_optional").Where("supplement_id=? AND is_optional=true AND reference_only=false", supplementID).
		Order("source_page_start, slug").Scan(&rules).Error; err != nil {
		return nil, fmt.Errorf("load supplement rule families: %w", err)
	}
	return supplements.ExpandRuleIDs(rules, ruleIDs)
}

// Allows checks the permissions of the requested source, never the union of
// categories selected for unrelated books.
func (a supplementAccess) Allows(id, category string) bool {
	categories, ok := a.Sources[id]
	return ok && (category == "" || categories[category])
}

func (r *Repository) SupplementAccess(ctx context.Context, systemID string, campaignID, standaloneID *string, ruleIDs []string, standaloneSources ...[]string) (supplementAccess, error) {
	out := supplementAccess{IDs: []string{}, Sources: map[string]map[string]bool{}, Categories: map[string]bool{}, Rules: map[string]bool{}}
	ids := []string{}
	if len(standaloneSources) > 0 && standaloneSources[0] != nil {
		ids = standaloneSources[0]
	} else if standaloneID != nil {
		ids = append(ids, *standaloneID)
	}
	if campaignID != nil {
		if len(ids) > 0 || len(ruleIDs) > 0 {
			return out, apperr.ErrInvalid
		}
		if err := r.DB.WithContext(ctx).Table("ordem.campaign_supplement AS cs").Select("cs.supplement_id").Joins("JOIN core.campaign AS c ON c.id=cs.campaign_id").Where("cs.campaign_id=? AND (c.owner_user_id=? OR EXISTS(SELECT FROM core.campaign_invite_access a WHERE a.campaign_id=c.id AND a.user_id=?) OR EXISTS(SELECT FROM core.character_sheet sh JOIN core.rpg_character ch ON ch.id=sh.character_id WHERE ch.campaign_id=c.id AND sh.owner_user_id=?)) AND c.rpg_system_id=?", *campaignID, r.UserID, r.UserID, r.UserID, systemID).Order("cs.supplement_id").Scan(&out.IDs).Error; err != nil {
			return out, err
		}
		for _, id := range out.IDs {
			out.Sources[id] = map[string]bool{}
		}
		if len(out.IDs) == 0 {
			return out, nil
		}
		var categories []struct{ SupplementID, Category string }
		if err := r.DB.WithContext(ctx).Table("ordem.campaign_supplement_category").Select("supplement_id, category").Where("campaign_id=? AND supplement_id IN ?", *campaignID, out.IDs).Scan(&categories).Error; err != nil {
			return out, err
		}
		for _, row := range categories {
			out.Sources[row.SupplementID][row.Category] = true
			out.Categories[row.Category] = true
		}
		var rules []string
		if err := r.DB.WithContext(ctx).Table("ordem.campaign_supplement_rule AS cr").Select("sr.slug").Joins("JOIN ordem.supplement_rule AS sr ON sr.id=cr.rule_id AND sr.supplement_id=cr.supplement_id").Where("cr.campaign_id=? AND cr.supplement_id IN ?", *campaignID, out.IDs).Scan(&rules).Error; err != nil {
			return out, err
		}
		for _, slug := range rules {
			out.Rules[slug] = true
		}
		return out, nil
	}
	if len(ids) == 0 {
		if len(ruleIDs) > 0 {
			return out, apperr.ErrInvalid
		}
		return out, nil
	}
	if err := r.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("id IN ? AND rpg_system_id=?", ids, systemID).Order("id").Scan(&out.IDs).Error; err != nil {
		return out, err
	}
	if len(out.IDs) != len(ids) {
		return out, apperr.ErrInvalid
	}
	for _, id := range out.IDs {
		categories := map[string]bool{}
		available, err := supplements.SourceCategories(ctx, r.DB, id)
		if err != nil {
			return out, err
		}
		for _, category := range available {
			categories[category] = true
			out.Categories[category] = true
		}
		out.Sources[id] = categories
	}
	if len(ruleIDs) == 0 {
		return out, nil
	}
	var rules []supplements.Rule
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_rule").Select("id,parent_id,slug,is_optional").Where("supplement_id IN ? AND id IN ? AND is_optional=true AND reference_only=false", out.IDs, ruleIDs).Scan(&rules).Error; err != nil {
		return out, err
	}
	if len(rules) != len(ruleIDs) {
		return out, apperr.ErrInvalid
	}
	chosen := map[string]bool{}
	for _, rule := range rules {
		chosen[rule.ID] = true
		out.Rules[rule.Slug] = true
	}
	for _, rule := range rules {
		if rule.ParentID == nil || chosen[*rule.ParentID] {
			continue
		}
		var parent struct {
			Optional bool `gorm:"column:is_optional"`
		}
		if err := r.DB.WithContext(ctx).Table("ordem.supplement_rule").Select("is_optional").Where("id=?", *rule.ParentID).Take(&parent).Error; err != nil {
			return out, err
		}
		if parent.Optional {
			return out, apperr.ErrInvalid
		}
	}
	if out.Rules["evolucao-por-patentes"] && !out.Rules["jogando-sem-sanidade"] {
		return out, apperr.ErrInvalid
	}
	var deps []struct{ TargetRuleID string }
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_rule_relation").Select("target_rule_id").Where("supplement_id IN ? AND relation_kind='requires' AND source_rule_id IN ?", out.IDs, ruleIDs).Scan(&deps).Error; err != nil {
		return out, err
	}
	for _, dep := range deps {
		if !chosen[dep.TargetRuleID] {
			return out, apperr.ErrInvalid
		}
	}
	return out, nil
}

func (r *Repository) ExpandSelectedRules(ctx context.Context, ids, ruleIDs []string) ([]string, error) {
	if len(ruleIDs) == 0 {
		return []string{}, nil
	}
	if len(ids) == 0 {
		return nil, apperr.ErrInvalid
	}
	var rows []struct{ ID, SupplementID string }
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_rule").Select("id,supplement_id").Where("id IN ? AND supplement_id IN ? AND is_optional=true AND reference_only=false", ruleIDs, ids).Scan(&rows).Error; err != nil {
		return nil, err
	}
	if len(rows) != len(ruleIDs) {
		return nil, apperr.ErrInvalid
	}
	bySource := map[string][]string{}
	for _, row := range rows {
		bySource[row.SupplementID] = append(bySource[row.SupplementID], row.ID)
	}
	out := []string{}
	for _, id := range ids {
		expanded, err := r.ExpandRuleIDs(ctx, id, bySource[id])
		if err != nil {
			return nil, err
		}
		out = append(out, expanded...)
	}
	return out, nil
}

func (r *Repository) SurvivorSource(ctx context.Context, classID string, access supplementAccess) (string, error) {
	var id string
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_survivor_class").Select("supplement_id").Where("id=?", classID).Scan(&id).Error; err != nil {
		return "", err
	}
	if !access.Allows(id, "survivor") {
		return "", apperr.ErrCampaignRestriction
	}
	return id, nil
}

func (r *Repository) OriginSupplement(ctx context.Context, originID string) (string, error) {
	var row struct{ SupplementID *string }
	if err := r.DB.WithContext(ctx).Table("core.origin_definition").Select("supplement_id").Where("id=?", originID).Scan(&row).Error; err != nil {
		return "", fmt.Errorf("read origin supplement: %w", err)
	}
	return deref(row.SupplementID), nil
}

type survivorRule struct{ InitialPV, InitialPE, InitialSAN, PVPerStage, PEPerStage, SANPerStage int }

func (r *Repository) SurvivorRule(ctx context.Context, classID, supplementID string) (survivorRule, error) {
	var row survivorRule
	err := r.DB.WithContext(ctx).Table("ordem.supplement_survivor_class").Select("initial_pv, initial_pe, initial_san, pv_per_stage, pe_per_stage, san_per_stage").Where("id=? AND supplement_id=?", classID, supplementID).Take(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return row, apperr.ErrNotFound
	}
	return row, err
}

func (r *Repository) SupplementDefinitionAllowed(ctx context.Context, character domain.Character, table, id, category string) error {
	if table != "core.item_definition" && table != "core.ability_definition" && table != "core.origin_definition" && table != "core.archetype_definition" {
		return apperr.ErrInvalid
	}
	var row struct{ SupplementID *string }
	if err := r.DB.WithContext(ctx).Table(table).Select("supplement_id").Where("id=? AND rpg_system_id=?", id, character.SystemID).Take(&row).Error; err != nil {
		return err
	}
	if row.SupplementID == nil {
		return nil
	}
	access, err := r.SupplementAccess(ctx, character.SystemID, character.RuleCampaignID(), character.SupplementID, character.SupplementRuleIDs, character.SupplementIDs)
	if err != nil {
		return err
	}
	if !access.Allows(*row.SupplementID, category) {
		return apperr.ErrCampaignRestriction
	}
	var unresolved int64
	kinds := []string{category}
	switch table {
	case "core.item_definition":
		kinds = []string{"item", "item_detail"}
	case "core.ability_definition":
		kinds = []string{"ability", "ability_detail", "ritual"}
	case "core.origin_definition":
		kinds = []string{"origin"}
	case "core.archetype_definition":
		kinds = []string{"trail"}
	}
	if err := r.DB.WithContext(ctx).Table("ordem.supplement_review_target AS t").Joins("JOIN ordem.supplement_review_issue AS i ON i.id=t.issue_id").Where("i.resolved=false AND i.supplement_id=? AND t.target_id=? AND t.target_kind IN ?", *row.SupplementID, id, kinds).Count(&unresolved).Error; err != nil {
		return err
	}
	if unresolved > 0 {
		return apperr.ErrCampaignRestriction
	}
	return nil
}

func (r *Repository) ExistingSupplementContentAllowed(ctx context.Context, characterID string, access supplementAccess) error {
	checks := []struct{ query, category string }{
		{"SELECT DISTINCT d.supplement_id FROM core.character_item ci JOIN core.item_definition d ON d.id=ci.item_id WHERE ci.character_id=? AND d.supplement_id IS NOT NULL", "items"},
		{"SELECT DISTINCT d.supplement_id FROM core.character_attack ca JOIN core.item_definition d ON d.id=ca.source_item_id WHERE ca.character_id=? AND d.supplement_id IS NOT NULL", "items"},
		{"SELECT DISTINCT m.supplement_id FROM core.character_item ci JOIN ordem.character_item_modification cm ON cm.inventory_entry_id=ci.id JOIN ordem.item_modification m ON m.id=cm.modification_id WHERE ci.character_id=? AND m.supplement_id IS NOT NULL", "modifications"},
		{"SELECT DISTINCT d.supplement_id FROM core.character_ability ca JOIN core.ability_definition d ON d.id=ca.ability_id JOIN ordem.ritual rt ON rt.ability_id=d.id WHERE ca.character_id=? AND d.supplement_id IS NOT NULL", "rituals"},
		{"SELECT DISTINCT d.supplement_id FROM core.character_ability ca JOIN core.ability_definition d ON d.id=ca.ability_id WHERE ca.character_id=? AND d.supplement_id IS NOT NULL AND d.ability_type='TRAIL_ABILITY'", "trails"},
		{"SELECT DISTINCT d.supplement_id FROM core.character_ability ca JOIN core.ability_definition d ON d.id=ca.ability_id WHERE ca.character_id=? AND d.supplement_id IS NOT NULL AND d.ability_type NOT IN ('TRAIL_ABILITY','RITUAL')", "powers"},
		{"SELECT DISTINCT sc.supplement_id FROM core.character_ability ca JOIN ordem.supplement_ability_classification sc ON sc.ability_id=ca.ability_id WHERE ca.character_id=?", "powers"},
	}
	for _, check := range checks {
		var ids []string
		if err := r.DB.WithContext(ctx).Raw(check.query, characterID).Scan(&ids).Error; err != nil {
			return err
		}
		for _, id := range ids {
			if !access.Allows(id, check.category) {
				return apperr.ErrInUse
			}
		}
	}
	return r.existingPowerChoiceSourcesAllowed(ctx, characterID, access)
}

func (r *Repository) existingPowerChoiceSourcesAllowed(ctx context.Context, characterID string, access supplementAccess) error {
	dependencies, err := supplements.CharacterPowerChoiceDependencies(ctx, r.DB, characterID)
	if err != nil {
		return err
	}
	return supplements.ValidatePowerChoiceDependencies(dependencies, access.Allows)
}

func (r *Repository) SurvivorTrailValid(ctx context.Context, trailID, classID, supplementID string) (bool, error) {
	var count int64
	err := r.DB.WithContext(ctx).Table("ordem.supplement_survivor_trail").Where("id=? AND class_id=? AND supplement_id=?", trailID, classID, supplementID).Count(&count).Error
	return count == 1, err
}

func (r *Repository) ClassSlug(ctx context.Context, classID string) (string, error) {
	var slug string
	if err := r.DB.WithContext(ctx).Table("core.class_definition").Select("slug").Where("id=?", classID).Scan(&slug).Error; err != nil {
		return "", fmt.Errorf("class slug: %w", err)
	}
	if slug == "" {
		return "", apperr.ErrNotFound
	}
	return slug, nil
}

func (r *Repository) Trail(ctx context.Context, trailID, classID, systemID string) (string, error) {
	var row struct{ SupplementID *string }
	err := r.DB.WithContext(ctx).Table("core.archetype_definition").Select("supplement_id").Where("id=? AND class_id=? AND rpg_system_id=?", trailID, classID, systemID).Take(&row).Error
	if err != nil {
		return "", err
	}
	if row.SupplementID == nil {
		return "", nil
	}
	return *row.SupplementID, nil
}

func (a supplementAccess) IDsFor(category string) []string {
	result := []string{}
	for _, id := range a.IDs {
		if a.Allows(id, category) {
			result = append(result, id)
		}
	}
	return result
}
func (a supplementAccess) PowerSources() []supplements.PowerSource {
	result := []supplements.PowerSource{}
	for _, id := range a.IDs {
		result = append(result, supplements.PowerSource{ID: id, Powers: a.Allows(id, "powers"), Trails: a.Allows(id, "trails")})
	}
	return result
}
