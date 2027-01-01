// Comparação de conta Google (pura, testável): a conta conectada é
// diferente da última usada de propósito neste aparelho?
// É a trava contra conectar sem querer em outra conta com backup velho
// e sobrescrever os dados certos.

/**
 * Devolve { atual, ultima } (e-mails) se divergirem, ou null
 * (igual, sem referência ou sem e-mail legível).
 */
export function compararContaGoogle(contaAtual, ultimaConta) {
  const atual = String(contaAtual?.email || '').trim().toLowerCase()
  const ultima = String(ultimaConta?.email || '').trim().toLowerCase()
  if (!atual || !ultima || atual === ultima) return null
  return { atual: contaAtual.email, ultima: ultimaConta.email }
}
