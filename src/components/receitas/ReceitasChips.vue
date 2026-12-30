<template>
  <div ref="faixa" class="rc" role="group" aria-label="Subcategoria">
    <button
      v-for="c in itens"
      :key="c.valor"
      :ref="el => guardar(el, c.valor)"
      type="button"
      class="rc-chip"
      :class="{ 'rc-chip--ativo': modelValue === c.valor }"
      :aria-pressed="modelValue === c.valor"
      @click="emit('alternar', c.valor)"
    >
      <span>{{ c.rotulo }}</span>
      <i v-if="modelValue === c.valor" class="fas fa-xmark rc-x" aria-hidden="true"></i>
      <span v-else class="rc-n">{{ c.total }}</span>
    </button>
  </div>
</template>

<script setup>
import { nextTick, watch } from 'vue'

const props = defineProps({
  itens:      { type: Array, required: true },   // [{ valor, rotulo, total }]
  modelValue: { type: String, default: null },   // categoria ativa ou null
})
const emit = defineEmits(['alternar'])

// Mantém o chip selecionado visível na faixa com rolagem horizontal.
const chips = {}
function guardar(el, valor) { if (el) chips[valor] = el; else delete chips[valor] }
watch(() => props.modelValue, v => {
  if (v) nextTick(() => chips[v]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }))
})
</script>

<style scoped>
.rc {
  display: flex; gap: 8px; align-items: center;
  margin: 0 -16px; padding: 8px 24px 0 16px; overflow-x: auto; -webkit-overflow-scrolling: touch;
  scrollbar-width: none; -ms-overflow-style: none; overscroll-behavior-x: contain;
  /* Esmaece a borda direita para sugerir que há mais chips */
  -webkit-mask-image: linear-gradient(to right, var(--black) calc(100% - 20px), transparent);
          mask-image: linear-gradient(to right, var(--black) calc(100% - 20px), transparent);
}
.rc::-webkit-scrollbar { display: none; }

.rc-chip {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px;
  height: 36px; padding: 0 14px; border-radius: var(--r-full);
  border: 1.5px solid var(--border); background: var(--surface); color: var(--ink-soft);
  font: inherit; font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: background var(--t), color var(--t), border-color var(--t), transform var(--t);
}
.rc-chip:active { transform: scale(.96); }
.rc-chip:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.rc-n { font-weight: 600; opacity: .7; }
.rc-x { font-size: var(--fs-xs); }

.rc-chip--ativo { background: var(--ink); border-color: var(--ink); color: var(--surface); padding-right: 11px; }
</style>
