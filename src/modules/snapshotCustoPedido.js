// Snapshot de custo do pedido, gravado NA VENDA (balcão ou importação do
// site) para o histórico não mudar quando insumo/preço reajustar depois.
// Campo novo e aditivo (`pedido.custoSnapshot`): pedido antigo sem ele
// continua mostrando o cálculo atual (fallback na tela). Custo é interno:
// nunca vai para cliente, WhatsApp nem recibo.
import { componentesKitPedido, nomeExibicaoItemPedido } from './pedidoItens.js'
import { acharReceita } from './producaoPedidos.js'

const cent = (v) => Math.round((Number(v) || 0) * 100) / 100
const subtotalItem = (i) => i?.subtotal != null
  ? Number(i.subtotal) || 0
  : (Number(i?.preco) || 0) * (Number(i?.qtd) || 0)

/**
 * Monta o snapshot a partir das funções de custo do store.
 * - custoReceita(receita, qtd): custo de produzir qtd unidades
 * - maoDeObraReceita(receita, qtd): mão de obra dessas qtd unidades
 * - custoCaixaExtrasKit(item): custo de caixa+extras de TODOS os kits da
 *   linha (null/undefined = formato não achado → marca parcial). Sem ele,
 *   calcula de `formatosKit` + `custoProduto(uuid)` (caixa e extras do formato).
 * Quebra do kit (trufas × adicional) usa o preço de venda dos sabores
 * NESTE momento; sabor não achado marca parcial em vez de inflar o adicional.
 */
export function montarSnapshotCustoPedido(pedido, {
  receitas = [],
  custoReceita,
  maoDeObraReceita = () => 0,
  custoCaixaExtrasKit = null,
  formatosKit = [],
  custoProduto = () => 0,
  agora = new Date().toISOString(),
} = {}) {
  const caixaExtrasDoItem = custoCaixaExtrasKit || ((item) => {
    const formato = (formatosKit || []).find(f => f.id === item?.kit?.formatoId)
    if (!formato) return null
    const porKit = (formato.caixa_uuid ? Number(custoProduto(formato.caixa_uuid)) || 0 : 0) +
      (formato.extras || []).reduce((s, e) => s + (Number(custoProduto(e.uuid)) || 0) * (Number(e.qtd) || 0), 0) +
      Math.max(0, Number(formato.montagem) || 0)
    return cent(porKit * (Number(item.qtd) || 1))
  })
  const itens = pedido?.itens || []
  if (!itens.length || typeof custoReceita !== 'function') return null
  let custoTotal = 0
  let maoDeObra = 0
  let parcial = false
  const linhas = []

  const somarReceita = (r, qtd) => {
    if (!r || !(qtd > 0)) return null
    const custo = Number(custoReceita(r, qtd)) || 0
    custoTotal += custo
    maoDeObra += Number(maoDeObraReceita(r, qtd)) || 0
    return custo
  }

  for (const item of itens) {
    const qtd = Number(item.qtd) || 0
    const comps = componentesKitPedido(item)
    if (comps.length) {
      let custoSabores = 0
      let achou = false
      let trufas = 0
      let achouPreco = false
      let faltouSabor = false
      for (const c of comps) {
        const r = acharReceita(c, receitas)
        const custo = somarReceita(r, c.qtd)
        if (custo !== null) { custoSabores += custo; achou = true } else faltouSabor = true
        if (r && Number(r.preco_sugerido) > 0) {
          trufas += Number(r.preco_sugerido) * (Number(c.qtd) || 0)
          achouPreco = true
        } else faltouSabor = true
      }
      const caixaExtras = caixaExtrasDoItem(item)
      if (caixaExtras == null) parcial = true
      else custoTotal += Number(caixaExtras) || 0
      if (faltouSabor) parcial = true
      const custo = achou ? cent(custoSabores + (Number(caixaExtras) || 0)) : null
      if (custo === null) parcial = true
      const qtdKits = qtd || 1
      const adicional = achouPreco ? cent(subtotalItem(item) - trufas) : null
      linhas.push({
        nome: nomeExibicaoItemPedido(item),
        qtd,
        custo,
        custoUnit: custo !== null && qtd ? cent(custo / qtd) : null,
        kit: {
          trufas: achouPreco ? cent(trufas) : null,
          adicional,
          trufasPorKit: achouPreco ? cent(trufas / qtdKits) : null,
          adicionalPorKit: adicional !== null ? cent(adicional / qtdKits) : null,
          custoCaixaExtras: caixaExtras == null ? null : cent(caixaExtras),
          parcial: faltouSabor || caixaExtras == null,
        },
      })
    } else {
      const custoBruto = somarReceita(acharReceita(item, receitas), qtd)
      if (custoBruto === null) parcial = true
      const custo = custoBruto === null ? null : cent(custoBruto)
      linhas.push({
        nome: nomeExibicaoItemPedido(item),
        qtd,
        custo,
        custoUnit: custo !== null && qtd ? cent(custo / qtd) : null,
      })
    }
  }

  return {
    v: 1,
    gravadoEm: agora,
    custoTotal: cent(custoTotal),
    maoDeObra: cent(maoDeObra),
    parcial,
    itens: linhas,
  }
}
