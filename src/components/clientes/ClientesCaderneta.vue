<template>
  <ClientesMiolo ref="miolo" @voltar="emit('voltar')" />
</template>

<script setup>
// Clientes na Caderneta da Bete (Etapa 4): invólucro fino sobre o miolo
// comum — mesma tela completa (filtros, fiado, edição), sem sync no
// cabeçalho, sem "+ Pedido" (o vendedor lança pelo atalho Pedidos),
// sem FAB e sem consumir pedido de navegação do Admin. Voltar é do
// pai (dashboard); recarrega ao entrar e quando o sync traz dados.
import { ref, watch, onMounted } from 'vue'
import ClientesMiolo from './ClientesMiolo.vue'
import { useStore } from '../../store.js'

const emit = defineEmits(['voltar'])
const s = useStore()
const miolo = ref(null)

onMounted(() => miolo.value?.carregar())
watch(() => s.dadosVersao, () => miolo.value?.carregar())
</script>
