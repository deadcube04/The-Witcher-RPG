package campaigns

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"

	"gorm.io/gorm"
)

func (s *Service) ResolveInvite(ctx context.Context, code string) (domain.Campaign, error) {
	code = strings.TrimSpace(code)
	raw, err := base64.RawURLEncoding.Strict().DecodeString(code)
	if err != nil || len(raw) != 16 {
		return domain.Campaign{}, apperr.ErrInvalid
	}
	return s.repo.ResolveInvite(ctx, code)
}

func (s *Service) CharacterCampaigns(ctx context.Context) ([]domain.Campaign, error) {
	return s.repo.CharacterCampaigns(ctx)
}

// ResolveInvite records permission to create a player's own sheet, never master access.
func (r *Repository) ResolveInvite(ctx context.Context, code string) (domain.Campaign, error) {
	var result domain.Campaign
	err := r.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row campaignRow
		err := tx.Table("core.campaign AS c").Select(campaignColumns).Joins("LEFT JOIN ordem.campaign_settings AS s ON s.campaign_id=c.id").Where("c.invite_code=? AND c.status='active'", code).Take(&row).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("resolve campaign invitation: %w", err)
		}
		if err := tx.Exec("INSERT INTO core.campaign_invite_access(campaign_id,user_id) VALUES (?,?) ON CONFLICT DO NOTHING", row.ID, r.UserID).Error; err != nil {
			return fmt.Errorf("authorize campaign invitation: %w", err)
		}
		repo := NewRepository(tx, r.UserID)
		items := []domain.Campaign{repo.mapCampaign(row)}
		if err := repo.loadSelections(ctx, items); err != nil {
			return err
		}
		result = items[0]
		return nil
	})
	return result, err
}

func (r *Repository) CharacterCampaigns(ctx context.Context) ([]domain.Campaign, error) {
	var rows []campaignRow
	err := r.DB.WithContext(ctx).Table("core.campaign AS c").Select(campaignColumns).Joins("LEFT JOIN ordem.campaign_settings AS s ON s.campaign_id=c.id").Where("c.status='active' AND (c.owner_user_id=? OR EXISTS(SELECT FROM core.campaign_invite_access a WHERE a.campaign_id=c.id AND a.user_id=?))", r.UserID, r.UserID).Order("c.name").Find(&rows).Error
	if err != nil {
		return nil, fmt.Errorf("list character campaigns: %w", err)
	}
	out := make([]domain.Campaign, 0, len(rows))
	for _, row := range rows {
		out = append(out, r.mapCampaign(row))
	}
	if err := r.loadSelections(ctx, out); err != nil {
		return nil, err
	}
	return out, nil
}
