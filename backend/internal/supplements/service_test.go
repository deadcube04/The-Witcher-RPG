package supplements

import (
	"context"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

func TestPowersDisabledByCampaign(t *testing.T) {
	s := NewService(nil, "user")
	powers, err := s.Powers(context.Background(), "supplement", "character", domain.OrdemData{}, false, false)
	if err != nil || len(powers) != 0 {
		t.Fatal(powers, err)
	}
	err = s.SetPower(context.Background(), "supplement", "character", domain.OrdemData{}, false, false, "power", true)
	if !errors.Is(err, apperr.ErrCampaignRestriction) {
		t.Fatal(err)
	}
}

func TestResolveRejectsUnknownTargetsAndEmptyChanges(t *testing.T) {
	s := NewService(nil, "user")
	for _, change := range []Correction{{}, {TargetKind: "unknown", FieldName: "name", NewValue: "New", Justification: "A meaningful correction"}} {
		if err := s.Resolve(context.Background(), "supplement", "issue", change); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
}
