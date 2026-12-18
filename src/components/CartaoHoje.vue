<template>
  <button type="button" class="hoje" :class="{ 'hoje--tile': compacto }" @click="$emit('abrir')">
    <span class="hoje-ico"><i class="fas fa-basket-shopping"></i></span>
    <span class="hoje-txt">
      <strong>O que tenho hoje</strong>
      <small>{{ resumo }}</small>
    </span>
    <i class="fas fa-chevron-right hoje-seta"></i>
  </button>
</template>

<script setup>
import { ref, computed, onMounted, onActivated } from 'vue'
import { useStore } from '../store.js'
import { carregarConfigCardapio, montarItensCardapio } from '../composables/useCardapio.js'

defineProps({ compacto: { type: Boolean, default: false } }) // true = bloco quadrado, para ficar lado a lado com outro
defineEmits(['abrir'])
const s = useStore()
const config = ref(null)
const carregar = async () => { config.value = await carregarConfigCardapio('diaadia') }
onMounted(carregar)
onActivated(carregar)

const resumo = computed(() => {
  if (!config.value) return 'Cardápio do dia a dia'
  const n = montarItensCardapio(s.receitas, config.value, { cardapioId: 'diaadia' }).length
  if (!n) return 'Nada marcado ainda'
  return n === 1 ? '1 sabor no cardápio' : `${n} sabores no cardápio`
})
</script>

<style scoped>
/* Atalho para o cardápio do dia a dia: faixa rosada, para não competir com o painel de cacau. */
.hoje { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 72px; padding: 14px 16px; text-align: left; font-family: var(--font); cursor: pointer; border-radius: 20px; border: 1px solid rgba(212,100,132,.28); background: var(--gold-bg); transition: background var(--t); }
.hoje:active { background: #fbdde6; }
.hoje:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: 2px; }
.hoje-ico { flex-shrink: 0; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--gold); color: #fff; font-size: 1.05rem; }
.hoje-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.hoje-txt strong { font: 400 1.15rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
.hoje-txt small { color: var(--gold-dark); font-size: .84rem; font-weight: 700; }
.hoje-seta { color: var(--gold-dark); font-size: var(--fs-mini); }

/* Bloco quadrado (tela inicial da vendedora): ícone em cima, texto embaixo */
.hoje--tile { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 10px; min-height: 112px; padding: 12px; }
.hoje--tile .hoje-ico { width: 46px; height: 46px; border-radius: 16px; }
.hoje--tile .hoje-txt { flex: 0 1 auto; width: 100%; gap: 2px; }
.hoje--tile .hoje-txt strong { font-size: 1.05rem; line-height: 1.15; }
.hoje--tile .hoje-txt small { font-size: .78rem; line-height: 1.25; }
.hoje--tile .hoje-seta { display: none; }
</style>
