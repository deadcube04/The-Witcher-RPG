package combat

import (
	"RPG-manager/backend/internal/apperr"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"maps"
	"regexp"
	"strings"
	"time"
)

var uuidPattern = regexp.MustCompile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")

func validID(id string) bool { return uuidPattern.MatchString(id) }
func newID() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("generate combat ID: %w", err)
	}
	b[6] = b[6]&15 | 64
	b[8] = b[8]&63 | 128
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:]), nil
}
func decode(raw json.RawMessage, dst any) error {
	if len(raw) == 0 || raw[0] != '{' {
		return apperr.ErrInvalid
	}
	d := json.NewDecoder(bytes.NewReader(raw))
	d.DisallowUnknownFields()
	if d.Decode(dst) != nil {
		return apperr.ErrInvalid
	}
	return nil
}
func (s *Scene) find(id string) *Participant {
	for _, p := range s.Participants {
		if p.ID == id {
			return p
		}
	}
	return nil
}
func (s *Scene) check(c Command) error {
	if s.Status != "active" || s.Revision != c.ExpectedRevision {
		return apperr.ErrConflict
	}
	sheets := map[string]int64{}
	for _, p := range s.Participants {
		if p.Kind == "agent" {
			sheets[p.ReferenceID] = p.Revision
		}
	}
	for _, v := range c.ExpectedSheets {
		if v.Revision < 1 || sheets[v.ID] != v.Revision {
			return apperr.ErrConflict
		}
		delete(sheets, v.ID)
	}
	if len(sheets) != 0 {
		return apperr.ErrConflict
	}
	return nil
}
func (svc *Service) Start(ctx context.Context, id string, in StartInput) (*Response, error) {
	return svc.commit(ctx, in.CommandID, "start/"+id, in, func(r *Repository) (*Scene, *Event, []string, error) {
		h, err := r.campaign(ctx, id)
		if err != nil {
			return nil, nil, nil, err
		}
		if strings.TrimSpace(in.Name) == "" || len(in.Name) > 240 || len(in.Participants) == 0 {
			return nil, nil, nil, apperr.ErrInvalid
		}
		if active, err := r.load(ctx, "", true); err != nil {
			return nil, nil, nil, err
		} else if active != nil {
			return nil, nil, nil, apperr.ErrConflict
		}
		s := &Scene{Summary: h}
		s.ID, err = newID()
		if err != nil {
			return nil, nil, nil, err
		}
		s.Name = strings.TrimSpace(in.Name)
		s.StartedAt = time.Now().UTC()
		s.Status = "active"
		s.Round = 1
		s.Revision = 1
		if err = r.add(ctx, s, in.Participants); err != nil {
			return nil, nil, nil, err
		}
		s.CurrentParticipantID = s.Participants[0].ID
		return s, nil, []string{}, nil
	})
}
func (svc *Service) commit(ctx context.Context, key, op string, input any, run func(*Repository) (*Scene, *Event, []string, error)) (*Response, error) {
	if !validID(key) {
		return nil, apperr.ErrInvalid
	}
	raw, err := json.Marshal(input)
	if err != nil {
		return nil, err
	}
	var out *Response
	err = svc.repo.transaction(ctx, true, func(r *Repository) error {
		previous, err := r.previous(ctx, key, op, string(raw))
		if err != nil {
			return err
		}
		if previous != nil {
			out = previous
			return nil
		}
		s, e, changed, err := run(r)
		if err != nil {
			return err
		}
		if e != nil {
			e.ID, err = newID()
			if err != nil {
				return err
			}
			e.At = time.Now().UTC()
			e.Sequence = s.Revision
			e.Round = s.Round
		}
		if err = r.persist(ctx, s, e, key); err != nil {
			return err
		}
		out = &Response{Receipt{key, s.Revision, changed}, s}
		return r.record(ctx, out, op, string(raw))
	})
	return out, err
}
func (svc *Service) Execute(ctx context.Context, id string, c Command) (*Response, error) {
	return svc.commit(ctx, c.CommandID, c.Kind+"/"+id, c, func(r *Repository) (*Scene, *Event, []string, error) {
		s, err := r.load(ctx, id, true)
		if err != nil {
			return nil, nil, nil, err
		}
		if err = s.check(c); err != nil {
			return nil, nil, nil, err
		}
		before := map[string]map[string]Bar{}
		for _, p := range s.Participants {
			if p.Kind == "agent" {
				before[p.ID] = maps.Clone(p.Resources)
			}
		}
		preview, err := resolve(ctx, r, s, c)
		if err != nil {
			return nil, nil, nil, err
		}
		if (c.Kind == "resolveAction" || c.Kind == "correctEvent" || c.PreviewKey != "") && c.PreviewKey != preview.Key {
			return nil, nil, nil, apperr.ErrConflict
		}
		changed := []string{}
		for _, p := range s.Participants {
			if old, ok := before[p.ID]; ok {
				updated, err := r.saveSheet(ctx, p, old)
				if err != nil {
					return nil, nil, nil, err
				}
				if updated {
					changed = append(changed, p.ReferenceID)
				}
			}
		}
		s.Revision++
		return s, preview.Event, changed, nil
	})
}
func (svc *Service) Preview(ctx context.Context, id string, c Command) (Preview, error) {
	var out Preview
	switch c.Kind {
	case "resolveAction", "correctEvent", "adjustResource", "heal":
	default:
		return out, apperr.ErrInvalid
	}
	err := svc.repo.transaction(ctx, false, func(r *Repository) error {
		s, err := r.load(ctx, id, false)
		if err != nil {
			return err
		}
		if err = s.check(c); err != nil {
			return err
		}
		out, err = resolve(ctx, r, s, c)
		return err
	})
	return out, err
}
func resolve(ctx context.Context, r *Repository, s *Scene, c Command) (Preview, error) {
	e := &Event{Kind: c.Kind, Round: s.Round, Results: []Result{}, Warnings: []string{}}
	out := Preview{Event: e, Revision: s.Revision, Sheets: c.ExpectedSheets}
	var err error
	switch c.Kind {
	case "resolveAction":
		e.Action = &Action{}
		if err = decode(c.Payload, e.Action); err == nil {
			err = r.source(ctx, s, e)
		}
		if err == nil {
			err = applyAction(s, e)
		}
	case "correctEvent":
		err = correct(ctx, r, s, e, c.Payload)
	case "adjustResource", "heal", "deathResult":
		e.Adjustment = &Adjustment{}
		if err = decode(c.Payload, e.Adjustment); err == nil {
			err = adjust(s, e)
		}
	default:
		err = turn(ctx, r, s, e, c.Payload)
	}
	if err != nil {
		return out, err
	}
	raw, err := json.Marshal(out)
	if err != nil {
		return out, err
	}
	out.Key = fmt.Sprintf("%x", sha256.Sum256(raw))
	return out, nil
}
