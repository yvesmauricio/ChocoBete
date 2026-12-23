<template>
  <div class="ra" role="tablist" aria-label="Seções da receita">
    <button
      v-for="a in abas"
      :key="a.id"
      type="button"
      role="tab"
      class="ra-btn"
      :class="{ 'ra-btn--ativo': modelValue === a.id }"
      :aria-selected="modelValue === a.id"
      :aria-controls="'rec-pane-' + a.id"
      @click="emit('update:modelValue', a.id)"
    >
      <span>{{ a.label }}</span>
      <i v-if="alertas[a.id]" class="ra-ponto" aria-label="Precisa de atenção"></i>
    </button>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, required: true },
  abas:       { type: Array,  required: true },            // [{ id, label }]
  alertas:    { type: Object, default: () => ({}) },       // { ingredientes: true } → ponto de atenção
})
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
/* Os rótulos têm larguras diferentes ("Preço" x "Venda & Rótulo"): cada aba cresce pelo conteúdo,
   então os 4 cabem em 360px sem quebrar linha. */
.ra { display: flex; background: var(--surface); border-bottom: 1px solid var(--border); }
.ra-btn {
  position: relative; flex: 1 1 auto; display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  min-height: 44px; padding: 0 6px; border: 0; background: transparent;
  color: var(--muted); font: inherit; font-size: var(--fs-mini); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: color var(--t);
}
.ra-btn::after {
  content: ''; position: absolute; left: 8px; right: 8px; bottom: -1px; height: 2px; border-radius: 2px 2px 0 0;
  background: var(--rc-choc, #3E1F1B); transform: scaleX(0); transition: transform .2s ease;
}
.ra-btn--ativo { color: var(--rc-choc, #3E1F1B); }
.ra-btn--ativo::after { transform: scaleX(1); }
.ra-btn:active { background: rgba(62, 31, 27, .05); }
.ra-btn:focus-visible { outline: 3px solid var(--rc-berry, #9E3B55); outline-offset: -3px; border-radius: 6px; }
.ra-ponto { width: 7px; height: 7px; border-radius: 50%; background: var(--orange, #b04f06); flex-shrink: 0; }
@media (prefers-reduced-motion: reduce) { .ra-btn::after { transition: none; } }
</style>
