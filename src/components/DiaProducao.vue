<template>
  <Teleport to="body">
    <div v-if="aberto" class="dp-tela">
      <section ref="folha" class="dp-pagina" role="dialog" aria-modal="true" aria-labelledby="dp-title" tabindex="-1" @keydown.esc="$emit('fechar')">
        <header class="dp-head">
          <button type="button" class="dp-voltar" aria-label="Voltar" @click="$emit('fechar')"><i class="fas fa-arrow-left" aria-hidden="true"></i></button>
          <div>
            <h1 id="dp-title">Dia de produção</h1>
            <p>{{ dataTexto }}</p>
          </div>
        </header>

        <section v-if="lotes.length > 1" class="pr-secao">
          <h2 class="pr-titulo">Lotes juntos</h2>
          <div class="pr-cartao">
            <label v-for="lote in lotes" :key="lote.id" class="pr-item pr-linha dp-lote">
              <input v-model="incluidos[lote.id]" type="checkbox">
              <span class="pr-nome">{{ lote.titulo }}<small>{{ subtituloLote(lote) }}</small></span>
            </label>
          </div>
        </section>

        <section class="pr-secao">
          <h2 class="pr-titulo">O que produzir</h2>
          <ul v-if="receitas.length" class="pr-cartao">
            <li v-for="receita in receitas" :key="receita.key" class="pr-item pr-linha">
              <span class="pr-nome">{{ receita.nome }}<small v-if="selecionados.length > 1">{{ receita.origens.map(o => `${o.lote}: ${fmtQtd(o.qtd)}`).join(', ') }}</small></span>
              <strong class="pr-qtd">{{ fmtQtd(receita.qtd) }} {{ receita.unidade }}</strong>
            </li>
          </ul>
          <p v-else class="dp-empty">Marque ao menos um lote.</p>
        </section>

        <section class="pr-secao">
          <h2 class="pr-titulo">Para pesar</h2>
          <template v-for="grupo in gruposInsumos" :key="grupo.nome">
            <h3 class="pr-rotulo">{{ grupo.nome }}</h3>
            <ul class="pr-cartao" :class="{ 'pr-cartao--choco': grupo.id === 0 }">
              <li v-for="ing in grupo.itens" :key="ing.id" class="pr-item">
                <div class="pr-linha">
                  <span class="pr-nome">{{ ing.nome }}<small v-if="selecionados.length > 1">{{ ing.origens.join(', ') }}</small></span>
                  <strong class="pr-qtd">{{ formatarQtd(ing.total, ing.unidade) }}</strong>
                </div>
                <div v-if="ing.subIngredientes.length" class="pr-sub"><SubComposicao :subs="ing.subIngredientes" /></div>
              </li>
            </ul>
          </template>
          <p v-if="!insumos.length" class="dp-empty">Nenhum insumo cadastrado nestas receitas.</p>
        </section>

        <section v-if="pedidosPorCliente.length" class="pr-secao">
          <h2 class="pr-titulo">Quem pediu o quê</h2>
          <ul class="pr-cartao">
            <li v-for="pedido in pedidosPorCliente" :key="pedido.id" class="pr-item pr-linha">
              <span class="pr-nome">{{ pedido.cliente }}<small v-for="(item, i) in pedido.itens" :key="i">{{ item }}</small></span>
            </li>
          </ul>
        </section>

        <footer class="dp-foot">
          <button v-for="(lote, i) in selecionados" :key="lote.id" type="button" class="dp-produzir" :class="{ 'dp-produzir--sec': i > 0 }" @click="$emit('concluir', lote)">
            Concluir produção: {{ lote.titulo }}
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { fmtQtd, getNowLocal } from '../utils.js'
import { useStore } from '../store.js'
import SubComposicao from './SubComposicao.vue'
import { listarPedidosCardapio } from '../db.js'
import { ehLotePedido, entregaDoLote } from '../modules/producaoPedidos.js'
import { grupoPesagem } from '../modules/ordemPesagem.js'
import { diaMesCurto } from '../modules/diaCurto.js'
import { componentesKitPedido } from '../modules/pedidoItens.js'

const props = defineProps({ aberto: Boolean, lotes: { type: Array, default: () => [] }, dataTexto: { type: String, default: '' } })
defineEmits(['fechar', 'concluir'])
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
    const entry = mapa.get(key) || { nome, unidade, qtd: 0, origens: {} }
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
</script>

<style src="../assets/producao-pesagem.css"></style>
<style scoped>
.dp-tela { position: fixed; inset: 0; z-index: 1200; background: var(--bg); overflow-y: auto; -webkit-overflow-scrolling: touch; }
.dp-pagina { width: 100%; max-width: 520px; min-height: 100%; margin: 0 auto; box-sizing: border-box; padding: 0 20px; display: flex; flex-direction: column; gap: 32px; color: var(--brown-dark); outline: none; }
.dp-head { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 8px; margin: 0 -20px -12px; padding: calc(14px + env(safe-area-inset-top, 0px)) 20px 12px; background: var(--bg); }
.dp-voltar { width: 48px; height: 48px; flex-shrink: 0; margin-left: -12px; border: 0; border-radius: 50%; background: transparent; color: var(--brown); font-size: 1.25rem; cursor: pointer; }
.dp-voltar:active { background: var(--gold-bg); }
.dp-head h1 { margin: 0; font: 400 1.75rem/1.15 var(--font-display, serif); font-synthesis: none; }
.dp-head p { margin: 2px 0 0; font-size: .875rem; color: var(--ink-soft); }
.dp-empty { margin: 0; font-size: .9375rem; color: var(--ink-soft); }
.dp-lote { justify-content: flex-start; cursor: pointer; }
.dp-lote input { width: 22px; height: 22px; flex-shrink: 0; accent-color: var(--brown); }
.dp-foot { position: sticky; bottom: 0; margin: auto -20px 0; padding: 12px 20px calc(16px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 8px; background: var(--bg); border-top: 1px solid var(--border); }
.dp-produzir { min-height: 54px; padding: 0 20px; border: 1px solid var(--brown); border-radius: 999px; background: var(--brown); color: #fff; font: 800 1rem var(--font-body, inherit); cursor: pointer; }
.dp-produzir--sec { background: var(--surface); border-color: var(--border2); color: var(--brown-dark); }
.dp-voltar:focus-visible, .dp-produzir:focus-visible, .dp-lote:focus-within { outline: 3px solid var(--gold-dark); outline-offset: -3px; }
</style>
