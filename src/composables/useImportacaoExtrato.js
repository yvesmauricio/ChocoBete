import { ref } from 'vue'
import { useStore } from '../store.js'
import { resumirPreviaImportacao } from '../modules/previaImportacao.js'

// Fluxo comum dos três importadores de extrato (PagBank, Itaú, BB):
// ler o arquivo → mostrar a prévia resumida → só gravar após confirmar
// (auditoria UX rodada 2, item 14). A leitura/parse de cada banco continua
// no componente dele; aqui ficam prévia, confirmação e resultado.
// Desfazer NÃO mora aqui: fica na aba Importar (TabFinanceiro), para não
// sumir ao trocar de banco — o lote vive em s.ultimaImportacao.
export function useImportacaoExtrato({ bancoLabel, contas, contaSelecionadaId }) {
  const s = useStore()
  const importando = ref(false)
  const arquivoNome = ref('')
  const resultadoImportacao = ref(null)
  const previa = ref(null)
  let lancamentosPendentes = []

  // Guarda os lançamentos lidos e monta a prévia. Nada é gravado aqui.
  function prepararPrevia(lancamentos, nomeArquivo) {
    arquivoNome.value = nomeArquivo || ''
    resultadoImportacao.value = null
    lancamentosPendentes = Array.isArray(lancamentos) ? lancamentos : []
    const conta = (contas.value || []).find(c => c.id === contaSelecionadaId.value) || null
    previa.value = resumirPreviaImportacao(lancamentosPendentes, conta, bancoLabel)
    return previa.value.qtd > 0
  }

  function cancelarPrevia() {
    previa.value = null
    lancamentosPendentes = []
    arquivoNome.value = ''
    s.notify('Importação cancelada — nada foi gravado.', 'warning')
  }

  async function confirmarPrevia() {
    if (!previa.value || importando.value) return null
    importando.value = true
    try {
      const resumo = await s.importarLancamentosFinanceiros(lancamentosPendentes)
      previa.value = null
      lancamentosPendentes = []
      resultadoImportacao.value = resumo.cancelado ? null : resumo
      if (resumo.cancelado) {
        // Saída neutra no diálogo das gêmeas: nada deste extrato foi gravado.
        s.notify('Importação cancelada — nada foi importado.', 'warning')
        return resumo
      }
      if (!resumo.validos) {
        s.notify('Nenhum lançamento válido foi encontrado nesse arquivo.', 'warning')
        return resumo
      }
      if (resumo.gemeasNaoImportadas) {
        s.notify(`${resumo.gemeasNaoImportadas} possível(is) gêmea(s) ficou(aram) de fora, como você escolheu.`, 'warning')
        if (resumo.importadosCount === 0) return resumo
      }
      if (resumo.importadosCount === 0) {
        s.notify('Os lançamentos desse extrato já estavam registrados.', 'warning')
        return resumo
      }
      s.notify(`${bancoLabel}: ${resumo.importadosCount} lançamento(s) importado(s)!`)
      return resumo
    } catch (error) {
      console.error(error)
      resultadoImportacao.value = null
      s.notify(error?.message || 'Não foi possível importar o extrato.', 'error')
      return null
    } finally {
      importando.value = false
    }
  }

  return { importando, arquivoNome, resultadoImportacao, previa, prepararPrevia, cancelarPrevia, confirmarPrevia }
}
