package characters

import (
	"RPG-manager/backend/internal/domain"
	"testing"
)

func TestAssistedProgressionAdvances(t *testing.T) {
	for _, tc := range []struct{ nex, want int }{{5, 10}, {10, 15}, {90, 95}, {95, 99}} {
		v, e := nextAssistedProgression(domain.OrdemData{ProgressionMode: "nex", NEX: tc.nex}, "nex")
		if e != nil || v.NEX != tc.want {
			t.Fatalf("%d: %+v %v", tc.nex, v, e)
		}
	}
	for _, tc := range []struct {
		level, nex         int
		kind               string
		wantLevel, wantNEX int
	}{{1, 0, "level", 2, 0}, {19, 75, "level", 20, 75}, {10, 95, "nex", 10, 99}, {5, 20, "nex", 5, 25}} {
		v, e := nextAssistedProgression(domain.OrdemData{ProgressionMode: "level-nex", NEX: tc.nex, Level: &tc.level}, tc.kind)
		if e != nil || v.Level == nil || *v.Level != tc.wantLevel || v.NEX != tc.wantNEX {
			t.Fatalf("%+v: %+v %v", tc, v, e)
		}
	}
}
func TestAssistedProgressionBounds(t *testing.T) {
	for _, tc := range []struct {
		data domain.OrdemData
		kind string
	}{
		{domain.OrdemData{ProgressionMode: "nex", NEX: 99}, "nex"},
		{domain.OrdemData{ProgressionMode: "nex", NEX: 5}, "level"},
		{domain.OrdemData{ProgressionMode: "level-nex", NEX: 0, Level: progressionInt(20)}, "level"},
		{domain.OrdemData{ProgressionMode: "level-nex", NEX: 99, Level: progressionInt(1)}, "nex"},
		{domain.OrdemData{ProgressionMode: "survivor", NEX: 0}, "level"},
	} {
		if _, e := nextAssistedProgression(tc.data, tc.kind); e == nil {
			t.Fatalf("invalid advancement accepted: %+v", tc)
		}
	}
}
func TestAssistedChoicesByMilestone(t *testing.T) {
	data := domain.OrdemData{Attributes: domain.Attributes{Intellect: 3}}
	choices := milestoneChoices("especialista", data, 45, 50, false)
	got := map[string]bool{}
	for _, ch := range choices {
		got[ch.Kind] = true
	}
	if !got["attribute"] || !got["versatility"] || len(choices) != 2 {
		t.Fatalf("unexpected choices: %+v", choices)
	}
	choices = milestoneChoices("ocultista", data, 30, 35, false)
	got = map[string]bool{}
	for _, ch := range choices {
		got[ch.Kind] = true
	}
	if !got["training"] || !got["ritual"] {
		t.Fatalf("unexpected choices: %+v", choices)
	}
}

func TestAssistedAllNEXAndLevelSteps(t *testing.T) {
	d := domain.OrdemData{ProgressionMode: "nex", NEX: 5}
	for step := 1; step <= 19; step++ {
		next, err := nextAssistedProgression(d, "nex")
		if err != nil {
			t.Fatal(err)
		}
		want := min(99, (step+1)*5)
		if next.NEX != want {
			t.Fatalf("step %d got %d want %d", step, next.NEX, want)
		}
		d = next
	}
	for nex := 0; nex <= 99; nex++ {
		for level := 1; level < 20; level++ {
			old := domain.OrdemData{ProgressionMode: "level-nex", NEX: nex, Level: progressionInt(level)}
			next, err := nextAssistedProgression(old, "level")
			if err != nil || next.NEX != nex || next.Level == nil || *next.Level != level+1 {
				t.Fatalf("level %d nex %d: %+v %v", level, nex, next, err)
			}
		}
	}
}
func TestAssistedChoiceValidation(t *testing.T) {
	attrs := domain.Attributes{Vigor: 4}
	if label, err := increaseAttribute(&attrs, "vigor"); err != nil || label != "Vigor" || attrs.Vigor != 5 {
		t.Fatalf("increase: %s %+v %v", label, attrs, err)
	}
	if _, err := increaseAttribute(&attrs, "vigor"); err == nil {
		t.Fatal("accepted sixth attribute point")
	}
	if _, err := increaseAttribute(&attrs, "unknown"); err == nil {
		t.Fatal("accepted unknown attribute")
	}
	if eligibleTrainingBonus(0, 35) || eligibleTrainingBonus(10, 35) || !eligibleTrainingBonus(5, 35) || !eligibleTrainingBonus(10, 70) || eligibleTrainingBonus(15, 70) {
		t.Fatal("incorrect skill training eligibility")
	}
	for _, tc := range []struct{ nex, circle int }{{5, 1}, {20, 1}, {25, 2}, {50, 2}, {55, 3}, {80, 3}, {85, 4}, {99, 4}} {
		if ritualCircleForMilestone(tc.nex) != tc.circle {
			t.Fatalf("incorrect circle at %d", tc.nex)
		}
	}
	id := "a1b2c3d4-1111-2222-3333-444455556666"
	if _, err := parseLevelUpIDs(id + "," + id); err == nil {
		t.Fatal("duplicate choice accepted")
	}
	if _, err := parseLevelUpIDs("invalid"); err == nil {
		t.Fatal("invalid ID accepted")
	}
}
func TestAssistedPendingChoicesAndFixedAbilities(t *testing.T) {
	event := LevelUpEvent{Gains: []LevelUpGain{{Kind: "automatic"}, {Kind: "resource"}, {Kind: "reference"}, {Kind: "attribute"}}}
	if !pendingLevelUpChoices(event) {
		t.Fatal("missing pending choice")
	}
	event.Gains[3].Resolved = "Vigor +1"
	if pendingLevelUpChoices(event) {
		t.Fatal("resolved choice still pending")
	}
	for _, tc := range []struct {
		row  progressionAbility
		want bool
	}{
		{progressionAbility{AbilityType: "CLASS_ABILITY", Slug: "ataque-especial"}, true},
		{progressionAbility{AbilityType: "CLASS_POWER", Slug: "power"}, false},
		{progressionAbility{AbilityType: "CLASS_POWER_SLOT", Slug: "power-slot"}, false},
		{progressionAbility{AbilityType: "CLASS_ABILITY", Slug: "aumento-de-atributo"}, false},
		{progressionAbility{AbilityType: "CLASS_ABILITY", Slug: "habilidade-de-trilha"}, false},
		{progressionAbility{Trail: true, AbilityType: "TRAIL_ABILITY"}, true},
	} {
		if automaticProgressionAbility(tc.row) != tc.want {
			t.Fatalf("bad classification %+v", tc)
		}
	}
}
