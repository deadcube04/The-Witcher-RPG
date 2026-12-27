package servicetests

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/supplements"
	"testing"
)

func TestEquipmentEffects(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	var itemID string
	must(t, sc.DB.WithContext(ctx).Table("core.item_definition").Select("id").Where("name=? AND owner_user_id IS NULL", "Faca").Take(&itemID).Error)
	inv := characters.NewInventoryEntries(sc)
	entry, err := inv.Add(ctx, c.ID, itemID, 1)
	must(t, err)
	_, err = inv.Add(ctx, c.ID, itemID, 1)
	must(t, err)
	attacks := characters.NewAttackEntries(sc)
	read := func() characters.CharacterAttack {
		t.Helper()
		a, err := attacks.List(ctx, c.ID)
		must(t, err)
		if len(a) != 1 || a[0].Test == nil || a[0].SourceInventory == nil || a[0].SourceInventory.EntryID != entry.ID {
			t.Fatalf("expected one linked attack: %+v", a)
		}
		return a[0]
	}
	base := read()
	service := supplements.NewService(sc.DB, sc.UserID)
	options := func() map[string]supplements.Modification {
		t.Helper()
		rows, err := service.Modifications(ctx, c.ID, entry.ID, "", false)
		must(t, err)
		out := map[string]supplements.Modification{}
		for _, r := range rows {
			out[r.Slug] = r
		}
		return out
	}
	initial := options()
	if initial["alongada"].ID != "" || initial["blindada"].ID != "" {
		t.Fatal("incompatible options")
	}
	set := func(slug string, selected bool) {
		t.Helper()
		option := options()[slug]
		if option.ID == "" {
			t.Fatalf("missing %s", slug)
		}
		must(t, service.SetModification(ctx, c.ID, entry.ID, "", false, option.ID, selected))
		current := read()
		if current.Definition.DamageExpression != option.After.Damage || current.Test.Bonus != base.Test.Bonus+option.After.Bonus {
			t.Fatalf("preview mismatch for %s", slug)
		}
	}
	set("cruel", true)
	set("certeira", true)
	set("arma-lancinante", true)
	if options()["arma-erosiva"].ID != "" {
		t.Fatal("opposed curse offered")
	}
	wantError(t, service.SetModification(ctx, c.ID, entry.ID, "", false, initial["arma-erosiva"].ID, true), apperr.ErrCampaignRestriction)
	current := read()
	if current.Definition.DamageExpression != base.Definition.DamageExpression+"+2+1d8" || current.Test.Bonus != base.Test.Bonus+2 {
		t.Fatal("effects not stacked")
	}
	var saved string
	must(t, sc.DB.WithContext(ctx).Table("core.character_attack").Select("damage_expression").Where("id=?", current.Entry.ID).Take(&saved).Error)
	if saved != current.Definition.DamageExpression {
		t.Fatal("saved formula mismatch")
	}
	items, err := inv.List(ctx, c.ID)
	must(t, err)
	if len(items) != 1 || items[0].EffectiveCategory == nil || *items[0].EffectiveCategory != *items[0].Definition.Category+4 {
		t.Fatal("wrong category")
	}
	set("arma-lancinante", false)
	set("cruel", false)
	set("certeira", false)
	restored := read()
	if restored.Definition.DamageExpression != base.Definition.DamageExpression || restored.Test.Bonus != base.Test.Bonus {
		t.Fatal("effects not reverted")
	}
}
