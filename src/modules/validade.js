// Data da compra e validade dos insumos.
//
// Datas de calendário (compra, validade) são strings 'AAAA-MM-DD' no horário
// LOCAL do usuário — é o que o <input type="date"> devolve — para evitar o
// "dia anterior" que aparece ao converter para UTC.
//
// O sistema não controla lotes: o insumo guarda UMA validade (a mais próxima
// de vencer entre o que ainda deve estar no estoque). É uma estimativa para
// avisar, não um controle rigoroso por lote.

export const DIAS_AVISO_VALIDADE = 15

const pad = n => String(n).padStart(2, '0')

export function hojeLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function dataValida(v) {
  const s = String(v || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T12:00:00`)
  if (isNaN(d.getTime())) return false
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` === s // rejeita 2026-02-31
}

/** Data da compra para gravar no histórico. Devolve null quando é hoje (ou
 *  futura/inválida): aí o histórico usa o instante real da compra. Compras
 *  passadas ficam ao meio-dia local, para nunca cair no dia errado. */
export function dataCompraISO(v, hoje = hojeLocal()) {
  if (!dataValida(v) || v >= hoje) return null
  return new Date(`${v}T12:00:00`).toISOString()
}

export function validadeValida(v) {
  return dataValida(v) ? String(v) : null
}

/** Dias entre hoje e a validade (negativo = já venceu). null se não houver. */
export function diasParaVencer(validade, hoje = hojeLocal()) {
  if (!dataValida(validade) || !dataValida(hoje)) return null
  const [a, m, d] = validade.split('-').map(Number)
  const [ha, hm, hd] = hoje.split('-').map(Number)
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000)
}

/** Aviso a mostrar na lista de insumos. Só faz sentido se ainda há estoque. */
export function statusValidade(produto, hoje = hojeLocal()) {
  if (!produto?.validade || Number(produto.estoque_atual || 0) <= 0) return null
  const dias = diasParaVencer(produto.validade, hoje)
  if (dias === null) return null
  if (dias < 0) return { nivel: 'vencido', dias, texto: 'Vencido' }
  if (dias === 0) return { nivel: 'aviso', dias, texto: 'Vence hoje' }
  if (dias <= DIAS_AVISO_VALIDADE) return { nivel: 'aviso', dias, texto: `Vence em ${dias} d` }
  return null
}

/** Validade que o insumo passa a ter depois de uma compra.
 *  - Ainda há estoque: vale a MAIS PRÓXIMA das duas — inclusive se a antiga
 *    já venceu: o saldo vencido continua na prateleira e o alerta precisa
 *    ficar até ele zerar (C14). Trocar pela validade nova escondia o vencido.
 *  - Estoque zerado: vale a da compra nova (a antiga não ressuscita).
 *  - Compra sem validade informada: mantém a atual, se ainda há estoque dela. */
export function proximaValidade({ atual, estoqueAntes, nova, hoje = hojeLocal() }) {
  const n = validadeValida(nova)
  const a = validadeValida(atual)
  const temEstoque = Number(estoqueAntes) > 0
  if (!temEstoque) return n
  if (!n) return a
  return a && a < n ? a : n
}

export function formatarDataBR(v) {
  return dataValida(v) ? v.split('-').reverse().join('/') : ''
}
