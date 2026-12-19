package campaigns

import (
	"context"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

type systemList struct {
	items []domain.System
	err   error
}

func (s systemList) List(context.Context) ([]domain.System, error) { return s.items, s.err }

func TestCreateRejectsUnsupportedSystem(t *testing.T) {
	failure := errors.New("systems unavailable")
	for _, tt := range []struct {
		name    string
		systems systemList
		want    error
	}{{"read failure", systemList{err: failure}, failure}, {"missing", systemList{}, apperr.ErrNotFound}, {"preview", systemList{items: []domain.System{{ID: "id", Slug: "ordem-paranormal", Status: "preview"}}}, apperr.ErrPreview}, {"other system", systemList{items: []domain.System{{ID: "id", Slug: "other", Status: "available"}}}, apperr.ErrPreview}} {
		t.Run(tt.name, func(t *testing.T) {
			_, err := NewService(nil, tt.systems).Create(context.Background(), domain.CampaignInput{SystemID: "id", Name: "Campaign"})
			if !errors.Is(err, tt.want) {
				t.Fatal(err)
			}
		})
	}
}

func TestSelectionValidation(t *testing.T) {
	s := &Service{}
	for _, selection := range []domain.CampaignSelection{{Mode: "invalid", AllowedIDs: []string{}}, {Mode: "all"}, {Mode: "all", AllowedIDs: []string{"id"}}, {Mode: "selected", AllowedIDs: []string{"invalid"}}, {Mode: "selected", AllowedIDs: []string{"00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000001"}}} {
		if err := s.validateSelection(context.Background(), "", selection, "core.class_definition"); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
	if err := s.validateSelection(context.Background(), "", domain.CampaignSelection{Mode: "all", AllowedIDs: []string{}}, "core.class_definition"); err != nil {
		t.Fatal(err)
	}
}
