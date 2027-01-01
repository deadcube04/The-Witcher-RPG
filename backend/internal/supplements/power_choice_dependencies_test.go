package supplements

import (
	"errors"
	"strings"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

func TestPowerChoiceDependencyQueriesCoverPowerAndTarget(t *testing.T) {
	for _, campaign := range []bool{false, true} {
		query := powerChoiceDependencyQuery(campaign)
		for _, fragment := range []string{
			"ordem.character_power_choice", "pc.power_id", "pc.target_id", "a.supplement_id IS NOT NULL",
			"WHEN a.id=pc.power_id THEN 'powers'", "WHEN a.ability_type='RITUAL' THEN 'rituals'",
			"WHEN a.ability_type='TRAIL_ABILITY' THEN 'trails'", "WHEN a.ability_type='ORIGIN_POWER' THEN ''",
		} {
			if !strings.Contains(query, fragment) {
				t.Errorf("campaign=%t: dependency query missing %q", campaign, fragment)
			}
		}
		wantScope := "pc.character_id=?"
		if campaign {
			wantScope = "ch.campaign_id=? AND ch.character_type='PLAYER'"
		}
		if !strings.Contains(query, wantScope) || strings.Count(query, "?") != 1 {
			t.Errorf("campaign=%t: expected single scoped parameter, got %q", campaign, query)
		}
	}
}

func TestValidatePowerChoiceDependencies(t *testing.T) {
	dependencies := []PowerChoiceDependency{
		{SupplementID: "AS01", Category: "powers"},
		{SupplementID: "AS02", Category: "powers"},
		{SupplementID: "AS06", Category: "trails"},
		{SupplementID: "AS04", Category: "rituals"},
		{SupplementID: "AS09", Category: ""},
	}
	for _, missing := range append([]PowerChoiceDependency{{}}, dependencies...) {
		allows := func(id, category string) bool {
			return id != missing.SupplementID || category != missing.Category
		}
		err := ValidatePowerChoiceDependencies(dependencies, allows)
		if missing.SupplementID == "" {
			if err != nil {
				t.Fatal(err)
			}
		} else if !errors.Is(err, apperr.ErrInUse) {
			t.Errorf("disabling %+v should be blocked: %v", missing, err)
		}
	}
	if err := ValidatePowerChoiceDependencies(nil, func(string, string) bool { return false }); err != nil {
		t.Fatalf("no dependency after removing the choice: %v", err)
	}
}

func TestPowerChoiceAccessRejectsStaleAndUnrequestedCategories(t *testing.T) {
	access := powerChoiceAccess{campaign: true, sources: map[string]map[string]bool{
		"AS01": {"trails": true},
		"AS02": {"powers": true, "trails": true},
		"AS06": {"rituals": true},
	}}
	sources := []PowerSource{
		{ID: "AS01", Powers: true, Trails: true},
		{ID: "AS02", Powers: true},
		{ID: "AS04", Powers: true},
	}
	got := access.filter(sources)
	if len(got) != 2 || got[0] != (PowerSource{ID: "AS01", Trails: true}) || got[1] != (PowerSource{ID: "AS02", Powers: true}) {
		t.Fatalf("stale permissions widened current access: %+v", got)
	}
	if !access.allows("AS06", "rituals") || access.allows("AS06", "powers") || access.allows("AS04", "") {
		t.Fatal("current category access incorrectly resolved")
	}
	standalone := powerChoiceAccess{sources: map[string]map[string]bool{"AS01": nil}}
	if len(standalone.filter(sources)) != 1 || !standalone.allows("AS01", "powers") || standalone.allows("AS02", "trails") {
		t.Fatal("standalone source access incorrectly resolved")
	}
}

func TestPowerChoiceMembershipRecheck(t *testing.T) {
	before := powerChoiceMembership{CampaignID: "campaign", Kind: "PLAYER", SceneOwner: "master"}
	for _, changed := range []powerChoiceMembership{
		{CampaignID: "campaign", Kind: "NPC", SceneOwner: "master"},
		{Kind: "PLAYER", SceneOwner: "owner"},
		{CampaignID: "other", Kind: "PLAYER", SceneOwner: "other-master"},
		{CampaignID: "campaign", Kind: "PLAYER", SceneOwner: "different-master"},
	} {
		if !errors.Is(checkPowerChoiceMembership(before, changed), apperr.ErrConflict) {
			t.Errorf("accepted changed membership: %+v", changed)
		}
	}
	if err := checkPowerChoiceMembership(before, before); err != nil {
		t.Fatal(err)
	}
	if id := before.sourceCampaign(); id == nil || *id != "campaign" {
		t.Fatal("linked player must use campaign sources")
	}
	if id := (powerChoiceMembership{CampaignID: "campaign", Kind: "NPC", SceneOwner: "master"}).sourceCampaign(); id != nil {
		t.Fatal("NPC uses independent sources")
	}
}

func TestUnavailableRepeatablePowerKeepsSelectedChoicesForRemovalOnly(t *testing.T) {
	selected := []PowerChoice{{ID: "saved", Name: "Saved", Rank: 1}}
	eligible := []PowerChoice{{ID: "saved", Name: "Saved"}, {ID: "unselected", Name: "Not selected"}}
	removalOnly := mergePowerChoiceTargets(selected, eligible, 1, false)
	if len(removalOnly) != 1 || removalOnly[0].ID != "saved" || removalOnly[0].Rank != 1 || removalOnly[0].Available {
		t.Fatalf("invalid removal-only options: %+v", removalOnly)
	}
	if got := mergePowerChoiceTargets(nil, eligible, 1, false); len(got) != 0 {
		t.Fatalf("unavailable power exposed new options: %+v", got)
	}
	available := mergePowerChoiceTargets(selected, eligible, 1, true)
	if len(available) != 2 || !available[0].Available || available[0].Rank != 1 || !available[1].Available || available[1].Rank != 0 {
		t.Fatalf("eligible selection regressed: %+v", available)
	}
}
