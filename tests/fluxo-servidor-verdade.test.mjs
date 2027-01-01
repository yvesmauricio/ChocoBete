// Teste de FLUXO completo no novo padrão (servidor = fonte da verdade),
// sem aparelho real nem produção: servidor D1 simulado (node:sqlite +
// migrations 0001–0004) e cliente Dexie real (fake-indexeddb).
//
// Caminho A — cliente novo sem dados: onboarding → checklist → insumo/
// receita/cliente → publicar cardápio (D1 simulado) → primeira venda/fiado
// → sync fila→servidor→outro aparelho (Bete, custo filtrado).
// Caminho B — quem já tem dados e restabelece: backup antigo importado →
// baseline → aparelho novo recebe snapshot → fila offline venda+cancelamento
// → conflito cancelar×recebido → restauração sem duplicar/perder.
//
// "Outro aparelho" = limpar o Dexie local e entrar com a sessão daquele
// papel: o estado que volta só pode vir do servidor.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as refresh } from '../functions/api/auth/refresh.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import { onRequestPost as criarUsuario } from '../functions/api/auth/usuarios.js'
import { onRequestPut as publicarCardapio } from '../functions/api/admin/cardapio/[id].js'
import { hashSenha } from '../functions/_lib/auth.js'
import {
  db, configSet, exportarDados, importarDados, gravarRegistro,
  listarOperacoesPendentes,
} from '../src/db.js'
import {
  sincronizarServidorSePiloto, loginSyncServidor, criarUsuarioPiloto,
  estadoPilotoSync,
} from '../src/services/syncServidor.js'
import { decidirOnboarding, validarLojaOnboarding } from '../src/modules/onboarding.js'
import { montarPrimeirosPassos } from '../src/modules/primeirosPassos.js'
import { montarItensServidor, montarConfigServidor } from '../src/services/d1Publish.js'

const SENHA = 'senha-fluxo-123'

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

/** Servidor simulado: roteia os caminhos que o cliente chama. */
function servidorSimulado(env) {
  return async (caminho, opcoes = {}) => {
    const request = new Request(`https://loja.exemplo${caminho}`, {
      ...opcoes,
      headers: { origin: 'https://loja.exemplo', ...(opcoes.headers || {}) },
    })
    if (caminho.startsWith('/api/auth/login')) return login({ request, env })
    if (caminho.startsWith('/api/auth/refresh')) return refresh({ request, env })
    if (caminho.startsWith('/api/auth/usuarios')) return criarUsuario({ request, env })
    if (caminho.startsWith('/api/sync')) return sync({ request, env })
    throw new Error(`caminho não simulado: ${caminho}`)
  }
}

async function ambiente({ comUsuarios = true } = {}) {
  const { banco, DB } = criarBanco()
  const env = { DB, LOGIN_NOVO: '1', SYNC_NOVO: '1', ADMIN_TOKEN: 't'.repeat(40) }
  if (comUsuarios) {
    const hash = await hashSenha(SENHA)
    for (const [id, email, nome, papel] of [
      ['us-admin', 'dona@exemplo.com', 'Dona', 'admin'],
      ['us-bete', 'vendedora@exemplo.com', 'Vendedora', 'vendedor'],
    ]) {
      banco.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
                     VALUES (?, '1', ?, ?, ?, ?, 0, 0)`).run(id, email, nome, papel, hash)
    }
  }
  return { banco, env, fetchFn: servidorSimulado(env) }
}

async function limparLocal() {
  await db.open()
  for (const t of db.tables) await t.clear()
}
beforeEach(limparLocal)

/** Troca de aparelho: banco local zerado, sessão daquele papel. */
async function entrarComo(email, fetchFn) {
  await limparLocal()
  return loginSyncServidor(email, SENHA, { fetchFn })
}

const registrosServidor = (banco, entidade) => banco.prepare(
  `SELECT entidade_uuid, dados, apagado_em FROM registros_sync
    WHERE tenant_id = '1' AND entidade = ? ORDER BY entidade_uuid`).all(entidade)

// ─── Caminho A: cliente novo sem dados ────────────────────────────────────
test('fluxo A: cliente novo — onboarding, checklist, publicar, vender, sincronizar', async () => {
  const { banco, env, fetchFn } = await ambiente({ comUsuarios: false })

  // 1) Primeiro acesso zerado: onboarding só pro Admin; checklist todo aberto.
  assert.equal(decidirOnboarding({ papel: 'admin' }).visivel, true)
  assert.equal(decidirOnboarding({ papel: 'vendedor' }).visivel, false)
  assert.match(validarLojaOnboarding({ nome: '' }), /nome/)
  const checklist0 = montarPrimeirosPassos({ perfil: 'admin', estado: {} })
  assert.equal(checklist0.visivel, true)
  assert.equal(checklist0.feitos, 0)
  assert.equal(checklist0.proximoId, 'empresa')

  // 2) Cria os usuários (Admin + Vendedor) sem comando e entra como Admin.
  await criarUsuarioPiloto(
    { adminToken: env.ADMIN_TOKEN, nome: 'Dona', email: 'dona@exemplo.com', senha: SENHA, papel: 'admin' },
    { fetchFn })
  await criarUsuarioPiloto(
    { adminToken: env.ADMIN_TOKEN, nome: 'Vendedora', email: 'vendedora@exemplo.com', senha: SENHA, papel: 'vendedor' },
    { fetchFn })
  await loginSyncServidor('dona@exemplo.com', SENHA, { fetchFn })

  // 3) Onboarding/checklist na prática: empresa+Pix, insumo, receita, cliente.
  await configSet('company', {
    nome: 'Doces da Dona', whatsapp_pedidos: '21999998888',
    chave_pix: '21999998888', tipo_chave_pix: 'telefone',
  })
  await gravarRegistro('produtos', {
    uuid: 'ins-cacau', nome: 'Cacau em pó', custo_por_unidade: 40,
    unidade_base: 'g', estoque_atual: 1000,
  }, 'insumo.criar')
  await gravarRegistro('receitas', {
    uuid: 'rec-trufa', nome: 'Trufa', preco_sugerido: 7, rendimento: 20,
    ingredientes: [{ id: 'ins-cacau', tipo: 'produto', quantidade: 200 }],
  }, 'receita.criar')
  await gravarRegistro('clientes_pedidos', {
    uuid: 'cli-maria', nome: 'Maria', telefone: '21988887777',
  }, 'cliente.criar')
  assert.ok((await listarOperacoesPendentes()).length >= 4, 'escritas não geraram fila')

  // 4) Publicar cardápio no D1 (simulado): preço em centavos, sem custo.
  const grupos = [{ categoria: 'Trufas', itens: [{ uuid: 'rec-trufa', nome: 'Trufa', categoria: 'Trufas', preco: 7 }] }]
  const itens = montarItensServidor(grupos)
  assert.equal(itens[0].preco_centavos, 700)
  assert.ok(!JSON.stringify(itens).includes('custo'))
  const pub = await publicarCardapio({
    request: new Request('https://loja.exemplo/api/admin/cardapio/diaadia', {
      method: 'PUT',
      headers: { authorization: `Bearer ${env.ADMIN_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        html: `<html>${'x'.repeat(600)}</html>`,
        config: montarConfigServidor({}, grupos, 'diaadia', { chave: '21999998888', nome: 'Doces da Dona', cidade: 'Rio' }),
        itens,
      }),
    }),
    env, params: { id: 'diaadia' },
  })
  assert.equal(pub.status, 200)
  await configSet('cardapio_publicado_em', new Date().toISOString())
  const itemServidor = banco.prepare(
    `SELECT preco_centavos FROM itens WHERE tenant_id='1' AND uuid='rec-trufa'`).get()
  assert.equal(itemServidor.preco_centavos, 700)

  // Checklist reflete o estado real: essenciais feitos, some da tela.
  const checklist1 = montarPrimeirosPassos({
    perfil: 'admin',
    estado: {
      empresa: { nome: 'Doces da Dona', whatsapp_pedidos: '21999998888' },
      pixPronto: true, insumos: 1, receitasComPreco: 1,
      itemCardapioAtivo: true, cardapioPublicado: true, clientes: 1,
      vendedorConvidado: true,
    },
  })
  assert.equal(checklist1.completo, true)
  assert.equal(checklist1.visivel, false)

  // 5) Primeira venda/fiado (loja → cliente de fiado → venda) e sync.
  await gravarRegistro('cad_lojas', { uid: 'loja-1', nome: 'Loja da Esquina' }, 'loja_fiado.criar')
  await gravarRegistro('cad_clientes', { uid: 'cf-maria', nome: 'Maria', lojaUid: 'loja-1' }, 'cliente_fiado.criar')
  await gravarRegistro('cad_fiados', {
    uid: 'venda-1', clienteUid: 'cf-maria', total: 14, saldo: 14,
    status: 'aberto', pagamentos: [], itens: [{ nome: 'Trufa', qtd: 2, preco: 7 }],
  }, 'venda_fiado.criar')

  // Volume acima de uma página de snapshot (100): aparelho novo que entra
  // depois de já haver operações não pode perder o resto do snapshot.
  await db.produtos.bulkPut(Array.from({ length: 105 }, (_, i) => ({
    uuid: `ins-extra-${i}`, nome: `Insumo ${i}`, estoque_atual: 1,
  })))

  const resumo = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumo.conflitos, 0)
  assert.equal((await listarOperacoesPendentes()).length, 0, 'fila não zerou')
  assert.equal(registrosServidor(banco, 'venda_fiado').length, 1)
  assert.equal(registrosServidor(banco, 'insumo').length, 106)
  assert.equal(registrosServidor(banco, 'receita').length, 1)

  // Re-sync sem nada novo: idempotente, nada duplica no servidor.
  const opsAntes = banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n
  await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n, opsAntes)

  // 6) Outro aparelho (Bete): recebe do servidor, custo filtrado.
  await entrarComo('vendedora@exemplo.com', fetchFn)
  const resumoBete = await sincronizarServidorSePiloto({ fetchFn })
  assert.ok(resumoBete.recebidos > 100, `recebidos=${resumoBete.recebidos}`)
  assert.ok((await db.produtos.toArray()).length >= 106, 'snapshot paginado perdeu registros')
  const vendaNaBete = (await db.cad_fiados.toArray()).find(v => v.uid === 'venda-1')
  assert.equal(vendaNaBete?.saldo, 14, 'Bete não enxergou a venda')
  const insumoNaBete = await db.produtos.get('ins-cacau')
  assert.ok(insumoNaBete, 'insumo não desceu pra Bete')
  assert.equal(insumoNaBete.custo_por_unidade, undefined, 'custo do insumo vazou pra Bete')
  assert.equal((await db.financeiro.toArray()).length, 0)
})

// ─── Caminho B: já tem dados e restabelece ────────────────────────────────
test('fluxo B: backup antigo → baseline → aparelho novo → offline → conflito → restauração', async () => {
  const { banco, fetchFn } = await ambiente()

  // 1) Backup "antigo" (formato exportarDados) importado num aparelho Admin.
  const backupAntigo = {
    produtos: [{ uuid: 'ins-leite', nome: 'Leite condensado', custo_por_unidade: 6.5, estoque_atual: 790 }],
    receitas: [{ uuid: 'rec-brigadeiro', nome: 'Brigadeiro', preco_sugerido: 5, rendimento: 25, ingredientes: [] }],
    financeiro: [{ uid: 'fin-1', data: '2026-04-12', valor: 1400, natureza: 'interna', categoria: 'Transferência Interna' }],
    cad_lojas: [{ uid: 'loja-1', nome: 'Loja' }],
    cad_clientes: [{ uid: 'cf-ana', nome: 'Ana', lojaUid: 'loja-1' }],
    cad_fiados: [{
      uid: 'venda-antiga', clienteUid: 'cf-ana', total: 50, saldo: 0,
      status: 'pago', pagamentos: [{ valor: 50, criadoEm: '2026-04-10T10:00:00Z' }],
    }],
    cardapio_pedidos: [{
      uuid: 'ped-1', total: 80, status: 'entregue',
      custo_snapshot: { custo: 30 }, itens: [{ nome: 'Bolo', qtd: 1 }],
    }],
    clientes_pedidos: [{ uuid: 'cli-ana', nome: 'Ana' }],
    config: [
      { chave: 'company', valor: { nome: 'Confeitaria Existente', whatsapp_pedidos: '21999998888' } },
      { chave: 'admin_pin', valor: { v: 2, salt: 's', hash: 'h' } },
      // Segredo de backup velho não pode voltar:
      { chave: 'github_publish_config', valor: { token: 'segredo-velho' } },
    ],
  }
  await importarDados(backupAntigo)
  assert.equal((await db.produtos.toArray()).length, 1)
  assert.ok(!JSON.stringify(await exportarDados()).includes('segredo-velho'))

  // Quem já tem dados não vê onboarding nem checklist.
  assert.equal(decidirOnboarding({
    papel: 'admin', empresa: { nome: 'Confeitaria Existente' }, insumos: 1,
  }).visivel, false)

  // 2) Login Admin + sync: baseline sobe uma vez; PIN/segredo não sobem.
  await loginSyncServidor('dona@exemplo.com', SENHA, { fetchFn })
  const resumo = await sincronizarServidorSePiloto({ fetchFn })
  assert.ok(resumo.baselineEnviados >= 7, `baseline curta: ${resumo.baselineEnviados}`)
  assert.equal(registrosServidor(banco, 'venda_fiado').length, 1)
  assert.equal(registrosServidor(banco, 'financeiro').length, 1)
  const tudoServidor = JSON.stringify(
    banco.prepare('SELECT dados FROM registros_sync').all())
  assert.ok(!tudoServidor.includes('segredo-velho'))
  assert.ok(!tudoServidor.includes('"hash":"h"'))

  // 3) Aparelho novo (Bete): snapshot filtrado — sem financeiro, sem custo
  //    de insumo, mas COM custo da encomenda.
  await entrarComo('vendedora@exemplo.com', fetchFn)
  await sincronizarServidorSePiloto({ fetchFn })
  assert.equal((await db.cad_fiados.toArray()).length, 1)
  assert.equal((await db.financeiro.toArray()).length, 0, 'financeiro desceu pra Bete')
  assert.equal((await db.produtos.get('ins-leite'))?.custo_por_unidade, undefined)
  const pedidoNaBete = await db.cardapio_pedidos.get('ped-1')
  assert.equal(pedidoNaBete?.custo_snapshot?.custo, 30, 'custo da encomenda não desceu')

  // 4) Fila offline: Bete vende e cancela sem rede; ao sincronizar, os dois
  //    fatos sobem em ordem e o estado final é cancelado, sem duplicar.
  await gravarRegistro('cad_fiados', {
    uid: 'venda-offline', clienteUid: 'cf-ana', total: 20, saldo: 20,
    status: 'aberto', pagamentos: [], itens: [{ nome: 'Brigadeiro', qtd: 4 }],
  }, 'venda_fiado.criar')
  await gravarRegistro('cad_fiados', {
    uid: 'venda-offline', clienteUid: 'cf-ana', total: 20, saldo: 0,
    status: 'cancelado', pagamentos: [], itens: [{ nome: 'Brigadeiro', qtd: 4 }],
  }, 'venda_fiado.cancelar')
  assert.equal((await listarOperacoesPendentes()).length, 2)
  const resumoOffline = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumoOffline.conflitos, 0)
  assert.equal((await listarOperacoesPendentes()).length, 0)
  const vendas = registrosServidor(banco, 'venda_fiado')
  assert.equal(vendas.length, 2, 'venda offline duplicou ou sumiu')
  const cancelada = vendas.find(v => v.entidade_uuid === 'venda-offline')
  assert.equal(JSON.parse(cancelada.dados).status, 'cancelado')

  // 5) Conflito cancelar × já recebido: não some em silêncio, fica visível.
  await gravarRegistro('cad_fiados', {
    uid: 'venda-antiga', clienteUid: 'cf-ana', total: 50, saldo: 0,
    status: 'cancelado', pagamentos: [{ valor: 50, criadoEm: '2026-04-10T10:00:00Z' }],
  }, 'venda_fiado.cancelar')
  const resumoConflito = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumoConflito.conflitos, 1)
  const estado = await estadoPilotoSync()
  assert.equal(estado.conflitos, 1)
  const antiga = registrosServidor(banco, 'venda_fiado')
    .find(v => v.entidade_uuid === 'venda-antiga')
  assert.equal(JSON.parse(antiga.dados).status, 'pago', 'venda recebida foi cancelada em silêncio')
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM conflitos_sync').get().n, 1)

  // 6) Restauração em aparelho novo (Admin): snapshot completo, sem
  //    duplicar nem perder; importar o backup de novo também não duplica
  //    o que já está no servidor ao sincronizar.
  await entrarComo('dona@exemplo.com', fetchFn)
  await sincronizarServidorSePiloto({ fetchFn })
  assert.equal((await db.produtos.toArray()).length, 1)
  assert.equal((await db.cad_fiados.toArray()).length, 2)
  assert.equal((await db.financeiro.toArray()).length, 1, 'Admin não recebeu o financeiro')
  assert.equal((await db.produtos.get('ins-leite'))?.custo_por_unidade, 6.5)

  const opsAntes = banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n
  const registrosAntes = banco.prepare('SELECT COUNT(*) n FROM registros_sync').get().n
  await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM operacoes').get().n, opsAntes)
  assert.equal(banco.prepare('SELECT COUNT(*) n FROM registros_sync').get().n, registrosAntes)
})
