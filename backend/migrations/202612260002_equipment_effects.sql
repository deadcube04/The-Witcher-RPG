-- +goose Up
CREATE TABLE ordem.character_item_curse (
    inventory_entry_id uuid NOT NULL REFERENCES core.character_item(id) ON DELETE CASCADE,
    curse_id uuid NOT NULL REFERENCES ordem.curse_definition(id) ON DELETE RESTRICT,
    PRIMARY KEY (inventory_entry_id, curse_id)
);

CREATE VIEW ordem.character_item_effect AS
SELECT x.inventory_entry_id, m.id, m.slug, m.category_increase, false AS curse
FROM ordem.character_item_modification x JOIN ordem.item_modification m ON m.id=x.modification_id
UNION ALL
SELECT x.inventory_entry_id, c.id, c.slug, 1, true
FROM ordem.character_item_curse x JOIN ordem.curse_definition c ON c.id=x.curse_id;

-- +goose Down
DROP VIEW ordem.character_item_effect;
DROP TABLE ordem.character_item_curse;
