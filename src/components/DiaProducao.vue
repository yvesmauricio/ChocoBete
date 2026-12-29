<template>
  <Teleport to="body">
    <div v-if="aberto" class="dp-tela">
      <section ref="folha" class="dp-pagina" role="dialog" aria-modal="true" aria-labelledby="dp-title" tabindex="-1" @keydown.esc="$emit('fechar')">
        <div class="dp-topo">
          <header class="dp-head">
            <button type="button" class="dp-voltar" aria-label="Voltar" @click="$emit('fechar')"><i class="fas fa-arrow-left" aria-hidden="true"></i></button>
            <div class="dp-head-txt">
              <h1 id="dp-title">Dia de produção</h1>
              <p>{{ dataTexto }}</p>
            </div>
          </header>

          <div class="dp-prog" :class="{ 'dp-prog--ok': totalEtapas > 0 && percentual === 100 }" role="group" aria-label="Progresso da produção">
            <div class="dp-prog-linha">
              <span>Progresso: <b>{{ feitasEtapas }}/{{ totalEtapas }}</b> etapas</span>
              <b class="dp-prog-pct">{{ percentual }}%</b>
            </div>
            <div class="dp-prog-trilho" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percentual">
              <div class="dp-prog-barra" :style="{ width: percentual + '%' }"></div>
            </div>
          </div>

          <div class="dp-abas" role="tablist" aria-label="Etapas da produção">
            <button type="button" role="tab" class="dp-aba" :class="{ 'dp-aba--ativa': aba === 'pesar' }" :aria-selected="aba === 'pesar'" @click="aba = 'pesar'">
              Para pesar<span class="dp-aba-n"> ({{ totalPesar }})</span>
            </button>
            <button type="button" role="tab" class="dp-aba" :class="{ 'dp-aba--ativa': aba === 'montar' }" :aria-selected="aba === 'montar'" @click="aba = 'montar'">
              Para montar<span class="dp-aba-n"> ({{ totalMontar }})</span>
            </button>
          </div>
        </div>

        <section v-if="lotes.length > 1" class="dp-secao">
          <h2 class="dp-titulo">Lotes juntos</h2>
          <div class="dp-cartao">
            <label v-for="lote in lotes" :key="lote.id" class="dp-lote">
              <input v-model="incluidos[lote.id]" type="checkbox">
              <span class="dp-nome">{{ lote.titulo }}<small>{{ subtituloLote(lote) }}</small></span>
            </label>
          </div>
        </section>

        <!-- Aba 1: Para pesar -->
        <section v-show="aba === 'pesar'" class="dp-secao" role="tabpanel">
          <template v-for="grupo in gruposInsumos" :key="grupo.nome">
            <h3 class="dp-rotulo">{{ grupo.nome }}</h3>
            <ul class="dp-cartao" :class="{ 'dp-cartao--choco': grupo.id === 0 }">
              <li v-for="ing in grupo.itens" :key="ing.id" class="dp-item" :class="{ 'dp-item--feito': marcados[idPesar(ing)] }">
                <button type="button" role="checkbox" class="dp-linha" :aria-checked="!!marcados[idPesar(ing)]" @click="alternar(idPesar(ing))">
                  <span class="dp-box" aria-hidden="true"><i class="fas fa-check"></i></span>
                  <span class="dp-nome">{{ ing.nome }}<small v-if="selecionados.length > 1">{{ ing.origens.join(', ') }}</small></span>
                  <strong class="dp-qtd">{{ formatarPesagem(ing.total, ing.unidade) }}</strong>
                </button>
                <div v-if="ing.subIngredientes.length" class="dp-sub"><SubComposicao :subs="ing.subIngredientes" :formatar="formatarPesagem" /></div>
              </li>
            </ul>
          </template>
          <p v-if="!insumos.length" class="dp-empty">Nenhum insumo cadastrado nestas receitas.</p>
        </section>

        <!-- Aba 2: Para montar -->
        <section v-show="aba === 'montar'" class="dp-secao" role="tabpanel">
          <ul v-if="montar.length" class="dp-cartao">
            <li v-for="receita in montar" :key="receita.key" class="dp-item" :class="{ 'dp-item--feito': marcados[idMontar(receita)] }">
              <button type="button" role="checkbox" class="dp-linha" :aria-checked="!!marcados[idMontar(receita)]" @click="alternar(idMontar(receita))">
                <span class="dp-box" aria-hidden="true"><i class="fas fa-check"></i></span>
                <span class="dp-nome">{{ receita.nome }}<small v-if="selecionados.length > 1">{{ receita.origens.map(o => `${o.lote}: ${fmtQtd(o.qtd)}`).join(', ') }}</small></span>
                <strong class="dp-qtd">{{ fmtQtd(receita.qtd) }} {{ receita.unidade }}</strong>
              </button>
            </li>
          </ul>
          <p v-else class="dp-empty">Marque ao menos um lote.</p>

          <template v-if="pedidosPorCliente.length">
            <h3 class="dp-rotulo">Quem pediu o quê</h3>
            <ul class="dp-cartao">
              <li v-for="pedido in pedidosPorCliente" :key="pedido.id" class="dp-item dp-pedido">
                <span class="dp-nome">{{ pedido.cliente }}<small v-for="(item, i) in pedido.itens" :key="i">{{ item }}</small></span>
              </li>
            </ul>
          </template>
        </section>

        <footer class="dp-foot">
          <div v-if="escolhendoLote" class="dp-escolha" role="menu">
            <button v-for="lote in selecionados" :key="lote.id" type="button" role="menuitem" class="dp-escolha-btn" @click="$emit('concluir', lote)">
              Concluir: {{ lote.titulo }}
            </button>
          </div>
          <div class="dp-acoes">
            <button type="button" class="dp-btn dp-btn--sec" :disabled="!selecionados.length" @click="irParaEtiquetas"><span aria-hidden="true">🏷️</span> Etiquetas</button>
            <button type="button" class="dp-btn dp-btn--pri" :disabled="!selecionados.length" :aria-expanded="selecionados.length > 1 ? escolhendoLote : undefined" @click="concluirProducao">Concluir produção</button>
          </div>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { fmtQtd, getNowLocal, textoEtiquetaReceita, limparApenasSabor } from '../utils.js'
import { useStore } from '../store.js'
import SubComposicao from './SubComposicao.vue'
import { listarPedidosCardapio } from '../db.js'
import { ehLotePedido, entregaDoLote } from '../modules/producaoPedidos.js'
import { grupoPesagem } from '../modules/ordemPesagem.js'
import { diaMesCurto } from '../modules/diaCurto.js'
import { componentesKitPedido } from '../modules/pedidoItens.js'

const props = defineProps({ aberto: Boolean, lotes: { type: Array, default: () => [] }, dataTexto: { type: String, default: '' } })
const emit = defineEmits(['fechar', 'concluir'])
const s = useStore()
const incluidos = reactive({})
const folha = ref(null)
const pedidos = ref([])
function subtituloLote(lote) {
  if (ehLotePedido(lote.data)) {
    const quantidade = String(lote.descricao_lote || '').split(',').map(nome => nome.trim()).filter(Boolean).length
    return `${quantidade} ${quantidade === 1 ? 'cliente' : 'clientes'}`
  }
  const iso = String(lote.data || '').slice(0, 10)
  return iso === getNowLocal().slice(0, 10) ? 'hoje' : (lote.descricao_lote || 'Dia a Dia')
}
// Rótulo curto de onde vem cada parte: "Entrega 17/12" ou o nome do lote
function rotuloOrigem(lote) {
  return ehLotePedido(lote.data)
    ? `Entrega ${diaMesCurto(entregaDoLote(lote.data))}`
    : lote.titulo
}
function formatarQtd(total, unidade) {
  return unidade === 'g' && total >= 1000
    ? fmtQtd(total / 1000, 'kg')
    : fmtQtd(total, unidade)
}

watch(() => props.lotes, (lotes) => {
  for (const lote of lotes) if (incluidos[lote.id] === undefined) incluidos[lote.id] = true
}, { immediate: true })
watch(() => props.aberto, async (aberto) => {
  if (!aberto) return
  aba.value = 'pesar'
  escolhendoLote.value = false
  for (const lote of props.lotes) incluidos[lote.id] = true // sempre abre com tudo marcado
  nextTick(() => folha.value?.focus())
  try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = [] }
}, { immediate: true })

const selecionados = computed(() => props.lotes.filter(lote => incluidos[lote.id]))
const receitas = computed(() => {
  const mapa = new Map()
  for (const lote of selecionados.value) for (const item of lote.itens) {
    const nome = item.nome_receita || item.receita_nome || 'Receita'
    const unidade = item.unidade_rendimento || 'un'
    const key = `${nome}|${unidade}`
    const qtd = Number(item.quantidade_produzida || item.quantidade) || 0
    const entry = mapa.get(key) || { nome, unidade, qtd: 0, origens: {}, intermediaria: !!(item.eh_intermediaria || s.receitas.find(r => r.uuid === item.receita_id)?.eh_intermediaria) }
    entry.qtd += qtd
    entry.origens[rotuloOrigem(lote)] = (entry.origens[rotuloOrigem(lote)] || 0) + qtd
    mapa.set(key, entry)
  }
  return [...mapa.entries()]
    .map(([key, entry]) => ({
      ...entry,
      key,
      origens: Object.entries(entry.origens).map(([lote, qtd]) => ({ lote, qtd }))
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})

const pedidosPorCliente = computed(() => {
  const datasEntrega = new Set(selecionados.value
    .filter(lote => ehLotePedido(lote.data))
    .map(lote => entregaDoLote(lote.data)))
  return pedidos.value
    // só quem ainda falta produzir: pronto e entregue já estão em "Feitos"
    .filter(pedido => pedido.status === 'agendado' && datasEntrega.has(pedido.agendadoPara))
    .map(pedido => {
      const itens = (pedido.itens || []).flatMap(item => {
        const componentes = componentesKitPedido(item)
        const partes = componentes.length ? componentes : [item]
        return partes.map(parte => `${fmtQtd(parte.qtd)} ${parte.nome}`)
      })
      return { id: pedido.uuid || pedido.id || `${pedido.clienteNome}-${pedido.agendadoPara}`, cliente: pedido.clienteNome || 'Balcão', itens }
    })
    .filter(pedido => pedido.itens.length)
})

// Mesma leitura do "Total para pesar" da Cozinha: cada linha soma só o que a receita leva direto.
// Recheio é uma linha própria, com a composição embaixo; o chocolate dele NÃO entra no chocolate de cima.
const insumos = computed(() => {
  const mapa = new Map()
  for (const lote of selecionados.value) for (const item of lote.itens) {
    const receita = s.receitas.find(r => r.uuid === item.receita_id)
    const rendimento = Number(item.rendimento_base || receita?.rendimento || 1) || 1
    const qtd = Number(item.quantidade_produzida || item.quantidade) || 0
    const pseudo = { eh_intermediaria: item.eh_intermediaria, ingredientes: item.ingredientes_snapshot || receita?.ingredientes || [] }
    const origem = rotuloOrigem(lote)
    for (const [key, ing] of Object.entries(s.getProductionIngredients(pseudo, qtd / rendimento, 6))) {
      if (ing.oculto) continue
      const entry = mapa.get(key) || { id: key, nome: ing.nome, tipo: ing.tipo, unidade: ing.unidade, total: 0, origens: {}, subs: new Map() }
      entry.total += Number(ing.total) || 0
      entry.origens[origem] = (entry.origens[origem] || 0) + (Number(ing.total) || 0)
      for (const sub of ing.subIngredientes || []) {
        const atual = entry.subs.get(sub.chave)
        if (atual) atual.total += sub.total
        else entry.subs.set(sub.chave, { ...sub })
      }
      mapa.set(key, entry)
    }
  }
  const inteiro = (total, unidade) => unidade === 'un' ? Math.ceil(total - 0.001) : total
  return [...mapa.values()].map(entry => ({
    ...entry,
    total: inteiro(entry.total, entry.unidade),
    subIngredientes: emArvore([...entry.subs.values()]),
    origens: Object.entries(entry.origens).map(([nome, total]) => `${nome}: ${formatarQtd(total, entry.unidade)}`)
  }))
    // chocolates, depois recheios, depois os demais insumos (A–Z)
    .sort((a, b) => grupoPesagem(a) - grupoPesagem(b) || a.nome.localeCompare(b.nome, 'pt-BR'))
})

const gruposInsumos = computed(() => ['Chocolate', 'Recheios', 'Outros insumos']
  .map((nome, id) => ({ id, nome, itens: insumos.value.filter(i => grupoPesagem(i) === id) }))
  .filter(g => g.itens.length))

// Pai seguido dos filhos (receita dentro de receita)
function emArvore(lista, pai = '') {
  return lista.filter(x => (x.paiChave || '') === pai).flatMap(x => [x, ...emArvore(lista, x.chave)])
}

// ── Prancheta: arredondamento para balança de cozinha ──
// g/ml: inteiro a partir de 10; uma casa só abaixo disso. 1000 g+ vira kg (como antes).
function formatarPesagem(total, unidade) {
  const n = Number(total) || 0
  if (unidade === 'g' && n >= 1000) return fmtQtd(n / 1000, 'kg')
  if (unidade === 'g' || unidade === 'ml') {
    if (n >= 10) return `${Math.round(n).toLocaleString('pt-BR')} ${unidade}`
    return `${(Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unidade}`
  }
  return fmtQtd(n, unidade)
}

// ── Abas e listas ──
const aba = ref('pesar')
const escolhendoLote = ref(false)
// "Para montar": produtos finais (receitas intermediárias já aparecem em "Para pesar" como recheio/base).
// Se o lote só tem intermediárias, mostra todas para a aba não ficar vazia.
const montar = computed(() => {
  const finais = receitas.value.filter(r => !r.intermediaria)
  return finais.length ? finais : receitas.value
})

// ── Progresso salvo no aparelho (sobrevive a minimizar o app / recarregar) ──
const CHAVE_PROGRESSO = 'cb_dia_producao_progresso_v1'
const VALIDADE_MS = 48 * 3600 * 1000
const marcados = reactive({})
const lerProgresso = () => { try { return JSON.parse(localStorage.getItem(CHAVE_PROGRESSO)) || {} } catch { return {} } }
const sessao = computed(() => selecionados.value.length
  ? `${props.dataTexto}|${selecionados.value.map(l => l.id).sort().join(',')}`
  : '')
let carregando = false
watch([sessao, () => props.aberto], ([chave, aberto]) => {
  if (!aberto || !chave) return
  carregando = true
  for (const k of Object.keys(marcados)) delete marcados[k]
  Object.assign(marcados, lerProgresso()[chave]?.marcados || {})
  nextTick(() => { carregando = false })
}, { immediate: true })
watch(marcados, () => {
  if (carregando || !sessao.value) return
  try {
    const tudo = lerProgresso()
    const agora = Date.now()
    for (const [k, v] of Object.entries(tudo)) if (!v?.t || agora - v.t > VALIDADE_MS) delete tudo[k]
    const feitos = Object.fromEntries(Object.entries(marcados).filter(([, v]) => v))
    if (Object.keys(feitos).length) tudo[sessao.value] = { t: agora, marcados: feitos }
    else delete tudo[sessao.value]
    localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(tudo))
  } catch { /* sem espaço: o progresso segue só na tela */ }
}, { deep: true })

const alternar = (id) => { marcados[id] = !marcados[id] }
const idPesar = (ing) => `p:${ing.id}`
const idMontar = (r) => `m:${r.key}`
const totalPesar = computed(() => insumos.value.length)
const totalMontar = computed(() => montar.value.length)
const feitosPesar = computed(() => insumos.value.filter(i => marcados[idPesar(i)]).length)
const feitosMontar = computed(() => montar.value.filter(r => marcados[idMontar(r)]).length)
const totalEtapas = computed(() => totalPesar.value + totalMontar.value)
const feitasEtapas = computed(() => feitosPesar.value + feitosMontar.value)
const percentual = computed(() => totalEtapas.value ? Math.round(feitasEtapas.value / totalEtapas.value * 100) : 0)

// ── Rodapé ──
// Manda os produtos e quantidades desta produção para a fila do Gestor de Etiquetas
// (mesmo sinal que o botão "Etiqueta" da tela de Produção usa) e abre a tela de Etiquetas.
function irParaEtiquetas() {
  const mapa = new Map()
  for (const lote of selecionados.value) for (const item of lote.itens) {
    const receita = s.receitas.find(r => r.uuid === item.receita_id)
    if (item.eh_intermediaria || receita?.eh_intermediaria) continue
    const texto = receita ? textoEtiquetaReceita(receita) : limparApenasSabor(item.nome_receita || item.receita_nome)
    const qtd = Number(item.quantidade_produzida || item.quantidade) || 0
    if (!texto || qtd <= 0) continue
    mapa.set(texto, (mapa.get(texto) || 0) + qtd)
  }
  if (!mapa.size) return s.notify('Não há produtos para etiquetar nesta produção.', 'error')
  s.etiquetasPreSelecao = [...mapa.entries()].map(([texto, qtd]) => ({ texto, qtd }))
  emit('fechar')
  s.setTab('etiquetas')
}
function concluirProducao() {
  if (selecionados.value.length === 1) emit('concluir', selecionados.value[0])
  else if (selecionados.value.length > 1) escolhendoLote.value = !escolhendoLote.value
}
</script>

<style scoped>
.dp-tela { position: fixed; inset: 0; z-index: var(--z-popover); background: var(--bg); overflow-y: auto; -webkit-overflow-scrolling: touch; }
.dp-pagina { width: 100%; max-width: 520px; min-height: 100%; margin: 0 auto; box-sizing: border-box; padding: 0 16px; display: flex; flex-direction: column; gap: 16px; color: var(--brown-dark); outline: none; }

/* Topo fixo: título + progresso + abas */
.dp-topo { position: sticky; top: 0; z-index: 3; margin: 0 -16px; padding: 0 16px; background: var(--bg); }
.dp-head { display: flex; align-items: center; gap: 4px; padding: calc(8px + env(safe-area-inset-top, 0px)) 0 8px; }
.dp-voltar { width: 48px; height: 48px; flex-shrink: 0; margin-left: -12px; border: 0; border-radius: 50%; background: transparent; color: var(--brown); font-size: var(--fs-3xl); cursor: pointer; }
.dp-voltar:active { background: var(--gold-bg); }
.dp-head-txt { min-width: 0; }
.dp-head h1 { margin: 0; font: 400 var(--fs-5xl)/1.15 var(--font-display); font-synthesis: none; }
.dp-head p { margin: 2px 0 0; font-size: var(--fs-md); color: var(--muted); }

.dp-prog { padding: 10px 14px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); box-shadow: var(--shadow-sm); }
.dp-prog-linha { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; font-size: var(--fs-md); font-weight: 600; color: var(--muted); }
.dp-prog-linha b { color: var(--ink); }
.dp-prog-pct { font-family: var(--mono); font-size: var(--fs-xl); }
.dp-prog-trilho { height: 8px; margin-top: 8px; border-radius: var(--r-full); background: var(--cream-deep); overflow: hidden; }
.dp-prog-barra { height: 100%; border-radius: var(--r-full); background: var(--ink); transition: width .3s ease, background-color .3s; }
.dp-prog--ok .dp-prog-barra { background: var(--green); }
.dp-prog--ok .dp-prog-pct { color: var(--green); }

.dp-abas { display: grid; grid-template-columns: 1fr 1fr; margin-top: 8px; border-bottom: 1px solid var(--border); }
.dp-aba {
  position: relative; min-height: 48px; padding: 0 4px; border: 0; background: transparent; cursor: pointer;
  font: inherit; font-size: var(--fs-lg); font-weight: 700; color: var(--muted); white-space: nowrap; transition: color var(--t);
}
.dp-aba-n { font-weight: 600; opacity: .8; }
.dp-aba::after { content: ''; position: absolute; left: 12%; right: 12%; bottom: -1px; height: 2px; border-radius: var(--r-xs) var(--r-xs) 0 0; background: var(--ink); transform: scaleX(0); transition: transform var(--t); }
.dp-aba--ativa { color: var(--ink); }
.dp-aba--ativa::after { transform: scaleX(1); }
.dp-aba:active { background: rgba(62, 31, 27, .05); }

/* Listas */
.dp-secao { display: flex; flex-direction: column; gap: 10px; }
.dp-titulo { margin: 0; font: 400 var(--fs-3xl)/1.2 var(--font-display); font-synthesis: none; }
.dp-rotulo { margin: 6px 0 0; font-size: var(--fs-md); font-weight: 700; color: var(--muted); }
.dp-empty { margin: 0; font-size: var(--fs-lg); color: var(--muted); }
.dp-cartao { margin: 0; padding: 0; list-style: none; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; }
.dp-item + .dp-item { border-top: 1px solid var(--border); }
.dp-linha {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 12px 14px; box-sizing: border-box;
  border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: background-color var(--t);
}
.dp-linha:active { background: rgba(62, 31, 27, .06); }
.dp-nome { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: var(--fs-xl); font-weight: 700; line-height: 1.3; color: var(--brown-dark); overflow-wrap: anywhere; }
.dp-nome small { font-size: var(--fs-sm); font-weight: 500; line-height: 1.4; color: var(--muted); }
.dp-qtd { flex: none; max-width: 45%; text-align: right; font-size: var(--fs-2xl); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--brown-dark); }

/* Checkbox grande (28px) */
.dp-box { flex: none; width: 28px; height: 28px; display: grid; place-items: center; border: 2px solid var(--border2); border-radius: var(--r-s); background: var(--surface); color: transparent; font-size: var(--fs-md); transition: background-color var(--t), border-color var(--t), color .15s; }
.dp-item--feito { background: rgba(26, 122, 69, .07); }
.dp-item--feito .dp-box { background: var(--green); border-color: var(--green); color: var(--surface); }
.dp-item--feito .dp-nome > :first-child, .dp-item--feito .dp-qtd { text-decoration: line-through; text-decoration-thickness: 1px; }
.dp-item--feito .dp-nome, .dp-item--feito .dp-qtd { color: var(--muted); }

/* Chocolate: card escuro */
.dp-cartao--choco { background: var(--ink); border-color: var(--ink); }
.dp-cartao--choco .dp-item + .dp-item { border-color: rgba(244, 169, 189, .22); }
.dp-cartao--choco .dp-linha { min-height: 72px; }
.dp-cartao--choco .dp-linha:active { background: rgba(255, 255, 255, .08); }
.dp-cartao--choco .dp-nome, .dp-cartao--choco .dp-qtd { color: var(--surface); }
.dp-cartao--choco .dp-qtd { color: var(--gold-light); font-size: var(--fs-4xl); }
.dp-cartao--choco .dp-nome small { color: var(--rose-border); }
.dp-cartao--choco .dp-box { background: transparent; border-color: rgba(255, 255, 255, .6); }
.dp-cartao--choco .dp-item--feito { background: rgba(26, 122, 69, .28); }
.dp-cartao--choco .dp-item--feito .dp-box { background: #3fbf7f; border-color: #3fbf7f; }
.dp-cartao--choco .dp-item--feito .dp-nome, .dp-cartao--choco .dp-item--feito .dp-qtd { color: rgba(255, 255, 255, .6); }

/* Sub-ingredientes do recheio (indentados sob o checkbox) */
.dp-sub { padding: 0 14px 12px 54px; }
.dp-sub :deep(.sub-composicao) { margin: 0; padding: 8px 12px; gap: 4px; background: var(--cream-deep); border-radius: var(--r-md); }
.dp-sub :deep(.plan-sub-item) { align-items: baseline; font-size: var(--fs-md); line-height: 1.4; color: var(--brown); }
.dp-sub :deep(.plan-sub-item > span:first-child) { min-width: 0; overflow-wrap: anywhere; }
.dp-sub :deep(.plan-sub-item > span:last-child) { flex: none; white-space: nowrap; font-weight: 700; font-variant-numeric: tabular-nums; }
.dp-sub :deep(.c-brown) { display: none; }
.dp-item--feito .dp-sub { opacity: .55; }

.dp-pedido { padding: 12px 14px; }
.dp-lote { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 14px; cursor: pointer; }
.dp-lote + .dp-lote { border-top: 1px solid var(--border); }
.dp-lote input { width: 24px; height: 24px; flex-shrink: 0; accent-color: var(--ink); }

/* Rodapé fixo */
.dp-foot { position: sticky; bottom: 0; z-index: 3; margin: auto -16px 0; padding: 10px 16px calc(12px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 8px; background: var(--bg); border-top: 1px solid var(--border); box-shadow: 0 -4px 14px rgba(62, 31, 27, .06); }
.dp-acoes { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; }
.dp-btn { min-height: 52px; min-width: 0; padding: 0 12px; border-radius: var(--r-full); font: 800 var(--fs-lg) var(--font); white-space: nowrap; cursor: pointer; }
.dp-btn:disabled { opacity: .5; cursor: default; }
.dp-btn--sec { background: var(--surface); color: var(--ink); border: 1.5px solid var(--ink); }
.dp-btn--pri { background: var(--ink); color: var(--surface); border: 1.5px solid var(--ink); }
.dp-btn:active:not(:disabled) { transform: scale(.97); }
.dp-escolha { display: flex; flex-direction: column; gap: 6px; }
.dp-escolha-btn { min-height: 48px; padding: 0 16px; border: 1px solid var(--border2); border-radius: var(--r-md); background: var(--surface); color: var(--ink); font: 700 var(--fs-lg) var(--font); text-align: left; cursor: pointer; overflow-wrap: anywhere; }

.dp-voltar:focus-visible, .dp-btn:focus-visible, .dp-aba:focus-visible, .dp-linha:focus-visible, .dp-escolha-btn:focus-visible, .dp-lote:focus-within { outline: 3px solid var(--accent); outline-offset: -3px; }
@media (prefers-reduced-motion: reduce) { .dp-prog-barra, .dp-aba::after, .dp-box { transition: none; } }
</style>
