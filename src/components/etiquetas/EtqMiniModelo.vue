<template>
  <svg class="emm" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="rotulo">
    <!-- contorno da etiqueta -->
    <ellipse v-if="redonda" :cx="W / 2" :cy="H / 2" :rx="W / 2 - sw" :ry="H / 2 - sw" class="emm-caixa" :stroke-width="sw" />
    <rect v-else :x="sw" :y="sw" :width="W - 2 * sw" :height="H - 2 * sw" :rx="Math.min(W, H) * 0.08" class="emm-caixa" :stroke-width="sw" />

    <template v-for="(f, i) in formas" :key="i">
      <rect v-if="f.k === 'barra'" :x="f.x" :y="f.y" :width="f.w" :height="f.h" :rx="f.h / 2" class="emm-barra" />
      <rect v-else-if="f.k === 'imagem'" :x="f.x" :y="f.y" :width="f.w" :height="f.h" :rx="sw" class="emm-imagem" />
      <g v-else-if="f.k === 'qr'">
        <rect :x="f.x" :y="f.y" :width="f.w" :height="f.h" class="emm-qr" :stroke-width="sw * 0.7" />
        <rect :x="f.x + f.w * .14" :y="f.y + f.h * .14" :width="f.w * .26" :height="f.h * .26" class="emm-barra" />
        <rect :x="f.x + f.w * .6" :y="f.y + f.h * .14" :width="f.w * .26" :height="f.h * .26" class="emm-barra" />
        <rect :x="f.x + f.w * .14" :y="f.y + f.h * .6" :width="f.w * .26" :height="f.h * .26" class="emm-barra" />
      </g>
      <line v-else-if="f.k === 'linha'" :x1="f.x" :y1="f.y" :x2="f.x + f.w" :y2="f.y + f.h" class="emm-linha" :stroke-width="sw * 1.2" />
      <ellipse v-else-if="f.k === 'circulo'" :cx="f.x + f.w / 2" :cy="f.y + f.h / 2" :rx="f.w / 2" :ry="f.h / 2" class="emm-forma" :stroke-width="sw * 0.8" />
      <rect v-else :x="f.x" :y="f.y" :width="f.w" :height="f.h" class="emm-forma" :stroke-width="sw * 0.8" />
    </template>
  </svg>
</template>

<script setup>
// Mini-esquema do modelo: mostra a DISPOSIÇÃO dos blocos (empilhados, em grade, um só),
// desenhado a partir dos blocos reais do modelo e da proporção da etiqueta da folha em uso.
import { computed } from 'vue'

const props = defineProps({
  template: { type: Object, required: true },
  folha: { type: Object, default: null },   // modelo de folha (usa folha.etiqueta e folha.forma)
})

const redonda = computed(() => props.folha?.forma === 'circulo')
const dim = computed(() => {
  const e = props.folha?.etiqueta
  const w = Number(e?.w) > 0 ? Number(e.w) : 60
  const h = redonda.value ? w : Number(e?.h) > 0 ? Number(e.h) : 30
  return { w, h }
})
const W = computed(() => dim.value.w)
const H = computed(() => dim.value.h)
const sw = computed(() => Math.max(W.value, H.value) / 70)

const blocos = computed(() => (props.template?.blocos || []).filter(b => b.visivel !== false))
const rotulo = computed(() => {
  const n = blocos.value.length
  return `${props.template?.layout === 'livre' ? 'Layout livre' : 'Blocos empilhados'}: ${n} bloco${n === 1 ? '' : 's'}`
})

const formas = computed(() => {
  const w0 = W.value, h0 = H.value
  const out = []
  if (props.template?.layout === 'livre') {
    for (const b of blocos.value) {
      const w = Math.max(Number(b.w) || 0, 0.8), h = Math.max(Math.abs(Number(b.h)) || 0, 0.8)
      const x = Number(b.x) || 0, y = Number(b.y) || 0
      if (b.tipo === 'texto') {
        const bh = Math.min(h, Math.max(h0 * 0.07, Math.min(h * 0.5, h0 * 0.18)))
        const bw = w * 0.8
        const dx = b.alinha === 'left' ? 0 : b.alinha === 'right' ? w - bw : (w - bw) / 2
        out.push({ k: 'barra', x: x + dx, y: y + (h - bh) / 2, w: bw, h: bh })
      } else if (b.tipo === 'imagem') out.push({ k: 'imagem', x, y, w, h })
      else if (b.tipo === 'qr') out.push({ k: 'qr', x, y, w, h })
      else if (b.tipo === 'linha') out.push({ k: 'linha', x, y, w: Number(b.w) || 0, h: Number(b.h) || 0 })
      else if (b.tipo === 'circulo') out.push({ k: 'circulo', x, y, w, h })
      else out.push({ k: 'retangulo', x, y, w, h })
    }
    return out
  }
  // Pilha: textos empilhados e centralizados; a altura de cada barra segue o tamanho da fonte
  const textos = blocos.value.filter(b => b.tipo === 'texto').slice(0, 5)
  if (!textos.length) return out
  const pesos = textos.map(b => Math.max(3, Number(b.tam) || 8))
  const soma = pesos.reduce((t, p) => t + p, 0)
  const area = h0 * 0.62
  const gap = textos.length > 1 ? h0 * 0.07 : 0
  const util = area - gap * (textos.length - 1)
  let y = (h0 - area) / 2
  textos.forEach((b, i) => {
    const bh = Math.max(h0 * 0.07, (util * pesos[i]) / soma * 0.7)
    const bw = w0 * (i === 0 ? 0.62 : 0.46)
    out.push({ k: 'barra', x: (w0 - bw) / 2, y: y + ((util * pesos[i]) / soma - bh) / 2, w: bw, h: bh })
    y += (util * pesos[i]) / soma + gap
  })
  return out
})
</script>

<style scoped>
.emm { display: block; width: 100%; height: 100%; }
.emm-caixa { fill: var(--surface); stroke: #D8CBC2; }
.emm-barra { fill: var(--ink); opacity: .78; }
.emm-imagem { fill: var(--rose-border); }
.emm-qr { fill: var(--surface); stroke: var(--ink); }
.emm-linha { stroke: var(--accent); stroke-linecap: round; }
.emm-forma { fill: none; stroke: var(--accent); }
</style>
