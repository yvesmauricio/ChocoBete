<template>
  <div class="rtab" role="tablist" aria-label="Tipo de receita">
    <button
      v-for="t in tipos"
      :key="t.value"
      type="button"
      role="tab"
      class="rtab-btn"
      :class="{ 'rtab-btn--ativo': modelValue === t.value }"
      :aria-selected="modelValue === t.value"
      @click="emit('update:modelValue', t.value)"
    >
      {{ t.label }}<span class="rtab-n"> ({{ contagem[t.value] ?? 0 }})</span>
    </button>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, required: true },
  tipos:      { type: Array,  required: true },   // [{ value, label }]
  contagem:   { type: Object, required: true },   // { produtos: 54, bases: 17, kits: 7 }
})
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.rtab { display: grid; grid-template-columns: repeat(3, 1fr); margin: 0 -16px; border-bottom: 1px solid var(--border); }
.rtab-btn {
  position: relative; min-height: 40px; padding: 0 4px; border: 0; background: transparent;
  color: var(--muted); font: inherit; font-size: var(--fs-md); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: color var(--t);
}
.rtab-n { font-weight: 600; opacity: .8; }

/* Sublinhado ativo: barra de 2px que cresce do centro */
.rtab-btn::after {
  content: ''; position: absolute; left: 12%; right: 12%; bottom: -1px; height: 2px;
  background: var(--ink); border-radius: var(--r-xs) var(--r-xs) 0 0;
  transform: scaleX(0); transition: transform var(--t);
}
.rtab-btn--ativo { color: var(--ink); }
.rtab-btn--ativo::after { transform: scaleX(1); }
.rtab-btn:active { background: rgba(62, 31, 27, .05); }
.rtab-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; border-radius: var(--r-s); }

@media (prefers-reduced-motion: reduce) { .rtab-btn::after { transition: none; } }
</style>
