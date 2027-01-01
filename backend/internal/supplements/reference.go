package supplements

import (
	"context"
	"errors"

	"RPG-manager/backend/internal/apperr"

	"gorm.io/gorm"
)

type ThreatReference struct {
	ID           string `json:"id"`
	SupplementID string `json:"supplementId,omitempty"`
	Name         string `json:"name"`
	Description  string `json:"description"`
	SourcePage   int    `json:"sourcePage" gorm:"column:supplement_page_start"`
}
type CompanionReference struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	SupplementID string `json:"supplementId"`
	RuleSummary  string `json:"ruleSummary"`
	SourcePage   int    `json:"sourcePage"`
	Progress     int    `json:"progress"`
	Goal         int    `json:"goal"`
	MetricLabel  string `json:"metricLabel"`
}
type RetentionReference struct {
	ID         string `json:"id"`
	EntryID    string `json:"entryId"`
	RitualName string `json:"ritualName"`
	Effort     int    `json:"effort"`
	Prepared   bool   `json:"prepared"`
}
type Reference struct {
	Links           []CompanionReference `json:"links"`
	RetainedRituals []RetentionReference `json:"retainedRituals"`
	SupplementID    *string              `json:"supplementId"`
	SupplementIDs   []string             `json:"supplementIds,omitempty"`
	Rules           []Rule               `json:"rules"`
	Threats         []ThreatReference    `json:"threats"`
	Companions      []CompanionReference `json:"companions"`
}

func (s *Service) Reference(ctx context.Context, characterID string) (Reference, error) {
	out := Reference{Rules: []Rule{}, Threats: []ThreatReference{}, Companions: []CompanionReference{}, RetainedRituals: []RetentionReference{}, Links: []CompanionReference{}}
	var character struct{ CampaignID *string }
	err := s.db.WithContext(ctx).Table("core.rpg_character AS c").Select("CASE WHEN c.character_type='PLAYER' THEN c.campaign_id END AS campaign_id").Joins("JOIN core.character_sheet AS sh ON sh.character_id=c.id").Where("c.id=? AND sh.owner_user_id=?", characterID, s.userID).Take(&character).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return out, apperr.ErrNotFound
	}
	if err != nil {
		return out, err
	}
	var sources []string
	var threatSources []string
	var ruleIDs []string

	if character.CampaignID != nil {
		if err := s.db.WithContext(ctx).Table("ordem.campaign_supplement").Select("supplement_id").Where("campaign_id=?", *character.CampaignID).Order("supplement_id").Scan(&sources).Error; err != nil {
			return out, err
		}
		if err := s.db.WithContext(ctx).Table("ordem.campaign_supplement_rule").Select("rule_id").Where("campaign_id=?", *character.CampaignID).Scan(&ruleIDs).Error; err != nil {
			return out, err
		}
		if err := s.db.WithContext(ctx).Table("ordem.campaign_supplement_category").Select("supplement_id").Where("campaign_id=? AND category='threats'", *character.CampaignID).Scan(&threatSources).Error; err != nil {
			return out, err
		}
	} else {
		if err := s.db.WithContext(ctx).Table("ordem.character_supplement").Select("supplement_id").Where("character_id=?", characterID).Order("supplement_id").Scan(&sources).Error; err != nil {
			return out, err
		}
		if err := s.db.WithContext(ctx).Table("ordem.character_supplement_rule").Select("rule_id").Where("character_id=?", characterID).Scan(&ruleIDs).Error; err != nil {
			return out, err
		}
		threatSources = sources
	}
	if err := s.db.WithContext(ctx).Table("ordem.character_ritual_retention").Select("id,entry_id,ritual_name,effort,prepared").Where("character_id=?", characterID).Order("created_at,id").Scan(&out.RetainedRituals).Error; err != nil {
		return out, err
	}
	if len(sources) == 0 {
		return out, nil
	}
	out.SupplementID = &sources[0]
	out.SupplementIDs = sources
	if err := s.db.WithContext(ctx).Table("ordem.supplement_rule").Select("id, supplement_id, parent_id, slug, name, is_optional, reference_only, source_page_start, rule_text").Where("supplement_id IN ? AND (reference_only=true OR is_optional=false OR id IN ?)", sources, ruleIDs).Order("source_page_start, name").Scan(&out.Rules).Error; err != nil {
		return out, err
	}
	hiddenRules, err := s.HiddenTargetsForSources(ctx, sources, []string{"rule"})
	if err != nil {
		return out, err
	}
	visibleRules := out.Rules[:0]
	for _, rule := range out.Rules {
		if !hiddenRules[rule.ID] {
			visibleRules = append(visibleRules, rule)
		}
	}
	out.Rules = visibleRules
	if len(threatSources) > 0 {
		if err := s.db.WithContext(ctx).Table("core.rpg_character").Select("id, supplement_id, name, LEFT(COALESCE(description,''),240) AS description, supplement_page_start").Where("supplement_id IN ? AND character_type='THREAT'", threatSources).Order("name").Scan(&out.Threats).Error; err != nil {
			return out, err
		}
		hiddenThreats, err := s.HiddenTargetsForSources(ctx, threatSources, []string{"threat"})
		if err != nil {
			return out, err
		}
		visibleThreats := out.Threats[:0]
		for _, threat := range out.Threats {
			if !hiddenThreats[threat.ID] {
				visibleThreats = append(visibleThreats, threat)
			}
		}
		out.Threats = visibleThreats
	}
	if character.CampaignID != nil {
		// Only assigned active companions are projected; never expose custom titles,
		// GM notes, phase, unrelated operations or the other characters' bindings.
		if err := s.db.WithContext(ctx).Raw(`SELECT o.id,t.title AS name,t.supplement_id,t.rule_summary,t.page_start AS source_page,o.progress,o.goal,t.metric_label
   FROM ordem.campaign_operation o
   JOIN ordem.supplement_operation_template t ON t.id=o.template_id
   JOIN ordem.campaign_supplement cs ON cs.campaign_id=o.campaign_id AND cs.supplement_id=t.supplement_id
   JOIN core.rpg_character c ON c.id=o.character_id AND c.campaign_id=o.campaign_id
   JOIN core.character_sheet sh ON sh.character_id=c.id
   WHERE o.campaign_id=? AND o.character_id=? AND sh.owner_user_id=? AND o.status='active'
   AND t.kind IN ('ally','animal')
   AND (t.dependency_id IS NULL OR EXISTS (SELECT 1 FROM ordem.campaign_supplement dep WHERE dep.campaign_id=o.campaign_id AND dep.supplement_id=t.dependency_id))
   ORDER BY t.title`, *character.CampaignID, characterID, s.userID).Scan(&out.Companions).Error; err != nil {
			return out, err
		}
		if err := s.db.WithContext(ctx).Raw(`SELECT o.id,t.title AS name,t.supplement_id,t.rule_summary,t.page_start AS source_page,o.progress,o.goal,t.metric_label
  FROM ordem.campaign_operation o JOIN ordem.supplement_operation_template t ON t.id=o.template_id
  JOIN ordem.campaign_supplement cs ON cs.campaign_id=o.campaign_id AND cs.supplement_id=t.supplement_id
  JOIN core.rpg_character c ON c.id=? AND c.campaign_id=o.campaign_id
  JOIN core.character_sheet sh ON sh.character_id=c.id
  WHERE o.campaign_id=? AND sh.owner_user_id=? AND o.status='active' AND t.kind='transmission'
  AND (o.character_id=c.id OR EXISTS(SELECT 1 FROM ordem.campaign_operation_participant p WHERE p.operation_id=o.id AND p.character_id=c.id))
  ORDER BY t.title`, characterID, *character.CampaignID, s.userID).Scan(&out.Links).Error; err != nil {
			return out, err
		}

	}
	return out, nil
}
