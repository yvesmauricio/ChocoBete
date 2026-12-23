<template>
  <!-- A faixa só existe no DOM quando a subcategoria tem variação (v-if no pai) -->
  <div class="rv" role="radiogroup" aria-label="Linha">
    <button
      v-for="o in opcoes"
      :key="o.value"
      type="button"
      role="radio"
      class="rv-btn"
      :class="{ 'rv-btn--ativo': modelValue === o.value }"
      :aria-checked="modelValue === o.value"
      @click="emit('update:modelValue', o.value)"
    >
      {{ o.label }} ({{ contagem[o.value] ?? 0 }})
    </button>
  </div>
</template>

<script setup>
defineProps({
  modelValue: { type: String, required: true },
  opcoes:     { type: Array,  required: true },   // [{ value, label }]
  contagem:   { type: Object, required: true },   // { todos, padrao, festa }
})
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.rv {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px;
  padding: 2px; border-radius: 12px; background: rgba(62, 31, 27, .06);
}
.rv-btn {
  min-height: 36px; padding: 0 6px; border: 0; border-radius: 10px; background: transparent;
  color: var(--ink-soft); font: inherit; font-size: var(--fs-mini); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: background .18s ease, color .18s ease, box-shadow .18s ease;
}
.rv-btn:active { transform: scale(.97); }
.rv-btn:focus-visible { outline: 3px solid var(--rc-choc, #3E1F1B); outline-offset: 1px; }
.rv-btn--ativo { background: var(--rc-berry, #9E3B55); color: #fff; box-shadow: 0 1px 4px rgba(158, 59, 85, .3); }
</style>
