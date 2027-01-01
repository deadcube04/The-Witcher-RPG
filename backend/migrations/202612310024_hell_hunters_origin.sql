-- +goose Up
INSERT INTO core.origin_definition(id,rpg_system_id,name,slug,description,source_ref,supplement_id,supplement_page_start,supplement_page_end)
VALUES ('a9a4aef2-bc96-5598-9c92-d1dca6e78e09',(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal'),'Treinado pela Hell Hunters','as09-treinado-pela-hell-hunters','Agente treinado pela equipe; escolha o par de perícias Luta e Fortitude ou Pontaria e Reflexos.','Arquivos Secretos 09, PDF p. 38',(SELECT id FROM core.rpg_supplement WHERE slug='arquivos-secretos-09'),38,38);
INSERT INTO core.ability_definition(id,rpg_system_id,name,slug,ability_type,description,is_active,source_ref,supplement_id,supplement_page_start,supplement_page_end)
VALUES ('30cca0d0-b7a7-5ed6-97b9-7eaf4fcf22d6',(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal'),'Treinamento com Arsenal','as09-treinamento-com-arsenal','ORIGIN_POWER','No RPG, recebe proficiência em armas táticas e proteções leves; se já possuir uma dessas proficiências, recebe respectivamente armas pesadas ou proteções pesadas. Aplique de acordo com as proficiências da classe; sem alteração automática de equipamento.',true,'Arquivos Secretos 09, PDF p. 38',(SELECT id FROM core.rpg_supplement WHERE slug='arquivos-secretos-09'),38,38);
INSERT INTO core.origin_ability(origin_id,ability_id,rpg_system_id) VALUES ('a9a4aef2-bc96-5598-9c92-d1dca6e78e09','30cca0d0-b7a7-5ed6-97b9-7eaf4fcf22d6',(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal'));
INSERT INTO ordem.origin_skill_grant(origin_id,skill_id,grant_group,choice_count,notes)
SELECT 'a9a4aef2-bc96-5598-9c92-d1dca6e78e09',s.id,v.grant_group,2,'Escolha um dos dois grupos completos; não combine perícias dos grupos como concessão da origem.'
FROM (VALUES ('luta',1),('fortitude',1),('pontaria',2),('reflexos',2)) v(slug,grant_group)
JOIN core.skill_definition s ON s.slug=v.slug AND s.rpg_system_id=(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal');
UPDATE ordem.supplement_rule SET rule_text='Origem selecionável: Luta + Fortitude ou Pontaria + Reflexos. A criação guiada exige um par treinado. Treinamento com Arsenal cadastrado; proficiências são conferidas manualmente tal como as demais origens.' WHERE slug='as09-ref-treinado-pela-hell-hunters';
-- +goose Down
UPDATE ordem.supplement_rule SET rule_text='Origem: escolha o par Luta + Fortitude ou Pontaria + Reflexos. Treinamento com Arsenal: proficiência armas táticas e proteções leves; se já tiver, recebe armas pesadas e/ou proteções pesadas respectivamente. Aguarda escolha vinculada de perícias e concessão de proficiência.' WHERE slug='as09-ref-treinado-pela-hell-hunters';
DELETE FROM ordem.origin_skill_grant WHERE origin_id='a9a4aef2-bc96-5598-9c92-d1dca6e78e09';
DELETE FROM core.origin_ability WHERE origin_id='a9a4aef2-bc96-5598-9c92-d1dca6e78e09';
DELETE FROM core.origin_definition WHERE id='a9a4aef2-bc96-5598-9c92-d1dca6e78e09';
DELETE FROM core.ability_definition WHERE id='30cca0d0-b7a7-5ed6-97b9-7eaf4fcf22d6';
