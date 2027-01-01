import { watch, onUnmounted, nextTick } from 'vue'
import { pushOverlayHistory, closeOverlayHistory } from './overlayHistory.js'

/**
 * Faz o botão/gesto "Voltar" do Android (ou do navegador) funcionar como o
 * botão voltar de uma tela sobreposta — sem a pessoa precisar alcançar o
 * botão na tela. É o mecanismo único de modais/folhas: BaseModal, PinDialog,
 * MenuAcoes, menu Mais e afins registram aqui, um registro por camada.
 *
 * Uso:
 *   useVoltarAndroid(telaAberta, () => { telaAberta.value = false })
 *   useVoltarAndroid(ref(true), () => emit('close')) // componente só existe aberto
 *
 *   aberto   → ref/computed booleano: true enquanto a tela está aberta.
 *   aoVoltar → chamado SÓ quando o "Voltar" do aparelho foi usado. Deve fazer
 *              o mesmo que o botão voltar da tela faz.
 *
 * Se a tela fechar por outro caminho (botão dela, salvar, tocar fora), o
 * registro é liberado na hora, sem chamar aoVoltar e sem mexer no histórico
 * (ver overlayHistory.js) — o próximo "Voltar" não é engolido por uma tela
 * que já fechou, nem fecha duas coisas de uma vez.
 *
 * Se aoVoltar NÃO fechar a tela — confirmação de descarte aberta por cima,
 * passo interno de um modal/wizard, fechamento vetado — o registro é
 * rearmado na mesma posição da pilha (abaixo do que abriu por cima), para o
 * próximo "Voltar" tentar de novo nesta tela, e não navegar por baixo dela.
 */
export function useVoltarAndroid(aberto, aoVoltar) {
  let atual = null // { token, porCodigo }
  let desmontado = false

  function registrar(posicao) {
    const entrada = { token: null, porCodigo: false }
    entrada.token = pushOverlayHistory((info) => {
      if (atual === entrada) atual = null
      if (entrada.porCodigo) return // fechada pelo código: nada a fazer
      aoVoltar?.()
      // Continua aberta depois do "Voltar"? Rearma na mesma posição. O
      // nextTick espera o pai reagir (fechar/desmontar) antes de decidir;
      // um segundo "Voltar" só chega num próximo evento, já rearmado.
      nextTick(() => {
        if (desmontado || atual || !aberto.value) return
        registrar(info?.posicao)
      })
    }, { posicao })
    atual = entrada
  }

  function liberar() {
    if (!atual) return
    const entrada = atual
    atual = null
    entrada.porCodigo = true
    closeOverlayHistory(entrada.token)
  }

  // flush 'sync': libera o registro no mesmo instante em que a tela fecha,
  // mesmo que o componente seja desmontado logo em seguida (ex.: emit('fechar')).
  watch(aberto, (v) => {
    if (v && !atual) registrar()
    else if (!v && atual) liberar()
  }, { flush: 'sync', immediate: true })

  onUnmounted(() => {
    desmontado = true
    liberar()
  })
}
