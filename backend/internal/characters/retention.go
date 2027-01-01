package characters

import (
	"context"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"gorm.io/gorm"
)

type RetentionInput struct {
	Action        string `json:"action"`
	RitualEntryID string `json:"ritualEntryId"`
	RetentionID   string `json:"retentionId"`
	Cost          int    `json:"cost"`
	Prepared      bool   `json:"prepared"`
}

type retainedRow struct {
	ID       string
	Effort   int
	Prepared bool
}

func (s *Character) ChangeRetention(ctx context.Context, id string, expectedRevision int64, cmd RetentionInput) (domain.Character, error) {
	var result domain.Character
	err := s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		old, err := repo.Character(ctx, id)
		if err != nil {
			return err
		}
		if old.Revision != expectedRevision {
			return apperr.ErrConflict
		}
		in := domain.CharacterInput{ExpectedRevision: old.Revision, Name: old.Name, SystemID: old.SystemID, CampaignID: old.CampaignID, SystemData: old.SystemData}
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", s.repo.UserID).Error; err != nil {
			return err
		}
		// Serialize with ordinary sheet edits; the CAS protects against a stale read.
		var rows []retainedRow
		if err := tx.Table("ordem.character_ritual_retention").Select("id,effort,prepared").Where("character_id=?", id).Order("id").Find(&rows).Error; err != nil {
			return err
		}
		res := &in.SystemData.Resources
		pe := &res.Effort
		san := &res.Sanity
		switch cmd.Action {
		case "retain":
			access, err := repo.SupplementAccess(ctx, old.SystemID, old.RuleCampaignID(), old.SupplementID, old.SupplementRuleIDs, old.SupplementIDs)
			if err != nil {
				return err
			}
			if !access.Rules["as01-ref-reter-ritual"] {
				return apperr.ErrCampaignRestriction
			}
			// The optional rule explicitly pays SAN; do not invent a PD conversion.
			if res.Determination != nil || cmd.Cost < 1 || cmd.Cost > old.SystemData.PELimit || cmd.Cost > pe.Current || cmd.Cost > pe.Maximum || san.Current < 1 {
				return apperr.ErrInvalid
			}
			if cmd.Prepared {
				// Complex casting is adjudicated at the table; require its source and
				// the player's explicit prepared-ritual confirmation rather than
				// treating a tattoo or a narrative prerequisite as automatically true.
				var enabled int64
				if err := tx.Table("core.rpg_supplement").Where("id IN ? AND slug='sobrevivendo-ao-horror'", access.IDs).Count(&enabled).Error; err != nil {
					return err
				}
				if enabled == 0 {
					return apperr.ErrInvalid
				}
			}
			var ritual struct {
				Name     string
				Duration string
			}
			err = tx.Raw(`SELECT a.name,COALESCE(r.duration_text,'') AS duration FROM core.character_ability ca JOIN core.ability_definition a ON a.id=ca.ability_id JOIN ordem.ritual r ON r.ability_id=a.id WHERE ca.id=? AND ca.character_id=?`, cmd.RitualEntryID, id).Scan(&ritual).Error
			if err != nil {
				return err
			}
			if ritual.Name == "" || !strings.Contains(strings.ToLower(ritual.Duration), "cena") {
				return apperr.ErrInvalid
			}
			if err = tx.Exec("INSERT INTO ordem.character_ritual_retention(character_id,entry_id,ritual_name,effort,prepared) VALUES (?,?,?,?,?)", id, cmd.RitualEntryID, ritual.Name, cmd.Cost, cmd.Prepared).Error; err != nil {
				return err
			}
			pe.Maximum -= cmd.Cost
			pe.MaxAdjustment -= cmd.Cost
			pe.Current -= cmd.Cost
			san.Current--
		case "release", "release-success", "release-all", "activate", "convert-scene", "convert-scene-focus":
			matched := []string{}
			total := 0
			for _, r := range rows {
				if cmd.Action == "release-all" || r.ID == cmd.RetentionID {
					matched = append(matched, r.ID)
					total += r.Effort
				}
			}
			if len(matched) == 0 {
				return apperr.ErrNotFound
			}
			if cmd.Action == "convert-scene" || cmd.Action == "convert-scene-focus" {
				var allowed int64
				if err := tx.Raw(`SELECT count(*) FROM core.character_ability ca JOIN core.ability_definition a ON a.id=ca.ability_id WHERE ca.character_id=? AND a.slug='as01-reter-ritual-de-combate'`, id).Scan(&allowed).Error; err != nil {
					return err
				}
				if allowed != 1 {
					return apperr.ErrCampaignRestriction
				}
				access, err := repo.SupplementAccess(ctx, old.SystemID, old.RuleCampaignID(), old.SupplementID, old.SupplementRuleIDs, old.SupplementIDs)
				if err != nil {
					return err
				}
				if !access.Rules["as01-ref-reter-ritual"] {
					return apperr.ErrCampaignRestriction
				}
				if cmd.Action == "convert-scene-focus" {
					if pe.Current < 1 {
						return apperr.ErrInvalid
					}
					pe.Current--
				}
			}
			if cmd.Action == "activate" {
				updated := tx.Table("ordem.character_ritual_retention").Where("character_id=? AND id=? AND prepared=true", id, cmd.RetentionID).Update("prepared", false)
				if updated.Error != nil {
					return updated.Error
				}
				if updated.RowsAffected != 1 {
					return apperr.ErrInvalid
				}
			} else {
				if err := tx.Where("character_id=? AND id IN ?", id, matched).Table("ordem.character_ritual_retention").Delete(&retainedRow{}).Error; err != nil {
					return err
				}
				pe.Maximum += total
				pe.MaxAdjustment += total
				if cmd.Action == "release-success" {
					pe.Current = min(pe.Maximum, pe.Current+total)
				}
			}
		default:
			return apperr.ErrInvalid
		}
		if s.repo.journal != nil {
			if err := s.repo.journal.SheetChange(ctx, tx, id, in); err != nil {
				return err
			}
		}
		bump := tx.Table("core.character_sheet").Where("character_id=? AND owner_user_id=? AND revision=?", id, s.repo.UserID, expectedRevision).Update("revision", gorm.Expr("revision+1"))
		if bump.Error != nil {
			return bump.Error
		}
		if bump.RowsAffected != 1 {
			return apperr.ErrConflict
		}
		for _, r := range []struct {
			slug  string
			value domain.Resource
		}{{"pontos-de-esforco", *pe}, {"sanidade", *san}} {
			err := tx.Exec(`UPDATE core.character_resource cr SET current_value=?, max_value=?,max_adjustment=? FROM core.resource_definition d WHERE cr.resource_id=d.id AND cr.character_id=? AND d.slug=?`, r.value.Current, r.value.Maximum, r.value.MaxAdjustment, id, r.slug).Error
			if err != nil {
				return err
			}
		}
		result, err = repo.Character(ctx, id)
		return err
	})
	return result, err
}
