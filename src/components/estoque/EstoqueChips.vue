<template>
  <div ref="faixa" class="ec" role="group" aria-label="Filtrar estoque">
    <button
      v-for="c in itens"
      :key="c.valor"
      :ref="el => guardar(el, c.valor)"
      type="button"
      class="ec-chip"
      :class="[{ 'ec-chip--ativo': modelValue === c.valor }, c.tom && 'ec-chip--' + c.tom]"
      :aria-pressed="modelValue === c.valor"
      @click="emit('alternar', c.valor)"
    >
      <span>{{ c.rotulo }}</span>
      <span class="ec-n">{{ c.total }}</span>
    </button>
  </div>
</template>

<script setup>
import { nextTick, watch } from 'vue'

const props = defineProps({
  itens:      { type: Array,  required: true },     // [{ valor, rotulo, total, tom? }]  tom: 'alerta' | 'aviso'
  modelValue: { type: String, default: 'todos' },
})
const emit = defineEmits(['alternar'])

// Mantém o chip selecionado visível na faixa com rolagem horizontal.
const chips = {}
function guardar(el, valor) { if (el) chips[valor] = el; else delete chips[valor] }
watch(() => props.modelValue, v => {
  nextTick(() => chips[v]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }))
})
</script>

<style scoped>
.ec {
  display: flex; gap: 8px; align-items: center;
  padding: 8px 24px 8px 16px; overflow-x: auto; -webkit-overflow-scrolling: touch;
  scrollbar-width: none; -ms-overflow-style: none; overscroll-behavior-x: contain;
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 20px), transparent);
          mask-image: linear-gradient(to right, #000 calc(100% - 20px), transparent);
}
.ec::-webkit-scrollbar { display: none; }

.ec-chip {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px;
  height: 36px; padding: 0 14px; border-radius: var(--r-full);
  border: 1.5px solid var(--border); background: var(--surface); color: var(--ink-soft);
  font: inherit; font-size: var(--fs-mini); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: background var(--t), color var(--t), border-color var(--t), transform var(--t);
}
.ec-chip:active { transform: scale(.96); }
.ec-chip:focus-visible { outline: 3px solid var(--rc-berry, #9E3B55); outline-offset: 1px; }
.ec-n { font-weight: 600; opacity: .75; font-variant-numeric: tabular-nums; }

/* Chips de alerta ganham tom próprio quando inativos: vinho (acabando) e âmbar (vencendo) */
.ec-chip--alerta { background: #F5E6EA; border-color: #E8C3CC; color: var(--rc-berry, #9E3B55); }
.ec-chip--aviso  { background: var(--orange-bg); border-color: #F1D2B3; color: var(--orange); }

.ec-chip--ativo,
.ec-chip--ativo.ec-chip--alerta,
.ec-chip--ativo.ec-chip--aviso { background: var(--rc-choc, #3E1F1B); border-color: var(--rc-choc, #3E1F1B); color: #fff; }
</style>
