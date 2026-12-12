<template>
  <button type="button" class="hoje" @click="$emit('abrir')">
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
import { normalizar } from '../utils.js'

defineEmits(['abrir'])
const s = useStore()
const config = ref(null)
const carregar = async () => { config.value = await carregarConfigCardapio('diaadia') }
onMounted(carregar)
onActivated(carregar)

const resumo = computed(() => {
  if (!config.value) return 'Cardápio do dia a dia'
  const n = montarItensCardapio(s.receitas, config.value, { cardapioId: 'diaadia' })
    .filter(i => normalizar(i.categoria) !== 'presentes').length
  if (!n) return 'Nada marcado ainda'
  return n === 1 ? '1 sabor no cardápio' : `${n} sabores no cardápio`
})
</script>

<style scoped>
.hoje { display: flex; align-items: center; gap: 14px; width: 100%; padding: 14px 16px; text-align: left; font-family: var(--font); cursor: pointer; border-radius: 20px; border: 1px solid rgba(244,169,189,.4); background: linear-gradient(135deg, var(--brown-dark), var(--brown)); box-shadow: 0 8px 22px rgba(42,21,4,.18); transition: transform .15s; }
.hoje:active { transform: scale(.98); }
.hoje-ico { flex-shrink: 0; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: rgba(244,169,189,.14); color: var(--gold-light); font-size: 1.15rem; }
.hoje-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.hoje-txt strong { color: #fbefd0; font-size: 1.02rem; }
.hoje-txt small { color: #dcc7a3; font-size: .82rem; }
.hoje-seta { color: var(--gold-light); font-size: .8rem; }
</style>
