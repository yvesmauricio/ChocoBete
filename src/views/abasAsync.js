// Telas carregadas sob demanda: cada uma vira um chunk próprio e só é baixada/
// executada na primeira vez que a pessoa abre a aba (ou o perfil que a usa).
import { defineAsyncComponent } from 'vue'
import AbaCarregando from '../components/AbaCarregando.vue'
import AbaErro from '../components/AbaErro.vue'

const aba = (loader) => defineAsyncComponent({
  loader,
  loadingComponent: AbaCarregando,
  errorComponent: AbaErro,
  delay: 150 // chunk em cache abre sem piscar o "Abrindo…"
})

const loaders = {
  receitas: () => import('./TabReceitas.vue'),
  producao: () => import('./TabProducao.vue'),
  painel: () => import('./TabPainel.vue'),
  insumos: () => import('./TabInsumos.vue'),
  inteligencia: () => import('./TabInteligencia.vue'),
  financeiro: () => import('./TabFinanceiro.vue'),
  cozinha: () => import('./TabCozinha.vue'),
  ajustes: () => import('./TabAjustes.vue'),
  briefing: () => import('./TabBriefing.vue'),
  etiquetas: () => import('./TabEtiquetas.vue'),
  cardapio: () => import('./TabCardapio.vue'),
  pedidos: () => import('./TabPedidos.vue'),
  kits: () => import('./TabKits.vue'),
  caderneta: () => import('./TabCaderneta.vue'),
  vendas: () => import('./TabVendasConsulta.vue'),
  clientes: () => import('./TabClientes.vue'),
}

// Pré-carrega o chunk no toque (pointerdown), antes do clique trocar
// de aba: a primeira abertura não espera download nem pisca outra tela.
export function preCarregarAba(nome) {
  loaders[nome]?.().catch(() => {})
}

export const TabReceitas     = aba(loaders.receitas)
export const TabProducao     = aba(loaders.producao)
export const TabPainel       = aba(loaders.painel)
export const TabInsumos      = aba(loaders.insumos)
export const TabInteligencia = aba(loaders.inteligencia)
export const TabFinanceiro   = aba(loaders.financeiro)
export const TabCozinha      = aba(loaders.cozinha)
export const TabAjustes      = aba(loaders.ajustes)
export const TabBriefing     = aba(loaders.briefing)
export const TabEtiquetas    = aba(loaders.etiquetas)
export const TabCardapio     = aba(loaders.cardapio)
export const TabPedidos      = aba(loaders.pedidos)
export const TabKits         = aba(loaders.kits)
export const TabCaderneta    = aba(loaders.caderneta)
export const TabVendasConsulta = aba(loaders.vendas)
export const TabClientes     = aba(loaders.clientes)
