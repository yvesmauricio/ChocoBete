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

// Erro de chunk: após publicar uma versão nova, o app antigo aberto pede um
// arquivo de tela com o nome (hash) antigo, que não existe mais no servidor.
// As mensagens variam por navegador; recarregar simples pode devolver a mesma
// casca antiga do service worker e repetir o erro (ver atualizacaoApp.js).
const PADRAO_ERRO_CHUNK = /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|chunkloaderror|loading chunk .+ failed/i

export function ehErroDeChunk(mensagem) {
  return PADRAO_ERRO_CHUNK.test(String(mensagem?.message || mensagem || ''))
}

export function iniciarCapturaErros() {
  window.addEventListener('error', (e) => registrarErro('erro', e.message || e.error?.message))
  window.addEventListener('unhandledrejection', (e) => registrarErro('promessa', e.reason?.message || e.reason))
}
