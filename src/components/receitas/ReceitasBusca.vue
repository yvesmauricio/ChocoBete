<template>
  <div class="rb">
    <div class="rb-campo">
      <i class="fas fa-search rb-lupa" aria-hidden="true"></i>
      <input
        :value="modelValue"
        class="rb-input"
        type="search"
        enterkeyhint="search"
        placeholder="Buscar receita..."
        aria-label="Buscar receita"
        @input="emit('update:modelValue', $event.target.value)"
      />
      <button
        type="button"
        class="rb-filtro"
        :class="{ 'rb-filtro--ativo': filtrosAtivos > 0 }"
        :aria-label="filtrosAtivos ? `Filtros avançados, ${filtrosAtivos} ativos` : 'Filtros avançados'"
        @click="emit('abrir-filtros')"
      >
        <i class="fas fa-sliders" aria-hidden="true"></i>
        <span v-if="filtrosAtivos > 0" class="rb-badge" aria-hidden="true">{{ filtrosAtivos }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  modelValue:    { type: String, default: '' },
  filtrosAtivos: { type: Number, default: 0 },
})
const emit = defineEmits(['update:modelValue', 'abrir-filtros'])
</script>

<style scoped>
.rb { padding: 2px 16px 8px; }

/* Campo único: input + botão de filtro dentro da mesma borda */
.rb-campo {
  position: relative; display: flex; align-items: center;
  height: 42px; border: 1.5px solid var(--border); border-radius: var(--r-full);
  background: var(--surface);
  transition: border-color var(--t), box-shadow var(--t);
}
.rb-campo:focus-within { border-color: var(--rc-choc, #3E1F1B); box-shadow: 0 0 0 3px rgba(62, 31, 27, .08); }

.rb-lupa { position: absolute; left: 14px; color: var(--muted); font-size: .85rem; pointer-events: none; }
.rb-input {
  flex: 1; min-width: 0; height: 100%;
  padding: 0 4px 0 38px; border: 0; background: transparent; outline: none;
  font-size: .9rem; color: var(--text);
}
.rb-input::placeholder { color: var(--text-faint); }

.rb-filtro {
  position: relative; display: grid; place-items: center; flex-shrink: 0;
  width: 38px; height: 38px; margin-right: 1px; border: 0; border-radius: 50%;
  background: transparent; color: var(--muted); font-size: .95rem; cursor: pointer;
  transition: background var(--t), color var(--t), transform var(--t);
}
.rb-filtro:active { transform: scale(.92); background: rgba(62, 31, 27, .08); }
.rb-filtro:focus-visible { outline: 3px solid var(--rc-berry, #9E3B55); outline-offset: -1px; }
.rb-filtro--ativo { color: var(--rc-choc, #3E1F1B); }

.rb-badge {
  position: absolute; top: 1px; right: 0;
  min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px;
  background: var(--rc-choc, #3E1F1B); color: #fff;
  font-size: .6875rem; font-weight: 800; line-height: 17px; text-align: center;
  box-shadow: 0 0 0 2px var(--surface);
}
</style>
