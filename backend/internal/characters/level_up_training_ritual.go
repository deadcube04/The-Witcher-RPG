package characters

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"context"
	"fmt"
	"strings"
)

func parseLevelUpIDs(value string) ([]string, error) {
	ids := strings.Split(value, ",")
	if len(ids) > 25 {
		return nil, ErrInvalid
	}
	seen := map[string]bool{}
	for _, id := range ids {
		if !levelUpUUID.MatchString(id) || seen[id] {
			return nil, ErrInvalid
		}
		seen[id] = true
	}
	return ids, nil
}

func (s *Character) applyTrainingChoice(ctx context.Context, ch domain.Character, gain LevelUpGain, selected string) (string, []LevelUpGain, error) {
	ids, err := parseLevelUpIDs(selected)
	if err != nil {
		return "", nil, err
	}
	skills, err := s.repo.Skills(ctx, ch.ID, ch.SystemID, ch.SystemData.Attributes)
	if err != nil {
		return "", nil, err
	}
	eligible := map[string]domain.Skill{}
	for _, skill := range skills {
		if eligibleTrainingBonus(skill.TrainingBonus, gain.Milestone) {
			eligible[skill.ID] = skill
		}
	}
	count := min(gain.Count+ch.SystemData.Attributes.Intellect, len(eligible))
	if count < 1 || len(ids) != count {
		return "", nil, ErrInvalid
	}
	var levels []domain.TrainingOption
	if err := s.repo.DB.WithContext(ctx).Table("core.skill_training_level").Select("id,bonus,name").Where("rpg_system_id=?", ch.SystemID).Scan(&levels).Error; err != nil {
		return "", nil, err
	}
	nextLevels := map[int]domain.TrainingOption{}
	for _, level := range levels {
		nextLevels[level.Bonus] = level
	}
	updates := []domain.SkillUpdate{}
	gains := []LevelUpGain{}
	names := []string{}
	for _, id := range ids {
		skill, ok := eligible[id]
		if !ok {
			return "", nil, ErrInvalid
		}
		level, ok := nextLevels[skill.TrainingBonus+5]
		if !ok {
			return "", nil, ErrInvalid
		}
		levelID := level.ID
		updates = append(updates, domain.SkillUpdate{ID: id, AttributeID: skill.AttributeID, TrainingLevelID: &levelID, OtherBonus: skill.OtherBonus})
		names = append(names, skill.Name)
		gains = append(gains, LevelUpGain{Kind: "automatic", Name: skill.Name, Detail: fmt.Sprintf("Treinamento: %s → %s", skill.TrainingName, level.Name), Milestone: gain.Milestone})
	}
	if err := s.repo.UpdateSkills(ctx, ch.ID, ch.SystemID, updates); err != nil {
		return "", nil, err
	}
	return strings.Join(names, ", "), gains, nil
}

func (s *Character) applyRitualChoice(ctx context.Context, ch domain.Character, gain LevelUpGain, selected string) (string, []LevelUpGain, error) {
	ids, err := parseLevelUpIDs(selected)
	if err != nil {
		return "", nil, err
	}
	if len(ids) != gain.Count || gain.MaxCircle < 1 || gain.MaxCircle > 4 {
		return "", nil, ErrInvalid
	}
	names := []string{}
	gains := []LevelUpGain{}
	for _, id := range ids {
		definition, err := s.repo.homebrewRitual(ctx, id)
		if err != nil {
			return "", nil, err
		}
		if definition.Circle > gain.MaxCircle || definition.Circle < 1 || definition.SystemID != ch.SystemID {
			return "", nil, apperr.ErrCampaignRestriction
		}
		if _, err := s.repo.AddRitual(ctx, ch.ID, id); err != nil {
			return "", nil, err
		}
		names = append(names, definition.Name)
		gains = append(gains, LevelUpGain{Kind: "automatic", Name: definition.Name, Detail: "Ritual escolhido e adicionado à ficha.", Milestone: gain.Milestone, AbilityID: id})
	}
	return strings.Join(names, ", "), gains, nil
}

func (s *Character) applyVersatilityTrail(ctx context.Context, ch domain.Character, gain LevelUpGain, id string) (string, []LevelUpGain, error) {
	if !levelUpUUID.MatchString(id) || id == deref(ch.SystemData.TrailID) {
		return "", nil, ErrInvalid
	}
	if _, err := s.repo.Trail(ctx, id, ch.SystemData.ClassID, ch.SystemID); err != nil {
		return "", nil, err
	}
	if err := s.repo.SupplementDefinitionAllowed(ctx, ch, "core.archetype_definition", id, "trails"); err != nil {
		return "", nil, err
	}
	var rows []struct{ ID, Name string }
	if err := s.repo.DB.WithContext(ctx).Raw("SELECT a.id,a.name FROM core.archetype_ability_unlock u JOIN core.ability_definition a ON a.id=u.ability_id WHERE u.archetype_id=? AND a.rpg_system_id=? AND u.required_progression=10 AND a.ability_type='TRAIL_ABILITY'", id, ch.SystemID).Scan(&rows).Error; err != nil {
		return "", nil, err
	}
	if len(rows) != 1 {
		return "", nil, ErrInvalid
	}
	ability := rows[0]
	if err := s.repo.SupplementDefinitionAllowed(ctx, ch, "core.ability_definition", ability.ID, "trails"); err != nil {
		return "", nil, err
	}
	op := s.repo.DB.WithContext(ctx).Exec("INSERT INTO core.character_ability(character_id,ability_id,rpg_system_id,acquisition_source,acquired_at_progression) VALUES (?,?,?,'assisted-choice',?) ON CONFLICT DO NOTHING", ch.ID, ability.ID, ch.SystemID, gain.Milestone)
	if op.Error != nil {
		return "", nil, op.Error
	}
	if op.RowsAffected != 1 {
		return "", nil, apperr.ErrAlreadyAdded
	}
	return ability.Name, []LevelUpGain{{Kind: "automatic", Name: ability.Name, Detail: "Habilidade inicial de outra trilha, concedida por Versatilidade.", Milestone: gain.Milestone, AbilityID: ability.ID}}, nil
}
