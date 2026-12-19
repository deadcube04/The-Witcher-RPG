package media

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"strings"
	"testing"

	"RPG-manager/backend/internal/apperr"
)

func TestValidateImage(t *testing.T) {
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	for _, format := range []string{"png", "jpeg"} {
		t.Run(format, func(t *testing.T) {
			var b bytes.Buffer
			var err error
			if format == "png" {
				err = png.Encode(&b, img)
			} else {
				err = jpeg.Encode(&b, img, nil)
			}
			if err != nil {
				t.Fatal(err)
			}
			got, err := ValidateImage(b.Bytes())
			if err != nil || got != format {
				t.Fatalf("format=%s err=%v", got, err)
			}
			if _, err = ValidateImage(b.Bytes()[:len(b.Bytes())/2]); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal("truncated image accepted")
			}
		})
	}
	for _, data := range [][]byte{nil, []byte("not an image"), make([]byte, MaxBytes+1)} {
		if _, err := ValidateImage(data); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
}

func TestAssociationRejectsForeignUploadsBeforeStorageAccess(t *testing.T) {
	s := &Storage{publicURL: "https://media.example/bucket"}
	if err := s.ValidateAssociation(context.Background(), "", "user", "profile"); err != nil {
		t.Fatal(err)
	}
	for _, url := range []string{"https://foreign.example/file.png", s.publicURL + "/users/other/profile/" + strings.Repeat("a", 64) + ".png", s.publicURL + "/users/user/character/" + strings.Repeat("a", 64) + ".png", s.publicURL + "/users/user/profile/../../file.png", s.publicURL + "/users/user/profile/" + strings.Repeat("z", 64) + ".png"} {
		if err := s.ValidateAssociation(context.Background(), url, "user", "profile"); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatal(err)
		}
	}
}
