package characters

import (
	"strings"
	"testing"

	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

func initialEventForTest(slug string, data domain.OrdemData) LevelUpEvent {
	return LevelUpEvent{Initial: true, ToNEX: data.NEX, ToLevel: data.Level, Gains: milestoneChoices(slug, data, 0, equivalentNEX(data), false)}
}
func TestInitialRitualSelectionsDoNotDuplicateAwards(t *testing.T) {
	data := domain.OrdemData{NEX: 5, ProgressionMode: "nex"}
	event := initialEventForTest("ocultista", data)
	full := initialProgressionSelections{Rituals: []initialRitualSelection{{ID: "a", Name: "A", Circle: 1}, {ID: "b", Name: "B", Circle: 1}, {ID: "c", Name: "C", Circle: 1}}}
	got := reconcileInitialGains(event, data, full)
	if pendingLevelUpChoices(got) {
		t.Fatalf("three wizard rituals should satisfy all initial rituals: %+v", got.Gains)
	}
	if got.Gains[0].Resolved == "" || !strings.Contains(got.Gains[0].Resolved, "A") {
		t.Fatalf("missing receipt: %+v", got.Gains)
	}
	partial := reconcileInitialGains(event, data, initialProgressionSelections{Rituals: full.Rituals[:2]})
	if partial.Gains[0].Count != 1 || partial.Gains[0].Resolved != "" {
		t.Fatalf("two selected rituals should leave exactly one option: %+v", partial.Gains)
	}
}
func TestInitialHighProgressionSelectionsClaimEligibleMilestones(t *testing.T) {
	data := domain.OrdemData{NEX: 50, ProgressionMode: "nex", Attributes: domain.Attributes{Intellect: 3}, TrailID: new(string)}
	event := initialEventForTest("ocultista", data)
	progression := float64(15)
	prerequisite := "NEX 30%"
	selected := initialProgressionSelections{Powers: []supplements.Power{{ID: "p", Name: "Advanced", AbilityType: "CLASS_POWER", RequiredProgression: &progression, PrerequisiteText: &prerequisite}},
		Rituals: []initialRitualSelection{{ID: "r", Name: "Circle 2", Circle: 2}, {ID: "s", Name: "Circle 1", Circle: 1}}, Training: []initialTrainingSelection{{Name: "Fortitude", Bonus: 10}}, TrailName: "Trail"}
	got := reconcileInitialGains(event, data, selected)
	for _, g := range got.Gains {
		if g.Kind == "power" && g.Milestone == 15 && g.Resolved != "" {
			t.Fatal("explicit NEX prerequisite was borrowed from later slot")
		}
		if g.Kind == "power" && g.Milestone == 30 && !strings.Contains(g.Resolved, "Advanced") {
			t.Fatal("eligible power not reconciled")
		}
		if g.Kind == "ritual" && g.Milestone == 5 && g.Count != 2 {
			t.Fatalf("circle1 should reduce initial count: %+v", g)
		}
		if g.Kind == "ritual" && g.Milestone == 25 && !strings.Contains(g.Resolved, "Circle 2") {
			t.Fatalf("circle2 should be credited only after unlock: %+v", g)
		}
		if g.Kind == "training" && g.Milestone == 35 && g.Count != 2 {
			t.Fatalf("preselected veteran should reduce count: %+v", g)
		}
		if g.Kind == "trail" && g.Resolved == "" {
			t.Fatal("already chosen trail was offered again")
		}
	}
}
