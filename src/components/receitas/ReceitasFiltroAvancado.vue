<template>
  <BaseModal title="Filtros" @close="emit('close')">
    <div class="rfa">
      <h3 class="rfa-tit">Margem de lucro</h3>
      <div class="rfa-chips" role="group" aria-label="Margem de lucro">
        <button
          v-for="n in niveis"
          :key="n.id"
          type="button"
          class="rfa-chip"
          :class="{ 'rfa-chip--ativo': margem === n.id }"
          :aria-pressed="margem === n.id"
          :disabled="!contagem[n.id] && margem !== n.id"
          @click="emit('update:margem', margem === n.id ? null : n.id)"
        >
          {{ n.rotulo }} <span class="rfa-n">{{ contagem[n.id] || 0 }}</span>
        </button>
      </div>
    </div>

    <template #foot>
      <div class="rfa-foot">
        <button type="button" class="btn btn-secondary" :disabled="!temFiltro" @click="emit('limpar')">Limpar filtros</button>
        <button type="button" class="btn btn-primary" @click="emit('close')">
          {{ total === 1 ? 'Ver 1 receita' : `Ver ${total} receitas` }}
        </button>
      </div>
    </template>
  </BaseModal>
</template>

<script setup>
import BaseModal from '../BaseModal.vue'
import { MARGEM_NIVEIS } from '../../modules/margem.js'
import { ORDEM_MARGEM } from '../../composables/useReceitasFiltros.js'

defineProps({
  margem:    { type: String,  default: null },
  contagem:  { type: Object,  required: true },   // { excelente: 3, boa: 5, ... }
  total:     { type: Number,  default: 0 },        // receitas visíveis com os filtros atuais
  temFiltro: { type: Boolean, default: false },
})
const emit = defineEmits(['update:margem', 'limpar', 'close'])

const niveis = ORDEM_MARGEM.map(id => ({ id, rotulo: MARGEM_NIVEIS[id]?.rotulo || 'Sem preço de venda' }))
</script>

<style scoped>
.rfa { padding: 16px; }
.rfa-tit { margin: 0 0 10px; font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.rfa-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.rfa-chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px;
  border: 1.5px solid var(--border); border-radius: var(--r-full); background: var(--surface);
  color: var(--ink-soft); font: inherit; font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
}
.rfa-chip:disabled { opacity: .45; cursor: default; }
.rfa-chip--ativo { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.rfa-n { font-weight: 600; opacity: .7; }
.rfa-foot { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; padding: 12px 16px; }
</style>
