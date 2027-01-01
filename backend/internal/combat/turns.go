package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"encoding/json"
	"slices"
	"strings"
	"time"
)

func (r *Repository) add(ctx context.Context, s *Scene, entries []Entry) error {
	var ids []string
	for _, v := range entries {
		if v.Kind != "npc" && !validID(v.ReferenceID) {
			return apperr.ErrInvalid
		}
		if v.Kind == "threat" {
			ids = append(ids, v.ReferenceID)
		}
	}
	threats, err := r.threats(ctx, ids, s.SystemID, s.CampaignID)
	if err != nil {
		return err
	}
	defenses, err := r.defenses(ctx, ids)
	if err != nil {
		return err
	}
	start := len(s.Participants)
	for _, v := range entries {
		if strings.TrimSpace(v.Name) == "" || len(v.Name) > 240 || v.Initiative < -999999 || v.Initiative > 999999 {
			return apperr.ErrInvalid
		}
		id, err := newID()
		if err != nil {
			return err
		}
		p := &Participant{ID: id, Kind: v.Kind, Name: strings.TrimSpace(v.Name), ReferenceID: v.ReferenceID, Position: len(s.Participants) + 1, Initiative: v.Initiative, Effects: []Effect{}, Life: Life{Status: "alive"}}
		switch v.Kind {
		case "agent":
			if v.Health != nil {
				return apperr.ErrInvalid
			}
		case "threat":
			p.Defenses = defenses[v.ReferenceID]
			hp, ok := threats[v.ReferenceID]
			if !ok {
				return apperr.ErrInvalid
			}
			if v.Health == nil {
				v.Health = hp
			}
		case "npc":
			if v.ReferenceID != "" {
				return apperr.ErrInvalid
			}
		default:
			return apperr.ErrInvalid
		}
		if v.Kind != "agent" {
			if v.Health == nil || *v.Health <= 0 || *v.Health > maxValue {
				return apperr.ErrInvalid
			}
			p.Resources = map[string]Bar{"PV": {Current: *v.Health, Maximum: *v.Health}}
		}
		s.Participants = append(s.Participants, p)
	}
	if err = r.hydrate(ctx, s, true); err != nil {
		return err
	}
	for _, p := range s.Participants[start:] {
		if p.Resources["PV"].Current == 0 {
			p.Status = "dying"
		}
	}
	return nil
}

type turnTarget struct {
	ID string `json:"id"`
}
type order struct {
	IDs         []string `json:"ids"`
	Initiatives []int    `json:"initiatives"`
}

func turn(ctx context.Context, r *Repository, s *Scene, e *Event, raw json.RawMessage) error {
	switch e.Kind {
	case "addParticipant":
		var entry Entry
		if err := decode(raw, &entry); err != nil {
			return err
		}
		if err := r.add(ctx, s, []Entry{entry}); err != nil {
			return err
		}
		e.Entry = s.Participants[len(s.Participants)-1]
		e.Results = append(e.Results, baseline(e.Entry, "PV"))
	case "reorder":
		var v order
		if decode(raw, &v) != nil || len(v.IDs) != len(s.Participants) || len(v.Initiatives) != len(v.IDs) {
			return apperr.ErrInvalid
		}
		sorted := make([]*Participant, len(v.IDs))
		for i, id := range v.IDs {
			p := s.find(id)
			if p == nil || slices.Contains(sorted, p) || v.Initiatives[i] < -999999 || v.Initiatives[i] > 999999 {
				return apperr.ErrInvalid
			}
			sorted[i] = p
			p.Position = i + 1
			p.Initiative = v.Initiatives[i]
		}
		s.Participants = sorted
		e.Source = raw
	case "withdraw", "selectTurn":
		var v turnTarget
		if err := decode(raw, &v); err != nil {
			return err
		}
		p := s.find(v.ID)
		if p == nil || p.Withdrawn {
			return apperr.ErrInvalid
		}
		if e.Kind == "withdraw" {
			p.Withdrawn = true
			if s.CurrentParticipantID == p.ID {
				s.CurrentParticipantID = ""
			}
		} else {
			s.CurrentParticipantID = p.ID
		}
		e.Results = append(e.Results, baseline(p, "PV"))
	case "advance":
		if err := decode(raw, &struct{}{}); err != nil {
			return err
		}
		current := s.find(s.CurrentParticipantID)
		if current == nil {
			return apperr.ErrInvalid
		}
		for offset := 1; offset <= len(s.Participants); offset++ {
			next := s.Participants[(current.Position-1+offset)%len(s.Participants)]
			if next.Withdrawn {
				continue
			}
			s.CurrentParticipantID = next.ID
			e.AuthorID = next.ID
			e.Author = next.Name
			if next.Position <= current.Position {
				s.Round++
				for _, p := range s.Participants {
					count := len(p.Effects)
					p.Effects = slices.DeleteFunc(p.Effects, func(f Effect) bool {
						if f.Expires > s.Round {
							return false
						}
						e.Effects = append(e.Effects, f)
						return true
					})
					if count != len(p.Effects) {
						e.Results = append(e.Results, baseline(p, "PV"))
					}
				}
			}
			break
		}
	case "applyEffect", "changeEffect", "removeEffect":
		return effect(ctx, r, s, e, raw)
	case "end":
		if err := decode(raw, &struct{}{}); err != nil {
			return err
		}
		now := time.Now().UTC()
		s.Status = "ended"
		s.EndedAt = &now
		initial, err := r.snapshot(ctx, s.ID, "active")
		if err != nil {
			return err
		}
		s.Initial = initial
	default:
		return apperr.ErrInvalid
	}
	return nil
}

type effectInput struct {
	ID       string `json:"id"`
	EffectID string `json:"effectId"`
	Duration int    `json:"duration"`
	Positive bool   `json:"positive"`
}

func effect(ctx context.Context, r *Repository, s *Scene, e *Event, raw json.RawMessage) error {
	var v effectInput
	if decode(raw, &v) != nil || !validID(v.EffectID) {
		return apperr.ErrInvalid
	}
	p := s.find(v.ID)
	if p == nil || p.Withdrawn {
		return apperr.ErrInvalid
	}
	if e.Kind != "removeEffect" && (v.Duration <= 0 || v.Duration > 99999) {
		return apperr.ErrInvalid
	}
	e.Results = append(e.Results, baseline(p, "PV"))
	if e.Kind == "applyEffect" {
		defs, err := r.definitions(ctx, s)
		if err != nil {
			return err
		}
		for _, d := range defs {
			if d.ID == v.EffectID {
				if v.Positive {
					d.Nature = "positive"
				}
				effectID, err := newID()
				if err != nil {
					return err
				}
				f := Effect{effectID, d, s.Round, s.Round + v.Duration}
				p.Effects = append(p.Effects, f)
				e.Effects = []Effect{f}
				return nil
			}
		}
	} else {
		for i, f := range p.Effects {
			if f.ID == v.EffectID {
				e.Effects = []Effect{f}
				if e.Kind == "changeEffect" {
					p.Effects[i].Expires = s.Round + v.Duration
					e.Effects = append(e.Effects, p.Effects[i])
				} else {
					p.Effects = slices.Delete(p.Effects, i, i+1)
				}
				return nil
			}
		}
	}
	return apperr.ErrInvalid
}
