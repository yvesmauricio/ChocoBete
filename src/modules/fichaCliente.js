// modules/fichaCliente.js
// Ficha de UM cliente juntando PEDIDOS (site/balcão) e FIADO (Caderneta): quanto gastou,
// o que leva, histórico em ordem de data e o que vale oferecer (base para combos).
// Lógica pura, sem banco: quem chama entrega os dados já carregados.
import { categoriaDoItem, baseNomeItem, produtosDoCliente, comboParaCliente, diasEntre, somaDias } from './guiaNegocio.js'
import { diaLocal } from './analisePedidosClientes.js'
import { componentesOriginaisKitPedido } from './pedidoItens.js'

const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const qtdItem = (it) => Number(it.qty ?? it.qtd ?? 1) || 0
const subItem = (it) => c2(it.subtotal ?? qtdItem(it) * Number(it.preco || 0))
const diaFiado = (v) => String(v || '').slice(0, 10)
const mediana = (arr) => {
  const a = arr.filter(Number.isFinite).sort((x, y) => x - y)
  if (!a.length) return 0
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

/** Pedido do cardápio → "compra" no formato comum. */
export const compraDePedido = (p) => ({
  origem: 'pedido', id: p.uuid, dataVenda: diaLocal(p.criadoEm), total: Number(p.total) || 0, saldo: 0,
  itens: p.itens || [], status: p.status || 'pendente', cancelada: p.status === 'cancelado',
})
/** Venda do fiado → "compra" no formato comum. */
export const compraDeFiado = (f) => ({
  origem: 'fiado', id: `f${f.id}`, dataVenda: diaFiado(f.dataVenda), total: Number(f.total) || 0, saldo: Number(f.saldo) || 0,
  itens: f.itens || [], status: f.status || 'aberto', cancelada: false,
})

// Famílias (Trufa, Bolo…) presentes numa compra: Map(fam → nome)
function familiasDaCompra(compra) {
  const m = new Map()
  for (const it of compra.itens) {
    if (!(qtdItem(it) > 0)) continue
    const c = categoriaDoItem(it)
    if (!m.has(c.fam)) m.set(c.fam, c.nome)
  }
  return m
}

/**
 * @param pedidos       pedidos deste cliente (todos os status)
 * @param fiados        vendas do fiado deste cliente
 * @param todasCompras  compras de TODOS os clientes (compraDePedido/compraDeFiado) — base das sugestões
 * @param custoDoItem   criarCustoDoItem(...) — sem ele não há sugestão de combo (precisa checar margem)
 */
export function fichaDoCliente({ nome = '', pedidos = [], fiados = [], todasCompras = [], custoDoItem = null, hoje }) {
  // Fiado nascido de um pedido que já está na lista não é outra compra: conta só o pedido.
  const jaContados = new Set(pedidos.filter(p => p.status !== 'cancelado').map(p => p.uuid))
  const avulsos = fiados.filter(f => !jaContados.has(f.pedidoUuid))
  const historicoBruto = [...pedidos.map(compraDePedido), ...avulsos.map(compraDeFiado)]
    .filter(c => c.cancelada || c.total > 0 || c.saldo > 0)
  const validas = historicoBruto.filter(c => !c.cancelada).sort((a, b) => a.dataVenda.localeCompare(b.dataVenda))

  // ── Totais ──
  const dePed = validas.filter(c => c.origem === 'pedido')
  const deFia = validas.filter(c => c.origem === 'fiado')
  const soma = (l, k = 'total') => c2(l.reduce((s, c) => s + c[k], 0))
  const dias = [...new Set(validas.map(c => c.dataVenda))]
  const intervalos = dias.slice(1).map((d, i) => diasEntre(dias[i], d)).filter(n => n > 0)
  const freqDias = intervalos.length ? Math.round(mediana(intervalos)) : null
  const ultima = dias[dias.length - 1] || null
  const totais = {
    gasto: soma(validas), compras: validas.length, ticket: validas.length ? c2(soma(validas) / validas.length) : 0,
    pedidos: { qtd: dePed.length, total: soma(dePed) },
    fiado: { qtd: deFia.length, total: soma(deFia), emAberto: c2(fiados.reduce((s, f) => s + (Number(f.saldo) || 0), 0)) },
    primeira: dias[0] || null, ultima,
    diasSemComprar: ultima ? Math.max(0, diasEntre(ultima, hoje)) : null,
    freqDias,
  }

  // ── O que leva (por categoria), com quanto gastou em cada ──
  const clienteCompat = { nome, compras: validas.length, vendas: validas.map(c => ({ itens: c.itens, dataVenda: c.dataVenda, total: c.total })) }
  const gastoPorFam = new Map()
  for (const c of validas) for (const it of c.itens) {
    if (!(qtdItem(it) > 0)) continue
    const fam = categoriaDoItem(it).fam
    gastoPorFam.set(fam, c2((gastoPorFam.get(fam) || 0) + subItem(it)))
  }
  const somaGastos = [...gastoPorFam.values()].reduce((s, v) => s + v, 0)
  const produtos = produtosDoCliente(clienteCompat).map(p => ({
    fam: p.chave, nome: p.nome, qtd: p.qtd, compras: p.compras, freq: p.freq, qtdUsual: p.qtdUsual,
    gasto: gastoPorFam.get(p.chave) || 0,
    pct: somaGastos > 0 ? Math.round(((gastoPorFam.get(p.chave) || 0) / somaGastos) * 100) : 0,
    detalhes: p.detalhes.slice(0, 3),
  })).sort((a, b) => b.gasto - a.gasto)

  // ── O que oferecer: categorias que ele ainda não levou e que vêm junto do que ele leva ──
  const minhas = new Set(validas.map(c => c.id))
  const outras = todasCompras.filter(c => !c.cancelada && !minhas.has(c.id))
  const compradas = new Set(produtos.map(p => p.fam))
  const top = produtos.slice(0, 3).map(p => p.fam)
  const nomeFam = new Map()
  const cesta = outras.map(c => { const m = familiasDaCompra(c); for (const [k, v] of m) if (!nomeFam.has(k)) nomeFam.set(k, v); return new Set(m.keys()) })
  const comTop = {}  // fam top → nº de compras (de outros) com ela
  const junto = {}   // `${top}|${cand}` → compras com as duas
  const candidatas = new Set()
  for (const fams of cesta) {
    for (const t of top) {
      if (!fams.has(t)) continue
      comTop[t] = (comTop[t] || 0) + 1
      for (const f of fams) if (f !== t && !compradas.has(f)) { candidatas.add(f); junto[`${t}|${f}`] = (junto[`${t}|${f}`] || 0) + 1 }
    }
  }
  const nomeDe = (k) => nomeFam.get(k) || produtos.find(p => p.fam === k)?.nome || k
  const sugestoes = []
  for (const f of candidatas) {
    let melhor = null
    for (const t of top) {
      const n = junto[`${t}|${f}`] || 0
      if (n >= 2 && (!melhor || n > melhor.n)) melhor = { t, n }
    }
    if (melhor) sugestoes.push({ fam: f, nome: nomeDe(f), motivo: `Em ${melhor.n} de ${comTop[melhor.t]} compras com ${nomeDe(melhor.t)} (de outros clientes), ${nomeDe(f)} foi junto.`, peso: melhor.n / comTop[melhor.t], tipo: 'par', com: nomeDe(melhor.t), comFam: melhor.t, junto: melhor.n })
  }
  sugestoes.sort((a, b) => b.peso - a.peso)
  // Sem pares fortes: o que mais sai para os outros e ele ainda não levou
  const populares = new Map()
  for (const fams of cesta) for (const f of fams) if (!compradas.has(f)) populares.set(f, (populares.get(f) || 0) + 1)
  for (const [f, n] of [...populares.entries()].sort((a, b) => b[1] - a[1])) {
    if (sugestoes.length >= 4) break
    if (n < 2 || sugestoes.some(s => s.fam === f)) continue
    sugestoes.push({ fam: f, nome: nomeDe(f), motivo: `Sai bastante para outros clientes (${n} compras) e ele ainda não levou.`, peso: 0, tipo: 'popular', populares: n })
  }

  // ── Reposição: quando deve voltar a comprar ──
  let reposicao = null
  if (freqDias && ultima) {
    const prox = somaDias(ultima, freqDias)
    const atraso = diasEntre(prox, hoje)
    reposicao = { freqDias, proxima: prox, atrasado: atraso > 0 ? atraso : 0 }
  }

  // ── Combo com o que ele já leva (precisa do custo para não vender no prejuízo) ──
  const combo = custoDoItem ? comboParaCliente({ ...clienteCompat, nome }, custoDoItem) : null

  const historico = [...historicoBruto].sort((a, b) => b.dataVenda.localeCompare(a.dataVenda)).map(c => ({
    origem: c.origem, id: c.id, data: c.dataVenda, total: c2(c.total), saldo: c2(c.saldo), status: c.status, cancelada: c.cancelada,
    itens: c.itens.filter(i => qtdItem(i) > 0).map(i => {
      const componentes = componentesOriginaisKitPedido(i)
      return {
        qtd: qtdItem(i),
        nome: componentes.length ? String(i.nome || '') : baseNomeItem(i.nome),
        ...(componentes.length ? { kit: { componentes } } : {}),
      }
    }),
  }))

  return { totais, produtos, sugestoes: sugestoes.slice(0, 4), reposicao, combo, historico }
}