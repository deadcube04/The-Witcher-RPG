package campaigns

import (
	"RPG-manager/backend/internal/apperr"
	"context"
	"errors"
	"testing"
)

func TestResolveInviteRejectsMalformedCode(t *testing.T) {
	for _, code := range []string{"", "abc", "AAAAAAAAAAAAAAAAAAAAA+", "AAAAAAAAAAAAAAAAAAAAAB", "AAAAAAAAAAAAAAAAAAAAAAA"} {
		_, err := NewService(nil, nil).ResolveInvite(context.Background(), code)
		if !errors.Is(err, apperr.ErrInvalid) {
			t.Fatalf("%q: expected invalid code, got %v", code, err)
		}
	}
}
