<template>
  <div class="tab-hdr tela-hdr" :class="{ 'tela-hdr--solo': !$slots.default }">
    <div class="tab-hdr-top">
      <button v-if="voltar" type="button" class="tela-voltar" title="Voltar" aria-label="Voltar" @click="aoClicarVoltar">
        <i class="fas fa-arrow-left" aria-hidden="true"></i>
      </button>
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
// Ao rolar, o cabeçalho fixo encolhe e ganha divisória (.main--rolando).
import { useStore } from '../store.js'
import CabecalhoAcoes from './CabecalhoAcoes.vue'

const props = defineProps({
  titulo: { type: String, required: true },
  voltar: { type: Boolean, default: false },
  aoVoltar: { type: Function, default: null },
  semAcoesGlobais: { type: Boolean, default: false },
})
const s = useStore()

function aoClicarVoltar() {
  if (props.aoVoltar) return props.aoVoltar()
  s.voltar()
}
</script>

<style scoped>
.tela-hdr--solo .tab-hdr-top { margin-bottom: 0; }
.tela-titulo-txt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tela-voltar {
  display: grid; place-items: center; flex-shrink: 0;
  width: 44px; height: 44px; margin: -4px 0 -4px -10px;
  border: 0; border-radius: 50%; background: transparent;
  color: var(--ink); font-size: var(--fs-xl); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.tela-voltar:active { background: var(--accent-soft); transform: scale(.92); }
.tela-voltar:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.tab-actions { flex-shrink: 0; }
</style>
