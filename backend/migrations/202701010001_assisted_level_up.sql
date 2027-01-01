-- +goose Up
ALTER TABLE ordem.campaign_settings
 ADD COLUMN assisted_start_nex integer,
 ADD COLUMN assisted_start_level integer,
 ADD CONSTRAINT assisted_level_up_start_check CHECK (
   (assisted_start_nex IS NULL AND assisted_start_level IS NULL)
   OR (assisted_start_nex IS NOT NULL AND assisted_start_nex BETWEEN 0 AND 99
       AND (assisted_start_level IS NOT NULL AND assisted_start_level BETWEEN 1 AND 20
            OR (assisted_start_level IS NULL AND (assisted_start_nex=99 OR assisted_start_nex BETWEEN 5 AND 95 AND assisted_start_nex%5=0))))
 );
CREATE TABLE ordem.character_level_up (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES core.campaign(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES core.rpg_character(id) ON DELETE CASCADE,
 from_revision bigint NOT NULL,
 to_revision bigint NOT NULL,
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz,
 UNIQUE(character_id,to_revision)
);
CREATE INDEX character_level_up_pending ON ordem.character_level_up(character_id,to_revision) WHERE completed_at IS NULL;

-- +goose Down
DROP TABLE ordem.character_level_up;
ALTER TABLE ordem.campaign_settings DROP CONSTRAINT assisted_level_up_start_check, DROP COLUMN assisted_start_nex, DROP COLUMN assisted_start_level;
