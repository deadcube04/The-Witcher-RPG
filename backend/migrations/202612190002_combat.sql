-- +goose Up
-- Historical IDs survive deletion of campaigns and catalog entries.
CREATE TABLE core.combat_scene (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, campaign_id uuid NOT NULL, system_id uuid NOT NULL,
 name text NOT NULL, campaign_name text NOT NULL, status text NOT NULL CHECK(status IN ('active','ended')),
 revision bigint NOT NULL CHECK(revision>0), round int NOT NULL CHECK(round>0),
 current_participant_id uuid, started_at timestamptz NOT NULL, ended_at timestamptz,
 CHECK((status='ended')=(ended_at IS NOT NULL))
);
CREATE UNIQUE INDEX combat_one_active ON core.combat_scene(owner_id) WHERE status='active';
CREATE INDEX combat_campaign ON core.combat_scene(owner_id,campaign_id,started_at DESC,id DESC);
CREATE TABLE core.combat_participant (
 id uuid PRIMARY KEY, scene_id uuid NOT NULL REFERENCES core.combat_scene, kind text NOT NULL CHECK(kind IN ('agent','npc','threat')),
 reference_id uuid, position int NOT NULL, state jsonb NOT NULL,
 UNIQUE(scene_id,id), CHECK((kind='npc')=(reference_id IS NULL)),
 CHECK((state->>'failures')::int BETWEEN 0 AND 3)
);
CREATE UNIQUE INDEX combat_sheet_once ON core.combat_participant(scene_id,reference_id) WHERE kind='agent';
CREATE INDEX combat_order ON core.combat_participant(scene_id,position);
ALTER TABLE core.combat_scene ADD FOREIGN KEY(id,current_participant_id) REFERENCES core.combat_participant(scene_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE core.combat_effect (
 id uuid PRIMARY KEY, participant_id uuid NOT NULL REFERENCES core.combat_participant,
 definition_id uuid NOT NULL, started int NOT NULL, expires int NOT NULL CHECK(expires>started), state jsonb NOT NULL
);
CREATE INDEX combat_active_effects ON core.combat_effect(participant_id);
CREATE TABLE core.combat_command (
 owner_id uuid NOT NULL, command_id uuid NOT NULL, scene_id uuid NOT NULL REFERENCES core.combat_scene,
 operation text NOT NULL, content jsonb NOT NULL, revision bigint NOT NULL, receipt jsonb NOT NULL,
 PRIMARY KEY(owner_id,command_id)
);
CREATE TABLE core.combat_event (
 id uuid PRIMARY KEY, scene_id uuid NOT NULL REFERENCES core.combat_scene, sequence bigint NOT NULL,
 round int NOT NULL, happened_at timestamptz NOT NULL, author_id uuid, kind text NOT NULL,
 version int NOT NULL DEFAULT 1, data jsonb NOT NULL, corrected_id uuid, command_id uuid NOT NULL,
 UNIQUE(scene_id,sequence), UNIQUE(scene_id,id),
 FOREIGN KEY(scene_id,author_id) REFERENCES core.combat_participant(scene_id,id),
 FOREIGN KEY(scene_id,corrected_id) REFERENCES core.combat_event(scene_id,id)
);
CREATE INDEX combat_author ON core.combat_event(scene_id,author_id,sequence);
CREATE TABLE core.combat_event_target (
 scene_id uuid NOT NULL, event_id uuid NOT NULL, participant_id uuid NOT NULL,
 result jsonb NOT NULL, PRIMARY KEY(event_id,participant_id),
 FOREIGN KEY(scene_id,event_id) REFERENCES core.combat_event(scene_id,id),
 FOREIGN KEY(scene_id,participant_id) REFERENCES core.combat_participant(scene_id,id)
);
CREATE INDEX combat_target ON core.combat_event_target(participant_id,event_id);
CREATE TABLE core.combat_snapshot (
 scene_id uuid NOT NULL REFERENCES core.combat_scene, stage text NOT NULL CHECK(stage IN ('active','ended')),
 recorded_at timestamptz NOT NULL DEFAULT now(), version int NOT NULL DEFAULT 1,
 participants jsonb NOT NULL, PRIMARY KEY(scene_id,stage)
);
CREATE TABLE ordem.condition_reminder (
 definition_id uuid PRIMARY KEY REFERENCES core.condition_definition ON DELETE CASCADE,
 description text NOT NULL, nature text NOT NULL
);
INSERT INTO ordem.condition_reminder
 SELECT d.id, CASE d.slug WHEN 'atordoado' THEN 'Não age' ELSE 'Penalidade em testes' END,'negative'
 FROM core.condition_definition d JOIN core.rpg_system s ON s.id=d.rpg_system_id
 WHERE s.slug='ordem-paranormal' AND d.slug IN ('atordoado','cego','abalado')
 ON CONFLICT DO NOTHING;

-- +goose Down
-- +goose StatementBegin
DO $$ BEGIN RAISE EXCEPTION 'Back up combat history and restore the compatible database'; END $$;
-- +goose StatementEnd
