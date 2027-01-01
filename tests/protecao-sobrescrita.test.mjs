// Proteções anti-sobrescrita: comparação de números na restauração,
// segunda confirmação se menor/mais antigo, conta Google divergente,
// trava de regressão no sync/baseline e re-baseline registrada.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import { hashSenha } from '../functions/_lib/auth.js'
import {
  resumoRestauracao, avaliarRegressaoRestauracao, mensagemEscolhaRestauracao,
  mensagemConfirmacaoRegressao, interpretarEscolhaRestauracao,
} from '../src/modules/restauracao.js'
import { compararContaGoogle } from '../src/modules/contaGoogle.js'

const dados = (clientes, fiados, financeiro) => ({
  cad_lojas: [{}, {}],
  cad_clientes: Array.from({ length: clientes }, () => ({})),
  cad_fiados: Array.from({ length: fiados }, () => ({})),
  financeiro: Array.from({ length: financeiro }, () => ({})),
})

test('restauração: comparação mostra clientes/fiados/financeiro dos dois lados', () => {
  const atual = resumoRestauracao(dados(53, 257, 1582))
  const arquivo = resumoRestauracao(dados(36, 87, 1582))
  assert.deepEqual(atual, { lojas: 2, clientes: 53, fiados: 257, financeiro: 1582 })
  const msg = mensagemEscolhaRestauracao({ origem: 'desse arquivo', atual, arquivo })
  assert.match(msg, /Neste aparelho agora: 53 cliente\(s\), 257 lançamento\(s\) de fiado, 1582/)
  assert.match(msg, /Na restauração: 36 cliente\(s\), 87 lançamento\(s\) de fiado, 1582/)
  assert.match(msg, /MENOR ou MAIS ANTIGA/)
  assert.match(msg, /Manter Caderneta atual \(recomendado\)/)
  assert.match(msg, /Trocar tudo/)
})

test('restauração: menor ou mais antigo é regressão; igual/maior e novo não', () => {
  const atual = resumoRestauracao(dados(53, 257, 1582))
  assert.equal(avaliarRegressaoRestauracao({
    atual, arquivo: resumoRestauracao(dados(36, 257, 1582)),
  }).regressao, true)
  assert.equal(avaliarRegressaoRestauracao({
    atual, arquivo: resumoRestauracao(dados(53, 257, 100)),
  }).regressao, true, 'financeiro menor também é regressão')
  assert.equal(avaliarRegressaoRestauracao({
    atual, arquivo: resumoRestauracao(dados(53, 257, 1582)),
    dataArquivo: '2026-12-01T00:00:00Z', dataAtual: '2027-01-01T00:00:00Z',
  }).regressao, true, 'mais antigo é regressão mesmo com números iguais')
  assert.equal(avaliarRegressaoRestauracao({
    atual, arquivo: resumoRestauracao(dados(54, 258, 1600)),
    dataArquivo: '2027-01-02T00:00:00Z', dataAtual: '2027-01-01T00:00:00Z',
  }).regressao, false)
  const confirmacao = mensagemConfirmacaoRegressao({
    origem: 'da última versão salva no Drive', atual,
    arquivo: resumoRestauracao(dados(36, 87, 1582)),
  })
  assert.match(confirmacao, /conta Google errada/)
  assert.match(confirmacao, /36 cliente/)
  // Escolha: manter é padrão seguro, alternativa troca, resto cancela.
  assert.deepEqual(interpretarEscolhaRestauracao(true, true), { manterCaderneta: true })
  assert.deepEqual(interpretarEscolhaRestauracao('alternativa', true), { manterCaderneta: false })
  assert.equal(interpretarEscolhaRestauracao(false, true), null)
  assert.equal(interpretarEscolhaRestauracao(undefined, false), null)
})

test('conta Google: divergente da última usada é detectada, igual não', () => {
  assert.deepEqual(
    compararContaGoogle({ email: 'outra@exemplo.com' }, { email: 'yves@exemplo.com' }),
    { atual: 'outra@exemplo.com', ultima: 'yves@exemplo.com' })
  assert.equal(compararContaGoogle({ email: 'YVES@exemplo.com' }, { email: 'yves@exemplo.com' }), null)
  assert.equal(compararContaGoogle({ email: 'yves@exemplo.com' }, null), null)
  assert.equal(compararContaGoogle(null, { email: 'yves@exemplo.com' }), null)
})

// ── Servidor real (mesmo harness do sync-servidor.test) ──────────────
const SENHA = 'senha-piloto-123'
function criarBanco() {
  const banco = new DatabaseSync(':memory:')
  for (const nome of [
    '0001_cardapio.sql', '0002_remove_registros.sql',
    '0003_fundacao_tenant.sql', '0004_sync_servidor.sql',
  ]) banco.exec(readFileSync(new URL(`../migrations/${nome}`, import.meta.url), 'utf8'))
  const DB = {
    prepare(sql) {
      const montar = (params) => ({
        bind: (...p) => montar(p),
        async first() { return banco.prepare(sql).get(...params) ?? null },
        async all() { return { results: banco.prepare(sql).all(...params) } },
        async run() {
          const r = banco.prepare(sql).run(...params)
          return { success: true, meta: { changes: Number(r.changes) } }
        },
        _rodar() {
          const r = banco.prepare(sql).run(...params)
          return { success: true, meta: { changes: Number(r.changes) } }
        },
      })
      return montar([])
    },
    async batch(stmts) {
      banco.exec('BEGIN')
      try {
        const r = stmts.map((s) => s._rodar())
        banco.exec('COMMIT')
        return r
      } catch (e) { banco.exec('ROLLBACK'); throw e }
    },
  }
  return { banco, DB }
}

async function ambiente() {
  const { banco, DB } = criarBanco()
  const env = { DB, LOGIN_NOVO: '1', SYNC_NOVO: '1', ADMIN_TOKEN: 't'.repeat(40) }
  const hash = await hashSenha(SENHA)
  for (const [id, email, papel] of [
    ['us-admin', 'yves@exemplo.com', 'admin'],
    ['us-bete', 'bete@exemplo.com', 'vendedor'],
  ]) {
    banco.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
                   VALUES (?, '1', ?, 'X', ?, ?, 0, 0)`).run(id, email, papel, hash)
  }
  const post = (caminho, corpo, headers = {}) => new Request(`https://loja.exemplo${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo', ...headers },
    body: JSON.stringify(corpo),
  })
  const logar = async (email) => {
    const r = await login({ request: post('/api/auth/login', { email, senha: SENHA }), env })
    assert.equal(r.status, 200)
    return r.json()
  }
  const admin = await logar('yves@exemplo.com')
  const bete = await logar('bete@exemplo.com')
  const sincronizar = async (sessao, corpo) => {
    const r = await sync({
      request: post('/api/sync', { sync_v: 1, cursor: 0, operacoes: [], ...corpo },
        { authorization: `Bearer ${sessao.acesso_token}` }),
      env,
    })
    return { r, corpo: await r.json() }
  }
  return { banco, admin, bete, sincronizar }
}

let seqOp = 0
const op = (tipo, entidade, uuid, payload = {}) => ({
  op_id: `op-reg-${++seqOp}`, tipo, entidade, entidade_uuid: uuid, payload,
  base_versao: null, relogio: `${Date.now()}.${seqOp}.ap`, criado_em_ms: Date.now(),
})

async function semearClientes(sincronizar, admin, n) {
  const registros = Array.from({ length: n }, (_, i) => ({
    entidade: 'cliente_fiado', entidade_uuid: `cli-${i}`,
    dados: { uid: `cli-${i}`, nome: `Cliente ${i}` },
  }))
  const r = await sincronizar(admin, { snapshot_enviar: registros, snapshot_total: n })
  assert.equal(r.r.status, 200)
}

test('trava de regressão: lote que apaga muitos vira conflito, nada some', async () => {
  const { banco, admin, sincronizar } = await ambiente()
  await semearClientes(sincronizar, admin, 40)
  const lote = Array.from({ length: 20 }, (_, i) =>
    op('cliente_fiado.apagar', 'cliente_fiado', `cli-${i}`))
  const r = await sincronizar(admin, { operacoes: lote })
  assert.equal(r.r.status, 200)
  assert.ok(r.corpo.resultados.every((x) => x.resultado === 'conflito'))
  assert.match(r.corpo.resultados[0].motivo, /trava de regressão/)
  assert.equal(r.corpo.regressao.alvos, 20)
  const ativos = banco.prepare(
    `SELECT COUNT(*) n FROM registros_sync WHERE tenant_id='1' AND apagado_em IS NULL`).get().n
  assert.equal(ativos, 40, 'registro apagado em silêncio apesar da trava')
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM conflitos_sync').get().n, 20)

  // Exclusão pequena e normal continua aplicando.
  const pequena = await sincronizar(admin, {
    operacoes: [op('cliente_fiado.apagar', 'cliente_fiado', 'cli-39')],
  })
  assert.equal(pequena.corpo.resultados[0].resultado, 'aplicada')
})

test('trava de regressão: baseline bem menor que o servidor é recusada', async () => {
  const { admin, sincronizar } = await ambiente()
  await semearClientes(sincronizar, admin, 40)
  const r = await sincronizar(admin, {
    snapshot_enviar: [{ entidade: 'cliente_fiado', entidade_uuid: 'velho', dados: { uid: 'velho' } }],
    snapshot_total: 3,
  })
  assert.equal(r.r.status, 409)
  assert.match(r.corpo.erro, /trava de regressão/)
})

test('restabelecer servidor: só Admin, registrado, soft-delete e delta', async () => {
  const { banco, admin, bete, sincronizar } = await ambiente()
  await semearClientes(sincronizar, admin, 5)

  // Bete não restabelece.
  const proibido = await sincronizar(bete, {
    rebaseline: { id: 'rb-bete', parte: 0, total_partes: 1, registros: [], finalizar: true },
  })
  assert.equal(proibido.r.status, 403)

  // Admin restabelece com 2 clientes: os outros 3 viram soft-delete registrado.
  const r = await sincronizar(admin, {
    rebaseline: {
      id: 'rb-1', parte: 0, total_partes: 1, total_registros: 2, finalizar: true,
      registros: [0, 1].map((i) => ({
        entidade: 'cliente_fiado', entidade_uuid: `cli-${i}`,
        dados: { uid: `cli-${i}`, nome: `Cliente certo ${i}` },
      })),
    },
  })
  assert.equal(r.r.status, 200)
  assert.equal(r.corpo.rebaseline.gravados, 2)
  assert.equal(r.corpo.rebaseline.apagados, 3)
  const ativos = banco.prepare(
    `SELECT COUNT(*) n FROM registros_sync WHERE tenant_id='1' AND apagado_em IS NULL`).get().n
  assert.equal(ativos, 2)
  const total = banco.prepare(
    `SELECT COUNT(*) n FROM registros_sync WHERE tenant_id='1'`).get().n
  assert.equal(total, 5, 'soft-delete apagou de verdade (DELETE)')
  const ops = banco.prepare(
    `SELECT COUNT(*) n FROM operacoes WHERE tipo='servidor.rebaseline'`).get().n
  assert.ok(ops >= 2, 're-baseline sem registro no livro-caixa')
  // Delta carrega os apagados para os outros aparelhos convergirem.
  const delta = await sincronizar(bete, { cursor: 0 })
  const estados = delta.corpo.delta.flatMap((d) => d.estados)
  assert.equal(estados.filter((e) => e.apagado).length, 3)
})
