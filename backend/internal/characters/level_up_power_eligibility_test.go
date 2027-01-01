package characters

import (
	"context"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

func TestAssistedPowerUsesHistoricalNEX(t *testing.T) {
	low := 15.0
	barrier := "Especialista em Elemento escolhido, NEX 30%"
	master := "Mestre em Elemento escolhido, NEX 60%"
	for _, tc := range []struct {
		name         string
		event        LevelUpEvent
		milestone    int
		prerequisite *string
		want         bool
	}{
		{"queued earlier traditional power", LevelUpEvent{ToNEX: 15}, 15, &barrier, false},
		{"traditional initial creation earlier milestone", LevelUpEvent{ToNEX: 90, Initial: true}, 15, &barrier, false},
		{"traditional threshold exact", LevelUpEvent{ToNEX: 30}, 30, &barrier, true},
		{"traditional greater threshold rejected", LevelUpEvent{ToNEX: 45}, 45, &master, false},
		{"traditional greater threshold accepted", LevelUpEvent{ToNEX: 60}, 60, &master, true},
		{"separated high level low exposure", LevelUpEvent{ToNEX: 15, ToLevel: progressionInt(12)}, 60, &barrier, false},
		{"separated low level high exposure", LevelUpEvent{ToNEX: 60, ToLevel: progressionInt(3)}, 15, &master, true},
		{"numeric class requirement not reached", LevelUpEvent{ToNEX: 99, ToLevel: progressionInt(2)}, 10, nil, false},
		{"no explicit requirement", LevelUpEvent{ToNEX: 15}, 15, nil, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			power := supplements.Power{RequiredProgression: &low, PrerequisiteText: tc.prerequisite}
			actualNEX := historicalChoiceNEX(tc.event, LevelUpGain{Milestone: tc.milestone})
			if got := assistedPowerEligibleAt(power, tc.milestone, actualNEX); got != tc.want {
				t.Fatalf("eligibility at effective milestone %d / actual NEX %d = %t, want %t", tc.milestone, actualNEX, got, tc.want)
			}
		})
	}
}

func TestAssistedPowerExplicitNEXPrerequisites(t *testing.T) {
	for _, tc := range []struct {
		text string
		want int
	}{
		{"NEX 30%", 30},
		{"nex30 %", 30},
		{"Treinado em Medicina; NEX 60%", 60},
		{"NEX 30%; NEX 50%", 50},
		{"For 2 ou Agi 2; NEX 30%", 30},
		{"NEX 30% ou afinidade", 0},
		{"For 3 ou Vig 3", 0},
		{"Afinidade", 0},
	} {
		if got := explicitNEXMinimum(tc.text); got != tc.want {
			t.Errorf("%q: got %d, want %d", tc.text, got, tc.want)
		}
	}
}

func TestHistoricalChoiceDataPreservesEarlierChoices(t *testing.T) {
	current := domain.OrdemData{NEX: 95, Level: progressionInt(19), ProgressionMode: "level-nex", Attributes: domain.Attributes{Intellect: 4}, ClassID: "previous"}
	split := historicalChoiceData(LevelUpEvent{ToNEX: 20, ToLevel: progressionInt(6)}, LevelUpGain{Milestone: 15}, current)
	if split.NEX != 20 || split.ProgressionMode != "level-nex" || split.Level == nil || *split.Level != 3 || split.Attributes.Intellect != 4 || split.ClassID != "previous" {
		t.Fatalf("historical step did not preserve preceding choices: %+v", split)
	}
	classic := historicalChoiceData(LevelUpEvent{ToNEX: 90, Initial: true}, LevelUpGain{Milestone: 30}, current)
	if classic.NEX != 30 || classic.Level != nil || classic.ProgressionMode != "nex" {
		t.Fatalf("traditional history not restored: %+v", classic)
	}
	last := historicalChoiceData(LevelUpEvent{ToNEX: 60, ToLevel: progressionInt(20)}, LevelUpGain{Milestone: 99}, current)
	if last.Level == nil || *last.Level != 20 {
		t.Fatalf("incorrect final historical level: %+v", last)
	}
	if current.Level == nil || *current.Level != 19 || current.NEX != 95 {
		t.Fatalf("current sheet unexpectedly modified: %+v", current)
	}
}

func TestAcquireAssistedClassPowerRejectsInvalidAwardsBeforeWrite(t *testing.T) {
	requirement := 15.0
	later := "NEX 60%"
	for _, tc := range []struct {
		name  string
		power supplements.Power
	}{
		{"supplement handled by source service", supplPower("CLASS_POWER", &requirement, "AS06", false, false, nil)},
		{"no class unlock", supplPower("CLASS_POWER", nil, "", false, false, nil)},
		{"selected power", supplPower("CLASS_POWER", &requirement, "", true, false, nil)},
		{"automatic power", supplPower("CLASS_POWER", &requirement, "", false, true, nil)},
		{"non-class award", supplPower("GENERAL_POWER", &requirement, "", false, false, nil)},
		{"future NEX prerequisite", supplPower("CLASS_POWER", &requirement, "", false, false, &later)},
	} {
		t.Run(tc.name, func(t *testing.T) {
			// Nil DB: if an invalid candidate reaches persistence this test fails.
			repo := &Repository{}
			if err := repo.acquireAssistedClassPower(context.Background(), domain.Character{}, tc.power, 15, 15); !errors.Is(err, apperr.ErrCampaignRestriction) {
				t.Fatalf("expected campaign restriction, got %v", err)
			}
		})
	}
}

func supplPower(kind string, progression *float64, supplement string, selected, automatic bool, prerequisite *string) supplements.Power {
	return supplements.Power{AbilityType: kind, RequiredProgression: progression, SupplementID: supplement, Selected: selected, Automatic: automatic, PrerequisiteText: prerequisite}
}

func TestGuidedAndFixedAwardProtection(t *testing.T) {
	for _, tc := range []struct {
		source            string
		automatic, guided bool
	}{
		{"assisted-fixed", true, false},
		{"assisted-choice", false, true},
		{"manual", false, false},
		{"", false, false},
	} {
		t.Run(tc.source, func(t *testing.T) {
			protection := assistedPowerProtectionForSource(tc.source)
			if protection.Automatic != tc.automatic || protection.GuidedChoice != tc.guided {
				t.Fatalf("incorrect protection: %+v", protection)
			}
			handled, err := protection.guardMutation(false)
			if handled != (tc.automatic || tc.guided) || (err != nil) != (tc.automatic || tc.guided) {
				t.Fatalf("deselect handled=%t err=%v", handled, err)
			}
			if err != nil && !errors.Is(err, apperr.ErrCampaignRestriction) {
				t.Fatalf("unexpected error: %v", err)
			}
			handled, err = protection.guardMutation(true)
			if handled != (tc.automatic || tc.guided) || err != nil {
				t.Fatalf("idempotent select handled=%t err=%v", handled, err)
			}
		})
	}
}
