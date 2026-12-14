// services/producaoAgendada.js
// Mantém o lote AGENDADO da Cozinha (sem baixar estoque) igual aos pedidos de cada entrega.
// O lote de cada dia tem horário fixo (véspera às 08:07:07) e os itens têm id FIXO por receita:
// dois aparelhos que recalculam o mesmo dia geram as MESMAS linhas, então o merge do Drive
// junta tudo numa só — nunca duplica a produção.
import { db, listarPedidosCardapio } from '../db.js'
import { planoDeProducao, vespera } from '../modules/producaoPedidos.js'
import { infoDosPedidos } from '../modules/loteInfo.js'
import { montarClientes } from '../modules/clientesPedidos.js'

export const marcaDoDia = (data) => `${vespera(data)}T08:07:07`
const idFixo = (marca, receitaId) => `plano-${marca.replace(/[^0-9A-Za-z]/g, '')}-${receitaId}`

function dataBR(iso) {
  const [a, m, d] = String(iso).split('-').map(Number)
  const dt = new Date(a, (m || 1) - 1, d || 1)
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
}

/** Pedidos salvos + função que dá o nome do cliente (cadastro corrigido tem prioridade). */
export async function carregarContextoPedidos() {
  const [pedidos, salvos] = await Promise.all([
    listarPedidosCardapio(),
    db.clientes_pedidos.toArray().catch(() => []),
  ])
  const mapa = new Map()
  if (salvos.length) {
    for (const c of montarClientes(pedidos, salvos)) {
      if (!c.salvo) continue
      for (const p of c.pedidos) mapa.set(p.uuid, c)
    }
  }
  return { pedidos, nomeDe: (p) => mapa.get(p.uuid)?.nome || p.clienteNome || '' }
}

const mesmoLote = (existentes, lote) => existentes.length === lote.length
  && existentes.every(e => e.agendado)
  && lote.every(n => {
    const e = existentes.find(x => x.receita_id === n.receita_id)
    return e && Number(e.quantidade_produzida) === Number(n.quantidade_produzida)
      && (e.descricao_lote || '') === (n.descricao_lote || '')
      && Number(e.valor_encomenda || 0) === Number(n.valor_encomenda || 0)
  })

let fila = Promise.resolve()

/**
 * Recalcula o lote agendado de cada data. `silencioso` = chamada automática (pedido que veio de
 * outro aparelho): não avisa sucesso, só problemas.
 */
export function sincronizarProducaoAgendada(s, datas, { pedidos, nomeDe, silencioso = false } = {}) {
  fila = fila.then(() => executar(s, datas, { pedidos, nomeDe, silencioso })).catch(() => {})
  return fila
}

async function executar(s, datas, { pedidos, nomeDe, silencioso }) {
  if (!pedidos || !nomeDe) ({ pedidos, nomeDe } = await carregarContextoPedidos())
  for (const data of new Set((datas || []).filter(Boolean))) {
    const marca = marcaDoDia(data)
    const existentes = (s.producoes || []).filter(p => p.data_producao === marca)
    if (existentes.some(p => !p.agendado)) {
      s.notify?.(`A produção de ${dataBR(vespera(data))} já foi registrada. Confira se falta algo.`, 'warning')
      continue
    }
    // Entregues continuam no lote (também foram produzidos nele); só cancelados saem
    const doDia = pedidos.filter(p => p.status !== 'cancelado' && p.agendadoPara === data)
    const info = infoDosPedidos(doDia, nomeDe, existentes)
    const lote = planoDeProducao(doDia, s.receitas).linhas.map(l => {
      const r = s.receitas.find(x => x.uuid === l.uuid)
      const porPeso = r.unidade_rendimento === 'g' ? Number(r.peso_unitario) || 1 : 1
      const qtd = l.produzir * porPeso
      return {
        uuid: idFixo(marca, r.uuid),
        receita_id: r.uuid, receita_nome: r.nome, quantidade_produzida: qtd,
        rendimento_base: r.rendimento || 1, unidade_rendimento: r.unidade_rendimento,
        eh_intermediaria: r.eh_intermediaria, agendado: true,
        data_producao: marca, data_inicio: marca, data_fim: '', tempo_real_min: 0,
        ingredientes_snapshot: JSON.parse(JSON.stringify(r.ingredientes || [])),
        custo_unitario_snapshot: s.getCustoProducaoReceita(r, qtd, null) / (qtd || 1),
        preco_unitario_snapshot: r.preco_sugerido || 0,
        custo_snapshot_version: 2, gerar_financeiro: true,
        ...info,
      }
    })
    const msgOk = lote.length ? `Produção agendada na Cozinha para ${dataBR(vespera(data))}.` : 'Produção agendada removida.'
    if (mesmoLote(existentes, lote)) { if (!silencioso) s.notify?.(msgOk, 'success'); continue }

    const antigos = existentes.map(p => JSON.parse(JSON.stringify(p)))
    try {
      await s.estornarLotePorData(marca)
      if (lote.length) await s.registrarLoteProducao(lote)
      if ((s.producoes || []).filter(p => p.data_producao === marca).length !== lote.length) {
        throw new Error('Alguns itens não foram gravados.')
      }
      if (!silencioso) s.notify?.(msgOk, 'success')
      else s.notify?.(`Produção de ${dataBR(vespera(data))} atualizada por mudança em pedido.`, 'info')
    } catch (err) {
      try {
        await s.estornarLotePorData(marca)
        if (antigos.length) await s.registrarLoteProducao(antigos)
      } catch { /* mantém o aviso abaixo */ }
      s.notify?.((err.message || 'Não deu pra agendar a produção.') + ' O lote anterior foi mantido.', 'error')
    }
  }
}
