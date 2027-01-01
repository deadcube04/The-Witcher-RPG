package characters

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"context"
	"fmt"

	"gorm.io/gorm"
)

func (s *Character) CreateNPC(ctx context.Context, campaign string, in domain.CharacterInput) (domain.Character, error) {
	if in.CampaignID == nil || *in.CampaignID != campaign {
		return domain.Character{}, ErrInvalid
	}
	return s.repo.withMasterCampaign(ctx, campaign, func(r *Repository, system string) (domain.Character, error) {
		if in.SystemID != system {
			return domain.Character{}, ErrSystemMismatch
		}
		service := *s
		service.repo = r
		in.NPC = true
		if err := service.prepare(ctx, &in, nil); err != nil {
			return domain.Character{}, err
		}
		return r.CreateCharacter(ctx, in)
	})
}

func (s *Character) ConvertNPC(ctx context.Context, campaign, id string, revision int64, standalone, linked bool) (domain.Character, error) {
	return s.repo.withMasterCampaign(ctx, campaign, func(r *Repository, system string) (domain.Character, error) {
		sheet, err := r.lockPlayer(ctx, id)
		if err != nil {
			return domain.Character{}, err
		}
		if sheet.CampaignID == nil && !standalone || sheet.CampaignID != nil && (!linked || *sheet.CampaignID != campaign) {
			return domain.Character{}, apperr.ErrNotFound
		}
		if sheet.RpgSystemID != system {
			return domain.Character{}, ErrSystemMismatch
		}
		if sheet.Revision != revision {
			return domain.Character{}, apperr.ErrConflict
		}
		return r.convertNPC(ctx, campaign, sheet)
	})
}

func (r *Repository) withMasterCampaign(ctx context.Context, campaign string, run func(*Repository, string) (domain.Character, error)) (domain.Character, error) {
	var saved domain.Character
	err := r.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", r.UserID).Error; err != nil {
			return err
		}
		var system string
		if err := tx.Raw("SELECT rpg_system_id FROM core.campaign WHERE id=? AND owner_user_id=? AND status='active' FOR UPDATE", campaign, r.UserID).Scan(&system).Error; err != nil {
			return err
		}
		if system == "" {
			return apperr.ErrNotFound
		}
		var err error
		saved, err = run(NewRepository(tx, r.UserID), system)
		return err
	})
	if err != nil {
		return domain.Character{}, fmt.Errorf("save campaign NPC: %w", err)
	}
	return saved, nil
}

func (r *Repository) lockPlayer(ctx context.Context, id string) (characterRow, error) {
	var row characterRow
	err := r.DB.WithContext(ctx).Raw(`SELECT c.id,c.rpg_system_id,c.campaign_id,sh.revision FROM core.rpg_character c
 JOIN core.character_sheet sh ON sh.character_id=c.id WHERE c.id=? AND sh.owner_user_id=? AND c.character_type='PLAYER' FOR UPDATE OF c,sh`, id, r.UserID).Scan(&row).Error
	if err != nil {
		return row, err
	}
	if row.ID == "" {
		return row, apperr.ErrNotFound
	}
	return row, nil
}

func (r *Repository) convertNPC(ctx context.Context, campaign string, sheet characterRow) (domain.Character, error) {
	db := r.DB.WithContext(ctx)
	if sheet.CampaignID != nil {
		if err := db.Exec("INSERT INTO ordem.character_supplement(character_id,supplement_id) SELECT ?,supplement_id FROM ordem.campaign_supplement WHERE campaign_id=?", sheet.ID, campaign).Error; err != nil {
			return domain.Character{}, err
		}
		if err := db.Exec("INSERT INTO ordem.character_supplement_rule(character_id,supplement_id,rule_id) SELECT ?,supplement_id,rule_id FROM ordem.campaign_supplement_rule WHERE campaign_id=?", sheet.ID, campaign).Error; err != nil {
			return domain.Character{}, err
		}
	}
	change := db.Exec("UPDATE core.rpg_character SET character_type='NPC',campaign_id=?,updated_at=now() WHERE id=? AND character_type='PLAYER'", campaign, sheet.ID)
	if change.Error != nil {
		return domain.Character{}, change.Error
	}
	if change.RowsAffected != 1 {
		return domain.Character{}, apperr.ErrConflict
	}
	bump := db.Exec("UPDATE core.character_sheet SET revision=revision+1 WHERE character_id=? AND revision=?", sheet.ID, sheet.Revision)
	if bump.Error != nil {
		return domain.Character{}, bump.Error
	}
	if bump.RowsAffected != 1 {
		return domain.Character{}, apperr.ErrConflict
	}
	return r.Character(ctx, sheet.ID)
}
