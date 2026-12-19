package characters

import (
	"context"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

func TestCalculateResource(t *testing.T) {
	for _, tt := range []struct {
		name             string
		base             int
		resource         domain.Resource
		old              *domain.Resources
		current, maximum int
		invalid          bool
	}{
		{name: "new character starts full", base: 20, current: 20, maximum: 20},
		{name: "increase preserves damage", base: 30, resource: domain.Resource{Current: 12}, old: &domain.Resources{Health: domain.Resource{Current: 12, Maximum: 20}}, current: 22, maximum: 30},
		{name: "decrease clamps current", base: 10, resource: domain.Resource{Current: 12}, old: &domain.Resources{Health: domain.Resource{Current: 12, Maximum: 20}}, current: 10, maximum: 10},
		{name: "explicit zero survives", base: 20, resource: domain.Resource{Current: 0}, old: &domain.Resources{Health: domain.Resource{Current: 12, Maximum: 20}}, current: 0, maximum: 20},
		{name: "maximum adjustment", base: 20, resource: domain.Resource{MaxAdjustment: 5}, current: 25, maximum: 25},
		{name: "negative maximum", base: 1, resource: domain.Resource{MaxAdjustment: -2}, invalid: true},
		{name: "negative temporary", base: 20, resource: domain.Resource{Temporary: -1}, invalid: true},
		{name: "negative current", base: 20, resource: domain.Resource{Current: -1}, invalid: true},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := tt.resource
			err := calculateResource(&r, tt.base, tt.old, func(rs *domain.Resources) *domain.Resource { return &rs.Health })
			if tt.invalid {
				if !errors.Is(err, apperr.ErrInvalid) {
					t.Fatal(err)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if r.Current != tt.current || r.Maximum != tt.maximum || r.BaseMaximum != tt.base {
				t.Fatalf("unexpected resource: %+v", r)
			}
		})
	}
}

func TestEntryServicesRejectInvalidChanges(t *testing.T) {
	ctx := context.Background()
	for _, quantity := range []int{-1, 0, 1000} {
		if _, err := (&InventoryEntries{}).Add(ctx, "", "", quantity); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
	if _, err := (&InventoryEntries{}).Update(ctx, "", "", nil); !errors.Is(err, apperr.ErrInvalid) {
		t.Fatal(err)
	}
	if err := (&InventoryEntries{}).Delete(ctx, "", "", "invalid"); !errors.Is(err, apperr.ErrInvalid) {
		t.Fatal(err)
	}
	if _, err := (&RitualEntries{}).Update(ctx, "", "", nil); !errors.Is(err, apperr.ErrInvalid) {
		t.Fatal(err)
	}
	if _, err := (&AttackEntries{}).Update(ctx, "", "", nil); !errors.Is(err, apperr.ErrInvalid) {
		t.Fatal(err)
	}
}
