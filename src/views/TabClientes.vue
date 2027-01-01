<template>
  <ClientesMiolo ref="miolo" acoes-globais novo-pedido @voltar="s.voltar()" @novo-pedido="novoPedido" />
</template>

<script setup>
// Clientes do Admin (Etapa 4): invólucro fino sobre o miolo comum.
// Aqui moram só as permissões e a navegação do Admin — sync no
// cabeçalho, "+ Pedido" na ficha, FAB Novo cliente, consumo do pedido
// "fiado" do Painel e recarregar ao abrir a aba / sync trazer dados.
import { ref, watch, inject, onMounted } from 'vue'
import ClientesMiolo from '../components/clientes/ClientesMiolo.vue'
import { useStore } from '../store.js'

const s = useStore()
const miolo = ref(null)

// KPI "A receber" do Painel: abre Clientes já no filtro Fiado. Só este
// invólucro consome o pedido — o da Caderneta não rouba.
function consumirPedidoFiado() {
  const pedido = s.consumirPedidoNavegacao('clientes', ['fiado', 'novo-cliente'])
  if (!pedido) return
  if (pedido.modo === 'novo-cliente') miolo.value?.abrirNovo()
  else miolo.value?.aplicarFiltroFiado()
}
// 1ª montagem consome no onMounted (o miolo ainda não existe no setup);
// visitas seguintes, pelo watch — mesmo caminho dos dois jeitos.
watch(() => s.pedidoNavegacao, consumirPedidoFiado)

// "+ Pedido" da ficha: abre o Cardápio (balcão, se a tela cheia padrão
// estiver ligada). A cliente não vai preenchida.
function novoPedido() {
  s.navegar('cardapio', { origem: 'clientes' })
}

// FAB Novo cliente: mesmo FAB global de Receitas/Estoque/Produções,
// registrado só enquanto a aba Clientes está na tela.
const registerFab = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const _fabConfig = { icon: 'fas fa-plus', label: 'Novo cliente', action: () => miolo.value?.abrirNovo() }
function sincronizarFab() {
  if (s.tab === 'clientes') registerFab?.(_fabConfig, 'clientes')
  else unregisterFab?.('clientes')
}
onMounted(() => { consumirPedidoFiado(); sincronizarFab(); if (s.tab === 'clientes') miolo.value?.carregar() })
watch(() => s.tab, sincronizarFab)

// Recarrega ao abrir a aba e quando o sync traz dados novos
watch([() => s.tab, () => s.dadosVersao], () => {
  if (s.tab === 'clientes') miolo.value?.carregar()
})
</script>
