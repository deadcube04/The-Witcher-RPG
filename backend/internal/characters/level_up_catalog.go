package characters

import (
	"context"
	"errors"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

type progressionAbility struct {
	ID, Slug, Name, AbilityType, EffectText string
	RequiredProgression                     float64
	Trail                                   bool
}

func automaticProgressionAbility(row progressionAbility) bool {
	if row.Trail {
		return row.AbilityType == "TRAIL_ABILITY"
	}
	switch row.AbilityType {
	case "CLASS_POWER", "CLASS_POWER_SHARED", "CLASS_POWER_SLOT", "TRAIL_SLOT", "PROGRESSION_CHOICE", "RITUAL", "ORIGIN_POWER", "GENERAL_POWER", "PARANORMAL_POWER":
		return false
	}
	for _, part := range []string{"aumento-de-atributo", "aumento-atributo", "grau-de-treinamento", "grau-treinamento", "versatilidade", "habilidade-de-trilha", "habilidade-trilha", "poder-de-classe", "poder-de-combatente", "poder-de-especialista", "poder-de-ocultista"} {
		if strings.Contains(row.Slug, part) {
			return false
		}
	}
	return true
}

func (r *Repository) fixedProgressionRows(ctx context.Context, ch domain.Character, to int) ([]progressionAbility, error) {
	result := []progressionAbility{}
	if to < 5 {
		return result, nil
	}
	var rows []progressionAbility
	q := `SELECT a.id,a.slug,a.name,a.ability_type,coalesce(a.description,'') AS effect_text,u.required_progression,false AS trail
 FROM core.class_ability_unlock u JOIN core.ability_definition a ON a.id=u.ability_id
 WHERE u.class_id=? AND a.rpg_system_id=? AND u.required_progression<=?
 UNION ALL
 SELECT a.id,a.slug,a.name,a.ability_type,coalesce(a.description,'') AS effect_text,u.required_progression,true AS trail
 FROM core.archetype_ability_unlock u JOIN core.ability_definition a ON a.id=u.ability_id
 WHERE u.archetype_id=? AND a.rpg_system_id=? AND u.required_progression<=?
 ORDER BY required_progression,name`
	if err := r.DB.WithContext(ctx).Raw(q, ch.SystemData.ClassID, ch.SystemID, max(to, ch.SystemData.NEX), ch.SystemData.TrailID, ch.SystemID, max(to, ch.SystemData.NEX)).Scan(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		limit := to
		if strings.HasPrefix(row.Slug, "as07-monstruoso-") {
			limit = ch.SystemData.NEX
		}
		if row.RequiredProgression < 5 || row.RequiredProgression > float64(limit) {
			continue
		}
		if !automaticProgressionAbility(row) {
			continue
		}
		category := "powers"
		if row.Trail {
			category = "trails"
		}
		if err := r.SupplementDefinitionAllowed(ctx, ch, "core.ability_definition", row.ID, category); err != nil {
			if errors.Is(err, apperr.ErrCampaignRestriction) {
				continue
			}
			return nil, err
		}
		result = append(result, row)
	}
	return result, nil
}

func (r *Repository) grantFixedProgression(ctx context.Context, ch domain.Character, from, to int) ([]LevelUpGain, error) {
	result := []LevelUpGain{}
	rows, err := r.fixedProgressionRows(ctx, ch, to)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	for _, row := range rows {
		if seen[row.ID] {
			continue
		}
		seen[row.ID] = true
		op := r.DB.WithContext(ctx).Exec("INSERT INTO core.character_ability(character_id,ability_id,rpg_system_id,acquisition_source,acquired_at_progression) VALUES (?,?,?,'assisted-fixed',?) ON CONFLICT(character_id,ability_id) DO NOTHING", ch.ID, row.ID, ch.SystemID, row.RequiredProgression)
		if op.Error != nil {
			return nil, op.Error
		}
		if op.RowsAffected == 0 {
			if err := r.DB.WithContext(ctx).Exec("UPDATE core.character_ability SET acquisition_source='assisted-fixed' WHERE character_id=? AND ability_id=? AND acquisition_source IS DISTINCT FROM 'assisted-fixed'", ch.ID, row.ID).Error; err != nil {
				return nil, err
			}
		}
		if op.RowsAffected > 0 {
			result = append(result, LevelUpGain{Kind: "automatic", Name: row.Name, Detail: "Habilidade fixa adicionada à ficha.", Milestone: int(row.RequiredProgression), AbilityID: row.ID})
		} else if int(row.RequiredProgression) > from {
			result = append(result, LevelUpGain{Kind: "automatic", Name: row.Name, Detail: "Habilidade fixa já registrada na ficha.", Milestone: int(row.RequiredProgression), AbilityID: row.ID})
		}
	}
	var schedule []struct {
		Nex         int
		Name, Bonus string
	}
	if err := r.DB.WithContext(ctx).Raw(`SELECT s.nex,coalesce(a.name,s.ability_slug) AS name,s.bonus FROM ordem.class_schedule s
 JOIN core.class_definition c ON c.slug=s.class_slug AND c.id=?
 LEFT JOIN core.ability_definition a ON a.slug=s.ability_slug AND a.rpg_system_id=c.rpg_system_id AND a.supplement_id IS NULL
 WHERE s.kind='feature' AND s.nex>? AND s.nex<=? ORDER BY s.nex,s.ability_slug`, ch.SystemData.ClassID, from, to).Scan(&schedule).Error; err != nil {
		return nil, err
	}
	for _, row := range schedule {
		result = append(result, LevelUpGain{Kind: "automatic", Name: row.Name, Detail: "Novo patamar: " + row.Bonus, Milestone: row.Nex})
	}
	return result, nil
}

// AssistedPowerProtection distinguishes automatic grants from guided choices.
type AssistedPowerProtection struct {
	Automatic, GuidedChoice bool
}

func assistedPowerProtectionForSource(source string) AssistedPowerProtection {
	return AssistedPowerProtection{Automatic: source == "assisted-fixed", GuidedChoice: source == "assisted-choice"}
}

// Both automatic grants and completed guided choices must remain in the sheet:
// deleting them through the generic editor would lose the consumed award.
func (p AssistedPowerProtection) guardMutation(selected bool) (bool, error) {
	if !p.Automatic && !p.GuidedChoice {
		return false, nil
	}
	if !selected {
		return true, apperr.ErrCampaignRestriction
	}
	return true, nil
}

// Base class powers and acquired abilities were not part of the supplement
// catalog. Show them alongside it without widening other sheets' choices.
func (s *Character) AssistedPowers(ctx context.Context, id string) ([]supplements.Power, map[string]AssistedPowerProtection, error) {
	ch, err := s.repo.Character(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	out := []supplements.Power{}
	allowedChoices := ch.AssistedLevelUp
	if !allowedChoices && ch.CampaignID != nil {
		var pending int64
		if err := s.repo.DB.WithContext(ctx).Table("ordem.character_level_up").Where("character_id=? AND completed_at IS NULL", id).Count(&pending).Error; err != nil {
			return nil, nil, err
		}
		allowedChoices = pending > 0
	}
	protection := map[string]AssistedPowerProtection{}
	var selected []struct{ AbilityID, AcquisitionSource string }
	if err := s.repo.DB.WithContext(ctx).Table("core.character_ability").Select("ability_id,coalesce(acquisition_source,'') AS acquisition_source").Where("character_id=?", id).Scan(&selected).Error; err != nil {
		return nil, nil, err
	}
	for _, v := range selected {
		protection[v.AbilityID] = assistedPowerProtectionForSource(v.AcquisitionSource)
	}
	var rows []supplements.Power
	query := `SELECT DISTINCT a.id,a.name,a.ability_type,coalesce(a.description,'') AS effect_text,
  coalesce(a.supplement_id::text,'') AS supplement_id,coalesce(a.supplement_page_start,0) AS source_page,u.required_progression,ca.ability_id IS NOT NULL AS selected
 FROM core.ability_definition a
 LEFT JOIN (SELECT ability_id, min(required_progression) AS required_progression FROM core.class_ability_unlock WHERE class_id=? GROUP BY ability_id) u ON u.ability_id=a.id
 LEFT JOIN core.character_ability ca ON ca.ability_id=a.id AND ca.character_id=?
 WHERE a.rpg_system_id=? AND (a.supplement_id IS NULL OR ca.acquisition_source IN ('assisted-fixed','assisted-choice')) AND a.ability_type NOT IN ('RITUAL','CLASS_POWER_SLOT')
 AND (ca.ability_id IS NOT NULL OR (? AND a.supplement_id IS NULL AND u.ability_id IS NOT NULL AND a.ability_type IN ('CLASS_POWER','CLASS_POWER_SHARED')))
 ORDER BY a.name`
	if err := s.repo.DB.WithContext(ctx).Raw(query, ch.SystemData.ClassID, id, ch.SystemID, allowedChoices).Scan(&rows).Error; err != nil {
		return nil, nil, err
	}
	for _, row := range rows {
		if row.SupplementID != "" {
			category := "powers"
			if row.AbilityType == "TRAIL_ABILITY" {
				category = "trails"
			}
			if err := s.repo.SupplementDefinitionAllowed(ctx, ch, "core.ability_definition", row.ID, category); err != nil {
				if errors.Is(err, apperr.ErrCampaignRestriction) {
					continue
				}
				return nil, nil, err
			}
		}
		row.Automatic = protection[row.ID].Automatic
		row.GuidedChoice = protection[row.ID].GuidedChoice
		out = append(out, row)
	}
	return out, protection, nil
}

func (s *Character) SetAssistedPower(ctx context.Context, id, powerID string, selected bool) (bool, error) {
	powers, protection, err := s.AssistedPowers(ctx, id)
	if err != nil {
		return true, err
	}
	if handled, err := protection[powerID].guardMutation(selected); handled {
		return true, err
	}
	for _, row := range powers {
		if row.ID != powerID {
			continue
		}
		if row.Selected == selected {
			return true, nil
		}
		if selected {
			// Unselected base powers are exposed for the guided evolution modal;
			// the generic editor must not grant extra powers outside an award.
			return true, apperr.ErrCampaignRestriction
		}
		return true, s.repo.DB.WithContext(ctx).Exec("DELETE FROM core.character_ability WHERE character_id=? AND ability_id=? AND coalesce(acquisition_source,'') NOT IN ('assisted-fixed','assisted-choice')", id, powerID).Error
	}
	return false, nil
}

// acquireAssistedClassPower is called only by the chronological award resolver.
func (r *Repository) acquireAssistedClassPower(ctx context.Context, ch domain.Character, power supplements.Power, milestone, actualNEX int) error {
	if power.SupplementID != "" || power.Selected || power.Automatic || power.GuidedChoice || power.ChoiceKind != "" || power.NEXBased || (power.AbilityType != "CLASS_POWER" && power.AbilityType != "CLASS_POWER_SHARED") || power.RequiredProgression == nil || !assistedPowerEligibleAt(power, milestone, actualNEX) {
		return apperr.ErrCampaignRestriction
	}
	result := r.DB.WithContext(ctx).Exec("INSERT INTO core.character_ability(character_id,ability_id,rpg_system_id,acquisition_source,acquired_at_progression) VALUES (?,?,?,'assisted-choice',?) ON CONFLICT(character_id,ability_id) DO NOTHING", ch.ID, power.ID, ch.SystemID, milestone)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected != 1 {
		return apperr.ErrAlreadyAdded
	}
	return nil
}
