// services/producaoAgendada.js
// Mantém o lote AGENDADO da Cozinha (sem baixar estoque) igual aos pedidos de cada entrega.
// O lote de cada dia tem horário fixo (véspera às 08:07:07) e os itens têm id FIXO por receita:
// dois aparelhos que recalculam o mesmo dia geram as MESMAS linhas, então o merge do Drive
// junta tudo numa só — nunca duplica a produção.
import { db, listarPedidosCardapio, configGet } from '../db.js'
import { planoDeProducao, diaDeProducao, marcaDoLote, ehLotePedido, entregaDoLote, dataDoLoteDoPedido, prontoForaDoLote } from '../modules/producaoPedidos.js'
import { getNowLocal } from '../utils.js'
import { infoDosPedidos } from '../modules/loteInfo.js'
import { montarClientes } from '../modules/clientesPedidos.js'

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
      && JSON.stringify(e.sem_receita || []) === JSON.stringify(n.sem_receita || [])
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
  const ajustesPorData = await configGet('producao_ajustes', {}) || {}
  for (const data of new Set((datas || []).filter(Boolean))) {
    const hoje = getNowLocal().slice(0, 10)
    const dia = diaDeProducao(data, hoje)
    const doLote = (s.producoes || []).filter(p => ehLotePedido(p.data_producao) && entregaDoLote(p.data_producao) === data)
    const feitos = doLote.filter(p => !p.agendado)
    const existentes = doLote.filter(p => p.agendado)
    // Entregues continuam na conta (também foram produzidos); só cancelados saem
    // Pedido pronto reagendado continua no lote em que foi produzido; pronto sem lote não entra no plano
    const doDia = pedidos.filter(p => p.status !== 'cancelado' && !prontoForaDoLote(p) && dataDoLoteDoPedido(p) === data)
    // Sem lote nenhum e tudo já entregue: não há o que recriar
    if (!doLote.length && doDia.every(p => p.status === 'entregue')) continue
    let marca = marcaDoLote(data, hoje)
    for (let n = 1; feitos.some(p => p.data_producao === marca); n++) marca = `${marcaDoLote(data, hoje)}.00${n}`
    const jaFeito = new Map()
    for (const p of feitos) jaFeito.set(p.receita_id, (jaFeito.get(p.receita_id) || 0) + Number(p.quantidade_produzida || 0))
    // Lote complementar leva só o nome e o valor de quem ainda não foi atendido
    const info = infoDosPedidos(feitos.length ? doDia.filter(p => p.status === 'agendado') : doDia, nomeDe, existentes)
    const plano = planoDeProducao(doDia, s.receitas, ajustesPorData[data] || {})
    // C17: item do pedido sem receita não entra no lote — antes era descartado
    // em silêncio e o aviso dizia "agendado" como se estivesse tudo certo.
    const semReceita = plano.semReceita || []
    const lote = plano.linhas.map(l => {
      const r = s.receitas.find(x => x.uuid === l.uuid)
      const porPeso = r.unidade_rendimento === 'g' ? Number(r.peso_unitario) || 1 : 1
      const qtd = l.produzir * porPeso - (jaFeito.get(r.uuid) || 0)
      if (qtd <= 0) return null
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
        ...(semReceita.length ? { sem_receita: semReceita } : {}),
        ...info,
      }
    }).filter(Boolean)
    const avisoSemReceita = semReceita.length
      ? ` Atenção: sem receita encontrada para ${semReceita.join(', ')} — esse item não entrou na produção e o pedido não será marcado como pronto ao concluir.`
      : ''
    const msgOk = (lote.length
      ? `${feitos.length ? 'Falta produzir: lote complementar agendado' : 'Produção agendada'} para ${dataBR(dia)}.`
      : feitos.length ? `A produção já feita cobre os pedidos de ${dataBR(data)}. Confira se há sobra.` : 'Produção agendada removida.') + avisoSemReceita
    const tipoMsg = semReceita.length ? 'warning' : 'success'
    const marcas = [...new Set(existentes.map(p => p.data_producao))]
    if (marcas.every(m => m === marca) && mesmoLote(existentes, lote)) { if (!silencioso || semReceita.length) s.notify?.(msgOk, tipoMsg); continue }

    const antigos = existentes.map(p => JSON.parse(JSON.stringify(p)))
    try {
      for (const m of marcas) await s.estornarLotePorData(m)
      if (lote.length) await s.registrarLoteProducao(lote)
      if ((s.producoes || []).filter(p => p.data_producao === marca).length !== lote.length) {
        throw new Error('Alguns itens não foram gravados.')
      }
      if (!silencioso || semReceita.length) s.notify?.(msgOk, tipoMsg)
      else s.notify?.(`Produção de ${dataBR(dia)} atualizada por mudança em pedido.`, 'info')
    } catch (err) {
      try {
        await s.estornarLotePorData(marca)
        if (antigos.length) await s.registrarLoteProducao(antigos)
      } catch { /* mantém o aviso abaixo */ }
      s.notify?.((err.message || 'Não deu pra agendar a produção.') + ' O lote anterior foi mantido.', 'error')
    }
  }
}
