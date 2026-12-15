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

    <!-- Lotes agendados na Cozinha para hoje -->
    <div v-if="agendadasHoje.length" class="dia-bloco">
      <button type="button" class="dia-linha" @click="s.setTab('producao')">
        <span class="dia-ico dia-ico--agenda"><i class="fas fa-calendar-check"></i></span>
        <span class="dia-txt">
          <strong>{{ agendadasHoje.length }} {{ agendadasHoje.length === 1 ? 'lote agendado hoje' : 'lotes agendados hoje' }}</strong>
          <small>{{ agendadasHoje.map(l => l.descricao || l.itens.map(i => i.nome).join(', ')).join(' · ') }}</small>
        </span>
        <i class="fas fa-chevron-right dia-seta"></i>
      </button>
      <ul v-for="lote in agendadasHoje" :key="lote.id" class="dia-lista">
        <li v-for="item in lote.itens" :key="item.uuid">
          <span>{{ item.nome }}</span>
          <b>{{ item.qtd }} {{ item.un }}</b>
        </li>
      </ul>
    </div>

    <!-- Produzido hoje: lotes registrados na Cozinha (feitos de verdade, não só agendados) -->
    <div v-if="feitasHoje.length" class="dia-bloco">
      <button type="button" class="dia-linha" @click="s.setTab('producao')">
        <span class="dia-ico dia-ico--feito"><i class="fas fa-check"></i></span>
        <span class="dia-txt">
          <strong>Produzido hoje</strong>
          <small>registrado na Cozinha</small>
        </span>
        <i class="fas fa-chevron-right dia-seta"></i>
      </button>
      <ul class="dia-lista">
        <li v-for="f in feitasHoje" :key="f.nome + f.un">
          <span>{{ f.nome }}</span>
          <b>{{ f.qtd }} {{ f.un }}</b>
        </li>
      </ul>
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
const agendadasHoje = computed(() => {
  const lotes = new Map()
  for (const p of s.producoes || []) {
    if (!p.agendado || !p.data_producao) continue
    const data = new Date(p.data_producao)
    if (Number.isNaN(data.getTime()) || iso(data) !== hoje.value) continue
    const id = p.data_producao
    const lote = lotes.get(id) || { id, descricao: String(p.descricao_lote || '').trim(), itens: [] }
    lote.itens.push({
      uuid: p.uuid,
      nome: String(p.nome_receita || p.receita_nome || 'Produção').trim(),
      qtd: Math.round((Number(p.quantidade_produzida ?? p.quantidade) || 0) * 100) / 100,
      un: p.unidade_rendimento || 'un',
    })
    lotes.set(id, lote)
  }
  return [...lotes.values()].sort((a, b) => a.id.localeCompare(b.id))
})
// Produções executadas hoje (registradas na Cozinha), distintas dos lotes agendados.
const feitasHoje = computed(() => {
  const mapa = new Map()
  for (const p of s.producoes || []) {
    if (p.agendado || !p.data_producao) continue
    const d = new Date(p.data_producao)
    if (Number.isNaN(d.getTime()) || iso(d) !== hoje.value) continue
    const nome = String(p.nome_receita || p.receita_nome || 'Produção').trim()
    const un = p.unidade_rendimento || 'un'
    const item = mapa.get(`${nome}|${un}`) || { nome, un, qtd: 0 }
    item.qtd += Number(p.quantidade_produzida ?? p.quantidade) || 0
    mapa.set(`${nome}|${un}`, item)
  }
  return [...mapa.values()]
    .map(f => ({ ...f, qtd: Math.round(f.qtd * 100) / 100 }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})
const vazio = computed(() => !atrasados.value.length && !plano.value.linhas.length && !agendadasHoje.value.length && !feitasHoje.value.length && !entregasHoje.value.length && !semData.value)

function nomes(lista, comHora = false) {
  const t = lista.slice(0, 3).map(p => {
    const n = p.clienteNome || (p.origem === 'site' ? 'Site' : 'Balcão')
    return comHora && p.horaAgendada ? `${n} ${p.horaAgendada}` : n
  }).join(', ')
  return lista.length > 3 ? `${t} e mais ${lista.length - 3}` : t
}
</script>

<style scoped>
.dia { overflow: hidden; background: var(--surface); border: 1px solid var(--border); border-radius: 24px; box-shadow: var(--shadow-md); padding: 0 14px 14px; display: flex; flex-direction: column; }
.dia-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 -14px; padding: 14px 16px; background: linear-gradient(155deg, var(--brown-dark), var(--brown) 70%, var(--brown-mid)); }
.dia-cab > div { min-width: 0; }
.dia-cab h3 { margin: 0; font-size: 1.08rem; line-height: 1.2; font-weight: 800; color: #fff; }
.dia-cab p { margin: 3px 0 0; font-size: .82rem; font-weight: 600; color: rgba(255,255,255,.72); text-transform: capitalize; }
.dia-rodando { min-height: 38px; border: 1px solid rgba(255,255,255,.2); border-radius: var(--r-full); padding: 6px 12px; font-size: .78rem; font-weight: 800; background: rgba(255,255,255,.14); color: var(--gold-light); cursor: pointer; font-family: var(--font); white-space: nowrap; }
.dia-rodando:active { background: rgba(255,255,255,.24); }
.dia > .dia-linha, .dia > .dia-bloco { margin-top: 10px; }
.dia-bloco { display: flex; flex-direction: column; gap: 6px; }
.dia-linha { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 62px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 16px; background: var(--cream); text-align: left; cursor: pointer; font-family: var(--font); transition: transform var(--t), background var(--t), border-color var(--t); }
.dia-linha:active { transform: scale(.985); background: var(--cream-deep); }
.dia-linha:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: 2px; }
.dia-linha--alerta { border-color: rgba(217,83,79,.45); background: rgba(217,83,79,.06); }
.dia-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; background: var(--gold-bg); color: var(--gold-dark); }
.dia-linha--alerta .dia-ico { background: rgba(217,83,79,.14); color: #d9534f; }
.dia-ico--prod { background: var(--brown); color: var(--gold-light); }
.dia-ico--agenda { background: var(--gold-bg); color: var(--gold-dark); }
.dia-ico--feito { background: var(--green-bg); color: var(--green); }
.dia-ico--entrega { background: var(--blue-bg); color: var(--blue); }
.dia-ico--neutro { background: var(--border); color: var(--muted); }
.dia-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dia-txt strong { font-size: .92rem; line-height: 1.3; color: var(--brown-dark); }
.dia-txt small { font-size: .78rem; line-height: 1.35; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-seta { color: var(--muted); font-size: .75rem; }
.dia-lista { list-style: none; margin: 0; padding: 2px 8px 0 54px; display: flex; flex-direction: column; gap: 5px; }
.dia-lista li { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: .86rem; line-height: 1.35; color: var(--brown-dark); }
.dia-lista b { flex-shrink: 0; padding: 2px 9px; border-radius: var(--r-full); background: var(--gold-bg); color: var(--gold-dark); font-size: .76rem; white-space: nowrap; }
.dia-aviso { margin: 0 4px 0 54px; padding: 8px 10px; border-radius: var(--r-sm); background: var(--orange-bg); font-size: .78rem; line-height: 1.4; color: var(--orange); }
.dia-vazio { margin: 10px 0 0; padding: 13px 15px; border-radius: 16px; background: var(--cream); font-size: .86rem; line-height: 1.45; color: var(--muted); text-align: center; }
@media (prefers-reduced-motion: reduce) { .dia-linha { transition: none; } }
</style>
