package characters

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"time"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"

	"gorm.io/gorm"
)

func (s *Character) ResolveLevelUp(ctx context.Context, id, eventID string, index int, value string) error {
	return s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		repo.journal = s.repo.journal
		service := &Character{repo: repo, actor: s.actor, images: s.images}
		ch, err := repo.Character(ctx, id)
		if err != nil {
			return err
		}
		if ch.NPC || ch.CampaignID == nil || s.actor != ch.OwnerID {
			return apperr.ErrCampaignRestriction
		}
		if _, err := repo.lockAssistedCharacterCampaign(ctx, ch); err != nil {
			return err
		}
		var row struct {
			ID, Payload string
			CompletedAt *time.Time
		}
		err = tx.WithContext(ctx).Table("ordem.character_level_up").Select("id,payload::text AS payload,completed_at").Where("id=? AND character_id=? AND campaign_id=?", eventID, id, *ch.CampaignID).Take(&row).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return err
		}
		var event LevelUpEvent
		if err := json.Unmarshal([]byte(row.Payload), &event); err != nil {
			return err
		}
		if index < 0 || index >= len(event.Gains) || !requiresLevelUpChoice(event.Gains[index].Kind) {
			return ErrInvalid
		}
		if event.Gains[index].Resolved != "" {
			return nil
		}
		if row.CompletedAt != nil {
			return apperr.ErrConflict
		}
		var first string
		if err := tx.WithContext(ctx).Table("ordem.character_level_up").Select("id").Where("character_id=? AND completed_at IS NULL", id).Order("to_revision").Limit(1).Scan(&first).Error; err != nil {
			return err
		}
		if first != eventID {
			return apperr.ErrConflict
		}
		for i := 0; i < index; i++ {
			if requiresLevelUpChoice(event.Gains[i].Kind) && event.Gains[i].Resolved == "" {
				return apperr.ErrConflict
			}
		}
		gain := event.Gains[index]
		label, additional, err := service.applyLevelUpChoice(ctx, ch, event, gain, value)
		if err != nil {
			return err
		}
		event.Gains[index].Resolved = label
		event.Gains = append(event.Gains, additional...)
		data, err := json.Marshal(event)
		if err != nil {
			return err
		}
		result := tx.WithContext(ctx).Exec("UPDATE ordem.character_level_up SET payload=?::jsonb WHERE id=? AND character_id=? AND completed_at IS NULL", string(data), eventID, id)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return apperr.ErrConflict
		}
		return nil
	})
}

func (s *Character) applyLevelUpChoice(ctx context.Context, ch domain.Character, event LevelUpEvent, gain LevelUpGain, value string) (string, []LevelUpGain, error) {
	if strings.HasPrefix(value, "manual:") {
		if gain.Kind == "trail" {
			return "", nil, ErrInvalid
		}
		detail := strings.TrimSpace(strings.TrimPrefix(value, "manual:"))
		if detail == "" || len([]rune(detail)) > 300 {
			return "", nil, ErrInvalid
		}
		return "Registrado pelo jogador: " + detail, nil, nil
	}
	prefix, selected, ok := strings.Cut(value, ":")
	if !ok || selected == "" {
		return "", nil, ErrInvalid
	}
	if gain.Kind == "attribute" && prefix == "attribute" {
		in := asCharacterInput(ch)
		label, err := increaseAttribute(&in.SystemData.Attributes, selected)
		if err != nil {
			return "", nil, err
		}
		if err := s.prepare(ctx, &in, &ch); err != nil {
			return "", nil, err
		}
		saved, err := s.repo.UpdateCharacter(ctx, ch.ID, in)
		if err != nil {
			return "", nil, err
		}
		return label + " +1", resourceChanges(ch.SystemData, saved.SystemData), nil
	}
	if gain.Kind == "trail" && prefix == "trail" {
		if ch.SystemData.TrailID != nil && *ch.SystemData.TrailID != selected {
			return "", nil, apperr.ErrConflict
		}
		if !levelUpUUID.MatchString(selected) {
			return "", nil, ErrInvalid
		}
		in := asCharacterInput(ch)
		in.SystemData.TrailID = &selected
		if err := s.prepare(ctx, &in, &ch); err != nil {
			return "", nil, err
		}
		saved, err := s.repo.UpdateCharacter(ctx, ch.ID, in)
		if err != nil {
			return "", nil, err
		}
		fixed, err := s.repo.grantFixedProgression(ctx, saved, 0, equivalentNEX(saved.SystemData))
		if err != nil {
			return "", nil, err
		}
		var name string
		if err := s.repo.DB.WithContext(ctx).Table("core.archetype_definition").Select("name").Where("id=?", selected).Scan(&name).Error; err != nil {
			return "", nil, err
		}
		return name, fixed, nil
	}
	if gain.Kind == "training" && prefix == "training" {
		return s.applyTrainingChoice(ctx, ch, gain, selected)
	}
	if gain.Kind == "ritual" && prefix == "ritual" {
		return s.applyRitualChoice(ctx, ch, gain, selected)
	}
	if gain.Kind == "versatility" && prefix == "versatility-trail" {
		return s.applyVersatilityTrail(ctx, ch, gain, selected)
	}
	if (gain.Kind == "power" || gain.Kind == "versatility") && prefix == "power" {
		if !levelUpUUID.MatchString(selected) {
			return "", nil, ErrInvalid
		}
		access, err := s.repo.SupplementAccess(ctx, ch.SystemID, ch.CampaignID, ch.SupplementID, ch.SupplementRuleIDs, ch.SupplementIDs)
		if err != nil {
			return "", nil, err
		}
		base, _, err := s.AssistedPowers(ctx, ch.ID)
		if err != nil {
			return "", nil, err
		}
		historical := historicalChoiceData(event, gain, ch.SystemData)
		extras, err := supplements.NewService(s.repo.DB, s.repo.UserID).PowersForSources(ctx, access.PowerSources(), ch.ID, historical)
		if err != nil {
			return "", nil, err
		}
		for _, power := range append(base, extras...) {
			if power.ID != selected || power.Selected || power.Automatic || power.GuidedChoice || power.ChoiceKind != "" || power.NEXBased || power.AbilityType != "CLASS_POWER" && power.AbilityType != "CLASS_POWER_SHARED" {
				continue
			}
			if !assistedPowerEligibleAt(power, gain.Milestone, historical.NEX) {
				return "", nil, apperr.ErrCampaignRestriction
			}
			if power.SupplementID == "" {
				if err := s.repo.acquireAssistedClassPower(ctx, ch, power, gain.Milestone, historical.NEX); err != nil {
					return "", nil, err
				}
			} else {
				if err := supplements.NewService(s.repo.DB, s.repo.UserID).SetPowerForSources(ctx, access.PowerSources(), ch.ID, historical, selected, true); err != nil {
					return "", nil, err
				}
				// A catalog power selected through this award must remain associated
				// with the consumed slot rather than becoming a removable manual pick.
				result := s.repo.DB.WithContext(ctx).Exec("UPDATE core.character_ability SET acquisition_source='assisted-choice',acquired_at_progression=? WHERE character_id=? AND ability_id=?", gain.Milestone, ch.ID, power.ID)
				if result.Error != nil {
					return "", nil, result.Error
				}
				if result.RowsAffected != 1 {
					return "", nil, apperr.ErrConflict
				}
			}
			return power.Name, []LevelUpGain{{Kind: "automatic", Name: power.Name, Detail: "Poder escolhido e registrado na ficha.", Milestone: gain.Milestone, AbilityID: power.ID}}, nil
		}
		return "", nil, apperr.ErrCampaignRestriction
	}
	return "", nil, ErrInvalid
}

var levelUpUUID = regexp.MustCompile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

func increaseAttribute(a *domain.Attributes, key string) (string, error) {
	var value *int
	var label string
	switch key {
	case "agility":
		value = &a.Agility
		label = "Agilidade"
	case "strength":
		value = &a.Strength
		label = "Força"
	case "intellect":
		value = &a.Intellect
		label = "Intelecto"
	case "presence":
		value = &a.Presence
		label = "Presença"
	case "vigor":
		value = &a.Vigor
		label = "Vigor"
	default:
		return "", ErrInvalid
	}
	if *value >= 5 || *value < 0 {
		return "", ErrInvalid
	}
	*value++
	return label, nil
}
