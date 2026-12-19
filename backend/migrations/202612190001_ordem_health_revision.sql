-- +goose Up
ALTER TABLE core.character_sheet ADD COLUMN revision bigint NOT NULL DEFAULT 1 CHECK(revision > 0);

UPDATE core.character_resource cr
SET current_value = cr.current_value + cr.temporary_value, temporary_value = 0
FROM core.resource_definition d JOIN core.rpg_system s ON s.id=d.rpg_system_id
WHERE d.id=cr.resource_id AND s.slug='ordem-paranormal' AND d.slug='pontos-de-vida'
AND cr.temporary_value > 0 AND EXISTS (
 SELECT 1 FROM core.character_sheet sh WHERE sh.character_id=cr.character_id
);

-- +goose Down
-- Old balances cannot be reconstructed after play. Restore the pre-upgrade backup.
-- +goose StatementBegin
DO $$ BEGIN RAISE EXCEPTION 'Restore the pre-upgrade backup'; END $$;
-- +goose StatementEnd
