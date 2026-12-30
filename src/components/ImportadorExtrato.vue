<template>
  <ImportadorBase
    bankKey="pagbank"
    bankLabel="PagBank"
    :contas="contasPagbank"
    v-model:contaId="contaSelecionadaId"
    :loading="importando"
    :fileName="arquivoNome"
    :resultado="resultadoImportacao"
    @file-change="onFileChange"
    @desfazer="onDesfazer"
  >


  </ImportadorBase>
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { useStore } from '../store.js'
import { useConfirm } from '../composables/useConfirm.js'
import { R$, processarCsv, parseValorBr, parseDataBr, detectarColunasExtrato, lerArquivoComoTexto } from '../utils.js'
import ImportadorBase from './ImportadorBase.vue'

const confirmar = useConfirm()

const s = useStore()
const importando = ref(false)
const arquivoNome = ref('')
const resultadoImportacao = ref(null)
const contaSelecionadaId = ref('')

const contasPagbank = computed(() => s.getContasFinanceirasPorBanco('pagbank'))

watch(contasPagbank, (contas) => {
  if (!contaSelecionadaId.value && contas.length === 1) {
    contaSelecionadaId.value = contas[0].id
  }
}, { immediate: true })

function extrairLancamentos(linhas, colunas) {
  return linhas.flatMap((linha) => {
    const data = parseDataBr(linha[colunas.data])
    const tipo = String(linha[colunas.tipo] || '').trim()
    const descricao = String(linha[colunas.descricao] || '').trim()
    const valor = parseValorBr(linha[colunas.valor])

    if (!data || !descricao || !tipo) return []
    return [{ data, tipo, descricao, valor }]
  })
}

async function onFileChange(event) {
  const arquivo = event.target.files?.[0]
  event.target.value = ''
  if (!arquivo) return
  if (!contaSelecionadaId.value) {
    s.notify('Selecione a conta PagBank antes de importar o extrato.', 'warning')
    return
  }

  arquivoNome.value = arquivo.name
  importando.value = true

  try {
    const texto = await lerArquivoComoTexto(arquivo)
    const linhas = processarCsv(texto)

    // Salvar conteúdo do CSV em cache para re-importação
    localStorage.setItem('pagbank_csv_cache', texto)
    localStorage.setItem('pagbank_csv_nome', arquivo.name)
    localStorage.setItem('pagbank_csv_data', new Date().toISOString())
    
    const primeiraLinha = linhas.find(linha => Object.values(linha || {}).some(Boolean)) || {}
    const colunas = detectarColunasExtrato(primeiraLinha)

    if (!colunas.data || !colunas.tipo || !colunas.descricao || !colunas.valor) {
      throw new Error('Nao encontrei as colunas DATA, TIPO, DESCRICAO e VALOR no CSV do PagBank.')
    }

    const lancamentos = extrairLancamentos(linhas, colunas).map(item => ({
      ...item,
      banco: 'pagbank',
      conta_id: contaSelecionadaId.value
    }))
    const resumo = await s.importarLancamentosFinanceiros(lancamentos)
    resultadoImportacao.value = resumo

    if (!resumo.validos) {
      s.notify('Nenhum lancamento valido foi encontrado nesse arquivo.', 'warning')
      return
    }

    if (resumo.gemeasNaoImportadas) {
      s.notify(`${resumo.gemeasNaoImportadas} possível(is) gêmea(s) ficou(aram) de fora, como você escolheu.`, 'warning')
      if (resumo.importadosCount === 0) return
    }
    if (resumo.importadosCount === 0) {
      s.notify('Os lancamentos desse extrato ja estavam registrados.', 'warning')
      return
    }

    s.notify(`Extrato importado com ${resumo.importadosCount} lancamento(s)!`)
  } catch (error) {
    console.error(error)
    resultadoImportacao.value = null
    s.notify(error?.message || 'Nao foi possivel importar o extrato.', 'error')
  } finally {
    importando.value = false
  }
}

async function onDesfazer() {
  const ok = await confirmar.ask(
    'Isso remove os lançamentos que acabaram de ser importados neste extrato. Deseja continuar?',
    { title: 'Desfazer importação', icon: 'fas fa-rotate-left', confirmLabel: 'Desfazer', type: 'danger' }
  )
  if (!ok) return
  const sucesso = await s.desfazerUltimaImportacao()
  if (sucesso) {
    resultadoImportacao.value = null
    arquivoNome.value = ''
  }
}
</script>

