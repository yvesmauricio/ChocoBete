-- ChocoBete · D1 · migração 0003 — fundação tenant/auth (ETAPA 1, invisível)
--
-- ⚠️ RODAR UMA VEZ SÓ, e ANTES de publicar qualquer código que filtre por
-- tenant_id nas tabelas atuais (cardapios/itens/pedidos/pedido_itens):
-- código novo contra banco sem esta migração quebra; esta migração contra o
-- código atual é inofensiva (colunas novas com DEFAULT '1', tabelas novas
-- que ninguém lê ainda). Não reaplicar: os CREATE/ALTER falhariam.
--
-- Convenções do 0001 valem aqui: ids uuid em TEXT, dinheiro INTEGER em
-- centavos, tempos em ms desde 1970 carimbados pelo servidor, exclusão
-- lógica via apagado_em (nunca DELETE). O tenant atual é o nº 1.
-- Login novo nasce atrás da flag LOGIN_NOVO (desligada = nada muda).

-- Confeitaria (conta). slug é o nome público futuro (/loja/<slug>/pedido).
CREATE TABLE tenants (
  id            TEXT PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  nome          TEXT NOT NULL,
  plano         TEXT NOT NULL DEFAULT 'interno',
  ativo         INTEGER NOT NULL DEFAULT 1,
  criado_em     INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  apagado_em    INTEGER
);

-- A confeitaria atual: tudo que já existe no D1 pertence a ela.
INSERT INTO tenants (id, slug, nome, plano, ativo, criado_em, atualizado_em, apagado_em)
VALUES ('1', 'chocobete', 'ChocoBete', 'interno', 1, 0, 0, NULL);

-- Pessoa que entra no app. Papel é por tenant, não por aparelho.
-- senha_hash = PBKDF2-HMAC-SHA256 (formato em functions/_lib/auth.js);
-- a senha em si nunca é gravada.
CREATE TABLE usuarios (
  id            TEXT PRIMARY KEY,
  tenant_id     TEXT NOT NULL REFERENCES tenants(id),
  email         TEXT NOT NULL,                  -- normalizado (minúsculas) na escrita
  nome          TEXT NOT NULL,
  papel         TEXT NOT NULL CHECK (papel IN ('admin','vendedor')),
  senha_hash    TEXT NOT NULL,
  ativo         INTEGER NOT NULL DEFAULT 1,
  criado_em     INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  apagado_em    INTEGER,
  UNIQUE (tenant_id, email)                     -- mesmo e-mail pode existir em outra confeitaria
);

-- Aparelho onde a pessoa entrou (revogável pelo Admin: revogado_em).
CREATE TABLE aparelhos (
  id             TEXT PRIMARY KEY,
  tenant_id      TEXT NOT NULL REFERENCES tenants(id),
  usuario_id     TEXT NOT NULL REFERENCES usuarios(id),
  nome           TEXT NOT NULL DEFAULT '',
  plataforma     TEXT NOT NULL DEFAULT '',
  criado_em      INTEGER NOT NULL,
  ultimo_sync_em INTEGER,
  revogado_em    INTEGER
);
CREATE INDEX idx_aparelhos_tenant_usuario ON aparelhos(tenant_id, usuario_id);

-- Sessão de um aparelho: acesso curto (~15 min) + refresh rotativo (~60 dias).
-- No banco só o SHA-256 hex dos tokens; o token em si só existe no aparelho.
CREATE TABLE sessoes (
  id                TEXT PRIMARY KEY,
  tenant_id         TEXT NOT NULL,
  usuario_id        TEXT NOT NULL,
  aparelho_id       TEXT NOT NULL,
  acesso_hash       TEXT NOT NULL UNIQUE,
  acesso_expira_em  INTEGER NOT NULL,
  refresh_hash      TEXT NOT NULL UNIQUE,
  refresh_expira_em INTEGER NOT NULL,
  criado_em         INTEGER NOT NULL,
  ultimo_uso_em     INTEGER,
  revogada_em       INTEGER
);
CREATE INDEX idx_sessoes_tenant_usuario ON sessoes(tenant_id, usuario_id);

-- Livro-caixa das operações (sync futura, §2.2 do desenho offline-first):
-- seq é a ordem final dada pelo servidor e o cursor do delta por tenant;
-- op_id é o uuid gerado no aparelho (idempotência do reenvio).
CREATE TABLE operacoes (
  tenant_id        TEXT NOT NULL,
  seq              INTEGER NOT NULL,            -- ordem final, dada pelo servidor
  op_id            TEXT NOT NULL,               -- uuid gerado no aparelho (idempotência)
  aparelho_id      TEXT NOT NULL,
  usuario_id       TEXT NOT NULL,
  papel            TEXT NOT NULL,               -- admin | vendedor
  tipo             TEXT NOT NULL,               -- venda_fiado.criar, pedido.cancelar…
  entidade         TEXT NOT NULL,               -- tabela alvo
  entidade_uuid    TEXT NOT NULL,
  base_versao      INTEGER,                     -- versão que o aparelho viu (conflito)
  payload          TEXT NOT NULL,               -- JSON da operação (sem custo pro cliente)
  relogio          TEXT NOT NULL,               -- HLC do aparelho
  criado_aparelho_em INTEGER NOT NULL,          -- quando aconteceu no aparelho
  recebido_em      INTEGER NOT NULL,            -- carimbo do servidor
  resultado        TEXT NOT NULL,               -- aplicada | recusada | conflito
  motivo           TEXT,
  PRIMARY KEY (tenant_id, seq),
  UNIQUE (tenant_id, op_id)
);
CREATE INDEX idx_operacoes_entidade ON operacoes(tenant_id, entidade, entidade_uuid);

-- Tabelas atuais ganham o dono. DEFAULT '1': linha existente e insert do
-- código atual (que ainda não conhece tenant_id) caem no tenant 1.
ALTER TABLE cardapios    ADD COLUMN tenant_id TEXT NOT NULL DEFAULT '1';
ALTER TABLE itens        ADD COLUMN tenant_id TEXT NOT NULL DEFAULT '1';
ALTER TABLE pedidos      ADD COLUMN tenant_id TEXT NOT NULL DEFAULT '1';
ALTER TABLE pedido_itens ADD COLUMN tenant_id TEXT NOT NULL DEFAULT '1';

CREATE INDEX idx_cardapios_tenant    ON cardapios(tenant_id, id);
CREATE INDEX idx_itens_tenant        ON itens(tenant_id, cardapio_id);
CREATE INDEX idx_pedidos_tenant      ON pedidos(tenant_id, atualizado_em);
CREATE INDEX idx_pedido_itens_tenant ON pedido_itens(tenant_id, pedido_uuid);
