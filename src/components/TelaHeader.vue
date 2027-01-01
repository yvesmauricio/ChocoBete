<template>
  <div ref="hdrEl" class="tab-hdr tela-hdr" :class="{ 'tela-hdr--solo': !$slots.default }">
    <div class="tab-hdr-top">
      <BotaoVoltar v-if="voltar" @voltar="aoClicarVoltar" />
      <h2 class="tab-title tela-titulo-txt">{{ titulo }}</h2>
      <div v-if="$slots.acoes" class="tab-actions"><slot name="acoes" /></div>
      <CabecalhoAcoes v-if="!semAcoesGlobais" />
    </div>
    <slot />
  </div>
</template>

<script setup>
// Cabeçalho SaaS limpo das telas de trabalho:
//   esquerda → voltar nas telas secundárias; nas principais, nada —
//              o título começa na margem de 16px, alinhado ao conteúdo.
//              Logo/nome da empresa só no Painel (marca na entrada).
//   centro   → só o título, sans 22px semibold (.tab-title em main.css):
//              sem contexto/eyebrow, sem ícone ao lado, sem subtítulo.
//   direita  → no máximo ação essencial da tela (slot acoes) + sync
//              discreto (CabecalhoAcoes, só quando há pendência/erro);
//              perfil NÃO entra aqui (é atalho do Painel).
//   voltar   → mostra a seta (tela secundária; as da barra de baixo ficam sem)
//   aoVoltar → ação própria; sem ela, desfaz um passo do histórico (ou vai ao Painel)
//   semAcoesGlobais → telas embutidas/overlay (ex.: Clientes na Caderneta,
//                     Pedidos em tela cheia) não repetem o sync
//   slot padrão → segunda linha do cabeçalho (busca padrão, abas, chips…)
// Ao rolar, o cabeçalho fixo só ganha divisória (.main--rolando): a
// altura é constante, senão a barra se desloca no meio do gesto.
// A altura real vai pra --altura-cabecalho no elemento pai da tela:
// barra secundária fixa (filtros do Financeiro, abas do Cardápio)
// gruda ABAIXO do cabeçalho, nunca por cima dele.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useStore } from '../store.js'
import CabecalhoAcoes from './CabecalhoAcoes.vue'
import BotaoVoltar from './BotaoVoltar.vue'

const props = defineProps({
  titulo: { type: String, required: true },
  voltar: { type: Boolean, default: false },
  aoVoltar: { type: Function, default: null },
  semAcoesGlobais: { type: Boolean, default: false },
})
const s = useStore()
const hdrEl = ref(null)
let observador = null
onMounted(() => {
  const el = hdrEl.value
  if (!el || typeof ResizeObserver === 'undefined') return
  observador = new ResizeObserver(() => {
    const h = el.offsetHeight
    // Aba escondida (v-show) mede 0: não apaga a altura já conhecida.
    if (h > 0) el.parentElement?.style.setProperty('--altura-cabecalho', h + 'px')
  })
  observador.observe(el)
})
onBeforeUnmount(() => observador?.disconnect())

function aoClicarVoltar() {
  if (props.aoVoltar) return props.aoVoltar()
  s.voltar()
}
</script>

<style scoped>
.tela-hdr--solo .tab-hdr-top { margin-bottom: 0; }
.tela-titulo-txt { flex: 1; min-width: min-content; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
.tab-actions { flex-shrink: 0; }
</style>
