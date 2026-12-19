package content

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

func TestInventoryValidation(t *testing.T) {
	base := domain.InventoryInput{Kind: "weapon", Name: "Weapon", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}
	if !validInventory(base) {
		t.Fatal("valid weapon rejected")
	}
	cases := []struct {
		name   string
		change func(*domain.InventoryInput)
	}{{"blank name", func(v *domain.InventoryInput) { v.Name = " " }}, {"invalid kind", func(v *domain.InventoryInput) { v.Kind = "unknown" }}, {"negative space", func(v *domain.InventoryInput) { v.Spaces = -1 }}, {"large space", func(v *domain.InventoryInput) { v.Spaces = 100 }}, {"missing damage", func(v *domain.InventoryInput) { v.DamageExpression = "" }}, {"invalid critical", func(v *domain.InventoryInput) { v.CriticalThreshold = 21 }}, {"invalid multiplier", func(v *domain.InventoryInput) { v.CriticalMultiplier = 1 }}}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			v := base
			tt.change(&v)
			if validInventory(v) {
				t.Fatal("invalid inventory accepted")
			}
			s := &Homebrew{}
			if _, err := s.CreateInventory(context.Background(), v); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal(err)
			}
			if _, err := s.UpdateInventory(context.Background(), "", v); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal(err)
			}
		})
	}
}

func TestRitualValidation(t *testing.T) {
	good := domain.RitualInput{Name: "Ritual", Element: "blood", Circle: 1, Tiers: map[string]domain.RitualTierInput{}}
	for _, key := range []string{"normal", "discente", "verdadeiro"} {
		good.Tiers[key] = domain.RitualTierInput{Effect: "Effect", Rolls: json.RawMessage("[]")}
	}
	if !validRitual(good) {
		t.Fatal("valid ritual rejected")
	}
	for _, tt := range []struct {
		name   string
		change func(*domain.RitualInput)
	}{{"circle", func(v *domain.RitualInput) { v.Circle = 5 }}, {"element", func(v *domain.RitualInput) { v.Element = "invalid" }}, {"tiers", func(v *domain.RitualInput) { v.Tiers = nil }}, {"invalid rolls", func(v *domain.RitualInput) {
		v.Tiers = map[string]domain.RitualTierInput{"normal": {Effect: "Effect", Rolls: json.RawMessage("broken")}, "discente": good.Tiers["discente"], "verdadeiro": good.Tiers["verdadeiro"]}
	}}} {
		t.Run(tt.name, func(t *testing.T) {
			v := good
			tt.change(&v)
			s := &Homebrew{}
			if _, err := s.CreateRitual(context.Background(), v); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal(err)
			}
			if _, err := s.UpdateRitual(context.Background(), "", v); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal(err)
			}
		})
	}
}

func TestAttackRequiresSkillAndDamage(t *testing.T) {
	good := domain.AttackInput{Name: "Attack", SkillName: "Luta", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}
	if !validAttack(good) {
		t.Fatal("valid attack rejected")
	}
	for _, v := range []domain.AttackInput{{}, {Name: "Attack", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}} {
		s := &Homebrew{}
		if _, err := s.CreateAttack(context.Background(), v); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
		if _, err := s.UpdateAttack(context.Background(), "", v); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
}
