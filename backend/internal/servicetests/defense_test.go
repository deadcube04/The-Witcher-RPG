package servicetests

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/supplements"
	"testing"
)

func TestSheetDefense(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	service := characters.NewCharacter(sc)
	draft := input(c)
	var origin string
	must(t, sc.DB.WithContext(ctx).Table("core.origin_definition").Select("id").Where("slug=?", "policial").Take(&origin).Error)
	draft.SystemData.OriginID = &origin
	draft.SystemData.DefenseAbilities = 3
	draft.SystemData.DefenseConditions = -4
	_, err := service.Update(ctx, c.ID, draft)
	must(t, err)
	inv := characters.NewInventoryEntries(sc)
	check := func(want int) {
		t.Helper()
		d, err := inv.Defense(ctx, c.ID)
		must(t, err)
		if d.Total != want {
			t.Fatalf("defense = %+v, want %d", d, want)
		}
	}
	add := func(slug string) string {
		t.Helper()
		var itemID string
		must(t, sc.DB.WithContext(ctx).Table("core.item_definition").Select("id").Where("slug=? AND owner_user_id IS NULL", slug).Take(&itemID).Error)
		entry, err := inv.Add(ctx, c.ID, itemID, 2)
		must(t, err)
		return entry.ID
	}
	equip := func(id string, on bool) {
		t.Helper()
		_, err := inv.Update(ctx, c.ID, id, map[string]any{"equipped": on})
		must(t, err)
	}
	light := add("protecao-leve")
	shield := add("escudo")
	check(12)
	equip(light, true)
	check(17)
	equip(shield, true)
	check(19)
	effects := supplements.NewService(sc.DB, sc.UserID)
	options, err := effects.Modifications(ctx, c.ID, light, "", false)
	must(t, err)
	for _, o := range options {
		if o.Slug == "reforcada" || o.Slug == "protecao-cinetica" {
			must(t, effects.SetModification(ctx, c.ID, light, "", false, o.ID, true))
		}
	}
	check(23)
	heavy := add("protecao-pesada")
	equip(heavy, true)
	check(24)
	equip(heavy, false)
	equip(light, false)
	check(14)
	must(t, inv.Delete(ctx, c.ID, shield, ""))
	check(12)
	_, err = inv.Defense(ctx, missingID)
	wantError(t, err, apperr.ErrNotFound)
}
