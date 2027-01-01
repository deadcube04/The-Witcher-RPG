package characters

import (
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
	"encoding/json"
	"fmt"
	"testing"
)

func strPtr(s string) *string { return &s }
func testCreationOptions() domain.CharacterOptions {
	o := domain.CharacterOptions{TrainingLevels: []domain.TrainingOption{{ID: "trained", Bonus: 5}, {ID: "expert", Bonus: 15}}}
	for _, id := range []string{"luta", "pontaria", "fortitude", "reflexos", "ocultismo", "vontade", "ciencias", "investigacao", "medicina", "artes", "crime", "diplomacia", "atletismo", "acrobacia"} {
		o.Skills = append(o.Skills, domain.SkillOption{Option: domain.Option{ID: id, Slug: id}, BaseAttributeID: strPtr("attr")})
	}
	return o
}
func TestAssistedCreationSkillRules(t *testing.T) {
	o := testCreationOptions()
	for _, tc := range []struct {
		class                string
		total, fixed, groups int
	}{
		{"combatente", 7, 2, 2}, {"especialista", 11, 2, 0}, {"ocultista", 9, 3, 0},
	} {
		plan, err := planAssistedSkills(tc.class, 2, "normal", []originSkillGrant{{SkillID: strPtr("ocultismo")}, {SkillID: strPtr("ciencias")}}, o)
		if err != nil || plan.Total != tc.total || len(plan.FixedIDs) != tc.fixed || len(plan.Groups) != tc.groups {
			t.Fatalf("%s: %+v %v", tc.class, plan, err)
		}
	}
	plan, err := planAssistedSkills("combatente", 1, "as09-treinado-pela-hell-hunters", []originSkillGrant{
		{SkillID: strPtr("luta"), GrantGroup: 1, ChoiceCount: 2}, {SkillID: strPtr("fortitude"), GrantGroup: 1, ChoiceCount: 2},
		{SkillID: strPtr("pontaria"), GrantGroup: 2, ChoiceCount: 2}, {SkillID: strPtr("reflexos"), GrantGroup: 2, ChoiceCount: 2},
	}, o)
	if err != nil || plan.Total != 6 || len(plan.Groups) != 3 {
		t.Fatalf("pair: %+v %v", plan, err)
	}
	update := func(ids ...string) []domain.SkillUpdate {
		var out []domain.SkillUpdate
		for _, id := range ids {
			out = append(out, domain.SkillUpdate{ID: id, AttributeID: "attr", TrainingLevelID: strPtr("trained")})
		}
		return out
	}
	if _, err := validateAssistedCreationSkills(plan, o, update("luta", "fortitude", "medicina", "artes", "crime", "diplomacia")); err != nil {
		t.Fatalf("shared pair legal: %v", err)
	}
	if _, err := validateAssistedCreationSkills(plan, o, update("luta", "reflexos", "medicina", "artes", "crime", "diplomacia")); err == nil {
		t.Fatal("split pair accepted")
	}
	plan, err = planAssistedSkills("ocultista", 0, "amnesico", []originSkillGrant{{MasterChoice: true, ChoiceCount: 2}}, o)
	if err != nil || plan.Total != 7 || plan.MasterChoices != 2 {
		t.Fatalf("master: %+v %v", plan, err)
	}
	out, err := validateAssistedCreationSkills(plan, o, update("ciencias", "investigacao", "medicina", "artes", "crime"))
	if err != nil || len(out) != 7 {
		t.Fatalf("fixed autofill: %+v %v", out, err)
	}
	bad := update("ciencias", "investigacao", "medicina", "artes", "crime")
	bad[0].TrainingLevelID = strPtr("expert")
	if _, err := validateAssistedCreationSkills(plan, o, bad); err == nil {
		t.Fatal("expert accepted")
	}
	if _, err := validateAssistedCreationSkills(plan, o, update("ciencias", "investigacao")); err == nil {
		t.Fatal("underallocation accepted")
	}
	if _, err := validateAssistedCreationSkills(plan, o, update("ciencias", "ciencias")); err == nil {
		t.Fatal("duplicates accepted")
	}
}
func TestAssistedCreationTrailThreshold(t *testing.T) {
	d := domain.OrdemData{NEX: 5, ProgressionMode: "nex"}
	if assistedCreationTrailAvailable(d) {
		t.Fatal("5% trail")
	}
	d.NEX = 10
	if !assistedCreationTrailAvailable(d) {
		t.Fatal("10% missing")
	}
	level := 1
	d.ProgressionMode = "level-nex"
	d.Level = &level
	d.NEX = 99
	if assistedCreationTrailAvailable(d) {
		t.Fatal("actual NEX improperly unlocks split trail")
	}
	level = 2
	d.NEX = 0
	if !assistedCreationTrailAvailable(d) {
		t.Fatal("level two missing trail")
	}
}

func TestAssistedCreationPowerThreshold(t *testing.T) {
	d := domain.OrdemData{NEX: 10, ProgressionMode: "nex"}
	p := supplements.Power{AbilityType: "CLASS_POWER"}
	if assistedCreationPowerAllowed(p, d) {
		t.Fatal("class power before 15")
	}
	d.NEX = 15
	if !assistedCreationPowerAllowed(p, d) {
		t.Fatal("class power at 15")
	}
	explicit := "NEX 30%"
	p.PrerequisiteText = &explicit
	if assistedCreationPowerAllowed(p, d) {
		t.Fatal("explicit 30% prerequisite omitted")
	}
	level := 3
	d.Level = &level
	d.ProgressionMode = "level-nex"
	d.NEX = 30
	if !assistedCreationPowerAllowed(p, d) {
		t.Fatal("split level3, NEX30 should qualify")
	}
	level = 2
	if assistedCreationPowerAllowed(p, d) {
		t.Fatal("level2 should not unlock class power")
	}
}

func TestAssistedCreationStartMetadata(t *testing.T) {
	level := 2
	for _, tc := range []struct {
		data  domain.OrdemData
		nex   int
		level *int
	}{
		{domain.OrdemData{ProgressionMode: "nex", NEX: 15}, 15, nil},
		{domain.OrdemData{ProgressionMode: "level-nex", NEX: 0, Level: &level}, 0, &level},
	} {
		meta := newAssistedCreation(tc.data, AssistedCreationSkills{})
		raw, err := json.Marshal(meta)
		if err != nil {
			t.Fatal(err)
		}
		var payload map[string]json.RawMessage
		if err := json.Unmarshal(raw, &payload); err != nil {
			t.Fatal(err)
		}
		if string(payload["initialNex"]) != fmt.Sprint(tc.nex) {
			t.Fatalf("wrong initialNex: %s", raw)
		}
		expected := "null"
		if tc.level != nil {
			expected = fmt.Sprint(*tc.level)
		}
		if string(payload["initialLevel"]) != expected {
			t.Fatalf("wrong initialLevel: %s", raw)
		}
	}
}
