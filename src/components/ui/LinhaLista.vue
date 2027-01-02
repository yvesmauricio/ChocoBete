<template>
  <SwipeRow :row-id="id" :titulo="titulo" :variante="variante" :sem-acoes="semAcoes">
    <div
      class="list-row" :class="{ 'list-row--cartao': variante === 'cartao', 'list-row--sem-acoes': semAcoes }"
      @click="emit('click', $event)"
      @mousedown="emit('mousedown', $event)"
      @mouseup="emit('mouseup', $event)"
      @mouseleave="emit('mouseleave', $event)"
      @touchstart.passive="emit('touchstart', $event)"
      @touchend="emit('touchend', $event)"
      @touchmove.passive="emit('touchmove', $event)"
    >
      <div v-if="$slots.icon" class="ll-icone">
        <slot name="icon" />
      </div>
      <div class="row-info">
        <div class="row-name"><slot name="title" /></div>
        <div class="row-sub"><slot name="sub" /></div>
      </div>
      <div v-if="$slots.right" class="row-right">
        <slot name="right" />
      </div>
    </div>
    <template #actions>
      <button
        v-for="a in acoes"
        :key="a.rotulo"
        type="button"
        class="swipe-btn"
        :class="a.cor"
        @click="a.aoTocar()"
      >
        <i :class="a.icone" aria-hidden="true"></i>
        <span>{{ a.rotulo }}</span>
      </button>
    </template>
  </SwipeRow>
</template>

<script setup>
import SwipeRow from '../SwipeRow.vue'

// Linha de lista única (evolução do AppListRow): ícone + nome inteiro
// (quebra entre palavras, sem truncar) + sub + direita, e a folha ⋯
// montada do array de ações da tela — a regra fica nela, a montagem
// (alvo, cor, ícone) mora aqui e no SwipeRow. Toque longo continua
// sendo da tela, pelos eventos de ponteiro repassados.
defineProps({
  id: { type: String, required: true },
  // 'cartao': anatomia do mockup Receitas/Estoque (foto/ícone 52px,
  // nome inteiro, sub, valor+margem à direita) — CSS em main.css
  // (.list-row--cartao), reutilizável por qualquer lista de cadastro.
  variante: { type: String, default: 'padrao', validator: v => ['padrao', 'cartao'].includes(v) },
  titulo: { type: String, default: '' }, // título da folha de ações (⋯)
  acoes: { type: Array, default: () => [] }, // [{ rotulo, icone, cor, aoTocar }]
  // Sem folha ⋯ (lista de consulta/cadastro sem ação por linha).
  semAcoes: { type: Boolean, default: false },
})
const emit = defineEmits(['click', 'mousedown', 'mouseup', 'mouseleave', 'touchstart', 'touchend', 'touchmove'])
</script>

<style scoped>
.list-row { position: relative; }
.ll-icone {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 4px;
}
/* Nome nunca parte palavra nem trunca: quebra entre palavras */
.row-name { white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.row-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
</style>
