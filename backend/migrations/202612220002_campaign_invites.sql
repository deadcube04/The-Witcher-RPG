-- +goose Up
ALTER TABLE core.campaign ADD COLUMN invite_code varchar(22) NOT NULL
 DEFAULT translate(rtrim(encode(uuid_send(gen_random_uuid()), 'base64'), '='), '+/', '-_');
ALTER TABLE core.campaign ADD CONSTRAINT campaign_invite_code_unique UNIQUE (invite_code);

CREATE TABLE core.campaign_invite_access (
 campaign_id uuid NOT NULL REFERENCES core.campaign(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 PRIMARY KEY (campaign_id, user_id)
);

-- +goose Down
DROP TABLE core.campaign_invite_access;
ALTER TABLE core.campaign DROP COLUMN invite_code;
