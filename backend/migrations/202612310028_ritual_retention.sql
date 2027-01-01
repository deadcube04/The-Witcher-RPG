-- +goose Up
CREATE TABLE ordem.character_ritual_retention (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 character_id uuid NOT NULL REFERENCES core.rpg_character(id) ON DELETE CASCADE,
 entry_id uuid NOT NULL REFERENCES core.character_ability(id) ON DELETE RESTRICT,
 ritual_name text NOT NULL,
 effort integer NOT NULL CHECK(effort BETWEEN 1 AND 100000),
 prepared boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX character_ritual_retention_character_idx ON ordem.character_ritual_retention(character_id);
UPDATE ordem.supplement_rule SET reference_only=false,rule_text='Regra opcional: ritual de duração cena pode ficar retido, pagando 1 SAN e reduzindo PE atuais e máximos pelo custo efetivo. Liberar recupera apenas máximo; teste de Ocultismo DT 20+custo bem-sucedido recupera ambos. Perder foco encerra todos. Com conjuração complexa, a preparação exige ritual marcado. Controle disponível na aba Rituais; não aplica automaticamente efeitos narrativos.' WHERE slug='as01-ref-reter-ritual';
-- +goose Down
DROP TABLE ordem.character_ritual_retention;
UPDATE ordem.supplement_rule SET reference_only=true,rule_text='Regra opcional: pode prolongar duração de cena retendo PE atuais e máximos, pagando SAN; a liberação recupera o máximo e Ocultismo pode recuperar os atuais.' WHERE slug='as01-ref-reter-ritual';
