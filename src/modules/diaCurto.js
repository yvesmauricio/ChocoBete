// Datas curtas para a tela de Produção ("qui 17/12", "quarta 16/12").
const valida = (d) => d && !Number.isNaN(d.getTime())
const paraData = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T12:00:00`) : null)
const diaMes = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

/** "qui 17/12" */
export function diaCurto(iso) {
  const d = paraData(iso)
  if (!valida(d)) return ''
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace(/[.,]/g, '').trim()
  return `${sem} ${diaMes(d)}`
}

/** "quarta 16/12" (minúsculo; quem chama decide se capitaliza) */
export function diaSemanaData(iso) {
  const d = paraData(iso)
  if (!valida(d)) return ''
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '').trim()
  return `${sem} ${diaMes(d)}`
}

/** "16/12" */
export function diaMesCurto(iso) {
  const d = paraData(iso)
  return valida(d) ? diaMes(d) : ''
}

export const capitalizar = (texto) => String(texto || '').charAt(0).toUpperCase() + String(texto || '').slice(1)
