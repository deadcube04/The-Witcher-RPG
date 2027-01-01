-- +goose Up
CREATE TABLE ordem.supplement_operation_template (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 supplement_id uuid NOT NULL REFERENCES core.rpg_supplement(id) ON DELETE CASCADE,
 dependency_id uuid REFERENCES core.rpg_supplement(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('ally','animal','vehicle','danger','hacking','travel','hexatombe','intention','sacrifice','transmission','condition','ritual','form')),
 title text NOT NULL,
 metric_label text NOT NULL,
 rule_summary text NOT NULL,
 page_start integer NOT NULL CHECK(page_start>0),
 UNIQUE(supplement_id,kind,title)
);
CREATE TABLE ordem.campaign_operation (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES core.campaign(id) ON DELETE CASCADE,
 template_id uuid NOT NULL REFERENCES ordem.supplement_operation_template(id) ON DELETE RESTRICT,
 character_id uuid REFERENCES core.rpg_character(id) ON DELETE SET NULL,
 title varchar(160) NOT NULL,
 progress integer NOT NULL DEFAULT 0 CHECK(progress>=0),
 goal integer NOT NULL CHECK(goal BETWEEN 1 AND 100000 AND progress<=goal),
 phase varchar(160) NOT NULL DEFAULT '',
 notes text NOT NULL DEFAULT '' CHECK(length(notes)<=10000),
 status text NOT NULL CHECK(status IN ('active','resolved','archived')),
 revision integer NOT NULL DEFAULT 1 CHECK(revision>=1),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_operation_campaign_idx ON ordem.campaign_operation(campaign_id);
INSERT INTO ordem.supplement_operation_template(supplement_id,kind,title,metric_label,rule_summary,page_start)
SELECT supplement_id,'ally',replace(name,' como aliado',''),'Usos acompanhados',rule_text,source_page_start
FROM ordem.supplement_rule WHERE slug LIKE 'as02-ref-%-como-aliado' OR slug LIKE 'as03-ref-%-como-aliado';
INSERT INTO ordem.supplement_operation_template(supplement_id,kind,title,metric_label,rule_summary,page_start)
SELECT s.id,v.kind,v.title,v.metric_label,v.summary,v.page FROM (VALUES
 ('01','ally','Agatha Volkomenn','Usos acompanhados','Aliada; confira o bônus, condições de vínculo e custo na fonte, p. 4–19.',4),
 ('01','ritual','Transcender com itens','Usos acompanhados','Marque itens, condições, retenção e mudanças autorizadas no personagem; não modifica a progressão automaticamente.',48),
 ('01','ritual','Reter ritual','Rituais retidos','Registre o ritual retido e as condições de retenção conforme fonte.',54),
 ('02','hexatombe','Fases do Hexatombe','Dias decorridos','Acompanhe fase diária, base, recursos e jornada. Metas e consequências vêm da regra do cenário.',4),
 ('02','hexatombe','Estigmas e sacrifício','Estigmas registrados','Registre atribuição, estado e consequências; consulte pp. 4–25.',4),
 ('02','intention','Intenção assassina','Gatilhos ou usos','Registre gatilho, condição e efeito aprovado pelo mestre; separado dos poderes de classe.',94),
 ('02','form','Máscara e forma suprema','Usos na cena','Registre forma base, forma atual e condição de retorno; fichas alternativas no bestiário.',94),
 ('03','sacrifice','Poder de Sacrifício','Usos registrados','Registre poder, custo e efeito de cenário. Não é poder padrão da ficha.',120),
 ('03','animal','Animal treinado','PV / usos','Registre espécie, tutor, treinamento e comandos disponíveis, seguindo a regra da fonte.',134),
 ('03','vehicle','Veículo operacional','PV atuais','Registre modelo, motorista, integridade, recursos e regalias no estado do veículo. Regra de jogo, não especificação física.',125),
 ('03','condition','Apaixonado e Trêmulo','Rodadas restantes','Acompanhe a condição e duração; o mestre confirma modificadores.',124),
 ('04','hacking','Hackeando na sessão','Progresso da tarefa','Minijogo ficcional: registre objetivo, perícia e dificuldade definida pelo mestre, sucessos e consequências de jogo.',72),
 ('05','danger','Perigo complexo','Sucessos acumulados','Defina meta do encontro, registre testes e consequências de falhas no estado de jogo.',66),
 ('05','transmission','Vínculo de Transmissão','Usos registrados','Registre participantes e opção de Transmissão; combina Conhecimento e Energia, não é uma nova afinidade.',52),
 ('06','condition','Doença ou efeito de medicamento','Rodadas/dias restantes','Controle efeitos e duração abstratos do RPG, sem alterar atributos ou oferecer orientação médica real.',66),
 ('07','form','Monstruoso e variantes','Usos acompanhados','Acompanhe elemento, forma, marco e efeitos aprovados; consulte variantes e pré-requisitos de Sobrevivendo ao Horror.',80),
 ('09','ally','Jason Bloom','Usos acompanhados','Bônus +1 dado em Fortitude. Reação de proteção por 2 PE reduz dano em 10.',21),
 ('09','ally','Karen Brown','Usos acompanhados','Bônus +1 dado em Pontaria. Por 2 PE, acrescenta 2d12 ao dano.',23),
 ('09','ally','Troy Walker','Usos acompanhados','Bônus +1 dado em Luta. Por 3 PE em reação, ataque adicional.',25),
 ('09','ally','Roy Stevens','Usos acompanhados','Treinado em Medicina, ou +1 dado se já treinado. 2 PE: cura 3d10 PV ou remove condição exceto morrendo, de si ou adjacente.',27),
 ('09','ally','Stella Green','Usos acompanhados','+1 dado em Pilotagem; 2 PE rerrola falha de Pilotagem, 1 PE ignora terreno difícil por rodada.',29),
 ('09','ally','Arnold Strolley','Usos acompanhados','Bônus e recurso de categoria conforme ficha RPG p.31; 2 PE uma vez por cena.',31),
 ('09','ally','Chloe Grey','Usos acompanhados','+1 dado Investigação; pode conjurar Nuvem de Cinzas ou reduz custo em 1 PE se já conhece.',33),
 ('09','ally','Ryder Staten','Usos acompanhados','+1 dado em duas perícias escolhidas até fim da missão; 2 PE e ação de movimento para usar Formação!',34),
 ('09','animal','Limite opcional de aliados','Aliados ativos','Acompanhe o número autorizado pelo mestre. Consulte a possível sobreposição no NEX 80; não presume limite.',39),
 ('11','travel','Itinerário e viagem','Trechos concluídos','Defina duração e trechos conforme modo de viagem. Registre objetivo, encontros, acidentes, recursos e paradas.',20),
 ('11','travel','Perseguição — Carcaças Vermelhas','Contador de perseguição','Controle o marcador e os efeitos da perseguição específica da aventura, sem alterar as regras globais.',68),
 ('11','travel','Dado de caçada','Eventos concluídos','Registre o resultado do dado e consequência de cena conforme a aventura.',68)
) AS v(edition,kind,title,metric_label,summary,page)
JOIN core.rpg_supplement s ON s.slug='arquivos-secretos-'||v.edition;
INSERT INTO ordem.supplement_operation_template(supplement_id,kind,title,metric_label,rule_summary,page_start)
SELECT supplement_id,'vehicle',name,'PV atuais',rule_text,source_page_start FROM ordem.supplement_rule WHERE slug LIKE 'as11-ref-veiculo-de-viagem-%';
INSERT INTO ordem.supplement_operation_template(supplement_id,dependency_id,kind,title,metric_label,rule_summary,page_start)
SELECT r.supplement_id,s.id,'vehicle',r.name,'Estado acompanhado',r.rule_text,r.source_page_start
FROM ordem.supplement_rule r CROSS JOIN core.rpg_supplement s
WHERE s.slug='arquivos-secretos-03' AND r.slug LIKE 'as05-ref-%' AND r.slug IN ('as05-ref-conversao-de-combustivel-para-alto-rendimento','as05-ref-gaiola-de-protecao','as05-ref-inducao-forcada','as05-ref-pneus-run-flat-ou-com-gel-selante','as05-ref-sistema-de-oxido-nitroso','as05-ref-sistema-multicombustivel-avancado','as05-ref-sistema-de-snorkel-selado','as05-ref-tanques-de-lastro-hidrodinamicos','as05-ref-vedacao-hermetica');
-- +goose Down
DROP TABLE ordem.campaign_operation;
DROP TABLE ordem.supplement_operation_template;
