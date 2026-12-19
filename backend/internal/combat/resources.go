package combat

import (
	"RPG-manager/backend/internal/apperr"
)

const maxValue = 99999999

func baseline(p *Participant, key string) Result {
	b := p.Resources[key]
	return Result{ID: p.ID, Name: p.Name, Resource: key, Before: b, After: b, Previous: p.Life, Life: p.Life}
}
func applyResource(p *Participant, res *Result, op string, value int, attacker string) error {
	b, ok := p.Resources[res.Resource]
	if !ok || value < 0 || value > maxValue {
		return apperr.ErrInvalid
	}
	switch op {
	case "set":
		if res.Resource != "PV" && value > b.Maximum {
			return apperr.ErrInvalid
		}
		b.Current = value
	case "damage":
		res.Damage = value
		b.Current = max(0, b.Current-value)
		res.Excess = max(0, value-res.Before.Current)
	case "heal":
		b.Current = max(b.Current, min(b.Maximum, b.Current+value))
	default:
		return apperr.ErrInvalid
	}
	res.Lost = max(0, res.Before.Current-b.Current)
	res.Recovered = max(0, b.Current-res.Before.Current)
	if res.Resource == "PV" {
		if err := life(p, res.Before.Current, b.Current, attacker); err != nil {
			return err
		}
	}
	res.Life = p.Life
	res.After = b
	p.Resources[res.Resource] = b
	return nil
}
func life(p *Participant, before, after int, attacker string) error {
	if p.Status == "dead" {
		if after > 0 {
			return apperr.ErrInvalid
		}
		return nil
	}
	if attacker != "" {
		p.LastHit = attacker
	}
	if before > 0 && after == 0 {
		p.FellBy = attacker
		p.LastHit = attacker
		p.Status = "down"
		if p.Kind == "agent" {
			p.Status = "dying"
		}
	} else if before == 0 && after > 0 {
		p.Life = Life{Status: "alive"}
	}
	return nil
}
func adjust(s *Scene, e *Event) error {
	a := e.Adjustment
	p := s.find(a.ID)
	if p == nil || p.Withdrawn {
		return apperr.ErrInvalid
	}
	res := baseline(p, a.Resource)
	if e.Kind == "deathResult" {
		if p.Kind != "agent" || p.Status != "dying" || a.Resource != "PV" || a.Value != nil {
			return apperr.ErrInvalid
		}
		switch a.Operation {
		case "success":
		case "failure":
			p.Failures++
			if p.Failures == 3 {
				p.Status = "dead"
				p.KilledBy = p.LastHit
			}
		default:
			return apperr.ErrInvalid
		}
		res.Life = p.Life
	} else {
		if a.Value == nil || (e.Kind == "heal") != (a.Operation == "heal") {
			return apperr.ErrInvalid
		}
		if err := applyResource(p, &res, a.Operation, *a.Value, ""); err != nil {
			return err
		}
	}
	e.Results = append(e.Results, res)
	return nil
}
