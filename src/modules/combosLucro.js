// modules/combosLucro.js
// Combos da ficha do cliente: só com produtos que ELE já compra, e só quando a venda
// maior deixa mais dinheiro que a compra de sempre. Lógica pura.
import { baseNomeItem, norm } from './guiaNegocio.js'
import { componentesOriginaisKitPedido } from './pedidoItens.js'

export const MARGEM_MINIMA = 0.35 // abaixo disso o combo não é sugerido
const DESCONTO = 0.05
const PARTE_DO_LUCRO = 0.5 // com desconto, sobra ao menos metade do lucro do item a mais

const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const qtdItem = (it) => Number(it.qty ?? it.qtd ?? 1) || 0
const subItem = (it) => c2(it.subtotal ?? qtdItem(it) * Number(it.preco || 0))
const mediana = (l) => {
  const a = [...l].sort((x, y) => x - y)
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}
const reais = (v) => `R$ ${v.toFixed(2).replace('.', ',')}`

// Produto a produto (não por categoria): preço e custo precisam ser os do item certo.
// Kits ficam de fora: o custo deles não dá para saber pelo nome e inflaria o lucro.
function produtosComprados(compras) {
  const mapa = new Map()
  for (const compra of [...compras].sort((a, b) => a.dataVenda.localeCompare(b.dataVenda))) {
    const nestaCompra = new Map()
    for (const it of compra.itens || []) {
      const qtd = qtdItem(it)
      const sub = subItem(it)
      if (!(qtd > 0) || !(sub > 0) || componentesOriginaisKitPedido(it).length) continue
      const chave = norm(baseNomeItem(it.nome))
      if (!mapa.has(chave)) mapa.set(chave, { chave, qtds: [] })
      Object.assign(mapa.get(chave), { nome: baseNomeItem(it.nome), item: it, preco: c2(sub / qtd) }) // fica o mais recente
      nestaCompra.set(chave, (nestaCompra.get(chave) || 0) + qtd)
    }
    for (const [chave, qtd] of nestaCompra) mapa.get(chave).qtds.push(qtd)
  }
  return [...mapa.values()].map(p => ({ ...p, compras: p.qtds.length, usual: Math.max(1, Math.round(mediana(p.qtds))) }))
}

/**
 * @returns {{ base, combos, semCusto: string[], margemBaixa: string[] }}
 * base = o produto que ela mais repete (vale já na primeira compra); cada combo = base na quantidade de sempre + 1 item.
 */
export function combosComLucro(compras, custoDoItem, { limite = 3 } = {}) {
  const produtos = produtosComprados(compras).map(p => ({ ...p, ...custoDoItem(p.item) }))
  const semCusto = produtos.filter(p => !(p.custo > 0)).map(p => p.nome)
  const margemBaixa = produtos.filter(p => p.custo > 0 && (p.preco - p.custo) / p.preco < MARGEM_MINIMA).map(p => p.nome)
  const comCusto = produtos.filter(p => p.custo > 0)
  const base = [...comCusto].sort((a, b) => b.compras - a.compras || b.usual * b.preco - a.usual * a.preco)[0]
  if (!base) return { base: null, combos: [], semCusto, margemBaixa }

  const baseTotal = c2(base.usual * base.preco)
  const baseLucro = c2(baseTotal - base.usual * base.custo)
  const combos = []
  for (const extra of comCusto) {
    const mesmo = extra.chave === base.chave
    const cheio = c2(baseTotal + extra.preco)
    const custo = c2(base.usual * base.custo + extra.custo)
    const lucroExtra = extra.preco - extra.custo
    if (!(lucroExtra > 0)) continue
    // Preço sempre em reais inteiros: começa em 5% de desconto e sobe de R$ 1 em R$ 1 até compensar
    const compensa = (v) => v - custo - baseLucro >= lucroExtra * PARTE_DO_LUCRO && (v - custo) / v >= MARGEM_MINIMA
    const teto = Math.floor(cheio)
    let preco = Math.floor(cheio * (1 - DESCONTO))
    while (preco < teto && !compensa(preco)) preco += 1
    preco = Math.min(preco, teto)
    // Se couber um múltiplo de 5 ainda abaixo do preço cheio, usa ele: mais redondo e mais lucro
    const redondo = Math.ceil(preco / 5) * 5
    if (redondo < cheio) preco = redondo
    const lucro = c2(preco - custo)
    if (!(preco > 0) || lucro <= baseLucro || lucro / preco < MARGEM_MINIMA) continue
    combos.push({
      chave: extra.chave,
      titulo: mesmo ? 'Levar 1 a mais' : `Somar ${extra.nome}`,
      itens: mesmo
        ? [{ qtd: base.usual + 1, nome: base.nome }]
        : [{ qtd: base.usual, nome: base.nome }, { qtd: 1, nome: extra.nome }],
      precoCheio: cheio, preco, desconto: c2(cheio - preco), lucro,
      ganho: c2(lucro - baseLucro),
      margem: Math.round((lucro / preco) * 100),
      vezes: extra.compras,
      aproximado: base.tipo === 'categoria' || extra.tipo === 'categoria',
    })
  }
  combos.sort((a, b) => b.ganho - a.ganho || b.vezes - a.vezes)
  return {
    base: { nome: base.nome, qtd: base.usual, total: baseTotal, lucro: baseLucro, compras: base.compras },
    combos: combos.slice(0, limite), semCusto, margemBaixa,
  }
}

export function mensagemCombo({ nomeCliente, loja = 'ChocoBete', combo }) {
  const nome = String(nomeCliente || '').trim().split(/\s+/)[0]
  const lista = combo.itens.map(i => `${i.qtd} ${i.nome}`).join(' + ')
  const valor = combo.desconto > 0 ? `${reais(combo.preco)} (de ${reais(combo.precoCheio)})` : reais(combo.preco)
  return `Oi${nome ? ' ' + nome : ''}! Aqui é da ${loja}. Pensei no que você gosta: ${lista} por ${valor}. Posso separar pra você?`
}
