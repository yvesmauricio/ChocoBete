// Botão/gesto "Voltar" do Android (e do navegador) num app sem rotas.
//
// Mecanismo único: UMA entrada sentinela no histórico do navegador e uma
// pilha de overlays (modais, folhas, diálogos, passos de wizard) em memória.
//
//   - Abrir um overlay só empilha o callback aqui — nunca empurra outra
//     entrada no histórico. A sentinela é garantida uma vez e reusada.
//   - "Voltar" consome a sentinela: fecha SÓ o overlay do topo da pilha e
//     rearma a sentinela. Sem overlay, tenta o fallback de navegação (voltar
//     um passo de aba); se ele não tratar (já está no Painel), a sentinela
//     fica consumida e o próximo "Voltar" sai do app, como manda o Android.
//   - Fechar pelo código (botão da tela, salvar, tocar fora) só tira o
//     callback da pilha, na hora, sem history.back() assíncrono: nada de
//     popstate atrasado fechando a próxima tela, nem entradas órfãs que
//     engolem o próximo "Voltar" ou fecham duas coisas de uma vez.
//
// Quem usa: useVoltarAndroid (telas/folhas), useModalStack, useConfirm.

const overlayStack = [] // [{ token, onBack }] — topo = último

let listening = false
let sentinelaAtiva = false

// Callback registrado pelo App.vue para navegação de aba quando o "voltar"
// não corresponde ao fechamento de nenhum overlay.
let fallbackNavegacao = null // () => boolean

/**
 * Registra o fallback chamado quando o usuário aperta "Voltar" e não há
 * nenhum overlay para fechar. Deve retornar `true` se a navegação tratou o
 * evento (trocou de aba), ou `false` se não havia mais nada a fazer (deixa
 * o navegador seguir o curso normal, podendo sair do app).
 */
export function registrarFallbackNavegacao(fn) {
  fallbackNavegacao = fn
}

/**
 * Garante a entrada sentinela no histórico (no máximo uma). Chamar ao abrir
 * overlay e ao sair da aba inicial: sem ela, o "Voltar" sairia do app em
 * vez de fechar a tela / voltar um passo.
 */
export function garantirSentinelaVoltar() {
  if (sentinelaAtiva || typeof window === 'undefined') return
  window.history.pushState({ appSentinela: true }, '')
  sentinelaAtiva = true
}

function ensureListener() {
  if (listening || typeof window === 'undefined') return
  window.addEventListener('popstate', handlePopState)
  listening = true
}

function handlePopState() {
  sentinelaAtiva = false // a sentinela foi a entrada consumida

  const posicao = overlayStack.length - 1
  const entry = overlayStack.pop()
  if (entry) {
    // Fecha só o topo. `posicao` diz onde ele estava: se o fechamento for
    // vetado (confirmação de descarte, passo interno), quem chamou pode
    // re-registrar na mesma posição, abaixo do que abriu por cima.
    try {
      entry.onBack({ posicao })
    } finally {
      garantirSentinelaVoltar()
    }
    return
  }

  // Nenhum overlay aberto: tenta o fallback de navegação (um passo de aba).
  // Se tratou, rearma; se não, deixa o navegador sair do app no próximo.
  if (fallbackNavegacao?.()) garantirSentinelaVoltar()
}

/**
 * Registra um overlay aberto. `onBack({ posicao })` é chamado só quando o
 * "Voltar" do aparelho fecha este overlay. `opcoes.posicao` reinsere numa
 * posição da pilha (rearme após veto); sem ela, entra no topo.
 * Retorna o token para liberar com closeOverlayHistory.
 */
export function pushOverlayHistory(onBack, opcoes = {}) {
  ensureListener()
  const token = Symbol('overlay-history')
  const entry = { token, onBack }
  const posicao = opcoes.posicao
  if (Number.isInteger(posicao) && posicao >= 0 && posicao < overlayStack.length) {
    overlayStack.splice(posicao, 0, entry)
  } else {
    overlayStack.push(entry)
  }
  garantirSentinelaVoltar()
  return token
}

/**
 * Libera um overlay fechado pelo código: tira da pilha na hora, sem mexer
 * no histórico (a sentinela continua valendo pro próximo "Voltar") e sem
 * chamar o onBack. `fallback` roda sempre que informado — é o fechamento
 * visual de quem dependia do popstate (useModalStack restaurar a tela).
 */
export function closeOverlayHistory(token, fallback) {
  if (token) {
    const idx = overlayStack.findIndex(entry => entry.token === token)
    if (idx >= 0) overlayStack.splice(idx, 1)
  }
  fallback?.()
}

/**
 * Inicializa a proteção contra o botão "Voltar" fechar o app de primeira.
 * Chamar uma única vez no onMounted do App.vue.
 */
export function iniciarProtecaoBackButton() {
  ensureListener()
  garantirSentinelaVoltar()
}
