// Sync offline-first etapa 3: servidor real (node:sqlite + migrations
// 0001–0004) e cliente Dexie real (fake-indexeddb). Piloto atrás de flag;
// Drive não é tocado aqui.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import { onRequestPost as criarUsuario } from '../functions/api/auth/usuarios.js'
import { hashSenha } from '../functions/_lib/auth.js'
import { db, configSet, exportarDados, gravarRegistro, listarOperacoesPendentes } from '../src/db.js'
import {
  aplicarEstadosServidor, prepararBaselineLocal, sincronizarServidorSePiloto,
  criarUsuarioPiloto, CHAVE_PILOTO, CHAVE_SESSAO,
} from '../src/services/syncServidor.js'

const SENHA = 'senha-piloto-123'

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

const post = (caminho, corpo, headers = {}) => new Request(`https://loja.exemplo${caminho}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo', ...headers },
  body: JSON.stringify(corpo),
})

async function ambiente() {
  const { banco, DB } = criarBanco()
  const env = { DB, LOGIN_NOVO: '1', SYNC_NOVO: '1', ADMIN_TOKEN: 't'.repeat(40) }
  const hash = await hashSenha(SENHA)
  banco.prepare(`INSERT INTO tenants (id, slug, nome, criado_em, atualizado_em)
                 VALUES ('2', 'outra', 'Outra', 0, 0)`).run()
  const usuarios = [
    ['us-admin', '1', 'yves@exemplo.com', 'Yves', 'admin'],
    ['us-bete', '1', 'bete@exemplo.com', 'Bete', 'vendedor'],
    ['us-outra', '2', 'yves@exemplo.com', 'Outra', 'admin'],
  ]
  for (const [id, tenant, email, nome, papel] of usuarios) {
    banco.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
                   VALUES (?, ?, ?, ?, ?, ?, 0, 0)`)
      .run(id, tenant, email, nome, papel, hash)
  }
  async function logar(email, slug) {
    const r = await login({
      request: post('/api/auth/login', { email, senha: SENHA, tenant_slug: slug }),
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
      request: post('/api/sync', { sync_v: 1, cursor: 0, operacoes: [], ...corpo },
        { authorization: `Bearer ${sessao.acesso_token}` }),
      env,
    })
    return { r, corpo: await r.json() }
  }
  return { banco, env, admin, bete, outra, sincronizar }
}

let seqOp = 0
const op = (tipo, entidade, uuid, payload = {}) => ({
  op_id: `op-${++seqOp}-${tipo}`,
  tipo, entidade, entidade_uuid: uuid, payload,
  base_versao: null, relogio: `${Date.now()}.${String(seqOp).padStart(4, '0')}.ap-teste`,
  criado_em_ms: Date.now(),
})

async function limparLocal() {
  await db.open()
  for (const t of db.tables) await t.clear()
}
beforeEach(limparLocal)

test('flag desligada: /api/sync é 404 e nada muda', async () => {
  const { env, admin } = await ambiente()
  for (const flags of [{ SYNC_NOVO: undefined }, { LOGIN_NOVO: undefined }]) {
    const r = await sync({
      request: post('/api/sync', { sync_v: 1, cursor: 0, operacoes: [] },
        { authorization: `Bearer ${admin.acesso_token}` }),
      env: { ...env, ...flags },
    })
    assert.equal(r.status, 404)
  }
  const semSessao = await sync({
    request: post('/api/sync', { sync_v: 1, cursor: 0, operacoes: [] }), env,
  })
  assert.equal(semSessao.status, 401)
})

test('baseline do Admin e snapshot da Bete filtrado por papel', async () => {
  const { admin, bete, sincronizar } = await ambiente()
  const envio = await sincronizar(admin, {
    snapshot_enviar: [
      { entidade: 'insumo', entidade_uuid: 'cacau', dados: { uuid: 'cacau', nome: 'Cacau', custo_unitario: 10, estoque_atual: 5 } },
      { entidade: 'financeiro', entidade_uuid: 'fin-1', dados: { uid: 'fin-1', valor: 100 } },
      { entidade: 'pedido', entidade_uuid: 'ped-1', dados: { uuid: 'ped-1', total: 50, custo_snapshot: { custo: 20 } } },
      { entidade: 'config', entidade_uuid: 'company', dados: { chave: 'company', valor: { nome: 'ChocoBete' } } },
    ],
  })
  assert.equal(envio.r.status, 200)
  assert.equal(envio.corpo.baseline.gravados, 4)

  // Bete não semeia baseline.
  const beteBaseline = await sincronizar(bete, {
    snapshot_enviar: [{ entidade: 'insumo', entidade_uuid: 'x', dados: { uuid: 'x' } }],
  })
  assert.equal(beteBaseline.r.status, 403)

  const snap = await sincronizar(bete, { snapshot: {} })
  const porEntidade = Object.fromEntries(
    snap.corpo.snapshot.registros.map(r => [r.entidade, r]))
  assert.equal(porEntidade.financeiro, undefined, 'financeiro desceu pra Bete')
  assert.equal(porEntidade.config, undefined, 'company desceu pra Bete')
  assert.equal(porEntidade.insumo.dados.custo_unitario, undefined, 'custo do insumo desceu')
  assert.equal(porEntidade.pedido.dados.custo_snapshot.custo, 20,
    'custo da encomenda precisa descer pra Bete')
})

test('ordem da fila, idempotência e cancelar × já recebido vira conflito', async () => {
  const { banco, admin, bete, sincronizar } = await ambiente()
  const venda = {
    uid: 'venda-1', total: 50, saldo: 50, status: 'aberto', pagamentos: [],
    clienteNome: 'Maria', itens: [{ nome: 'Trufa', qtd: 2 }],
  }
  const lote = [
    op('venda_fiado.criar', 'venda_fiado', 'venda-1', { registro: venda }),
    op('pagamento_fiado.registrar', 'venda_fiado', 'venda-1', {
      valor: 50,
      registro: {
        ...venda, saldo: 0, status: 'pago',
        pagamentos: [{ valor: 50, data: '2027-01-01', hora: '10:00', criadoEm: '2027-01-01T13:00:00Z' }],
      },
    }),
    // Bete cancela offline depois; o servidor já recebeu: conflito humano.
    op('venda_fiado.apagar', 'venda_fiado', 'venda-1', {}),
  ]
  const primeira = await sincronizar(bete, { operacoes: lote })
  assert.deepEqual(primeira.corpo.resultados.map(r => r.resultado),
    ['aplicada', 'aplicada', 'conflito'])
  assert.ok(primeira.corpo.resultados[0].seq < primeira.corpo.resultados[1].seq)
  const estado = banco.prepare(
    `SELECT dados, apagado_em FROM registros_sync
      WHERE tenant_id = '1' AND entidade = 'venda_fiado' AND entidade_uuid = 'venda-1'`).get()
  assert.equal(estado.apagado_em, null, 'venda recebida sumiu em silêncio')
  assert.equal(JSON.parse(estado.dados).saldo, 0)
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM conflitos_sync').get().n, 1)

  // Reenvio do mesmo lote (rede caiu no meio): nada duplica.
  const antes = banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n
  const segunda = await sincronizar(bete, { operacoes: lote })
  assert.ok(segunda.corpo.resultados.every(r => r.repetida))
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n, antes)

  // Admin recebe o delta com estado resultante; cursor avança.
  const delta = await sincronizar(admin, { cursor: 0 })
  assert.equal(delta.corpo.delta.length, 2) // conflito não entra no delta
  assert.equal(delta.corpo.delta[1].estados[0].dados.saldo, 0)
  assert.ok(delta.corpo.cursor >= 3)
})

test('pagamento concorrente soma sem sobrescrever; papel e estoque negativo', async () => {
  const { admin, bete, sincronizar } = await ambiente()
  const venda = { uid: 'v2', total: 100, saldo: 100, status: 'aberto', pagamentos: [] }
  await sincronizar(bete, { operacoes: [op('venda_fiado.criar', 'venda_fiado', 'v2', { registro: venda })] })
  const pagamento = (valor, criadoEm) => op('pagamento_fiado.registrar', 'venda_fiado', 'v2', {
    valor,
    registro: { ...venda, saldo: 100 - valor, pagamentos: [{ valor, criadoEm }] },
  })
  const [a, b] = [pagamento(30, '2027-01-01T10:00:00Z'), pagamento(20, '2027-01-01T11:00:00Z')]
  assert.equal((await sincronizar(admin, { operacoes: [a] })).corpo.resultados[0].resultado, 'aplicada')
  // O payload da Bete não conhecia os 30 do Admin; mesmo assim soma.
  const rb = await sincronizar(bete, { operacoes: [b] })
  assert.equal(rb.corpo.resultados[0].resultado, 'aplicada')
  const delta = await sincronizar(admin, { cursor: rb.corpo.cursor - 1 })
  assert.equal(delta.corpo.delta.at(-1).estados[0].dados.saldo, 50)
  assert.equal(delta.corpo.delta.at(-1).estados[0].dados.pagamentos.length, 2)

  // Bete não escreve financeiro nem config do Admin.
  const proibidas = await sincronizar(bete, {
    operacoes: [
      op('financeiro.lancar', 'financeiro', 'fin-x', { registro: { uid: 'fin-x', valor: 1 } }),
      op('config.alterar', 'config', 'company', { chave: 'company', valor: { nome: 'X' } }),
    ],
  })
  assert.deepEqual(proibidas.corpo.resultados.map(r => r.resultado), ['recusada', 'recusada'])

  // Produção/estoque nunca trava: baixa maior que o saldo aplica e fica negativa.
  await sincronizar(admin, {
    operacoes: [op('insumo.criar', 'insumo', 'leite', {
      registro: { uuid: 'leite', nome: 'Leite', estoque_atual: 2 },
    })],
  })
  const baixa = await sincronizar(admin, {
    operacoes: [op('estoque.baixa', 'insumo', 'leite', { delta: -5, saldo_apos: -3 })],
  })
  assert.equal(baixa.corpo.resultados[0].resultado, 'aplicada')
  assert.equal(baixa.corpo.delta.at(-1).estados[0].dados.estoque_atual, -3)
})

test('delta paginado por cursor e isolamento entre tenants', async () => {
  const { admin, outra, sincronizar } = await ambiente()
  const lote = []
  for (let i = 0; i < 105; i++) {
    lote.push(op('config.alterar', 'config', `chave_${i}`, { chave: `chave_${i}`, valor: i }))
  }
  await sincronizar(admin, { operacoes: lote.slice(0, 50) })
  await sincronizar(admin, { operacoes: lote.slice(50, 100) })
  await sincronizar(admin, { operacoes: lote.slice(100) })

  const pagina1 = await sincronizar(admin, { cursor: 0 })
  assert.equal(pagina1.corpo.delta.length, 100)
  assert.equal(pagina1.corpo.tem_mais, true)
  const pagina2 = await sincronizar(admin, { cursor: pagina1.corpo.cursor })
  assert.equal(pagina2.corpo.delta.length, 5)
  assert.equal(pagina2.corpo.tem_mais, false)

  // Outra confeitaria não vê nada do tenant 1 e pode reusar o mesmo op_id.
  const deltaOutra = await sincronizar(outra, { cursor: 0, snapshot: {} })
  assert.equal(deltaOutra.corpo.delta.length, 0)
  assert.equal(deltaOutra.corpo.snapshot.registros.length, 0)
  const mesmoOp = { ...lote[0] }
  const aplicadoOutra = await sincronizar(outra, { operacoes: [mesmoOp] })
  assert.equal(aplicadoOutra.corpo.resultados[0].resultado, 'aplicada')
  assert.equal(aplicadoOutra.corpo.resultados[0].repetida, undefined)
})

test('cliente: aplica estado preservando id local e pendente mais novo', async () => {
  await db.cad_fiados.add({ uid: 'v-local', total: 10, saldo: 10, pagamentos: [] })
  const local = (await db.cad_fiados.toArray()).find(r => r.uid === 'v-local')
  await aplicarEstadosServidor([{
    entidade: 'venda_fiado', entidade_uuid: 'v-local', apagado: false,
    dados: { id: 999, uid: 'v-local', total: 10, saldo: 0, pagamentos: [{ valor: 10 }] },
  }], { preservarPendentes: false })
  const depois = (await db.cad_fiados.toArray()).find(r => r.uid === 'v-local')
  assert.equal(depois.id, local.id, 'id numérico do outro aparelho vazou')
  assert.equal(depois.saldo, 0)

  await gravarRegistro('produtos', { uuid: 'p-local', nome: 'Novo' }, 'insumo.criar')
  const r = await aplicarEstadosServidor([{
    entidade: 'insumo', entidade_uuid: 'p-local', apagado: false,
    dados: { uuid: 'p-local', nome: 'Velho do servidor' },
  }])
  assert.equal(r.pulados, 1)
  assert.equal((await db.produtos.get('p-local')).nome, 'Novo')

  await configSet('admin_pin', { v: 2, salt: 'a', hash: 'b' })
  const baseline = await prepararBaselineLocal()
  assert.ok(!baseline.some(x => x.entidade_uuid === 'admin_pin'))
  assert.ok(!JSON.stringify(baseline).includes('"hash":"b"'))
})

test('cliente piloto: envia fila, limpa confirmada e guarda conflito visível', async () => {
  const { env, admin, sincronizar } = await ambiente()
  await sincronizar(admin, {
    snapshot_enviar: [{
      entidade: 'venda_fiado', entidade_uuid: 'v-paga',
      dados: {
        uid: 'v-paga', total: 50, saldo: 0, status: 'pago',
        pagamentos: [{ valor: 50, criadoEm: '2027-01-01T10:00:00Z' }],
      },
    }],
  })

  await configSet(CHAVE_PILOTO, true)
  await configSet(CHAVE_SESSAO, {
    acesso_token: admin.acesso_token, refresh_token: admin.refresh_token,
    acesso_expira_em: admin.acesso_expira_em,
    tenant: admin.tenant, usuario: admin.usuario,
  })
  await gravarRegistro('produtos', { uuid: 'p-piloto', nome: 'Cacau' }, 'insumo.criar')
  await db.fila_operacoes.add({
    op_id: 'op-cancelar-paga', tipo: 'venda_fiado.apagar', entidade: 'venda_fiado',
    entidade_uuid: 'v-paga', payload: {}, base_versao: null,
    relogio: '1.0001.ap', criado_em: new Date().toISOString(),
    estado: 'pendente', tentativas: 0, motivo_recusa: null,
  })

  const fetchFn = async (caminho, opcoes) => sync({
    request: new Request(`https://loja.exemplo${caminho}`, opcoes), env,
  })
  const resumo = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumo.confirmadas, 1)
  assert.equal(resumo.conflitos, 1)
  assert.equal((await listarOperacoesPendentes()).length, 0)
  const conflitos = await db.conflitos_pendentes.toArray()
  assert.equal(conflitos.length, 1)
  assert.match(conflitos[0].motivo, /já recebeu/)
  const meta = await db.meta_sync.get('estado')
  assert.ok(meta.cursor_seq > 0)
  assert.equal(meta.baseline_feita, true)
})

test('criar usuário do piloto sem comando: token só na chamada, nunca gravado', async () => {
  const { env } = await ambiente()
  const token = env.ADMIN_TOKEN
  const fetchFn = async (caminho, opcoes) => criarUsuario({
    request: new Request(`https://loja.exemplo${caminho}`, {
      ...opcoes, headers: { ...opcoes.headers, origin: 'https://loja.exemplo' },
    }),
    env,
  })
  const dados = { adminToken: token, nome: 'Yves', email: 'novo-admin@exemplo.com', senha: 'senha-nova-123', papel: 'admin' }
  const usuario = await criarUsuarioPiloto(dados, { fetchFn })
  assert.equal(usuario.email, 'novo-admin@exemplo.com')
  assert.equal(usuario.papel, 'admin')
  assert.ok(!('senha' in usuario) && !('senha_hash' in usuario))

  // Duplicado, token errado e flag desligada chegam com status pra tela traduzir.
  await assert.rejects(criarUsuarioPiloto(dados, { fetchFn }), (e) => e.status === 409)
  await assert.rejects(
    criarUsuarioPiloto({ ...dados, adminToken: 'x'.repeat(40), email: 'outro@exemplo.com' }, { fetchFn }),
    (e) => e.status === 401)
  const fetchSemFlag = async (caminho, opcoes) => criarUsuario({
    request: new Request(`https://loja.exemplo${caminho}`, {
      ...opcoes, headers: { ...opcoes.headers, origin: 'https://loja.exemplo' },
    }),
    env: { ...env, LOGIN_NOVO: undefined },
  })
  await assert.rejects(
    criarUsuarioPiloto({ ...dados, email: 'terceiro@exemplo.com' }, { fetchFn: fetchSemFlag }),
    (e) => e.status === 404)

  // O token não foi parar em backup, fila de operações nem config do aparelho.
  assert.ok(!JSON.stringify(await exportarDados()).includes(token))
  assert.ok(!JSON.stringify(await db.fila_operacoes.toArray()).includes(token))
  assert.ok(!JSON.stringify(await db.config.toArray()).includes(token))
})

test('formulário de criar usuário só em Ajustes, nunca na folha da Bete', () => {
  const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
  assert.match(ler('src/views/TabAjustes.vue'), /<SyncServidorPiloto permitir-criar-usuarios \/>/)
  assert.doesNotMatch(ler('src/components/AparelhoSheet.vue'), /permitir-criar-usuarios/)
  const cartao = ler('src/components/SyncServidorPiloto.vue')
  assert.match(cartao, /v-if="permitirCriarUsuarios"/)
  assert.match(cartao, /v-model="adminToken" type="password" autocomplete="off"/)
  // Token nunca passa por config/operação a partir da tela. exportarDados
  // só aparece para a cópia de segurança local antes de restaurar snapshot.
  assert.doesNotMatch(cartao, /configSet|registrarOperacao/)
  assert.match(cartao, /salvarSnapshot\(dados, 'antes de restaurar pelo servidor'\)/)
})
