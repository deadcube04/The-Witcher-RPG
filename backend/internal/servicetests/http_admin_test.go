package servicetests

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"RPG-manager/backend/internal/observability"
)

func TestHTTPErrorAdministration(t *testing.T) {
	sc, ctx := scope(t)
	must(t, sc.DB.Table("public.users").Where("id=?", sc.UserID).Update("role", "ADMIN").Error)
	h := api(t, sc)
	service := observability.NewService(observability.NewGORMRepository(sc.DB))
	must(t, service.Record(ctx, observability.OccurrenceInput{RequestID: "http-admin-regression", UserID: sc.UserID, Method: "GET", Route: "/__http_admin_test__", Status: 500, ErrorCode: "INTERNAL_ERROR", FailureKind: "test"}))
	w := request(t, h, "GET", "/api/v1/admin/errors/groups?route=/__http_admin_test__&status=500&state=open&page=1&since=2000-01-01T00:00:00Z&until=2099-01-01T00:00:00Z", nil, 200)
	var groups observability.Page[observability.Group]
	must(t, json.Unmarshal(w.Body.Bytes(), &groups))
	if len(groups.Items) != 1 {
		t.Fatal("missing admin error group")
	}
	request(t, h, "PATCH", "/api/v1/admin/errors/groups/"+groups.Items[0].ID, map[string]any{"state": "resolved"}, 204)
	request(t, h, "PATCH", "/api/v1/admin/errors/groups/"+groups.Items[0].ID, map[string]any{"state": "invalid"}, 400)
	w = request(t, h, "GET", "/api/v1/admin/errors/occurrences?requestId=http-admin-regression", nil, 200)
	var occurrences observability.Page[observability.Occurrence]
	must(t, json.Unmarshal(w.Body.Bytes(), &occurrences))
	if len(occurrences.Items) != 1 {
		t.Fatal("missing admin occurrence")
	}
	id := occurrences.Items[0].ID
	request(t, h, "GET", "/api/v1/admin/errors/occurrences/"+id, nil, 200)
	expires := time.Now().Add(time.Hour).UTC()
	request(t, h, "PATCH", "/api/v1/admin/errors/occurrences", map[string]any{"ids": []string{id}, "expiresAt": expires}, 204)
	read, err := service.Occurrence(ctx, id)
	must(t, err)
	if read.ExpiresAt == nil || read.ExpiresAt.Sub(expires).Abs() > time.Millisecond {
		t.Fatal("expiration not persisted")
	}
	request(t, h, "PATCH", "/api/v1/admin/errors/occurrences", map[string]any{"ids": []string{id, id}}, 400)
	request(t, h, "DELETE", "/api/v1/admin/errors/occurrences", map[string]any{"ids": []string{id}}, 204)
	request(t, h, "GET", "/api/v1/admin/errors/occurrences/"+id, nil, 404)
	request(t, h, "GET", "/api/v1/admin/errors/occurrences/invalid", nil, 400)
	w = request(t, h, "GET", "/api/v1/admin/errors/retention", nil, 200)
	var rules struct {
		Rules []observability.RetentionRule `json:"rules"`
	}
	must(t, json.Unmarshal(w.Body.Bytes(), &rules))
	request(t, h, "PUT", "/api/v1/admin/errors/retention", rules, 204)
	for _, query := range []string{"page=0", "status=200", "status=invalid", "state=invalid", "since=invalid", "until=invalid", "requestId=" + strings.Repeat("a", 65), "route=" + strings.Repeat("a", 201)} {
		request(t, h, "GET", "/api/v1/admin/errors/groups?"+query, nil, 400)
	}
}

func TestHTTPLocalBoundaryAndInternalErrorEnvelope(t *testing.T) {
	sc, _ := scope(t)
	h := api(t, sc)
	for _, tt := range []struct {
		name, host, origin string
		status             int
	}{{"foreign host", "foreign.example", "", 400}, {"foreign origin", "127.0.0.1:8080", "https://foreign.example", 403}} {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest("GET", "http://"+tt.host+"/api/health", nil)
			req.Header.Set("Origin", tt.origin)
			w := httptest.NewRecorder()
			h.ServeHTTP(w, req)
			if w.Code != tt.status {
				t.Fatal(w.Code)
			}
		})
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	req := httptest.NewRequest("GET", "http://127.0.0.1:8080/api/v1/me", nil).WithContext(ctx)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != 499 || w.Body.Len() != 0 {
		t.Fatal("expected empty response to disconnected client", w.Code)
	}
	expired, stop := context.WithDeadline(context.Background(), time.Now().Add(-time.Second))
	defer stop()
	w = httptest.NewRecorder()
	h.ServeHTTP(w, req.WithContext(expired))
	if w.Code != 500 {
		t.Fatal(w.Code)
	}
	var envelope struct {
		Error struct{ Code, Message string }
	}
	must(t, json.Unmarshal(w.Body.Bytes(), &envelope))
	if envelope.Error.Code != "INTERNAL_ERROR" || strings.Contains(w.Body.String(), "context canceled") || strings.Contains(w.Body.String(), "SELECT") {
		t.Fatal("internal error details leaked")
	}
}
