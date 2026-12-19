package localimport

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/domain"
)

func TestImporterRejectsInvalidBatchBeforeWriting(t *testing.T) {
	record := domain.ImportRecord{Kind: "campaign", SourceID: "id", Payload: json.RawMessage(`{}`)}
	for _, records := range [][]domain.ImportRecord{{{Kind: "unknown", Payload: json.RawMessage(`{}`)}}, {{Kind: "campaign"}}, {record, record}, make([]domain.ImportRecord, 501)} {
		s := &Importer{}
		for _, run := range []func(context.Context, domain.ImportRequest) (domain.ImportResult, error){s.Preview, s.Apply} {
			if _, err := run(context.Background(), domain.ImportRequest{Items: records}); !errors.Is(err, apperr.ErrInvalid) {
				t.Fatal(err)
			}
		}
	}
}

func TestDecodeImportRejectsUnknownFieldsAndTrailingData(t *testing.T) {
	for _, raw := range []string{`{"unknown":true}`, `{"name":"test"} {}`, `null true`, `{"name":3}`, `{`} {
		if _, err := decodeImport[struct {
			Name string `json:"name"`
		}](json.RawMessage(raw)); !errors.Is(err, apperr.ErrInvalid) {
			t.Fatalf("accepted %s", raw)
		}
	}
	got, err := decodeImport[struct {
		Name string `json:"name"`
	}](json.RawMessage(`{"name":"test"}`))
	if err != nil || got.Name != "test" {
		t.Fatal(got, err)
	}
}
