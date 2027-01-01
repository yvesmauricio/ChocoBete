<template>
  <div class="fg" :class="attrs.class">
    <label v-if="rotulo" class="label" :class="{ 'label-req': obrigatorio }" :for="id">
      {{ rotulo }} <span v-if="opcional && !obrigatorio" class="label-opt">(opcional)</span>
    </label>
    <input
      v-bind="attrsControle"
      :id="id"
      :type="tipo"
      class="input"
      :class="{ 'input-erro': erro, 'input-tremer': tremer }"
      :value="modelo"
      :aria-invalid="!!erro"
      :aria-describedby="descritoPor"
      @input="aoDigitar"
      @change="emit('change', $event)"
    />
    <p v-if="dica" :id="idDica" class="hint">{{ dica }}</p>
    <p v-if="erro" :id="idErro" class="erro-campo" role="alert">{{ erro }}</p>
  </div>
</template>

<script setup>
import { computed, useAttrs } from 'vue'

// Campo de texto único: rótulo + input + dica/erro nas classes globais
// (.fg/.label/.input/.hint/.erro-campo), visual idêntico ao escrito à mão.
// Atributos nativos (placeholder, autocomplete, aria-label, @animationend…)
// passam para o <input>; a classe fica na raiz (.fg), para layout da tela.
defineOptions({ inheritAttrs: false })

const modelo = defineModel({ type: String, default: '' })
const props = defineProps({
  rotulo: { type: String, default: '' },
  obrigatorio: Boolean, // asterisco vermelho no rótulo (sem validação nativa)
  opcional: Boolean,    // "(opcional)" pequeno ao lado do rótulo
  dica: { type: String, default: '' },
  erro: { type: String, default: '' }, // mensagem; vazia = sem erro
  tipo: { type: String, default: 'text' }, // text, date, tel, email…
  id: { type: String, default: undefined },
  tremer: Boolean, // sacode o campo (quem chama desliga no @animationend)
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

function aoDigitar(e) {
  modelo.value = e.target.value
  emit('input', e)
}
</script>

<style scoped>
/* Rótulo nunca parte palavra no meio */
.label { white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
</style>
