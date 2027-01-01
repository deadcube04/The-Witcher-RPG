package campaigns

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"gorm.io/gorm"
)

type OperationCounter struct {
	Label string `json:"label"`
	Value int    `json:"value"`
	Max   int    `json:"max"`
}
type OperationTemplate struct {
	ID              string             `json:"id"`
	SupplementID    string             `json:"supplementId"`
	SourceName      string             `json:"sourceName"`
	Kind            string             `json:"kind"`
	Title           string             `json:"title"`
	MetricLabel     string             `json:"metricLabel"`
	RuleSummary     string             `json:"ruleSummary"`
	PageStart       int                `json:"pageStart"`
	InitialGoal     int                `json:"initialGoal"`
	InitialProgress int                `json:"initialProgress"`
	InitialCounters []OperationCounter `json:"initialCounters" gorm:"serializer:json"`
}
type OperationInput struct {
	ParticipantIDs []string           `json:"participantIds" gorm:"-"`
	TemplateID     string             `json:"templateId" gorm:"column:template_id"`
	CharacterID    *string            `json:"characterId"`
	Title          string             `json:"title"`
	Progress       int                `json:"progress"`
	Goal           int                `json:"goal"`
	Phase          string             `json:"phase"`
	Notes          string             `json:"notes"`
	Status         string             `json:"status"`
	Revision       int                `json:"revision"`
	Counters       []OperationCounter `json:"counters" gorm:"serializer:json"`
}
type Operation struct {
	ID             string `json:"id"`
	OperationInput `gorm:"embedded"`
}
type Operations struct {
	Templates []OperationTemplate `json:"templates"`
	Records   []Operation         `json:"records"`
}

const availableOperationTemplates = `SELECT t.id,t.supplement_id,s.name AS source_name,t.kind,t.title,t.metric_label,t.rule_summary,t.page_start,t.initial_goal,t.initial_progress,t.initial_counters
FROM ordem.supplement_operation_template t
JOIN core.rpg_supplement s ON s.id=t.supplement_id
JOIN ordem.campaign_supplement cs ON cs.supplement_id=t.supplement_id
JOIN core.campaign c ON c.id=cs.campaign_id
WHERE c.id=? AND c.owner_user_id=? AND c.rpg_system_id=s.rpg_system_id
AND (t.dependency_id IS NULL OR EXISTS (SELECT 1 FROM ordem.campaign_supplement dep WHERE dep.campaign_id=c.id AND dep.supplement_id=t.dependency_id))`

func (r *Repository) Operations(ctx context.Context, campaignID string) (Operations, error) {
	out := Operations{Templates: []OperationTemplate{}, Records: []Operation{}}
	if _, err := r.Campaign(ctx, campaignID); err != nil {
		return out, err
	}
	if err := r.DB.WithContext(ctx).Raw(availableOperationTemplates+" ORDER BY t.kind,s.slug,t.title", campaignID, r.UserID).Scan(&out.Templates).Error; err != nil {
		return out, err
	}
	if len(out.Templates) == 0 {
		return out, nil
	}
	ids := make([]string, 0, len(out.Templates))
	for _, t := range out.Templates {
		ids = append(ids, t.ID)
	}
	err := r.DB.WithContext(ctx).Table("ordem.campaign_operation o").
		Select("o.id,o.template_id,o.character_id,o.title,o.progress,o.goal,o.phase,o.notes,o.status,o.revision,o.counters").
		Joins("JOIN core.campaign c ON c.id=o.campaign_id").
		Where("c.id=? AND c.owner_user_id=? AND o.template_id IN ?", campaignID, r.UserID, ids).
		Order("o.created_at,o.id").Scan(&out.Records).Error
	if err != nil {
		return out, err
	}
	for i := range out.Records {
		out.Records[i].ParticipantIDs = []string{}
		if err := r.DB.WithContext(ctx).Table("ordem.campaign_operation_participant").Select("character_id").Where("operation_id=?", out.Records[i].ID).Order("character_id").Scan(&out.Records[i].ParticipantIDs).Error; err != nil {
			return out, err
		}
	}
	return out, nil
}

func (r *Repository) SaveOperation(ctx context.Context, campaignID, recordID string, in OperationInput) (Operation, error) {
	out := Operation{}
	in.Title = strings.TrimSpace(in.Title)
	in.Phase = strings.TrimSpace(in.Phase)
	if !campaignIDPattern.MatchString(in.TemplateID) || in.Title == "" || len([]rune(in.Title)) > 160 || len([]rune(in.Phase)) > 160 || len([]rune(in.Notes)) > 10000 || in.Goal < 1 || in.Goal > 100000 || in.Progress < 0 || in.Progress > in.Goal || (in.Status != "active" && in.Status != "resolved" && in.Status != "archived") {
		return out, apperr.ErrInvalid
	}
	if len(in.ParticipantIDs) > 30 {
		return out, apperr.ErrInvalid
	}
	participants := map[string]bool{}
	for _, id := range in.ParticipantIDs {
		if !campaignIDPattern.MatchString(id) || participants[id] {
			return out, apperr.ErrInvalid
		}
		participants[id] = true
	}
	if len(in.Counters) > 12 {
		return out, apperr.ErrInvalid
	}
	labels := map[string]bool{}
	for i := range in.Counters {
		c := &in.Counters[i]
		c.Label = strings.TrimSpace(c.Label)
		if c.Label == "" || len([]rune(c.Label)) > 80 || labels[c.Label] || c.Max < 1 || c.Max > 100000 || c.Value < 0 || c.Value > c.Max {
			return out, apperr.ErrInvalid
		}
		labels[c.Label] = true
	}
	if in.CharacterID != nil && !campaignIDPattern.MatchString(*in.CharacterID) {
		return out, apperr.ErrInvalid
	}
	if recordID != "" && (!campaignIDPattern.MatchString(recordID) || in.Revision < 1) {
		return out, apperr.ErrInvalid
	}
	err := r.DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Lock only the owning campaign; other users cannot read or change records.
		var id string
		err := tx.Raw("SELECT id FROM core.campaign WHERE id=? AND owner_user_id=? FOR UPDATE", campaignID, r.UserID).Row().Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return apperr.ErrNotFound
		}
		if err != nil {
			return err
		}
		var templates []OperationTemplate
		if err := tx.Raw(availableOperationTemplates+" AND t.id=?", campaignID, r.UserID, in.TemplateID).Scan(&templates).Error; err != nil {
			return err
		}
		if len(templates) != 1 {
			return apperr.ErrInvalid
		}
		if templates[0].Kind == "transmission" {
			if in.CharacterID != nil {
				participants[*in.CharacterID] = true
			}
			if len(participants) < 2 {
				return apperr.ErrInvalid
			}
		}
		if len(participants) > 0 {
			ids := []string{}
			for id := range participants {
				ids = append(ids, id)
			}
			var n int64
			if err := tx.Table("core.rpg_character c").Joins("JOIN core.character_sheet sh ON sh.character_id=c.id").Where("c.campaign_id=? AND c.id IN ?", campaignID, ids).Count(&n).Error; err != nil {
				return err
			}
			if n != int64(len(ids)) {
				return apperr.ErrInvalid
			}
		}
		if in.CharacterID != nil {
			var n int64
			if err := tx.Table("core.rpg_character c").Joins("JOIN core.character_sheet sh ON sh.character_id=c.id").Where("c.id=? AND c.campaign_id=?", *in.CharacterID, campaignID).Count(&n).Error; err != nil {
				return err
			}
			if n != 1 {
				return apperr.ErrInvalid
			}
		}
		if in.Counters == nil && recordID == "" {
			in.Counters = templates[0].InitialCounters
		}
		var counters any
		if in.Counters != nil {
			raw, err := json.Marshal(in.Counters)
			if err != nil {
				return err
			}
			counters = string(raw)
		}
		if recordID == "" {
			result := tx.Raw(`INSERT INTO ordem.campaign_operation(campaign_id,template_id,character_id,title,progress,goal,phase,notes,status,counters)
    VALUES (?,?,?,?,?,?,?,?,?,COALESCE(?::jsonb,'[]'::jsonb)) RETURNING id,template_id,character_id,title,progress,goal,phase,notes,status,revision,counters`,
				campaignID, in.TemplateID, in.CharacterID, in.Title, in.Progress, in.Goal, in.Phase, in.Notes, in.Status, counters).Scan(&out)
			if result.Error != nil {
				return result.Error
			}
			return saveOperationParticipants(tx, &out, in.ParticipantIDs)
		}
		result := tx.Raw(`UPDATE ordem.campaign_operation SET character_id=?,title=?,progress=?,goal=?,phase=?,notes=?,status=?,counters=COALESCE(?::jsonb,counters),revision=revision+1,updated_at=now()
   WHERE id=? AND campaign_id=? AND template_id=? AND revision=?
   RETURNING id,template_id,character_id,title,progress,goal,phase,notes,status,revision,counters`,
			in.CharacterID, in.Title, in.Progress, in.Goal, in.Phase, in.Notes, in.Status, counters, recordID, campaignID, in.TemplateID, in.Revision).Scan(&out)
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return apperr.ErrConflict
		}
		return saveOperationParticipants(tx, &out, in.ParticipantIDs)
	})
	return out, err
}

func (s *Service) Operations(ctx context.Context, id string) (Operations, error) {
	return s.repo.Operations(ctx, id)
}
func (s *Service) SaveOperation(ctx context.Context, id, recordID string, in OperationInput) (Operation, error) {
	return s.repo.SaveOperation(ctx, id, recordID, in)
}

func saveOperationParticipants(tx *gorm.DB, out *Operation, ids []string) error {
	if ids == nil {
		ids = []string{}
	}
	if err := tx.Exec("DELETE FROM ordem.campaign_operation_participant WHERE operation_id=?", out.ID).Error; err != nil {
		return err
	}
	for _, id := range ids {
		if err := tx.Exec("INSERT INTO ordem.campaign_operation_participant(operation_id,character_id) VALUES (?,?)", out.ID, id).Error; err != nil {
			return err
		}
	}
	out.ParticipantIDs = ids
	return nil
}
