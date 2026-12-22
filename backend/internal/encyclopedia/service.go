package encyclopedia

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"strconv"
	"strings"
	"unicode/utf8"

	"RPG-manager/backend/internal/apperr"
)

type Repository interface {
	List(context.Context, ListInput, string, string) ([]Summary, bool, []string, error)
	Detail(context.Context, string, string) (Detail, error)
	Identity() string
}
type Service struct{ repo Repository }

func NewService(repo Repository) *Service { return &Service{repo: repo} }

func ValidCategory(category string) bool {
	switch category {
	case "elements", "weapons", "rituals", "origins", "trails", "classes", "modifications", "powers", "equipment", "cursed-items", "rules":
		return true
	default:
		return false
	}
}

type cursor struct {
	Version     int    `json:"v"`
	Fingerprint string `json:"f"`
	Name        string `json:"n"`
	ID          string `json:"i"`
}

func (s *Service) fingerprint(in ListInput) string {
	h := sha256.Sum256([]byte(strings.Join([]string{s.repo.Identity(), in.Category, in.Query, in.Provenance, strconv.Itoa(in.Limit)}, "\x00")))
	return hex.EncodeToString(h[:])
}
func (s *Service) List(ctx context.Context, in ListInput) (Page, error) {
	in.Query = strings.TrimSpace(in.Query)
	if in.Provenance == "" {
		in.Provenance = "all"
	}
	if in.Limit == 0 {
		in.Limit = 24
	}
	if !ValidCategory(in.Category) || utf8.RuneCountInString(in.Query) > 160 || !utf8.ValidString(in.Query) || strings.ContainsRune(in.Query, 0) || in.Limit < 1 || in.Limit > 50 || (in.Provenance != "all" && in.Provenance != "official" && in.Provenance != "homebrew") {
		return Page{}, apperr.ErrInvalid
	}
	var after cursor
	if in.Cursor != "" {
		if len(in.Cursor) > 4096 {
			return Page{}, apperr.ErrInvalid
		}
		b, err := base64.RawURLEncoding.DecodeString(in.Cursor)
		if err != nil {
			return Page{}, apperr.ErrInvalid
		}
		decoder := json.NewDecoder(strings.NewReader(string(b)))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&after) != nil || after.Version != 1 || after.Fingerprint != s.fingerprint(in) || after.Name == "" || !utf8.ValidString(after.Name) || utf8.RuneCountInString(after.Name) > 180 || strings.ContainsRune(after.Name, 0) || !validIdentity(in.Category, after.ID) {
			return Page{}, apperr.ErrInvalid
		}
		var trailing interface{}
		if !errors.Is(decoder.Decode(&trailing), io.EOF) {
			return Page{}, apperr.ErrInvalid
		}
	}
	items, hasEntries, keys, err := s.repo.List(ctx, in, after.Name, after.ID)
	if err != nil {
		return Page{}, err
	}
	page := Page{Items: items, CategoryHasEntries: hasEntries}
	if len(items) > in.Limit {
		page.Items = items[:in.Limit]
		last := page.Items[in.Limit-1]
		b, err := json.Marshal(cursor{1, s.fingerprint(in), keys[in.Limit-1], last.ID})
		if err != nil {
			return Page{}, err
		}
		encoded := base64.RawURLEncoding.EncodeToString(b)
		page.NextCursor = &encoded
	}
	return page, nil
}
func (s *Service) Detail(ctx context.Context, category, id string) (Detail, error) {
	if !ValidCategory(category) || !validIdentity(category, id) {
		return Detail{}, apperr.ErrInvalid
	}
	return s.repo.Detail(ctx, category, id)
}
