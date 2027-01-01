-- +goose Up
-- Preserve existing selections; category and rule ownership is scoped by source.
ALTER TABLE ordem.campaign_supplement_category ADD COLUMN supplement_id uuid;
UPDATE ordem.campaign_supplement_category c SET supplement_id=s.supplement_id
FROM ordem.campaign_supplement s WHERE s.campaign_id=c.campaign_id;
ALTER TABLE ordem.campaign_supplement_category ALTER COLUMN supplement_id SET NOT NULL;

ALTER TABLE ordem.campaign_supplement_rule ADD COLUMN supplement_id uuid;
UPDATE ordem.campaign_supplement_rule c SET supplement_id=s.supplement_id
FROM ordem.campaign_supplement s WHERE s.campaign_id=c.campaign_id;
ALTER TABLE ordem.campaign_supplement_rule ALTER COLUMN supplement_id SET NOT NULL;

ALTER TABLE ordem.character_supplement_rule ADD COLUMN supplement_id uuid;
UPDATE ordem.character_supplement_rule c SET supplement_id=s.supplement_id
FROM ordem.character_supplement s WHERE s.character_id=c.character_id;
ALTER TABLE ordem.character_supplement_rule ALTER COLUMN supplement_id SET NOT NULL;

ALTER TABLE ordem.campaign_supplement_category DROP CONSTRAINT campaign_supplement_category_campaign_id_fkey;
ALTER TABLE ordem.campaign_supplement_rule DROP CONSTRAINT campaign_supplement_rule_campaign_id_fkey;
ALTER TABLE ordem.character_supplement_rule DROP CONSTRAINT character_supplement_rule_character_id_fkey;
ALTER TABLE ordem.campaign_supplement DROP CONSTRAINT campaign_supplement_pkey;
ALTER TABLE ordem.campaign_supplement DROP CONSTRAINT campaign_supplement_campaign_id_supplement_id_key;
ALTER TABLE ordem.campaign_supplement ADD PRIMARY KEY (campaign_id, supplement_id);
ALTER TABLE ordem.character_supplement DROP CONSTRAINT character_supplement_pkey;
ALTER TABLE ordem.character_supplement ADD PRIMARY KEY (character_id, supplement_id);

ALTER TABLE ordem.campaign_supplement_category
    DROP CONSTRAINT campaign_supplement_category_pkey,
    ADD PRIMARY KEY (campaign_id, supplement_id, category),
    ADD FOREIGN KEY (campaign_id, supplement_id) REFERENCES ordem.campaign_supplement(campaign_id, supplement_id) ON DELETE CASCADE;
ALTER TABLE ordem.campaign_supplement_rule
    ADD FOREIGN KEY (campaign_id, supplement_id) REFERENCES ordem.campaign_supplement(campaign_id, supplement_id) ON DELETE CASCADE,
    ADD FOREIGN KEY (rule_id, supplement_id) REFERENCES ordem.supplement_rule(id, supplement_id) ON DELETE RESTRICT;
ALTER TABLE ordem.character_supplement_rule
    ADD FOREIGN KEY (character_id, supplement_id) REFERENCES ordem.character_supplement(character_id, supplement_id) ON DELETE CASCADE,
    ADD FOREIGN KEY (rule_id, supplement_id) REFERENCES ordem.supplement_rule(id, supplement_id) ON DELETE RESTRICT;

-- +goose Down
-- Downgrading only works if no campaign or sheet has multiple sources.
-- Adding the unique primary keys below deliberately fails rather than losing selections.
ALTER TABLE ordem.campaign_supplement_category DROP COLUMN supplement_id;
ALTER TABLE ordem.campaign_supplement_rule DROP COLUMN supplement_id;
ALTER TABLE ordem.character_supplement_rule DROP COLUMN supplement_id;
ALTER TABLE ordem.campaign_supplement DROP CONSTRAINT campaign_supplement_pkey;
ALTER TABLE ordem.character_supplement DROP CONSTRAINT character_supplement_pkey;
ALTER TABLE ordem.campaign_supplement ADD PRIMARY KEY (campaign_id), ADD UNIQUE (campaign_id, supplement_id);
ALTER TABLE ordem.character_supplement ADD PRIMARY KEY (character_id);
ALTER TABLE ordem.campaign_supplement_category
    ADD PRIMARY KEY (campaign_id, category),
    ADD FOREIGN KEY (campaign_id) REFERENCES ordem.campaign_supplement(campaign_id) ON DELETE CASCADE;
ALTER TABLE ordem.campaign_supplement_rule
    ADD FOREIGN KEY (campaign_id) REFERENCES ordem.campaign_supplement(campaign_id) ON DELETE CASCADE;
ALTER TABLE ordem.character_supplement_rule
    ADD FOREIGN KEY (character_id) REFERENCES ordem.character_supplement(character_id) ON DELETE CASCADE;
