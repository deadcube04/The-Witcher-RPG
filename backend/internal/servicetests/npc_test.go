package servicetests

import (
	"RPG-manager/backend/internal/campaigns"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/combat"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
	"RPG-manager/backend/internal/systems"
	"encoding/json"
	"testing"
)

func TestHTTPNPC(t *testing.T) {
	sc, ctx := scope(t)
	original := newCharacter(t, sc, ctx)
	manager := campaigns.NewService(campaigns.NewRepository(sc.DB, sc.UserID), systems.NewService(systems.NewRepository(sc.DB)))
	campaign, err := manager.Create(ctx, domain.CampaignInput{Name: "NPCs", SystemID: original.SystemID})
	must(t, err)
	base := "/api/v1/campaigns/" + campaign.ID
	h := api(t, sc, map[string]bool{"master": true})
	data := input(original)
	data.CampaignID = &campaign.ID
	var otherID string
	must(t, sc.DB.Raw("INSERT INTO public.users(display_name,username,role) VALUES('Other','test_'||replace(gen_random_uuid()::text,'-',''),'USER') RETURNING id").Scan(&otherID).Error)
	other := dbscope.New(sc.DB, otherID)
	otherSheet := newCharacter(t, other, ctx)
	request(t, api(t, other, map[string]bool{"master": true}), "POST", base+"/npcs", data, 404)
	request(t, h, "POST", base+"/npcs/convert", map[string]any{"characterId": otherSheet.ID, "expectedRevision": otherSheet.Revision}, 404)
	linked, err := characters.NewCharacter(sc).Create(ctx, data)
	must(t, err)
	convert := func(c domain.Character) map[string]any {
		return map[string]any{"characterId": c.ID, "expectedRevision": c.Revision}
	}
	request(t, h, "POST", base+"/npcs/convert", convert(linked), 200)
	settings := domain.CampaignSettings{Kind: "ordem-paranormal", Classes: domain.CampaignSelection{Mode: "selected", AllowedIDs: []string{}}, Origins: domain.CampaignSelection{Mode: "all", AllowedIDs: []string{}}}
	_, err = manager.UpdateSettings(ctx, campaign.ID, settings)
	must(t, err)
	catalog, err := supplements.NewService(sc.DB, sc.UserID).Catalog(ctx)
	must(t, err)
	if len(catalog) == 0 {
		t.Fatal("missing supplement")
	}
	data.SupplementID = &catalog[0].ID
	data.SystemData.Attributes.Strength = 8
	request(t, api(t, sc), "POST", base+"/npcs", data, 403)
	request(t, h, "POST", base+"/npcs/convert", map[string]string{"unexpected": "yes"}, 400)
	missing := missingID
	data.CampaignID = &missing
	request(t, h, "POST", "/api/v1/campaigns/"+missingID+"/npcs", data, 404)
	data.CampaignID = &campaign.ID
	id := responseID(t, request(t, h, "POST", base+"/npcs", data, 201))
	request(t, h, "GET", "/api/v1/character-sheets/"+id, nil, 404)
	path := base + "/character-sheets/" + id
	request(t, h, "GET", path+"/skills", nil, 200)
	var powers []supplements.Power
	must(t, json.Unmarshal(request(t, h, "GET", path+"/powers", nil, 200).Body.Bytes(), &powers))
	if len(powers) == 0 {
		t.Fatal("no NPC powers")
	}
	request(t, h, "PUT", path+"/powers/"+powers[0].ID, map[string]bool{"selected": true}, 204)
	request(t, h, "GET", path+"/supplement-reference", nil, 200)
	request(t, h, "PATCH", path, map[string]any{"name": "NPC atualizado", "expectedRevision": 1}, 200)
	stale := convert(original)
	stale["expectedRevision"] = original.Revision + 1
	request(t, h, "POST", base+"/npcs/convert", stale, 409)
	request(t, h, "GET", "/api/v1/character-sheets/"+original.ID, nil, 200)
	var saved domain.Character
	must(t, json.Unmarshal(request(t, h, "POST", base+"/npcs/convert", convert(original), 200).Body.Bytes(), &saved))
	if !saved.NPC || saved.ID != original.ID || saved.SystemData.ClassID != original.SystemData.ClassID || saved.Revision != original.Revision+1 {
		t.Fatal("conversion changed sheet identity or data")
	}
	request(t, h, "POST", base+"/npcs/convert", convert(original), 404)
	var roster []domain.Character
	must(t, json.Unmarshal(request(t, h, "GET", base+"/character-sheets", nil, 200).Body.Bytes(), &roster))
	if len(roster) != 3 || !roster[0].NPC {
		t.Fatal("missing NPCs")
	}
	must(t, manager.Delete(ctx, campaign.ID))
	request(t, h, "PATCH", "/api/v1/character-sheets/"+id, map[string]any{"name": "Avulsa", "expectedRevision": 2}, 200)
	request(t, h, "GET", "/api/v1/character-sheets/"+original.ID, nil, 200)
}

func TestNPCScene(t *testing.T) {
	sc, ctx := scope(t)
	original := newCharacter(t, sc, ctx)
	manager := campaigns.NewService(campaigns.NewRepository(sc.DB, sc.UserID), systems.NewService(systems.NewRepository(sc.DB)))
	campaign, err := manager.Create(ctx, domain.CampaignInput{Name: "NPCs", SystemID: original.SystemID})
	must(t, err)
	saved, err := characters.NewCharacter(sc).ConvertNPC(ctx, campaign.ID, original.ID, original.Revision, true, true)
	must(t, err)
	hp := 7
	svc := combat.NewService(combat.NewRepository(sc.DB, sc.UserID))
	_, err = svc.Start(ctx, campaign.ID, combat.StartInput{CommandID: missingID, Name: "Cena", Participants: []combat.Entry{{Kind: "agent", Name: saved.Name, ReferenceID: saved.ID}, {Kind: "npc", Name: "Rápido", Health: &hp}}})
	must(t, err)
	scene, err := svc.Active(ctx)
	must(t, err)
	if scene == nil || len(scene.Participants) != 2 {
		t.Fatal("missing participants")
	}
	full, quick := scene.Participants[0], scene.Participants[1]
	if !full.NPC || full.ReferenceID != saved.ID || full.Resources["PV"].Current != saved.SystemData.Resources.Health.Current || quick.ReferenceID != "" || quick.Resources["PV"].Current != hp {
		t.Fatal("invalid NPC resources")
	}
}
