<template>
  <ImportadorBase
    bankKey="pagbank"
    bankLabel="PagBank"
    :contas="contasPagbank"
    v-model:contaId="contaSelecionadaId"
    :loading="importando"
    :fileName="arquivoNome"
    :resultado="resultadoImportacao"
    :previa="previa"
    @file-change="onFileChange"
    @confirmar-previa="confirmarPrevia"
    @cancelar-previa="cancelarPrevia"
    @classificar-agora="$emit('classificar-agora')"
  >


  </ImportadorBase>
</template>

<script setup>
import { ref, watch, computed } from 'vue'
import { useStore } from '../store.js'
import { processarCsv, parseValorBr, parseDataBr, detectarColunasExtrato, lerArquivoComoTexto } from '../utils.js'
import { useImportacaoExtrato } from '../composables/useImportacaoExtrato.js'
import ImportadorBase from './ImportadorBase.vue'

defineEmits(['classificar-agora'])

const s = useStore()
const contaSelecionadaId = ref('')
const contasPagbank = computed(() => s.getContasFinanceirasPorBanco('pagbank'))
const { importando, arquivoNome, resultadoImportacao, previa, prepararPrevia, cancelarPrevia, confirmarPrevia } =
  useImportacaoExtrato({ bancoLabel: 'PagBank', contas: contasPagbank, contaSelecionadaId })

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
    // Prévia resumida primeiro: só grava quando confirmar (confirmarPrevia).
    if (!prepararPrevia(lancamentos, arquivo.name)) {
      s.notify('Nenhum lancamento valido foi encontrado nesse arquivo.', 'warning')
    }
  } catch (error) {
    console.error(error)
    resultadoImportacao.value = null
    s.notify(error?.message || 'Nao foi possivel importar o extrato.', 'error')
  } finally {
    importando.value = false
  }
}
</script>

