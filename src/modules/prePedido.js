// Pré-pedido: todo pedido do cardápio online nasce aguardando a loja
// confirmar — mesmo quando o cliente cai no WhatsApp (canal 'whatsapp').
// Confirmar vira pedido normal (pendente/agendado); cancelar fica no
// histórico com motivo OPCIONAL (chip rápido e/ou texto livre), sem
// engessar: dá pra cancelar sem dizer nada. Custo nunca entra aqui —
// motivo e origem são internos, não vão pro cliente.
export const STATUS_PRE_PEDIDO = 'pre_pedido'

export const MOTIVOS_CANCELAMENTO = [
  { id: 'preco', rotulo: 'Preço' },
  { id: 'prazo', rotulo: 'Prazo' },
  { id: 'desistiu', rotulo: 'Desistiu' },
  { id: 'sem_resposta', rotulo: 'Sem resposta' },
  { id: 'outro', rotulo: 'Outro' },
]

const MOTIVO_IDS = new Set(MOTIVOS_CANCELAMENTO.map(m => m.id))

export const ehPrePedido = (p) => p?.status === STATUS_PRE_PEDIDO

/** Canal de entrada do pedido online: 'whatsapp' | 'sistema' | null (balcão). */
export function canalDoPedido(p) {
  if (p?.canal === 'whatsapp' || p?.canal === 'sistema') return p.canal
  // Pedido do site anterior ao pré-pedido: nasceu pelo sistema.
  return p?.origem === 'site' ? 'sistema' : null
}

/** Rótulo de origem pro histórico/detalhe: WhatsApp × sistema × balcão. */
export function rotuloOrigemPedido(p) {
  const canal = canalDoPedido(p)
  if (canal === 'whatsapp') return ehPrePedido(p) ? 'Pré-pedido pelo WhatsApp' : 'Pedido pelo WhatsApp'
  if (canal === 'sistema') return ehPrePedido(p) ? 'Pré-pedido pelo sistema' : 'Pedido pelo sistema'
  return 'Venda de balcão'
}

/** Status ao confirmar o pré-pedido: com data combinada já nasce agendado. */
export const statusAoConfirmar = (p) => (p?.agendadoPara ? 'agendado' : 'pendente')

/** Normaliza o motivo do cancelamento: chip conhecido ou nada; texto livre
 *  opcional, aparado e limitado. Nunca exige preenchimento. */
export function normalizarMotivoCancelamento({ motivo, texto } = {}) {
  const motivoCancelamento = MOTIVO_IDS.has(motivo) ? motivo : null
  const limpo = typeof texto === 'string' ? texto.trim().slice(0, 200) : ''
  return { motivoCancelamento, motivoCancelamentoTexto: limpo || null }
}

export function rotuloMotivoCancelamento(p) {
  const rotulo = MOTIVOS_CANCELAMENTO.find(m => m.id === p?.motivoCancelamento)?.rotulo || ''
  const texto = typeof p?.motivoCancelamentoTexto === 'string' ? p.motivoCancelamentoTexto.trim() : ''
  if (rotulo && texto && p.motivoCancelamento !== 'outro') return `${rotulo} — ${texto}`
  return texto || rotulo
}
