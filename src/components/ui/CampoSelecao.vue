<template>
  <div class="fg" :class="attrs.class">
    <label v-if="rotulo && modo === 'select'" class="label" :for="id">{{ rotulo }}</label>
    <span v-else-if="rotulo" class="label">{{ rotulo }}</span>
    <select
      v-if="modo === 'select'"
      v-bind="attrsControle"
      :id="id"
      class="input"
      :class="{ 'input-erro': erro }"
      :value="modelo"
      :aria-invalid="erro ? true : undefined"
      :aria-describedby="descritoPor"
      @input="aoEscolher"
      @change="emit('change', $event)"
    >
      <option v-for="opcao in opcoes" :key="String(opcao.valor)" :value="opcao.valor">{{ opcao.rotulo }}</option>
    </select>
    <div
      v-else
      :id="id"
      class="campo-segmentado"
      role="group"
      :aria-label="attrs['aria-label'] || rotulo"
      :aria-describedby="descritoPor"
    >
      <button
        v-for="opcao in opcoes"
        :key="String(opcao.valor)"
        type="button"
        :class="{ on: modelo === opcao.valor }"
        :aria-pressed="modelo === opcao.valor"
        @click="aoTocar(opcao.valor, $event)"
      >{{ opcao.rotulo }}</button>
    </div>
    <p v-if="dica" :id="idDica" class="hint">{{ dica }}</p>
    <p v-if="erro" :id="idErro" class="erro-campo" role="alert">{{ erro }}</p>
  </div>
</template>

<script setup>
import { computed, useAttrs } from 'vue'

// Seleção única: <select> nas classes globais ou segmented de 2–4 opções
// (visual do antigo .tipo-seg do Estoque: alvo de 44px, ativo em --ink).
// Atributos nativos (aria-label…) passam para o controle; a classe fica
// na raiz (.fg), para layout da tela.
defineOptions({ inheritAttrs: false })

const modelo = defineModel({ type: [String, Number], default: '' })
const props = defineProps({
  rotulo: { type: String, default: '' },
  opcoes: { type: Array, default: () => [] }, // [{ valor, rotulo }]
  modo: { type: String, default: 'select' },  // 'select' | 'segmented'
  dica: { type: String, default: '' },
  erro: { type: String, default: '' },
  id: { type: String, default: undefined },
})
const emit = defineEmits(['input', 'change'])
const attrs = useAttrs()

const attrsControle = computed(() => {
  const resto = { ...attrs }
  delete resto.class
  return resto
})
const idErro = computed(() => (props.id ? `${props.id}-erro` : undefined))
const idDica = computed(() => (props.id ? `${props.id}-dica` : undefined))
const descritoPor = computed(() =>
  [props.erro && idErro.value, props.dica && idDica.value].filter(Boolean).join(' ') || undefined
)

function aoEscolher(e) {
  // O <option> guarda o valor original (número continua número)
  const opcao = props.opcoes.find(o => String(o.valor) === e.target.value)
  modelo.value = opcao ? opcao.valor : e.target.value
  emit('input', e)
}

function aoTocar(valor, e) {
  modelo.value = valor
  emit('input', e)
  emit('change', e)
}
</script>

<style scoped>
/* Rótulo nunca parte palavra no meio */
.label { white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
/* Segmented: igual ao .tipo-seg que vivia no Estoque */
.campo-segmentado { display: flex; gap: 4px; padding: 3px; background: var(--paper); border: 1px solid var(--border); border-radius: var(--r-full); }
.campo-segmentado button { flex: 1; min-height: 44px; border: 0; border-radius: var(--r-full); background: transparent; font-size: var(--fs-md); font-weight: 800; color: var(--muted); cursor: pointer; white-space: nowrap; overflow-wrap: normal; word-break: normal; hyphens: none; }
.campo-segmentado button.on { background: var(--ink); color: var(--surface); }
</style>
