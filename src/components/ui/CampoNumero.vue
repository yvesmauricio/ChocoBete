<template>
  <div :class="agrupado ? ['fg', attrs.class] : 'campo-solto'">
    <label v-if="rotulo" class="label" :for="id">{{ rotulo }}</label>
    <div v-if="prefixo || sufixo" :class="[prefixo ? 'input-with-prefix' : 'input-with-suffix', { 'com-erro': erro }]">
      <span v-if="prefixo" class="input-prefix">{{ prefixo }}</span>
      <input v-bind="attrsFinais" @input="aoDigitar" @change="aoMudar" @focus="aoFocar" />
      <span v-if="sufixo" class="input-suffix">{{ sufixo }}</span>
    </div>
    <input v-else v-bind="attrsFinais" @input="aoDigitar" @change="aoMudar" @focus="aoFocar" />
    <p v-if="dica" :id="idDica" class="hint">{{ dica }}</p>
    <p v-if="erro" :id="idErro" class="erro-campo" role="alert">{{ erro }}</p>
  </div>
</template>

<script setup>
import { computed, ref, useAttrs, watch } from 'vue'

// Campo numérico único: número puro (com prefixo/sufixo) ou moeda com
// máscara de reais enquanto digita (digita 800 e aparece 8,00 — absorveu
// a lógica do CampoMoeda, que virou invólucro fino sobre este).
// v-model é NÚMERO; vazio no modo número é '' (igual ao v-model.number),
// vazio na moeda é 0. Com rótulo/dica/erro monta o bloco .fg; sem, é só
// o <input> (display:contents), para encaixar onde o CampoMoeda entrava.
// Atributos nativos (min, placeholder, aria-label…) passam para o input;
// a classe fica na raiz quando há rótulo, senão vai para o próprio input.
defineOptions({ inheritAttrs: false })

const modelo = defineModel({ type: [Number, String], default: 0 })
const props = defineProps({
  rotulo: { type: String, default: '' },
  prefixo: { type: String, default: '' }, // ex.: "R$"
  sufixo: { type: String, default: '' },  // ex.: unidade "g", "ml", "un"
  moeda: Boolean,      // máscara de reais (centavos) em vez de type=number
  mostrarZero: Boolean, // moeda: zero aparece "0,00" em vez de campo vazio
  dica: { type: String, default: '' },
  erro: { type: String, default: '' },
  id: { type: String, default: undefined },
})
const emit = defineEmits(['input', 'change'])
const attrs = useAttrs()

const agrupado = computed(() => !!(props.rotulo || props.dica || props.erro))
const attrsControle = computed(() => {
  const resto = { ...attrs }
  if (agrupado.value) delete resto.class
  return resto
})
const idErro = computed(() => (props.id ? `${props.id}-erro` : undefined))
const idDica = computed(() => (props.id ? `${props.id}-dica` : undefined))
const descritoPor = computed(() =>
  [props.erro && idErro.value, props.dica && idDica.value].filter(Boolean).join(' ') || undefined
)

// ── Moeda: texto mascarado separado do número do modelo ─────
const MAX_DIGITOS = 11 // até 999.999.999,99
const formatar = (n) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
const paraNumero = (txt) => {
  const d = String(txt || '').replace(/\D/g, '')
  return d ? Number(d) / 100 : 0
}
const doModelo = (v) => {
  const n = Number(v)
  if (Number.isFinite(n) && n > 0) return formatar(n)
  return props.mostrarZero ? '0,00' : ''
}
const textoMoeda = ref(doModelo(modelo.value))

// Se o valor mudar por fora (carregar dados, sincronizar), atualiza o texto.
watch(modelo, (v) => {
  if (props.moeda && Number(v || 0) !== paraNumero(textoMoeda.value)) textoMoeda.value = doModelo(v)
})

// Attrs de quem chama + os do campo (estes vencem, classe soma)
const attrsFinais = computed(() => ({
  ...attrsControle.value,
  id: props.id,
  type: props.moeda ? 'text' : 'number',
  inputmode: 'numeric',
  autocomplete: attrs.autocomplete ?? (props.moeda ? 'off' : undefined),
  step: props.moeda ? undefined : (attrs.step ?? 'any'),
  // Sem rótulo e sem prefixo/sufixo, quem chama manda na classe (o
  // CampoMoeda do Financeiro, por exemplo, é estilizado pelo pai).
  class: [attrsControle.value.class, { input: agrupado.value || props.prefixo || props.sufixo, 'input-prefixed': props.prefixo, 'input-erro': props.erro }],
  value: props.moeda ? textoMoeda.value : modelo.value,
  'aria-invalid': props.erro ? true : undefined,
  'aria-describedby': descritoPor.value,
}))

// Igual ao v-model.number do Vue: vazio continua '', resto vira número.
const soltarNumero = (valor) => {
  const n = parseFloat(valor)
  return Number.isNaN(n) ? valor : n
}

function aoDigitar(e) {
  if (props.moeda) {
    const digitos = e.target.value.replace(/\D/g, '').slice(0, MAX_DIGITOS)
    const n = digitos ? Number(digitos) / 100 : 0
    textoMoeda.value = digitos ? formatar(n) : doModelo(0)
    e.target.value = textoMoeda.value // mantém mascarado mesmo se o texto não mudou
    modelo.value = n
  } else {
    modelo.value = soltarNumero(e.target.value)
  }
  emit('input', e)
}

function aoMudar(e) {
  // Garante o modelo sincronizado antes de quem chama ler no @change
  // (ex.: inteirar o valor no Estoque).
  if (!props.moeda) modelo.value = soltarNumero(e.target.value)
  emit('change', e)
}

function aoFocar(e) {
  if (!props.moeda) return
  // facilita trocar o valor inteiro; no celular o toque seguinte posiciona o cursor
  requestAnimationFrame(() => { try { e.target.select() } catch { /* ignora */ } })
}
</script>

<style scoped>
/* Rótulo nunca parte palavra no meio */
.label { white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
/* Sem rótulo o componente é só o input, sem caixa própria no layout */
.campo-solto { display: contents; }
/* Sufixo (unidade): mesma caixa do prefixo global, espelhada.
   Cópia do .input-with-suffix do Estoque, que mantém a sua enquanto
   os modais de ajustar/simulador não migram. */
.input-with-suffix { display: flex; align-items: stretch; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; transition: border-color var(--t); }
.input-with-suffix:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.input-with-suffix .input { border: none; box-shadow: none; flex: 1; min-width: 0; }
.input-suffix { display: flex; align-items: center; padding: 0 13px; color: var(--muted); font-size: var(--fs-md); font-weight: 700; white-space: nowrap; flex-shrink: 0; }
.com-erro { border-color: var(--red); }
</style>
