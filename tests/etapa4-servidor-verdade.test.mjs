// Etapa 4 offline-first (só a loja do Yves): servidor é a verdade,
// Drive só cópia manual, snapshot restaura o aparelho, Admin revoga
// aparelho e PIN é trava local.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as refresh } from '../functions/api/auth/refresh.js'
import { onRequestGet as listarAparelhos, onRequestPost as revogarAparelho } from '../functions/api/auth/aparelhos.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import { hashSenha } from '../functions/_lib/auth.js'
import { db, gravarRegistro } from '../src/db.js'
import {
  loginSyncServidor, restaurarSnapshotServidor, listarAparelhosServidor,
  revogarAparelhoServidor, CHAVE_PILOTO, CHAVE_SESSAO,
} from '../src/services/syncServidor.js'
import { definirPin, verificarPin } from '../src/store/aparelho.js'

const SENHA = 'senha-etapa4-123'
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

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
        const resultados = stmts.map(s => s._rodar())
        banco.exec('COMMIT')
        return resultados
      } catch (e) {
        banco.exec('ROLLBACK')
        throw e
      }
    },
  }
  return { banco, DB }
}

const req = (caminho, { metodo = 'POST', corpo = null, token = null } = {}) =>
  new Request(`https://loja.exemplo${caminho}`, {
    method: metodo,
    headers: {
      'content-type': 'application/json', origin: 'https://loja.exemplo',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  })

async function ambiente() {
  const { banco, DB } = criarBanco()
  const env = { DB, LOGIN_NOVO: '1', SYNC_NOVO: '1', ADMIN_TOKEN: 't'.repeat(40) }
  const hash = await hashSenha(SENHA)
  banco.prepare(`INSERT INTO tenants (id, slug, nome, criado_em, atualizado_em)
                 VALUES ('2', 'outra', 'Outra', 0, 0)`).run()
  for (const [id, tenant, email, nome, papel] of [
    ['us-admin', '1', 'yves@exemplo.com', 'Yves', 'admin'],
    ['us-bete', '1', 'bete@exemplo.com', 'Bete', 'vendedor'],
    ['us-outra', '2', 'yves@exemplo.com', 'Outra', 'admin'],
  ]) {
    banco.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
                   VALUES (?, ?, ?, ?, ?, ?, 0, 0)`).run(id, tenant, email, nome, papel, hash)
  }
  async function logar(email, { slug, aparelho } = {}) {
    const r = await login({
      request: req('/api/auth/login', {
        corpo: { email, senha: SENHA, tenant_slug: slug, aparelho_nome: aparelho || '' },
      }),
      env,
    })
    assert.equal(r.status, 200)
    return r.json()
  }
  // fetchFn do cliente apontando para os handlers reais.
  const fetchFn = async (caminho, opcoes = {}) => {
    const request = new Request(`https://loja.exemplo${caminho}`, {
      ...opcoes,
      headers: { ...(opcoes.headers || {}), origin: 'https://loja.exemplo' },
    })
    if (caminho === '/api/auth/login') return login({ request, env })
    if (caminho === '/api/auth/refresh') return refresh({ request, env })
    if (caminho === '/api/auth/aparelhos') {
      return opcoes.method === 'GET'
        ? listarAparelhos({ request, env }) : revogarAparelho({ request, env })
    }
    if (caminho === '/api/sync') return sync({ request, env })
    throw new Error(`rota inesperada ${caminho}`)
  }
  async function sincronizar(sessao, corpo) {
    const r = await sync({
      request: req('/api/sync', {
        corpo: { sync_v: 1, cursor: 0, operacoes: [], ...corpo },
        token: sessao.acesso_token,
      }),
      env,
    })
    return { r, corpo: await r.json() }
  }
  return { banco, env, fetchFn, logar, sincronizar }
}

beforeEach(async () => {
  await db.open()
  for (const t of db.tables) await t.clear()
})

test('aparelhos: Admin lista, Vendedor não, revogar mata acesso e refresh', async () => {
  const { env, logar } = await ambiente()
  const admin = await logar('yves@exemplo.com', { aparelho: 'Celular do Yves' })
  const bete = await logar('bete@exemplo.com', { aparelho: 'Celular da Bete' })
  const desktop = await logar('yves@exemplo.com', { aparelho: 'Desktop' })
  const outra = await logar('yves@exemplo.com', { slug: 'outra', aparelho: 'Outra loja' })
  assert.ok(admin.aparelho_id && bete.aparelho_id)

  const lista = await (await listarAparelhos({
    request: req('/api/auth/aparelhos', { metodo: 'GET', token: admin.acesso_token }), env,
  })).json()
  assert.equal(lista.aparelhos.length, 3, 'aparelho de outra loja vazou na lista')
  assert.equal(lista.aparelhos.find(a => a.id === admin.aparelho_id).atual, true)
  assert.equal(lista.aparelhos.find(a => a.id === bete.aparelho_id).nome, 'Celular da Bete')

  const proibido = await listarAparelhos({
    request: req('/api/auth/aparelhos', { metodo: 'GET', token: bete.acesso_token }), env,
  })
  assert.equal(proibido.status, 403)

  // Não revoga o aparelho em uso nem o de outra loja.
  const atual = await revogarAparelho({
    request: req('/api/auth/aparelhos', { corpo: { id: admin.aparelho_id }, token: admin.acesso_token }), env,
  })
  assert.equal(atual.status, 409)
  const alheio = await revogarAparelho({
    request: req('/api/auth/aparelhos', { corpo: { id: outra.aparelho_id }, token: admin.acesso_token }), env,
  })
  assert.equal(alheio.status, 404)

  const revogado = await revogarAparelho({
    request: req('/api/auth/aparelhos', { corpo: { id: desktop.aparelho_id }, token: admin.acesso_token }), env,
  })
  assert.equal(revogado.status, 200)
  // Acesso e refresh do revogado morrem; os outros seguem.
  const syncRevogado = await sync({
    request: req('/api/sync', {
      corpo: { sync_v: 1, cursor: 0, operacoes: [] }, token: desktop.acesso_token,
    }),
    env,
  })
  assert.equal(syncRevogado.status, 401)
  const refreshRevogado = await refresh({
    request: req('/api/auth/refresh', { corpo: { refresh_token: desktop.refresh_token } }), env,
  })
  assert.equal(refreshRevogado.status, 401)
  const syncAdmin = await sync({
    request: req('/api/sync', {
      corpo: { sync_v: 1, cursor: 0, operacoes: [] }, token: admin.acesso_token,
    }),
    env,
  })
  assert.equal(syncAdmin.status, 200)
  // Revogar de novo é idempotente.
  const deNovo = await revogarAparelho({
    request: req('/api/auth/aparelhos', { corpo: { id: desktop.aparelho_id }, token: admin.acesso_token }), env,
  })
  assert.equal((await deNovo.json()).ja_revogado, true)
})

test('cliente: listar/revogar aparelhos pelo serviço do app', async () => {
  const { fetchFn, logar } = await ambiente()
  const bete = await logar('bete@exemplo.com', { aparelho: 'Celular da Bete' })
  await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn, aparelhoNome: 'Celular do Yves' })
  const lista = await listarAparelhosServidor({ fetchFn })
  assert.equal(lista.aparelhos.length, 2)
  await revogarAparelhoServidor(bete.aparelho_id, { fetchFn })
  const depois = await listarAparelhosServidor({ fetchFn })
  assert.ok(depois.aparelhos.find(a => a.id === bete.aparelho_id).revogado_em)
})

test('restaurar snapshot: aparelho divergente volta ao servidor, PIN local fica', async () => {
  const { fetchFn, logar, sincronizar } = await ambiente()
  const admin = await logar('yves@exemplo.com', { aparelho: 'Desktop' })
  await sincronizar(admin, {
    snapshot_enviar: [
      { entidade: 'cliente_fiado', entidade_uuid: 'cli-1', dados: { uid: 'cli-1', nome: 'Maria', lojaId: 1 } },
      { entidade: 'venda_fiado', entidade_uuid: 'venda-1', dados: { uid: 'venda-1', total: 32, saldo: 32, status: 'aberto', pagamentos: [] } },
      { entidade: 'config', entidade_uuid: 'company', dados: { chave: 'company', valor: { nome: 'ChocoBete' } } },
    ],
    snapshot_total: 3,
  })

  // Este aparelho restaurou backup velho: fantasma + dado errado + PIN local.
  await db.cad_clientes.put({ uid: 'cli-fantasma', nome: 'Fantasma', lojaId: 9 })
  await db.cad_fiados.put({ uid: 'venda-fantasma', total: 20, saldo: 20, status: 'aberto' })
  await definirPin('4321')
  await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn, aparelhoNome: 'Celular do Yves' })

  // Fila pendente bloqueia a restauração (não apaga venda offline).
  await gravarRegistro('cad_clientes', { uid: 'cli-offline', nome: 'Offline', lojaId: 1 })
  await assert.rejects(() => restaurarSnapshotServidor({ fetchFn }), /fila/)
  await db.fila_operacoes.clear()
  const offline = (await db.cad_clientes.toArray()).find(c => c.uid === 'cli-offline')
  await db.cad_clientes.delete(offline.id)

  let copiaGuardada = false
  const r = await restaurarSnapshotServidor({
    fetchFn,
    antesDeAplicar: async () => { copiaGuardada = true; return true },
  })
  assert.equal(copiaGuardada, true)
  assert.equal(r.registros, 3)
  assert.ok(r.removidos >= 2, 'fantasmas do backup velho não saíram')
  assert.deepEqual((await db.cad_clientes.toArray()).map(c => c.nome), ['Maria'])
  assert.deepEqual((await db.cad_fiados.toArray()).map(f => f.uid), ['venda-1'])
  assert.equal((await db.config.get('company')).valor.nome, 'ChocoBete')
  // PIN local e sessão sobrevivem à restauração.
  assert.equal(await verificarPin('4321'), true)
  assert.ok(await db.config.get(CHAVE_SESSAO))
  assert.equal((await db.config.get(CHAVE_PILOTO)).valor, true)
})

test('snapshot da Bete não apaga financeiro local que não desce pro papel', async () => {
  const { fetchFn, logar, sincronizar } = await ambiente()
  const admin = await logar('yves@exemplo.com')
  await sincronizar(admin, {
    snapshot_enviar: [
      { entidade: 'cliente_fiado', entidade_uuid: 'cli-1', dados: { uid: 'cli-1', nome: 'Maria' } },
      { entidade: 'financeiro', entidade_uuid: 'fin-1', dados: { uid: 'fin-1', valor: 100 } },
    ],
    snapshot_total: 2,
  })
  await db.financeiro.put({ uid: 'fin-local', valor: 50, data: '2027-01-01' })
  await loginSyncServidor('bete@exemplo.com', SENHA, { fetchFn, aparelhoNome: 'Celular da Bete' })
  await restaurarSnapshotServidor({ fetchFn })
  assert.deepEqual((await db.cad_clientes.toArray()).map(c => c.nome), ['Maria'])
  assert.equal(await db.financeiro.count(), 1, 'financeiro local sumiu no snapshot da Bete')
})

test('PIN não sobe: operação e baseline com admin_pin são recusadas/filtradas', async () => {
  const { logar, sincronizar } = await ambiente()
  const admin = await logar('yves@exemplo.com')
  const baseline = await sincronizar(admin, {
    snapshot_enviar: [
      { entidade: 'config', entidade_uuid: 'admin_pin', dados: { chave: 'admin_pin', valor: { hash: 'x' } } },
    ],
    snapshot_total: 1,
  })
  assert.equal(baseline.r.status, 422)
  const op = await sincronizar(admin, {
    operacoes: [{
      op_id: 'op-pin-1', tipo: 'config.alterar', entidade: 'config',
      entidade_uuid: 'admin_pin', payload: { chave: 'admin_pin', valor: { hash: 'x' } },
      relogio: '1.0000.ap', criado_em_ms: Date.now(),
    }],
  })
  assert.equal(op.corpo.resultados[0].resultado, 'recusada')
})

test('Drive é só manual: sem gatilho automático nem merge', () => {
  const app = ler('src/App.vue')
  const store = ler('src/store.js')
  const backup = ler('src/store/backup.js')
  assert.doesNotMatch(app, /tentarReconectarSilenciosamente|iniciarRenovacaoPorToque|verificarDriveMudou|google-drive:token-renovado/)
  assert.doesNotMatch(store, /mesclar|resolverConflitoSync|salvarBackupNoDrive/)
  assert.equal(existsSync(new URL('../src/services/merge.js', import.meta.url)), false)
  // Exportar é manual com confirmação e conta; conectar não sincroniza.
  assert.match(backup, /Exportação MANUAL para o Drive/)
  assert.match(backup, /confirmarContaGoogleConectada\(\)/)
  assert.doesNotMatch(backup, /await iniciarSync\(\)\n      carregarHistoricoDrive/)
  // Sync automático da store é só servidor.
  assert.match(store, /sincronizarServidorSePiloto\(\)/)
  assert.match(ler('src/views/TabAjustes.vue'), /<AparelhosServidor \/>/)
  assert.match(ler('src/components/SyncServidorPiloto.vue'), /Restaurar pelo servidor/)
})
