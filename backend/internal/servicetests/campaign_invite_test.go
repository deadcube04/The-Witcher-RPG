package servicetests

import (
	"encoding/base64"
	"encoding/json"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/systems"
)

func TestCampaignInvitationCrossOwnerCreation(t *testing.T) {
	sc, ctx := scope(t)
	original := newCharacter(t, sc, ctx)
	var masterID string
	must(t, sc.DB.Raw("INSERT INTO public.users(display_name,username,role) VALUES('Invite master','test_'||replace(gen_random_uuid()::text,'-',''),'ADMIN') RETURNING id").Scan(&masterID).Error)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	master := campaigns.NewService(campaigns.NewRepository(sc.DB, masterID), sys)
	campaign, err := master.Create(ctx, domain.CampaignInput{Name: "Invitation campaign", SystemID: original.SystemID})
	must(t, err)
	second, err := master.Create(ctx, domain.CampaignInput{Name: "Another campaign", SystemID: original.SystemID})
	must(t, err)
	raw, err := base64.RawURLEncoding.Strict().DecodeString(campaign.InviteCode)
	must(t, err)
	if len(raw) != 16 || campaign.InviteCode == second.InviteCode {
		t.Fatal("codes must be compact, unique UUIDs")
	}
	service := characters.NewCharacter(sc)
	draft := input(original)
	draft.CampaignID = &campaign.ID
	_, err = service.Create(ctx, draft)
	wantError(t, err, apperr.ErrSystemMismatch)
	player := api(t, sc, map[string]bool{"campaigns": false, "sheets": false})
	path := "/api/v1/campaign-invites/resolve"
	rawRequest(t, player, "POST", path, `{"code":"bad"}`, 400)
	rawRequest(t, player, "POST", path, `{"code":"AAAAAAAAAAAAAAAAAAAAAA","extra":true}`, 400)
	request(t, player, "POST", path, map[string]string{"code": "AAAAAAAAAAAAAAAAAAAAAA"}, 404)
	for range 2 {
		request(t, player, "POST", path, map[string]string{"code": campaign.InviteCode}, 200)
	}
	var list []domain.Campaign
	must(t, json.Unmarshal(request(t, player, "GET", "/api/v1/character-campaigns", nil, 200).Body.Bytes(), &list))
	if len(list) != 1 || list[0].ID != campaign.ID {
		t.Fatal("only the invited campaign should be available")
	}
	request(t, player, "GET", "/api/v1/campaigns/"+campaign.ID, nil, 403)
	request(t, player, "POST", "/api/v1/character-sheets/creation-context", draft, 200)
	complete := characters.CreationInput{Input: draft, CreationID: "be0a07a2-3d13-4b31-afb6-93a6185ec22a"}
	response := request(t, player, "POST", "/api/v1/character-sheets/creation", complete, 201)
	var saved domain.Character
	must(t, json.Unmarshal(response.Body.Bytes(), &saved))
	retry := request(t, player, "POST", "/api/v1/character-sheets/creation", complete, 201)
	if responseID(t, retry) != saved.ID {
		t.Fatal("retry created another sheet")
	}
	request(t, player, "POST", "/api/v1/character-sheets", input(original), 403)
	denied := api(t, sc, map[string]bool{"linked": false})
	request(t, denied, "POST", path, map[string]string{"code": campaign.InviteCode}, 403)
	if saved.OwnerID != sc.UserID || saved.CampaignID == nil || *saved.CampaignID != campaign.ID {
		t.Fatal("campaign or player ownership lost")
	}
	gm := api(t, dbscope.New(sc.DB, masterID))
	request(t, gm, "GET", "/api/v1/campaigns/"+campaign.ID+"/character-sheets/"+saved.ID, nil, 200)
	// Archiving prevents new joins and new sheets even after resolving the invite.
	must(t, sc.DB.Exec("UPDATE core.campaign SET status='archived' WHERE id=?", campaign.ID).Error)
	request(t, player, "POST", path, map[string]string{"code": campaign.InviteCode}, 404)
	_, err = service.Create(ctx, draft)
	wantError(t, err, apperr.ErrSystemMismatch)
}
