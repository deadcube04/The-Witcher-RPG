-- +goose Up
INSERT INTO core.ability_definition(id,rpg_system_id,name,slug,ability_type,description,is_active,source_ref,supplement_id,supplement_page_start,supplement_page_end)
VALUES ('d1e5b664-31e1-5a71-b6da-a2c64d7c634d',(SELECT id FROM core.rpg_system WHERE slug='ordem-paranormal'),'Capturar Momento','as02-capturar-momento','RITUAL','Marca um local em alcance médio com símbolo invisível de Morte. O símbolo registra imagens e sons em alcance médio dele. Com ação padrão, o conjurador pode consultar o registro à distância. Até três símbolos ativos; criar o quarto substitui um anterior. Versão da ficha do Labirinto, aprovada pelo mestre.',true,'Arquivos Secretos 02, PDF p. 63 (Labirinto)','1719f310-4c6d-5010-9548-b052a96439fd',63,63);
INSERT INTO ordem.ritual(ability_id,element_id,circle,pe_cost,execution,range_text,target_text,duration_text,resistance_text,source_ref)
VALUES ('d1e5b664-31e1-5a71-b6da-a2c64d7c634d',(SELECT id FROM ordem.element WHERE slug='morte'),2,3,'Padrão','Médio','1 local','Sem prazo explícito na ficha; máximo de três símbolos','Não indicada na ficha do Labirinto','Arquivos Secretos 02, PDF p. 63 (Labirinto)');
INSERT INTO ordem.supplement_ritual_version(ability_id,supplement_id,version,source_page,additional_pe_cost,required_circle,affinity_required,effect_text)
VALUES ('d1e5b664-31e1-5a71-b6da-a2c64d7c634d','1719f310-4c6d-5010-9548-b052a96439fd','normal',63,0,NULL,false,'Cria símbolo invisível de Morte num local em alcance médio; registra imagens e sons em alcance médio do símbolo. Ação padrão para ver e ouvir o que foi captado, mesmo à distância. Limite de três símbolos; o quarto substitui um anterior. Duração e resistência não especificadas na ficha. Sem versões Discente ou Verdadeiro inferidas.');
UPDATE ordem.supplement_review_issue SET resolved=true,handling='Decisão de Gabriel: cadastrar exclusivamente a versão da ficha do Labirinto, PDF p.63; descartar trecho inconsistente de p.66, sem inferir variantes ou campos omitidos.'
WHERE id='88f51d50-e912-58f1-8eb4-06c79103ebb7';
UPDATE ordem.supplement_rule SET slug='as02-ref-capturar-momento--labirinto',name='Capturar Momento - versão do Labirinto',rule_text='Decisão de Gabriel: versão da ficha do Labirinto (p.63) cadastrada e selecionável como Morte 2. Registro remoto de imagens e sons, até três símbolos ativos. O trecho inconsistente de p.66 não foi utilizado; duração e resistência não especificadas, sem variantes inferidas.',source_page_start=63,source_page_end=63
WHERE id='2749339f-b370-5bae-98bf-41fcf41004d5';
UPDATE ordem.threat_ability SET effect_summary='Versão base cadastrada no catálogo: símbolo invisível de Morte registra imagens e sons em alcance médio, consultáveis remotamente com ação padrão; até três símbolos ativos.',source_ref='Arquivos Secretos 02, PDF p. 63'
WHERE id='ea4fca7a-056e-5ef7-9560-9bdeea3dc017';
UPDATE ordem.threat_ability SET effect_summary='Referência à versão base da p.63; selecionável no catálogo de rituais, sem inferir a variante da forma suprema.'
WHERE id='f398275f-b636-5c03-9268-f4fc8b6c06ff';
UPDATE ordem.threat_ability SET effect_summary='Variante própria da ameaça, PDF p.64; não cadastrada como variante jogável de Capturar Momento.'
WHERE id='af3ef47c-c63a-5731-9e4f-9e00a9acadab';
INSERT INTO ordem.threat_action(id,threat_id,name,action_type,description,range_text,sort_order,source_ref)
VALUES ('3d60ea7d-1fb6-569a-bc30-0d1b8f2192ad','dba0a2a4-68ba-5911-bba0-76cd3a63e510','Capturar Momento','PADRÃO','Marca local com símbolo invisível que registra imagens e sons em alcance médio. Ação padrão para consultar o registro à distância. Máximo de três símbolos; o quarto substitui um anterior.','Médio',6,'Arquivos Secretos 02, PDF p. 63');
-- +goose Down
DELETE FROM ordem.threat_action WHERE id='3d60ea7d-1fb6-569a-bc30-0d1b8f2192ad';
UPDATE ordem.threat_ability SET effect_summary='Referência ao PDF p.63/66. Regra bloqueada para revisão, sem ação automatizada nem seleção em ficha.',source_ref='Arquivos Secretos 02, PDF p. 62'
WHERE id='ea4fca7a-056e-5ef7-9560-9bdeea3dc017';
UPDATE ordem.threat_ability SET effect_summary='Referência ao PDF p.63/66. Regra bloqueada para revisão, sem ação automatizada nem seleção em ficha.'
WHERE id='f398275f-b636-5c03-9268-f4fc8b6c06ff';
UPDATE ordem.threat_ability SET effect_summary='Variante de ameaça na p.64; referência apenas enquanto Capturar Momento estiver em revisão.'
WHERE id='af3ef47c-c63a-5731-9e4f-9e00a9acadab';
UPDATE ordem.supplement_review_issue SET resolved=false,handling='Somente referência. Aguardar revisão de Gabriel ou errata oficial; não liberar seleção.'
WHERE id='88f51d50-e912-58f1-8eb4-06c79103ebb7';
UPDATE ordem.supplement_rule SET slug='as02-ref-capturar-momento--pendente-de-revisao',name='Capturar Momento - pendente de revisão',rule_text='Decisão registrada: não selecionar ou usar o ritual ainda. A descrição base repete Mapa Sanguíneo e o campo resistência/duração é inconsistente. Consultar correção oficial ou validar com Gabriel, sem inferir uma versão.',source_page_start=66,source_page_end=66
WHERE id='2749339f-b370-5bae-98bf-41fcf41004d5';
DELETE FROM ordem.supplement_ritual_version WHERE ability_id='d1e5b664-31e1-5a71-b6da-a2c64d7c634d';
DELETE FROM ordem.ritual WHERE ability_id='d1e5b664-31e1-5a71-b6da-a2c64d7c634d';
DELETE FROM core.ability_definition WHERE id='d1e5b664-31e1-5a71-b6da-a2c64d7c634d';
