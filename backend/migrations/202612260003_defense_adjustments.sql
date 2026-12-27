-- +goose Up
ALTER TABLE ordem.character_detail
    ADD COLUMN defense_abilities integer NOT NULL DEFAULT 0,
    ADD COLUMN defense_conditions integer NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE ordem.character_detail
    DROP COLUMN defense_abilities,
    DROP COLUMN defense_conditions;
