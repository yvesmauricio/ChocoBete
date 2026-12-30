// Captura global de erros: guarda os últimos 20 neste aparelho (localStorage),
// pra dar pra diagnosticar "quebrou no celular da Bete" sem depender de print.
// Nada sai do aparelho sozinho.
const CHAVE = 'chocobete_erros'
const MAX = 20

export function registrarErro(origem, mensagem) {
  try {
    const lista = lerErros()
    lista.unshift({ quando: new Date().toISOString(), origem, mensagem: String(mensagem || '').slice(0, 300) })
    localStorage.setItem(CHAVE, JSON.stringify(lista.slice(0, MAX)))
  } catch { /* sem localStorage, sem drama */ }
}

export function lerErros() {
  try { return JSON.parse(localStorage.getItem(CHAVE) || '[]') } catch { return [] }
}

export function limparErros() {
  try { localStorage.removeItem(CHAVE) } catch { /* sem localStorage, sem drama */ }
}

export function iniciarCapturaErros() {
  window.addEventListener('error', (e) => registrarErro('erro', e.message || e.error?.message))
  window.addEventListener('unhandledrejection', (e) => registrarErro('promessa', e.reason?.message || e.reason))
}
