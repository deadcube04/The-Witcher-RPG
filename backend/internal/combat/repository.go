package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type Repository struct {
	db    *gorm.DB
	owner string
}

func NewRepository(db *gorm.DB, owner string) *Repository { return &Repository{db, owner} }

// All combat and sheet writes take the same transaction-scoped owner lock before
// touching a scene. This also serializes starts and retries without a scene row.
func (r *Repository) transaction(ctx context.Context, write bool, fn func(*Repository) error) error {
	opts := &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true}
	if write {
		opts = &sql.TxOptions{Isolation: sql.LevelReadCommitted}
	}
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if write {
			if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?,0))", r.owner).Error; err != nil {
				return err
			}
		}
		return fn(NewRepository(tx, r.owner))
	}, opts)
}
func (r *Repository) campaign(ctx context.Context, id string) (Summary, error) {
	var h Summary
	err := r.db.WithContext(ctx).Raw(`SELECT c.id campaign_id,c.name campaign_name,c.rpg_system_id system_id FROM core.campaign c JOIN core.rpg_system s ON s.id=c.rpg_system_id WHERE c.id=? AND c.owner_user_id=? AND s.slug='ordem-paranormal'`, id, r.owner).Scan(&h).Error
	if err == nil && h.CampaignID == "" {
		err = apperr.ErrNotFound
	}
	return h, err
}
func (r *Repository) load(ctx context.Context, id string, lock bool) (*Scene, error) {
	s := &Scene{}
	q := r.db.WithContext(ctx).Table("core.combat_scene").Where("owner_id=?", r.owner)
	if id == "" {
		q = q.Where("status='active'")
	} else {
		q = q.Where("id=?", id)
	}
	if lock {
		q = q.Clauses(clause.Locking{Strength: "UPDATE"})
	}
	err := q.Take(&s.Summary).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		if id == "" {
			return nil, nil
		}
		return nil, apperr.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if s.Status == "ended" {
		s.Participants, err = r.snapshot(ctx, id, "ended")
		if err != nil {
			return nil, err
		}
		s.Initial, err = r.snapshot(ctx, id, "active")
		return s, err
	}
	var data string
	err = r.db.WithContext(ctx).Raw(`SELECT jsonb_agg(p.state || jsonb_build_object('effects',coalesce(e.items,'[]')) ORDER BY p.position)::text
 FROM core.combat_participant p LEFT JOIN
 (SELECT participant_id,jsonb_agg(state ORDER BY started,id) items FROM core.combat_effect GROUP BY participant_id)e ON e.participant_id=p.id WHERE p.scene_id=?`, s.ID).Scan(&data).Error
	if err != nil {
		return nil, err
	}
	if err = json.Unmarshal([]byte(data), &s.Participants); err != nil {
		return nil, err
	}
	return s, r.hydrate(ctx, s, lock)
}
func (r *Repository) snapshot(ctx context.Context, id, stage string) ([]*Participant, error) {
	var raw string
	if err := r.db.WithContext(ctx).Raw("SELECT participants::text FROM core.combat_snapshot WHERE scene_id=? AND stage=?", id, stage).Scan(&raw).Error; err != nil {
		return nil, err
	}
	var out []*Participant
	err := json.Unmarshal([]byte(raw), &out)
	return out, err
}
func (r *Repository) hydrate(ctx context.Context, s *Scene, lock bool) error {
	agents := map[string]*Participant{}
	ids := []string{}
	for _, p := range s.Participants {
		if p.Kind == "agent" {
			if agents[p.ReferenceID] != nil {
				return apperr.ErrInvalid
			}
			agents[p.ReferenceID] = p
			ids = append(ids, p.ReferenceID)
			p.Resources = map[string]Bar{}
		}
	}
	if len(ids) == 0 {
		return nil
	}
	db := r.db.WithContext(ctx)
	var rows []struct {
		ID       string
		NPC      bool
		Revision int64
	}
	query := `SELECT sh.character_id AS id,sh.revision,c.character_type='NPC' AS npc FROM core.character_sheet sh JOIN core.rpg_character c ON c.id=sh.character_id
 JOIN core.campaign m ON m.id=c.campaign_id WHERE m.owner_user_id=? AND c.campaign_id=? AND c.rpg_system_id=? AND c.character_type IN ('PLAYER','NPC') AND c.id IN ? ORDER BY sh.character_id`
	if lock {
		query += " FOR UPDATE OF sh"
	}
	if err := db.Raw(query, r.owner, s.CampaignID, s.SystemID, ids).Scan(&rows).Error; err != nil {
		return err
	}
	if len(rows) != len(ids) {
		return apperr.ErrInvalid
	}
	for _, row := range rows {
		agents[row.ID].Revision = row.Revision
		agents[row.ID].NPC = row.NPC
	}
	var bars []struct {
		ID, Key                     string
		Current, Maximum, Temporary int
	}
	if err := db.Raw(`SELECT character_id id,CASE d.slug WHEN 'pontos-de-vida' THEN 'PV' WHEN 'pontos-de-esforco' THEN 'PE' WHEN 'sanidade' THEN 'SAN' END AS key,
 current_value::int AS current,max_value::int AS maximum, temporary_value::int AS temporary FROM core.character_resource cr JOIN core.resource_definition d ON d.id=cr.resource_id WHERE character_id IN ? AND d.slug IN ('pontos-de-vida','pontos-de-esforco','sanidade')
 UNION ALL SELECT character_id,'PD',current_value,max_value,temporary_value FROM ordem.character_determination WHERE character_id IN ? AND max_value>0`, ids, ids).Scan(&bars).Error; err != nil {
		return err
	}
	for _, b := range bars {
		agents[b.ID].Resources[b.Key] = Bar{b.Current, b.Maximum, b.Temporary}
	}
	for _, p := range agents {
		if _, ok := p.Resources["PV"]; !ok {
			return apperr.ErrInvalid
		}
		if _, ok := p.Resources["PD"]; ok {
			delete(p.Resources, "PE")
			delete(p.Resources, "SAN")
		}
	}
	return nil
}
func (r *Repository) definitions(ctx context.Context, s *Scene) ([]Definition, error) {
	out := []Definition{}
	err := r.db.WithContext(ctx).Raw(`SELECT d.id,d.name,coalesce(r.description,left(d.description,240)) description,coalesce(r.nature,'negative') nature FROM core.condition_definition d LEFT JOIN ordem.condition_reminder r ON r.definition_id=d.id WHERE d.rpg_system_id=? ORDER BY d.name`, s.SystemID).Scan(&out).Error
	return out, err
}
func (r *Repository) threats(ctx context.Context, ids []string, system, campaignID string) (map[string]*int, error) {
	out := map[string]*int{}
	if len(ids) == 0 {
		return out, nil
	}
	var rows []struct {
		ID        string
		HitPoints *int
	}
	err := r.db.WithContext(ctx).Raw("SELECT c.id,t.hit_points FROM core.rpg_character c JOIN ordem.threat t ON t.character_id=c.id WHERE c.id IN ? AND c.character_type='THREAT' AND c.rpg_system_id=? AND (c.supplement_id IS NULL OR EXISTS(SELECT 1 FROM ordem.campaign_supplement_category sc WHERE sc.campaign_id=? AND sc.supplement_id=c.supplement_id AND sc.category='threats'))", ids, system, campaignID).Scan(&rows).Error
	for _, row := range rows {
		out[row.ID] = row.HitPoints
	}
	return out, err
}
