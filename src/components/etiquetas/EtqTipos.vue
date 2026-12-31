<template>
  <div>
    <div class="ti-grade" role="radiogroup" aria-label="O que você quer imprimir">
      <button
        v-for="t in tipos" :key="t.id" type="button" class="ti-tipo" role="radio"
        :class="{ ativo: modelValue === t.id }" :aria-checked="modelValue === t.id" @click="emit('escolher', t.id)"
      >
        <i :class="t.icone" aria-hidden="true"></i>
        <span>{{ t.nome }}</span>
      </button>
    </div>
    <p class="ti-desc">{{ descricao }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  tipos: { type: Array, required: true },            // [{ id, nome, icone, descricao }]
  modelValue: { type: String, default: 'produto' },
})
const emit = defineEmits(['escolher'])

// Uma linha curta por tipo (a descrição completa continua nos presets)
const CURTA = {
  produto: 'Nome, peso, preço e validade',
  armazenamento: 'Insumo, abertura e validade',
  marca: 'Logo, loja e contato',
}
const descricao = computed(() => {
  const t = props.tipos.find(x => x.id === props.modelValue)
  return CURTA[props.modelValue] || t?.descricao || ''
})
</script>

<style scoped>
.ti-grade { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ti-tipo {
  min-height: 56px; padding: 6px 2px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  border: 1.5px solid var(--border2); border-radius: var(--r-md); background: var(--surface); color: var(--muted);
  font-size: var(--fs-xs); font-weight: 800; cursor: pointer; transition: border-color var(--t), background var(--t);
}
.ti-tipo i { font-size: var(--fs-xl); }
.ti-tipo.ativo { background: var(--accent-soft); border-color: var(--ink); color: var(--ink); }
.ti-tipo.ativo i { color: var(--accent); }
.ti-tipo:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.ti-desc { margin: 6px 2px 0; font-size: var(--fs-sm); color: var(--muted); }
.ti-tipo { padding-inline: 0; }
.ti-tipo span { max-width: 100%; font-size: var(--fs-xs); letter-spacing: -.02em; }
</style>
