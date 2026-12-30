// Regras puras do fiado (sem banco/rede): vencimento, saldo e quitação.
// Fonte única para Caderneta, Painel e Vendas não divergirem no que é
// "vencido" nem no saldo que sobra depois de um pagamento.

export const centavosFiado = (v) => Math.round((Number(v) || 0) * 100) / 100

/** 'AAAA-MM-DD' de verdade (rejeita 2026-02-31, texto solto, null). */
export function dataISOValida(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''))
  if (!m) return false
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

/** Aberto = ainda deve mais de R$ 0,01 (vale o saldo, não o status gravado). */
export function estaAberto(fiado) {
  return Number(fiado?.saldo || 0) > 0.01
}

/** Soma o saldo só do que está aberto. */
export function somaSaldoAberto(fiados = []) {
  const total = (fiados || []).filter(estaAberto)
    .reduce((s, f) => s + Number(f.saldo || 0), 0)
  return Math.round(total * 100) / 100
}

/** Vencido = ainda deve (> R$ 0,01) e o vencimento já passou (hoje não é atraso). */
export function ehVencido(fiado, hojeISO) {
  return centavosFiado(fiado?.saldo) > 0.01 &&
    dataISOValida(fiado?.dataVenc) &&
    dataISOValida(hojeISO) &&
    fiado.dataVenc < hojeISO
}

/**
 * Valida o vencimento de um fiado em aberto.
 * `erro` bloqueia (sem data ou data inválida: a dívida some do radar);
 * `aviso` é data no passado — pode ser lançamento retroativo legítimo,
 * então quem chama confirma com a pessoa em vez de bloquear.
 */
export function validarVencimento(dataVenc, { hojeISO, obrigatorio = true } = {}) {
  if (!dataVenc) {
    return obrigatorio
      ? { erro: 'Escolha a data combinada para o pagamento.', aviso: '' }
      : { erro: '', aviso: '' }
  }
  if (!dataISOValida(dataVenc)) return { erro: 'Data de vencimento inválida.', aviso: '' }
  if (dataISOValida(hojeISO) && dataVenc < hojeISO) {
    return { erro: '', aviso: 'Essa data já passou: a dívida nasce vencida.' }
  }
  return { erro: '', aviso: '' }
}

export const totalPagoFiado = (fiado) =>
  centavosFiado((fiado?.pagamentos || []).reduce((t, p) => t + (Number(p?.valor) || 0), 0))

/**
 * Invariante do saldo: max(0, total − Σ pagamentos), com o centavo de
 * tolerância zerado ao quitar (saldo de R$ 0,01 vira 0, não fica fantasma).
 * Sem total conhecido (> 0) devolve o saldo gravado: não inventa zero
 * para registro antigo incompleto.
 */
export function saldoDerivado(fiado) {
  const total = centavosFiado(fiado?.total)
  if (!(total > 0)) return centavosFiado(fiado?.saldo)
  const saldo = centavosFiado(Math.max(0, total - totalPagoFiado(fiado)))
  return saldo <= 0.01 ? 0 : saldo
}

export const fiadoQuitado = (fiado) => !!fiado && centavosFiado(fiado.saldo) <= 0.01
export const fiadoAberto = (fiado) => !!fiado && centavosFiado(fiado.saldo) > 0.01
