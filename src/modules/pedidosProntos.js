// Descobre quais pedidos agendados uma produção já cobre (produção feita na Cozinha, fora do lote dos pedidos).
// Percorre as datas de entrega da mais próxima para a mais distante e só aceita a data inteira:
// pedido pela metade não vira "pronto".
import { planoDeProducao, dataDoLoteDoPedido, prontoForaDoLote } from './producaoPedidos.js'

const porPeso = (r) => r.unidade_rendimento === 'g' ? (Number(r.peso_unitario) || 1) : 1

export function pedidosCobertosPorProducao(itensProduzidos, pedidos, receitas, ajustesPorData = {}) {
  const feito = new Map()
  for (const it of itensProduzidos || []) {
    feito.set(it.receita_id, (feito.get(it.receita_id) || 0) + Number(it.quantidade_produzida || 0))
  }
  const porData = new Map()
  for (const p of pedidos || []) {
    if (p.status !== 'agendado' || !p.agendadoPara || prontoForaDoLote(p)) continue
    const d = dataDoLoteDoPedido(p)
    if (!d) continue
    if (!porData.has(d)) porData.set(d, [])
    porData.get(d).push(p)
  }
  const cobertos = []
  for (const data of [...porData.keys()].sort()) {
    const grupo = porData.get(data)
    const { linhas, semReceita } = planoDeProducao(grupo, receitas, ajustesPorData?.[data] || {})
    if (!linhas.length || semReceita.length) continue
    const precisa = linhas.map(l => {
      const r = receitas.find(x => x.uuid === l.uuid)
      return { uuid: l.uuid, qtd: l.produzir * porPeso(r) }
    })
    if (!precisa.every(n => (feito.get(n.uuid) || 0) + 1e-9 >= n.qtd)) continue
    for (const n of precisa) feito.set(n.uuid, feito.get(n.uuid) - n.qtd)
    cobertos.push({ data, pedidos: grupo })
  }
  return cobertos
}
