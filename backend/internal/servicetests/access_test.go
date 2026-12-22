package servicetests

import (
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/combat"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/systems"
	"encoding/json"
	"testing"
)

func TestContextualSheetAccess(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	var master string
	must(t, sc.DB.Raw("INSERT INTO public.users(display_name,username,role) VALUES('Master','test_'||replace(gen_random_uuid()::text,'-',''),'ADMIN') RETURNING id").Scan(&master).Error)
	m := dbscope.New(sc.DB, master)
	campaign, err := campaigns.NewService(campaigns.NewRepository(sc.DB, master), systems.NewService(systems.NewRepository(sc.DB))).Create(ctx, domain.CampaignInput{Name: "Session", SystemID: c.SystemID})
	must(t, err)
	player, gm := api(t, sc), api(t, m)
	own := "/api/v1/character-sheets/" + c.ID
	panel := "/api/v1/admin/users/" + sc.UserID + "/character-sheets/" + c.ID
	group := "/api/v1/campaigns/" + campaign.ID + "/character-sheets/" + c.ID
	request(t, player, "GET", panel, nil, 403)
	request(t, gm, "GET", own, nil, 404)
	request(t, gm, "GET", group, nil, 403)
	request(t, gm, "GET", panel, nil, 200)
	must(t, sc.DB.Exec("UPDATE core.rpg_character SET campaign_id=? WHERE id=?", campaign.ID, c.ID).Error)
	for _, suffix := range []string{"", "/skills", "/inventory", "/attacks", "/powers", "/rituals", "/supplement-reference"} {
		request(t, gm, "GET", group+suffix, nil, 200)
		request(t, gm, "GET", panel+suffix, nil, 200)
		request(t, player, "GET", own+suffix, nil, 200)
	}
	request(t, player, "DELETE", own, nil, 403)
	request(t, player, "PATCH", own, map[string]any{"expectedRevision": c.Revision, "campaignId": nil}, 400)
	patch := map[string]any{"expectedRevision": c.Revision, "name": "Master edit"}
	request(t, gm, "PATCH", group, patch, 200)
	request(t, player, "PATCH", own, patch, 409)
	request(t, player, "PATCH", own, map[string]any{"expectedRevision": c.Revision + 1, "name": "Player edit"}, 200)
	svc := combat.NewService(combat.NewRepository(sc.DB, master))
	started, err := svc.Start(ctx, campaign.ID, combat.StartInput{CommandID: "be0a07a2-3d13-4b31-afb6-93a6185ec00a", Name: "Encounter", Participants: []combat.Entry{{Kind: "agent", ReferenceID: c.ID, Name: c.Name}}})
	must(t, err)
	agent := started.Scene.Participants[0]
	next := agent.Resources["PV"].Current + 1
	raw, err := json.Marshal(combat.Adjustment{ID: agent.ID, Resource: "PV", Operation: "set", Value: &next})
	must(t, err)
	_, err = svc.Execute(ctx, started.Scene.ID, combat.Command{CommandID: "be0a07a2-3d13-4b31-afb6-93a6185ec00b", Kind: "adjustResource", Payload: raw, ExpectedRevision: started.Scene.Revision, ExpectedSheets: []combat.Sheet{{ID: c.ID, Revision: agent.Revision}}})
	must(t, err)
	saved, err := characters.NewCharacter(sc).Get(ctx, c.ID)
	must(t, err)
	if saved.SystemData.Resources.Health.Current != next || saved.Revision != agent.Revision+1 {
		t.Fatal("combat sheet update failed")
	}
	var owner string
	must(t, sc.DB.Raw("SELECT owner_user_id FROM core.character_sheet WHERE character_id=?", c.ID).Scan(&owner).Error)
	if owner != sc.UserID {
		t.Fatal("sheet owner changed")
	}
	must(t, sc.DB.Exec("UPDATE core.rpg_character SET campaign_id=NULL WHERE id=?", c.ID).Error)
	request(t, gm, "GET", group+"/skills", nil, 403)
}
