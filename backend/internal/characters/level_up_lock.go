package characters

import (
	"context"
	"database/sql"
	"errors"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

const assistedCreationCampaignQuery = `SELECT owner_user_id FROM core.campaign c
 WHERE c.id=? AND c.status='active' AND c.rpg_system_id=? AND (c.owner_user_id=?
 OR EXISTS(SELECT 1 FROM core.campaign_invite_access a WHERE a.campaign_id=c.id AND a.user_id=?))`

func assistedCampaignLockQuery(query string) string { return query + " FOR SHARE" }

// A new linked sheet has no row yet. Match campaign mutation order: scene
// advisory, core.campaign row, then settings reads and dependent inserts.
func (r *Repository) lockAssistedCreationCampaign(ctx context.Context, campaignID, systemID string) error {
	args := []any{campaignID, systemID, r.UserID, r.UserID}
	var before, after string
	if err := r.DB.WithContext(ctx).Raw(assistedCreationCampaignQuery, args...).Row().Scan(&before); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrSystemMismatch
		}
		return err
	}
	if err := r.DB.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", before).Error; err != nil {
		return err
	}
	if err := r.DB.WithContext(ctx).Raw(assistedCampaignLockQuery(assistedCreationCampaignQuery), args...).Row().Scan(&after); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrSystemMismatch
		}
		return err
	}
	if before != after {
		return apperr.ErrConflict
	}
	return nil
}

type assistedSheetMembership struct {
	CampaignID, Kind string
	Revision         int64
}

func checkAssistedSheetMembership(before, after assistedSheetMembership) error {
	if before != after {
		return apperr.ErrConflict
	}
	return nil
}

// Direct service calls need the same locks as scoped HTTP writes. Verify the
// owned sheet after the advisory and campaign locks; never lock settings first.
// The caller must hold an outer transaction for all dependent writes.
func (r *Repository) lockAssistedCharacterCampaign(ctx context.Context, ch domain.Character) (string, error) {
	if ch.NPC || ch.CampaignID == nil {
		return "", apperr.ErrCampaignRestriction
	}
	const campaignQuery = `SELECT owner_user_id FROM core.campaign WHERE id=? AND rpg_system_id=?`
	var before, after string
	if err := r.DB.WithContext(ctx).Raw(campaignQuery, *ch.CampaignID, ch.SystemID).Row().Scan(&before); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return "", apperr.ErrConflict
		}
		return "", err
	}
	if err := r.DB.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", before).Error; err != nil {
		return "", err
	}
	if err := r.DB.WithContext(ctx).Raw(assistedCampaignLockQuery(campaignQuery), *ch.CampaignID, ch.SystemID).Row().Scan(&after); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return "", apperr.ErrConflict
		}
		return "", err
	}
	if before != after {
		return "", apperr.ErrConflict
	}
	var membership assistedSheetMembership
	if err := r.DB.WithContext(ctx).Raw(`SELECT COALESCE(c.campaign_id::text,''),c.character_type,sh.revision FROM core.rpg_character c
 JOIN core.character_sheet sh ON sh.character_id=c.id WHERE c.id=? AND sh.owner_user_id=? FOR UPDATE OF c,sh`, ch.ID, r.UserID).Row().Scan(&membership.CampaignID, &membership.Kind, &membership.Revision); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return "", apperr.ErrNotFound
		}
		return "", err
	}
	return after, checkAssistedSheetMembership(assistedSheetMembership{CampaignID: *ch.CampaignID, Kind: "PLAYER", Revision: ch.Revision}, membership)
}
