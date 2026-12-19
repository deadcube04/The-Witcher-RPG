package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"encoding/json"
	"reflect"
	"strings"
)

// Replay from entry snapshots, replacing each original at its chronological
// position. Previously confirmed corrections are overlays, never extra blows.
func correct(ctx context.Context, r *Repository, s *Scene, e *Event, raw json.RawMessage) error {
	var c Correction
	if decode(raw, &c) != nil || !validID(c.EventID) || strings.TrimSpace(c.Reason) == "" || (c.Action == nil) == (c.Adjustment == nil) {
		return apperr.ErrInvalid
	}
	opening, err := r.snapshot(ctx, s.ID, "active")
	if err != nil {
		return err
	}
	page, err := r.events(ctx, s.ID, Filter{})
	if err != nil {
		return err
	}
	overlay := map[string]Event{}
	effective := map[int64][]Result{}
	for _, item := range page.Items {
		if item.CorrectedID != "" {
			overlay[item.CorrectedID] = item
			for _, impact := range item.Impact {
				effective[impact.Sequence] = impact.Results
			}
		}
	}
	replay := &Scene{Participants: opening}
	found := false
	touched := map[string]bool{}
	for _, item := range page.Items {
		if item.Kind == "correctEvent" {
			continue
		}
		if item.Entry != nil {
			replay.Participants = append(replay.Participants, item.Entry)
			continue
		}
		if item.Kind == "withdraw" {
			for _, v := range item.Results {
				if p := replay.find(v.ID); p != nil {
					p.Withdrawn = true
				}
			}
			continue
		}
		original := item.Results
		if v, ok := effective[item.Sequence]; ok {
			original = v
		}
		if item.Kind == "sheet" {
			results, err := replaySheet(replay, item.Results)
			if err != nil {
				return err
			}
			if found && !reflect.DeepEqual(original, results) {
				e.Impact = append(e.Impact, Impact{item.Sequence, original, results})
			}
			continue
		}
		if item.Action == nil && item.Adjustment == nil {
			continue
		}
		if past, ok := overlay[item.ID]; ok {
			item.Action = past.Action
			item.Adjustment = past.Adjustment
			item.Source = past.Source
		}
		replacing := item.ID == c.EventID
		if replacing {
			if (item.Action == nil) != (c.Action == nil) {
				return apperr.ErrInvalid
			}
			if c.Action != nil && (item.Action.ReferenceID != c.Action.ReferenceID || item.Action.Type != c.Action.Type || item.Action.Version != c.Action.Version || (c.Action.ReferenceID != "" && item.Action.AuthorID != c.Action.AuthorID)) {
				return apperr.ErrInvalid
			}
			if c.Adjustment != nil && item.Adjustment.Resource != c.Adjustment.Resource {
				return apperr.ErrInvalid
			}
			found = true
			for _, v := range original {
				touched[v.ID] = true
			}
			if c.Action != nil && c.Action.ReferenceID != "" {
				c.Action.Name = item.Action.Name
			}
			item.Action = c.Action
			item.Adjustment = c.Adjustment
			if item.Action != nil {
				if prior, ok := overlay[item.ID]; ok {
					for _, v := range prior.Results {
						touched[v.ID] = true
					}
				}
			}
		}
		item.Results = []Result{}
		item.Warnings = []string{}
		if item.Action != nil {
			err = applyAction(replay, &item)
		} else {
			if item.Kind != "deathResult" {
				item.Kind = "adjustResource"
				if item.Adjustment.Operation == "heal" {
					item.Kind = "heal"
				}
			}
			err = adjust(replay, &item)
		}
		if err != nil {
			if replacing {
				return err
			}
			return apperr.ErrConflict
		}
		if replacing {
			e.Author = item.Author
			e.AuthorID = item.AuthorID
			e.Action = item.Action
			e.Adjustment = item.Adjustment
			e.Source = item.Source
			e.ReferenceText = item.ReferenceText
			e.Warnings = item.Warnings
			e.Reason = c.Reason
			e.CorrectedID = c.EventID
			for _, v := range item.Results {
				touched[v.ID] = true
			}
		}
		if found && (replacing || !reflect.DeepEqual(original, item.Results)) {
			e.Impact = append(e.Impact, Impact{item.Sequence, original, item.Results})
		}
	}
	if !found {
		return apperr.ErrInvalid
	}
	for _, p := range s.Participants {
		next := replay.find(p.ID)
		if next == nil {
			return apperr.ErrConflict
		}
		key := "PV"
		if c.Adjustment != nil {
			key = c.Adjustment.Resource
		}

		if !touched[p.ID] && reflect.DeepEqual(p.Resources, next.Resources) && p.Life == next.Life {
			continue
		}
		result := baseline(p, key)
		for k, b := range next.Resources {
			if _, ok := p.Resources[k]; ok {
				p.Resources[k] = b
			}
		}
		p.Life = next.Life
		result.After = p.Resources[key]
		result.Life = p.Life
		e.Results = append(e.Results, result)
	}
	return nil
}

// A sheet edit explicitly sets its new value. If only the maximum changed,
// preserve the current value reached by the preceding events instead.
func replaySheet(replay *Scene, edits []Result) ([]Result, error) {
	results := make([]Result, 0, len(edits))
	for _, edit := range edits {
		p := replay.find(edit.ID)
		if p == nil {
			return nil, apperr.ErrConflict
		}
		next := edit.After
		res := baseline(p, edit.Resource)
		if edit.Before.Current == next.Current {
			next.Current = res.Before.Current
		}
		if edit.Resource == "PV" {
			if err := life(p, res.Before.Current, next.Current, ""); err != nil {
				return nil, apperr.ErrConflict
			}
		}
		p.Resources[edit.Resource] = next
		res.After, res.Life = next, p.Life
		res.Lost = max(0, res.Before.Current-next.Current)
		res.Recovered = max(0, next.Current-res.Before.Current)
		results = append(results, res)
	}
	return results, nil
}
