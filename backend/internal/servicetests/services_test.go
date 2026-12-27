package servicetests

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"testing"
	"time"

	"RPG-manager/backend/internal/account"
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/encyclopedia"
	"RPG-manager/backend/internal/localimport"
	"RPG-manager/backend/internal/observability"
	"RPG-manager/backend/internal/supplements"
	"RPG-manager/backend/internal/systems"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

const missingID = "00000000-0000-4000-8000-000000000000"

// Each test owns a transaction. No service writes survive the test, including
// nested transactions committed by the production repositories.
func scope(t *testing.T) (*dbscope.Scope, context.Context) {
	t.Helper()
	dsn := os.Getenv("SERVICE_TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set SERVICE_TEST_DATABASE_URL to a migrated, seeded PostgreSQL database")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	t.Cleanup(cancel)
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{TranslateError: true, Logger: logger.Default.LogMode(logger.Silent)})
	must(t, err)
	pool, err := db.DB()
	must(t, err)
	t.Cleanup(func() { must(t, pool.Close()) })
	tx := db.WithContext(ctx).Begin()
	must(t, tx.Error)
	t.Cleanup(func() { must(t, tx.Rollback().Error) })
	var userID string
	// Reuse reference catalogs, but create a test-owned user for every scenario.
	must(t, tx.Raw("INSERT INTO public.users(display_name,username,password_hash) VALUES ('Service regression', 'test_' || replace(gen_random_uuid()::text,'-',''), '$2a$10$' || repeat('a',53)) RETURNING id").Scan(&userID).Error)
	return dbscope.New(tx, userID), ctx
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
func wantError(t *testing.T, err, want error) {
	t.Helper()
	if !errors.Is(err, want) {
		t.Fatalf("got error %v, want %v", err, want)
	}
}

func newCharacter(t *testing.T, sc *dbscope.Scope, ctx context.Context) domain.Character {
	t.Helper()
	systemID, err := systems.NewService(systems.NewRepository(sc.DB)).OrdemID(ctx)
	must(t, err)
	options, err := characters.NewCharacter(sc).Options(ctx)
	must(t, err)
	if len(options.Classes) == 0 || len(options.Origins) == 0 {
		t.Fatal("seed class and origin catalogs first")
	}
	var originID string
	must(t, sc.DB.Table("core.origin_definition").Select("id").Where("rpg_system_id=? AND supplement_id IS NULL", systemID).Limit(1).Scan(&originID).Error)
	if originID == "" {
		t.Fatal("base-book origin fixture missing")
	}
	c, err := characters.NewCharacter(sc).Create(ctx, domain.CharacterInput{Name: "Regression character", SystemID: systemID, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 5, ClassID: options.Classes[0].ID, OriginID: &originID, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 1, Presence: 1, Vigor: 1}}})
	must(t, err)
	return c
}

func input(c domain.Character) domain.CharacterInput {
	return domain.CharacterInput{ExpectedRevision: c.Revision, Name: c.Name, SystemID: c.SystemID, CampaignID: c.CampaignID, SupplementID: c.SupplementID, SupplementRuleIDs: c.SupplementRuleIDs, Description: c.Description, ImageURL: c.ImageURL, Appearance: c.Appearance, Personality: c.Personality, Background: c.Background, Objective: c.Objective, SystemData: c.SystemData}
}

func TestSystems(t *testing.T) {
	sc, ctx := scope(t)
	s := systems.NewService(systems.NewRepository(sc.DB))
	list, err := s.List(ctx)
	must(t, err)
	if len(list) == 0 {
		t.Fatal("empty systems catalog")
	}
	id, err := s.OrdemID(ctx)
	must(t, err)
	slug, err := s.Slug(ctx, id)
	must(t, err)
	if slug != "ordem-paranormal" {
		t.Fatal(slug)
	}
	_, err = s.Slug(ctx, missingID)
	wantError(t, err, apperr.ErrNotFound)
	canceled, cancel := context.WithCancel(ctx)
	cancel()
	_, err = s.List(canceled)
	wantError(t, err, context.Canceled)
}

func TestAccount(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	s := account.NewService(account.NewRepository(sc.DB, sc.UserID), sys, nil, sc.UserID)
	profile, err := s.Profile(ctx)
	must(t, err)
	if profile.ID != sc.UserID {
		t.Fatal("wrong profile owner")
	}
	_, err = s.UpdateProfile(ctx, " ", "valid", "")
	wantError(t, err, apperr.ErrInvalid)
	profile, err = s.UpdateProfile(ctx, "  Test Name  ", "test_normalized", "")
	must(t, err)
	if profile.Name != "Test Name" || profile.Username != "test_normalized" {
		t.Fatal("profile was not normalized")
	}
	admin, err := s.IsAdmin(ctx)
	must(t, err)
	if admin {
		t.Fatal("new user must not be admin")
	}
	id, err := sys.OrdemID(ctx)
	must(t, err)
	theme := "invalid-theme"
	p := domain.Preferences{ActiveSystemID: id, ActiveThemeID: &theme, SidebarMode: "expanded", ColorMode: "dark"}
	_, err = s.UpdatePreferences(ctx, p, false)
	wantError(t, err, apperr.ErrInvalid)
	saved, err := s.UpdatePreferences(ctx, p, true)
	must(t, err)
	if saved.ActiveThemeID == nil || *saved.ActiveThemeID != "nexus" {
		t.Fatal("theme fallback missing")
	}
	read, err := s.Preferences(ctx)
	must(t, err)
	if read.ColorMode != "dark" {
		t.Fatal("preferences not persisted")
	}
	p.ActiveSystemID = missingID
	_, err = s.UpdatePreferences(ctx, p, true)
	wantError(t, err, apperr.ErrNotFound)
}

func TestCampaigns(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	s := campaigns.NewService(campaigns.NewRepository(sc.DB, sc.UserID), sys)
	id, err := sys.OrdemID(ctx)
	must(t, err)
	_, err = s.Create(ctx, domain.CampaignInput{SystemID: missingID, Name: "Test"})
	wantError(t, err, apperr.ErrNotFound)
	_, err = s.Create(ctx, domain.CampaignInput{SystemID: id, Name: " "})
	wantError(t, err, apperr.ErrInvalid)
	c, err := s.Create(ctx, domain.CampaignInput{SystemID: id, Name: "  Regression campaign  "})
	must(t, err)
	if c.Name != "Regression campaign" {
		t.Fatal("name not normalized")
	}
	list, err := s.List(ctx)
	must(t, err)
	if len(list) != 1 {
		t.Fatalf("want only test campaign, got %d", len(list))
	}
	_, err = campaigns.NewService(campaigns.NewRepository(sc.DB, missingID), sys).Get(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
	settings := domain.CampaignSettings{Kind: "ordem-paranormal", Classes: domain.CampaignSelection{Mode: "selected", AllowedIDs: []string{}}, Origins: domain.CampaignSelection{Mode: "all", AllowedIDs: []string{}}}
	_, err = s.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	read, err := s.Get(ctx, c.ID)
	must(t, err)
	if read.Settings.Classes.Mode != "selected" {
		t.Fatal("settings not persisted")
	}
	must(t, s.Delete(ctx, c.ID))
	_, err = s.Get(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
}

func TestCharacterLifecycle(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	s := characters.NewCharacter(sc)
	draft := input(c)
	draft.Description = "Persisted description"
	draft.SystemData.Resources.Health.Current = 0
	updated, err := s.Update(ctx, c.ID, draft)
	must(t, err)
	if updated.Description != "Persisted description" || updated.SystemData.Resources.Health.Current != 0 {
		t.Fatal("autosave lost text or zero resource")
	}
	_, err = s.Update(ctx, c.ID, draft)
	wantError(t, err, apperr.ErrConflict)
	draft = input(updated)
	draft.SystemData.Attributes.Vigor = 6
	_, err = s.Update(ctx, c.ID, draft)
	wantError(t, err, apperr.ErrInvalid)
	read, err := s.Get(ctx, c.ID)
	must(t, err)
	if read.SystemData.Attributes.Vigor != 1 {
		t.Fatal("invalid update changed data")
	}
	draft = input(read)
	draft.SystemID = missingID
	_, err = s.Update(ctx, c.ID, draft)
	wantError(t, err, apperr.ErrSystemMismatch)
	other := characters.NewCharacter(dbscope.New(sc.DB, missingID))
	_, err = other.Get(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
	_, err = other.Update(ctx, c.ID, input(c))
	wantError(t, err, apperr.ErrNotFound)
	must(t, s.Delete(ctx, c.ID))
	_, err = s.Get(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
}

func TestSkills(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	s := characters.NewSkills(sc)
	skills, err := s.List(ctx, c.ID)
	must(t, err)
	if len(skills) == 0 {
		t.Fatal("empty skills")
	}
	options, err := characters.NewCharacter(sc).Options(ctx)
	must(t, err)
	update := domain.SkillUpdate{ID: skills[0].ID, AttributeID: options.Attributes[0].ID, OtherBonus: 7}
	saved, err := s.Update(ctx, c.ID, []domain.SkillUpdate{update})
	must(t, err)
	found := false
	for _, skill := range saved {
		if skill.ID == update.ID && skill.OtherBonus == 7 {
			found = true
		}
	}
	if !found {
		t.Fatal("skill bonus not persisted")
	}
	_, err = s.Update(ctx, c.ID, []domain.SkillUpdate{update, update})
	wantError(t, err, apperr.ErrInvalid)
	update.OtherBonus = 101
	_, err = s.Update(ctx, c.ID, []domain.SkillUpdate{update})
	wantError(t, err, apperr.ErrInvalid)
	_, err = characters.NewSkills(dbscope.New(sc.DB, missingID)).List(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
}

func TestServiceCancellationAndOwnership(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	foreign := dbscope.New(sc.DB, missingID)
	checks := []struct {
		name string
		run  func(context.Context, *dbscope.Scope) error
	}{
		{"characters", func(ctx context.Context, sc *dbscope.Scope) error {
			_, err := characters.NewCharacter(sc).Get(ctx, c.ID)
			return err
		}},
		{"skills", func(ctx context.Context, sc *dbscope.Scope) error {
			_, err := characters.NewSkills(sc).List(ctx, c.ID)
			return err
		}},
		{"inventory", func(ctx context.Context, sc *dbscope.Scope) error {
			_, err := characters.NewInventoryEntries(sc).List(ctx, c.ID)
			return err
		}},
		{"rituals", func(ctx context.Context, sc *dbscope.Scope) error {
			_, err := characters.NewRitualEntries(sc).List(ctx, c.ID)
			return err
		}},
		{"attacks", func(ctx context.Context, sc *dbscope.Scope) error {
			_, err := characters.NewAttackEntries(sc).List(ctx, c.ID)
			return err
		}},
	}
	for _, check := range checks {
		t.Run(check.name, func(t *testing.T) {
			wantError(t, check.run(ctx, foreign), apperr.ErrNotFound)
			canceled, cancel := context.WithCancel(ctx)
			cancel()
			wantError(t, check.run(canceled, sc), context.Canceled)
		})
	}
}

func TestHomebrewCatalogAndEntries(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	home := content.NewHomebrew(sc)
	catalog := content.NewCatalog(sc)
	weapon := domain.InventoryInput{Kind: "weapon", Name: "Regression weapon", Spaces: 1, DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}
	item, err := home.CreateInventory(ctx, weapon)
	must(t, err)
	weapon.Name = "Updated weapon"
	item, err = home.UpdateInventory(ctx, item.ID, weapon)
	must(t, err)
	items, err := catalog.Inventory(ctx, "Updated weapon", "weapon")
	must(t, err)
	if len(items) != 1 {
		t.Fatal("catalog did not find homebrew")
	}
	inventory := characters.NewInventoryEntries(sc)
	entry, err := inventory.Add(ctx, c.ID, item.ID, 2)
	must(t, err)
	entry, err = inventory.Update(ctx, c.ID, entry.ID, map[string]any{"quantity": 3})
	must(t, err)
	if entry.Quantity != 3 {
		t.Fatal("quantity not persisted")
	}
	_, err = inventory.Add(ctx, c.ID, item.ID, 0)
	wantError(t, err, apperr.ErrInvalid)
	_, err = inventory.Update(ctx, c.ID, entry.ID, nil)
	wantError(t, err, apperr.ErrInvalid)
	attackInput := domain.AttackInput{Name: "Regression attack", SkillName: "Luta", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}
	attack, err := home.CreateAttack(ctx, attackInput)
	must(t, err)
	attacks := characters.NewAttackEntries(sc)
	ae, err := attacks.Add(ctx, c.ID, attack.ID, nil)
	must(t, err)
	_, err = attacks.Update(ctx, c.ID, ae.ID, map[string]any{"notes": "Test note"})
	must(t, err)
	attackList, err := attacks.List(ctx, c.ID)
	must(t, err)
	if len(attackList) != 2 {
		t.Fatalf("expected two attacks, got %d", len(attackList))
	}
	linked := attackList[0]
	if linked.Entry.ID == ae.ID {
		linked = attackList[1]
	}
	if linked.SourceInventory == nil || linked.SourceInventory.EntryID != entry.ID {
		t.Fatal("attack not listed")
	}
	_, err = attacks.Update(ctx, c.ID, ae.ID, nil)
	wantError(t, err, apperr.ErrInvalid)
	tiers := map[string]domain.RitualTierInput{}
	for _, key := range []string{"normal", "discente", "verdadeiro"} {
		tiers[key] = domain.RitualTierInput{PECost: 1, Effect: "Test effect", Rolls: json.RawMessage("[]")}
	}
	ritualInput := domain.RitualInput{Name: "Regression ritual", Element: "blood", Circle: 1, Tiers: tiers}
	ritual, err := home.CreateRitual(ctx, ritualInput)
	must(t, err)
	rituals := characters.NewRitualEntries(sc)
	re, err := rituals.Add(ctx, c.ID, ritual.ID)
	must(t, err)
	_, err = rituals.Add(ctx, c.ID, ritual.ID)
	wantError(t, err, apperr.ErrAlreadyAdded)
	_, err = rituals.Update(ctx, c.ID, re.ID, map[string]any{"notes": "Ritual note"})
	must(t, err)
	ritualList, err := rituals.List(ctx, c.ID)
	must(t, err)
	if len(ritualList) != 1 {
		t.Fatal("ritual not listed")
	}
	_, err = rituals.Update(ctx, c.ID, re.ID, nil)
	wantError(t, err, apperr.ErrInvalid)
	_, err = catalog.Rituals(ctx, "Regression ritual", "blood")
	must(t, err)
	_, err = catalog.Attacks(ctx, "Regression attack", "")
	must(t, err)
	must(t, attacks.Delete(ctx, c.ID, ae.ID))
	must(t, rituals.Delete(ctx, c.ID, re.ID))
	must(t, inventory.Delete(ctx, c.ID, entry.ID, "detach"))
	must(t, home.DeleteAttack(ctx, attack.ID))
	must(t, home.DeleteRitual(ctx, ritual.ID))
	must(t, attacks.Delete(ctx, c.ID, linked.Entry.ID))
	must(t, home.DeleteAttack(ctx, linked.Definition.ID))
	must(t, home.DeleteInventory(ctx, item.ID))
}

func TestBestiary(t *testing.T) {
	sc, ctx := scope(t)
	s := bestiary.NewService(bestiary.NewRepository(sc.DB))
	_, err := s.Options(ctx)
	must(t, err)
	filter := bestiary.Filters{Page: 1, PageSize: 2, Sort: "name-asc"}
	page, err := s.List(ctx, filter)
	must(t, err)
	if len(page.Items) == 0 {
		t.Fatal("seed bestiary first")
	}
	detail, err := s.Get(ctx, page.Items[0].ID, filter)
	must(t, err)
	if detail.Creature.ID != page.Items[0].ID {
		t.Fatal("wrong detail")
	}
	_, err = s.Get(ctx, missingID, filter)
	wantError(t, err, apperr.ErrNotFound)
}

func TestEncyclopedia(t *testing.T) {
	sc, ctx := scope(t)
	s := encyclopedia.NewService(encyclopedia.NewRepository(sc))
	for _, category := range []string{"elements", "weapons", "rituals", "origins", "trails", "classes", "modifications", "powers", "equipment", "cursed-items", "rules"} {
		t.Run(category, func(t *testing.T) {
			in := encyclopedia.ListInput{Category: category, Limit: 1}
			page, err := s.List(ctx, in)
			must(t, err)
			if len(page.Items) > 0 {
				detail, err := s.Detail(ctx, category, page.Items[0].ID)
				must(t, err)
				if detail.ID != page.Items[0].ID {
					t.Fatal("wrong detail")
				}
			}
			if page.NextCursor != nil {
				in.Cursor = *page.NextCursor
				_, err = s.List(ctx, in)
				must(t, err)
				in.Query = "changed"
				_, err = s.List(ctx, in)
				wantError(t, err, apperr.ErrInvalid)
			}
		})
	}
	_, err := s.List(ctx, encyclopedia.ListInput{Category: "invalid"})
	wantError(t, err, apperr.ErrInvalid)
}

func TestLocalImportPreviewApplyAndRollback(t *testing.T) {
	sc, ctx := scope(t)
	s := localimport.NewImporter(sc)
	payload := json.RawMessage(`{"kind":"equipment","name":"Imported regression item","spaces":1}`)
	record := domain.ImportRecord{Kind: "inventory-definition", SourceID: "00000000-0000-4000-8000-000000000001", Payload: payload}
	req := domain.ImportRequest{Items: []domain.ImportRecord{record}}
	preview, err := s.Preview(ctx, req)
	must(t, err)
	if preview.Ready != 1 || preview.Applied {
		t.Fatal("invalid preview result")
	}
	var count int64
	must(t, sc.DB.Table("public.local_import_map").Where("owner_user_id=?", sc.UserID).Count(&count).Error)
	if count != 0 {
		t.Fatal("preview leaked writes")
	}
	result, err := s.Apply(ctx, req)
	must(t, err)
	if !result.Applied || result.Ready != 1 {
		t.Fatal("import not applied")
	}
	result, err = s.Apply(ctx, req)
	must(t, err)
	if result.AlreadyImported != 1 || result.Ready != 0 {
		t.Fatal("import not idempotent")
	}
	good := record
	good.SourceID = "00000000-0000-4000-8000-000000000002"
	bad := record
	bad.SourceID = "00000000-0000-4000-8000-000000000003"
	bad.Payload = json.RawMessage(`{"unknown":true}`)
	result, err = s.Apply(ctx, domain.ImportRequest{Items: []domain.ImportRecord{good, bad}})
	wantError(t, err, apperr.ErrInvalid)
	if len(result.Issues) != 1 {
		t.Fatal("missing import issue")
	}
	must(t, sc.DB.Table("public.local_import_map").Where("owner_user_id=?", sc.UserID).Count(&count).Error)
	if count != 1 {
		t.Fatal("failed batch leaked partial writes")
	}
}

func TestSupplements(t *testing.T) {
	sc, ctx := scope(t)
	s := supplements.NewService(sc.DB, sc.UserID)
	catalog, err := s.Catalog(ctx)
	must(t, err)
	if len(catalog) == 0 {
		t.Fatal("seed supplements first")
	}
	_, err = s.Issues(ctx, catalog[0].ID, "open")
	must(t, err)
	_, err = s.IssueSource(ctx, catalog[0].ID, missingID)
	wantError(t, err, apperr.ErrNotFound)
	err = s.Resolve(ctx, catalog[0].ID, missingID, supplements.Correction{TargetKind: "invalid", FieldName: "invalid"})
	wantError(t, err, apperr.ErrInvalid)
	c := newCharacter(t, sc, ctx)
	_, err = s.Reference(ctx, c.ID)
	must(t, err)
}

func TestObservability(t *testing.T) {
	sc, ctx := scope(t)
	s := observability.NewService(observability.NewGORMRepository(sc.DB))
	in := observability.OccurrenceInput{RequestID: "regression-test-request", UserID: sc.UserID, Method: "GET", Route: "/__service_test__", Status: 500, ErrorCode: "INTERNAL_ERROR", FailureKind: "test", ErrorMessage: "safe test message"}
	must(t, s.Record(ctx, in))
	must(t, s.Record(ctx, in))
	filter := observability.Filter{Route: in.Route}
	groups, err := s.Groups(ctx, filter)
	must(t, err)
	if len(groups.Items) != 1 || groups.Items[0].TotalOccurrences != 2 {
		t.Fatal("occurrences not grouped")
	}
	must(t, s.SetGroupState(ctx, groups.Items[0].ID, "resolved"))
	occurrences, err := s.Occurrences(ctx, filter)
	must(t, err)
	if len(occurrences.Items) != 2 {
		t.Fatal("missing occurrences")
	}
	occurrence, err := s.Occurrence(ctx, occurrences.Items[0].ID)
	must(t, err)
	if occurrence.RequestID != in.RequestID {
		t.Fatal("wrong occurrence")
	}
	rules, err := s.RetentionRules(ctx)
	must(t, err)
	must(t, s.UpdateRetentionRules(ctx, rules))
	must(t, s.UpdateOccurrences(ctx, observability.OccurrenceUpdate{IDs: []string{occurrence.ID}, Delete: true}))
	_, err = s.Occurrence(ctx, occurrence.ID)
	wantError(t, err, observability.ErrNotFound)
	if err = s.SetGroupState(ctx, groups.Items[0].ID, "invalid"); err == nil {
		t.Fatal("invalid group state accepted")
	}
	_, err = s.CleanupExpired(ctx, 0)
	if err == nil {
		t.Fatal("invalid cleanup batch accepted")
	}
}

func TestEncyclopediaElements(t *testing.T) {
	sc, ctx := scope(t)
	s := encyclopedia.NewService(encyclopedia.NewRepository(sc))
	page, err := s.List(ctx, encyclopedia.ListInput{Category: "elements"})
	must(t, err)
	expected := map[string]bool{"Sangue": false, "Morte": false, "Conhecimento": false, "Energia": false, "Medo": false}
	if len(page.Items) != len(expected) || !page.CategoryHasEntries || page.NextCursor != nil {
		t.Fatalf("unexpected elements page: %+v", page)
	}
	for _, item := range page.Items {
		if _, ok := expected[item.Name]; !ok {
			t.Fatalf("unexpected element: %s", item.Name)
		}
		expected[item.Name] = true
		detail, err := s.Detail(ctx, "elements", item.ID)
		must(t, err)
		if item.Summary == nil || *item.Summary == "" || detail.Description == nil || *detail.Description == "" || len(detail.References) == 0 || item.Provenance != "official" {
			t.Fatalf("incomplete element: %+v", detail)
		}
	}
	for name, found := range expected {
		if !found {
			t.Fatalf("missing element: %s", name)
		}
	}
	filtered, err := s.List(ctx, encyclopedia.ListInput{Category: "elements", Query: "Sangue"})
	must(t, err)
	if len(filtered.Items) != 1 || filtered.Items[0].Name != "Sangue" {
		t.Fatalf("unexpected search: %+v", filtered)
	}
	homebrew, err := s.List(ctx, encyclopedia.ListInput{Category: "elements", Provenance: "homebrew"})
	must(t, err)
	if len(homebrew.Items) != 0 {
		t.Fatal("official elements returned as homebrew")
	}
}
