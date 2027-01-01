package characters

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"

	"gorm.io/gorm"
)

type LevelUpEvent struct {
	ID          string        `json:"id"`
	FromNEX     int           `json:"fromNex"`
	ToNEX       int           `json:"toNex"`
	FromLevel   *int          `json:"fromLevel"`
	ToLevel     *int          `json:"toLevel"`
	Initial     bool          `json:"initial"`
	Gains       []LevelUpGain `json:"gains"`
	CreatedAt   time.Time     `json:"createdAt"`
	CompletedAt *time.Time    `json:"completedAt"`
}

func (r *Repository) assistedSettings(ctx context.Context, campaignID string) (*domain.AssistedLevelUpSettings, error) {
	return r.readAssistedSettings(ctx, campaignID)
}
func (r *Repository) readAssistedSettings(ctx context.Context, campaignID string) (*domain.AssistedLevelUpSettings, error) {
	var row struct{ AssistedStartNex, AssistedStartLevel *int }
	query := "SELECT assisted_start_nex,assisted_start_level FROM ordem.campaign_settings WHERE campaign_id=?"
	if err := r.DB.WithContext(ctx).Raw(query, campaignID).Scan(&row).Error; err != nil {
		return nil, err
	}
	if row.AssistedStartNex == nil {
		return nil, nil
	}
	return &domain.AssistedLevelUpSettings{InitialNEX: *row.AssistedStartNex, InitialLevel: row.AssistedStartLevel}, nil
}

func (s *Character) checkAssistedProgression(ctx context.Context, old domain.Character, next domain.OrdemData) error {
	if old.NPC || old.CampaignID == nil {
		return nil
	}
	settings, err := s.repo.readAssistedSettings(ctx, *old.CampaignID)
	if err != nil {
		return err
	}
	if settings != nil && next.TrailID != nil && deref(next.TrailID) != deref(old.SystemData.TrailID) && !assistedCreationTrailAvailable(next) {
		return apperr.ErrCampaignRestriction
	}
	if settings != nil && (!sameProgression(old.SystemData, next) || old.SystemData.ClassID != next.ClassID || old.SystemData.TrailID != nil && deref(old.SystemData.TrailID) != deref(next.TrailID)) {
		return apperr.ErrCampaignRestriction
	}
	return nil
}

func (s *Character) initializeAssistedProgression(ctx context.Context, in *domain.CharacterInput) error {
	if in.NPC || in.CampaignID == nil {
		return nil
	}
	settings, err := s.repo.readAssistedSettings(ctx, *in.CampaignID)
	if err != nil {
		return err
	}
	if settings == nil {
		return nil
	}
	d := &in.SystemData
	d.NEX = settings.InitialNEX
	d.Level = settings.InitialLevel
	d.ProgressionMode = "nex"
	if settings.InitialLevel != nil {
		d.ProgressionMode = "level-nex"
	}
	d.Patent = nil
	d.SurvivorClassID = nil
	d.SurvivorStage = nil
	d.SurvivorTrailID = nil
	return nil
}

func asCharacterInput(ch domain.Character) domain.CharacterInput {
	return domain.CharacterInput{NPC: ch.NPC, ExpectedRevision: ch.Revision, Name: ch.Name, ImageURL: ch.ImageURL, SystemID: ch.SystemID, CampaignID: ch.CampaignID, SupplementID: ch.SupplementID, SupplementIDs: ch.SupplementIDs, SupplementRuleIDs: ch.SupplementRuleIDs, Description: ch.Description, Appearance: ch.Appearance, Personality: ch.Personality, Background: ch.Background, Objective: ch.Objective, SystemData: ch.SystemData}
}

func (s *Character) AdvanceAssisted(ctx context.Context, id, kind string, revision int64) (domain.Character, error) {
	var saved domain.Character
	err := s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		repo.journal = s.repo.journal
		service := &Character{repo: repo, actor: s.actor, images: s.images}
		old, err := repo.Character(ctx, id)
		if err != nil {
			return err
		}
		if old.NPC || old.CampaignID == nil {
			return apperr.ErrCampaignRestriction
		}
		master, err := repo.lockAssistedCharacterCampaign(ctx, old)
		if err != nil {
			return err
		}
		old, err = repo.Character(ctx, id)
		if err != nil {
			return err
		}
		var active bool
		if err := tx.WithContext(ctx).Raw("SELECT status='active' FROM core.campaign WHERE id=?", *old.CampaignID).Scan(&active).Error; err != nil {
			return err
		}
		if !active || master != s.actor {
			return apperr.ErrCampaignRestriction
		}
		if revision != old.Revision {
			return apperr.ErrConflict
		}
		cfg, err := repo.readAssistedSettings(ctx, *old.CampaignID)
		if err != nil {
			return err
		}
		if cfg == nil {
			return apperr.ErrCampaignRestriction
		}
		next, err := nextAssistedProgression(old.SystemData, kind)
		if err != nil {
			return err
		}
		in := asCharacterInput(old)
		in.SystemData = next
		if err := service.prepare(ctx, &in, &old); err != nil {
			return err
		}
		saved, err = repo.UpdateCharacter(ctx, id, in)
		if err != nil {
			return err
		}
		return service.recordLevelUp(ctx, old, saved, false)
	})
	if err != nil {
		return domain.Character{}, fmt.Errorf("assisted advancement: %w", err)
	}
	return saved, nil
}

// Record the immutable award summary in the same transaction as progression.
func (s *Character) recordLevelUp(ctx context.Context, before, after domain.Character, initial bool, wizard ...initialProgressionSelections) error {
	from, to := equivalentNEX(before.SystemData), equivalentNEX(after.SystemData)
	if initial {
		from = 0
	}
	slug, err := s.repo.ClassSlug(ctx, after.SystemData.ClassID)
	if err != nil {
		return err
	}
	access, err := s.repo.SupplementAccess(ctx, after.SystemID, after.CampaignID, after.SupplementID, after.SupplementRuleIDs, after.SupplementIDs)
	if err != nil {
		return err
	}
	gains := resourceChanges(before.SystemData, after.SystemData)
	fixed, err := s.repo.grantFixedProgression(ctx, after, from, to)
	if err != nil {
		return err
	}
	gains = append(gains, fixed...)
	gains = append(gains, milestoneChoices(slug, after.SystemData, from, to, access.Rules["os-limites-da-compreensao-humana-p114-estudando-rituais"])...)
	if !initial && from == to && before.SystemData.NEX != after.SystemData.NEX {
		gains = append(gains, LevelUpGain{Kind: "reference", Name: "Exposição paranormal", Detail: "O NEX mudou independentemente do nível. Confira os efeitos de exposição e afinidade das regras ativas.", Milestone: after.SystemData.NEX})
	}
	event := LevelUpEvent{FromNEX: before.SystemData.NEX, ToNEX: after.SystemData.NEX, FromLevel: before.SystemData.Level, ToLevel: after.SystemData.Level, Initial: initial, Gains: gains}
	if initial && len(wizard) > 0 {
		event = reconcileInitialGains(event, after.SystemData, wizard[0])
	}
	raw, err := json.Marshal(event)
	if err != nil {
		return err
	}
	return s.repo.DB.WithContext(ctx).Exec("INSERT INTO ordem.character_level_up(campaign_id,character_id,from_revision,to_revision,payload) VALUES (?,?,?,?,?::jsonb)", *after.CampaignID, after.ID, before.Revision, after.Revision, string(raw)).Error
}

func (s *Character) LevelUps(ctx context.Context, id string) ([]LevelUpEvent, error) {
	ch, err := s.repo.Character(ctx, id)
	if err != nil {
		return nil, err
	}
	if ch.NPC || ch.CampaignID == nil {
		return []LevelUpEvent{}, nil
	}
	var rows []struct {
		ID, Payload string
		CreatedAt   time.Time
		CompletedAt *time.Time
	}
	if err := s.repo.DB.WithContext(ctx).Table("ordem.character_level_up").Select("id,payload::text AS payload,created_at,completed_at").Where("character_id=? AND campaign_id=?", id, *ch.CampaignID).Order("to_revision").Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]LevelUpEvent, 0, len(rows))
	for _, row := range rows {
		var event LevelUpEvent
		if err := json.Unmarshal([]byte(row.Payload), &event); err != nil {
			return nil, err
		}
		event.ID = row.ID
		event.CreatedAt = row.CreatedAt
		event.CompletedAt = row.CompletedAt
		out = append(out, event)
	}
	return out, nil
}

func (s *Character) CompleteLevelUp(ctx context.Context, id, eventID string) error {
	return s.repo.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		repo := NewRepository(tx, s.repo.UserID)
		ch, err := repo.Character(ctx, id)
		if err != nil {
			return err
		}
		if ch.NPC || ch.CampaignID == nil {
			return apperr.ErrCampaignRestriction
		}
		if _, err := repo.lockAssistedCharacterCampaign(ctx, ch); err != nil {
			return err
		}
		// Confirmations are ordered and idempotent.
		var row struct {
			ID, Payload string
			CompletedAt *time.Time
		}
		err = tx.WithContext(ctx).Table("ordem.character_level_up").Select("id,payload::text AS payload,completed_at").Where("id=? AND character_id=? AND campaign_id=?", eventID, id, *ch.CampaignID).Take(&row).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return err
		}
		if row.CompletedAt != nil {
			return nil
		}
		if s.actor != ch.OwnerID {
			return apperr.ErrCampaignRestriction
		}
		var event LevelUpEvent
		if err := json.Unmarshal([]byte(row.Payload), &event); err != nil {
			return err
		}
		if pendingLevelUpChoices(event) {
			return apperr.ErrConflict
		}
		var first string
		if err := tx.WithContext(ctx).Table("ordem.character_level_up").Select("id").Where("character_id=? AND completed_at IS NULL", id).Order("to_revision").Limit(1).Scan(&first).Error; err != nil {
			return err
		}
		if first != eventID {
			return apperr.ErrConflict
		}
		res := tx.WithContext(ctx).Table("ordem.character_level_up").Where("id=? AND character_id=? AND completed_at IS NULL", eventID, id).Update("completed_at", time.Now().UTC())
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected != 1 {
			return apperr.ErrConflict
		}
		return nil
	})
}
