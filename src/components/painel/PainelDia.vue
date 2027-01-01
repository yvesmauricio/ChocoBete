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
        <span>{{ abertos.length }} {{ abertos.length === 1 ? 'pedido' : 'pedidos' }}</span>
      </button>
      <button v-if="verFiado" type="button" class="dia-kpi" @click="abrirAReceber">
        <small>A receber</small>
        <strong>{{ reais(totalAReceber) }}</strong>
        <span :class="{ alerta: fiadosVencidos > 0 }">{{ detalheFiado }}</span>
      </button>
    </div>


    <button v-if="verCompras" type="button" class="btn btn-secondary dia-compras" @click="emit('abrir-compras')">
      <i class="fas fa-cart-shopping" aria-hidden="true"></i> Compras
    </button>

    <!-- Atalho direto pra edição do Cardápio (só Admin — o Painel não
         existe na Bete): pula a tela cheia/balcão mesmo com "abrir
         sempre em tela cheia" ligado. É o ÚNICO caminho de editar a
         partir do Painel; o cartão do link só envia/copia/abre. -->
    <button v-if="verCardapio" type="button" class="dia-perfil dia-editar-cardapio" @click="abrirEdicaoCardapio">
      <span class="dia-perfil-ico"><i class="fas fa-pen" aria-hidden="true"></i></span>
      <span class="dia-perfil-txt">
        <strong>Editar cardápio</strong>
        <small>Itens, preços e fotos — direto na edição</small>
      </span>
      <i class="fas fa-chevron-right dia-perfil-seta" aria-hidden="true"></i>
    </button>

    <!-- Perfil fora do cabeçalho: Vendas da Bete (consulta) no aparelho
         Admin. No Admin temporário, a saída é a faixa fixa do App. -->
    <button v-if="atalhoPerfil" type="button" class="dia-perfil" @click="atalhoPerfil.acao()">
      <span class="dia-perfil-ico"><i class="fas" :class="atalhoPerfil.icone" aria-hidden="true"></i></span>
      <span class="dia-perfil-txt">
        <strong>{{ atalhoPerfil.label }}</strong>
        <small>{{ atalhoPerfil.descricao }}</small>
      </span>
      <i class="fas fa-chevron-right dia-perfil-seta" aria-hidden="true"></i>
    </button>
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
// "A receber" é fiado/cobrança: abre Clientes já no filtro Fiado (o pedido
// é consumido lá), não na lista de Pedidos que é o filtro padrão da tela.
function abrirAReceber() {
  s.navegar('clientes', { modo: 'fiado', origem: 'painel' })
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
const abertos = computed(() => pedidos.value.filter(p => p.status !== 'entregue' && p.status !== 'cancelado'))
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
.dia { display: flex; flex-direction: column; gap: 12px; }
.dia-topo { padding-top: 6px; }
.dia-marca { display: flex; align-items: center; gap: 10px; }
.dia-marca-txt { flex: 1; min-width: 0; }
.dia-empresa { margin: 0; font-size: var(--fs-lg); font-weight: 800; color: var(--brown); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-acoes-globais { margin-left: auto; }
.dia-data { margin: 0; font-size: var(--fs-xs); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); white-space: nowrap; }
.dia-saudacao { margin: 2px 0 0; font: 400 var(--fs-6xl)/1.1 var(--font-display); color: var(--ink); font-synthesis: none; }

.dia-kpis { display: flex; gap: 8px; }
.dia-kpi {
  flex: 1; min-width: 0; text-align: left; cursor: pointer; font-family: var(--font);
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 10px 12px;
  transition: background var(--t), transform var(--t);
}
.dia-kpi:active { background: var(--cream); transform: scale(.99); }
.dia-kpi:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.dia-kpi small { display: block; font-size: var(--fs-2xs); font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--text-faint); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-kpi strong { display: block; margin-top: 1px; font: 400 var(--fs-4xl)/1.15 var(--font-display); color: var(--ink); font-synthesis: none; font-variant-numeric: tabular-nums; white-space: nowrap; }
.dia-kpi span { display: block; font-size: var(--fs-xs); font-weight: 700; color: var(--green); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-kpi span.alerta { color: var(--orange); }

.dia-perfil {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px;
  padding: 10px 14px; border: 1px solid var(--border); border-radius: var(--r-lg);
  background: var(--surface); text-align: left; font-family: var(--font); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.dia-perfil:active { background: var(--cream); transform: scale(.99); }
.dia-perfil:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.dia-perfil-ico { flex-shrink: 0; display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-lg); }
.dia-perfil-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.dia-perfil-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--ink); }
.dia-perfil-txt small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.dia-perfil-seta { flex-shrink: 0; color: var(--muted); font-size: var(--fs-sm); }
.dia-compras { width: 100%; }
</style>
