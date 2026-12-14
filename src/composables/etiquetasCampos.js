// ─────────────────────────────────────────────────────────────────────────────
// Campos de etiqueta: transforma receitas e insumos nos valores que os templates usam
// ({validade}, {lote}, {peso}…). Módulo puro: recebe tudo por parâmetro (nada de relógio,
// store ou banco), então dá para testar e vale igual na tela e no PDF.
// ─────────────────────────────────────────────────────────────────────────────

const doisDig = (n) => String(n).padStart(2, '0')

/** Date local → 'dd/mm/aaaa'. */
export const dataBR = (d) => `${doisDig(d.getDate())}/${doisDig(d.getMonth() + 1)}/${d.getFullYear()}`

/** Date local → 'aaaa-mm-dd' (valor de <input type="date">). */
export const dataISO = (d) => `${d.getFullYear()}-${doisDig(d.getMonth() + 1)}-${doisDig(d.getDate())}`

/** 'aaaa-mm-dd' → Date local ao meio-dia (evita saltar de dia por fuso/horário de verão); null se inválida. */
export function lerDataISO(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''))
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)
  return d.getMonth() === Number(m[2]) - 1 ? d : null
}

/** Soma dias corridos (a partir do meio-dia: seguro contra horário de verão). */
export function somarDias(d, dias) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)
  r.setDate(r.getDate() + Math.trunc(dias))
  return r
}

/** 'AAMMDD' da data — base do lote. */
export const aammdd = (d) => `${String(d.getFullYear()).slice(-2)}${doisDig(d.getMonth() + 1)}${doisDig(d.getDate())}`

/**
 * Próximo lote do dia: 'AAMMDD-01', '-02'… `ultimo` = { dia:'AAMMDD', n } do último lote gerado (ou null).
 * @returns {{ lote: string, estado: { dia: string, n: number } }}
 */
export function proximoLote(d, ultimo) {
  const dia = aammdd(d)
  const n = ultimo && ultimo.dia === dia ? Number(ultimo.n) + 1 : 1
  return { lote: `${dia}-${doisDig(n)}`, estado: { dia, n } }
}

/** Se o lote digitado é exatamente o sugerido, ele "consome" a sequência; um lote manual não mexe nela. */
export const consomeSequencia = (loteUsado, sugestao) => !!sugestao && String(loteUsado || '').trim() === sugestao.lote

/** 30 → '30 g'; 1250 → '1,25 kg'. 0/vazio → ''. */
export function pesoTexto(gramas) {
  const g = Number(gramas)
  if (!(g > 0)) return ''
  if (g >= 1000) return `${String(Math.round(g) / 1000).replace('.', ',')} kg`
  return `${String(Math.round(g * 100) / 100).replace('.', ',')} g`
}

/** 12.5 → 'R$ 12,50'. 0/vazio → ''. */
export function precoTexto(valor) {
  const v = Number(valor)
  if (!(v > 0)) return ''
  return `R$ ${v.toFixed(2).replace('.', ',')}`
}

const dias = (v) => {
  const n = Math.trunc(Number(v))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Campos de uma etiqueta de PRODUTO a partir da receita.
 * @param {object} r     receita (nome_etiqueta, descricao_etiqueta, peso_unitario, preco_sugerido, validade_dias, conservacao)
 * @param {object} ctx   { fabricacao: Date, lote?: string, responsavel?: string }
 */
export function camposDaReceita(r, ctx) {
  const fab = ctx.fabricacao
  const vd = dias(r?.validade_dias)
  return {
    descricao: String(r?.descricao_etiqueta || '').trim(),
    peso: pesoTexto(r?.peso_unitario),
    preco: precoTexto(r?.preco_sugerido),
    conservacao: String(r?.conservacao || '').trim(),
    fabricacao: fab ? dataBR(fab) : '',
    validade: fab && vd ? dataBR(somarDias(ctx.dataRecheio || fab, vd)) : '',
    lote: String(ctx.lote || '').trim(),
    responsavel: String(ctx.responsavel || '').trim()
  }
}

/**
 * Campos de uma etiqueta de ARMAZENAMENTO a partir do insumo.
 * @param {object} p     insumo (validade_aberto_dias, codigo_interno, conservacao)
 * @param {object} ctx   { abertura: Date, responsavel?: string }
 */
export function camposDoInsumo(p, ctx) {
  const ab = ctx.abertura
  const vd = dias(p?.validade_aberto_dias)
  return {
    abertura: ab ? dataBR(ab) : '',
    validade: ab && vd ? dataBR(somarDias(ab, vd)) : '',
    codigo: String(p?.codigo_interno || '').trim(),
    conservacao: String(p?.conservacao || '').trim(),
    responsavel: String(ctx.responsavel || '').trim()
  }
}

/** Todos os campos {x} usados pelos blocos de texto/QR de um template (para saber o que perguntar). */
export function camposUsadosPeloTemplate(template) {
  const usados = new Set()
  for (const b of template?.blocos || []) {
    if (b.tipo !== 'texto' && b.tipo !== 'qr') continue
    for (const m of String(b.texto || '').matchAll(/\{([a-z_][a-z0-9_]*)\}/gi)) usados.add(m[1].toLowerCase())
  }
  return usados
}
