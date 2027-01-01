<template>
  <!-- Topo do Painel: saudação e números do dia. Pedidos têm UM caminho
       (KPI Pedidos em aberto) e criar é o FAB Novo pedido — sem seção de
       próximas entregas nem contagem repetida sob a saudação. -->
  <section class="dia" aria-label="Resumo do dia">
    <div class="dia-topo">
      <!-- Cabeçalho único: logo + nome da empresa (só no Painel) à esquerda,
           sync à direita, saudação logo abaixo. Perfil é atalho abaixo. -->
      <div class="dia-marca">
        <CabecalhoLogo />
        <div class="dia-marca-txt">
          <p class="dia-empresa">{{ s.company.nome || 'Minha confeitaria' }}</p>
          <p class="dia-data">{{ dataLonga }}</p>
        </div>
        <CabecalhoAcoes class="dia-acoes-globais" />
      </div>
      <h2 class="dia-saudacao">{{ saudacao }}</h2>
    </div>

    <div v-if="verPedidos || verFiado" class="dia-kpis">
      <button v-if="verPedidos" type="button" class="dia-kpi" @click="s.setTab('pedidos')">
        <small>Pedidos em aberto</small>
        <strong>{{ reais(totalAberto) }}</strong>
        <span>{{ abertos.length }} {{ abertos.length === 1 ? 'pedido' : 'pedidos' }}<template v-if="prePedidos.length"> · {{ prePedidos.length }} {{ prePedidos.length === 1 ? 'pré-pedido' : 'pré-pedidos' }} pra confirmar</template></span>
      </button>
      <button v-if="verFiado" type="button" class="dia-kpi" @click="abrirAReceber">
        <small>A receber</small>
        <strong>{{ reais(totalAReceber) }}</strong>
        <span :class="{ alerta: fiadosVencidos > 0 }">{{ detalheFiado }}</span>
      </button>
    </div>


    <!-- Ações principais em grade compacta: três atalhos lado a lado,
         sem três cartões largos repetindo subtítulo óbvio. -->
    <nav v-if="verCompras || verCardapio || atalhoPerfil" class="dia-acoes" aria-label="Ações principais">
      <button v-if="verCompras" type="button" class="dia-perfil dia-acao-compras" @click="emit('abrir-compras')">
        <span class="dia-perfil-ico"><i class="fas fa-cart-shopping" aria-hidden="true"></i></span>
        <span class="dia-perfil-txt"><strong>Compras</strong></span>
      </button>
      <!-- Atalho direto pra edição do Cardápio (só Admin): pula a tela
           cheia/balcão. É o ÚNICO caminho de editar a partir do Painel. -->
      <button v-if="verCardapio" type="button" class="dia-perfil dia-editar-cardapio" @click="abrirEdicaoCardapio">
        <span class="dia-perfil-ico"><i class="fas fa-pen" aria-hidden="true"></i></span>
        <span class="dia-perfil-txt"><strong>Editar cardápio</strong></span>
      </button>
      <!-- Vendas da Bete (consulta) no aparelho Admin. -->
      <button v-if="atalhoPerfil" type="button" class="dia-perfil" @click="atalhoPerfil.acao()">
        <span class="dia-perfil-ico"><i class="fas" :class="atalhoPerfil.icone" aria-hidden="true"></i></span>
        <span class="dia-perfil-txt"><strong>{{ atalhoPerfil.label }}</strong></span>
      </button>
    </nav>
  </section>
</template>

<script setup>
import { computed, inject, ref, watch, onMounted, onActivated, onUnmounted } from 'vue'
import { useStore } from '../../store.js'
import CabecalhoAcoes from '../CabecalhoAcoes.vue'
import CabecalhoLogo from '../CabecalhoLogo.vue'
import { db, listarPedidosCardapio } from '../../db.js'
import { getNowLocal } from '../../utils.js'
import { itemVisivel } from '../../modules/navegacao.js'
import { totalRecebivelPedidos } from '../../modules/pagamentoPedido.js'
import { ehVencido } from '../../modules/fiadoRegras.js'

const props = defineProps({ modulos: { type: Array, default: () => [] } })
const emit = defineEmits(['abrir-compras'])
const s = useStore()
const atalhoPerfil = inject('atalhoPerfil', null)
const registerFab = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const verPedidos = computed(() => itemVisivel('pedidos', props.modulos))
const verCompras = computed(() => itemVisivel('insumos', props.modulos))
const verFiado = computed(() => itemVisivel('clientes', props.modulos))
const verCardapio = computed(() => itemVisivel('cardapio', props.modulos))
// Edição direto do Painel: modo 'edicao' faz o Cardápio abrir na edição
// (não no balcão) e é consumido lá; voltar retorna ao Painel pelo
// histórico (navegar empilha 'painel' ao sair dele).
function abrirEdicaoCardapio() {
  s.navegar('cardapio', { modo: 'edicao', origem: 'painel' })
}
// "A receber" é cobrança: abre Cobranças da Caderneta (consulta no
// Admin), não o cadastro de clientes.
function abrirAReceber() {
  s.navegar('caderneta', { modo: 'cobrancas', origem: 'painel' })
}

const pedidos = ref([])
const fiados = ref([])
async function carregar() {
  try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = [] }
  // Todos os fiados: o quitado também importa para não contar o pedido de novo.
  try { fiados.value = await db.cad_fiados.toArray() } catch { fiados.value = [] }
}
const eventos = ['pedidos-site:novos', 'pedidos:atualizados']
// Novo pedido direto na tela cheia de balcão (sem passar pela lista);
// finalizar ou voltar de lá retorna à lista de Pedidos (TabCardapio).
const _fabConfig = { icon: 'fas fa-plus', label: 'Novo pedido', action: () => s.navegar('cardapio', { modo: 'novo-pedido', origem: 'painel' }) }
function sincronizarFab() {
  if (verPedidos.value && s.tab === 'painel') registerFab?.(_fabConfig, 'painel')
  else unregisterFab?.('painel')
}
onMounted(() => { carregar(); sincronizarFab(); eventos.forEach(e => window.addEventListener(e, carregar)) })
onActivated(carregar)
onUnmounted(() => { unregisterFab?.('painel'); eventos.forEach(e => window.removeEventListener(e, carregar)) })
watch(() => [s.dadosVersao, s.tab], () => { sincronizarFab(); if (s.tab === 'painel') carregar() })

const hoje = computed(() => getNowLocal().slice(0, 10))
const prePedidos = computed(() => pedidos.value.filter(p => p.status === 'pre_pedido'))
const abertos = computed(() => pedidos.value.filter(p => p.status !== 'entregue' && p.status !== 'cancelado' && p.status !== 'pre_pedido'))
const totalAberto = computed(() => abertos.value.reduce((t, p) => t + (Number(p.total) || 0), 0))

const fiadosAbertos = computed(() => fiados.value.filter(f => Number(f.saldo) > 0.01))
const totalFiado = computed(() => fiadosAbertos.value.reduce((t, f) => t + Number(f.saldo || 0), 0))
// "A receber" = fiado + falta de pedido fora da Caderneta (sem dobrar:
// pedido com fiado já está no saldo do fiado). Só exibição.
const recebivelPedidos = computed(() => totalRecebivelPedidos(pedidos.value, fiados.value))
const totalAReceber = computed(() => Math.round((totalFiado.value + recebivelPedidos.value) * 100) / 100)
const fiadosVencidos = computed(() => fiadosAbertos.value.filter(f => ehVencido(f, hoje.value)).length)
const detalheFiado = computed(() => {
  if (!fiadosAbertos.value.length && !recebivelPedidos.value) return 'nada em aberto'
  if (fiadosVencidos.value) return `${fiadosVencidos.value} ${fiadosVencidos.value === 1 ? 'vencido' : 'vencidos'}`
  const partes = []
  if (fiadosAbertos.value.length) partes.push(`${fiadosAbertos.value.length} ${fiadosAbertos.value.length === 1 ? 'fiado' : 'fiados'}`)
  if (recebivelPedidos.value) partes.push(`${reais(recebivelPedidos.value)} de pedidos`)
  return partes.join(' + ') + ' em aberto'
})

const agora = ref(new Date())
onActivated(() => { agora.value = new Date() })
const saudacao = computed(() => {
  const h = agora.value.getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
})
const dataLonga = computed(() => {
  const d = agora.value
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')
  const mes = d.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\./g, '')
  return `${sem.charAt(0).toUpperCase()}${sem.slice(1)} · ${d.getDate()} ${mes}`
})

const reais = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: Number(v) % 1 ? 2 : 0 })
</script>

<style scoped>
.dia { display: flex; flex-direction: column; gap: 16px; }
.dia-topo { padding-top: 4px; }
.dia-marca { display: flex; align-items: center; gap: 10px; }
.dia-marca-txt { flex: 1; min-width: 0; }
.dia-empresa { margin: 0; font-size: var(--fs-md); font-weight: 800; color: var(--brown); overflow-wrap: break-word; }
.dia-acoes-globais { margin-left: auto; }
.dia-data { margin: 1px 0 0; font-size: var(--fs-xs); font-weight: 800; letter-spacing: var(--rotulo-espaco); text-transform: uppercase; color: var(--accent); }
.dia-saudacao { margin: 10px 0 0; font: 400 var(--fs-7xl)/1.08 var(--font-display); color: var(--ink); font-synthesis: none; }

/* KPIs num cartão só, divididos por linha — um número, um destino. */
.dia-kpis { display: flex; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-xl); overflow: hidden; box-shadow: var(--shadow-sm); }
.dia-kpi {
  flex: 1; min-width: 0; min-height: 84px; text-align: left; cursor: pointer; font-family: var(--font);
  background: transparent; border: 0; padding: 14px 16px;
  transition: background var(--t);
}
.dia-kpi + .dia-kpi { border-left: 1px solid var(--border); }
.dia-kpi:active { background: var(--cream); }
.dia-kpi:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
.dia-kpi small { display: block; font-size: var(--fs-2xs); font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--text-faint); overflow-wrap: break-word; }
.dia-kpi strong { display: block; margin-top: 2px; font: 400 var(--fs-6xl)/1.12 var(--font-display); color: var(--ink); font-synthesis: none; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dia-kpi span { display: block; margin-top: 2px; font-size: var(--fs-xs); font-weight: 700; color: var(--green); overflow-wrap: break-word; }
.dia-kpi span.alerta { color: var(--orange); }

/* Grade de ações: ícone + nome, alvo grande, sem subtítulo redundante. */
.dia-acoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; }
.dia-perfil {
  display: flex; flex-direction: column; align-items: flex-start; gap: 10px; min-height: 88px;
  padding: 14px; border: 1px solid var(--border); border-radius: var(--r-xl);
  background: var(--surface); text-align: left; font-family: var(--font); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.dia-perfil:active { background: var(--cream); transform: scale(.99); }
.dia-perfil:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.dia-perfil-ico { display: grid; place-items: center; width: 38px; height: 38px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-lg); }
.dia-perfil-txt strong { font-size: var(--fs-md); font-weight: 800; line-height: 1.25; color: var(--ink); overflow-wrap: break-word; }
</style>
