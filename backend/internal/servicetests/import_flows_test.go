package servicetests

import (
	"encoding/json"
	"fmt"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/localimport"
)

func importRecord(t *testing.T, n int, kind string, payload any) domain.ImportRecord {
	t.Helper()
	raw, err := json.Marshal(payload)
	must(t, err)
	return domain.ImportRecord{Kind: kind, SourceID: fmt.Sprintf("00000000-0000-4000-8000-%012d", n), Payload: raw}
}

func TestImportCompleteCharacterGraph(t *testing.T) {
	sc, ctx := scope(t)
	template := newCharacter(t, sc, ctx)
	importer := localimport.NewImporter(sc)
	campaign := importRecord(t, 101, "campaign", map[string]any{"systemId": template.SystemID, "name": "Imported campaign", "description": "Campaign notes", "status": "active"})
	draft := input(template)
	draft.Name = "Imported character"
	draft.CampaignID = &campaign.SourceID
	draft.SystemData.Resources.Health.Current = 0
	character := importRecord(t, 102, "character", draft)
	weapon := importRecord(t, 103, "inventory-definition", domain.InventoryInput{Kind: "weapon", Name: "Imported weapon", Spaces: 1, DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2})
	tiers := map[string]domain.RitualTierInput{}
	for _, key := range []string{"normal", "discente", "verdadeiro"} {
		tiers[key] = domain.RitualTierInput{Effect: "Imported effect", PECost: 1, Rolls: json.RawMessage("[]")}
	}
	ritual := importRecord(t, 104, "ritual-definition", domain.RitualInput{Name: "Imported ritual", Element: "blood", Circle: 1, Tiers: tiers})
	attack := importRecord(t, 105, "attack-definition", domain.AttackInput{Name: "Imported attack", SkillName: "Luta", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2, SourceItemDefinitionID: &weapon.SourceID})
	inventory := importRecord(t, 106, "inventory-entry", domain.InventoryImportEntry{CharacterSourceID: character.SourceID, DefinitionSourceID: weapon.SourceID, Quantity: 2, Equipped: true, Notes: "Equipped imported weapon"})
	ritualEntry := importRecord(t, 107, "ritual-entry", domain.RitualImportEntry{CharacterSourceID: character.SourceID, DefinitionSourceID: ritual.SourceID, Notes: "Imported ritual note"})
	attackEntry := importRecord(t, 108, "attack-entry", domain.AttackImportEntry{CharacterSourceID: character.SourceID, DefinitionSourceID: attack.SourceID, SourceInventoryEntryID: &inventory.SourceID, Notes: "Imported attack note"})
	req := domain.ImportRequest{Items: []domain.ImportRecord{campaign, character, weapon, ritual, attack, inventory, ritualEntry, attackEntry}}
	preview, err := importer.Preview(ctx, req)
	must(t, err)
	if preview.Ready != 8 || len(preview.Issues) != 0 {
		t.Fatalf("preview: %+v", preview)
	}
	var count int64
	must(t, sc.DB.Table("public.local_import_map").Where("owner_user_id=?", sc.UserID).Count(&count).Error)
	if count != 0 {
		t.Fatal("preview persisted import graph")
	}
	result, err := importer.Apply(ctx, req)
	must(t, err)
	if !result.Applied || result.Ready != 8 {
		t.Fatalf("apply: %+v", result)
	}
	var id string
	must(t, sc.DB.Table("public.local_import_map").Select("target_id").Where("owner_user_id=? AND source_kind='character' AND source_id=?", sc.UserID, character.SourceID).Scan(&id).Error)
	saved, err := characters.NewCharacter(sc).Get(ctx, id)
	must(t, err)
	if saved.SystemData.Resources.Health.Current != 0 || saved.CampaignID == nil || *saved.CampaignID == campaign.SourceID {
		t.Fatal("character source IDs or zero resources were not converted")
	}
	items, err := characters.NewInventoryEntries(sc).List(ctx, id)
	must(t, err)
	if len(items) != 1 || items[0].Entry.Quantity != 2 || !items[0].Entry.Equipped || items[0].Entry.Notes != "Equipped imported weapon" {
		t.Fatal("imported inventory incorrect")
	}
	rituals, err := characters.NewRitualEntries(sc).List(ctx, id)
	must(t, err)
	if len(rituals) != 1 || rituals[0].Entry.Notes != "Imported ritual note" {
		t.Fatal("ritual entry not imported")
	}
	attacks, err := characters.NewAttackEntries(sc).List(ctx, id)
	must(t, err)
	if len(attacks) != 1 || attacks[0].Entry.SourceInventoryEntryID == nil || *attacks[0].Entry.SourceInventoryEntryID != items[0].Entry.ID || attacks[0].Entry.Notes != "Imported attack note" {
		t.Fatal("attack inventory link not remapped")
	}
	repeated, err := importer.Apply(ctx, req)
	must(t, err)
	if repeated.AlreadyImported != 8 || repeated.Ready != 0 {
		t.Fatal("graph import not idempotent")
	}
}

func TestImportOfficialReferences(t *testing.T) {
	sc, ctx := scope(t)
	catalog := content.NewCatalog(sc)
	importer := localimport.NewImporter(sc)
	items, err := catalog.Inventory(ctx, "", "")
	must(t, err)
	rituals, err := catalog.Rituals(ctx, "", "")
	must(t, err)
	attacks, err := catalog.Attacks(ctx, "", "")
	must(t, err)
	names := map[string]string{}
	for _, v := range items {
		if v.Source["kind"] == "official" {
			names["official-inventory"] = v.Name
			break
		}
	}
	for _, v := range rituals {
		if v.Source["kind"] == "official" {
			names["official-ritual"] = v.Name
			break
		}
	}
	for _, v := range attacks {
		if v.Source["kind"] == "official" {
			names["official-attack"] = v.Name
			break
		}
	}
	for i, kind := range []string{"official-inventory", "official-ritual", "official-attack"} {
		t.Run(kind, func(t *testing.T) {
			if names[kind] == "" {
				t.Fatal("missing official reference fixture")
			}
			record := importRecord(t, 200+i, kind, domain.OfficialReference{Name: names[kind]})
			result, err := importer.Apply(ctx, domain.ImportRequest{Items: []domain.ImportRecord{record}})
			must(t, err)
			if result.Ready != 1 {
				t.Fatal(result)
			}
			missing := importRecord(t, 300+i, kind, domain.OfficialReference{Name: "Missing official regression reference"})
			preview, err := importer.Preview(ctx, domain.ImportRequest{Items: []domain.ImportRecord{missing}})
			must(t, err)
			if len(preview.Issues) != 1 || preview.Issues[0].Code != "CONTENT_NOT_FOUND" {
				t.Fatal(preview)
			}
		})
	}
}

func TestImportMissingDependenciesRollsBackBatch(t *testing.T) {
	sc, ctx := scope(t)
	importer := localimport.NewImporter(sc)
	for i, kind := range []string{"inventory-entry", "ritual-entry", "attack-entry"} {
		t.Run(kind, func(t *testing.T) {
			record := importRecord(t, 400+i, kind, map[string]any{"characterSourceId": missingID, "definitionSourceId": missingID, "notes": "Missing dependency"})
			result, err := importer.Apply(ctx, domain.ImportRequest{Items: []domain.ImportRecord{record}})
			wantError(t, err, apperr.ErrInvalid)
			if len(result.Issues) != 1 || result.Issues[0].Code != "CONTENT_NOT_FOUND" {
				t.Fatal(result)
			}
		})
	}
}
