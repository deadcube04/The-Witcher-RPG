package campaigns

import (
	"context"
	"fmt"
)

type MasterEntry struct {
	ID           string `json:"id"`
	SupplementID string `json:"supplementId"`
	SourceName   string `json:"sourceName"`
	Title        string `json:"title"`
	Kind         string `json:"kind" gorm:"column:entry_kind"`
	PageStart    int    `json:"pageStart"`
	PageEnd      int    `json:"pageEnd"`
	Summary      string `json:"summary"`
}

func (r *Repository) MasterLibrary(ctx context.Context, campaignID string) ([]MasterEntry, error) {
	if _, err := r.Campaign(ctx, campaignID); err != nil {
		return nil, err
	}
	out := []MasterEntry{}
	err := r.DB.WithContext(ctx).Table("ordem.supplement_master_entry e").
		Select("e.id,e.supplement_id,s.name AS source_name,e.title,e.entry_kind,e.page_start,e.page_end,e.summary").
		Joins("JOIN core.rpg_supplement s ON s.id=e.supplement_id").
		Joins("JOIN ordem.campaign_supplement cs ON cs.supplement_id=e.supplement_id").
		Joins("JOIN core.campaign c ON c.id=cs.campaign_id").
		Where("c.id=? AND c.owner_user_id=? AND c.rpg_system_id=s.rpg_system_id", campaignID, r.UserID).
		Order("s.slug,e.page_start,e.title").Scan(&out).Error
	if err != nil {
		return nil, fmt.Errorf("master library: %w", err)
	}
	return out, nil
}

func (s *Service) MasterLibrary(ctx context.Context, campaignID string) ([]MasterEntry, error) {
	return s.repo.MasterLibrary(ctx, campaignID)
}
