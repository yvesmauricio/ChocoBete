// modules/analisePedidosClientes.js
// Análise dos clientes de PEDIDOS (cardápio online e balcão) para o módulo de IA.
// Lógica pura, sem banco. O módulo de IA só olhava a Caderneta (fiado); quem compra
// só por pedido nunca aparecia. Aqui os pedidos são juntados pelo MESMO critério da
// tela de Clientes (montarClientes), então nome corrigido, contatos mesclados e telefone
// corrigido no cadastro valem aqui também.
import { montarClientes, chaveCliente } from './clientesPedidos.js'
import { diasEntre, somaDias, baseNomeItem } from './guiaNegocio.js'

export const ROTULO_STATUS_PEDIDOS = {
  fiel: 'Cliente fiel',
  recorrente: 'Recorrente',
  novo: 'Novo',
  unico: 'Pediu uma vez só',
  sumiu: 'Parou de pedir',
}

const pad = (n) => String(n).padStart(2, '0')
const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100

/** Data local (AAAA-MM-DD) do momento em que o pedido foi feito: 22h no Brasil não vira "dia seguinte" em UTC. */
export function diaLocal(valor) {
  const t = String(valor || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const d = new Date(t)
  if (Number.isNaN(d.getTime())) return t.slice(0, 10)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const mediana = (arr) => {
  const a = arr.filter(Number.isFinite).sort((x, y) => x - y)
  if (!a.length) return 0
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

/**
 * @param pedidos  todos os pedidos (cardapio_pedidos)
 * @param salvos   cadastro de clientes de pedidos (clientes_pedidos)
 * @param hoje     'AAAA-MM-DD'
 * @param janela   dias do resumo recente (padrão 90)
 */
export function analisarClientesPedidos({ pedidos = [], salvos = [], hoje, janela = 90 }) {
  const desde = somaDias(hoje, -janela)
  const clientes = []

  for (const c of montarClientes(pedidos, salvos)) {
    const ps = c.pedidos.filter(p => p.status !== 'cancelado')
    if (!ps.length) continue

    const datas = ps.map(p => diaLocal(p.criadoEm)).sort()
    const dias = [...new Set(datas)] // dois pedidos no mesmo dia contam como uma "visita" para o ritmo
    const intervalos = dias.slice(1).map((d, i) => diasEntre(dias[i], d)).filter(n => n > 0)
    const freqDias = intervalos.length >= 1 ? Math.round(mediana(intervalos)) : null
    const primeiroPedido = datas[0]
    const ultimoPedido = datas[datas.length - 1]
    const diasSemPedir = Math.max(0, diasEntre(ultimoPedido, hoje))
    const totalComprado = c2(ps.reduce((s, p) => s + (Number(p.total) || 0), 0))

    // O que mais pede (soma das quantidades, sem o "(R$ …)" que alguns itens trazem no nome)
    const itens = new Map()
    for (const p of ps) {
      for (const i of p.itens || []) {
        const nome = baseNomeItem(i.nome)
        if (!nome) continue
        itens.set(nome, (itens.get(nome) || 0) + (Number(i.qtd) || 1))
      }
    }
    const produtos = [...itens.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([nome, qtd]) => ({ nome, qtd }))

    // Classificação (regras simples e explicáveis)
    let status
    if (ps.length === 1) status = diasSemPedir <= 45 ? 'novo' : 'unico'
    else {
      const limite = Math.max(45, Math.round((freqDias || 0) * 2))
      status = diasSemPedir > limite ? 'sumiu' : (ps.length >= 3 ? 'fiel' : 'recorrente')
    }

    clientes.push({
      uuid: c.uuid, nome: c.nome, pedidos: ps.length, totalComprado,
      ticket: c2(totalComprado / ps.length),
      primeiroPedido, ultimoPedido, diasSemPedir, freqDias,
      emAberto: ps.filter(p => p.status === 'pendente' || p.status === 'agendado' || p.status === 'pronto').length,
      pelaSite: ps.filter(p => p.origem === 'site').length,
      produtos, status,
    })
  }

  // Resumo recente (inclui pedidos de balcão sem nome/telefone, que não viram cliente)
  const recentes = pedidos.filter(p => p.status !== 'cancelado' && diaLocal(p.criadoEm) >= desde)
  const vendido = c2(recentes.reduce((s, p) => s + (Number(p.total) || 0), 0))
  const ativos = clientes.filter(c => c.ultimoPedido >= desde)
  const resumo = {
    janela,
    pedidos: recentes.length,
    vendido,
    ticket: recentes.length ? c2(vendido / recentes.length) : 0,
    clientesAtivos: ativos.length,
    novos: clientes.filter(c => c.primeiroPedido >= desde).length,
    recorrentes: ativos.filter(c => c.pedidos >= 2).length,
    pctSite: recentes.length ? Math.round((recentes.filter(p => p.origem === 'site').length / recentes.length) * 100) : null,
    cancelados: pedidos.filter(p => p.status === 'cancelado' && diaLocal(p.criadoEm) >= desde).length,
    semIdentificacao: recentes.filter(p => !chaveCliente(p.clienteNome, p.clienteTelefone)).length,
  }

  return { clientes, resumo }
}