<template>
  <span class="aj">
    <button
      ref="botao"
      type="button"
      class="aj-btn"
      :class="{ 'aj-btn--aberto': aberto }"
      :aria-expanded="aberto"
      aria-label="Ajuda"
      @click.stop.prevent="alternar"
    >
      <i class="fas fa-circle-info" aria-hidden="true"></i>
    </button>
    <Transition name="aj-fade">
      <span v-if="aberto" class="aj-pop" role="tooltip" :style="posicao"><slot /></span>
    </Transition>
  </span>
</template>

<script setup>
import { ref, onUnmounted } from 'vue'

const LARGURA = 264, MARGEM = 12
const aberto = ref(false)
const posicao = ref({})
const botao = ref(null)

function alternar() {
  if (aberto.value) return fechar()
  // Posição fixa calculada ao abrir: nunca passa da borda da tela, mesmo para campos na coluna da direita.
  const r = botao.value.getBoundingClientRect()
  const largura = Math.min(LARGURA, window.innerWidth - MARGEM * 2)
  const esquerda = Math.min(Math.max(MARGEM, r.left - 8), window.innerWidth - largura - MARGEM)
  posicao.value = { top: r.bottom + 6 + 'px', left: esquerda + 'px', width: largura + 'px' }
  aberto.value = true
  document.addEventListener('pointerdown', fora, true)
  document.addEventListener('keydown', tecla)
  window.addEventListener('scroll', fechar, true)   // a posição é fixa: ao rolar, fecha
}
function fechar() {
  aberto.value = false
  document.removeEventListener('pointerdown', fora, true)
  document.removeEventListener('keydown', tecla)
  window.removeEventListener('scroll', fechar, true)
}
const fora = e => { if (!botao.value?.contains(e.target)) fechar() }
const tecla = e => { if (e.key === 'Escape') fechar() }
onUnmounted(fechar)
</script>

<style scoped>
.aj { display: inline-flex; align-items: center; }
/* Ícone pequeno, alvo de toque de 36px (área invisível em volta) */
.aj-btn {
  position: relative; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%;
  background: transparent; color: var(--text-faint); font-size: var(--fs-md); cursor: pointer;
}
.aj-btn::after { content: ''; position: absolute; inset: -8px; }
.aj-btn--aberto, .aj-btn:active { color: var(--accent); }
.aj-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }

.aj-pop {
  position: fixed; z-index: var(--z-popover); padding: 10px 12px; border-radius: var(--r-md);
  background: var(--ink); color: var(--surface); box-shadow: var(--shadow-md);
  font-size: var(--fs-sm); font-weight: 500; line-height: 1.45; text-transform: none; letter-spacing: 0; text-align: left;
}
.aj-fade-enter-active, .aj-fade-leave-active { transition: opacity var(--t), transform var(--t); }
.aj-fade-enter-from, .aj-fade-leave-to { opacity: 0; transform: translateY(-4px); }
@media (prefers-reduced-motion: reduce) { .aj-fade-enter-active, .aj-fade-leave-active { transition: none; } }
</style>
