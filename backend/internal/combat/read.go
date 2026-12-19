package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"encoding/json"
	"strconv"
	"strings"
	"time"
)

type Service struct{ repo *Repository }

func NewService(repo *Repository) *Service { return &Service{repo} }
func (s *Service) Get(ctx context.Context, id string) (*Scene, error) {
	var out *Scene
	err := s.repo.transaction(ctx, false, func(r *Repository) error { var e error; out, e = r.load(ctx, id, false); return e })
	return out, err
}
func (s *Service) Active(ctx context.Context) (*Scene, error) { return s.Get(ctx, "") }
func (s *Service) Effects(ctx context.Context, id string) ([]Definition, error) {
	scene, err := s.Get(ctx, id)
	if err != nil {
		return nil, err
	}
	return s.repo.definitions(ctx, scene)
}

type Page[T any] struct {
	Items      []T    `json:"items"`
	NextCursor string `json:"nextCursor"`
}

func (s *Service) List(ctx context.Context, id, cursor string, limit int) (Page[Summary], error) {
	if _, err := s.repo.campaign(ctx, id); err != nil {
		return Page[Summary]{}, err
	}
	return s.repo.list(ctx, id, cursor, limit)
}
func (r *Repository) list(ctx context.Context, id, cursor string, limit int) (Page[Summary], error) {
	out := Page[Summary]{Items: []Summary{}}
	q := r.db.WithContext(ctx).Table("core.combat_scene").Where("owner_id=? AND campaign_id=?", r.owner, id)
	if cursor != "" {
		t, key, ok := strings.Cut(cursor, "|")
		at, err := time.Parse(time.RFC3339Nano, t)
		if err != nil || !ok || !validID(key) {
			return out, apperr.ErrInvalid
		}
		q = q.Where("(started_at,id)<(?,?)", at, key)
	}
	if err := q.Order("started_at DESC,id DESC").Limit(limit + 1).Find(&out.Items).Error; err != nil {
		return out, err
	}
	if len(out.Items) > limit {
		out.Items = out.Items[:limit]
		last := out.Items[limit-1]
		out.NextCursor = last.StartedAt.UTC().Format(time.RFC3339Nano) + "|" + last.ID
	}
	return out, nil
}

type Filter struct {
	AuthorID string `form:"authorId"`
	TargetID string `form:"targetId"`
	Before   int64  `form:"beforeSequence"`
	Limit    int    `form:"limit"`
}

func (s *Service) History(ctx context.Context, id string, f Filter) (Page[Event], error) {
	if _, err := s.Get(ctx, id); err != nil {
		return Page[Event]{}, err
	}
	return s.repo.events(ctx, id, f)
}
func (r *Repository) events(ctx context.Context, id string, f Filter) (Page[Event], error) {
	out := Page[Event]{Items: []Event{}}
	q := r.db.WithContext(ctx).Table("core.combat_event e").Select("e.data::text").Where("e.scene_id=?", id)
	if f.AuthorID != "" {
		q = q.Where("e.author_id=?", f.AuthorID)
	}
	if f.TargetID != "" {
		q = q.Where("EXISTS(SELECT 1 FROM core.combat_event_target t WHERE t.event_id=e.id AND t.participant_id=?)", f.TargetID)
	}
	if f.Before > 0 {
		q = q.Where("e.sequence<?", f.Before)
	}
	if f.Limit > 0 {
		q = q.Select(`(e.data || jsonb_build_object('latest',(
 SELECT jsonb_build_object('eventId',e.id,'reason',c.data->'reason','action',c.data->'action','adjustment',c.data->'adjustment')
 FROM core.combat_event c WHERE c.scene_id=e.scene_id AND c.corrected_id=e.id ORDER BY c.sequence DESC LIMIT 1
 )) )::text`).Order("e.sequence DESC").Limit(f.Limit + 1)
	} else {
		q = q.Order("sequence")
	}
	var rows []string
	if err := q.Scan(&rows).Error; err != nil {
		return out, err
	}
	for _, raw := range rows {
		if f.Limit > 0 && len(out.Items) == f.Limit {
			out.NextCursor = strconv.FormatInt(out.Items[f.Limit-1].Sequence, 10)
			break
		}
		var e Event
		if err := json.Unmarshal([]byte(raw), &e); err != nil {
			return out, err
		}
		out.Items = append(out.Items, e)
	}
	return out, nil
}
