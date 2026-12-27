package servicetests

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"RPG-manager/backend/internal/access"
	"RPG-manager/backend/internal/account"
	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/bestiary"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/dbscope"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/httpserver"
	"RPG-manager/backend/internal/observability"
	"RPG-manager/backend/internal/systems"
)

func api(t *testing.T, sc *dbscope.Scope, overrides ...map[string]bool) http.Handler {
	t.Helper()
	permissions := map[string]bool{"basic": true, "sheets": true, "linked": true, "encyclopedia": true, "bestiary": true, "campaigns": true, "homebrew": true, "import": true}
	for _, override := range overrides {
		for key, allowed := range override {
			permissions[key] = allowed
		}
	}
	sys := systems.NewService(systems.NewRepository(sc.DB))
	handler, err := httpserver.New(httpserver.Dependencies{
		Store: sc, Session: func(ctx context.Context, _ string) (access.Principal, error) {
			u, err := account.NewRepository(sc.DB, sc.UserID).Profile(ctx)
			if errors.Is(err, apperr.ErrNotFound) {
				u.ID = sc.UserID
				u.Role = "USER"
				err = nil
			}
			return access.Principal{User: access.User{ID: sc.UserID, Role: u.Role}, Permissions: permissions}, err
		}, Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Systems: sys, Bestiary: bestiary.NewService(bestiary.NewRepository(sc.DB)), Errors: observability.NewService(observability.NewGORMRepository(sc.DB)),
	}, []string{"http://localhost:5173"})
	must(t, err)
	return handler
}

func request(t *testing.T, h http.Handler, method, path string, body any, status int) *httptest.ResponseRecorder {
	t.Helper()
	raw := ""
	if body != nil {
		data, err := json.Marshal(body)
		must(t, err)
		raw = string(data)
	}
	return rawRequest(t, h, method, path, raw, status)
}
func rawRequest(t *testing.T, h http.Handler, method, path, body string, status int) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, "http://127.0.0.1:8080"+path, strings.NewReader(body))
	req.Header.Set("X-Nexus", "1")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", "http://localhost:5173")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != status {
		t.Fatalf("%s %s: HTTP %d, want %d: %s", method, path, w.Code, status, w.Body.String())
	}
	if w.Header().Get("X-Request-ID") == "" {
		t.Fatal("missing request ID")
	}
	if status >= 400 {
		var envelope struct {
			Error struct{ Code, Message string }
		}
		must(t, json.Unmarshal(w.Body.Bytes(), &envelope))
		if envelope.Error.Code == "" || envelope.Error.Message == "" {
			t.Fatal("missing public error envelope")
		}
	}
	return w
}
func responseID(t *testing.T, w *httptest.ResponseRecorder) string {
	t.Helper()
	var result struct{ ID string }
	must(t, json.Unmarshal(w.Body.Bytes(), &result))
	if result.ID == "" {
		t.Fatal("missing created ID")
	}
	return result.ID
}

func TestHTTPReadEndpointsAndQueryValidation(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	h := api(t, sc)
	for _, path := range []string{"/api/health", "/api/ready", "/api/v1/me", "/api/v1/me/preferences", "/api/v1/rpg-systems", "/api/v1/campaigns", "/api/v1/character-sheets", "/api/v1/ordem/character-options", "/api/v1/ordem/supplements", "/api/v1/ordem/bestiary/options", "/api/v1/ordem/bestiary?pageSize=2", "/api/v1/ordem/catalog/inventory", "/api/v1/ordem/catalog/rituals", "/api/v1/ordem/catalog/attacks", "/api/v1/ordem/encyclopedia/weapons?limit=2", "/api/v1/character-sheets/" + c.ID, "/api/v1/character-sheets/" + c.ID + "/skills", "/api/v1/character-sheets/" + c.ID + "/inventory", "/api/v1/character-sheets/" + c.ID + "/rituals", "/api/v1/character-sheets/" + c.ID + "/attacks", "/api/v1/character-sheets/" + c.ID + "/powers", "/api/v1/character-sheets/" + c.ID + "/supplement-reference"} {
		t.Run(path, func(t *testing.T) { request(t, h, "GET", path, nil, 200) })
	}
	for _, path := range []string{"/api/v1/ordem/bestiary?page=0", "/api/v1/ordem/bestiary?page=100001", "/api/v1/ordem/bestiary?pageSize=101", "/api/v1/ordem/bestiary?vdMin=20&vdMax=10", "/api/v1/ordem/bestiary?vdMin=abc", "/api/v1/ordem/bestiary?sort=invalid", "/api/v1/ordem/bestiary?elementId=invalid", "/api/v1/ordem/encyclopedia/unknown", "/api/v1/ordem/encyclopedia/weapons?limit=51", "/api/v1/ordem/encyclopedia/weapons?cursor=broken", "/api/v1/character-sheets/invalid", "/api/v1/campaigns/invalid"} {
		t.Run(path, func(t *testing.T) { request(t, h, "GET", path, nil, 400) })
	}
	for _, path := range []string{"/api/v1/character-sheets/" + missingID, "/api/v1/campaigns/" + missingID, "/api/v1/ordem/bestiary/" + missingID} {
		request(t, h, "GET", path, nil, 404)
	}
	request(t, h, "GET", "/api/v1/admin/errors/groups", nil, 403)
}

func TestHTTPCharacterAutosaveContract(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	h := api(t, sc)
	path := "/api/v1/character-sheets/" + c.ID
	for _, body := range []string{`{}`, `{"unknown":1}`, `{"name":3}`, `{"systemData":{"unknown":true}}`, `{"campaignId":"invalid"}`, `{"systemData":{"originId":"invalid"}}`, `{`} {
		rawRequest(t, h, "PATCH", path, body, 400)
	}
	revision := c.Revision
	for _, field := range []string{"description", "appearance", "personality", "background", "objective", "name"} {
		w := request(t, h, "PATCH", path, map[string]any{field: "Saved " + field, "expectedRevision": revision}, 200)
		var updated map[string]json.RawMessage
		must(t, json.Unmarshal(w.Body.Bytes(), &updated))
		must(t, json.Unmarshal(updated["revision"], &revision))
		var value string
		must(t, json.Unmarshal(updated[field], &value))
		if value != "Saved "+field {
			t.Fatal("patch field not saved")
		}
	}
	w := request(t, h, "PATCH", path, map[string]any{"expectedRevision": revision, "campaignId": nil, "supplementId": nil, "supplementRuleIds": []string{}}, 200)
	var updated domain.Character
	must(t, json.Unmarshal(w.Body.Bytes(), &updated))
	draft := input(updated)
	draft.SystemData.Resources.Health.Current = 0
	draft.SystemData.Resistances = domain.Resistances{Fire: 10, Ballistic: 5, Mental: 2, Fear: 999}
	request(t, h, "PATCH", path, map[string]any{"expectedRevision": updated.Revision, "systemData": draft.SystemData}, 200)
	read, err := characters.NewCharacter(sc).Get(ctx, c.ID)
	must(t, err)
	if read.SystemData.Resources.Health.Current != 0 {
		t.Fatal("HTTP autosave lost zero")
	}
	if read.SystemData.Resistances != draft.SystemData.Resistances {
		t.Fatal("resistances not saved")
	}
	for _, body := range []string{`{"systemData":{"resistances":{"unknown":1}}}`, `{"systemData":{"resistances":{"fire":-1}}}`, `{"systemData":{"resistances":{"fire":1000}}}`, `{"systemData":{"resistances":{"fire":1.5}}}`} {
		rawRequest(t, h, "PATCH", path, body, 400)
	}
	reset := input(read)
	reset.SystemData.Resistances = domain.Resistances{}
	request(t, h, "PATCH", path, map[string]any{"expectedRevision": read.Revision, "systemData": reset.SystemData}, 200)
	restored, err := characters.NewCharacter(sc).Get(ctx, c.ID)
	must(t, err)
	if restored.SystemData.Resistances != (domain.Resistances{}) {
		t.Fatal("zero resistances not persisted")
	}
	request(t, h, "PUT", path+"/skills", []domain.SkillUpdate{}, 200)
	request(t, h, "PUT", path+"/skills", []map[string]any{{"id": "invalid"}}, 400)
	foreign := api(t, dbscope.New(sc.DB, missingID))
	request(t, foreign, "PATCH", path, map[string]any{"name": "Forbidden"}, 404)
	request(t, h, "GET", path+"/defense", nil, 200)
	request(t, foreign, "GET", path+"/defense", nil, 404)
	request(t, h, "GET", "/api/v1/character-sheets/invalid/defense", nil, 400)
	request(t, h, "DELETE", path, nil, 204)
	request(t, h, "GET", path, nil, 404)
}

func TestHTTPHomebrewAndCharacterEntries(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	h := api(t, sc)
	base := "/api/v1/character-sheets/" + c.ID
	inv := domain.InventoryInput{Name: "HTTP equipment", Kind: "equipment", Spaces: 1}
	itemID := responseID(t, request(t, h, "POST", "/api/v1/ordem/homebrew/inventory", inv, 201))
	inv.Name = "Updated HTTP equipment"
	request(t, h, "PATCH", "/api/v1/ordem/homebrew/inventory/"+itemID, inv, 200)
	entryID := responseID(t, request(t, h, "POST", base+"/inventory", map[string]any{"definitionId": itemID, "quantity": 2}, 201))
	request(t, h, "PATCH", base+"/inventory/"+entryID, map[string]any{"quantity": 3, "equipped": true, "notes": "Inventory note"}, 200)
	request(t, h, "GET", base+"/inventory/"+entryID+"/modifications", nil, 200)
	request(t, h, "PATCH", base+"/inventory/"+entryID, map[string]any{"quantity": 0}, 400)
	atk := domain.AttackInput{Name: "HTTP attack", SkillName: "Luta", DamageExpression: "1d6", CriticalThreshold: 20, CriticalMultiplier: 2}
	attackID := responseID(t, request(t, h, "POST", "/api/v1/ordem/homebrew/attacks", atk, 201))
	atk.Name = "Updated HTTP attack"
	request(t, h, "PATCH", "/api/v1/ordem/homebrew/attacks/"+attackID, atk, 200)
	attackEntry := responseID(t, request(t, h, "POST", base+"/attacks", map[string]any{"definitionId": attackID}, 201))
	request(t, h, "PATCH", base+"/attacks/"+attackEntry, map[string]any{"notes": "Attack note"}, 200)
	tiers := map[string]domain.RitualTierInput{}
	for _, key := range []string{"normal", "discente", "verdadeiro"} {
		tiers[key] = domain.RitualTierInput{PECost: 1, Effect: "Effect", Rolls: json.RawMessage("[]")}
	}
	ritual := domain.RitualInput{Name: "HTTP ritual", Element: "blood", Circle: 1, Tiers: tiers}
	ritualID := responseID(t, request(t, h, "POST", "/api/v1/ordem/homebrew/rituals", ritual, 201))
	ritual.Name = "Updated HTTP ritual"
	request(t, h, "PATCH", "/api/v1/ordem/homebrew/rituals/"+ritualID, ritual, 200)
	ritualEntry := responseID(t, request(t, h, "POST", base+"/rituals", map[string]any{"definitionId": ritualID}, 201))
	request(t, h, "PATCH", base+"/rituals/"+ritualEntry, map[string]any{"notes": "Ritual note"}, 200)
	request(t, h, "POST", base+"/rituals", map[string]any{"definitionId": ritualID}, 409)
	for _, path := range []string{"/inventory/" + entryID, "/attacks/" + attackEntry, "/rituals/" + ritualEntry} {
		request(t, h, "DELETE", base+path, nil, 204)
	}
	for _, path := range []string{"inventory/" + itemID, "attacks/" + attackID, "rituals/" + ritualID} {
		request(t, h, "DELETE", "/api/v1/ordem/homebrew/"+path, nil, 204)
	}
}

func TestHTTPProfileCampaignAndImport(t *testing.T) {
	sc, ctx := scope(t)
	h := api(t, sc)
	sys := systems.NewService(systems.NewRepository(sc.DB))
	systemID, err := sys.OrdemID(ctx)
	must(t, err)
	request(t, h, "PATCH", "/api/v1/me", map[string]any{"name": "HTTP Name", "username": "http_test_user", "avatarUrl": ""}, 200)
	rawRequest(t, h, "PATCH", "/api/v1/me", `{"name":"Name","username":"has spaces"}`, 400)
	request(t, h, "PATCH", "/api/v1/me/preferences", map[string]any{"colorMode": "dark", "sidebarMode": "expanded", "activeThemeId": nil}, 200)
	request(t, h, "PATCH", "/api/v1/me/preferences", map[string]any{"colorMode": "unknown"}, 400)
	request(t, h, "PATCH", "/api/v1/me/preferences", map[string]any{"unknown": "value"}, 400)
	settings := domain.CampaignSettings{Kind: "ordem-paranormal", Classes: domain.CampaignSelection{Mode: "all", AllowedIDs: []string{}}, Origins: domain.CampaignSelection{Mode: "all", AllowedIDs: []string{}}}
	in := domain.CampaignInput{SystemID: systemID, Name: "HTTP campaign", SheetMode: "free", Settings: &settings}
	id := responseID(t, request(t, h, "POST", "/api/v1/campaigns", in, 201))
	request(t, h, "GET", "/api/v1/campaigns/"+id, nil, 200)
	request(t, h, "PATCH", "/api/v1/campaigns/"+id+"/settings", settings, 200)
	request(t, h, "DELETE", "/api/v1/campaigns/"+id, nil, 204)
	req := domain.ImportRequest{Items: []domain.ImportRecord{{Kind: "inventory-definition", SourceID: "00000000-0000-4000-8000-000000000011", Payload: json.RawMessage(`{"name":"HTTP import","kind":"equipment"}`)}}}
	request(t, h, "POST", "/api/v1/local-import/preview", req, 200)
	request(t, h, "POST", "/api/v1/local-import/apply", req, 200)
	request(t, h, "POST", "/api/v1/local-import/apply", map[string]any{"unknown": true}, 400)
}
