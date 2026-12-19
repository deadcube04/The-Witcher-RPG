package supplements

import (
	"errors"
	"reflect"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

func TestExpandRuleFamiliesAndDependencies(t *testing.T) {
	parent := "parent"
	child := "child"
	rules := []Rule{{ID: "grandchild", ParentID: &child}, {ID: "child", ParentID: &parent}, {ID: "parent"}, {ID: "patent", Slug: "evolucao-por-patentes"}, {ID: "sanity", Slug: "jogando-sem-sanidade"}}
	for _, tt := range []struct {
		name      string
		ids, want []string
		invalid   bool
	}{{name: "empty", ids: []string{}, want: []string{}}, {name: "recursive descendants", ids: []string{"parent"}, want: []string{"grandchild", "child", "parent"}}, {name: "dependency", ids: []string{"patent"}, want: []string{"patent", "sanity"}}, {name: "case normalized", ids: []string{"PARENT"}, want: []string{"grandchild", "child", "parent"}}, {name: "duplicate", ids: []string{"parent", "PARENT"}, invalid: true}, {name: "unknown", ids: []string{"missing"}, invalid: true}} {
		t.Run(tt.name, func(t *testing.T) {
			got, err := ExpandRuleIDs(rules, tt.ids)
			if tt.invalid {
				if !errors.Is(err, apperr.ErrInvalid) {
					t.Fatal(err)
				}
				return
			}
			if err != nil || !reflect.DeepEqual(got, tt.want) {
				t.Fatal(got, err)
			}
		})
	}
	_, err := ExpandRuleIDs([]Rule{{ID: "patent", Slug: "evolucao-por-patentes"}}, []string{"patent"})
	if !errors.Is(err, apperr.ErrInvalid) {
		t.Fatal("patent enabled without sanity dependency")
	}
}
