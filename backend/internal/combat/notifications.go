package combat

import (
	"RPG-manager/backend/internal/apperr"
	"context"
)

type Change struct {
	Revision int64   `json:"revision"`
	Sheets   []Sheet `json:"sheets"`
	Ended    bool    `json:"ended"`
}

// A short read of committed revisions also covers changes from the sheet editor.
// No transaction or connection is retained while waiting for the next change.
func (s *Service) Changes(ctx context.Context, id string) (Change, error) {
	return s.repo.changes(ctx, id)
}
func (r *Repository) changes(ctx context.Context, id string) (Change, error) {
	var rows []struct {
		Revision      int64
		Ended         bool
		ID            string
		SheetRevision int64
	}
	err := r.db.WithContext(ctx).Raw(`SELECT s.revision,s.status='ended' ended,p.reference_id id,(p.state->>'revision')::bigint sheet_revision
 FROM core.combat_scene s LEFT JOIN core.combat_participant p ON p.scene_id=s.id AND p.kind='agent'
 WHERE s.id=? AND s.owner_id=?`, id, r.owner).Scan(&rows).Error
	if err != nil {
		return Change{}, err
	}
	if len(rows) == 0 {
		return Change{}, apperr.ErrNotFound
	}
	v := Change{Revision: rows[0].Revision, Ended: rows[0].Ended, Sheets: []Sheet{}}
	for _, row := range rows {
		if row.ID != "" {
			v.Sheets = append(v.Sheets, Sheet{row.ID, row.SheetRevision})
		}
	}
	return v, nil
}
