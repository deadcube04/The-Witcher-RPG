package supplements

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"RPG-manager/backend/internal/apperr"

	"gorm.io/gorm"
)

// A selected power may depend on its own supplement and on the source of its
// target (a ritual, trail ability, origin power, or another power).
type PowerChoiceDependency struct {
	SupplementID string
	Category     string
}

const powerChoiceDependencyCategory = `CASE
 WHEN a.id=pc.power_id THEN 'powers'
 WHEN a.ability_type='RITUAL' THEN 'rituals'
 WHEN a.ability_type='TRAIL_ABILITY' THEN 'trails'
 WHEN a.ability_type='ORIGIN_POWER' THEN ''
 ELSE 'powers' END`

func powerChoiceDependencyQuery(campaign bool) string {
	query := `SELECT DISTINCT a.supplement_id, ` + powerChoiceDependencyCategory + ` AS category
 FROM ordem.character_power_choice pc JOIN core.ability_definition a ON a.id IN (pc.power_id,pc.target_id)`
	if campaign {
		return query + ` JOIN core.rpg_character ch ON ch.id=pc.character_id
 WHERE a.supplement_id IS NOT NULL AND ch.campaign_id=? AND ch.character_type='PLAYER'`
	}
	return query + ` WHERE a.supplement_id IS NOT NULL AND pc.character_id=?`
}

func CharacterPowerChoiceDependencies(ctx context.Context, db *gorm.DB, characterID string) ([]PowerChoiceDependency, error) {
	var rows []PowerChoiceDependency
	if err := db.WithContext(ctx).Raw(powerChoiceDependencyQuery(false), characterID).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("read character power choice dependencies: %w", err)
	}
	return rows, nil
}

func CampaignPowerChoiceDependencies(ctx context.Context, db *gorm.DB, campaignID string) ([]PowerChoiceDependency, error) {
	var rows []PowerChoiceDependency
	if err := db.WithContext(ctx).Raw(powerChoiceDependencyQuery(true), campaignID).Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("read campaign power choice dependencies: %w", err)
	}
	return rows, nil
}

func ValidatePowerChoiceDependencies(dependencies []PowerChoiceDependency, allows func(id, category string) bool) error {
	for _, dependency := range dependencies {
		if !allows(dependency.SupplementID, dependency.Category) {
			return apperr.ErrInUse
		}
	}
	return nil
}

// Membership is stable only once the scene advisory lock, campaign lock (if
// any), and sheet lock have been taken in that order. NPC conversion follows
// the same order, so neither operation may hold the other one's next lock.
type powerChoiceMembership struct {
	CampaignID string
	Kind       string
	SceneOwner string
}

func checkPowerChoiceMembership(before, after powerChoiceMembership) error {
	if before != after {
		return apperr.ErrConflict
	}
	return nil
}

func (m powerChoiceMembership) sourceCampaign() *string {
	if m.Kind == "PLAYER" && m.CampaignID != "" {
		return &m.CampaignID
	}
	return nil
}

func readPowerChoiceMembership(ctx context.Context, db *gorm.DB, characterID, ownerID string, lock bool) (powerChoiceMembership, error) {
	var membership powerChoiceMembership
	query := `SELECT COALESCE(ch.campaign_id::text,''), ch.character_type, COALESCE(m.owner_user_id,sh.owner_user_id)::text
 FROM core.character_sheet sh JOIN core.rpg_character ch ON ch.id=sh.character_id
 LEFT JOIN core.campaign m ON m.id=ch.campaign_id WHERE sh.character_id=? AND sh.owner_user_id=?`
	if lock {
		query += " FOR UPDATE OF ch,sh"
	}
	if err := db.WithContext(ctx).Raw(query, characterID, ownerID).Row().Scan(&membership.CampaignID, &membership.Kind, &membership.SceneOwner); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return membership, apperr.ErrNotFound
		}
		return membership, err
	}
	return membership, nil
}

func lockPowerChoiceMembership(ctx context.Context, db *gorm.DB, characterID, ownerID string) (powerChoiceMembership, error) {
	before, err := readPowerChoiceMembership(ctx, db, characterID, ownerID, false)
	if err != nil {
		return before, err
	}
	if err := db.WithContext(ctx).Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", before.SceneOwner).Error; err != nil {
		return before, err
	}
	if before.CampaignID != "" {
		var lockedID string
		if err := db.WithContext(ctx).Raw("SELECT id FROM core.campaign WHERE id=? FOR SHARE", before.CampaignID).Row().Scan(&lockedID); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				return before, apperr.ErrConflict
			}
			return before, err
		}
	}
	after, err := readPowerChoiceMembership(ctx, db, characterID, ownerID, true)
	if err != nil {
		return after, err
	}
	return after, checkPowerChoiceMembership(before, after)
}

// Source access is read only while the membership locks are held. This closes
// the window between the API's initial catalog read and the insert.
type powerChoiceAccess struct {
	campaign bool
	sources  map[string]map[string]bool
}

func (a powerChoiceAccess) allows(id, category string) bool {
	categories, ok := a.sources[id]
	return ok && (!a.campaign || category == "" || categories[category])
}

func (a powerChoiceAccess) filter(sources []PowerSource) []PowerSource {
	out := []PowerSource{}
	for _, source := range sources {
		source.Powers = source.Powers && a.allows(source.ID, "powers")
		source.Trails = source.Trails && a.allows(source.ID, "trails")
		if source.Powers || source.Trails {
			out = append(out, source)
		}
	}
	return out
}

func readLockedPowerChoiceAccess(ctx context.Context, db *gorm.DB, characterID string, campaignID *string) (powerChoiceAccess, error) {
	out := powerChoiceAccess{campaign: campaignID != nil, sources: map[string]map[string]bool{}}
	if campaignID == nil {
		var ids []string
		if err := db.WithContext(ctx).Table("ordem.character_supplement").Select("supplement_id").Where("character_id=?", characterID).Scan(&ids).Error; err != nil {
			return out, err
		}
		for _, id := range ids {
			out.sources[id] = nil // all available categories in standalone sheets
		}
		return out, nil
	}
	var rows []PowerChoiceDependency
	if err := db.WithContext(ctx).Raw(`SELECT s.supplement_id, COALESCE(c.category,'') AS category
 FROM ordem.campaign_supplement s LEFT JOIN ordem.campaign_supplement_category c
 ON c.campaign_id=s.campaign_id AND c.supplement_id=s.supplement_id WHERE s.campaign_id=?`, *campaignID).Scan(&rows).Error; err != nil {
		return out, err
	}
	for _, row := range rows {
		if out.sources[row.SupplementID] == nil {
			out.sources[row.SupplementID] = map[string]bool{}
		}
		out.sources[row.SupplementID][row.Category] = true
	}
	return out, nil
}

func validatePowerChoicePair(ctx context.Context, db *gorm.DB, powerID, targetID string, access powerChoiceAccess) error {
	var dependencies []PowerChoiceDependency
	if err := db.WithContext(ctx).Raw(`SELECT DISTINCT a.supplement_id, `+powerChoiceDependencyCategory+` AS category
 FROM (SELECT ?::uuid AS power_id, ?::uuid AS target_id) pc
 JOIN core.ability_definition a ON a.id IN (pc.power_id,pc.target_id)
 WHERE a.supplement_id IS NOT NULL`, powerID, targetID).Scan(&dependencies).Error; err != nil {
		return err
	}
	if err := ValidatePowerChoiceDependencies(dependencies, access.allows); err != nil {
		return apperr.ErrCampaignRestriction
	}
	return nil
}
