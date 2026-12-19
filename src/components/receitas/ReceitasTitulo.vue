<template>
  <div class="rt">
    <div class="rt-esq">
      <h2 class="tab-title rt-titulo">Receitas</h2>
      <button
        v-if="analiseCarregada"
        type="button"
        class="rt-status"
        :class="{ 'rt-status--alerta': qtdAlertas > 0 }"
        :aria-label="qtdAlertas ? `Análise: ${rotuloAlertas}. Abrir detalhes` : 'Análise: sem alertas. Abrir detalhes'"
        @click="emit('abrir-analise')"
      >
        <i :class="qtdAlertas ? 'fas fa-triangle-exclamation' : 'fas fa-check'" aria-hidden="true"></i>
        <span>{{ qtdAlertas ? rotuloAlertas : 'Sem alertas' }}</span>
      </button>
    </div>
    <button type="button" class="rt-menu" title="Ferramentas" aria-label="Ferramentas" @click="emit('abrir-menu')">
      <i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  analiseCarregada: { type: Boolean, default: false },
  qtdAlertas:       { type: Number,  default: 0 },
})
const emit = defineEmits(['abrir-analise', 'abrir-menu'])

const rotuloAlertas = computed(() => `${props.qtdAlertas} ${props.qtdAlertas === 1 ? 'alerta' : 'alertas'}`)
</script>

<style scoped>
.rt { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; padding: 0 4px 0 16px; }
.rt-esq { display: flex; align-items: center; gap: 10px; min-width: 0; }
.rt-titulo { flex-shrink: 0; }

/* Selo discreto: o alvo de toque é maior que o desenho (área invisível de ±8px) */
.rt-status {
  position: relative; display: inline-flex; align-items: center; gap: 5px;
  min-height: 28px; padding: 0 10px; border: 0; border-radius: var(--r-full);
  background: var(--green-bg); color: var(--green);
  font: inherit; font-size: var(--fs-mini); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: transform var(--t);
}
.rt-status::after { content: ''; position: absolute; inset: -8px -2px; }
.rt-status i { font-size: .72rem; }
.rt-status:active { transform: scale(.96); }
.rt-status:focus-visible, .rt-menu:focus-visible { outline: 3px solid var(--rc-berry, #9E3B55); outline-offset: 1px; }
.rt-status--alerta { background: var(--orange-bg); color: var(--orange); }

.rt-menu {
  display: grid; place-items: center; flex-shrink: 0;
  width: 44px; height: 44px; border: 0; border-radius: 50%;
  background: transparent; color: var(--rc-choc, #3E1F1B); font-size: 1.05rem; cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.rt-menu:active { background: rgba(62, 31, 27, .08); transform: scale(.92); }
</style>
