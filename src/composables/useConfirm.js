import { reactive } from 'vue'
import { pushOverlayHistory, closeOverlayHistory } from './overlayHistory.js'

const state = reactive({
  visible: false,
  title: '',
  message: '',
  icon: 'fas fa-exclamation-circle',
  type: 'danger',          // 'danger' | 'warning' | 'primary'
  confirmLabel: 'Confirmar',
  cancelLabel: 'Cancelar',
  alternativaLabel: '',    // diálogo de ESCOLHA: segunda opção substantiva
  campoData: null,         // { rotulo, valor, max }: campo de data opcional
  resolve: null,
  historyToken: null
})

export function useConfirm() {
  // Confirmação comum resolve true/false. Diálogo de ESCOLHA (opts.alternativaLabel)
  // resolve true (confirmLabel), 'alternativa' (alternativaLabel) ou false —
  // e false é a saída NEUTRA (cancelLabel, tocar fora ou voltar do Android):
  // quem chama não grava nada nesse caso.
  function ask(message, opts = {}) {
    return new Promise(resolve => {
      state.visible     = true
      state.title       = opts.title        || 'Tem certeza?'
      state.message     = message
      state.icon        = opts.icon         || 'fas fa-exclamation-circle'
      state.type        = opts.type         || 'danger'
      state.confirmLabel = opts.confirmLabel || 'Confirmar'
      state.cancelLabel  = opts.cancelLabel  || 'Cancelar'
      state.alternativaLabel = opts.alternativaLabel || ''
      state.campoData   = opts.campoData    || null
      state.resolve     = resolve
      state.historyToken = pushOverlayHistory(() => {
        state.historyToken = null
        respond(false, { fromHistory: true })
      })
    })
  }

  function respond(result, opts = {}) {
    const token = state.historyToken
    state.historyToken = null
    state.visible = false
    const res = state.resolve
    state.resolve = null

    if (token && !opts.fromHistory) {
      closeOverlayHistory(token)
    }

    if (res) res(result)
  }

  return { state, ask, respond }
}
