package servicetests

import (
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/content"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
	"RPG-manager/backend/internal/systems"
	"encoding/json"
	"strings"
	"testing"
)

func TestSecretFilesCompositeRitualCatalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	for _, element := range []string{"blood", "knowledge"} {
		rows, err := catalog.Rituals(ctx, "Passagem de Conhecimento", element, []string{sourceID})
		must(t, err)
		if len(rows) != 2 {
			t.Fatalf("expected both composite rituals for %s, got %d", element, len(rows))
		}
	}
	rows, err := catalog.Rituals(ctx, "Passagem de Conhecimento", "energy", []string{sourceID})
	must(t, err)
	if len(rows) != 0 {
		t.Fatal("composite ritual matched unrelated element")
	}
	rows, err = catalog.Rituals(ctx, "Passagem de Conhecimento", "blood", []string{})
	must(t, err)
	if len(rows) != 0 {
		t.Fatal("ritual available without enabled source")
	}
}

func TestSecretFilesBestiary(t *testing.T) {
	sc, ctx := scope(t)
	var id string
	must(t, sc.DB.Raw("SELECT c.id FROM core.rpg_character c JOIN core.rpg_supplement s ON s.id=c.supplement_id WHERE s.slug='arquivos-secretos-01' AND c.name='Anulado'").Scan(&id).Error)
	if id == "" {
		t.Fatal("Anulado missing from AS01")
	}
	repo := bestiary.NewRepository(sc.DB)
	entry, _, err := repo.Get(ctx, id, bestiary.Filters{})
	must(t, err)
	if entry.MainStats.HitPoints == nil || *entry.MainStats.HitPoints != 190 || entry.Challenge == nil || *entry.Challenge != 100 || len(entry.Actions) != 2 || len(entry.Abilities) != 3 {
		t.Fatalf("incomplete Anulado statblock: %+v", entry)
	}
	var count int64
	must(t, sc.DB.Raw("SELECT count(*) FROM core.rpg_character c JOIN core.rpg_supplement s ON s.id=c.supplement_id WHERE s.slug='arquivos-secretos-01' AND c.character_type='THREAT'").Scan(&count).Error)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&sourceID).Error)
	page, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if page.Total != 9 || len(page.Items) != 9 {
		t.Fatalf("bad source filter: %+v", page)
	}
	for _, row := range page.Items {
		if row.SupplementID == nil || *row.SupplementID != sourceID {
			t.Fatal("wrong source")
		}
	}
	if count != 9 {
		t.Fatalf("expected nine AS01 threats, got %d", count)
	}
}

func TestSecretFilesMixedWeapons(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	weapons, err := catalog.Inventory(ctx, "Arpão do Pescador", "weapon", []string{sourceID})
	must(t, err)
	if len(weapons) != 1 || weapons[0].DamageExpression == nil || *weapons[0].DamageExpression != "1d8" {
		t.Fatal("missing selectable Arpão with physical damage")
	}
	attacks, err := catalog.Attacks(ctx, "Arpão do Pescador", "official", []string{sourceID})
	must(t, err)
	if len(attacks) != 1 || attacks[0].DamageExpression != "1d8" || len(attacks[0].AdditionalDamage) != 1 || attacks[0].AdditionalDamage[0].Expression != "1d12" || len(weapons[0].AdditionalDamage) != 1 {
		t.Fatal("missing linked attack")
	}
}

func TestSecretFiles04Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-04").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	rituals, err := catalog.Rituals(ctx, "Backup", "energy", []string{sourceID})
	must(t, err)
	if len(rituals) != 1 || len(rituals[0].Versions) != 3 {
		t.Fatal("Backup missing versions")
	}
	items, err := catalog.Inventory(ctx, "Granada", "", []string{sourceID})
	must(t, err)
	count := 0
	for _, item := range items {
		if item.SupplementID != nil && *item.SupplementID == sourceID {
			count++
		}
	}
	if count != 3 {
		t.Fatalf("expected three AS04 grenade entries, got %d", count)
	}
	var powers int64
	must(t, sc.DB.Table("core.ability_definition").Where("supplement_id=? AND ability_type IN ('CLASS_POWER','GENERAL_POWER','PARANORMAL_POWER')", sourceID).Count(&powers).Error)
	if powers != 15 {
		t.Fatalf("expected 15 powers, got %d", powers)
	}
}

func TestSecretFiles06Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-06").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	rituals, err := catalog.Rituals(ctx, "Hesitação Forçada", "knowledge", []string{sourceID})
	must(t, err)
	if len(rituals) != 1 || len(rituals[0].Elements) != 1 {
		t.Fatal("v1.1 ritual must be knowledge only")
	}
	items, err := catalog.Inventory(ctx, "Anel Invertido", "", []string{sourceID})
	must(t, err)
	if len(items) != 1 || items[0].ExactSpaces == nil || *items[0].ExactSpaces != 0.5 {
		t.Fatal("fractional item space missing")
	}
	var ref bool
	must(t, sc.DB.Table("ordem.supplement_rule").Select("reference_only").Where("supplement_id=? AND slug=?", sourceID, "as06-ref-evolucao-modular").Take(&ref).Error)
	if !ref {
		t.Fatal("modular evolution must remain reference-only")
	}
	var count int64
	must(t, sc.DB.Table("core.ability_definition").Where("supplement_id=? AND name='Dominador de Elemento'", sourceID).Count(&count).Error)
	if count != 0 {
		t.Fatal("removed noncanonical power imported")
	}
}

func TestSecretFiles07Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-07").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	rows, err := catalog.Rituals(ctx, "Vampirismo", "blood", []string{sourceID})
	must(t, err)
	if len(rows) != 1 || len(rows[0].Versions) != 3 {
		t.Fatal("Vampirismo versions missing")
	}
	var n int64
	must(t, sc.DB.Table("core.item_definition").Where("supplement_id=?", sourceID).Count(&n).Error)
	if n != 5 {
		t.Fatalf("expected five items, got %d", n)
	}
	must(t, sc.DB.Table("core.archetype_definition").Where("supplement_id=?", sourceID).Count(&n).Error)
	if n != 8 {
		t.Fatal("expected both Monstruoso tracks in four elemental variants")
	}
}

func TestSecretFiles02CatalogAndResolvedRitual(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-02").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	rows, err := catalog.Rituals(ctx, "Capturar Momento", "", []string{sourceID})
	must(t, err)
	if len(rows) != 1 || rows[0].Circle != 2 || rows[0].PECost == nil || *rows[0].PECost != 3 || rows[0].SourcePage == nil || *rows[0].SourcePage != 63 || rows[0].Element != "death" || len(rows[0].Versions) != 1 {
		t.Fatal("Capturar Momento must use only the approved Labirinto version")
	}
	var issue int64
	must(t, sc.DB.Table("ordem.supplement_review_issue").Where("supplement_id=? AND source_page=66 AND resolved=true", sourceID).Count(&issue).Error)
	if issue != 1 {
		t.Fatal("approved resolution missing")
	}
	rows, err = catalog.Rituals(ctx, "Rajada Caótica", "energy", []string{sourceID})
	must(t, err)
	if len(rows) != 1 || len(rows[0].Versions) != 3 {
		t.Fatal("Rajada Caótica incomplete")
	}
	items, err := catalog.Inventory(ctx, "Machado do Mutilador", "weapon", []string{sourceID})
	must(t, err)
	if len(items) != 1 || len(items[0].AdditionalDamage) != 1 {
		t.Fatal("mixed damage item missing")
	}
}

func TestSecretFiles03Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-03").Take(&sourceID).Error)
	catalog := content.NewCatalog(sc)
	items, err := catalog.Inventory(ctx, "Paçoca", "", []string{sourceID})
	must(t, err)
	if len(items) != 1 || items[0].ExactSpaces == nil || *items[0].ExactSpaces != 0.5 {
		t.Fatal("Paçoca exact spaces missing")
	}
	var trailCount int64
	must(t, sc.DB.Raw("SELECT count(*) FROM core.archetype_ability_unlock a JOIN core.archetype_definition t ON t.id=a.archetype_id WHERE t.supplement_id=? AND t.name='Combatente Performático'", sourceID).Scan(&trailCount).Error)
	if trailCount != 4 {
		t.Fatal("Performático progression missing")
	}
}

func TestSecretFiles05Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-05").Take(&sourceID).Error)
	var count int64
	must(t, sc.DB.WithContext(ctx).Table("core.ability_definition").Where("supplement_id=? AND ability_type IN ('CLASS_POWER','GENERAL_POWER','PARANORMAL_POWER')", sourceID).Count(&count).Error)
	if count != 15 {
		t.Fatalf("expected 15 class/general/paranormal powers, got %d", count)
	}
	must(t, sc.DB.WithContext(ctx).Table("ordem.element").Where("slug=?", "transmissao").Count(&count).Error)
	if count != 0 {
		t.Fatal("Transmissão must not become a sixth affinity")
	}
	must(t, sc.DB.WithContext(ctx).Table("ordem.supplement_rule").Where("supplement_id=? AND slug IN ? AND reference_only=true", sourceID, []string{"as05-ref-conexao-comunicativa", "as05-ref-sincronia-conectiva", "as05-ref-transmissao-de-pericia", "as05-ref-transmissao-de-poder", "as05-ref-transmissao-de-ritual"}).Count(&count).Error)
	if count != 5 {
		t.Fatalf("expected five reference-only transmission powers got %d", count)
	}
}

func TestSecretFiles09Catalog(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-09").Take(&sourceID).Error)
	var n int64
	must(t, sc.DB.WithContext(ctx).Table("core.archetype_definition").Where("supplement_id=?", sourceID).Count(&n).Error)
	if n != 2 {
		t.Fatal("missing AS09 trails")
	}
	catalog := content.NewCatalog(sc)
	items, err := catalog.Inventory(ctx, "Drone de Combate Tático", "", []string{sourceID})
	must(t, err)
	if len(items) != 1 || items[0].Kind != "equipment" || items[0].Category == nil || *items[0].Category != 3 {
		t.Fatal("missing RPG drone item")
	}
}

func TestSecretFilesAllSources(t *testing.T) {
	sc, ctx := scope(t)
	var n int64
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Where("slug LIKE 'arquivos-secretos-%'").Count(&n).Error)
	if n != 9 {
		t.Fatalf("expected nine editions, got %d", n)
	}
	for _, edition := range []string{"01", "02", "03", "04", "05", "06", "07", "09", "11"} {
		var count int64
		must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Where("slug=?", "arquivos-secretos-"+edition).Count(&count).Error)
		if count != 1 {
			t.Fatalf("missing edition %s", edition)
		}
	}
	must(t, sc.DB.WithContext(ctx).Raw("SELECT count(*) FROM core.origin_definition o JOIN core.rpg_supplement s ON s.id=o.supplement_id WHERE s.slug='arquivos-secretos-11' AND o.slug='as11-gauderio-abutre'").Scan(&n).Error)
	if n != 1 {
		t.Fatal("Gaudério Abutre missing")
	}
}

func TestSecretFiles04ThreatStages(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-04").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if rows.Total != 7 {
		t.Fatalf("expected seven threats/stages: %d", rows.Total)
	}
	for _, item := range rows.Items {
		if item.Name == "Simulacro Botnetz" {
			d, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if d.MainStats.HitPoints == nil || *d.MainStats.HitPoints != 500 || len(d.Elements) != 2 || d.MainStats.Strength != nil {
				t.Fatalf("wrong variant: %+v", d)
			}
			return
		}
	}
	t.Fatal("Botnetz missing")
}

func TestSecretFilesMasterLibraryIsolation(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&sourceID).Error)
	repo := campaigns.NewRepository(sc.DB, sc.UserID)
	service := campaigns.NewService(repo, sys)
	c, err := service.Create(ctx, domain.CampaignInput{SystemID: systemID, Name: "Private library regression"})
	must(t, err)
	list, err := repo.MasterLibrary(ctx, c.ID)
	must(t, err)
	if len(list) != 0 {
		t.Fatal("source disabled but GM documents visible")
	}
	settings := c.Settings
	settings.Supplements = []domain.SupplementSettings{{ID: sourceID, Categories: []string{"powers"}, RuleIDs: []string{}}}
	_, err = service.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	list, err = repo.MasterLibrary(ctx, c.ID)
	must(t, err)
	if len(list) == 0 {
		t.Fatal("source enabled but GM documents unavailable")
	}
	for _, r := range list {
		if r.SupplementID != sourceID {
			t.Fatal("cross-source library exposure")
		}
	}
	_, err = campaigns.NewRepository(sc.DB, missingID).MasterLibrary(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
}

func TestSecretFiles06Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-06").Take(&sourceID).Error)
	rows, err := bestiary.NewRepository(sc.DB).List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if rows.Total != 7 {
		t.Fatalf("AS06 threats: %d", rows.Total)
	}
	var n int64
	must(t, sc.DB.WithContext(ctx).Table("ordem.threat").Where("slug=? AND presence_dt IS NULL AND disturbing_presence LIKE ?", "as06-estimulo", "%8d10%").Count(&n).Error)
	if n != 1 {
		t.Fatal("variable presence difficulty lost")
	}
}

func TestSecretFiles07Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-07").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if rows.Total != 12 {
		t.Fatalf("AS07 threats: %d", rows.Total)
	}
	for _, item := range rows.Items {
		if item.Name == "O Verdadeiro Raziel" {
			d, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if d.MainStats.HitPoints == nil || *d.MainStats.HitPoints != 400 || len(d.Actions) < 5 {
				t.Fatal("Raziel form incomplete")
			}
			return
		}
	}
	t.Fatal("Raziel form absent")
}

func TestSecretFiles09Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-09").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if rows.Total != 8 {
		t.Fatalf("AS09 threats: %d", rows.Total)
	}
	for _, item := range rows.Items {
		if item.Name == "Ryder Staten" {
			detail, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if len(detail.Actions) != 8 || detail.MainStats.HitPoints == nil || *detail.MainStats.HitPoints != 320 {
				t.Fatal("Ryder incomplete")
			}
			return
		}
	}
	t.Fatal("Ryder missing")
}

func TestSecretFiles05Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-05").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 24})
	must(t, err)
	if rows.Total != 13 {
		t.Fatalf("AS05 threats: %d", rows.Total)
	}
	for _, item := range rows.Items {
		if item.Name == "Doppelganger Cultista" {
			detail, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if len(detail.Elements) != 2 || detail.Group == nil || *detail.Group != "Transmissão" || len(detail.Actions) != 7 {
				t.Fatal("composite source or second page lost")
			}
			return
		}
	}
	t.Fatal("Doppelganger missing")
}

func TestSecretFiles03Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-03").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 30})
	must(t, err)
	if rows.Total != 18 {
		t.Fatalf("AS03 threats: %d", rows.Total)
	}
	found := false
	for _, item := range rows.Items {
		if item.Name == "Miasma" {
			found = true
		}
		if item.Name == "Alê" {
			d, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if len(d.Actions) != 6 {
				t.Fatal("Alê action missing")
			}
		}
	}
	if !found {
		t.Fatal("Miasma missing")
	}
}

func TestSecretFiles02Threats(t *testing.T) {
	sc, ctx := scope(t)
	var sourceID string
	must(t, sc.DB.WithContext(ctx).Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-02").Take(&sourceID).Error)
	repo := bestiary.NewRepository(sc.DB)
	rows, err := repo.List(ctx, bestiary.Filters{SourceID: sourceID, Page: 1, PageSize: 30})
	must(t, err)
	if rows.Total != 23 {
		t.Fatalf("AS02 threats: %d", rows.Total)
	}
	for _, item := range rows.Items {
		if item.Name == "Mutilador Noturno" {
			d, _, err := repo.Get(ctx, item.ID, bestiary.Filters{})
			must(t, err)
			if d.MainStats.Strength == nil || *d.MainStats.Strength != 3 || len(d.Actions) != 7 {
				t.Fatal("Mutilador attribute or action missing")
			}
			return
		}
	}
	t.Fatal("Mutilador missing")
}

func TestSecretFilesOperationsIsolation(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := campaigns.NewRepository(sc.DB, sc.UserID)
	svc := campaigns.NewService(repo, sys)
	c, err := svc.Create(ctx, domain.CampaignInput{SystemID: systemID, Name: "Operation regression"})
	must(t, err)
	out, err := repo.Operations(ctx, c.ID)
	must(t, err)
	if len(out.Templates) != 0 {
		t.Fatal("disabled supplements exposed")
	}
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-05").Take(&sourceID).Error)
	settings := c.Settings
	settings.Supplements = []domain.SupplementSettings{{ID: sourceID, Categories: []string{"powers"}, RuleIDs: []string{}}}
	_, err = svc.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	out, err = repo.Operations(ctx, c.ID)
	must(t, err)
	var templateID string
	for _, t := range out.Templates {
		if t.Kind == "vehicle" {
			panic("dependency missing but vehicle exposed")
		}
		if t.Kind == "danger" {
			templateID = t.ID
		}
	}
	if templateID == "" {
		t.Fatal("danger template missing")
	}
	in := campaigns.OperationInput{TemplateID: templateID, Title: "Cena de teste", Progress: 0, Goal: 3, Status: "active"}
	rec, err := repo.SaveOperation(ctx, c.ID, "", in)
	must(t, err)
	if rec.ID == "" || rec.Revision != 1 {
		t.Fatal("record not persisted")
	}
	in.Revision = rec.Revision
	in.Progress = 2
	updated, err := repo.SaveOperation(ctx, c.ID, rec.ID, in)
	must(t, err)
	if updated.Progress != 2 || updated.Revision != 2 {
		t.Fatal("progress not saved")
	}
	_, err = repo.SaveOperation(ctx, c.ID, rec.ID, in)
	wantError(t, err, apperr.ErrConflict)
	_, err = campaigns.NewRepository(sc.DB, missingID).Operations(ctx, c.ID)
	wantError(t, err, apperr.ErrNotFound)
	_, err = campaigns.NewRepository(sc.DB, missingID).SaveOperation(ctx, c.ID, rec.ID, in)
	wantError(t, err, apperr.ErrNotFound)
	in.Progress = 4
	_, err = repo.SaveOperation(ctx, c.ID, rec.ID, in)
	wantError(t, err, apperr.ErrInvalid)
	settings.Supplements = []domain.SupplementSettings{}
	settings.Supplement = nil
	_, err = svc.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	out, err = repo.Operations(ctx, c.ID)
	must(t, err)
	if len(out.Records) != 0 {
		t.Fatal("record visible with disabled source")
	}
	in.Progress = 2
	in.Revision = 2
	_, err = repo.SaveOperation(ctx, c.ID, rec.ID, in)
	wantError(t, err, apperr.ErrInvalid)
}

func TestSecretFilesHellHuntersOriginPair(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	service := characters.NewCharacter(sc)
	option, err := characters.NewRepository(sc.DB, sc.UserID).CharacterOptions(ctx, systemID)
	must(t, err)
	var sourceID, originID, trainingID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-09").Take(&sourceID).Error)
	for _, o := range option.Origins {
		if o.Slug == "as09-treinado-pela-hell-hunters" {
			originID = o.ID
		}
	}
	for _, l := range option.TrainingLevels {
		if l.Bonus == 5 {
			trainingID = l.ID
		}
	}
	if originID == "" || trainingID == "" {
		t.Fatal("origin or training missing")
	}
	input := domain.CharacterInput{Name: "AS09 paired origin", SystemID: systemID, SupplementID: &sourceID, SupplementIDs: []string{sourceID}, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 5, ClassID: option.Classes[0].ID, OriginID: &originID, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 1, Presence: 1, Vigor: 1}}}
	create := characters.CreationInput{Input: input, CreationID: "4c2af82b-746a-4dc1-8c09-94a70f8c7480"}
	makeSkill := func(slug string) domain.SkillUpdate {
		for _, s := range option.Skills {
			if s.Slug == slug && s.BaseAttributeID != nil {
				return domain.SkillUpdate{ID: s.ID, AttributeID: *s.BaseAttributeID, TrainingLevelID: &trainingID}
			}
		}
		t.Fatalf("skill %s missing", slug)
		return domain.SkillUpdate{}
	}
	create.Skills = []domain.SkillUpdate{makeSkill("luta"), makeSkill("reflexos")}
	_, err = service.CreateComplete(ctx, create)
	wantError(t, err, apperr.ErrInvalid)
	create.Skills = []domain.SkillUpdate{makeSkill("luta"), makeSkill("fortitude")}
	result, err := service.CreateComplete(ctx, create)
	must(t, err)
	if result.ID == "" {
		t.Fatal("valid paired creation not persisted")
	}
}

func TestSecretFilesAssignedCompanionProjection(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := campaigns.NewRepository(sc.DB, sc.UserID)
	svc := campaigns.NewService(repo, sys)
	c, err := svc.Create(ctx, domain.CampaignInput{SystemID: systemID, Name: "Companion projection"})
	must(t, err)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-09").Take(&sourceID).Error)
	settings := c.Settings
	settings.Supplements = []domain.SupplementSettings{{ID: sourceID, Categories: []string{"powers"}, RuleIDs: []string{}}}
	_, err = svc.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	chRepo := characters.NewRepository(sc.DB, sc.UserID)
	opts, err := chRepo.CharacterOptions(ctx, systemID)
	must(t, err)
	origin := opts.Origins[0].ID
	for _, o := range opts.Origins {
		if o.SupplementID == nil {
			origin = o.ID
			break
		}
	}
	input := domain.CharacterInput{Name: "Test associated companion", SystemID: systemID, CampaignID: &c.ID, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 5, ClassID: opts.Classes[0].ID, OriginID: &origin, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 1, Presence: 1, Vigor: 1}}}
	sheet, err := characters.NewCharacter(sc).Create(ctx, input)
	must(t, err)
	input.Name = "Other character"
	other, err := characters.NewCharacter(sc).Create(ctx, input)
	must(t, err)
	ops, err := repo.Operations(ctx, c.ID)
	must(t, err)
	var templateID string
	for _, tmpl := range ops.Templates {
		if tmpl.Title == "Jason Bloom" {
			templateID = tmpl.ID
		}
	}
	if templateID == "" {
		t.Fatal("Jason template missing")
	}
	_, err = repo.SaveOperation(ctx, c.ID, "", campaigns.OperationInput{TemplateID: templateID, CharacterID: &sheet.ID, Title: "SECRET_TITLE", Notes: "SECRET_NOTES", Goal: 3, Progress: 1, Status: "active"})
	must(t, err)
	ref, err := supplements.NewService(sc.DB, sc.UserID).Reference(ctx, sheet.ID)
	must(t, err)
	if len(ref.Companions) != 1 || ref.Companions[0].Name != "Jason Bloom" || ref.Companions[0].Progress != 1 {
		t.Fatal("assigned companion not projected")
	}
	b, err := json.Marshal(ref)
	must(t, err)
	if strings.Contains(string(b), "SECRET_NOTES") || strings.Contains(string(b), "SECRET_TITLE") {
		t.Fatal("master-only information exposed")
	}
	ref, err = supplements.NewService(sc.DB, sc.UserID).Reference(ctx, other.ID)
	must(t, err)
	if len(ref.Companions) != 0 {
		t.Fatal("other character assignment exposed")
	}
	var source5 string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-05").Take(&source5).Error)
	settings.Supplements = append(settings.Supplements, domain.SupplementSettings{ID: source5, Categories: []string{"powers"}, RuleIDs: []string{}})
	_, err = svc.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	ops, err = repo.Operations(ctx, c.ID)
	must(t, err)
	var transmission string
	for _, tmpl := range ops.Templates {
		if tmpl.Title == "Sincronia Conectiva" {
			transmission = tmpl.ID
		}
	}
	if transmission == "" {
		t.Fatal("transmission template not available")
	}
	command := campaigns.OperationInput{TemplateID: transmission, Title: "Test connection", CharacterID: &sheet.ID, ParticipantIDs: []string{sheet.ID}, Goal: 1, Status: "active"}
	_, err = repo.SaveOperation(ctx, c.ID, "", command)
	wantError(t, err, apperr.ErrInvalid)
	command.ParticipantIDs = []string{sheet.ID, other.ID}
	shared, err := repo.SaveOperation(ctx, c.ID, "", command)
	must(t, err)
	if len(shared.ParticipantIDs) != 2 {
		t.Fatal("linked participants not saved")
	}
	for _, id := range []string{sheet.ID, other.ID} {
		linked, err := supplements.NewService(sc.DB, sc.UserID).Reference(ctx, id)
		must(t, err)
		if len(linked.Links) != 1 || linked.Links[0].Name != "Sincronia Conectiva" {
			t.Fatal("participant link not projected")
		}
	}

	ops, err = repo.Operations(ctx, c.ID)
	must(t, err)
	for _, record := range ops.Records {
		if record.ID == shared.ID && len(record.ParticipantIDs) == 2 {
			return
		}
	}
	t.Fatal("participants not restored")

}

func TestSecretFilesVehicleCounters(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := campaigns.NewRepository(sc.DB, sc.UserID)
	svc := campaigns.NewService(repo, sys)
	c, err := svc.Create(ctx, domain.CampaignInput{SystemID: systemID, Name: "Vehicle counter regression"})
	must(t, err)
	var sourceID string
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-03").Take(&sourceID).Error)
	settings := c.Settings
	settings.Supplements = []domain.SupplementSettings{{ID: sourceID, Categories: []string{"powers"}, RuleIDs: []string{}}}
	_, err = svc.UpdateSettings(ctx, c.ID, settings)
	must(t, err)
	list, err := repo.Operations(ctx, c.ID)
	must(t, err)
	var tmpl campaigns.OperationTemplate
	for _, t := range list.Templates {
		if t.Title == "Veículo operacional — categoria III" {
			tmpl = t
		}
	}
	if tmpl.InitialGoal != 150 || tmpl.InitialProgress != 150 || len(tmpl.InitialCounters) != 3 || tmpl.InitialCounters[0].Value != 5 {
		t.Fatal("vehicle default counters lost")
	}
	in := campaigns.OperationInput{TemplateID: tmpl.ID, Title: "Van de teste", Goal: 150, Progress: 150, Status: "active", Counters: tmpl.InitialCounters}
	rec, err := repo.SaveOperation(ctx, c.ID, "", in)
	must(t, err)
	if len(rec.Counters) != 3 || rec.Counters[0].Value != 5 {
		t.Fatal("counter persistence")
	}
	in.Counters[0].Value = 3
	in.Revision = rec.Revision
	rec, err = repo.SaveOperation(ctx, c.ID, rec.ID, in)
	must(t, err)
	if rec.Counters[0].Value != 3 {
		t.Fatal("updated fuel not persisted")
	}
	in.Counters[0].Value = 6
	in.Revision = rec.Revision
	_, err = repo.SaveOperation(ctx, c.ID, rec.ID, in)
	wantError(t, err, apperr.ErrInvalid)
}

func TestSecretFilesRepeatablePowerChoices(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := characters.NewRepository(sc.DB, sc.UserID)
	opts, err := repo.CharacterOptions(ctx, systemID)
	must(t, err)
	var classID, originID, trainingID, source1, source2, ritualID string
	for _, o := range opts.Classes {
		if o.Slug == "ocultista" {
			classID = o.ID
		}
	}
	for _, o := range opts.Origins {
		if o.SupplementID == nil {
			originID = o.ID
			break
		}
	}
	for _, o := range opts.TrainingLevels {
		if o.Bonus == 5 {
			trainingID = o.ID
		}
	}
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&source1).Error)
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-02").Take(&source2).Error)
	must(t, sc.DB.Raw(`SELECT a.id FROM core.ability_definition a JOIN ordem.ritual r ON r.ability_id=a.id WHERE a.rpg_system_id=? AND a.supplement_id IS NULL AND r.circle=1 AND COALESCE(lower(r.resistance_text),'') NOT IN ('','nenhuma','nenhum','-','—') LIMIT 1`, systemID).Scan(&ritualID).Error)
	if ritualID == "" {
		t.Fatal("fixture ritual missing")
	}
	input := domain.CharacterInput{Name: "Repeatable powers", SystemID: systemID, SupplementID: &source1, SupplementIDs: []string{source1, source2}, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 65, ClassID: classID, OriginID: &originID, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 3, Presence: 2, Vigor: 1}}}
	ch, err := characters.NewCharacter(sc).Create(ctx, input)
	must(t, err)
	_, err = repo.AddRitual(ctx, ch.ID, ritualID)
	must(t, err)
	for _, skill := range opts.Skills {
		if skill.Slug == "ocultismo" && skill.BaseAttributeID != nil {
			_, err = characters.NewSkills(sc).Update(ctx, ch.ID, []domain.SkillUpdate{{ID: skill.ID, AttributeID: *skill.BaseAttributeID, TrainingLevelID: &trainingID}})
			must(t, err)
		}
	}
	svc := supplements.NewService(sc.DB, sc.UserID)
	sources := []supplements.PowerSource{{ID: source1, Powers: true}, {ID: source2, Powers: true}}
	list, err := svc.PowersForSources(ctx, sources, ch.ID, ch.SystemData)
	must(t, err)
	var improve, master supplements.Power
	for _, p := range list {
		if p.ChoiceKind == "improve-dt" {
			improve = p
		}
		if p.ChoiceKind == "ritual-mastery" {
			master = p
		}
	}
	if improve.ID == "" || master.ID == "" {
		t.Fatal("repeatable choices missing")
	}
	must(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, improve.ID, ritualID, 1, false))
	must(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, improve.ID, ritualID, 2, false))
	wantError(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, improve.ID, ritualID, 3, false), apperr.ErrInvalid)
	wantError(t, svc.SetPowerChoiceForSources(ctx, []supplements.PowerSource{{ID: source2, Powers: true}}, ch.ID, ch.SystemData, improve.ID, ritualID, 1, false), apperr.ErrCampaignRestriction)
	if len(master.ChoiceTargets) < 4 {
		t.Fatal("insufficient eligible trail fixtures")
	}
	wantError(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, master.ID, master.ChoiceTargets[0].ID, 1, false), apperr.ErrInvalid)
	for _, target := range master.ChoiceTargets[:3] {
		must(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, master.ID, target.ID, 1, true))
	}
	wantError(t, svc.SetPowerChoiceForSources(ctx, sources, ch.ID, ch.SystemData, master.ID, master.ChoiceTargets[3].ID, 1, true), apperr.ErrInvalid)
	list, err = svc.PowersForSources(ctx, sources, ch.ID, ch.SystemData)
	must(t, err)
	for _, p := range list {
		if p.ID == improve.ID {
			for _, target := range p.ChoiceTargets {
				if target.ID == ritualID && target.Rank == 2 {
					return
				}
			}
		}
	}
	t.Fatal("repeated DT choice not persisted")
}

func TestSecretFilesMonstruosoUsesExposure(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := characters.NewRepository(sc.DB, sc.UserID)
	opts, err := repo.CharacterOptions(ctx, systemID)
	must(t, err)
	var classID, originID, trailID, sourceID string
	for _, o := range opts.Classes {
		if o.Slug == "especialista" {
			classID = o.ID
		}
	}
	for _, o := range opts.Origins {
		if o.SupplementID == nil {
			originID = o.ID
			break
		}
	}
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-07").Take(&sourceID).Error)
	must(t, sc.DB.Table("core.archetype_definition").Select("id").Where("slug=?", "as07-monstruoso-especialista-sangue").Take(&trailID).Error)
	ch, err := characters.NewCharacter(sc).Create(ctx, domain.CharacterInput{Name: "Monstruoso test", SystemID: systemID, SupplementID: &sourceID, SupplementIDs: []string{sourceID}, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 20, ClassID: classID, OriginID: &originID, TrailID: &trailID, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 1, Presence: 1, Vigor: 1}}})
	must(t, err)
	d := ch.SystemData
	level := 20
	d.Level = &level
	d.ProgressionMode = "level-nex"
	d.NEX = 20
	svc := supplements.NewService(sc.DB, sc.UserID)
	sources := []supplements.PowerSource{{ID: sourceID, Trails: true}}
	powers, err := svc.PowersForSources(ctx, sources, ch.ID, d)
	must(t, err)
	var first, second string
	for _, p := range powers {
		if p.NEXBased && p.RequiredProgression != nil {
			switch *p.RequiredProgression {
			case 10:
				first = p.ID
			case 40:
				second = p.ID
			}
		}
	}
	if first == "" || second == "" {
		t.Fatal("milestones missing")
	}
	must(t, svc.SetPowerForSources(ctx, sources, ch.ID, d, first, true))
	wantError(t, svc.SetPowerForSources(ctx, sources, ch.ID, d, second, true), apperr.ErrCampaignRestriction)
}

func TestSecretFilesRetainedRitualResources(t *testing.T) {
	sc, ctx := scope(t)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	repo := characters.NewRepository(sc.DB, sc.UserID)
	svc := characters.NewCharacter(sc)
	opts, err := repo.CharacterOptions(ctx, systemID)
	must(t, err)
	var classID, originID, sourceID, ruleID, ritualID string
	for _, o := range opts.Classes {
		if o.Slug == "ocultista" {
			classID = o.ID
		}
	}
	for _, o := range opts.Origins {
		if o.SupplementID == nil {
			originID = o.ID
			break
		}
	}
	must(t, sc.DB.Table("core.rpg_supplement").Select("id").Where("slug=?", "arquivos-secretos-01").Take(&sourceID).Error)
	must(t, sc.DB.Table("ordem.supplement_rule").Select("id").Where("slug=?", "as01-ref-reter-ritual").Take(&ruleID).Error)
	must(t, sc.DB.Raw(`SELECT a.id FROM core.ability_definition a JOIN ordem.ritual r ON r.ability_id=a.id WHERE a.rpg_system_id=? AND a.supplement_id IS NULL AND r.circle=1 AND lower(r.duration_text) LIKE '%cena%' LIMIT 1`, systemID).Scan(&ritualID).Error)
	if ritualID == "" {
		t.Fatal("fixture scene ritual missing")
	}
	ch, err := svc.Create(ctx, domain.CharacterInput{Name: "Retained ritual", SystemID: systemID, SupplementID: &sourceID, SupplementIDs: []string{sourceID}, SupplementRuleIDs: []string{ruleID}, SystemData: domain.OrdemData{Kind: "ordem-paranormal", ProgressionMode: "nex", NEX: 15, ClassID: classID, OriginID: &originID, Attributes: domain.Attributes{Agility: 1, Strength: 1, Intellect: 2, Presence: 2, Vigor: 1}}})
	must(t, err)
	entry, err := repo.AddRitual(ctx, ch.ID, ritualID)
	must(t, err)
	basePE := ch.SystemData.Resources.Effort
	baseSAN := ch.SystemData.Resources.Sanity
	after, err := svc.ChangeRetention(ctx, ch.ID, ch.Revision, characters.RetentionInput{Action: "retain", RitualEntryID: entry.ID, Cost: 1})
	must(t, err)
	if after.SystemData.Resources.Effort.Maximum != basePE.Maximum-1 || after.SystemData.Resources.Effort.Current != basePE.Current-1 || after.SystemData.Resources.Sanity.Current != baseSAN.Current-1 {
		t.Fatal("retention resource decrement")
	}
	_, err = svc.ChangeRetention(ctx, ch.ID, ch.Revision, characters.RetentionInput{Action: "retain", RitualEntryID: entry.ID, Cost: 1})
	wantError(t, err, apperr.ErrConflict)
	ref, err := supplements.NewService(sc.DB, sc.UserID).Reference(ctx, ch.ID)
	must(t, err)
	if len(ref.RetainedRituals) != 1 {
		t.Fatal("retained ritual missing")
	}
	wantError(t, repo.DeleteRitualEntry(ctx, ch.ID, entry.ID), apperr.ErrInUse)
	release, err := svc.ChangeRetention(ctx, ch.ID, after.Revision, characters.RetentionInput{Action: "release", RetentionID: ref.RetainedRituals[0].ID})
	must(t, err)
	if release.SystemData.Resources.Effort.Maximum != basePE.Maximum || release.SystemData.Resources.Effort.Current != basePE.Current-1 {
		t.Fatal("free release incorrectly restored current PE")
	}
	after, err = svc.ChangeRetention(ctx, ch.ID, release.Revision, characters.RetentionInput{Action: "retain", RitualEntryID: entry.ID, Cost: 1})
	must(t, err)
	ref, err = supplements.NewService(sc.DB, sc.UserID).Reference(ctx, ch.ID)
	must(t, err)
	release, err = svc.ChangeRetention(ctx, ch.ID, after.Revision, characters.RetentionInput{Action: "release-success", RetentionID: ref.RetainedRituals[0].ID})
	must(t, err)
	if release.SystemData.Resources.Effort.Maximum != basePE.Maximum || release.SystemData.Resources.Effort.Current != basePE.Current-1 {
		t.Fatal("successful test did not restore current PE")
	}
	powers, err := supplements.NewService(sc.DB, sc.UserID).PowersForSources(ctx, []supplements.PowerSource{{ID: sourceID, Powers: true}}, ch.ID, ch.SystemData)
	must(t, err)
	var combatPower string
	for _, p := range powers {
		if p.Name == "Reter Ritual de Combate" {
			combatPower = p.ID
		}
	}
	if combatPower == "" {
		t.Fatal("combat retention power missing")
	}
	must(t, supplements.NewService(sc.DB, sc.UserID).SetPowerForSources(ctx, []supplements.PowerSource{{ID: sourceID, Powers: true}}, ch.ID, ch.SystemData, combatPower, true))
	after, err = svc.ChangeRetention(ctx, ch.ID, release.Revision, characters.RetentionInput{Action: "retain", RitualEntryID: entry.ID, Cost: 1})
	must(t, err)
	ref, err = supplements.NewService(sc.DB, sc.UserID).Reference(ctx, ch.ID)
	must(t, err)
	release, err = svc.ChangeRetention(ctx, ch.ID, after.Revision, characters.RetentionInput{Action: "convert-scene-focus", RetentionID: ref.RetainedRituals[0].ID})
	must(t, err)
	if release.SystemData.Resources.Effort.Maximum != basePE.Maximum || release.SystemData.Resources.Effort.Current != basePE.Current-3 {
		t.Fatal("focus conversion resource cost")
	}
	must(t, repo.DeleteRitualEntry(ctx, ch.ID, entry.ID))
}
