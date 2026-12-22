package characters

import (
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
		saved, err = service.Create(ctx, in.Input)
		if err != nil {
			return err
		}
		scope := dbscope.New(tx, s.repo.UserID)
		if len(in.Skills) > 0 {
			if _, err := NewSkills(scope).Update(ctx, saved.ID, in.Skills); err != nil {
				return err
			}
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
		access, err := repo.SupplementAccess(ctx, saved.SystemID, saved.CampaignID, saved.SupplementID, saved.SupplementRuleIDs)
		if err != nil {
			return err
		}
		for _, id := range in.Powers {
			if err := supplements.NewService(tx, s.repo.UserID).SetPower(ctx, access.ID, saved.ID, saved.SystemData, access.Categories["powers"], access.Categories["trails"], id, true); err != nil {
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
