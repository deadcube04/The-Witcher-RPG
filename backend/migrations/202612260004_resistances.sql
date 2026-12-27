-- +goose Up
ALTER TABLE ordem.character_detail ADD COLUMN resistances jsonb NOT NULL DEFAULT '{}'::jsonb;

-- +goose Down
ALTER TABLE ordem.character_detail DROP COLUMN resistances;

