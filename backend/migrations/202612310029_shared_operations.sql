-- +goose Up
CREATE TABLE ordem.campaign_operation_participant (
 operation_id uuid NOT NULL REFERENCES ordem.campaign_operation(id) ON DELETE CASCADE,
 character_id uuid NOT NULL REFERENCES core.rpg_character(id) ON DELETE CASCADE,
 PRIMARY KEY(operation_id,character_id)
);
INSERT INTO ordem.supplement_operation_template(supplement_id,kind,title,metric_label,rule_summary,page_start,initial_goal,initial_progress)
SELECT supplement_id,'transmission',name,'Usos acompanhados',rule_text,source_page_start,1,0
FROM ordem.supplement_rule WHERE slug IN ('as05-ref-conexao-comunicativa','as05-ref-sincronia-conectiva','as05-ref-transmissao-de-pericia','as05-ref-transmissao-de-poder','as05-ref-transmissao-de-ritual');
-- +goose Down
DELETE FROM ordem.supplement_operation_template WHERE kind='transmission' AND title IN ('Conexão Comunicativa','Sincronia Conectiva','Transmissão de Perícia','Transmissão de Poder','Transmissão de Ritual');
DROP TABLE ordem.campaign_operation_participant;
