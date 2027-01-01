<template>
  <KitsMontaveisModal :itens="itens" @close="emit('fechar')" @salvo="(k, c) => emit('salvo', k, c)" @cadastrar-receita="emit('cadastrar-receita')" />
</template>

<script setup>
// Kits do Cardápio: só o invólucro do cadastro de kits montáveis.
// Recebe os itens e emite fechar/salvo — a orquestração de origem
// (tela TabKits do Admin, atalho da Bete, botão do editor) fica no
// pai. Não lê aba ativa nem perfil de montagem.
import KitsMontaveisModal from '../KitsMontaveisModal.vue'

defineProps({ itens: { type: Array, default: () => [] } })
const emit = defineEmits(['fechar', 'salvo', 'cadastrar-receita'])
</script>
