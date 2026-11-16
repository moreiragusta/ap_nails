-- Galeria da landing editável pelo painel e valor final do atendimento.
-- Só ACRESCENTA (tabela e coluna novas): nenhum dado existente é alterado.

-- Fotos "Trabalhos" da landing. A Amanda adiciona, recorta, troca e reordena pelo painel.
--   photo_key:  foto enviada pelo painel (R2, prefixo gallery/)
--   static_src: foto que já vinha com o site (public/gallery/), até ela trocar ou remover
CREATE TABLE gallery_photos (
  id         INTEGER PRIMARY KEY,
  photo_key  TEXT,
  static_src TEXT,
  alt        TEXT NOT NULL DEFAULT '',
  sort       INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (photo_key IS NOT NULL OR static_src IS NOT NULL)
);

-- As 4 fotos que o site já mostra passam a aparecer no painel, para ela poder trocar ou remover.
INSERT INTO gallery_photos (static_src, alt, sort) VALUES
  ('/gallery/trabalho-1.webp', 'Unhas nude com francesinha e uma unha com glitter rosé', 0),
  ('/gallery/trabalho-2.webp', 'Francesinha clássica em unhas quadradas', 1),
  ('/gallery/trabalho-3.webp', 'Esmaltação malva com detalhe em folha de ouro', 2),
  ('/gallery/trabalho-4.webp', 'Unhas amendoadas em tons nude e rosé', 3);

-- Valor final: ao concluir, a Amanda pode cobrar a mais (desenho, detalhe) ou a menos (desconto).
-- price_cents passa a ser o valor cobrado; list_price_cents guarda o valor original
-- do agendamento quando ele foi ajustado (NULL = cobrado o valor original).
ALTER TABLE appointments ADD COLUMN list_price_cents INTEGER;
