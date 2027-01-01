-- +goose Up
INSERT INTO core.ability_definition(id,rpg_system_id,name,slug,ability_type,description,is_active,source_ref,supplement_id,supplement_page_start,supplement_page_end)
SELECT '5d4fd9e9-93da-523e-82dd-828bb0dcbc15',s.rpg_system_id,'Reter Ritual de Combate','as01-reter-ritual-de-combate','CLASS_POWER','Reação ao alvo negativo sair da linha de efeito: converte a duração retida para cena. Ao perder foco, pode reagir gastando 1 PE por ritual para converter para cena. Requer Int 2 e conjuração de ritual de 1º círculo; depende da regra Reter Ritual.',true,'Arquivos Secretos 01, PDF p. 44',s.id,44,44 FROM core.rpg_supplement s WHERE s.slug='arquivos-secretos-01';
INSERT INTO core.class_ability_unlock(class_id,ability_id,required_progression,rpg_system_id)
SELECT c.id,a.id,15,c.rpg_system_id FROM core.class_definition c JOIN core.ability_definition a ON a.rpg_system_id=c.rpg_system_id WHERE c.slug='ocultista' AND a.slug='as01-reter-ritual-de-combate';
UPDATE ordem.supplement_rule SET rule_text='Poder de ocultista, Int 2 e conjuração de círculo 1. Selecionável com a regra Reter Ritual habilitada. Converte duração retida para cena pela reação adequada, custo de 1 PE por ritual em perda de foco.' WHERE slug='as01-ref-reter-ritual-de-combate';
-- +goose Down
DELETE FROM core.class_ability_unlock WHERE ability_id='5d4fd9e9-93da-523e-82dd-828bb0dcbc15';
DELETE FROM core.ability_definition WHERE id='5d4fd9e9-93da-523e-82dd-828bb0dcbc15';
