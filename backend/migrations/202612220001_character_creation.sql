-- +goose Up
CREATE TABLE core.character_creation (
 owner_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 creation_id uuid NOT NULL,
 character_id uuid NOT NULL REFERENCES core.rpg_character(id) ON DELETE CASCADE,
 PRIMARY KEY (owner_user_id, creation_id)
);

-- +goose Down
DROP TABLE core.character_creation;
