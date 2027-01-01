<template>
  <ImportadorBase
    bankKey="bb"
    bankLabel="Banco do Brasil"
    :contas="contasBb"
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
import { computed, ref, watch } from 'vue'
import { useStore } from '../store.js'
import { normalizar, parseValorBr, processarCsv, parseDataBr, detectarColunasExtrato, lerArquivoComoTexto } from '../utils.js'
import { useImportacaoExtrato } from '../composables/useImportacaoExtrato.js'
import ImportadorBase from './ImportadorBase.vue'

defineEmits(['classificar-agora'])

const s = useStore()
const contaSelecionadaId = ref('')
const contasBb = computed(() => s.getContasFinanceirasPorBanco('bb'))
const { importando, arquivoNome, resultadoImportacao, previa, prepararPrevia, cancelarPrevia, confirmarPrevia } =
  useImportacaoExtrato({ bancoLabel: 'Banco do Brasil', contas: contasBb, contaSelecionadaId })

watch(contasBb, (contas) => {
  if (!contaSelecionadaId.value && contas.length === 1) {
    contaSelecionadaId.value = contas[0].id
  }
}, { immediate: true })

function mapearTipoBb(lancamento, tipoLancamento, valor) {
  const base = normalizar(`${lancamento} ${tipoLancamento}`)
  if (base.includes('pix recebido') || base.includes('pix-recebido qr code')) return 'PIX recebido'
  if (base.includes('pix enviado')) return 'PIX enviado'
  if (base.includes('transferencia recebida')) return 'PIX recebido'
  if (base.includes('compra com cartao')) return 'Cartão de Débito'
  if (base.includes('pagto cartao credito')) return 'Pagamento Cartão de Crédito'
  if (base.includes('telefone pre pago')) return 'Recarga de Celular'
  return valor >= 0 ? 'PIX recebido' : 'PIX enviado'
}

function extrairLancamentos(linhas, colunas) {
  return linhas.flatMap((linha) => {
    const data = parseDataBr(linha[colunas.data])
    const lancamento = String(linha[colunas.lancamento] || '').trim()
    const detalhes = String(linha[colunas.detalhes] || '').trim()
    const valor = parseValorBr(linha[colunas.valor])
    const tipoLancamento = String(linha[colunas.tipoLancamento] || '').trim()

    if (!data || !lancamento) return []

    const lancamentoNorm = normalizar(lancamento)
    if (
      lancamentoNorm.includes('saldo do dia') ||
      lancamentoNorm.includes('saldo anterior') ||
      lancamentoNorm === 's a l d o'
    ) return []

    return [{
      data,
      tipo: mapearTipoBb(lancamento, tipoLancamento, valor),
      descricao: detalhes || lancamento,
      valor,
      banco: 'bb',
      conta_id: contaSelecionadaId.value
    }]
  })
}

async function onFileChange(event) {
  const arquivo = event.target.files?.[0]
  event.target.value = ''
  if (!arquivo) return
  if (!contaSelecionadaId.value) {
    s.notify('Selecione a conta do Banco do Brasil antes de importar o extrato.', 'warning')
    return
  }

  importando.value = true
  resultadoImportacao.value = null

  try {
    const texto = await lerArquivoComoTexto(arquivo)
    const linhas = processarCsv(texto)
    const primeiraLinha = linhas.find(linha => Object.values(linha || {}).some(Boolean)) || {}
    const colunas = detectarColunasExtrato(primeiraLinha)

    if (!colunas.data || !colunas.valor) {
      throw new Error('Nao encontrei as colunas principais no CSV do Banco do Brasil.')
    }

    const lancamentos = extrairLancamentos(linhas, colunas)
    // Prévia resumida primeiro: só grava quando confirmar (confirmarPrevia).
    if (!prepararPrevia(lancamentos, arquivo.name)) {
      s.notify('Nenhum lancamento valido foi encontrado nesse arquivo.', 'warning')
    }
  } catch (error) {
    console.error(error)
    resultadoImportacao.value = null
    s.notify(error?.message || 'Nao foi possivel importar o extrato do Banco do Brasil.', 'error')
  } finally {
    importando.value = false
  }
}
</script>
