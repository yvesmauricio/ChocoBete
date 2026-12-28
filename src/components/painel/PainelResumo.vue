<template>
  <section v-if="verPedidos || verCompras" class="rs" aria-label="Resumo do negócio">
    <button v-if="verPedidos" type="button" class="rs-linha" @click="s.setTab('pedidos')">
      <i class="fas fa-clipboard-list rs-ico" aria-hidden="true"></i>
      <span class="rs-txt">
        <strong>{{ titulo }}</strong>
        <small v-if="proxima">Próxima entrega: {{ proxima }}</small>
      </span>
      <i class="fas fa-chevron-right rs-seta" aria-hidden="true"></i>
    </button>
    <button v-if="verCompras" type="button" class="rs-linha" @click="emit('abrir-compras')">
      <i class="fas fa-cart-shopping rs-ico" aria-hidden="true"></i>
      <span class="rs-txt"><strong>Lista de compras</strong></span>
      <i class="fas fa-chevron-right rs-seta" aria-hidden="true"></i>
    </button>
  </section>
</template>

<script setup>
import { computed, ref, watch, onMounted, onActivated, onUnmounted } from 'vue'
import { useStore } from '../../store.js'
import { listarPedidosCardapio } from '../../db.js'
import { getNowLocal } from '../../utils.js'
import { itemVisivel } from '../../modules/navegacao.js'

const props = defineProps({ modulos: { type: Array, default: () => [] } })
const emit = defineEmits(['abrir-compras'])
const s = useStore()
const verPedidos = computed(() => itemVisivel('pedidos', props.modulos))
const verCompras = computed(() => itemVisivel('insumos', props.modulos))

const pedidos = ref(null) // null = ainda carregando
async function carregar() {
  try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = null }
}
const eventos = ['pedidos-site:novos', 'pedidos:atualizados']
onMounted(() => { carregar(); eventos.forEach(e => window.addEventListener(e, carregar)) })
onActivated(carregar)
onUnmounted(() => eventos.forEach(e => window.removeEventListener(e, carregar)))
watch(() => [s.dadosVersao, s.tab], () => { if (s.tab === 'painel') carregar() })

const abertos = computed(() => (pedidos.value || []).filter(p => p.status !== 'entregue' && p.status !== 'cancelado'))
const titulo = computed(() => {
  if (!pedidos.value) return 'Pedidos'
  const n = abertos.value.length
  if (!n) return 'Nenhum pedido em aberto'
  return `${n} ${n === 1 ? 'pedido em aberto' : 'pedidos em aberto'}`
})
const proxima = computed(() => {
  const hoje = getNowLocal().slice(0, 10)
  const data = abertos.value.map(p => p.agendadoPara).filter(d => d && d >= hoje).sort()[0]
  if (!data) return ''
  if (data === hoje) return 'hoje'
  const [, mes, dia] = data.slice(0, 10).split('-')
  return `${dia}/${mes}`
})
</script>

<style scoped>
.rs { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow-sm); overflow: hidden; }
.rs-linha { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 8px 14px; border: 0; background: transparent; text-align: left; font-family: var(--font); cursor: pointer; }
.rs-linha + .rs-linha { border-top: 1px solid var(--border); }
.rs-linha:active { background: var(--cream-deep); }
.rs-linha:focus-visible { outline: 3px solid var(--pn-berry, #9E3B55); outline-offset: -3px; }
.rs-ico { flex-shrink: 0; width: 40px; text-align: center; color: var(--pn-berry, #9E3B55); }
.rs-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.rs-txt strong { font-size: .92rem; font-weight: 800; color: var(--pn-choc, #3E1F1B); }
.rs-txt small { font-size: var(--fs-mini); color: var(--muted); }
.rs-seta { color: var(--text-faint); font-size: var(--fs-mini); }
</style>
