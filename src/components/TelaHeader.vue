<template>
  <div class="tab-hdr tela-hdr" :class="{ 'tela-hdr--solo': !$slots.default }">
    <div class="tab-hdr-top">
      <button v-if="voltar" type="button" class="tela-voltar" title="Voltar" aria-label="Voltar" @click="aoClicarVoltar">
        <i class="fas fa-arrow-left" aria-hidden="true"></i>
      </button>
      <div class="tela-tit">
        <p v-if="contexto" class="tela-eyebrow">{{ contexto }}</p>
        <h2 class="tab-title">
          <i v-if="icone" :class="icone" aria-hidden="true"></i>
          <span class="tela-titulo-txt">{{ titulo }}</span>
        </h2>
        <p v-if="subtitulo" class="tela-sub">{{ subtitulo }}</p>
      </div>
      <div v-if="$slots.acoes" class="tab-actions"><slot name="acoes" /></div>
    </div>
    <slot />
  </div>
</template>

<script setup>
// Cabeçalho único das telas do Admin.
//   voltar    → mostra a seta (use em toda tela secundária; as 5 da barra de baixo ficam sem)
//   aoVoltar  → ação própria; sem ela, desfaz um passo do histórico de navegação (ou vai ao Painel)
//   slot acoes → botões à direita;  slot padrão → faixa extra abaixo do título (abas, busca…)
import { useStore } from '../store.js'

const props = defineProps({
  titulo: { type: String, required: true },
  icone: { type: String, default: '' },
  subtitulo: { type: String, default: '' },
  contexto: { type: String, default: '' },   // rótulo pequeno acima do título (ex.: "Cadastros")
  voltar: { type: Boolean, default: false },
  aoVoltar: { type: Function, default: null },
})
const s = useStore()

function aoClicarVoltar() {
  if (props.aoVoltar) return props.aoVoltar()
  s.voltar()
}
</script>

<style scoped>
.tela-hdr--solo .tab-hdr-top { margin-bottom: 0; }
.tela-tit { flex: 1; min-width: 0; }
.tela-tit .tab-title { min-width: 0; }
.tela-titulo-txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tela-sub { margin: 3px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.tela-voltar {
  display: grid; place-items: center; flex-shrink: 0;
  width: 44px; height: 44px; margin: -4px 0 -4px -8px;
  border: 0; border-radius: 50%; background: transparent;
  color: var(--ink); font-size: var(--fs-xl); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.tela-voltar:active { background: var(--accent-soft); transform: scale(.92); }
.tela-voltar:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.tab-actions { flex-shrink: 0; }
</style>
