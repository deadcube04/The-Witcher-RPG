package combat

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/characters"
	"context"
	"encoding/json"
	"fmt"
)

func (r *Repository) source(ctx context.Context, s *Scene, e *Event) error {
	a := e.Action
	p := s.find(a.AuthorID)
	if p == nil {
		return apperr.ErrInvalid
	}
	if a.Type == "ritual" && a.Version != "normal" && a.Version != "discente" && a.Version != "verdadeiro" {
		return apperr.ErrInvalid
	}
	if a.ReferenceID == "" {
		return nil
	}
	if !validID(a.ReferenceID) {
		return apperr.ErrInvalid
	}
	repo := characters.NewRepository(r.db, r.owner)
	var source any
	switch p.Kind {
	case "agent":
		switch a.Type {
		case "attack":
			items, err := repo.AttackEntries(ctx, p.ReferenceID)
			if err != nil {
				return err
			}
			for _, item := range items {
				if item.Entry.ID == a.ReferenceID {
					source = item
					a.Name = item.Definition.Name
					d := item.Definition
					e.ReferenceText = d.SkillName + " · " + d.DamageExpression + " " + d.DamageType
					for _, component := range d.AdditionalDamage {
						e.ReferenceText += " + " + component.Expression + " " + component.DamageType
					}
					if item.Test != nil {
						e.ReferenceText += fmt.Sprintf(" · %dd20 %+d", item.Test.DiceCount, item.Test.Bonus)
					}
					if d.CriticalThreshold != nil && d.CriticalMultiplier != nil {
						e.ReferenceText += fmt.Sprintf(" · %d/×%d", *d.CriticalThreshold, *d.CriticalMultiplier)
					}
					break
				}
			}
		case "ritual":
			items, err := repo.RitualEntries(ctx, p.ReferenceID)
			if err != nil {
				return err
			}
			for _, item := range items {
				if item.Entry.ID == a.ReferenceID {
					d := item.Definition
					if d.Tiers != nil || a.Version == "normal" {
						source = item
					}
					for _, version := range d.Versions {
						if version.Version == a.Version {
							source = item
						}
					}
					a.Name = d.Name
					e.ReferenceText = d.Description
					for _, v := range d.Versions {
						if v.Version == a.Version {
							e.ReferenceText = v.EffectText
						}
					}
					if d.Tiers != nil {
						tier := d.Tiers.Normal
						switch a.Version {
						case "discente":
							tier = d.Tiers.Discente
						case "verdadeiro":
							tier = d.Tiers.Verdadeiro
						}
						e.ReferenceText = fmt.Sprintf("%d PE · %s", tier.PECost, tier.Effect)
					}
					break
				}
			}
		}
	case "threat":
		item, _, err := bestiary.NewRepository(r.db).Get(ctx, p.ReferenceID, bestiary.Filters{Page: 1, PageSize: 20})
		if err != nil {
			return err
		}
		if a.Type == "attack" {
			for _, v := range item.Actions {
				if v.ID == a.ReferenceID {
					source = v
					a.Name = v.Name
					for _, text := range []*string{v.TestExpression, v.DamageExpression, v.Critical} {
						if text != nil {
							e.ReferenceText += *text + " "
						}
					}
				}
			}
		}
		if a.Type == "ability" {
			for _, v := range item.Abilities {
				if v.ID == a.ReferenceID {
					source = v
					a.Name = v.Name
					if v.EffectSummary != nil {
						e.ReferenceText = *v.EffectSummary
					}
				}
			}
		}
	}
	if source == nil {
		return apperr.ErrInvalid
	}
	data, err := json.Marshal(source)
	e.Source = data
	return err
}
