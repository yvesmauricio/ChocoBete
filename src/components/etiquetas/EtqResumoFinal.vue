<template>
  <div class="rf">
    <div v-for="i in itens" :key="i.texto" class="rf-row">
      <span class="rf-nome">{{ i.texto }}</span>
      <span class="rf-qtd">{{ i.qtd }}×</span>
    </div>
    <div class="rf-total">
      <i class="fas fa-tags" aria-hidden="true"></i>
      {{ total }} etiqueta{{ total === 1 ? '' : 's' }} • {{ folhasTexto }}
    </div>
  </div>
</template>

<script setup>
defineProps({
  itens: { type: Array, required: true },        // [{ texto, qtd }]
  total: { type: Number, default: 0 },
  folhasTexto: { type: String, default: '' },
})
</script>

<style scoped>
.rf { border: 1px solid var(--border); border-radius: 12px; overflow: hidden; background: var(--surface); }
.rf-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 8px 12px; font-size: .84rem; border-bottom: 1px solid var(--border); }
.rf-nome { min-width: 0; overflow-wrap: anywhere; color: var(--text); }
.rf-qtd { flex-shrink: 0; font-weight: 800; color: #3E1F1B; }
.rf-total { padding: 9px 12px; background: #F5E6EA; font-size: .82rem; font-weight: 800; color: #3E1F1B; }
.rf-total i { margin-right: 6px; color: #9E3B55; }
</style>
