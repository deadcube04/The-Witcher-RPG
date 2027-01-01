package supplements

import (
	"context"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"

	"gorm.io/gorm"
)

func (s *Service) populatePowerChoices(ctx context.Context, id string, d domain.OrdemData, p Power, allowTargets bool) (Power, error) {
	p.ChoiceTargets = []PowerChoice{}
	p.ChoiceKind = "improve-dt"
	maxRank := 2
	if p.Slug == "as02-dominar-habilidade-ritualistica" {
		p.ChoiceKind = "ritual-mastery"
		maxRank = 1
	}
	var selected []PowerChoice
	err := s.db.WithContext(ctx).Raw(`SELECT a.id,a.name,COALESCE(ad.effect_text,a.description,'') AS effect_text,pc.rank
 FROM ordem.character_power_choice pc JOIN core.ability_definition a ON a.id=pc.target_id
 JOIN core.character_sheet sh ON sh.character_id=pc.character_id
 LEFT JOIN ordem.supplement_ability_detail ad ON ad.ability_id=a.id WHERE pc.character_id=? AND pc.power_id=? AND sh.owner_user_id=? ORDER BY a.name`, id, p.ID, s.userID).Scan(&selected).Error
	if err != nil {
		return p, err
	}
	var targets []PowerChoice
	if !allowTargets {
		p.ChoiceTargets = mergePowerChoiceTargets(selected, nil, maxRank, false)
		p.Selected = len(selected) > 0
		return p, nil
	}
	if p.ChoiceKind == "improve-dt" {
		err = s.db.WithContext(ctx).Raw(`SELECT DISTINCT a.id,a.name,COALESCE(ad.effect_text,a.description,'') AS effect_text
  FROM core.ability_definition a LEFT JOIN ordem.ritual r ON r.ability_id=a.id
  LEFT JOIN ordem.supplement_ability_detail ad ON ad.ability_id=a.id
  WHERE a.id<>? AND (
    EXISTS(SELECT 1 FROM core.character_ability ca WHERE ca.character_id=? AND ca.ability_id=a.id)
    OR EXISTS(SELECT 1 FROM core.origin_ability oa WHERE oa.origin_id=? AND oa.ability_id=a.id))
  AND ((a.ability_type='RITUAL' AND COALESCE(lower(r.resistance_text),'') NOT IN ('','nenhuma','nenhum','-','—'))
    OR (a.ability_type<>'RITUAL' AND COALESCE(ad.effect_text,a.description,'') ~* '\mDT\M'))
  ORDER BY a.name`, p.ID, id, d.OriginID).Scan(&targets).Error
	} else {
		progression := d.NEX
		if d.ProgressionMode == "level-nex" && d.Level != nil {
			progression = *d.Level * 5
		}
		var trained, rituals int64
		err = s.db.WithContext(ctx).Raw(`SELECT count(*) FROM core.character_skill cs JOIN core.skill_definition sk ON sk.id=cs.skill_id JOIN core.skill_training_level tl ON tl.id=cs.training_level_id WHERE cs.character_id=? AND sk.slug='ocultismo' AND tl.bonus>=5`, id).Scan(&trained).Error
		if err != nil {
			return p, err
		}
		err = s.db.WithContext(ctx).Raw(`SELECT count(*) FROM core.character_ability ca JOIN ordem.ritual r ON r.ability_id=ca.ability_id WHERE ca.character_id=?`, id).Scan(&rituals).Error
		if err != nil {
			return p, err
		}
		if d.Attributes.Intellect >= 3 && trained > 0 && rituals > 0 && progression >= 15 {
			// The ordinary base trails are eligible. Supplement trail abilities are
			// available only if that supplement's trail category is actually enabled.
			err = s.db.WithContext(ctx).Raw(`SELECT DISTINCT a.id,a.name,COALESCE(ad.effect_text,a.description,'') AS effect_text
    FROM core.archetype_ability_unlock u JOIN core.archetype_definition ar ON ar.id=u.archetype_id
    JOIN core.class_definition cl ON cl.id=ar.class_id JOIN core.ability_definition a ON a.id=u.ability_id
    LEFT JOIN ordem.supplement_ability_detail ad ON ad.ability_id=a.id
    JOIN core.rpg_character ch ON ch.id=? AND ch.rpg_system_id=a.rpg_system_id
    WHERE cl.slug='ocultista' AND u.required_progression<=? AND (ar.id<>COALESCE(?::uuid,'00000000-0000-0000-0000-000000000000'::uuid))
    AND (a.supplement_id IS NULL OR EXISTS(SELECT 1 FROM ordem.campaign_supplement_category csc WHERE csc.campaign_id=ch.campaign_id AND csc.supplement_id=a.supplement_id AND csc.category='trails') OR EXISTS(SELECT 1 FROM ordem.character_supplement cs WHERE cs.character_id=ch.id AND cs.supplement_id=a.supplement_id))
    ORDER BY a.name`, id, progression, d.TrailID).Scan(&targets).Error
		}
	}
	if err != nil {
		return p, err
	}
	p.ChoiceTargets = mergePowerChoiceTargets(selected, targets, maxRank, allowTargets)
	p.Selected = len(selected) > 0
	return p, nil
}

func mergePowerChoiceTargets(selected, targets []PowerChoice, maxRank int, allowTargets bool) []PowerChoice {
	if !allowTargets {
		targets = nil
	}
	out := []PowerChoice{}
	ranks := map[string]int{}
	for _, c := range selected {
		ranks[c.ID] = c.Rank
	}
	for _, c := range targets {
		c.Available = true
		c.Rank = ranks[c.ID]
		c.MaxRank = maxRank
		out = append(out, c)
		delete(ranks, c.ID)
	}
	for _, c := range selected {
		if _, ok := ranks[c.ID]; ok {
			c.Available = false
			c.MaxRank = maxRank
			out = append(out, c)
		}
	}
	return out
}

func (s *Service) SetPowerChoiceForSources(ctx context.Context, sources []PowerSource, characterID string, d domain.OrdemData, powerID, targetID string, rank int, confirmDependencies bool) error {
	return s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		membership, err := lockPowerChoiceMembership(ctx, tx, characterID, s.userID)
		if err != nil {
			return err
		}
		// Removal is always permitted for the owner, even if an older choice has
		// become unavailable (for example after changing class or prerequisites).
		if rank == 0 {
			return tx.Exec("DELETE FROM ordem.character_power_choice WHERE character_id=? AND power_id=? AND target_id=?", characterID, powerID, targetID).Error
		}
		access, err := readLockedPowerChoiceAccess(ctx, tx, characterID, membership.sourceCampaign())
		if err != nil {
			return err
		}
		svc := NewService(tx, s.userID)
		available, err := svc.PowersForSources(ctx, access.filter(sources), characterID, d)
		if err != nil {
			return err
		}
		for _, p := range available {
			if p.ID != powerID || p.ChoiceKind == "" {
				continue
			}
			if rank < 1 || rank > 2 {
				return apperr.ErrInvalid
			}
			for _, target := range p.ChoiceTargets {
				if target.ID != targetID || !target.Available || rank > target.MaxRank {
					continue
				}
				if p.ChoiceKind == "ritual-mastery" {
					if !confirmDependencies {
						return apperr.ErrInvalid
					}
					var n int64
					if err := tx.Table("ordem.character_power_choice").Where("character_id=? AND power_id=? AND target_id<>?", characterID, powerID, targetID).Count(&n).Error; err != nil {
						return err
					}
					if n >= 3 {
						return apperr.ErrInvalid
					}
				}
				if err := validatePowerChoicePair(ctx, tx, powerID, targetID, access); err != nil {
					return err
				}
				return tx.Exec(`INSERT INTO ordem.character_power_choice(character_id,power_id,target_id,rank) VALUES (?,?,?,?)
     ON CONFLICT(character_id,power_id,target_id) DO UPDATE SET rank=EXCLUDED.rank`, characterID, powerID, targetID, rank).Error
			}
			return apperr.ErrInvalid
		}
		return apperr.ErrCampaignRestriction
	})
}
