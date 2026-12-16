package encyclopedia

import (
	"context"
	"fmt"
	"strings"

	"gorm.io/gorm"
)

// Secondary registered sources are fetched in a batch after authorization.
func (r *GORMRepository) secondaryReferences(ctx context.Context, tx *gorm.DB, category string, ids []string) (map[string][]Reference, error) {
	refs := map[string][]Reference{}
	if len(ids) == 0 {
		return refs, nil
	}
	queries := []string{}
	switch category {
	case "weapons", "equipment", "cursed-items":
		for _, table := range []string{"ordem.weapon", "ordem.item_rule", "ordem.special_cursed_item", "ordem.protection", "ordem.ammunition"} {
			queries = append(queries, `SELECT a.item_id::text AS id,a.source_ref FROM `+table+` a WHERE a.item_id IN ? AND a.source_ref IS NOT NULL AND a.source_ref<>''`)
		}
	case "rituals":
		queries = append(queries, `SELECT a.ability_id::text AS id,a.source_ref FROM ordem.ritual a WHERE a.ability_id IN ? AND a.source_ref IS NOT NULL AND a.source_ref<>''`)
	case "classes":
		queries = append(queries, `SELECT a.class_id::text AS id,a.source_ref FROM ordem.class_rule a WHERE a.class_id IN ? AND a.source_ref IS NOT NULL AND a.source_ref<>''`)
	case "rules":
		queries = append(queries, `SELECT 'nex:series' AS id,a.source_ref FROM ordem.nex_rule a WHERE 'nex:series' IN ? AND a.source_ref IS NOT NULL AND a.source_ref<>''`)
		queries = append(queries, `SELECT 'patent:series' AS id,a.source_ref FROM ordem.patent_rule a WHERE 'patent:series' IN ? AND a.source_ref IS NOT NULL AND a.source_ref<>''`)
	}
	if len(queries) > 0 {
		args := make([]interface{}, len(queries))
		for i := range args {
			args[i] = ids
		}
		var rows []struct {
			ID        string
			SourceRef string
		}
		if err := tx.WithContext(ctx).Raw(strings.Join(queries, " UNION "), args...).Scan(&rows).Error; err != nil {
			return nil, fmt.Errorf("encyclopedia secondary references: %w", err)
		}
		for _, v := range rows {
			source := v.SourceRef
			refs[v.ID] = append(refs[v.ID], Reference{SourceRef: &source})
		}
	}
	if category == "powers" {
		return r.classificationReferences(ctx, tx, ids)
	}
	return refs, nil
}
func appendReferences(base, more []Reference) []Reference {
	for _, next := range more {
		exists := false
		for _, previous := range base {
			if sameReference(previous, next) {
				exists = true
				break
			}
		}
		if !exists {
			base = append(base, next)
		}
	}
	return base
}
func sameReference(a, b Reference) bool {
	if (a.Supplement == nil) != (b.Supplement == nil) {
		return false
	}
	if a.Supplement != nil && a.Supplement.ID != b.Supplement.ID {
		return false
	}
	return equalInt(a.PageStart, b.PageStart) && equalInt(a.PageEnd, b.PageEnd) && equalString(a.SourceRef, b.SourceRef)
}
func equalInt(a, b *int) bool       { return a == nil && b == nil || a != nil && b != nil && *a == *b }
func equalString(a, b *string) bool { return a == nil && b == nil || a != nil && b != nil && *a == *b }
