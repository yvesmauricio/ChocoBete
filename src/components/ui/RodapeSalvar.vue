<template>
  <button v-if="podeExcluir" class="btn btn-danger btn-icon-only" aria-label="Excluir item" :disabled="salvando" @click="emit('excluir')"><i class="fas fa-trash"></i></button>
  <button class="btn btn-secondary" :disabled="salvando" @click="emit('cancelar')">Cancelar</button>
  <button class="btn btn-primary" :disabled="salvando" @click="emit('salvar')">{{ rotuloSalvar }}</button>
</template>

<script setup>
// Rodapé único de cadastro: Excluir (só ícone, danger) + Cancelar
// (secondary) + Salvar (primary), nas proporções do .modal-foot global
// (botões dividem a largura, excluir fixo em 50px). Sem elemento raiz:
// os botões são itens diretos do rodapé do modal. "salvando" desabilita
// os três para não salvar/cancelar/excluir no meio da gravação.
defineProps({
  podeExcluir: Boolean,
  salvando: Boolean,
  rotuloSalvar: { type: String, default: 'Salvar' },
})
const emit = defineEmits(['salvar', 'cancelar', 'excluir'])
</script>
