<template>
  <button type="button" class="hoje" :class="{ 'hoje--tile': compacto }" @click="$emit('abrir')">
    <span class="hoje-ico"><i :class="icone" aria-hidden="true"></i></span>
    <span class="hoje-txt">
      <strong>{{ titulo }}</strong>
      <small>{{ texto || resumo }}</small>
    </span>
    <i class="fas fa-chevron-right hoje-seta"></i>
  </button>
</template>

<script setup>
import { ref, computed, onMounted, onActivated } from 'vue'
import { useStore } from '../store.js'
import { carregarConfigCardapio, montarItensCardapio } from '../composables/useCardapio.js'

const props = defineProps({
  compacto: { type: Boolean, default: false }, // true = bloco quadrado, para ficar lado a lado com outro
  // Sem estas props é o "O que tenho hoje"; com elas, a mesma linha serve a outra ação.
  titulo: { type: String, default: 'O que tenho hoje' },
  texto: { type: String, default: '' },
  icone: { type: String, default: 'fas fa-store' },
})
defineEmits(['abrir'])
const s = useStore()
const config = ref(null)
// Linha reaproveitada com texto próprio (Editar cardápio) não carrega
// a config do dia a dia: o resumo nem aparece.
const carregar = async () => { if (!props.texto) config.value = await carregarConfigCardapio('diaadia') }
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
/* Linha de ação do cardápio: ícone, título, resumo e seta. */
.hoje { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 10px 14px 10px 12px; text-align: left; font-family: var(--font); cursor: pointer; border-radius: var(--r-lg); border: 1px solid var(--border); background: var(--surface); transition: background var(--t), transform var(--t); }
.hoje:active { background: var(--accent-soft); transform: scale(.99); }
.hoje:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.hoje-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-xl); }
.hoje-txt { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.hoje-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--ink); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.hoje-txt small { color: var(--accent); font-size: var(--fs-sm); font-weight: 700; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.hoje-seta { flex-shrink: 0; color: var(--accent); font-size: var(--fs-sm); }

/* Bloco compacto (tela inicial da vendedora): ícone em cima, texto embaixo — alinhado ao "Enviar cardápio" */
.hoje--tile { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 10px; min-height: 96px; padding: 14px; border-radius: var(--r-lg); box-shadow: var(--shadow-sm); }
.hoje--tile .hoje-ico { width: 36px; height: 36px; border-radius: var(--r-md); font-size: var(--fs-md); }
.hoje--tile .hoje-txt { flex: 0 1 auto; width: 100%; gap: 1px; }
.hoje--tile .hoje-txt strong { font: 800 var(--fs-xl)/1.15 var(--font); overflow-wrap: break-word; }
.hoje--tile .hoje-txt small { font-size: var(--fs-xs); line-height: 1.25; white-space: normal; overflow: visible; text-overflow: clip; }
.hoje--tile .hoje-seta { display: none; }
</style>
