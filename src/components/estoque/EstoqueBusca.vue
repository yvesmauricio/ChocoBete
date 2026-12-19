<template>
  <div class="eb">
    <div class="eb-campo">
      <i class="fas fa-search eb-lupa" aria-hidden="true"></i>
      <input
        :value="modelValue"
        class="eb-input"
        type="search"
        enterkeyhint="search"
        placeholder="Buscar insumo..."
        aria-label="Buscar insumo"
        @input="emit('update:modelValue', $event.target.value)"
      />
    </div>
  </div>
</template>

<script setup>
defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])
</script>

<style scoped>
.eb { padding: 2px 16px 8px; }

/* Campo em pílula: igual à busca de Receitas, sem o botão de filtros (aqui os filtros são os chips) */
.eb-campo {
  position: relative; display: flex; align-items: center;
  height: 42px; border: 1.5px solid var(--border); border-radius: var(--r-full);
  background: var(--surface);
  transition: border-color var(--t), box-shadow var(--t);
}
.eb-campo:focus-within { border-color: var(--rc-choc, #3E1F1B); box-shadow: 0 0 0 3px rgba(62, 31, 27, .08); }
.eb-lupa { position: absolute; left: 14px; color: var(--muted); font-size: .85rem; pointer-events: none; }
.eb-input {
  flex: 1; min-width: 0; height: 100%;
  padding: 0 14px 0 38px; border: 0; background: transparent; outline: none;
  font-size: .9rem; color: var(--text);
}
.eb-input::placeholder { color: var(--text-faint); }
</style>
