<template>
  <!-- O SVG é gerado por etiquetasPdfCore.js (texto escapado) — mesmo motor da impressão. -->
  <div class="etq-prev" role="img" :aria-label="descricao" v-html="svg"></div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { montarSvgPreview } from '../composables/etiquetasPdfCore.js'
import { prepararImagensTemplate } from '../composables/etiquetasImagens.js'
import { gerarQrMatriz } from '../services/qrCodeService.js'

const props = defineProps({
  sabores: { type: Array, required: true },   // até 3 textos; o do meio é o destaque
  contato: { type: String, default: '' },
  estilo: { type: Object, default: null },
  modelo: { type: Object, default: null },    // folha (omitido = A5Q)
  template: { type: Object, default: null },  // template em uso (omitido = clássica sabor + contato)
  globais: { type: Object, default: () => ({}) },
  logo: { type: String, default: '' }         // data URL do logo da loja
})

const imagens = ref({})
watch(() => [props.logo, props.template], async ([logo, template], _, onCleanup) => {
  let vigente = true
  onCleanup(() => { vigente = false })
  try {
    const prontas = await prepararImagensTemplate(template, logo)
    if (vigente) imagens.value = prontas
  } catch (err) {
    console.error(err)
    if (vigente) imagens.value = {}
  }
}, { immediate: true, deep: true })

const svg = computed(() => montarSvgPreview(
  props.sabores, props.contato, props.estilo || undefined, props.modelo,
  props.template ? { template: props.template, globais: props.globais, imagens: imagens.value, qr: gerarQrMatriz } : {}
))
const descricao = computed(() => `Pré-visualização de etiquetas: ${props.sabores.slice(0, 3).join(', ')}`)
</script>

<style scoped>
.etq-prev {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 10px 8px;
  box-shadow: var(--shadow-sm);
  line-height: 0;
}
.etq-prev :deep(svg) { display: block; width: 100%; height: auto; }
</style>
