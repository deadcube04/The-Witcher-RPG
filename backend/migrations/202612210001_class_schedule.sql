-- +goose Up
-- Ordem Paranormal v1.1, tabelas 1.3 a 1.5. Complementa os vínculos
-- de classe com bônus por patamar e espaços de habilidade de trilha.
CREATE OR REPLACE VIEW ordem.class_schedule AS
WITH steps(nex, tier, attack, die) AS (
    VALUES (5, 1, 5, 6), (25, 2, 10, 8), (55, 3, 15, 10), (85, 4, 20, 12)
), features(class_slug, nex, ability_slug, bonus) AS (
    SELECT 'combatente', nex, 'ataque-especial', (tier + 1) || ' PE, +' || attack FROM steps
    UNION ALL SELECT 'especialista', nex, 'perito', (tier + 1) || ' PE, +1d' || die FROM steps
    UNION ALL SELECT 'ocultista', nex, 'escolhido-pelo-outro-lado', tier || 'º círculo' FROM steps
    UNION ALL VALUES ('especialista', 40, 'engenhosidade', 'veterano'),
                     ('especialista', 75, 'engenhosidade', 'expert')
)
SELECT class_slug, nex, 'feature' AS kind, ability_slug, bonus FROM features
UNION ALL
SELECT c.slug, s.nex, s.kind, NULL, NULL
FROM (VALUES ('combatente'), ('especialista'), ('ocultista')) AS c(slug)
CROSS JOIN (VALUES (10, 'trail'), (40, 'trail'), (65, 'trail'), (99, 'trail')) AS s(nex, kind);

-- +goose Down
DROP VIEW ordem.class_schedule;
