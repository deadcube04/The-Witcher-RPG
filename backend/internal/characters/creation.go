package characters

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
	"context"
	"fmt"

	"gorm.io/gorm"
)

type CreationItem struct {
	ID       string `json:"id"`
	Quantity int    `json:"quantity"`
}
type CreationInput struct {
	Input      domain.CharacterInput `json:"input"`
	CreationID string                `json:"creationId"`
	Skills     []domain.SkillUpdate  `json:"skills"`
	Powers     []string              `json:"powers"`
	Rituals    []string              `json:"rituals"`
	Items      []CreationItem        `json:"items"`
}

// CreateComplete holds the idempotency record and every selected entry in one transaction.
func (s *Character) CreateComplete(ctx context.Context, in CreationInput) (domain.Character, error) {
	var saved domain.Character
	err := s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", s.repo.UserID+":"+in.CreationID).Error; err != nil {
			return err
		}
		var id string
		if err := tx.Table("core.character_creation").Select("character_id").Where("owner_user_id=? AND creation_id=?", s.repo.UserID, in.CreationID).Scan(&id).Error; err != nil {
			return err
		}
		repo := NewRepository(tx, s.repo.UserID)
		if id != "" {
			var err error
			saved, err = repo.Character(ctx, id)
			return err
		}
		service := &Character{repo: repo, images: s.images, actor: s.actor}
		var err error
		saved, err = service.createPreparedCharacter(ctx, in.Input)
		if err != nil {
			return err
		}
		scope := dbscope.New(tx, s.repo.UserID)
		if saved.AssistedLevelUp {
			in.Skills, err = repo.assistedCreationUpdates(ctx, saved, in.Skills)
			if err != nil {
				return err
			}
		}
		if len(in.Skills) > 0 {
			if _, err := NewSkills(scope).Update(ctx, saved.ID, in.Skills); err != nil {
				return err
			}
		}
		if err := validateOriginSkillPair(ctx, tx, saved.ID, in.Input.SystemData.OriginID); err != nil {
			return err
		}
		for _, item := range in.Items {
			if _, err := NewInventoryEntries(scope).Add(ctx, saved.ID, item.ID, item.Quantity); err != nil {
				return err
			}
		}
		for _, id := range in.Rituals {
			if _, err := repo.AddRitual(ctx, saved.ID, id); err != nil {
				return err
			}
		}
		access, err := repo.SupplementAccess(ctx, saved.SystemID, saved.CampaignID, saved.SupplementID, saved.SupplementRuleIDs, saved.SupplementIDs)
		if err != nil {
			return err
		}
		powerService := supplements.NewService(tx, s.repo.UserID)
		var chosen initialProgressionSelections
		if saved.AssistedLevelUp {
			available, err := powerService.PowersForSources(ctx, access.PowerSources(), saved.ID, saved.SystemData)
			if err != nil {
				return err
			}
			chosen, err = repo.initialProgressionSelections(ctx, saved, in.Rituals, in.Powers, available)
			if err != nil {
				return err
			}
			for _, power := range chosen.Powers {
				if !assistedCreationPowerAllowed(power, saved.SystemData) {
					return apperr.ErrCampaignRestriction
				}
			}
		}
		for _, id := range in.Powers {
			if err := powerService.SetPowerForSources(ctx, access.PowerSources(), saved.ID, saved.SystemData, id, true); err != nil {
				return err
			}
		}
		if saved.AssistedLevelUp {
			if err := service.recordLevelUp(ctx, domain.Character{}, saved, true, chosen); err != nil {
				return err
			}
		}
		return tx.Exec("INSERT INTO core.character_creation(owner_user_id,creation_id,character_id) VALUES (?,?,?)", s.repo.UserID, in.CreationID, saved.ID).Error
	})
	if err != nil {
		return domain.Character{}, fmt.Errorf("complete character creation: %w", err)
	}
	return saved, nil
}

// Only the paired grant in AS09 is constrained here; the ordinary free-form
// origin and skill workflow is preserved for all other origins.
func validateOriginSkillPair(ctx context.Context, db *gorm.DB, characterID string, originID *string) error {
	if originID == nil {
		return nil
	}
	var slug string
	if err := db.WithContext(ctx).Table("core.origin_definition").Select("slug").Where("id=?", *originID).Scan(&slug).Error; err != nil {
		return err
	}
	if slug != "as09-treinado-pela-hell-hunters" {
		return nil
	}
	var n int64
	err := db.WithContext(ctx).Raw(`SELECT count(*) FROM (
 SELECT g.grant_group FROM ordem.origin_skill_grant g
 JOIN core.character_skill cs ON cs.skill_id=g.skill_id AND cs.character_id=?
 JOIN core.skill_training_level tl ON tl.id=cs.training_level_id
 WHERE g.origin_id=? AND tl.bonus>=5 GROUP BY g.grant_group HAVING count(*)=2) pairs`, characterID, *originID).Scan(&n).Error
	if err != nil {
		return err
	}
	if n == 0 {
		return apperr.ErrInvalid
	}
	return nil
}
