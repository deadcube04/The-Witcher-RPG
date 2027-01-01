package characters

import (
	"errors"
	"strings"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

func TestAssistedCreationCampaignLockRechecksActiveSystemAndInvite(t *testing.T) {
	for _, fragment := range []string{"core.campaign", "status='active'", "rpg_system_id=?", "owner_user_id=?", "core.campaign_invite_access", "user_id=?"} {
		if !strings.Contains(assistedCreationCampaignQuery, fragment) {
			t.Errorf("missing %s", fragment)
		}
	}
	if !strings.HasSuffix(assistedCampaignLockQuery(assistedCreationCampaignQuery), " FOR SHARE") {
		t.Fatal("campaign lock must precede settings reads")
	}
}

func TestAssistedCharacterMembershipRecheck(t *testing.T) {
	before := assistedSheetMembership{CampaignID: "c", Kind: "PLAYER", Revision: 4}
	for _, changed := range []assistedSheetMembership{{Kind: "PLAYER", Revision: 4}, {CampaignID: "c", Kind: "NPC", Revision: 4}, {CampaignID: "c", Kind: "PLAYER", Revision: 5}} {
		if !errors.Is(checkAssistedSheetMembership(before, changed), apperr.ErrConflict) {
			t.Errorf("accepted changed sheet %+v", changed)
		}
	}
	if err := checkAssistedSheetMembership(before, before); err != nil {
		t.Fatal(err)
	}
}
