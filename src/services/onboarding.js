// Serviço do onboarding (P3): lê o estado real, grava a conclusão/pulo
// e cria/apaga os dados de exemplo. Exemplo nasce só com banco sem dado
// real e morre num toque — receita primeiro (usa os insumos), depois
// insumos e cliente. Nenhum lançamento financeiro é criado.
import { db, configGet, configSet, gravarRegistro, apagarRegistro, apagarRegistros } from '../db.js'
import {
  CHAVE_ONBOARDING, decidirOnboarding, montarExemplos, idsExemplos, semExemplos, temExemplos,
} from '../modules/onboarding.js'

const novoId = () => (globalThis.crypto?.randomUUID
  ? globalThis.crypto.randomUUID()
  : `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`)

/** Contagens de dado REAL (exemplo fora) + estado do onboarding. */
export async function lerEstadoOnboarding(s, papel) {
  const [onboarding, clientes, pedidos, lojas, fiados] = await Promise.all([
    configGet(CHAVE_ONBOARDING, null).catch(() => null),
    db.clientes_pedidos.toArray().catch(() => []),
    db.cardapio_pedidos.count().catch(() => 0),
    db.cad_lojas.count().catch(() => 0),
    db.cad_fiados.count().catch(() => 0),
  ])
  return {
    papel,
    onboarding,
    empresa: s.company,
    contas: s.contasFinanceiras.length,
    insumos: semExemplos(s.produtos).length,
    receitas: semExemplos(s.receitas).length,
    producoes: s.producoes.length,
    financeiro: s.financeiro.length,
    clientes: semExemplos(clientes).length,
    pedidos,
    lojas,
    fiados,
    exemplosAtivos: temExemplos(s.produtos, s.receitas, clientes),
  }
}

export async function deveMostrarOnboarding(s, papel) {
  if (papel !== 'admin') return false
  const estado = await lerEstadoOnboarding(s, papel)
  return decidirOnboarding(estado).visivel
}

export async function marcarOnboarding(status) {
  await configSet(CHAVE_ONBOARDING, { status, em: new Date().toISOString() })
}

/** Cria os exemplos (idempotente: se já existem, não duplica). */
export async function criarExemplos(s) {
  const clientes = await db.clientes_pedidos.toArray().catch(() => [])
  if (temExemplos(s.produtos, s.receitas, clientes)) return { criado: false }
  const { insumos, receita, cliente } = montarExemplos({
    idInsumo1: novoId(), idInsumo2: novoId(), idReceita: novoId(), idCliente: novoId(),
  })
  for (const insumo of insumos) await s.salvarProduto(insumo)
  await s.salvarReceita(receita)
  await gravarRegistro('clientes_pedidos', cliente, 'cliente.criar')
  return { criado: true }
}

/** Apaga todos os exemplos num toque, sem tocar em dado real. */
export async function apagarExemplos(s) {
  let apagados = 0
  const receitasEx = idsExemplos(s.receitas)
  const insumosEx = idsExemplos(s.produtos)
  for (const uuid of receitasEx) { await s.excluirReceita(uuid); apagados++ }
  for (const uuid of insumosEx) { await s.excluirProduto(uuid); apagados++ }
  // Históricos de preço que os exemplos geraram saem junto (sem resíduo).
  const histVenda = (await db.historico_precos_venda.toArray().catch(() => []))
    .filter(h => receitasEx.includes(h.receita_uuid)).map(h => h.id)
  if (histVenda.length) await apagarRegistros('historico_precos_venda', histVenda, 'historico_preco_venda.apagar')
  const histCusto = (await db.historico_precos.toArray().catch(() => []))
    .filter(h => insumosEx.includes(h.produto_uuid)).map(h => h.id)
  if (histCusto.length) await apagarRegistros('historico_precos', histCusto, 'historico_preco.apagar')
  const clientes = await db.clientes_pedidos.toArray().catch(() => [])
  for (const uuid of idsExemplos(clientes)) {
    await apagarRegistro('clientes_pedidos', uuid, 'cliente.apagar')
    apagados++
  }
  if (apagados) s.dadosVersao++
  return { apagados }
}

export async function exemplosAtivos(s) {
  const clientes = await db.clientes_pedidos.toArray().catch(() => [])
  return temExemplos(s.produtos, s.receitas, clientes)
}
