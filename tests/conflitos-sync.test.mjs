// Área de decisão de conflitos: endpoint só Admin, decisão registrada
// como operação, nada apagado em silêncio. Servidor real (node:sqlite +
// migrations) e resumo em linguagem simples.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import {
  onRequestGet as listar, onRequestPost as decidir,
} from '../functions/api/sync/conflitos.js'
import { hashSenha } from '../functions/_lib/auth.js'
import { resumirConflito } from '../src/modules/conflitosSync.js'
import { avaliarSegurancaDados } from '../src/modules/alertaBackup.js'

const SENHA = 'senha-conflitos-123'

function criarBanco() {
  const banco = new DatabaseSync(':memory:')
  for (const nome of [
    '0001_cardapio.sql', '0002_remove_registros.sql',
    '0003_fundacao_tenant.sql', '0004_sync_servidor.sql',
  ]) {
    banco.exec(readFileSync(new URL(`../migrations/${nome}`, import.meta.url), 'utf8'))
  }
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

const req = (caminho, { metodo = 'POST', corpo, token } = {}) => new Request(
  `https://loja.exemplo${caminho}`,
  {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      origin: 'https://loja.exemplo',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(metodo === 'GET' ? {} : { body: JSON.stringify(corpo || {}) }),
  },
)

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
                   VALUES (?, ?, ?, ?, ?, ?, 0, 0)`)
      .run(id, tenant, email, nome, papel, hash)
  }
  async function logar(email, slug) {
    const r = await login({
      request: req('/api/auth/login', { corpo: { email, senha: SENHA, tenant_slug: slug } }),
      env,
    })
    assert.equal(r.status, 200)
    return r.json()
  }
  const admin = await logar('yves@exemplo.com')
  const bete = await logar('bete@exemplo.com')
  const outra = await logar('yves@exemplo.com', 'outra')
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
  return { banco, env, admin, bete, outra, sincronizar }
}

let seqOp = 0
const op = (tipo, entidade, uuid, payload = {}) => ({
  op_id: `op-conf-${++seqOp}`,
  tipo, entidade, entidade_uuid: uuid, payload,
  base_versao: null, relogio: `${Date.now()}.${seqOp}.ap`,
  criado_em_ms: Date.now(),
})

async function criarConflitoCancelarRecebida({ bete, sincronizar }, uid) {
  const venda = {
    uid, total: 50, saldo: 50, status: 'aberto', pagamentos: [],
    clienteNome: 'Maria', itens: [{ nome: 'Trufa', qty: 2 }],
  }
  const r = await sincronizar(bete, {
    operacoes: [
      op('venda_fiado.criar', 'venda_fiado', uid, { registro: venda }),
      op('pagamento_fiado.registrar', 'venda_fiado', uid, {
        valor: 50,
        registro: {
          ...venda, saldo: 0, status: 'pago',
          pagamentos: [{ valor: 50, data: '2027-01-01', hora: '10:00', criadoEm: '2027-01-01T13:00:00Z' }],
        },
      }),
      op('venda_fiado.apagar', 'venda_fiado', uid, {}),
    ],
  })
  assert.deepEqual(r.corpo.resultados.map(x => x.resultado),
    ['aplicada', 'aplicada', 'conflito'])
  assert.equal(r.corpo.conflitos_pendentes, 1)
  return r
}

test('listar: só Admin do tenant, com fato completo e sem segredo', async () => {
  const ctx = await ambiente()
  await criarConflitoCancelarRecebida(ctx, 'venda-1')

  const semSessao = await listar({ request: req('/api/sync/conflitos', { metodo: 'GET' }), env: ctx.env })
  assert.equal(semSessao.status, 401)
  const daBete = await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.bete.acesso_token }),
    env: ctx.env,
  })
  assert.equal(daBete.status, 403, 'Bete não vê conflito')
  const outraLoja = await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.outra.acesso_token }),
    env: ctx.env,
  })
  assert.equal((await outraLoja.json()).conflitos.length, 0, 'tenant vazou')

  const r = await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.admin.acesso_token }),
    env: ctx.env,
  })
  assert.equal(r.status, 200)
  const corpo = await r.json()
  assert.equal(corpo.total_pendentes, 1)
  const [conflito] = corpo.conflitos
  assert.equal(conflito.tipo, 'venda_fiado.apagar')
  assert.equal(conflito.usuario.nome, 'Bete')
  assert.equal(conflito.papel, 'vendedor')
  assert.ok(conflito.aparelho.id)
  assert.match(conflito.motivo, /já recebeu/)
  assert.equal(conflito.servidor.dados.clienteNome, 'Maria')
  assert.equal(conflito.servidor.dados.saldo, 0)
  assert.equal(conflito.servidor.apagado, false)

  const resumo = resumirConflito(conflito)
  assert.match(resumo.titulo, /apagar.*Maria/)
  assert.match(resumo.oQueAconteceu, /Nada foi apagado/)
  assert.ok(resumo.servidor.some(l => l.includes('50')))
  assert.ok(resumo.quemQuando.includes('Bete'))

  const flagsOff = await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.admin.acesso_token }),
    env: { ...ctx.env, SYNC_NOVO: undefined },
  })
  assert.equal(flagsOff.status, 404)
})

test('decidir manter servidor: registra operação, nada muda, idempotente', async () => {
  const ctx = await ambiente()
  await criarConflitoCancelarRecebida(ctx, 'venda-1')
  const lista = await (await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.admin.acesso_token }),
    env: ctx.env,
  })).json()
  const id = lista.conflitos[0].id

  const daBete = await decidir({
    request: req('/api/sync/conflitos', {
      corpo: { id, decisao: 'manter_servidor' }, token: ctx.bete.acesso_token,
    }),
    env: ctx.env,
  })
  assert.equal(daBete.status, 403)

  const r = await decidir({
    request: req('/api/sync/conflitos', {
      corpo: { id, decisao: 'manter_servidor' }, token: ctx.admin.acesso_token,
    }),
    env: ctx.env,
  })
  assert.equal(r.status, 200)
  assert.equal((await r.json()).total_pendentes, 0)

  const registro = ctx.banco.prepare(
    `SELECT apagado_em, dados FROM registros_sync
      WHERE tenant_id = '1' AND entidade = 'venda_fiado' AND entidade_uuid = 'venda-1'`).get()
  assert.equal(registro.apagado_em, null, 'manter servidor apagou a venda')
  assert.equal(JSON.parse(registro.dados).status, 'pago')
  const decisao = ctx.banco.prepare(
    `SELECT tipo, resultado, payload FROM operacoes WHERE op_id = ?`).get(`decisao:${id}`)
  assert.equal(decisao.tipo, 'conflito.decisao')
  assert.equal(JSON.parse(decisao.payload).decisao, 'manter_servidor')
  assert.equal(ctx.banco.prepare(
    'SELECT estado FROM conflitos_sync WHERE id = ?').get(id).estado, 'resolvido')

  // Repetir a mesma decisão é idempotente; trocar depois é 409.
  const repetida = await decidir({
    request: req('/api/sync/conflitos', {
      corpo: { id, decisao: 'manter_servidor' }, token: ctx.admin.acesso_token,
    }),
    env: ctx.env,
  })
  assert.equal(repetida.status, 200)
  assert.equal((await repetida.json()).repetida, true)
  const trocada = await decidir({
    request: req('/api/sync/conflitos', {
      corpo: { id, decisao: 'aplicar_operacao' }, token: ctx.admin.acesso_token,
    }),
    env: ctx.env,
  })
  assert.equal(trocada.status, 409)
  assert.equal(ctx.banco.prepare(
    'SELECT COUNT(*) n FROM operacoes WHERE tipo = ?').get('conflito.decisao').n, 1)
})

test('decidir aplicar: soft-delete registrado e delta pros outros aparelhos', async () => {
  const ctx = await ambiente()
  await criarConflitoCancelarRecebida(ctx, 'venda-2')
  const lista = await (await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.admin.acesso_token }),
    env: ctx.env,
  })).json()
  const id = lista.conflitos[0].id

  const r = await decidir({
    request: req('/api/sync/conflitos', {
      corpo: { id, decisao: 'aplicar_operacao' }, token: ctx.admin.acesso_token,
    }),
    env: ctx.env,
  })
  assert.equal(r.status, 200)
  const corpo = await r.json()
  assert.equal(corpo.total_pendentes, 0)

  // Soft-delete: linha continua, pagamentos preservados, nada some.
  const registro = ctx.banco.prepare(
    `SELECT apagado_em, dados FROM registros_sync
      WHERE tenant_id = '1' AND entidade = 'venda_fiado' AND entidade_uuid = 'venda-2'`).get()
  assert.ok(registro.apagado_em)
  assert.equal(JSON.parse(registro.dados).pagamentos.length, 1)

  // Delta da decisão chega pra Bete (estado apagado, sem custo).
  const delta = await ctx.sincronizar(ctx.bete, { cursor: corpo.seq - 1 })
  const item = delta.corpo.delta.find(d => d.tipo === 'conflito.decisao')
  assert.ok(item, 'decisão não entrou no delta')
  assert.equal(item.estados[0].apagado, true)
  assert.equal(delta.corpo.conflitos_pendentes, 0)

  // Histórico de resolvidos aparece na lista.
  const depois = await (await listar({
    request: req('/api/sync/conflitos', { metodo: 'GET', token: ctx.admin.acesso_token }),
    env: ctx.env,
  })).json()
  assert.equal(depois.conflitos.length, 0)
  assert.equal(depois.resolvidos.length, 1)
})

test('aviso liga na área de decisão; vendedor lê que o Admin decide', () => {
  const base = {
    temDados: true,
    servidor: { logado: true, pendentes: 0, conflitos: 1, ultimoSyncEm: new Date().toISOString() },
  }
  const admin = avaliarSegurancaDados({ ...base, servidor: { ...base.servidor, papel: 'admin' } })
  assert.equal(admin.acao, 'conflitos')
  assert.equal(admin.titulo, 'Há conflito para decidir')
  const bete = avaliarSegurancaDados({ ...base, servidor: { ...base.servidor, papel: 'vendedor' } })
  assert.match(bete.msg, /decisão do Admin/)
})
