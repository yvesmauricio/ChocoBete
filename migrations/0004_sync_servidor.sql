-- ChocoBete · D1 · migração 0004 — sync offline-first (ETAPA 3, piloto)
--
-- ⚠️ RODAR UMA VEZ SÓ, depois da 0003 e ANTES de ligar LOGIN_NOVO/SYNC_NOVO.
-- Com as flags desligadas, estas tabelas ficam vazias e nada muda para quem
-- usa (Drive continua o transporte/backup em paralelo durante o piloto).
--
-- `operacoes` (0003) é o livro-caixa. Aqui nasce a projeção de estado que o
-- servidor valida e devolve em snapshot/delta: uma linha por registro, sempre
-- dentro de um tenant. `dados` é o registro do app em JSON (sem foto base64,
-- sem segredo); custo interno pode existir aqui porque a leitura é filtrada
-- pelo papel na API — cliente/cardápio público nunca lê esta tabela.

CREATE TABLE registros_sync (
  tenant_id      TEXT NOT NULL,
  entidade       TEXT NOT NULL,             -- insumo, receita, venda_fiado…
  entidade_uuid  TEXT NOT NULL,             -- uuid/uid/chave estável do app
  versao         INTEGER NOT NULL DEFAULT 1,
  dados          TEXT NOT NULL DEFAULT '{}',
  apagado_em     INTEGER,                   -- exclusão lógica (lixeira/delta)
  atualizado_seq INTEGER NOT NULL,          -- seq da operação que gerou o estado
  atualizado_em  INTEGER NOT NULL,          -- carimbo do servidor (ms)
  ultimo_op_id   TEXT,
  PRIMARY KEY (tenant_id, entidade, entidade_uuid)
);
CREATE INDEX idx_registros_sync_seq ON registros_sync(tenant_id, atualizado_seq);
CREATE INDEX idx_registros_sync_snapshot
  ON registros_sync(tenant_id, entidade, entidade_uuid);

-- Estado resultante de cada operação aplicada: o delta devolve exatamente o
-- estado que aquela operação produziu (não o estado atual, que pode ser mais
-- novo), para o aparelho aplicar sem recalcular regra de negócio.
ALTER TABLE operacoes ADD COLUMN estado_resultante TEXT;
CREATE INDEX idx_operacoes_delta ON operacoes(tenant_id, resultado, seq);

-- Conflito que precisa de decisão humana (ex.: cancelar venda já recebida).
-- A operação também fica em `operacoes` com resultado='conflito'; aqui fica a
-- fila de decisão do Admin, sem apagar o fato que o aparelho registrou.
CREATE TABLE conflitos_sync (
  id            TEXT PRIMARY KEY,
  tenant_id     TEXT NOT NULL,
  op_id         TEXT NOT NULL,
  seq           INTEGER NOT NULL,
  entidade      TEXT NOT NULL,
  entidade_uuid TEXT NOT NULL,
  tipo          TEXT NOT NULL,
  motivo        TEXT NOT NULL,
  payload       TEXT NOT NULL,
  aparelho_id   TEXT NOT NULL,
  usuario_id    TEXT NOT NULL,
  papel         TEXT NOT NULL,
  estado        TEXT NOT NULL DEFAULT 'pendente', -- pendente | resolvido
  criado_em     INTEGER NOT NULL,
  resolvido_em  INTEGER,
  UNIQUE (tenant_id, op_id)
);
CREATE INDEX idx_conflitos_sync_pendentes
  ON conflitos_sync(tenant_id, estado, criado_em);

-- Cursor/seq por tenant e trava do snapshot inicial (baseline). A baseline
-- só entra uma vez, pelo Admin, quando o tenant ainda não tem estado; depois
-- disso só operação entra (nada de sobrescrever o servidor com backup velho).
CREATE TABLE sync_estado (
  tenant_id        TEXT PRIMARY KEY,
  ultimo_seq       INTEGER NOT NULL DEFAULT 0,
  baseline_em      INTEGER,
  baseline_aparelho_id TEXT,
  atualizado_em    INTEGER NOT NULL DEFAULT 0
);
