import { ref, onUnmounted } from 'vue'
import { pushOverlayHistory, closeOverlayHistory } from './overlayHistory.js'

/**
 * Gerencia uma pilha de modais com suporte ao botão Voltar do aparelho.
 *
 * Uso:
 *   const { modal, abrirModal, fecharModal } = useModalStack()
 *
 *   abrirModal('receita')   → abre o modal "receita" (empilha na pilha de overlays)
 *   fecharModal()           → fecha o modal atual e volta ao anterior, na hora
 *   fecharTudo()            → esvazia a pilha de uma vez
 *
 * Fechar pelo código é síncrono (overlayHistory não usa history.back()):
 * `modal` troca no mesmo instante, sem popstate atrasado fechando o próximo.
 */
export function useModalStack(initialValue = null) {
  const modal = ref(initialValue)
  const stack = [] // [{ token, restaurar }]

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
    const aoVoltar = (info) => {
      if (!entrada.porCodigo && guarda?.segurar()) {
        // Rearma na mesma posição (abaixo da confirmação que aoSegurar abre)
        // depois que o tratamento do popstate terminar.
        setTimeout(() => {
          if (!stack.includes(entrada)) return
          entrada.token = pushOverlayHistory(aoVoltar, { posicao: info?.posicao })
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

  // Aba desmontada (troca de perfil) com modal aberto: libera os registros
  // para o "Voltar" não ser consumido por um modal que não existe mais.
  onUnmounted(() => {
    for (const entrada of stack.splice(0)) {
      entrada.porCodigo = true
      closeOverlayHistory(entrada.token)
    }
  })

  return { modal, abrirModal, fecharModal, fecharTudo }
}
