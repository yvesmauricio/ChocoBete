// modules/clienteInativo.js
// Cliente que parou de trabalhar na loja / mudou: sai das sugestões de
// reativar sem apagar histórico. Reversível a qualquer momento no cadastro.

export const MOTIVOS_INATIVO = [
  { id: 'saiu-loja', nome: 'Saiu da loja' },
  { id: 'mudou', nome: 'Mudou' },
  { id: 'outro', nome: 'Outro' },
]

export const ROTULO_MOTIVO_INATIVO = Object.fromEntries(MOTIVOS_INATIVO.map(m => [m.id, m.nome]))

export function motivoInativoValido(motivo) {
  return MOTIVOS_INATIVO.some(m => m.id === motivo) ? motivo : 'outro'
}

export function ehClienteInativo(cliente) {
  return !!cliente?.inativo
}

/** Campos para gravar ao marcar/desmarcar. Preserva a data original se já inativo. */
export function camposInativo({ inativo, motivoInativo, inativoEm } = {}, agora = new Date().toISOString()) {
  if (!inativo) return { inativo: false, motivoInativo: null, inativoEm: null }
  return {
    inativo: true,
    motivoInativo: motivoInativoValido(motivoInativo),
    inativoEm: inativoEm || agora,
  }
}
