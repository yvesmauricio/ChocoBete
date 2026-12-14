<template>
  <section class="dia">
    <header class="dia-cab">
      <div>
        <h3>Hoje</h3>
        <p>{{ dataTexto }}</p>
      </div>
      <button v-if="emProducao" type="button" class="dia-rodando" @click="s.setTab('producao')">
        <i class="fas fa-stopwatch"></i> Em produção
      </button>
    </header>

    <!-- Atrasados: aparece primeiro porque é o que mais pesa -->
    <button v-if="atrasados.length" type="button" class="dia-linha dia-linha--alerta" @click="s.setTab('pedidos')">
      <span class="dia-ico"><i class="fas fa-triangle-exclamation"></i></span>
      <span class="dia-txt">
        <strong>{{ atrasados.length }} {{ atrasados.length === 1 ? 'pedido atrasado' : 'pedidos atrasados' }}</strong>
        <small>{{ nomes(atrasados) }}</small>
      </span>
      <i class="fas fa-chevron-right dia-seta"></i>
    </button>

    <!-- Produzir hoje (para as entregas de amanhã) -->
    <div v-if="plano.linhas.length" class="dia-bloco">
      <button type="button" class="dia-linha" @click="s.setTab('cozinha')">
        <span class="dia-ico dia-ico--prod"><i class="fas fa-fire-burner"></i></span>
        <span class="dia-txt">
          <strong>Produzir hoje</strong>
          <small>para as entregas de amanhã · {{ paraAmanha.length }} {{ paraAmanha.length === 1 ? 'pedido' : 'pedidos' }}</small>
        </span>
        <i class="fas fa-chevron-right dia-seta"></i>
      </button>
      <ul class="dia-lista">
        <li v-for="l in plano.linhas" :key="l.uuid">
          <span>{{ l.nome }}</span>
          <b>{{ l.formas ? `${l.formas} ${l.formas === 1 ? 'forma' : 'formas'}` : `${l.produzir} un` }}</b>
        </li>
      </ul>
      <p v-if="plano.semReceita.length" class="dia-aviso">
        <i class="fas fa-circle-info"></i> Sem receita cadastrada para: {{ plano.semReceita.join(', ') }}
      </p>
    </div>

    <!-- Entregas de hoje -->
    <button v-if="entregasHoje.length" type="button" class="dia-linha" @click="s.setTab('pedidos')">
      <span class="dia-ico dia-ico--entrega"><i class="fas fa-bag-shopping"></i></span>
      <span class="dia-txt">
        <strong>{{ entregasHoje.length }} {{ entregasHoje.length === 1 ? 'entrega hoje' : 'entregas hoje' }}</strong>
        <small>{{ nomes(entregasHoje, true) }}</small>
      </span>
      <i class="fas fa-chevron-right dia-seta"></i>
    </button>

    <!-- Pedidos sem data combinada -->
    <button v-if="semData" type="button" class="dia-linha" @click="s.setTab('pedidos')">
      <span class="dia-ico dia-ico--neutro"><i class="fas fa-calendar-plus"></i></span>
      <span class="dia-txt">
        <strong>{{ semData }} {{ semData === 1 ? 'pedido sem data' : 'pedidos sem data' }}</strong>
        <small>combine o dia para entrar na produção</small>
      </span>
      <i class="fas fa-chevron-right dia-seta"></i>
    </button>

    <p v-if="vazio" class="dia-vazio">
      Nada agendado para hoje nem para amanhã. Bom dia para testar uma receita nova ou repor o estoque.
    </p>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onActivated, onUnmounted, watch } from 'vue'
import { useStore } from '../store.js'
import { listarPedidosCardapio } from '../db.js'
import { planoDeProducao } from '../modules/producaoPedidos.js'

const s = useStore()
const pedidos = ref([])
const agora = ref(new Date())

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hoje = computed(() => iso(agora.value))
const amanha = computed(() => { const d = new Date(agora.value); d.setDate(d.getDate() + 1); return iso(d) })
const dataTexto = computed(() => agora.value.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))

async function carregar() {
  agora.value = new Date()
  try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = [] }
}
const aoMudar = () => carregar()
onMounted(() => { carregar(); window.addEventListener('pedidos-site:novos', aoMudar) })
onActivated(carregar)
onUnmounted(() => window.removeEventListener('pedidos-site:novos', aoMudar))
watch(() => [s.dadosVersao, s.tab], () => { if (s.tab === 'painel') carregar() })

const abertos = computed(() => pedidos.value.filter(p => p.status !== 'entregue' && p.status !== 'cancelado'))
const atrasados = computed(() => abertos.value.filter(p => p.status === 'agendado' && p.agendadoPara && p.agendadoPara < hoje.value))
const entregasHoje = computed(() => abertos.value
  .filter(p => p.agendadoPara === hoje.value)
  .sort((a, b) => String(a.horaAgendada || '99').localeCompare(String(b.horaAgendada || '99'))))
const paraAmanha = computed(() => abertos.value.filter(p => p.agendadoPara === amanha.value))
const semData = computed(() => abertos.value.filter(p => !p.agendadoPara).length)
const plano = computed(() => planoDeProducao(paraAmanha.value, s.receitas || []))
const emProducao = computed(() => !!s.timer?.isRunning)
const vazio = computed(() => !atrasados.value.length && !plano.value.linhas.length && !entregasHoje.value.length && !semData.value)

function nomes(lista, comHora = false) {
  const t = lista.slice(0, 3).map(p => {
    const n = p.clienteNome || (p.origem === 'site' ? 'Site' : 'Balcão')
    return comHora && p.horaAgendada ? `${n} ${p.horaAgendada}` : n
  }).join(', ')
  return lista.length > 3 ? `${t} e mais ${lista.length - 3}` : t
}
</script>

<style scoped>
.dia { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.dia-cab { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.dia-cab h3 { margin: 0; font-size: 1.15rem; font-weight: 800; color: var(--brown-dark); }
.dia-cab p { margin: 1px 0 0; font-size: .82rem; color: var(--muted); text-transform: capitalize; }
.dia-rodando { border: 0; border-radius: 999px; padding: 6px 12px; font-size: .78rem; font-weight: 700; background: var(--gold-bg); color: var(--gold-dark); cursor: pointer; font-family: var(--font); }
.dia-bloco { display: flex; flex-direction: column; gap: 6px; }
.dia-linha { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; border: 1px solid var(--border); border-radius: 14px; background: transparent; text-align: left; cursor: pointer; font-family: var(--font); }
.dia-linha:active { transform: scale(.985); }
.dia-linha--alerta { border-color: rgba(217,83,79,.45); background: rgba(217,83,79,.06); }
.dia-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: var(--gold-bg); color: var(--gold-dark); }
.dia-linha--alerta .dia-ico { background: rgba(217,83,79,.14); color: #d9534f; }
.dia-ico--prod { background: var(--brown); color: var(--gold-light); }
.dia-ico--entrega { background: var(--blue-bg); color: var(--blue); }
.dia-ico--neutro { background: var(--border); color: var(--muted); }
.dia-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dia-txt strong { font-size: .95rem; color: var(--brown-dark); }
.dia-txt small { font-size: .78rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-seta { color: var(--muted); font-size: .75rem; }
.dia-lista { list-style: none; margin: 0; padding: 0 4px 0 56px; display: flex; flex-direction: column; gap: 4px; }
.dia-lista li { display: flex; justify-content: space-between; gap: 10px; font-size: .9rem; color: var(--brown-dark); }
.dia-lista b { white-space: nowrap; }
.dia-aviso { margin: 0 4px 0 56px; font-size: .78rem; color: var(--muted); }
.dia-vazio { margin: 0; font-size: .9rem; color: var(--muted); line-height: 1.4; }
</style>
