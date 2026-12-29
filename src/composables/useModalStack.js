import { ref } from 'vue'
import { pushOverlayHistory, closeOverlayHistory } from './overlayHistory.js'

/**
 * Gerencia uma pilha de modais com suporte ao botão Voltar do navegador.
 *
 * Uso:
 *   const { modal, abrirModal, fecharModal } = useModalStack()
 *
 *   abrirModal('receita')   → abre o modal "receita" (empilha histórico)
 *   fecharModal()           → fecha o modal atual e volta ao anterior
 *   fecharTudo()            → esvazia a pilha de uma vez
 */
export function useModalStack(initialValue = null) {
  const modal = ref(initialValue)
  const stack = [] // [{ token, previous }]

  // guarda (opcional): { segurar(), aoSegurar() }. Se segurar() for true, o "Voltar"
  // do aparelho não fecha o modal. fecharModal() sempre fecha.
  function abrirModal(next, guarda) {
    const previous = modal.value
    const entrada = { token: null, porCodigo: false }

    entrada.restaurar = () => {
      const i = stack.indexOf(entrada)
      if (i >= 0) stack.splice(i, 1)
      modal.value = previous
    }
    const aoVoltar = () => {
      if (!entrada.porCodigo && guarda?.segurar()) {
        // Rearma depois que o tratamento do popstate terminar
        setTimeout(() => {
          if (!stack.includes(entrada)) return
          entrada.token = pushOverlayHistory(aoVoltar)
          guarda.aoSegurar()
        })
        return
      }
      entrada.restaurar()
    }

    entrada.token = pushOverlayHistory(aoVoltar)
    stack.push(entrada)
    modal.value = next
  }

  function fecharModal() {
    const current = stack.at(-1)
    if (!current) {
      modal.value = null
      return
    }
    current.porCodigo = true
    closeOverlayHistory(current.token, current.restaurar)
  }

  function fecharTudo() {
    while (stack.length) fecharModal()
  }

  return { modal, abrirModal, fecharModal, fecharTudo }
}
