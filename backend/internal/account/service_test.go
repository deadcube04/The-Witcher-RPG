package account

import (
	"context"
	"errors"
	"strings"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

type profileRepo struct {
	ProfilePreferencesRepository
	profile domain.Profile
	err     error
	writes  int
}

func (r *profileRepo) Profile(context.Context) (domain.Profile, error) { return r.profile, r.err }
func (r *profileRepo) UpdateProfile(_ context.Context, name, username, avatar string) (domain.Profile, error) {
	r.writes++
	r.profile = domain.Profile{Name: name, Username: username, AvatarURL: avatar}
	return r.profile, nil
}

type imageValidator struct {
	err   error
	calls int
}

func (v *imageValidator) ValidateAssociation(context.Context, string, string, string) error {
	v.calls++
	return v.err
}

func TestProfileValidationDoesNotWrite(t *testing.T) {
	for _, tt := range []struct{ name, username string }{{"", "user"}, {strings.Repeat("a", 161), "user"}, {"Name", "a"}, {"Name", strings.Repeat("a", 41)}} {
		r := &profileRepo{}
		s := NewService(r, nil, nil, "")
		_, err := s.UpdateProfile(context.Background(), tt.name, tt.username, "")
		if !errors.Is(err, apperr.ErrInvalid) || r.writes != 0 {
			t.Fatal(err, r.writes)
		}
	}
}

func TestProfileAvatarOwnershipAndFailures(t *testing.T) {
	failure := errors.New("storage failure")
	for _, tt := range []struct {
		name, oldAvatar, avatar string
		readErr, imageErr       error
		wantCalls, wantWrites   int
		wantErr                 error
	}{
		{name: "unchanged avatar", oldAvatar: "existing", avatar: "existing", wantWrites: 1},
		{name: "removing avatar", oldAvatar: "existing", wantWrites: 1},
		{name: "new valid avatar", avatar: "new", wantCalls: 1, wantWrites: 1},
		{name: "foreign avatar", avatar: "foreign", imageErr: apperr.ErrInvalid, wantCalls: 1, wantErr: apperr.ErrInvalid},
		{name: "storage failure", avatar: "new", imageErr: failure, wantCalls: 1, wantErr: failure},
		{name: "profile failure", readErr: failure, wantErr: failure},
	} {
		t.Run(tt.name, func(t *testing.T) {
			r := &profileRepo{profile: domain.Profile{AvatarURL: tt.oldAvatar}, err: tt.readErr}
			v := &imageValidator{err: tt.imageErr}
			s := NewService(r, nil, v, "user")
			_, err := s.UpdateProfile(context.Background(), " Name ", " user ", tt.avatar)
			if !errors.Is(err, tt.wantErr) || v.calls != tt.wantCalls || r.writes != tt.wantWrites {
				t.Fatalf("error=%v image calls=%d writes=%d", err, v.calls, r.writes)
			}
		})
	}
}
