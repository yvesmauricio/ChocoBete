<template>
  <div class="pedidos-tab">
    <!-- Pedidos é tela de verdade na navegação do Admin (Etapa 3): quem
         monta é o App, como qualquer aba. O PedidosCardapio teleporta pra
         <body> (tela fixa acima da barra de baixo), então ele só existe
         com a aba ativa — montado escondido, vazaria por cima das outras
         telas e o voltar do detalhe interceptaria fora daqui. Sair da aba
         desmonta (como o painel antigo dentro do Cardápio); reentrar
         remonta e o onMounted dele recarrega a lista e busca os pedidos
         do site. -->
    <PedidosCardapio v-if="s.tab === 'pedidos'" ref="pedidosRef" tela-cheia
      :publicando-no-servidor="publicandoNoServidor" :kits="kitsMontaveis"
      @fechar="s.voltar()" @novo-pedido="novoPedido" @cadastrar-receita="cadastrarReceita"
      @ver-producao="verProducao" @sincronizar="sincronizar" />
  </div>
</template>

<script setup>
// Tela Pedidos do Admin: só a orquestração — lista/detalhe/ações vivem
// em PedidosCardapio (props/emits). Aqui ficam os dados de apoio que
// antes o TabCardapio passava (kits montáveis pro custo do kit e se a
// publicação é no servidor, que mostra o botão de buscar pedidos do
// site) e os destinos dos emits. Não depende do editor do Cardápio:
// abrir Pedidos não monta mais aquela tela.
import { ref, computed, onMounted, watch } from 'vue'
import { useStore } from '../store.js'
import PedidosCardapio from '../components/cardapio/PedidosCardapio.vue'
import { carregarKits } from '../modules/kitsMontaveis.js'
import { carregarConfigD1, d1Configurado } from '../services/d1Publish.js'

const s = useStore()

const pedidosRef = ref(null)
const kitsMontaveis = ref([])
const configD1 = ref(null)
const publicandoNoServidor = computed(() => d1Configurado(configD1.value))

// Relê o apoio a cada entrada na aba: kit editado em Montar Kits e
// token do servidor ligado em Ajustes valem já nesta visita, sem
// depender de outra tela ter sido montada antes.
async function carregarApoio() {
  const [kits, d1] = await Promise.all([
    carregarKits().catch(() => []),
    carregarConfigD1().catch(() => null),
  ])
  kitsMontaveis.value = kits
  configD1.value = d1
}
onMounted(carregarApoio)
watch(() => s.tab, (aba) => { if (aba === 'pedidos') carregarApoio() })

// "+" da lista: novo pedido é o balcão em tela cheia (TabCardapio
// escondido, como o FAB do Painel) com origem 'pedidos' — voltar sem
// finalizar retorna pra cá e finalizar cai nesta lista recarregada.
// Sem receita não há pedido: o vazio manda cadastrar a primeira.
function cadastrarReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'pedidos' })
}

function novoPedido() {
  s.navegar('cardapio', { modo: 'novo-pedido', origem: 'pedidos' })
}

// "Ver produção" do detalhe do pedido: cai na Produção, nos pendentes.
function verProducao() {
  s.producaoVisao = 'pendentes'
  s.setTab('producao')
}

// PedidosCardapio gravou algo (banco local, fora da store): avisa a
// store e envia na hora, como o sincronizarDepois(true) do Cardápio.
function sincronizar() {
  s.agendarSync?.()
  s.syncImediato?.()
}
</script>
