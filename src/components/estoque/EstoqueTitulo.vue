<template>
  <div class="et">
    <h2 class="tab-title et-titulo">Estoque</h2>
    <button
      v-if="carregado"
      type="button"
      class="et-status"
      :class="{ 'et-status--alerta': qtdRepor > 0 }"
      :aria-label="qtdRepor ? `${rotulo}. Ver itens para repor` : 'Estoque em dia'"
      :disabled="!qtdRepor"
      @click="emit('ver-repor')"
    >
      <i :class="qtdRepor ? 'fas fa-triangle-exclamation' : 'fas fa-check'" aria-hidden="true"></i>
      <span>{{ qtdRepor ? rotulo : 'Tudo em dia' }}</span>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  carregado: { type: Boolean, default: false },
  qtdRepor:  { type: Number,  default: 0 },
})
const emit = defineEmits(['ver-repor'])

const rotulo = computed(() => `${props.qtdRepor} para repor`)
</script>

<style scoped>
.et { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 16px; min-width: 0; }
.et-titulo { flex-shrink: 0; }

/* Mesmo selo discreto do título de Receitas: alvo de toque maior que o desenho */
.et-status {
  position: relative; display: inline-flex; align-items: center; gap: 5px;
  min-height: 28px; padding: 0 10px; border: 0; border-radius: var(--r-full);
  background: var(--green-bg); color: var(--green);
  font: inherit; font-size: var(--fs-mini); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: transform var(--t);
}
.et-status::after { content: ''; position: absolute; inset: -8px -2px; }
.et-status i { font-size: .72rem; }
.et-status:active:not(:disabled) { transform: scale(.96); }
.et-status:disabled { cursor: default; }
.et-status:focus-visible { outline: 3px solid var(--rc-berry, #9E3B55); outline-offset: 1px; }
.et-status--alerta { background: var(--orange-bg); color: var(--orange); }
</style>
