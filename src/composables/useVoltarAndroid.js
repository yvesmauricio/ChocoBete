import { watch, onUnmounted } from 'vue'
import { pushOverlayHistory, closeOverlayHistory } from './overlayHistory.js'

/**
 * Faz o botão/gesto "Voltar" do Android (ou do navegador) funcionar como o
 * botão voltar de uma tela sobreposta — sem a pessoa precisar alcançar o
 * botão na tela.
 *
 * Uso:
 *   useVoltarAndroid(telaAberta, () => { telaAberta.value = false })
 *
 *   aberto  → ref/computed booleano: true enquanto a tela está aberta.
 *   aoVoltar → chamado SÓ quando o "Voltar" do aparelho foi usado. Deve fechar
 *              a tela de verdade (e fazer o mesmo que o botão voltar dela faz).
 *
 * Se a tela for fechada por outro caminho (botão da própria tela, "Editar"…),
 * a entrada de histórico é liberada sozinha, sem chamar aoVoltar — assim o
 * próximo "Voltar" do Android não é "engolido" por uma tela que já fechou.
 */
export function useVoltarAndroid(aberto, aoVoltar) {
  let atual = null // { token, porCodigo }

  function registrar() {
    const entrada = { token: null, porCodigo: false }
    entrada.token = pushOverlayHistory(() => {
      // O navegador já voltou no histórico; só falta fechar a tela.
      if (atual === entrada) atual = null
      if (entrada.porCodigo) return // fechada pelo código: nada a fazer
      aoVoltar?.()
    })
    atual = entrada
  }

  function liberar() {
    if (!atual) return
    const entrada = atual
    atual = null
    entrada.porCodigo = true
    closeOverlayHistory(entrada.token)
  }

  // flush 'sync': libera o histórico no mesmo instante em que a tela fecha,
  // mesmo que o componente seja desmontado logo em seguida (ex.: emit('fechar')).
  watch(aberto, (v) => {
    if (v && !atual) registrar()
    else if (!v && atual) liberar()
  }, { flush: 'sync', immediate: true })

  onUnmounted(liberar)
}
