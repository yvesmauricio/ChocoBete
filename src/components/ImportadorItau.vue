<template>
  <ImportadorBase
    bankKey="itau"
    bankLabel="Itaú"
    accept=".pdf,application/pdf"
    acceptLabel="PDF"
    :contas="contasItau"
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
import { ref, computed, watch } from 'vue'
import { useStore } from '../store.js'
import { parseValorBr, parseDataBr } from '../utils.js'
import { extrairTextoPdf } from '../services/pdfService.js'
import { useImportacaoExtrato } from '../composables/useImportacaoExtrato.js'
import ImportadorBase from './ImportadorBase.vue'

defineEmits(['classificar-agora'])

const s = useStore()
const contaSelecionadaId = ref('')
const contasItau = computed(() => s.getContasFinanceirasPorBanco('itau'))
const { importando, arquivoNome, resultadoImportacao, previa, prepararPrevia, cancelarPrevia, confirmarPrevia } =
  useImportacaoExtrato({ bancoLabel: 'Itaú', contas: contasItau, contaSelecionadaId })

watch(contasItau, (contas) => {
  if (!contaSelecionadaId.value && contas.length === 1) {
    contaSelecionadaId.value = contas[0].id
  }
}, { immediate: true })

// ── Parser do extrato Itaú ─────────────────────────────────────
// Formato: DD/MM/YYYY DESCRIÇÃO VALOR
// Valor pode ser negativo. Separador decimal: vírgula. Ex: -1.400,00 ou 39,42
const RX_LINHA = /(\d{2}\/\d{2}\/\d{4})\s+(.+?)\s*([-]?\d{1,3}(?:\.\d{3})*,\d{2})(?=\s|$)/g

// Mapeamento de prefixos Itaú → tipo compatível com o store
function mapearTipo(descricao, valor) {
  const d = descricao.toLowerCase()
  if (d.startsWith('pix transf') || d.startsWith('pix qrs')) {
    return valor >= 0 ? 'PIX recebido' : 'PIX enviado'
  }
  if (d.startsWith('rshop') || d.startsWith('debito')) return 'Cartão de Débito'
  if (d.startsWith('rend')) return 'Rendimento'
  if (d.startsWith('tar') || d.startsWith('tarifa')) return 'Tarifa bancária'
  if (d.startsWith('ted') || d.startsWith('doc')) return valor >= 0 ? 'PIX recebido' : 'PIX enviado'
  if (d.startsWith('cheque')) return 'Cheque'
  return valor >= 0 ? 'PIX recebido' : 'PIX enviado'
}

function parsearLinhasItau(texto) {
  // Normalizar texto: remover quebras desnecessárias, juntar texto extraído por página
  const normalizado = texto.replace(/\r?\n/g, ' ').replace(/\s{2,}/g, ' ')

  const lancamentos = []
  let match
  RX_LINHA.lastIndex = 0

  while ((match = RX_LINHA.exec(normalizado)) !== null) {
    const [, dataBr, descricao, valorStr] = match
    const descricaoLimpa = descricao.trim()

    // Ignorar linhas de saldo do dia e cabeçalho
    if (
      descricaoLimpa.toLowerCase().includes('saldo do dia') ||
      descricaoLimpa.toLowerCase().includes('saldo em conta') ||
      descricaoLimpa.toLowerCase().includes('limite da conta')
    ) continue

    const valor = parseValorBr(valorStr)
    if (!valor && valor !== 0) continue

    const data = parseDataBr(dataBr)
    const tipo = mapearTipo(descricaoLimpa, valor)

    lancamentos.push({
      data,
      descricao: descricaoLimpa.toUpperCase(),
      valor,
      tipo, // Use the mapped type
      banco: 'itau'
    })
  }

  return lancamentos
}

// ── Handler principal ───────────────────────────────────────────
async function onFileChange(event) {
  const arquivo = event.target.files?.[0]
  event.target.value = ''
  if (!arquivo) return
  if (!contaSelecionadaId.value) {
    s.notify('Selecione a conta Itaú antes de importar o extrato.', 'warning')
    return
  }

  importando.value = true
  resultadoImportacao.value = null

  try {
    s.notify('Lendo PDF do Itaú...', 'success', 4000)
    const texto = await extrairTextoPdf(arquivo)
    const lancamentos = parsearLinhasItau(texto).map(item => ({
      ...item,
      conta_id: contaSelecionadaId.value
    }))

    // Prévia resumida primeiro: só grava quando confirmar (confirmarPrevia).
    if (!prepararPrevia(lancamentos, arquivo.name)) {
      s.notify('Nenhum lançamento encontrado no PDF. Verifique se é o extrato conta corrente.', 'error')
    }
  } catch (error) {
    console.error(error)
    s.notify(error?.message || 'Erro ao ler o PDF do Itaú.', 'error')
  } finally {
    importando.value = false
  }
}
</script>
