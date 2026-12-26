-- +goose Up
ALTER TABLE ordem.element ADD COLUMN guide_phrase text;

UPDATE ordem.element AS element
SET guide_phrase = phrases.phrase
FROM (VALUES
    ('morte', 'Tudo tem um começo e um fim, e o Tempo leva todas as coisas.'),
    ('sangue', 'Tudo começa pelo Sangue.'),
    ('conhecimento', 'Saber tudo é perder tudo.'),
    ('energia', 'O Caos é inevitável.'),
    ('medo', 'O Medo é infinito')
) AS phrases(slug, phrase)
WHERE element.slug = phrases.slug;

-- +goose Down
ALTER TABLE ordem.element DROP COLUMN guide_phrase;
