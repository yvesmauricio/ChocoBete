// Domínio público onde o servidor (D1) serve o cardápio do cliente.
// VITE_DOMINIO_PUBLICO é o nome atual; VITE_GH_DOMINIO só continua aceito
// como reserva de transição para o build já configurado no Cloudflare —
// a publicação pelo GitHub foi removida e nenhum outro VITE_GH_* é lido.
export function dominioPublico() {
  const env = import.meta.env || {}
  return String(env.VITE_DOMINIO_PUBLICO || env.VITE_GH_DOMINIO || '').trim().replace(/\/+$/, '')
}

/** Base das chamadas ao servidor: vazia em dev (proxy do Vite) e na própria origem. */
export function baseServidor() {
  return import.meta.env?.DEV ? '' : dominioPublico()
}
