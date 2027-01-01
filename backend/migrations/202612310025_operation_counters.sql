-- +goose Up
ALTER TABLE ordem.supplement_operation_template ADD COLUMN initial_goal integer NOT NULL DEFAULT 1 CHECK(initial_goal BETWEEN 1 AND 100000);
ALTER TABLE ordem.supplement_operation_template ADD COLUMN initial_progress integer NOT NULL DEFAULT 0 CHECK(initial_progress BETWEEN 0 AND initial_goal);
ALTER TABLE ordem.supplement_operation_template ADD COLUMN initial_counters jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(initial_counters)='array');
ALTER TABLE ordem.campaign_operation ADD COLUMN counters jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(counters)='array');
INSERT INTO ordem.supplement_operation_template(supplement_id,kind,title,metric_label,rule_summary,page_start,initial_goal,initial_progress,initial_counters)
SELECT s.id,v.kind,v.title,v.metric,v.summary,v.page,v.goal,v.progress,v.counters::jsonb
FROM (VALUES
 ('03','animal','Corvo (animal)','Usos acompanhados','+2 em Percepção e Sobrevivência. 1 PE após causar dano: ofuscado por rodada, ou cego em crítico.',133,1,0,'[]'),
 ('03','animal','Gato (animal)','Usos acompanhados','+2 Percepção e Reflexos. 1 PE na escuridão não paranormal: visão na penumbra pela cena.',133,1,0,'[]'),
 ('03','animal','Serpente (animal)','Usos acompanhados','+2 Enganação e Intimidação. 1 PE após causar dano: perda de 1d12 PV adicional, em termos de jogo.',133,1,0,'[]'),
 ('03','vehicle','Veículo operacional — categoria II','PV atuais','Grande; Defesa 8 + AGI piloto, RD 5, 100 PV; 4 seres médios e 20 espaços de carga (ou 100 espaços); uma regalia. Fonte p.126.',126,100,100,'[{"label":"Dados de combustível","value":5,"max":5},{"label":"Regalias ocupadas","value":0,"max":1},{"label":"Espaços de carga","value":0,"max":20}]'),
 ('03','vehicle','Veículo operacional — categoria III','PV atuais','Grande; Defesa 10 + AGI piloto, RD 10, 150 PV; 5 seres médios e 30 espaços (ou 130); duas regalias. Fonte p.126.',126,150,150,'[{"label":"Dados de combustível","value":5,"max":5},{"label":"Regalias ocupadas","value":0,"max":2},{"label":"Espaços de carga","value":0,"max":30}]'),
 ('03','vehicle','Veículo operacional — categoria IV','PV atuais','Enorme; Defesa 12 + AGI piloto, RD 15, 200 PV; 6 seres médios, 40 espaços (ou 160); três regalias. Fonte p.126.',126,200,200,'[{"label":"Dados de combustível","value":5,"max":5},{"label":"Regalias ocupadas","value":0,"max":3},{"label":"Espaços de carga","value":0,"max":40}]'),
 ('03','vehicle','Motocicleta dos Gaudérios Abutres','PV atuais','Categoria III, médio, Defesa 14 + AGI, RD 5, 120 PV, 2 seres médios e 5 espaços (ou 45). Arsenal secreto e aprimoramentos de velocidade.',131,120,120,'[{"label":"Dados de combustível","value":5,"max":5},{"label":"Regalias ocupadas","value":2,"max":2}]'),
 ('03','vehicle','Arsenal Secreto','Usos na missão','Até 3 vezes por missão, a personagem requisita item de patente acessível do arsenal ficcional do veículo.',128,3,0,'[]'),
 ('03','vehicle','Aprimoramentos de Velocidade','Regalia registrada','+5 Pilotagem em viagens, perseguições e determinação do deslocamento de jogo.',128,1,0,'[]'),
 ('03','vehicle','Bancos Reclináveis','Regalia registrada','Descansar dentro do carro em interlúdio conta como confortável.',128,1,0,'[]'),
 ('03','vehicle','Estação de Trabalho','Regalia registrada','Escolha perícia exceto Luta/Pilotagem/Pontaria; +2 em testes realizados no veículo.',128,1,0,'[]'),
 ('03','vehicle','Janelas Blindadas','Regalia registrada','RD +5 e cobertura total dentro do veículo fechado, inclusive danificado.',128,1,0,'[]'),
 ('03','vehicle','Lataria Reforçada','Regalias registradas','Defesa +5 por aquisição, máximo duas (+10).',128,2,0,'[]'),
 ('03','vehicle','Para-choques Letais','Regalia registrada','Modificador de ação ofensiva exclusivamente ficcional; consulte a regra de colisão p.128.',128,1,0,'[]'),
 ('03','vehicle','Quadro de Investigação','Regalia registrada','+5 nos testes para revisar o caso no interlúdio.',128,1,0,'[]'),
 ('03','vehicle','Tração nas Quatro Rodas','Regalia registrada','Ignora penalidade de deslocamento em terreno difícil no jogo.',128,1,0,'[]'),
 ('05','danger','Explosão em Contagem Regressiva (VD 80)','Rodadas decorridas','Cena fictícia, cinco rodadas; por personagem acompanhe sucessos de fuga (até 5), 3 sucessos na resolução do perigo encerram a cena. Consequências da p.66–67.',66,5,0,'[{"label":"Sucessos na resolução","value":0,"max":3}]'),
 ('05','danger','Fuga de Horda de Criaturas (VD 40)','Rodadas decorridas','Duração 1d10+4, ajuste a meta pelo resultado; cada personagem escapa com cinco sucessos; perda de 2d8 PV por turno até fim do perigo. Consulte p.67.',67,14,0,'[{"label":"Sucessos do personagem","value":0,"max":5}]'),
 ('05','danger','Navio Naufragando (VD 120)','Rodadas decorridas','Duração 1d6+6, ajustar meta. Cinco sucessos por personagem para escapar. Reflexos DT 20+1d6 por rodada e efeitos conforme p.68.',68,12,0,'[{"label":"Sucessos do personagem","value":0,"max":5}]'),
 ('05','danger','Prédio Ocupado por Criaturas (VD 180)','PV da horda','360 PV; duração 1d10+5 rodadas; ataques e rituais de RPG resolvidos contra DT28. Elemento definido por 1d4; consulte p.68–69.',68,360,360,'[{"label":"Rodadas decorridas","value":0,"max":15}]'),
 ('05','danger','Chuva de Sangue (VD 300)','Sucessos da travessia','Meta 3/5/7 conforme área (ajustável); três falhas encerram com desastre, consequências p.69.',69,3,0,'[{"label":"Falhas acumuladas","value":0,"max":3}]')
) v(edition,kind,title,metric,summary,page,goal,progress,counters)
JOIN core.rpg_supplement s ON s.slug='arquivos-secretos-'||v.edition;
UPDATE ordem.supplement_operation_template SET initial_goal=25,initial_progress=25,metric_label='PS restantes',rule_summary='Minijogo abstrato de RPG. PS iniciais = DT escolhida; dados virtuais iniciais = INT. Até duas ações por turno. Ao consumir dados, some d6 e reduza PS. PS zero conclui a etapa; imprevistos ao final da rodada conforme número de resultados 1. Consulte p.72–73; nenhuma interação com sistemas reais.',initial_counters='[{"label":"Dados virtuais","value":0,"max":100},{"label":"Ações usadas no turno","value":0,"max":2},{"label":"Resultados 1 no turno","value":0,"max":4},{"label":"Rodada","value":1,"max":100000}]' WHERE kind='hacking';
UPDATE ordem.supplement_operation_template SET initial_counters='[{"label":"Dias viajados","value":0,"max":100000},{"label":"Encontros resolvidos","value":0,"max":100000}]' WHERE kind='travel';
UPDATE ordem.supplement_operation_template SET initial_counters='[{"label":"Falhas","value":0,"max":10000},{"label":"Rodada","value":1,"max":100000}]' WHERE kind='danger' AND title='Perigo complexo';
UPDATE ordem.supplement_operation_template SET initial_counters='[{"label":"Dados de combustível","value":5,"max":5}]' WHERE title='Veículo operacional';
UPDATE ordem.supplement_operation_template SET initial_goal=3 WHERE title='Ritos da Apóstata';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'catálogo de múltiplos elementos pendente.','ritual cadastrado com os dois elementos; efeitos narrativos manuais.') WHERE slug='as01-ref-passagem-de-conhecimento';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Catálogo de múltiplos elementos e estados entre fichas pendentes.','Ritual cadastrado com múltiplos elementos; troca de corpo exige decisão narrativa do mestre.') WHERE slug='as01-ref-passagem-de-conhecimento-expandido';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Aguarda representação de dano misto.','Dano misto cadastrado com rolagens separadas; efeito especial manual.') WHERE slug IN ('as01-ref-arpao-do-pescador','as01-ref-marreta-transtornada');
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Módulo de teste prolongado pendente.','Acompanhamento de PS e dados virtuais disponível nas operações do mestre.') WHERE slug='as04-ref-hackeando-na-sessao';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Módulo de veículos pendente;','Acompanhamento de PV e recursos disponível no painel do mestre;') WHERE slug='as03-ref-veiculos-operacionais';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Módulo de aliados/animais pendente.','Vínculos e referências de animais disponíveis no painel do mestre e ficha.') WHERE slug='as03-ref-animais-treinados';
UPDATE ordem.supplement_rule SET rule_text=replace(rule_text,'Módulo de perigos complexos ainda pendente.','Modelos e contadores persistidos no painel do mestre.') WHERE slug='as05-ref-perigos-complexos';
-- +goose Down
DELETE FROM ordem.supplement_operation_template t USING core.rpg_supplement s WHERE t.supplement_id=s.id AND ((s.slug='arquivos-secretos-03' AND t.title IN ('Corvo (animal)','Gato (animal)','Serpente (animal)','Veículo operacional — categoria II','Veículo operacional — categoria III','Veículo operacional — categoria IV','Motocicleta dos Gaudérios Abutres','Arsenal Secreto','Aprimoramentos de Velocidade','Bancos Reclináveis','Estação de Trabalho','Janelas Blindadas','Lataria Reforçada','Para-choques Letais','Quadro de Investigação','Tração nas Quatro Rodas')) OR (s.slug='arquivos-secretos-05' AND t.title IN ('Explosão em Contagem Regressiva (VD 80)','Fuga de Horda de Criaturas (VD 40)','Navio Naufragando (VD 120)','Prédio Ocupado por Criaturas (VD 180)','Chuva de Sangue (VD 300)')));
UPDATE ordem.supplement_operation_template SET metric_label='Progresso da tarefa',rule_summary='Minijogo ficcional: registre objetivo, perícia e dificuldade definida pelo mestre, sucessos e consequências de jogo.' WHERE kind='hacking';

ALTER TABLE ordem.campaign_operation DROP COLUMN counters;
ALTER TABLE ordem.supplement_operation_template DROP COLUMN initial_counters,DROP COLUMN initial_progress,DROP COLUMN initial_goal;
