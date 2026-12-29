// Proteção de formulários de cadastro (Insumos e Receitas):
// alterações não salvas, "Voltar" do aparelho e aviso de campo obrigatório vazio.
import { ref, computed, nextTick } from 'vue'
import { useConfirm } from './useConfirm.js'

// Fechar o diálogo de confirmação mexe no histórico de forma assíncrona
export function historicoAssentar() {
  return new Promise(resolve => {
    const fim = () => {
      clearTimeout(timer)
      window.removeEventListener('popstate', fim)
      resolve()
    }
    const timer = setTimeout(fim, 300)
    window.addEventListener('popstate', fim)
  })
}

/**
 * aberto : () => true enquanto o formulário está na tela
 * estado : () => tudo o que, se mudar, conta como alteração
 * fechar : fecha o formulário sem perguntar
 * camada : () => função que fecha o que está por cima do formulário, ou null
 *
 * Uso: abrirModal('nome', guarda) e, logo depois, marcarInicial().
 */
export function useFormProtegido({ aberto, estado, fechar, camada = () => null }) {
  const confirm = useConfirm()
  const inicial = ref(null)
  const erro = ref(false)
  const tremer = ref(false)
  let perguntando = false
  let abertura = 0

  const foiAlterado = computed(() =>
    aberto() && inicial.value !== null && JSON.stringify(estado()) !== inicial.value
  )

  // Espera os observadores do formulário preencherem os campos automáticos
  async function marcarInicial() {
    const atual = ++abertura
    inicial.value = null
    limparErro()
    await nextTick()
    if (atual === abertura) inicial.value = JSON.stringify(estado())
  }

  async function podeDescartar() {
    if (!foiAlterado.value) return true
    if (perguntando) return false
    perguntando = true
    const ok = await confirm.ask('Descartar alterações não salvas?')
    await historicoAssentar()
    perguntando = false
    return ok
  }

  async function fecharProtegido() {
    if (await podeDescartar()) fechar()
  }

  const guarda = {
    segurar: () => !!camada() || foiAlterado.value,
    aoSegurar: () => {
      const fecharCamada = camada()
      if (fecharCamada) fecharCamada()
      else fecharProtegido()
    },
  }

  function limparErro() {
    erro.value = false
    tremer.value = false
  }

  async function avisarCampo(id) {
    tremer.value = false
    await nextTick()
    const campo = document.getElementById(id)
    if (!campo) return
    campo.scrollIntoView({ behavior: 'smooth', block: 'center' })
    campo.focus({ preventScroll: true })
    erro.value = true
    tremer.value = true
  }

  return { foiAlterado, marcarInicial, podeDescartar, fecharProtegido, guarda, erro, tremer, limparErro, avisarCampo }
}
