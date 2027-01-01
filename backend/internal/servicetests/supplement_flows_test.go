package servicetests

import (
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/characters"
	"RPG-manager/backend/internal/domain"
	"RPG-manager/backend/internal/supplements"
)

func TestSupplementReviewCorrectionAndAudit(t *testing.T) {
	sc, ctx := scope(t)
	s := supplements.NewService(sc.DB, sc.UserID)
	var page struct {
		SupplementID string
		PDFPage      int
	}
	must(t, sc.DB.Table("core.supplement_page").Select("supplement_id,pdf_page").Order("pdf_page").Take(&page).Error)
	var testSupplementID string
	must(t, sc.DB.Raw("INSERT INTO core.rpg_supplement(rpg_system_id,slug,name,edition,source_title,pdf_pages) SELECT rpg_system_id,'test-review-supplement','Test review supplement',edition,source_title,pdf_pages FROM core.rpg_supplement WHERE id=? RETURNING id", page.SupplementID).Scan(&testSupplementID).Error)
	must(t, sc.DB.Exec("INSERT INTO core.supplement_page(supplement_id,pdf_page,source_file,raw_text,sha256) SELECT ?,pdf_page,source_file,raw_text,sha256 FROM core.supplement_page WHERE supplement_id=? AND pdf_page=?", testSupplementID, page.SupplementID, page.PDFPage).Error)
	page.SupplementID = testSupplementID
	var ruleID, issueID string
	must(t, sc.DB.Raw("INSERT INTO ordem.supplement_rule(supplement_id,slug,name,is_optional,rule_text,source_page_start,source_page_end) VALUES (?,'test-review-rule','Original rule',true,'Original text',?,?) RETURNING id", page.SupplementID, page.PDFPage, page.PDFPage).Scan(&ruleID).Error)
	must(t, sc.DB.Raw("INSERT INTO ordem.supplement_review_issue(supplement_id,source_page,issue_kind,source_text,handling) VALUES (?,?,'test_review','Test source','Test handling') RETURNING id", page.SupplementID, page.PDFPage).Scan(&issueID).Error)
	candidates, err := s.Candidates(ctx, page.SupplementID, issueID)
	must(t, err)
	found := false
	for _, c := range candidates {
		if c.ID == ruleID {
			found = true
		}
	}
	if !found {
		t.Fatal("rule missing from candidates on source page")
	}
	must(t, s.LinkTarget(ctx, page.SupplementID, issueID, "rule", ruleID, "name"))
	hidden, err := s.HiddenTargets(ctx, page.SupplementID, []string{"rule"})
	must(t, err)
	if !hidden[ruleID] {
		t.Fatal("unreviewed rule must be hidden")
	}
	source, err := s.IssueSource(ctx, page.SupplementID, issueID)
	must(t, err)
	if source.PDFPage != page.PDFPage {
		t.Fatal("wrong source page")
	}
	current, err := s.CurrentValue(ctx, page.SupplementID, "rule", ruleID, "name")
	must(t, err)
	if current != "Original rule" {
		t.Fatal(current)
	}
	change := supplements.Correction{TargetKind: "rule", TargetID: ruleID, FieldName: "name", ExpectedValue: "Stale name", NewValue: "Corrected rule", Justification: "Confirmed against source page"}
	wantError(t, s.Resolve(ctx, page.SupplementID, issueID, change), supplements.ErrValueChanged)
	current, err = s.CurrentValue(ctx, page.SupplementID, "rule", ruleID, "name")
	must(t, err)
	if current != "Original rule" {
		t.Fatal("stale correction mutated data")
	}
	change.ExpectedValue = current
	must(t, s.Resolve(ctx, page.SupplementID, issueID, change))
	current, err = s.CurrentValue(ctx, page.SupplementID, "rule", ruleID, "name")
	must(t, err)
	if current != "Corrected rule" {
		t.Fatal("correction not persisted")
	}
	hidden, err = s.HiddenTargets(ctx, page.SupplementID, []string{"rule"})
	must(t, err)
	if hidden[ruleID] {
		t.Fatal("resolved rule remains hidden")
	}
	var audit struct{ PreviousValue, NewValue, ActorUserID string }
	must(t, sc.DB.Table("ordem.supplement_review_audit").Select("previous_value,new_value,actor_user_id").Where("issue_id=?", issueID).Take(&audit).Error)
	if audit.PreviousValue != "Original rule" || audit.NewValue != "Corrected rule" || audit.ActorUserID != sc.UserID {
		t.Fatalf("invalid correction audit: %+v", audit)
	}
	wantError(t, s.Resolve(ctx, page.SupplementID, issueID, change), supplements.ErrIssueResolved)
	wantError(t, s.LinkTarget(ctx, page.SupplementID, issueID, "rule", ruleID, "name"), supplements.ErrIssueResolved)
	_, err = s.CurrentValue(ctx, page.SupplementID, "rule", missingID, "name")
	wantError(t, err, apperr.ErrNotFound)
}

func TestCharacterAlternativeProgressions(t *testing.T) {
	for _, mode := range []string{"level-nex", "patent", "survivor"} {
		t.Run(mode, func(t *testing.T) {
			sc, ctx := scope(t)
			c := newCharacter(t, sc, ctx)
			service := characters.NewCharacter(sc)
			catalog, err := supplements.NewService(sc.DB, sc.UserID).Catalog(ctx)
			must(t, err)
			if len(catalog) == 0 {
				t.Fatal("missing supplement fixture")
			}
			var supp = catalog[0]
			for _, candidate := range catalog {
				if candidate.Slug == "sobrevivendo-ao-horror" {
					supp = candidate
					break
				}
			}
			if supp.Slug != "sobrevivendo-ao-horror" {
				t.Fatal("missing Sobrevivendo ao Horror fixture")
			}
			draft := input(c)
			draft.SupplementID = &supp.ID
			draft.SupplementRuleIDs = []string{}
			d := &draft.SystemData
			d.ProgressionMode = mode
			findRule := func(slug string) string {
				t.Helper()
				for _, r := range supp.Rules {
					if r.Slug == slug {
						return r.ID
					}
				}
				t.Fatalf("missing rule %s", slug)
				return ""
			}
			switch mode {
			case "level-nex":
				level := 20
				d.Level = &level
				draft.SupplementRuleIDs = []string{findRule("nex-experiencia")}
			case "patent":
				patent := "operador"
				d.Patent = &patent
				draft.SupplementRuleIDs = []string{findRule("evolucao-por-patentes")}
			case "survivor":
				if supp.Survivor == nil {
					t.Fatal("missing survivor fixture")
				}
				stage := 1
				d.ClassID = ""
				d.NEX = 0
				d.SurvivorClassID = &supp.Survivor.ID
				d.SurvivorStage = &stage
			}
			saved, err := service.Update(ctx, c.ID, draft)
			must(t, err)
			if saved.SystemData.ProgressionMode != mode {
				t.Fatal("mode not persisted")
			}
			if mode == "patent" && (saved.SystemData.Resources.Determination == nil || saved.SystemData.Resources.Effort.Maximum != 0 || saved.SystemData.Resources.Sanity.Maximum != 0) {
				t.Fatal("patent resources incorrect")
			}
			if mode == "survivor" {
				next := input(saved)
				next.SystemData.ProgressionMode = "nex"
				next.SystemData.ClassID = c.SystemData.ClassID
				next.SystemData.NEX = 5
				next.SystemData.SurvivorClassID = nil
				next.SystemData.SurvivorStage = nil
				_, err = service.Update(ctx, c.ID, next)
				wantError(t, err, apperr.ErrInvalid)
			}
			reference, err := supplements.NewService(sc.DB, sc.UserID).Reference(ctx, c.ID)
			must(t, err)
			if reference.SupplementID == nil || *reference.SupplementID != supp.ID {
				t.Fatal("supplement reference missing")
			}
			// Persisting the same snapshot exercises reading every alternative mode.
			_, err = service.Update(ctx, c.ID, input(saved))
			must(t, err)
		})
	}
}

func TestSupplementPowerSelection(t *testing.T) {
	sc, ctx := scope(t)
	c := newCharacter(t, sc, ctx)
	s := supplements.NewService(sc.DB, sc.UserID)
	catalog, err := s.Catalog(ctx)
	must(t, err)
	if len(catalog) == 0 {
		t.Fatal("missing supplement")
	}
	d := c.SystemData
	d.NEX = 99
	powers, err := s.Powers(ctx, catalog[0].ID, c.ID, d, true, true)
	must(t, err)
	if len(powers) == 0 {
		t.Fatal("missing powers fixture")
	}
	power := powers[0]
	must(t, s.SetPower(ctx, catalog[0].ID, c.ID, d, true, true, power.ID, true))
	must(t, s.SetPower(ctx, catalog[0].ID, c.ID, d, true, true, power.ID, true))
	list, err := s.Powers(ctx, catalog[0].ID, c.ID, d, true, true)
	must(t, err)
	selected := false
	for _, p := range list {
		if p.ID == power.ID && p.Selected {
			selected = true
		}
	}
	if !selected {
		t.Fatal("power not selected")
	}
	must(t, s.SetPower(ctx, catalog[0].ID, c.ID, d, true, true, power.ID, false))
	wantError(t, s.SetPower(ctx, catalog[0].ID, c.ID, domain.OrdemData{}, false, false, power.ID, true), apperr.ErrCampaignRestriction)
}
