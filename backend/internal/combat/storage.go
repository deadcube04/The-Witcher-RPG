package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"encoding/json"

	"gorm.io/gorm"
)

func once(q *gorm.DB) error {
	if q.Error != nil {
		return q.Error
	}
	if q.RowsAffected != 1 {
		return apperr.ErrConflict
	}
	return nil
}
func (r *Repository) saveSheet(ctx context.Context, p *Participant, old map[string]Bar) (bool, error) {
	db := r.db.WithContext(ctx)
	changed := false
	for key, b := range p.Resources {
		if b == old[key] {
			continue
		}
		changed = true
		var result *gorm.DB
		if key == "PD" {
			result = db.Exec("UPDATE ordem.character_determination SET current_value=? WHERE character_id=?", b.Current, p.ReferenceID)
		} else {
			slug := map[string]string{"PV": "pontos-de-vida", "SAN": "sanidade", "PE": "pontos-de-esforco"}[key]
			result = db.Exec("UPDATE core.character_resource cr SET current_value=? FROM core.resource_definition d WHERE cr.resource_id=d.id AND cr.character_id=? AND d.slug=?", b.Current, p.ReferenceID, slug)
		}
		if err := once(result); err != nil {
			return false, err
		}
	}
	if !changed {
		return false, nil
	}
	err := once(db.Exec("UPDATE core.character_sheet SET revision=revision+1 WHERE character_id=? AND EXISTS(SELECT FROM core.rpg_character c JOIN core.campaign m ON m.id=c.campaign_id WHERE c.id=character_id AND m.owner_user_id=?) AND revision=?", p.ReferenceID, r.owner, p.Revision))
	if err == nil {
		err = db.Exec("INSERT INTO public.audit_logs(actor,event,target) VALUES(?,'master.combat',?)", r.owner, p.ReferenceID).Error
	}
	p.Revision++
	return true, err
}
func (r *Repository) persist(ctx context.Context, s *Scene, e *Event, key string) error {
	db := r.db.WithContext(ctx)
	if s.Revision == 1 {
		if err := db.Exec(`INSERT INTO core.combat_scene(id,owner_id,campaign_id,campaign_name,system_id,name,status,revision,round,current_participant_id,started_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)`, s.ID, r.owner, s.CampaignID, s.CampaignName, s.SystemID, s.Name, s.Status, s.Revision, s.Round, s.CurrentParticipantID, s.StartedAt).Error; err != nil {
			return err
		}
	} else if err := once(db.Exec(`UPDATE core.combat_scene SET status=?,revision=?,round=?,current_participant_id=NULLIF(?,'')::uuid,ended_at=? WHERE id=? AND owner_id=? AND revision=? AND status='active'`, s.Status, s.Revision, s.Round, s.CurrentParticipantID, s.EndedAt, s.ID, r.owner, s.Revision-1)); err != nil {
		return err
	}
	raw, err := json.Marshal(s.Participants)
	if err != nil {
		return err
	}
	if err = db.Exec(`INSERT INTO core.combat_participant(id,scene_id,kind,reference_id,position,state)
 SELECT (p->>'id')::uuid,?,p->>'kind',nullif(p->>'referenceId','')::uuid,(p->>'position')::int,
 CASE WHEN p->>'kind'='agent' THEN p-'effects'-'resources' ELSE p-'effects' END
 FROM jsonb_array_elements(?::jsonb) p ON CONFLICT(id) DO UPDATE SET position=excluded.position,state=excluded.state`, s.ID, string(raw)).Error; err != nil {
		return err
	}
	if err = db.Exec("DELETE FROM core.combat_effect WHERE participant_id IN (SELECT id FROM core.combat_participant WHERE scene_id=?)", s.ID).Error; err != nil {
		return err
	}
	if err = db.Exec(`INSERT INTO core.combat_effect SELECT (v->>'id')::uuid,(p->>'id')::uuid,(v->'definition'->>'id')::uuid,(v->>'started')::int,(v->>'expires')::int,v FROM jsonb_array_elements(?::jsonb) p CROSS JOIN LATERAL jsonb_array_elements(p->'effects') v`, string(raw)).Error; err != nil {
		return err
	}
	if s.Revision == 1 || s.Status == "ended" {
		if err = db.Exec("INSERT INTO core.combat_snapshot(scene_id,stage,participants) VALUES(?,?,?::jsonb)", s.ID, s.Status, string(raw)).Error; err != nil {
			return err
		}
	}
	if e == nil {
		return nil
	}
	data, err := json.Marshal(e)
	if err != nil {
		return err
	}
	if err = db.Exec(`INSERT INTO core.combat_event(id,scene_id,sequence,round,happened_at,author_id,kind,data,corrected_id,command_id) VALUES(?,?,?,?,?,nullif(?,'')::uuid,?,?::jsonb,nullif(?,'')::uuid,?)`, e.ID, s.ID, e.Sequence, e.Round, e.At, e.AuthorID, e.Kind, string(data), e.CorrectedID, key).Error; err != nil {
		return err
	}
	return db.Exec(`INSERT INTO core.combat_event_target SELECT ?,?,(t->>'id')::uuid,jsonb_agg(t) FROM jsonb_array_elements(?::jsonb->'results') t GROUP BY (t->>'id')::uuid`, s.ID, e.ID, string(data)).Error
}
func (r *Repository) previous(ctx context.Context, key, op, content string) (*Response, error) {
	var row struct {
		SceneID, Receipt string
		Matches          bool
	}
	err := r.db.WithContext(ctx).Raw("SELECT scene_id,receipt::text,operation=? AND content=?::jsonb AS matches FROM core.combat_command WHERE owner_id=? AND command_id=?", op, content, r.owner, key).Scan(&row).Error
	if err != nil || row.SceneID == "" {
		return nil, err
	}
	if !row.Matches {
		return nil, apperr.ErrConflict
	}
	var out Response
	if err = json.Unmarshal([]byte(row.Receipt), &out.Receipt); err != nil {
		return nil, err
	}
	out.Scene, err = r.load(ctx, row.SceneID, false)
	return &out, err
}
func (r *Repository) record(ctx context.Context, out *Response, op, content string) error {
	data, err := json.Marshal(out.Receipt)
	if err != nil {
		return err
	}
	return r.db.WithContext(ctx).Exec(`INSERT INTO core.combat_command VALUES(?,?,?,?,?::jsonb,?,?::jsonb)`, r.owner, out.Receipt.CommandID, out.Scene.ID, op, content, out.Receipt.Revision, string(data)).Error
}
