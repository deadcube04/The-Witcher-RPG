package combat

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"context"
	"time"

	"gorm.io/gorm"
)

// Called by the sheet repository in its own transaction, before the CAS update.
// If any subsequent field fails to save, the combat event rolls back with it.
func (r *Repository) SheetChange(ctx context.Context, tx *gorm.DB, id string, in domain.CharacterInput) error {
	store := NewRepository(tx, r.owner)
	s, err := store.load(ctx, "", true)
	if err != nil || s == nil {
		return err
	}
	for _, p := range s.Participants {
		if p.Kind != "agent" || p.ReferenceID != id {
			continue
		}
		if in.CampaignID == nil || *in.CampaignID != s.CampaignID {
			return apperr.ErrInUse
		}
		if in.ExpectedRevision != p.Revision {
			return apperr.ErrConflict
		}
		res := in.SystemData.Resources
		values := map[string]domain.Resource{"PV": res.Health, "PE": res.Effort, "SAN": res.Sanity}
		if res.Determination != nil {
			values["PD"] = *res.Determination
		}
		_, pd := p.Resources["PD"]
		if pd != (res.Determination != nil) {
			return apperr.ErrInUse
		}
		s.Revision++
		p.Revision++
		eventID, err := newID()
		if err != nil {
			return err
		}
		e := &Event{ID: eventID, Sequence: s.Revision, Round: s.Round, At: time.Now().UTC(), Kind: "sheet", Warnings: []string{}, Results: []Result{}}
		for _, k := range []string{"PV", "PE", "SAN", "PD"} {
			before, ok := p.Resources[k]
			if !ok {
				continue
			}
			v := values[k]
			after := Bar{v.Current, v.Maximum, v.Temporary}
			if after == before {
				continue
			}
			result := baseline(p, k)
			if k == "PV" {
				if err = life(p, before.Current, after.Current, ""); err != nil {
					return err
				}
			}
			p.Resources[k] = after
			result.Lost = max(0, before.Current-after.Current)
			result.Recovered = max(0, after.Current-before.Current)
			result.After = after
			result.Life = p.Life
			e.Results = append(e.Results, result)
		}
		if len(e.Results) == 0 {
			e = nil
		}
		return store.persist(ctx, s, e, eventID)
	}
	return nil
}
