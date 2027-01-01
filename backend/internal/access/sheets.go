package access

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/dbscope"
	"context"
	"strings"
	"time"

	"gorm.io/gorm"
)

type Scope struct {
	Store  *dbscope.Scope
	Master string
}
type SheetRequest struct {
	ID, Campaign, Player    string
	Write, Delete           bool
	LockCampaignBeforeSheet bool
}

type sheetAccessRow struct{ Owner, Master, Campaign, Kind string }

func (row sheetAccessRow) sceneOwner() string {
	if row.Master != "" {
		return row.Master
	}
	return row.Owner
}

func checkLockedPowerSheet(before, after sheetAccessRow, lockedCampaign string) error {
	if before != after || lockedCampaign != after.Campaign {
		return apperr.ErrConflict
	}
	return nil
}

func (r *Repository) Sheet(ctx context.Context, p Principal, q SheetRequest, run func(Scope) error) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var row, before sheetAccessRow
		var lockedCampaign string
		query := `SELECT c.character_type AS kind,sh.owner_user_id AS owner,c.campaign_id AS campaign,m.owner_user_id AS master FROM core.rpg_character c JOIN core.character_sheet sh ON sh.character_id=c.id LEFT JOIN core.campaign m ON m.id=c.campaign_id WHERE c.id=? AND c.character_type IN ('PLAYER','NPC')`
		if q.Write {
			if q.LockCampaignBeforeSheet {
				// Snapshot the scene owner before waiting. Campaign deletion may
				// detach a linked sheet and change which advisory lock it needs.
				if err := tx.Raw(query, q.ID).Scan(&before).Error; err != nil {
					return err
				}
				if before.Owner == "" {
					return apperr.ErrNotFound
				}
				if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", before.sceneOwner()).Error; err != nil {
					return err
				}
				// Match NPC conversion: scene advisory, campaign, then character/sheet.
				if before.Campaign != "" {
					if err := tx.Raw("SELECT id FROM core.campaign WHERE id=? FOR SHARE", before.Campaign).Scan(&lockedCampaign).Error; err != nil {
						return err
					}
					if lockedCampaign == "" {
						return apperr.ErrConflict
					}
				}
			} else {
				// Acquire the scene lock before the sheet, matching the combat transaction.
				if err := tx.Exec(`SELECT pg_advisory_xact_lock(hashtextextended(coalesce(m.owner_user_id,sh.owner_user_id)::text,0)) FROM core.rpg_character c JOIN core.character_sheet sh ON sh.character_id=c.id LEFT JOIN core.campaign m ON m.id=c.campaign_id WHERE c.id=?`, q.ID).Error; err != nil {
					return err
				}
			}
			query += " FOR UPDATE OF c,sh"
		} else {
			query += " FOR SHARE OF c,sh"
		}
		if err := tx.Raw(query, q.ID).Scan(&row).Error; err != nil {
			return err
		}
		if row.Owner == "" {
			return apperr.ErrNotFound
		}
		if q.Write && q.LockCampaignBeforeSheet {
			if err := checkLockedPowerSheet(before, row, lockedCampaign); err != nil {
				return err
			}
		}
		if row.Kind == "NPC" && q.Campaign == "" {
			return apperr.ErrNotFound
		}
		switch {
		case q.Player != "":
			if !p.Can("admin") || q.Write || row.Owner != q.Player {
				return ErrDenied
			}
			if err := audit(tx, p.ID, "admin.sheet", q.ID); err != nil {
				return err
			}
		case q.Campaign != "":
			if !p.Can("master") || q.Delete || row.Master != p.ID || row.Campaign != q.Campaign {
				return ErrDenied
			}
			if q.Write {
				if err := audit(tx, p.ID, "master.edit", q.ID); err != nil {
					return err
				}
			}
		default:
			if row.Owner != p.ID {
				return apperr.ErrNotFound
			}
			if row.Campaign != "" && (q.Delete || !p.Can("linked")) || row.Campaign == "" && !p.Can("sheets") {
				return ErrDenied
			}
		}
		if row.Master == "" {
			row.Master = p.ID
		}
		return run(Scope{dbscope.New(tx, row.Owner), row.Master})
	})
}

type SheetSummary struct {
	NPC       bool      `json:"npc"`
	ID        string    `json:"id"`
	Owner     string    `json:"owner"`
	OwnerID   string    `json:"ownerId"`
	Campaign  string    `json:"campaign"`
	System    string    `json:"system"`
	Name      string    `json:"name"`
	ImageURL  string    `json:"imageUrl"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func (r *Repository) List(ctx context.Context, p Principal, id string, admin bool) ([]SheetSummary, error) {
	list := []SheetSummary{}
	query := `SELECT c.character_type='NPC' AS npc,c.id,c.name,c.image_url,c.updated_at,m.name campaign,u.display_name AS owner,u.id AS owner_id,s.name AS system FROM core.rpg_character c JOIN core.character_sheet sh ON sh.character_id=c.id JOIN public.users u ON u.id=sh.owner_user_id JOIN core.rpg_system s ON s.id=c.rpg_system_id LEFT JOIN core.campaign m ON m.id=c.campaign_id WHERE c.character_type IN ('PLAYER','NPC') AND `
	db := r.db.WithContext(ctx)
	if admin && p.Can("admin") {
		if err := audit(db, p.ID, "admin.sheets", id); err != nil {
			return nil, err
		}
		err := db.Raw(query+"c.character_type='PLAYER' AND u.id=? ORDER BY c.updated_at DESC", id).Scan(&list).Error
		return list, err
	}
	if !admin && p.Can("master") {
		var allowed bool
		if err := db.Raw("SELECT EXISTS(SELECT FROM core.campaign WHERE id=? AND owner_user_id=?)", id, p.ID).Scan(&allowed).Error; err != nil {
			return nil, err
		}
		if !allowed {
			return nil, ErrDenied
		}
		err := db.Raw(query+"m.id=? AND m.owner_user_id=? ORDER BY c.name", id, p.ID).Scan(&list).Error
		return list, err
	}
	return nil, ErrDenied
}
func (r *Repository) Image(ctx context.Context, p Principal, raw string) (bool, error) {
	var ok bool
	err := r.db.WithContext(ctx).Raw(`SELECT EXISTS(SELECT FROM core.rpg_character c JOIN core.character_sheet sh ON c.id=sh.character_id LEFT JOIN core.campaign m ON m.id=c.campaign_id WHERE c.image_url IN (?,?) AND ((sh.owner_user_id=? AND CASE WHEN c.campaign_id IS NULL THEN ?::boolean ELSE ?::boolean END) OR (m.owner_user_id=? AND ?) OR ?))`, raw, strings.Replace(raw, "http://127.0.0.1:19000/", "http://127.0.0.1:9000/", 1), p.ID, p.Can("sheets"), p.Can("linked"), p.ID, p.Can("master"), p.Can("admin")).Scan(&ok).Error
	return ok, err
}
