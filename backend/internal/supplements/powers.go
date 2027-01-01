package supplements

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"

	"gorm.io/gorm"
)

type PowerChoice struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	EffectText string `json:"effectText"`
	Rank       int    `json:"rank"`
	MaxRank    int    `json:"maxRank"`
	Available  bool   `json:"available"`
}
type Power struct {
	Automatic           bool          `json:"automatic,omitempty" gorm:"-"`
	GuidedChoice        bool          `json:"guidedChoice,omitempty" gorm:"-"`
	NEXBased            bool          `json:"nexBased,omitempty" gorm:"-"`
	Slug                string        `json:"-"`
	ChoiceKind          string        `json:"choiceKind,omitempty" gorm:"-"`
	ChoiceTargets       []PowerChoice `json:"choiceTargets,omitempty" gorm:"-"`
	ID                  string        `json:"id"`
	SupplementID        string        `json:"supplementId,omitempty"`
	Name                string        `json:"name"`
	AbilityType         string        `json:"abilityType"`
	EffectText          string        `json:"effectText"`
	PrerequisiteText    *string       `json:"prerequisiteText"`
	AffinityEffect      *string       `json:"affinityEffect"`
	SourcePage          int           `json:"sourcePage"`
	RequiredProgression *float64      `json:"requiredProgression"`
	Selected            bool          `json:"selected"`
}

func (s *Service) Powers(ctx context.Context, supplementID, characterID string, d domain.OrdemData, allowPowers, allowTrails bool) ([]Power, error) {
	out := []Power{}
	if supplementID == "" || (!allowPowers && !allowTrails) {
		return out, nil
	}
	var npc bool
	if err := s.db.WithContext(ctx).Raw("SELECT EXISTS(SELECT FROM core.rpg_character c JOIN core.character_sheet sh ON sh.character_id=c.id WHERE c.id=? AND c.character_type='NPC' AND sh.owner_user_id=?)", characterID, s.userID).Scan(&npc).Error; err != nil {
		return nil, fmt.Errorf("read power restrictions: %w", err)
	}
	var rows []Power
	err := s.db.WithContext(ctx).Table("core.ability_definition AS a").Select(`a.id, a.slug, a.name, a.ability_type, COALESCE(ad.effect_text,a.description,'') AS effect_text,
		ad.prerequisite_text, ad.affinity_effect, COALESCE(a.supplement_page_start, ac.source_page) AS source_page`).
		Joins("LEFT JOIN ordem.supplement_ability_detail AS ad ON ad.ability_id=a.id").
		Joins("LEFT JOIN ordem.supplement_ability_classification AS ac ON ac.ability_id=a.id AND ac.supplement_id=?", supplementID).
		Where("(a.supplement_id=? OR ac.supplement_id=?) AND a.ability_type NOT IN ('RITUAL','ORIGIN_POWER')", supplementID, supplementID).
		Order("a.name").Scan(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("supplement powers: %w", err)
	}
	hidden, err := s.HiddenTargets(ctx, supplementID, []string{"ability", "ability_detail"})
	if err != nil {
		return nil, err
	}
	var selectedIDs []string
	if err := s.db.WithContext(ctx).Table("core.character_ability").Select("ability_id").Where("character_id=?", characterID).Scan(&selectedIDs).Error; err != nil {
		return nil, err
	}
	selected := map[string]bool{}
	for _, id := range selectedIDs {
		selected[id] = true
	}
	for _, row := range rows {
		row.SupplementID = supplementID
		row.NEXBased = strings.HasPrefix(row.Slug, "as07-monstruoso-")
		if hidden[row.ID] {
			continue
		}
		if row.Slug == "as01-reter-ritual-de-combate" {
			var eligible int64
			if !allowPowers || d.Attributes.Intellect < 2 || characterID == "00000000-0000-0000-0000-000000000000" {
				continue
			}
			err := s.db.WithContext(ctx).Raw(`SELECT count(*) FROM core.rpg_character ch JOIN core.character_sheet sh ON sh.character_id=ch.id
    WHERE ch.id=? AND sh.owner_user_id=? AND EXISTS(SELECT 1 FROM core.character_ability ca JOIN ordem.ritual r ON r.ability_id=ca.ability_id WHERE ca.character_id=ch.id AND r.circle=1)
    AND (EXISTS(SELECT 1 FROM ordem.character_supplement_rule cs JOIN ordem.supplement_rule r ON r.id=cs.rule_id WHERE cs.character_id=ch.id AND r.slug='as01-ref-reter-ritual')
    OR EXISTS(SELECT 1 FROM ordem.campaign_supplement_rule cs JOIN ordem.supplement_rule r ON r.id=cs.rule_id WHERE cs.campaign_id=ch.campaign_id AND ch.character_type='PLAYER' AND r.slug='as01-ref-reter-ritual'))`, characterID, s.userID).Scan(&eligible).Error
			if err != nil {
				return nil, err
			}
			if eligible == 0 {
				continue
			}
		}
		if row.Slug == "as01-habilidade-aprimorada" || row.Slug == "as02-dominar-habilidade-ritualistica" {
			if !allowPowers || characterID == "00000000-0000-0000-0000-000000000000" {
				continue
			}
			allowTargets := true
			if row.Slug == "as02-dominar-habilidade-ritualistica" && !npc {
				var classCount int64
				if err := s.db.WithContext(ctx).Raw(`SELECT count(*) FROM core.character_class cc
 JOIN core.class_definition cl ON cl.id=cc.class_id JOIN core.character_sheet sh ON sh.character_id=cc.character_id
 WHERE cc.character_id=? AND sh.owner_user_id=? AND cl.slug='ocultista'`, characterID, s.userID).Scan(&classCount).Error; err != nil {
					return nil, err
				}
				allowTargets = classCount > 0
			}
			row, e := s.populatePowerChoices(ctx, characterID, d, row, allowTargets)
			if e != nil {
				return nil, e
			}
			// Persisted mastery choices remain visible for removal after a class
			// change, without offering other ritual abilities to non-Ocultistas.
			if !allowTargets && !row.Selected {
				continue
			}
			out = append(out, row)
			continue
		}
		if npc && allowPowers && allowTrails {
			row.Selected = selected[row.ID]
			out = append(out, row)
			continue
		}
		if row.AbilityType == "TRAIL_ABILITY" {
			if !allowTrails || d.TrailID == nil {
				continue
			}
			var unlock struct{ RequiredProgression float64 }
			err := s.db.WithContext(ctx).Table("core.archetype_ability_unlock").Select("required_progression").Where("archetype_id=? AND ability_id=?", *d.TrailID, row.ID).Take(&unlock).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue
			}
			if err != nil {
				return nil, err
			}
			row.RequiredProgression = &unlock.RequiredProgression
		} else if row.AbilityType == "CLASS_POWER" {
			if !allowPowers || d.ClassID == "" {
				continue
			}
			var unlock struct{ RequiredProgression float64 }
			err := s.db.WithContext(ctx).Table("core.class_ability_unlock").Select("required_progression").Where("class_id=? AND ability_id=?", d.ClassID, row.ID).Take(&unlock).Error
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue
			}
			if err != nil {
				return nil, err
			}
			row.RequiredProgression = &unlock.RequiredProgression
		} else if !allowPowers {
			continue
		}
		row.Selected = selected[row.ID]
		out = append(out, row)
	}
	return out, nil
}

func (s *Service) SetPower(ctx context.Context, supplementID, characterID string, d domain.OrdemData, allowPowers, allowTrails bool, powerID string, selected bool) error {
	available, err := s.Powers(ctx, supplementID, characterID, d, allowPowers, allowTrails)
	if err != nil {
		return err
	}
	var power *Power
	for i := range available {
		if available[i].ID == powerID {
			power = &available[i]
			break
		}
	}
	if power == nil {
		return apperr.ErrCampaignRestriction
	}
	if power.ChoiceKind != "" {
		return apperr.ErrInvalid
	}
	if selected == power.Selected {
		return nil
	}
	if selected {
		progression := d.NEX
		if !power.NEXBased && d.ProgressionMode == "level-nex" && d.Level != nil {
			progression = *d.Level * 5
		}
		if power.RequiredProgression != nil && float64(progression) < *power.RequiredProgression {
			return apperr.ErrCampaignRestriction
		}
		return s.db.WithContext(ctx).Exec("INSERT INTO core.character_ability(character_id,ability_id,rpg_system_id) SELECT ?,?,c.rpg_system_id FROM core.rpg_character c WHERE c.id=?", characterID, powerID, characterID).Error
	}
	return s.db.WithContext(ctx).Exec("DELETE FROM core.character_ability WHERE character_id=? AND ability_id=?", characterID, powerID).Error
}

type PowerSource struct {
	ID             string
	Powers, Trails bool
}

func (s *Service) PowersForSources(ctx context.Context, sources []PowerSource, characterID string, d domain.OrdemData) ([]Power, error) {
	out := []Power{}
	seen := map[string]bool{}
	for _, source := range sources {
		rows, err := s.Powers(ctx, source.ID, characterID, d, source.Powers, source.Trails)
		if err != nil {
			return nil, err
		}
		for _, row := range rows {
			if !seen[row.ID] {
				out = append(out, row)
				seen[row.ID] = true
			}
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out, nil
}
func (s *Service) SetPowerForSources(ctx context.Context, sources []PowerSource, characterID string, d domain.OrdemData, powerID string, selected bool) error {
	for _, source := range sources {
		err := s.SetPower(ctx, source.ID, characterID, d, source.Powers, source.Trails, powerID, selected)
		if errors.Is(err, apperr.ErrCampaignRestriction) {
			continue
		}
		return err
	}
	return apperr.ErrCampaignRestriction
}
