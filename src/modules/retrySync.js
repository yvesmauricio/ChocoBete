// Retry do sync e da publicação automática do cardápio.
//
// O evento `online` do Android nem sempre chega (troca de rede, app em
// segundo plano, rede que volta "pela metade"): sem retry próprio, a fila
// offline só saía quando a pessoa ia em Dados e backup e sincronizava na
// mão. Estas regras puras decidem QUANDO tentar de novo; quem agenda os
// timers é a store.

/** Espera antes da próxima tentativa de sync (tentativa começa em 1). */
export function atrasoRetrySync(tentativa) {
  const atrasos = [3_000, 8_000, 20_000, 45_000, 60_000]
  const i = Math.min(Math.max(Number(tentativa) || 1, 1), atrasos.length) - 1
  return atrasos[i]
}

/** Espera antes de tentar publicar de novo depois de uma falha. */
export const ATRASO_RETRY_PUBLICACAO_MS = 60_000

/**
 * Publicação automática só com pendência persistida, internet de volta,
 * nenhuma publicação em andamento e fora do cooldown de uma falha
 * recente (senão cada sync de 30 s tentaria publicar e avisaria de novo).
 */
export function devePublicarAutomatico({
  pendente = false,
  online = true,
  emAndamento = false,
  agora = Date.now(),
  proximaTentativaEm = 0,
} = {}) {
  if (!pendente || !online || emAndamento) return false
  return agora >= (Number(proximaTentativaEm) || 0)
}
