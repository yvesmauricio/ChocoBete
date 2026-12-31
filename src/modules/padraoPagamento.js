// modules/padraoPagamento.js
// Descobre em qual data combinada (5º dia útil / dia 15 / fim do mês) uma loja ou cliente costuma pagar.
// Lógica pura, sem banco: quem chama entrega os fiados já carregados.
//
// Fontes de cada fiado já pago (só entram os quitados):
//  • data combinada (`dataVenc`) — escolhida na hora do lançamento, não sofre com registro atrasado;
//  • data real do pagamento — só quando é confiável (informada em "Quando pagou" ou vinda do extrato:
//    o app grava hora 12:00 nesses casos). Pagamentos registrados "no dia" não provam nada.

export const ROTULO_CHIP = { '5dia': '5º dia útil', '15': 'dia 15', 'fim': 'fim do mês' }
const CHIPS = ['5dia', '15', 'fim']

const JANELA_DIAS = 180      // só olha compras com vencimento nos últimos 6 meses
const MIN_LOJA = 3           // mínimo de compras pagas para a loja ter padrão
const MIN_CLIENTE = 3
const FATIA_LOJA = 0.6       // quanto do peso o dia vencedor precisa ter
const FATIA_CLIENTE = 0.75   // cliente só destoa da loja com folga

const isoDia = (v) => String(v || '').slice(0, 10)
const valido = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso)
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000)

/** Qual das três datas combinadas a data `iso` representa (com tolerância de fim de semana), ou null. */
export function classeDaData(iso) {
  iso = isoDia(iso)
  if (!valido(iso)) return null
  const [y, m, d] = iso.split('-').map(Number)
  const ultimo = new Date(y, m, 0).getDate()
  if (d >= ultimo - 2) return 'fim'
  if (d >= 13 && d <= 17) return '15'
  if (d <= 11) {
    const dow = new Date(y, m - 1, d).getDay()
    if (dow === 0 || dow === 6) return null
    let uteis = 0
    for (let i = 1; i <= d; i++) { const w = new Date(y, m - 1, i).getDay(); if (w !== 0 && w !== 6) uteis++ }
    if (uteis >= 4 && uteis <= 6) return '5dia'
  }
  return null
}

const quitado = (f) => f && (f.status === 'pago' || Number(f.saldo) <= 0.01)

// Pagamento com data real (informada ou do extrato): o app grava hora 12:00 nesses casos.
const pagamentoConfiavel = (f) =>
  [...(f.pagamentos || [])].reverse().find(p => p && p.hora === '12:00' && valido(isoDia(p.data)))

/** Soma os "votos" de cada fiado quitado. Retorna { pesos, contagem, n }. */
export function contarVotos(fiados, hoje) {
  const pesos = { '5dia': 0, '15': 0, 'fim': 0 }
  const contagem = { '5dia': 0, '15': 0, 'fim': 0 }
  let n = 0
  for (const f of fiados || []) {
    if (!quitado(f)) continue
    const venc = isoDia(f.dataVenc)
    if (!valido(venc)) continue
    const idade = diasEntre(venc, hoje)
    if (idade > JANELA_DIAS) continue
    const recencia = 1 / (1 + Math.max(0, idade) / 180)
    const pg = pagamentoConfiavel(f)
    let classe = pg ? classeDaData(pg.data) : null
    let peso = 2
    if (!classe) { classe = classeDaData(venc); peso = 1 }
    if (!classe) continue
    pesos[classe] += peso * recencia
    contagem[classe] += 1
    n += 1
  }
  return { pesos, contagem, n }
}

function vencedor(votos, minN, fatiaMin) {
  if (votos.n < minN) return null
  const total = CHIPS.reduce((s, c) => s + votos.pesos[c], 0)
  if (total <= 0) return null
  const [chip] = [...CHIPS].sort((a, b) => votos.pesos[b] - votos.pesos[a])
  const fatia = votos.pesos[chip] / total
  return fatia >= fatiaMin ? { chip, fatia, de: votos.contagem[chip], n: votos.n } : null
}

const vezes = (v) => `${v.de} de ${v.n} compras`

/**
 * Sugere a data combinada ao lançar um fiado.
 * Ordem: escolha fixa do cliente → fixa da loja → cliente que destoa da loja → padrão da loja → padrão do cliente → nada.
 * Devolve { chip, origem, aviso } ou { chip: null, aviso } quando a loja está dividida, ou null sem base.
 */
export function sugerirVencimento({ fiadosCliente = [], fiadosLoja = [], clienteFixo = null, lojaFixa = null, hoje }) {
  if (CHIPS.includes(clienteFixo)) return { chip: clienteFixo, origem: 'cliente-fixo', aviso: `Cliente configurado para pagar no ${ROTULO_CHIP[clienteFixo]}` }
  if (CHIPS.includes(lojaFixa)) return { chip: lojaFixa, origem: 'loja-fixa', aviso: `Loja configurada para pagar no ${ROTULO_CHIP[lojaFixa]}` }

  const vLoja = contarVotos(fiadosLoja, hoje)
  const vCli = contarVotos(fiadosCliente, hoje)
  const loja = vencedor(vLoja, MIN_LOJA, FATIA_LOJA)
  const cli = vencedor(vCli, MIN_CLIENTE, FATIA_CLIENTE)

  if (cli && (!loja || cli.chip !== loja.chip)) {
    return { chip: cli.chip, origem: 'cliente', aviso: `Este cliente costuma pagar no ${ROTULO_CHIP[cli.chip]} (${vezes(cli)})` }
  }
  if (loja) return { chip: loja.chip, origem: 'loja', aviso: `Esta loja costuma pagar no ${ROTULO_CHIP[loja.chip]} (${vezes(loja)})` }

  if (vLoja.n >= MIN_LOJA) { // há histórico, mas está dividido: não escolhe sozinho
    const [a, b] = [...CHIPS].sort((x, y) => vLoja.pesos[y] - vLoja.pesos[x])
    return { chip: null, origem: 'dividida', aviso: `Histórico da loja dividido entre ${ROTULO_CHIP[a]} e ${ROTULO_CHIP[b]} — confira a data` }
  }
  return null
}
