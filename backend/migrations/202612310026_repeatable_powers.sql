-- +goose Up
CREATE TABLE ordem.character_power_choice (
 character_id uuid NOT NULL REFERENCES core.rpg_character(id) ON DELETE CASCADE,
 power_id uuid NOT NULL REFERENCES core.ability_definition(id) ON DELETE CASCADE,
 target_id uuid NOT NULL REFERENCES core.ability_definition(id) ON DELETE CASCADE,
 rank smallint NOT NULL CHECK(rank BETWEEN 1 AND 2),
 PRIMARY KEY(character_id,power_id,target_id),
 CHECK(power_id<>target_id)
);
INSERT INTO core.ability_definition(id,rpg_system_id,name,slug,ability_type,description,is_active,source_ref,supplement_id,supplement_page_start,supplement_page_end)
SELECT gen_random_uuid(),s.rpg_system_id,v.name,v.slug,v.kind,v.effect,true,'Arquivos Secretos '||v.edition||', PDF p. '||v.page,s.id,v.page,v.page
FROM (VALUES
 ('01','Habilidade Aprimorada','as01-habilidade-aprimorada','GENERAL_POWER','Escolha uma habilidade ou ritual conhecido com DT de resistência. +2 DT na primeira escolha e +5 no total para duas escolhas do mesmo alvo; pode repetir em alvos distintos.',46),
 ('02','Dominar Habilidade Ritualística','as02-dominar-habilidade-ritualistica','CLASS_POWER','Escolha uma habilidade de trilha de Ocultista cujo NEX e requisitos cumpre. Pode adquirir três vezes; dependências de habilidades anteriores continuam válidas.',75)
) v(edition,name,slug,kind,effect,page) JOIN core.rpg_supplement s ON s.slug='arquivos-secretos-'||v.edition;
INSERT INTO core.class_ability_unlock(class_id,ability_id,required_progression,rpg_system_id)
SELECT c.id,a.id,15,c.rpg_system_id FROM core.class_definition c JOIN core.ability_definition a ON a.rpg_system_id=c.rpg_system_id WHERE c.slug='ocultista' AND a.slug='as02-dominar-habilidade-ritualistica';
UPDATE ordem.supplement_rule SET rule_text='Poder de escolha repetível: +2 à DT da habilidade/ritual conhecido; segunda escolha na mesma habilidade +5 total. Seleção por alvo disponível na aba Poderes, aplique o bônus quando resolver a resistência.' WHERE slug='as01-ref-habilidade-aprimorada';
UPDATE ordem.supplement_rule SET rule_text='Poder de ocultista repetível até três vezes, escolhe habilidade de trilha que cumpre NEX e pré-requisitos. Seleção por alvo disponível na aba Poderes, com confirmação das dependências pelo mestre.' WHERE slug='as02-ref-dominar-habilidade-ritualistica';
-- +goose Down
DROP TABLE ordem.character_power_choice;
DELETE FROM core.class_ability_unlock WHERE ability_id IN (SELECT id FROM core.ability_definition WHERE slug='as02-dominar-habilidade-ritualistica');
DELETE FROM core.ability_definition WHERE slug IN ('as01-habilidade-aprimorada','as02-dominar-habilidade-ritualistica');
