package campaigns

import (
	"RPG-manager/backend/internal/domain"
	"testing"
)

func TestAssistedStart(t *testing.T) {
	lvl := 1
	for _, tc := range []struct {
		start                *domain.AssistedLevelUpSettings
		split, patent, valid bool
	}{
		{nil, false, false, true},
		{&domain.AssistedLevelUpSettings{InitialNEX: 5}, false, false, true},
		{&domain.AssistedLevelUpSettings{InitialNEX: 99}, false, false, true},
		{&domain.AssistedLevelUpSettings{InitialNEX: 0}, false, false, false},
		{&domain.AssistedLevelUpSettings{InitialNEX: 6}, false, false, false},
		{&domain.AssistedLevelUpSettings{InitialNEX: 0, InitialLevel: &lvl}, true, false, true},
		{&domain.AssistedLevelUpSettings{InitialNEX: 5, InitialLevel: &lvl}, false, false, false},
		{&domain.AssistedLevelUpSettings{InitialNEX: 5}, true, false, false},
		{&domain.AssistedLevelUpSettings{InitialNEX: 5}, false, true, false},
	} {
		if (validateAssistedStart(tc.start, tc.split, tc.patent) == nil) != tc.valid {
			t.Fatalf("unexpected: %+v", tc)
		}
	}
}
