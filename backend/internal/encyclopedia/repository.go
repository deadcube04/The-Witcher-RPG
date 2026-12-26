package encyclopedia

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"

	"RPG-manager/backend/internal/apperr"
	"RPG-manager/backend/internal/dbscope"

	"gorm.io/gorm"
)

type GORMRepository struct {
	db     *gorm.DB
	userID string
}

func NewRepository(scope *dbscope.Scope) *GORMRepository {
	return &GORMRepository{db: scope.DB, userID: scope.UserID}
}
func (r *GORMRepository) Identity() string { return r.userID }

type Row struct {
	ID             string
	Name           string
	Description    *string
	OwnerID        *string
	SupplementID   *string
	SupplementName *string
	PageStart      *int
	PageEnd        *int
	SourceRef      *string
	Attributes     []byte
	Properties     []byte
	SortKey        string
}

const sourceColumns = `(id,name,description,owner_id,supplement_id,page_start,page_end,source_ref,attributes,properties)`

func cte(category string) string {
	return `WITH identity AS (SELECT ?::uuid AS user_id), entries` + sourceColumns + ` AS (` + source(category) + `) `
}

const readColumns = `e.id,e.name,e.description,e.owner_id,e.supplement_id,s.name AS supplement_name,e.page_start,e.page_end,e.source_ref,e.attributes,e.properties,lower(e.name) COLLATE "C" AS sort_key`
const readJoins = ` FROM entries e LEFT JOIN core.rpg_supplement s ON s.id::text=e.supplement_id `

func (r *GORMRepository) List(ctx context.Context, in ListInput, afterName, afterID string) ([]Summary, bool, []string, error) {
	items := []Summary{}
	keys := []string{}
	var hasEntries bool
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		base := cte(in.Category)
		if err := tx.Raw(base+`SELECT EXISTS(SELECT 1 FROM entries)`, r.userID).Scan(&hasEntries).Error; err != nil {
			return fmt.Errorf("encyclopedia category visibility: %w", err)
		}
		args := []interface{}{r.userID}
		where := ` WHERE true`
		if in.Provenance == "official" {
			where += ` AND e.owner_id IS NULL`
		}
		if in.Provenance == "homebrew" {
			where += ` AND e.owner_id IS NOT NULL`
		}
		if in.Query != "" {
			literal := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`).Replace(in.Query)
			where += ` AND e.name ILIKE ? ESCAPE E'\\'`
			args = append(args, "%"+literal+"%")
		}
		if afterID != "" {
			where += ` AND (lower(e.name) COLLATE "C",e.id COLLATE "C") > (? COLLATE "C",? COLLATE "C")`
			args = append(args, afterName, afterID)
		}
		args = append(args, in.Limit+1)
		var rows []Row
		if err := tx.Raw(base+`SELECT `+readColumns+readJoins+where+` ORDER BY lower(e.name) COLLATE "C",e.id COLLATE "C" LIMIT ?`, args...).Scan(&rows).Error; err != nil {
			return fmt.Errorf("encyclopedia list: %w", err)
		}
		for _, v := range rows {
			s, err := v.summary(in.Category)
			if err != nil {
				return err
			}
			items = append(items, s)
			keys = append(keys, v.SortKey)
		}
		ids := make([]string, len(items))
		for i, item := range items {
			ids[i] = item.ID
		}
		refs, err := r.secondaryReferences(ctx, tx, in.Category, ids)
		if err != nil {
			return err
		}
		for i := range items {
			items[i].References = appendReferences(items[i].References, refs[items[i].ID])
		}
		return nil
	}, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	return items, hasEntries, keys, err
}
func (v Row) references() []Reference {
	out := []Reference{}
	if v.SupplementID == nil && v.PageStart == nil && v.PageEnd == nil && (v.SourceRef == nil || *v.SourceRef == "") {
		return out
	}
	ref := Reference{PageStart: v.PageStart, PageEnd: v.PageEnd, SourceRef: v.SourceRef}
	if v.SupplementID != nil && v.SupplementName != nil {
		ref.Supplement = &Supplement{ID: *v.SupplementID, Name: *v.SupplementName}
	}
	return append(out, ref)
}
func (v Row) summary(category string) (Summary, error) {
	attrs := map[string]interface{}{}
	if err := json.Unmarshal(v.Attributes, &attrs); err != nil {
		return Summary{}, fmt.Errorf("decode encyclopedia attributes: %w", err)
	}
	attrs["category"] = category
	provenance := "official"
	if v.OwnerID != nil {
		provenance = "homebrew"
	}
	var summary *string
	if v.Description != nil && *v.Description != "" {
		runes := []rune(*v.Description)
		if len(runes) > 240 {
			runes = runes[:240]
		}
		s := string(runes)
		summary = &s
	}
	if category == "elements" {
		summary = nil
		if phrase, ok := attrs["guidePhrase"].(string); ok && strings.TrimSpace(phrase) != "" {
			summary = &phrase
		}
	}
	return Summary{ID: v.ID, Category: category, Name: v.Name, Provenance: provenance, Summary: summary, References: v.references(), Attributes: attrs}, nil
}
func (r *GORMRepository) Detail(ctx context.Context, category, id string) (Detail, error) {
	var out Detail
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var rows []Row
		if err := tx.Raw(cte(category)+`SELECT `+readColumns+readJoins+` WHERE e.id=?`, r.userID, id).Scan(&rows).Error; err != nil {
			return fmt.Errorf("encyclopedia detail: %w", err)
		}
		if len(rows) == 0 {
			return apperr.ErrNotFound
		}
		v := rows[0]
		s, err := v.summary(category)
		if err != nil {
			return err
		}
		properties := []Property{}
		if err := json.Unmarshal(v.Properties, &properties); err != nil {
			return fmt.Errorf("decode encyclopedia properties: %w", err)
		}
		out = Detail{Summary: s, Description: v.Description, Details: map[string]interface{}{"category": category, "properties": properties}}
		refs, err := r.secondaryReferences(ctx, tx, category, []string{id})
		if err != nil {
			return err
		}
		out.References = appendReferences(out.References, refs[id])
		return r.relations(ctx, tx, &out)
	}, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	return out, err
}
