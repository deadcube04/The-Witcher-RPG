package servicetests

import (
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/encyclopedia"
)

func TestClassProgression(t *testing.T) {
	sc, ctx := scope(t)
	catalog := encyclopedia.NewService(encyclopedia.NewRepository(sc))
	classes, err := catalog.List(ctx, encyclopedia.ListInput{Category: "classes", Limit: 50})
	must(t, err)
	ids := map[string]bool{}
	for _, c := range classes.Items {
		ids[c.ID] = true
		d, err := catalog.Detail(ctx, "classes", c.ID)
		must(t, err)
		steps, ok := d.Details["progression"].([]encyclopedia.Progression)
		if !ok {
			t.Fatal("missing progression")
		}
		powers, ok := d.Details["powers"].([]encyclopedia.Progression)
		if !ok {
			t.Fatal("missing powers")
		}
		selectable := map[string]bool{}
		for _, p := range powers {
			if p.AbilityID == nil {
				t.Fatal("missing power identity")
			}
			selectable[*p.AbilityID] = true
		}
		choices, trails := 0, 0
		for _, step := range steps {
			if step.AbilityID != nil && selectable[*step.AbilityID] {
				t.Fatal("selectable power granted automatically")
			}
			switch step.Kind {
			case "choice":
				if step.AbilityID == nil {
					t.Fatal("missing class power slot")
				}
				choices++
			case "trail":
				trails++
			}
		}
		switch c.Attributes["slug"] {
		case "especialista", "combatente", "ocultista":
			if choices != 6 || trails != 4 || len(selectable) == 0 {
				t.Fatalf("%s: %d choices, %d trails, %d powers", c.Name, choices, trails, len(selectable))
			}
		case "sobrevivente":
			if choices != 0 || trails != 2 {
				t.Fatal("invalid survivor schedule")
			}
		}
	}
	trails, err := catalog.List(ctx, encyclopedia.ListInput{Category: "trails", Limit: 50})
	must(t, err)
	for _, trail := range trails.Items {
		id, ok := trail.Attributes["classId"].(string)
		if !ok || !ids[id] {
			t.Fatalf("orphaned trail %s", trail.Name)
		}
	}
}

func TestTrailPendingReviewIsUnavailable(t *testing.T) {
	sc, ctx := scope(t)
	catalog := encyclopedia.NewService(encyclopedia.NewRepository(sc))
	var id string
	must(t, sc.DB.WithContext(ctx).Raw(`SELECT id FROM ordem.supplement_survivor_trail ORDER BY id LIMIT 1`).Scan(&id).Error)
	_, err := catalog.Detail(ctx, "trails", id)
	must(t, err)
	must(t, sc.DB.WithContext(ctx).Exec(`WITH issue AS (
		INSERT INTO ordem.supplement_review_issue (supplement_id, source_page, issue_kind, source_text, handling)
		SELECT supplement_id, source_page, 'test', 'test', 'test' FROM ordem.supplement_survivor_trail WHERE id=?
		RETURNING id
	) INSERT INTO ordem.supplement_review_target (issue_id, target_kind, target_id, field_name)
	SELECT id, 'trail', ?, 'name' FROM issue`, id, id).Error)
	_, err = catalog.Detail(ctx, "trails", id)
	wantError(t, err, apperr.ErrNotFound)
	page, err := catalog.List(ctx, encyclopedia.ListInput{Category: "trails", Limit: 50})
	must(t, err)
	for _, item := range page.Items {
		if item.ID == id {
			t.Fatal("trail pending review is still listed")
		}
	}
}
