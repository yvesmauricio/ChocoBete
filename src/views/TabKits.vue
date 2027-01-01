<template>
  <div class="kits-tab">
    <!-- Montar Kits é tela de verdade na navegação do Admin (Etapa 3),
         mas a apresentação continua a janela de sempre: o modal cobre
         a tela inteira (fundo vazio atrás não aparece). O KitsCardapio
         teleporta via BaseModal, então só existe com a aba ativa —
         montado escondido, vazaria por cima das outras telas. Fechar
         (seta, tocar fora ou voltar do Android, que o BaseModal já
         traduz) é o voltar comum: desempilha pra tela de origem. -->
    <KitsCardapio v-if="s.tab === 'kits'" :itens="itensParaKits" @fechar="s.voltar()" @cadastrar-receita="cadastrarReceita" />
  </div>
</template>

<script setup>
// Tela Montar Kits do Admin: só a orquestração — o cadastro vive em
// KitsCardapio/KitsMontaveisModal. Aqui monta os itens que podem
// entrar num kit, sem depender do editor do Cardápio (antes abrir
// Kits montava aquela tela inteira só pra calcular esta lista).
import { ref, computed, onMounted, watch } from 'vue'
import { useStore } from '../store.js'
import { normalizar } from '../utils.js'
import KitsCardapio from '../components/cardapio/KitsCardapio.vue'
import {
  carregarConfigCardapio, carregarAbaPadraoCardapio,
  montarItensCardapio, CATEGORIA_FESTA, CATEGORIA_19G_DIAADIA, pesoUnitarioDaReceita,
} from '../composables/useCardapio.js'

const s = useStore()

// Configs dos dois cardápios + qual abre por padrão. O cardápio
// "ativo" aqui é o padrão do aparelho (o mesmo que o editor abre):
// é dele que vêm os sabores fora da Festa, com o preço dele.
const cardapioPadrao = ref('festa')
const configFesta = ref(null)
const configDiaadia = ref(null)

// Relê a cada entrada na aba: item ativado/preço mudado no editor ou
// em Receitas vale já nesta visita.
async function carregarConfigs() {
  const [padrao, festa, diaadia] = await Promise.all([
    carregarAbaPadraoCardapio().catch(() => 'festa'),
    carregarConfigCardapio('festa').catch(() => null),
    carregarConfigCardapio('diaadia').catch(() => null),
  ])
  cardapioPadrao.value = padrao
  configFesta.value = festa
  configDiaadia.value = diaadia
}
onMounted(carregarConfigs)
watch(() => s.tab, (aba) => { if (aba === 'kits') carregarConfigs() })

function cadastrarReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'kits' })
}

const pesoDe = (r) => pesoUnitarioDaReceita(r, s.getPesoTotal)
const custoDe = (r) => s.getCustoTotal(r) / (r.rendimento || 1)

// Mesmo cálculo que o editor fazia (itensParaKits do TabCardapio):
// ativos do cardápio padrão fora Festa/Trufas 19g/Presentes (um
// presente não entra dentro de outro) + as trufas de festa (19g) da
// config Festa, que entram em kit em qualquer cardápio. A herança de
// exibição (descrição/foto) lê a config do outro cardápio, como lá.
const itensParaKits = computed(() => {
  const ativo = cardapioPadrao.value
  const cfgAtivo = ativo === 'festa' ? configFesta.value : configDiaadia.value
  const cfgOutro = ativo === 'festa' ? configDiaadia.value : configFesta.value
  const daAba = !cfgAtivo ? [] : montarItensCardapio(s.receitas, cfgAtivo, {
    apenasAtivos: true, pesoDe, custoDe, cardapioId: ativo, configOutro: cfgOutro,
  }).filter(i => i.categoria !== CATEGORIA_FESTA && i.categoria !== CATEGORIA_19G_DIAADIA && normalizar(i.categoria) !== 'presentes')
  const deFesta = !configFesta.value ? [] : montarItensCardapio(s.receitas, configFesta.value, {
    apenasAtivos: true, pesoDe, cardapioId: 'festa', configOutro: configDiaadia.value,
  })
    .filter(i => i.categoria === CATEGORIA_FESTA)
    .map(i => (i.peso > 0 ? { ...i, nome: `${i.nome} (${i.peso}g)` } : i))
  return [...daAba, ...deFesta]
})
</script>
