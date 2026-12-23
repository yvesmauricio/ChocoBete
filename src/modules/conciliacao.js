// modules/conciliacao.js
// Cruza os Pix RECEBIDOS no extrato (Financeiro › "Receita de Vendas") com a Caderneta.
//
// Para cada entrada do extrato, descobre se ela é:
//   • "conciliada"  → já corresponde a um pagamento que você registrou na Caderneta
//   • "sugestao"    → parece pagamento de um fiado em aberto (você confirma a baixa)
//   • "avista"      → o resto: venda à vista (ou algo que o app não consegue ligar a nenhum fiado)
//
// Assim dá para saber quanto do faturamento é fiado × à vista SEM lançar as vendas à vista,
// e quem são as pessoas que pagam à vista. Funções PURAS (sem banco, sem tela).
// O app NUNCA dá baixa sozinho: sempre sugere e a pessoa confirma.

import { norm, diasEntre, somaDias } from './guiaNegocio.js'

const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const dia = (iso) => String(iso || '').slice(0, 10)
const PALAVRAS_IGNORADAS = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'ltda', 'me', 'mei', 'eireli', 'sa', 'epp'])

// ── Quem pagou? (nome extraído da descrição do extrato) ──────
/** Extrai o nome do pagador de descrições como:
 *   Itaú:   "PIX TRANSF ANA SOUZA12/11"      BB:  "12/11 14:23 12345678901 ANA SOUZA"
 *   Outros: "Pix recebido de ANA SOUZA SILVA" */
export function extrairPagador(descricao) {
  let t = ' ' + String(descricao || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' '
  t = t.replace(/\b\d{2}\/\d{2}(\/\d{2,4})?\b/g, ' ')          // datas 12/11 ou 12/11/2026
       .replace(/\d{2}\/\d{2}(?=\s*$)/g, ' ')                   // data colada no fim: "SOUZA12/11"
       .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ')            // horas
       .replace(/[*\d.\-/]{5,}/g, ' ')                          // CPF/CNPJ e ids (inclusive mascarados)
       .replace(/\d+/g, ' ')
  t = t.replace(/\b(pix|qrs|qr code|transf(erencia)?|recebid[oa]|recebimento|pagamento|pgto|remetente|rem|ted|doc|cpf|cnpj|de|via|ag|conta|cc|pf|pj)\b/gi, ' ')
  const nome = t.replace(/[^A-Za-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const tokens = nome.split(' ').filter(Boolean) // mantém iniciais: "Maria E" não é o mesmo que "Maria F"
  if (!tokens.length || nome.length < 3) return { nome: '', chave: '', tokens: [] }
  const bonito = tokens.map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ')
  return { nome: bonito, chave: norm(tokens.join(' ')), tokens: tokens.map(norm).filter(p => p.length >= 3 && !PALAVRAS_IGNORADAS.has(p)) }
}

// ── Nome do pagador × nome do cliente ────────────────────────
// 3 = nome completo bate · 2 = bate o único nome do cliente · 1 = só um nome em comum · 0 = não bate
function tokensNome(nome) {
  return norm(nome).split(' ').filter(p => p.length >= 3 && !PALAVRAS_IGNORADAS.has(p))
}
const casa = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a))) // extrato trunca nomes
export function similaridadeNome(tokensPagador, nomeCliente) {
  const tc = tokensNome(nomeCliente)
  if (!tokensPagador.length || !tc.length) return 0
  const comuns = tc.filter(t => tokensPagador.some(p => casa(p, t))).length
  if (comuns === tc.length && tc.length >= 2) return 3
  if (comuns >= 2) return 3
  if (comuns === 1 && tc.length === 1 && casa(tokensPagador[0], tc[0])) return 2 // apelido = começo do PRIMEIRO nome
  // Só o primeiro nome basta quando um dos lados não tem sobrenome ("Ana Paula" NÃO é "Ana Godinho")
  if (comuns === 1 && tokensPagador.length === 1 && casa(tokensPagador[0], tc[0])) return 2
  return comuns ? 1 : 0
}

/** Procura quais compras em aberto, somadas, dão EXATAMENTE `valor` (ex.: 40 + 48 = 88).
 * Testa as mais antigas primeiro. Até 16 compras abertas por cliente (limite de segurança). */
function combinacaoExata(itens, valor) {
  const alvo = Math.round(valor * 100)
  const v = itens.map(x => Math.round(x.saldo * 100))
  if (!alvo || itens.length > 16) return null
  const escolhidos = []
  let passos = 0
  const busca = (i, soma) => {
    if (soma === alvo) return true
    if (soma > alvo || i >= v.length || ++passos > 20000) return false
    escolhidos.push(i)
    if (busca(i + 1, soma + v[i])) return true
    escolhidos.pop()
    return busca(i + 1, soma)
  }
  return busca(0, 0) ? escolhidos.map(i => itens[i]) : null
}

const chaveEntrada = (e) => e.hash_duplicidade || `id-${e.id}`

/** Concilia as entradas do extrato com a Caderneta. */
export function conciliar({ entradas = [], fiados = [], clientes = [], ignorados = [], hoje }) {
  const ign = new Set(ignorados)
  const nomeCliente = new Map(clientes.map(c => [c.id, c]))

  // Pagamentos já registrados na Caderneta
  const pagamentos = []
  for (const f of fiados) for (const p of f.pagamentos || []) {
    if (Number(p.valor) > 0 && /^\d{4}-\d{2}-\d{2}/.test(String(p.data || ''))) {
      pagamentos.push({ fiadoId: f.id, clienteId: f.clienteId, valor: c2(p.valor), data: dia(p.data), hash: p.financeiroHash || null, usado: false })
    }
  }

  const lista = entradas
    .filter(e => Number(e.valor) > 0)
    .map(e => ({ ...e, chave: chaveEntrada(e), valor: c2(e.valor), dataIso: dia(e.data), pagador: extrairPagador(e.descricao) }))
    .sort((a, b) => a.dataIso.localeCompare(b.dataIso))

  const resultado = new Map() // chave -> { status, ... }

  // 1) Já registrado na Caderneta: ligação explícita pelo hash…
  for (const e of lista) {
    const exato = pagamentos.find(p => !p.usado && p.hash && p.hash === e.chave)
    if (exato) { exato.usado = true; resultado.set(e.chave, { status: 'conciliada', clienteId: exato.clienteId, fiadoId: exato.fiadoId }) }
  }
  // …ou NOME do pagador + valor. Um Pix pode quitar várias compras, então soma as baixas do
  // mesmo cliente no mesmo dia. Valor e data sozinhos não ligam nada (seria outra pessoa).
  // Primeiro o total do dia, depois parte dele; sempre das datas mais próximas para as distantes.
  for (const soTotal of [true, false]) for (const janela of [0, 3, 7]) for (const e of lista) {
    if (resultado.has(e.chave)) continue
    const grupos = new Map()
    for (const p of pagamentos) {
      if (p.usado || p.hash || Math.abs(diasEntre(p.data, e.dataIso)) > janela) continue
      if (similaridadeNome(e.pagador.tokens, nomeCliente.get(p.clienteId)?.nome || '') < 2) continue
      const k = `${p.clienteId}|${p.data}`
      if (!grupos.has(k)) grupos.set(k, [])
      grupos.get(k).push(p)
    }
    for (const ps of grupos.values()) {
      const total = c2(ps.reduce((t, p) => t + p.valor, 0))
      const usados = Math.abs(total - e.valor) < 0.01 ? ps
        : soTotal ? null : combinacaoExata(ps.map(p => ({ p, saldo: p.valor })), e.valor)?.map(x => x.p)
      if (!usados) continue
      for (const p of usados) p.usado = true
      resultado.set(e.chave, { status: 'conciliada', clienteId: usados[0].clienteId, fiadoId: usados[0].fiadoId })
      break
    }
  }

  // 2) Sugestões de baixa em fiados ainda em aberto
  const abertos = fiados.filter(f => f.status !== 'pago' && Number(f.saldo) > 0.01)
  const porCliente = new Map()
  for (const f of abertos) {
    if (!porCliente.has(f.clienteId)) porCliente.set(f.clienteId, [])
    porCliente.get(f.clienteId).push(f)
  }
  for (const arr of porCliente.values()) arr.sort((a, b) => dia(a.dataVenda).localeCompare(dia(b.dataVenda)) || (a.id - b.id))
  const saldoReservado = new Map() // evita sugerir o mesmo fiado duas vezes

  for (const e of lista) {
    if (resultado.has(e.chave)) continue
    if (ign.has(e.chave)) { resultado.set(e.chave, { status: 'avista', ignorada: true }); continue }
    let melhor = null
    for (const [clienteId, fs] of porCliente) {
      const cli = nomeCliente.get(clienteId)
      if (!cli) continue
      const nome = similaridadeNome(e.pagador.tokens, cli.nome)
      // Pix costuma cair antes de a compra ser anotada na Caderneta: se o NOME bate, aceita compras
      // registradas até 10 dias depois do Pix (a sugestão fica "média" e avisa).
      const tolerancia = nome >= 2 ? 10 : 0
      const disponiveis = fs.filter(f => { const d = diasEntre(f.dataVenda, e.dataIso); return d >= -tolerancia && d <= 120 })
        .map(f => ({ f, saldo: c2(Number(f.saldo) - (saldoReservado.get(f.id) || 0)) })).filter(x => x.saldo > 0.01)
      if (!disponiveis.length) continue
      const totalSaldo = c2(disponiveis.reduce((s, x) => s + x.saldo, 0))
      if (e.valor > totalSaldo + 0.01) continue // pagou mais do que deve: não é este cliente
      // Quais compras o valor quita? 1) uma única compra de mesmo valor; 2) uma COMBINAÇÃO exata
      // (ex.: 40 + 48 = 88); 3) senão, da mais antiga pra mais nova até cobrir o valor.
      const unica = disponiveis.find(x => Math.abs(x.saldo - e.valor) < 0.01)
      const combo = unica ? [unica] : combinacaoExata(disponiveis, e.valor)
      let selecionadas = [], soma = 0
      if (combo) { selecionadas = combo; soma = c2(combo.reduce((s, x) => s + x.saldo, 0)) }
      else for (const x of disponiveis) { if (soma >= e.valor - 0.01) break; selecionadas.push(x); soma = c2(soma + x.saldo) }
      const quitaExato = Math.abs(soma - e.valor) < 0.01
      const valorBate = !!combo || Math.abs(totalSaldo - e.valor) < 0.01 || quitaExato
      let pontos = 0
      if (nome === 3) pontos += 6; else if (nome === 2) pontos += 4; else if (nome === 1) pontos += 2
      if (valorBate) pontos += 3
      if (pontos < 3) continue // só o nome fraco, sem valor que ajude: ruído demais
      // Só pelo valor (nome não bate): aceita apenas se for coincidência única entre os clientes
      if (nome === 0 && !valorBate) continue
      if (!melhor || pontos > melhor.pontos) melhor = { clienteId, pontos, nome, valorBate, quitaExato, selecionadas, totalSaldo, antesDaCompra: selecionadas.some(x => dia(x.f.dataVenda) > e.dataIso) }
    }
    if (melhor) {
      // Só pelo valor (o nome do pagador NÃO bate com a cliente): só vale se não houver dúvida.
      // É ambíguo se OUTRO cliente (a) tem uma compra com esse valor, (b) tem compras que SOMADAS dão
      // esse valor (ex.: 40 + 48 = 88) ou (c) tem o nome parecido com o de quem pagou — nesses casos
      // o app prefere não sugerir ninguém a sugerir a pessoa errada.
      if (melhor.nome === 0) {
        const outros = [...porCliente.entries()].filter(([id, fs]) => {
          if (id === melhor.clienteId) return false
          const lista = fs.map(f => ({ f, saldo: c2(Number(f.saldo)) }))
          if (lista.some(x => Math.abs(x.saldo - e.valor) < 0.01) || combinacaoExata(lista, e.valor)) return true
          const cli2 = nomeCliente.get(id)
          return !!cli2 && similaridadeNome(e.pagador.tokens, cli2.nome) >= 2
        })
        if (outros.length) melhor = null
      }
    }
    if (melhor) {
      for (const x of melhor.selecionadas) saldoReservado.set(x.f.id, (saldoReservado.get(x.f.id) || 0) + x.saldo)
      const cli = nomeCliente.get(melhor.clienteId)
      const confianca = melhor.antesDaCompra ? (melhor.nome >= 2 ? 'media' : 'baixa') : melhor.nome >= 2 && melhor.valorBate ? 'alta' : melhor.nome >= 2 ? 'media' : 'baixa'
      resultado.set(e.chave, {
        status: 'sugestao', clienteId: melhor.clienteId, clienteNome: cli?.nome || '',
        fiadoIds: melhor.selecionadas.map(x => x.f.id), quitaExato: melhor.quitaExato,
        saldoCliente: melhor.totalSaldo, confianca,
        motivo: melhor.antesDaCompra ? 'O nome bate, mas a compra foi anotada depois do Pix — confira a data'
          : melhor.nome >= 2 && melhor.valorBate ? (melhor.selecionadas.length > 1 ? `O nome bate e ${melhor.selecionadas.length} compras somam o valor` : 'O nome e o valor batem')
          : melhor.nome >= 2 ? 'O nome bate com a cliente'
          : `Só o valor bate; o nome de quem pagou${e.pagador.nome ? ` (${e.pagador.nome})` : ''} é diferente`,
      })
    } else resultado.set(e.chave, { status: 'avista' })
  }

  const itens = lista.map(e => ({ ...e, ...resultado.get(e.chave) }))
  return {
    itens,
    sugestoes: itens.filter(i => i.status === 'sugestao').sort((a, b) => b.dataIso.localeCompare(a.dataIso)),
    meses: resumoPorMes(itens),
    periodo: lista.length ? { de: lista[0].dataIso, ate: lista[lista.length - 1].dataIso } : null,
    inicioCaderneta: fiados.map(f => dia(f.dataVenda)).filter(Boolean).sort()[0] || null,
    pagadoresAvista: pagadoresAvista(itens, clientes),
  }
}

/** Fiado × à vista por mês (AAAA-MM). */
function resumoPorMes(itens) {
  const mapa = new Map()
  for (const i of itens) {
    const m = i.dataIso.slice(0, 7)
    if (!mapa.has(m)) mapa.set(m, { mes: m, total: 0, fiado: 0, provavel: 0, avista: 0, qtdAvista: 0 })
    const x = mapa.get(m)
    x.total += i.valor
    if (i.status === 'conciliada') x.fiado += i.valor
    else if (i.status === 'sugestao') x.provavel += i.valor
    else { x.avista += i.valor; x.qtdAvista++ }
  }
  return [...mapa.values()].map(x => ({ ...x, total: c2(x.total), fiado: c2(x.fiado), provavel: c2(x.provavel), avista: c2(x.avista) }))
    .sort((a, b) => b.mes.localeCompare(a.mes))
}

/** Quem paga à vista: agrupa as entradas "à vista" pelo nome de quem pagou. */
function pagadoresAvista(itens, clientes) {
  const chaveNome = (i) => i.pagador.chave.split(' ').filter(p => !['de', 'da', 'do', 'dos', 'das'].includes(p)).join(' ')
  const avista = itens.filter(i => i.status === 'avista' && i.pagador.chave)
  const chaves = [...new Set(avista.map(chaveNome))]
  // O banco às vezes corta o nome ("ANA GOD"). Só junta ao nome completo se houver UM candidato
  // e o corte tiver sobrenome com 3+ letras; na dúvida, fica separado.
  const completa = (k) => {
    const partes = k.split(' ')
    if (partes.length < 2 || partes[partes.length - 1].length < 3) return k
    const maiores = chaves.filter(o => o.length > k.length && o.startsWith(k)).sort((a, b) => b.length - a.length)
    return maiores.length && maiores.every(o => maiores[0].startsWith(o)) ? maiores[0] : k
  }
  const grupos = new Map()
  for (const i of avista) {
    const chave = completa(chaveNome(i))
    if (!grupos.has(chave)) grupos.set(chave, { chave, nome: i.pagador.nome, tokens: i.pagador.tokens, datas: [], total: 0 })
    const g = grupos.get(chave)
    if (i.pagador.nome.length > g.nome.length) { g.nome = i.pagador.nome; g.tokens = i.pagador.tokens } // guarda a versão mais completa
    g.total += i.valor; g.datas.push(i.dataIso)
  }
  return [...grupos.values()].map(g => {
    const datas = [...g.datas].sort()
    const intervalos = datas.slice(1).map((d, k) => diasEntre(datas[k], d)).filter(n => n > 0)
    const cli = clientes.find(c => similaridadeNome(g.tokens, c.nome) >= 2)
    return {
      chave: g.chave, nome: g.nome, vezes: datas.length, total: c2(g.total), ticket: c2(g.total / datas.length),
      primeira: datas[0], ultima: datas[datas.length - 1],
      intervaloMedio: intervalos.length ? Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length) : null,
      tambemClienteFiado: cli ? cli.nome : '',
      nomeIncompleto: g.chave.split(' ').length < 2,
    }
  }).sort((a, b) => b.total - a.total)
}
