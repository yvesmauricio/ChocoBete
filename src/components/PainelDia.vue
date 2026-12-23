<template>
  <section class="dia" :class="{ 'dia--calma': vazio }" aria-labelledby="dia-tit">
    <header class="dia-cab">
      <div class="dia-tit">
        <h3 id="dia-tit">Hoje</h3>
        <p>{{ vazio ? `${dataCurta} · nada agendado` : dataTexto }}</p>
      </div>
    </header>

    <div class="dia-itens">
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
            <small>para as entregas de amanhã: {{ paraAmanha.length }} {{ paraAmanha.length === 1 ? 'pedido' : 'pedidos' }}</small>
          </span>
          <i class="fas fa-chevron-right dia-seta"></i>
        </button>
        <ul class="dia-lista">
          <li v-for="l in plano.linhas" :key="l.uuid">
            <span class="dia-nome">{{ l.nome }}</span>
            <i class="dia-pontos" aria-hidden="true"></i>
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

      <!-- Repor insumos: tarefa de agora, mesmo sem nada na agenda -->
      <button v-if="repor.length" type="button" class="dia-linha" @click="s.setTab('insumos')">
        <span class="dia-ico dia-ico--rep"><i class="fas fa-boxes-stacked"></i></span>
        <span class="dia-txt">
          <strong>{{ repor.length }} {{ repor.length === 1 ? 'insumo para repor' : 'insumos para repor' }}</strong>
          <small>{{ listaCurta(repor, p => p.nome) }}</small>
        </span>
        <i class="fas fa-chevron-right dia-seta"></i>
      </button>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onActivated, onUnmounted, watch } from 'vue'
import { useStore } from '../store.js'
import { listarPedidosCardapio, configGet } from '../db.js'
import { planoDeProducao } from '../modules/producaoPedidos.js'
import { insumosParaRepor, listaCurta } from '../modules/painelSugestoes.js'

const s = useStore()
const pedidos = ref([])
const agora = ref(new Date())

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hoje = computed(() => iso(agora.value))
const amanha = computed(() => { const d = new Date(agora.value); d.setDate(d.getDate() + 1); return iso(d) })
const dataTexto = computed(() => {
  const t = agora.value.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return t.charAt(0).toUpperCase() + t.slice(1)
})

// "Sex, 18 dez" — para a faixa compacta
const dataCurta = computed(() => {
  const d = agora.value
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace(/\./g, '')
  const mes = d.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\./g, '')
  return `${sem.charAt(0).toUpperCase()}${sem.slice(1)}, ${d.getDate()} ${mes}`
})
const repor = computed(() => insumosParaRepor(s.produtos))

async function carregar() {
  agora.value = new Date()
  try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = [] }
  ajustesProducao.value = (await configGet('producao_ajustes', {})) || {}
}
const aoMudar = () => carregar()
onMounted(() => {
  carregar()
  window.addEventListener('pedidos-site:novos', aoMudar)
  window.addEventListener('pedidos:atualizados', aoMudar)
})
onActivated(carregar)
onUnmounted(() => {
  window.removeEventListener('pedidos-site:novos', aoMudar)
  window.removeEventListener('pedidos:atualizados', aoMudar)
})
watch(() => [s.dadosVersao, s.tab], () => { if (s.tab === 'painel') carregar() })

const abertos = computed(() => pedidos.value.filter(p => p.status !== 'entregue' && p.status !== 'cancelado'))
const atrasados = computed(() => abertos.value.filter(p => (p.status === 'agendado' || p.status === 'pronto') && p.agendadoPara && p.agendadoPara < hoje.value))
const entregasHoje = computed(() => abertos.value
  .filter(p => p.agendadoPara === hoje.value)
  .sort((a, b) => String(a.horaAgendada || '99').localeCompare(String(b.horaAgendada || '99'))))
const paraAmanha = computed(() => abertos.value.filter(p => p.status !== 'pronto' && p.agendadoPara === amanha.value))
const semData = computed(() => abertos.value.filter(p => !p.agendadoPara).length)
const ajustesProducao = ref({})
const plano = computed(() => planoDeProducao(paraAmanha.value, s.receitas || [], ajustesProducao.value[amanha.value] || {}))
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
/* Painel de cacau que abre o Painel: ocupa a largura toda, logo abaixo do cabeçalho.
   Só aqui o app usa fundo escuro grande; o resto da tela fica no papel claro. */
.dia {
  position: relative; display: flex; flex-direction: column; gap: 6px;
  padding: 20px 18px 22px;
  border-radius: 0 0 28px 28px;
  color: #fbe3e9;
  background:
    radial-gradient(90% 120% at 100% -20%, rgba(244,169,189,.20) 0%, rgba(244,169,189,0) 55%),
    linear-gradient(180deg, var(--brown) 0%, var(--brown-dark) 100%);
}
.dia::after { content: ''; position: absolute; left: 22px; right: 22px; bottom: 0; height: 1px; background: linear-gradient(90deg, transparent, rgba(244,169,189,.6), transparent); }
.dia-cab { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.dia-tit h3 { margin: 0; font: 400 2.1rem/1.05 var(--font-display); letter-spacing: -.01em; color: #fff; font-synthesis: none; }
.dia-tit p { margin: 6px 0 0; font-size: .86rem; font-weight: 600; color: var(--gold-light); }
.dia-rodando { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; margin-top: 4px; padding: 0 14px; border: 1px solid rgba(244,169,189,.45); border-radius: 999px; background: rgba(244,169,189,.12); color: #fff; font: 700 .78rem var(--font); cursor: pointer; }
.dia-ponto { width: 8px; height: 8px; border-radius: 50%; background: var(--gold-light); animation: dia-pulso 1.8s ease-in-out infinite; }
@keyframes dia-pulso { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.7); } }

.dia-itens { display: flex; flex-direction: column; }
.dia-bloco { display: flex; flex-direction: column; }
.dia-linha { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 64px; padding: 12px 2px; border: 0; border-top: 1px solid rgba(244,169,189,.18); background: transparent; color: inherit; text-align: left; cursor: pointer; font-family: var(--font); }
.dia-itens > :first-child { border-top: 0; }
.dia-itens > .dia-bloco:first-child > .dia-linha { border-top: 0; }
.dia-linha:active { background: rgba(255,255,255,.05); }
.dia-linha:focus-visible { outline: 3px solid var(--gold-light); outline-offset: 2px; border-radius: 10px; }
.dia-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: rgba(244,169,189,.16); color: var(--gold-light); font-size: .95rem; }
.dia-ico--prod { background: var(--gold-light); color: var(--brown-dark); }
.dia-ico--entrega { background: rgba(255,255,255,.14); color: #fff; }
.dia-ico--neutro { background: rgba(255,255,255,.1); color: #e8c9cf; }
.dia-linha--alerta .dia-ico { background: #ff7a6e; color: #3f1c1e; }
.dia-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dia-txt strong { font-size: 1rem; font-weight: 800; color: #fff; }
.dia-txt small { font-size: var(--fs-mini); color: #e6c3cb; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dia-linha--alerta .dia-txt strong { color: #ffb3aa; }
.dia-seta { color: var(--gold-light); font-size: var(--fs-mini); opacity: .8; }

/* Lista de produção: nome ........ quantidade (mesma linguagem pontilhada do cardápio) */
.dia-lista { list-style: none; margin: 0 0 8px; padding: 0 4px 0 52px; display: flex; flex-direction: column; gap: 7px; }
.dia-lista li { display: flex; align-items: baseline; gap: 8px; font-size: .92rem; color: #fff; }
.dia-nome { min-width: 0; }
.dia-pontos { flex: 1; min-width: 12px; border-bottom: 2px dotted rgba(244,169,189,.45); transform: translateY(-3px); }
.dia-lista b { white-space: nowrap; font-weight: 800; color: var(--gold-light); font-variant-numeric: tabular-nums; }
.dia-aviso { margin: 0 4px 8px 52px; font-size: var(--fs-mini); color: #e6c3cb; }

.dia-ico--rep { background: #ff7a6e; color: #3f1c1e; }

/* Agenda vazia: faixa clara de uma linha, sem o bloco escuro. Só repor insumos (se houver) aparece abaixo. */
.dia--calma {
  margin: 16px 16px 0; padding: 4px 14px; gap: 0;
  border: 1px solid var(--border); border-radius: var(--r-lg);
  background: var(--surface); color: var(--brown-dark); box-shadow: var(--shadow-sm);
}
.dia--calma::after { display: none; }
.dia--calma .dia-cab { margin: 0; min-height: 48px; align-items: center; }
.dia--calma .dia-tit { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.dia--calma .dia-tit h3 { font-size: 1.15rem; line-height: 1.2; color: var(--brown-dark); }
.dia--calma .dia-tit p { margin: 0; font-size: .9rem; color: var(--muted); }
.dia--calma .dia-linha { border-top-color: var(--border); }
.dia--calma .dia-itens > :first-child { border-top: 1px solid var(--border); }
.dia--calma .dia-linha:active { background: var(--cream-deep); }
.dia--calma .dia-linha:focus-visible { outline-color: rgba(138,72,76,.4); }
.dia--calma .dia-txt strong { color: var(--brown-dark); }
.dia--calma .dia-txt small { color: var(--muted); }
.dia--calma .dia-seta { color: var(--text-faint); }
.dia--calma .dia-ico--rep { background: #fde3df; color: #b4372d; }

@media (prefers-reduced-motion: reduce) { .dia-ponto { animation: none; } }
</style>
