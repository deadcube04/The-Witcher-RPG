package campaigns

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"context"
)

func (s *Service) validateAssistedLevelUp(ctx context.Context, settings domain.CampaignSettings) error {
	if settings.AssistedLevelUp == nil {
		return nil
	}
	ids := []string{}
	for _, entry := range settings.EnabledSupplements() {
		ids = append(ids, entry.RuleIDs...)
	}
	slugs := []string{}
	if len(ids) > 0 {
		if err := s.repo.DB.WithContext(ctx).Table("ordem.supplement_rule").Select("slug").Where("id IN ?", ids).Scan(&slugs).Error; err != nil {
			return err
		}
	}
	split, patent := false, false
	for _, slug := range slugs {
		if slug == "nex-experiencia-p100-separando-nivel-e-nex" {
			split = true
		}
		if slug == "evolucao-por-patentes" {
			patent = true
		}
	}
	return validateAssistedStart(settings.AssistedLevelUp, split, patent)
}

func validateAssistedStart(start *domain.AssistedLevelUpSettings, split, patent bool) error {
	if start == nil {
		return nil
	}
	if patent {
		return apperr.ErrInvalid
	}
	if split {
		if start.InitialLevel == nil || *start.InitialLevel < 1 || *start.InitialLevel > 20 || start.InitialNEX < 0 || start.InitialNEX > 99 {
			return apperr.ErrInvalid
		}
		return nil
	}
	if start.InitialLevel != nil || !(start.InitialNEX == 99 || start.InitialNEX >= 5 && start.InitialNEX <= 95 && start.InitialNEX%5 == 0) {
		return apperr.ErrInvalid
	}
	return nil
}
