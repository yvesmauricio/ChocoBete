<template>
  <Teleport to="body">
    <div v-if="aberto" class="dp-backdrop" @click.self="$emit('fechar')">
      <section class="dp-sheet" role="dialog" aria-modal="true" aria-labelledby="dp-title">
        <header class="dp-head">
          <div><h2 id="dp-title">Dia de produção</h2><p>{{ dataTexto }}</p></div>
          <button type="button" class="dp-close" aria-label="Voltar" @click="$emit('fechar')"><i class="fas fa-arrow-left"></i></button>
        </header>

        <h3>Lotes do dia</h3>
        <label v-for="lote in lotes" :key="lote.id" class="dp-lote">
          <input v-model="incluidos[lote.id]" type="checkbox">
          <span><b>{{ lote.titulo }}</b><small>{{ subtituloLote(lote) }}</small></span>
        </label>

        <h3>Para derreter e pesar juntos</h3>
        <ul v-if="insumos.length" class="dp-insumos">
          <li v-for="ing in insumos" :key="ing.id">
            <div><b>{{ ing.nome }}</b><small>{{ ing.origens.join(' · ') }}</small></div>
            <strong>{{ formatarQtd(ing.total, ing.unidade) }}</strong>
          </li>
        </ul>
        <p v-else class="dp-empty">Marque ao menos um lote com insumos cadastrados.</p>

        <div class="dp-section-head">
          <h3>Receitas do dia</h3>
          <span v-if="receitas.length">{{ receitas.length }} {{ receitas.length === 1 ? 'receita' : 'receitas' }}</span>
        </div>
        <ul v-if="receitas.length" class="dp-receitas">
          <li v-for="receita in receitas" :key="receita.key" class="dp-receita">
            <div class="dp-receita-topo">
              <b class="dp-receita-nome">{{ receita.nome }}</b>
              <strong class="dp-receita-total">{{ fmtQtd(receita.qtd) }} <small>{{ receita.unidade }}</small></strong>
            </div>
            <div class="dp-receita-origens">
              <span v-for="origem in receita.origens" :key="origem.lote" class="dp-receita-origem">
                {{ origem.lote }}: <b>{{ fmtQtd(origem.qtd) }} {{ receita.unidade }}</b>
              </span>
            </div>
          </li>
        </ul>
        <p v-else class="dp-empty">Nenhuma receita nos lotes selecionados.</p>

        <template v-if="pedidosPorCliente.length">
          <h3>Quem pediu o quê</h3>
          <ul class="dp-pedidos">
            <li v-for="pedido in pedidosPorCliente" :key="pedido.id">
              <b>{{ pedido.cliente }}</b>
              <small>{{ pedido.itens.join(' · ') }}</small>
            </li>
          </ul>
        </template>

        <footer class="dp-foot">
          <button v-for="lote in selecionados" :key="lote.id" type="button" class="dp-produzir" @click="$emit('produzir', lote)">
            Produzir: {{ lote.titulo }} <i class="fas fa-chevron-right"></i>
          </button>
          <button type="button" class="dp-nova" @click="$emit('nova-producao')"><i class="fas fa-plus"></i> Nova produção</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { fmtQtd, getNowLocal } from '../utils.js'
import { useStore } from '../store.js'
import { listarPedidosCardapio } from '../db.js'
import { diaSeguinte } from '../modules/producaoPedidos.js'
import { componentesKitPedido } from '../modules/pedidoItens.js'

const props = defineProps({ aberto: Boolean, lotes: { type: Array, default: () => [] }, dataTexto: { type: String, default: '' } })
defineEmits(['fechar', 'produzir', 'nova-producao'])
const s = useStore()
const incluidos = reactive({})
const pedidos = ref([])
function subtituloLote(lote) {
  if (String(lote.data || '').includes('T08:07:07')) {
    const quantidade = String(lote.descricao_lote || '').split(',').map(nome => nome.trim()).filter(Boolean).length
    return `${quantidade} ${quantidade === 1 ? 'cliente' : 'clientes'}`
  }
  const iso = String(lote.data || '').slice(0, 10)
  return iso === getNowLocal().slice(0, 10) ? 'hoje' : (lote.descricao_lote || 'Dia a Dia')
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
    entry.origens[lote.titulo] = (entry.origens[lote.titulo] || 0) + qtd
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
    .filter(lote => String(lote.data || '').includes('T08:07:07'))
    .map(lote => diaSeguinte(String(lote.data).slice(0, 10))))
  return pedidos.value
    .filter(pedido => pedido.status !== 'cancelado' && datasEntrega.has(pedido.agendadoPara))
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

const insumos = computed(() => {
  const mapa = new Map()
  const somar = (id, nome, total, unidade, origem) => {
    const key = `${id}|${unidade}`
    const entry = mapa.get(key) || { id: key, nome, total: 0, unidade, origens: {} }
    const quantidade = Number(total) || 0
    entry.total += quantidade
    entry.origens[origem] = (entry.origens[origem] || 0) + quantidade
    mapa.set(key, entry)
  }

  for (const lote of selecionados.value) for (const item of lote.itens) {
    const receita = s.receitas.find(r => r.uuid === item.receita_id)
    const rendimento = Number(item.rendimento_base || receita?.rendimento || 1) || 1
    const qtd = Number(item.quantidade_produzida || item.quantidade) || 0
    const pseudo = { ingredientes: item.ingredientes_snapshot || receita?.ingredientes || [] }
    const mapaReceita = s.getProductionIngredients(pseudo, qtd / rendimento, 99)
    for (const entry of Object.values(mapaReceita)) {
      if (!entry.oculto && entry.tipo === 'produto') somar(entry.id, entry.nome, entry.total, entry.unidade, lote.titulo)
      for (const sub of entry.subIngredientes || []) {
        if (sub.tipo === 'produto') somar(sub.id, sub.nome, sub.total, sub.unidade, lote.titulo)
      }
    }
  }
  return [...mapa.values()].map(entry => ({ ...entry, origens: Object.entries(entry.origens).map(([nome, total]) => `${nome}: ${formatarQtd(total, entry.unidade)}`) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})
</script>

<style scoped>
.dp-backdrop { position: fixed; inset: 0; z-index: 1200; background: #3f1c1e88; display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
.dp-sheet { width: min(680px,100%); max-height: 92dvh; overflow: auto; background: var(--bg,#fbf5f3); border-radius: 22px; padding: 20px; color: var(--brown-dark,#3f1c1e); }
.dp-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.dp-head h2 { font: 400 26px var(--font-display,serif); margin: 0; }
.dp-head p { margin: 4px 0 0; color: #7a5558; }
.dp-close { width: 44px; height: 44px; border-radius: 50%; border: 1px solid #d9c3c0; background: white; color: inherit; font-size: 18px; }
.dp-sheet h3 { font: 400 21px var(--font-display,serif); margin: 22px 0 10px; }
.dp-section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-top: 22px; }
.dp-section-head h3 { margin: 0 0 10px; }
.dp-section-head > span { color: #7a5558; font-size: 12px; font-weight: 700; }
.dp-lote { display: flex; align-items: center; gap: 12px; min-height: 48px; margin: 8px 0; padding: 12px; background: #fff; border: 1px solid #eedfdc; border-radius: 14px; }
.dp-lote input { width: 20px; height: 20px; accent-color: #5f2d2f; }
.dp-lote span, .dp-insumos li div { display: grid; gap: 3px; }
.dp-lote small, .dp-insumos small { color: #7a5558; font-size: 12px; }
.dp-insumos, .dp-receitas, .dp-pedidos { list-style: none; padding: 0; margin: 0; }
.dp-insumos li { display: flex; justify-content: space-between; gap: 12px; padding: 13px 4px; border-bottom: 1px solid #eedfdc; }
.dp-insumos strong { font: 400 21px var(--font-display,serif); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dp-receitas { border-bottom: 1px solid #eedfdc; }
.dp-receita { padding: 12px 2px; border-top: 1px solid #eedfdc; }
.dp-receita-topo { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.dp-receita-nome { min-width: 0; font-size: 15px; line-height: 1.35; }
.dp-receita-total { flex-shrink: 0; font: 400 21px var(--font-display,serif); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dp-receita-total small { font: 600 12px var(--font-body,sans-serif); color: #7a5558; }
.dp-receita-origens { display: flex; flex-wrap: wrap; gap: 3px 12px; margin-top: 4px; }
.dp-receita-origem { color: #7a5558; font-size: 12px; line-height: 1.4; }
.dp-receita-origem b { font-weight: 700; color: #5f2d2f; }
.dp-pedidos li { display: grid; gap: 4px; padding: 10px 4px; border-bottom: 1px solid #eedfdc; }
.dp-pedidos small { color: #7a5558; line-height: 1.5; }
.dp-empty { color: #7a5558; }
.dp-foot { display: grid; gap: 8px; margin-top: 20px; }
.dp-produzir { min-height: 48px; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; border: 0; border-radius: 24px; background: #5f2d2f; color: #fff; font-weight: 700; text-align: left; }
.dp-nova { min-height: 48px; padding: 0 18px; border: 1px solid #d9c3c0; border-radius: 24px; background: #fff; color: #3f1c1e; font-weight: 700; text-align: center; }
@media (min-width: 700px) { .dp-backdrop { align-items: center; } .dp-sheet { max-height: 88vh; } }
</style>
