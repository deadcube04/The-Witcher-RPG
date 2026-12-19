package encyclopedia

import (
	"context"
	"errors"
	"strings"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

type listRepo struct {
	Repository
	input ListInput
	err   error
	calls int
}

func (r *listRepo) Identity() string { return "user" }
func (r *listRepo) List(_ context.Context, in ListInput, _, _ string) ([]Summary, bool, []string, error) {
	r.input = in
	r.calls++
	return []Summary{}, false, []string{}, r.err
}

func TestListValidation(t *testing.T) {
	for _, tt := range []struct {
		name   string
		change func(*ListInput)
	}{{"category", func(v *ListInput) { v.Category = "unknown" }}, {"limit", func(v *ListInput) { v.Limit = 51 }}, {"negative limit", func(v *ListInput) { v.Limit = -1 }}, {"query length", func(v *ListInput) { v.Query = strings.Repeat("a", 161) }}, {"null byte", func(v *ListInput) { v.Query = "a\x00b" }}, {"invalid utf8", func(v *ListInput) { v.Query = string([]byte{255}) }}, {"provenance", func(v *ListInput) { v.Provenance = "unknown" }}, {"cursor", func(v *ListInput) { v.Cursor = "bad cursor" }}, {"oversize cursor", func(v *ListInput) { v.Cursor = strings.Repeat("a", 4097) }}} {
		t.Run(tt.name, func(t *testing.T) {
			r := &listRepo{}
			in := ListInput{Category: "weapons"}
			tt.change(&in)
			_, err := NewService(r).List(context.Background(), in)
			if !errors.Is(err, apperr.ErrInvalid) || r.calls != 0 {
				t.Fatal(err, r.calls)
			}
		})
	}
}

func TestListDefaultsAndRepositoryFailure(t *testing.T) {
	failure := errors.New("database unavailable")
	r := &listRepo{err: failure}
	_, err := NewService(r).List(context.Background(), ListInput{Category: "weapons", Query: " query "})
	if !errors.Is(err, failure) {
		t.Fatal(err)
	}
	if r.input.Query != "query" || r.input.Limit != 24 || r.input.Provenance != "all" {
		t.Fatalf("unexpected normalized input: %+v", r.input)
	}
}
