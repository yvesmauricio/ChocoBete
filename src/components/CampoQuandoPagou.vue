<template>
  <div class="qp">
    <span class="qp-rot" :id="rotId">Quando pagou?</span>
    <div class="qp-chips" role="group" :aria-labelledby="rotId">
      <button type="button" class="qp-chip" :class="{ ativo: modelValue === dHoje }" @click="escolher(dHoje)">Hoje</button>
      <button type="button" class="qp-chip" :class="{ ativo: modelValue === dOntem }" @click="escolher(dOntem)">Ontem</button>
      <!-- "Outro dia": o campo de data fica transparente por cima, então o toque abre o calendário do celular -->
      <label class="qp-chip qp-chip--data" :class="{ ativo: outroDia }">
        <i class="fas fa-calendar-days" aria-hidden="true"></i>
        {{ outroDia ? fmtDia(modelValue) : 'Outro dia' }}
        <input type="date" class="qp-data" :max="dHoje" :value="modelValue" aria-label="Escolher o dia em que o cliente pagou" @change="onData">
      </label>
    </div>
    <p v-if="modelValue !== dHoje" class="qp-aviso" aria-live="polite">
      <i class="fas fa-circle-info" aria-hidden="true"></i>
      Será registrado como pago em <strong>{{ fmtDia(modelValue) }}</strong> ({{ quando }}).
    </p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

let seq = 0 // id único por campo (não depende de recursos do Vue 3.5)

// Data em que o cliente de fato pagou (AAAA-MM-DD). Padrão = hoje; nunca aceita dia futuro.
const props = defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])
const rotId = `qp-rot-${++seq}`

const iso = (d) => d.toLocaleDateString('sv')
const dHoje = iso(new Date())
const dOntem = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d) })()

const outroDia = computed(() => !!props.modelValue && props.modelValue !== dHoje && props.modelValue !== dOntem)

function fmtDia(v) {
  const [a, m, d] = String(v || '').split('-')
  return a && m && d ? `${d}/${m}` : ''
}
const quando = computed(() => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(props.modelValue)) return ''
  const dias = Math.round((new Date(dHoje + 'T12:00:00') - new Date(props.modelValue + 'T12:00:00')) / 86400000)
  return dias === 1 ? 'ontem' : `${dias} dias atrás`
})

function escolher(v) { emit('update:modelValue', v) }
function onData(e) {
  const v = e.target.value
  // Dia vazio ou no futuro: volta para hoje
  emit('update:modelValue', /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= dHoje ? v : dHoje)
}
</script>

<style scoped>
.qp { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
.qp-rot { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.qp-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.qp-chip {
  position: relative; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 16px;
  border-radius: var(--r-full); border: 1.5px solid var(--border); background: var(--surface); color: var(--muted);
  font: 700 var(--fs-sm) var(--font); cursor: pointer; white-space: nowrap; transition: all var(--t);
}
.qp-chip:active { transform: scale(.96); }
.qp-chip:focus-visible, .qp-chip--data:focus-within { outline: 3px solid rgba(138,72,76,.4); outline-offset: 2px; }
.qp-chip.ativo { background: var(--brown); color: var(--surface); border-color: var(--brown); }
.qp-data { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; border: 0; padding: 0; margin: 0; }
.qp-aviso { display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 8px 12px; border-radius: var(--r-md); background: var(--gold-bg); color: var(--brown-dark); font-size: var(--fs-sm); font-weight: 600; line-height: 1.35; }
.qp-aviso i { margin-top: 2px; color: var(--gold-dark); }
</style>
