<template>
  <div class="stepper" :class="[`stepper--${variante}`, attrs.class]">
    <button
      type="button" class="stepper-btn stepper-btn--menos"
      :disabled="desabilitaMenos" :aria-label="rotuloMenos"
      @pointerdown="pressionar($event, -1)" @pointerup="repeticao.soltar($event)"
      @pointerleave="repeticao.soltar($event)" @pointercancel="repeticao.soltar($event)"
      @click="clicar($event, -1)" @contextmenu.prevent
    ><slot name="menos">−</slot></button>

    <span v-if="!editavel" class="stepper-val">
      <slot name="valor">{{ modelo }}</slot>
      <small v-if="unidade || $slots.sub"><slot name="sub">{{ unidade }}</slot></small>
    </span>
    <span v-else class="stepper-val stepper-val--editavel">
      <input
        ref="campo" class="stepper-input"
        :type="editavel === 'decimal' ? 'number' : 'text'"
        :inputmode="editavel === 'decimal' ? 'decimal' : 'numeric'"
        :pattern="editavel === 'inteiro' ? '[0-9]*' : undefined"
        autocomplete="off" :value="modelo" :aria-label="rotuloCampo"
        v-bind="attrsCampo"
        @focus="$event.target.select()" @keyup.enter="$event.target.blur()"
        @change="aoDigitar"
      />
      <small v-if="unidade || $slots.sub"><slot name="sub">{{ unidade }}</slot></small>
    </span>

    <button
      type="button" class="stepper-btn stepper-btn--mais"
      :disabled="desabilitaMais" :aria-label="rotuloMais"
      @pointerdown="pressionar($event, 1)" @pointerup="repeticao.soltar($event)"
      @pointerleave="repeticao.soltar($event)" @pointercancel="repeticao.soltar($event)"
      @click="clicar($event, 1)" @contextmenu.prevent
    ><slot name="mais">+</slot></button>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, useAttrs } from 'vue'
import { interpretarQuantidade, criarRepeticaoSegurar, QTD_MAXIMA } from '../../modules/quantidadeStepper.js'

// Stepper único −/valor/+ (componentes únicos, etapa 5). A tela manda no
// valor e na regra: o componente só emite o novo valor (v-model) e avisa
// a origem em @change (novo, { origem, delta, texto }).
// - editavel="inteiro": tocar no número digita; zero/inválido emite
//   @invalido e mantém o valor — nunca remove item em silêncio.
// - editavel="decimal": digita decimal livre (Cozinha/ingrediente); o
//   @change leva o texto cru e a tela decide (inclusive remover no zero).
// - repetir: segurar −/+ repete (450ms + 90ms), igual à Nova Venda.
// - variante: só o desenho que cada tela já tinha (compras, cozinha,
//   compacto, ingrediente, rendimento, caderneta/-mini/-linha);
//   comportamento é o mesmo. Exceção de semântica da Caderneta (etapa 6):
//   zero digitado com item lançado não tira o item da venda — mantém e
//   emite @invalido motivo 'zero' (tirar é pelo −), como era no lançar
//   fiado; nas outras telas quem manda nisso é o min.
// Estoque NÃO usa stepper (digitação direta, decisão de Yves); o −/+ do
// rendimento da receita continua, agora por aqui.
// Atributos nativos (id, placeholder…) vão para o <input> — é assim que o
// label for="rec-rend" e o foco em ing-qty-N continuam valendo; a classe
// fica na raiz, para o layout da tela (ex.: altura no painel de Receitas).
defineOptions({ inheritAttrs: false })
const modelo = defineModel({ type: Number, default: 0 })
const props = defineProps({
  min: { type: Number, default: 0 },
  max: { type: Number, default: undefined },
  passo: { type: Number, default: 1 },
  unidade: { type: String, default: '' },
  rotulo: { type: String, default: 'Quantidade' }, // aria do campo; botões derivam
  editavel: { type: String, default: '' }, // '' | 'inteiro' | 'decimal'
  repetir: Boolean,
  variante: { type: String, default: 'padrao' },
})
const emit = defineEmits(['change', 'invalido'])
const attrs = useAttrs()
const attrsCampo = computed(() => {
  const resto = { ...attrs }
  delete resto.class
  return resto
})

// Cozinha/ingrediente nunca desabilitaram o − (zero sai do lote / fica 0)
const travaLimites = computed(() => !['cozinha', 'ingrediente'].includes(props.variante))
const desabilitaMenos = computed(() => travaLimites.value && Number(modelo.value) <= props.min)
const desabilitaMais = computed(() => travaLimites.value && props.max != null && Number(modelo.value) >= props.max)
// Rótulos acessíveis iguais aos de cada tela antes da migração.
const rotuloMenos = computed(() => {
  if (props.variante.startsWith('caderneta')) return `Remover ${props.rotulo}`
  if (props.variante === 'cozinha') return `Diminuir ${props.passo}`
  if (props.variante === 'compacto' && props.editavel) return 'Produzir uma a menos'
  if (['ingrediente', 'rendimento'].includes(props.variante)) return `Diminuir ${props.rotulo}`
  return `Menos ${props.rotulo}`
})
const rotuloMais = computed(() => {
  if (props.variante.startsWith('caderneta')) return `Adicionar ${props.rotulo}`
  if (props.variante === 'cozinha') return `Aumentar ${props.passo}`
  if (props.variante === 'compacto' && props.editavel) return 'Produzir uma a mais'
  if (['ingrediente', 'rendimento'].includes(props.variante)) return `Aumentar ${props.rotulo}`
  return `Mais ${props.rotulo}`
})
const rotuloCampo = computed(() =>
  ['padrao', 'cozinha'].includes(props.variante) || props.variante.startsWith('caderneta')
    ? `Quantidade de ${props.rotulo}` : props.rotulo)

const repeticao = criarRepeticaoSegurar()
onBeforeUnmount(() => repeticao.soltar())

const limpo = (n) => Math.round(n * 1000) / 1000

// Devolve false quando a repetição deve parar (bateu no limite).
function ajustar(dir) {
  const atual = Number(modelo.value) || 0
  let novo = limpo(atual + dir * props.passo)
  if (novo < props.min) novo = props.min
  if (props.max != null && novo > props.max) novo = props.max
  if (novo === atual) return false
  modelo.value = novo
  emit('change', novo, { origem: 'passo', delta: limpo(novo - atual) })
  return novo > props.min && (props.max == null || novo < props.max)
}

function pressionar(ev, dir) {
  if (!props.repetir) return
  repeticao.pressionar(ev, () => ajustar(dir))
}
function clicar(ev, dir) {
  if (props.repetir) repeticao.clicar(ev, () => ajustar(dir))
  else ajustar(dir)
}

function aoDigitar(ev) {
  const texto = ev.target.value
  if (props.editavel === 'decimal') {
    const n = Number(String(texto).replace(',', '.'))
    if (!Number.isNaN(n)) modelo.value = n
    emit('change', n, { origem: 'digitado', texto })
    return
  }
  const atual = Number(modelo.value) || 0
  const r = interpretarQuantidade(texto, { min: props.min, max: props.max ?? QTD_MAXIMA })
  if (!r.ok) {
    ev.target.value = atual // mantém: zero/inválido nunca apaga em silêncio
    emit('invalido', { motivo: r.motivo, texto, atual })
    return
  }
  // Caderneta: zero digitado não tira item já lançado (tirar é pelo −)
  if (props.variante.startsWith('caderneta') && r.qtd === 0 && atual > 0) {
    ev.target.value = atual
    emit('invalido', { motivo: 'zero', texto, atual })
    return
  }
  modelo.value = r.qtd
  ev.target.value = r.qtd
  emit('change', r.qtd, { origem: 'digitado', texto })
}
</script>

<style scoped>
.stepper { display: flex; align-items: center; }
.stepper-btn {
  min-width: 44px; min-height: 44px; display: grid; place-items: center;
  border: 1px solid var(--border2); border-radius: var(--r-sm);
  background: var(--surface); color: var(--brown); font-weight: 800;
  cursor: pointer; touch-action: manipulation;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
.stepper-btn:disabled { opacity: .35; cursor: default; }
.stepper-val { min-width: 28px; text-align: center; font-weight: 800; }
.stepper-val small { display: block; }
.stepper-val--editavel { font-weight: inherit; }
.stepper-input {
  width: calc(3ch + 12px); min-height: 44px; padding: 0 2px; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: var(--r-sm); background: var(--bg);
  font: inherit; color: var(--text); text-align: center;
}
.stepper-input:focus { outline: none; background: var(--surface); color: var(--brown); box-shadow: inset 0 0 0 1.5px var(--brown); }
.stepper { gap: 6px; }

/* Compras (Painel): caixa creme, botões brancos, valor + unidade embaixo */
.stepper--compras {
  gap: 2px; padding: 3px; background: var(--bg);
  border: 1px solid var(--border); border-radius: var(--r-md);
}
.stepper--compras .stepper-btn {
  width: 34px; height: 34px; border: none; background: var(--surface);
  box-shadow: var(--shadow-sm); font-size: var(--fs-sm);
}
.stepper--compras .stepper-btn:active { background: var(--brown); color: var(--surface); }
.stepper--compras .stepper-btn:disabled { box-shadow: none; }
.stepper--compras .stepper-val {
  min-width: 54px; max-width: 76px; padding: 0 2px; line-height: 1.15;
  font-size: var(--fs-xl); font-family: var(--mono); color: var(--brown-dark);
}
.stepper--compras .stepper-val small {
  font-size: var(--fs-sm); font-weight: 500; color: var(--muted);
  white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none;
}

/* Cozinha: pílulas −passo/+passo nas pontas, quantidade digitável no meio */
.stepper--cozinha { justify-content: space-between; gap: 4px; }
.stepper--cozinha .stepper-btn {
  flex: none; min-width: 48px; height: 44px; padding: 0 8px;
  border: 1.5px solid var(--border2); border-radius: var(--r-full);
  color: var(--brown-mid); font-family: var(--mono); font-size: var(--fs-md);
  -webkit-tap-highlight-color: transparent;
}
.stepper--cozinha .stepper-btn:active { background: var(--cream-deep); }
.stepper--cozinha .stepper-btn--mais { background: var(--gold-dark); border-color: var(--gold-dark); color: var(--surface); }
.stepper--cozinha .stepper-btn--mais:active { background: var(--brown-mid); }
.stepper--cozinha .stepper-val {
  display: flex; flex-direction: column; align-items: center;
  min-width: 0; flex: 1; line-height: 1.1;
}
.stepper--cozinha .stepper-val small {
  font-size: var(--fs-sm); font-weight: 700; color: var(--muted);
  text-transform: uppercase; letter-spacing: .3px;
}
.stepper--cozinha .stepper-input {
  width: 100%; max-width: 60px; min-height: 0; border: none; background: transparent;
  font-family: var(--mono); font-size: var(--fs-2xl); font-weight: 800;
  color: var(--brown-dark); padding: 0; appearance: none; -moz-appearance: textfield;
}
.stepper--cozinha .stepper-input::-webkit-outer-spin-button,
.stepper--cozinha .stepper-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.stepper--cozinha .stepper-input:focus { box-shadow: none; border-bottom: 2px solid var(--gold-dark); }

/* Compacto (Pedidos: prontas/produzir): ícones −/+ redondos e número no meio */
.stepper--compacto { gap: 10px; }
.stepper--compacto .stepper-btn {
  width: 34px; height: 34px; border-radius: 50%; /* alvo 44px da base, como antes */
  border-color: var(--border); color: var(--brown);
}
.stepper--compacto .stepper-val { min-width: 22px; font-family: var(--mono); font-size: var(--fs-xl); font-weight: 700; }
.stepper--compacto .stepper-input {
  width: 58px; height: 34px; min-height: 34px; padding: 0;
  border-color: var(--border); background: var(--surface);
  font: 800 var(--fs-xl) var(--mono); color: var(--brown);
}
.stepper--compacto .stepper-input:focus { box-shadow: none; background: var(--surface); color: var(--brown); }

/* Ingrediente (Receitas): caixa creme integrada, unidade ao lado do campo */
.stepper--ingrediente {
  background: var(--cream); border-radius: var(--r-sm);
  width: 136px; flex-shrink: 0; height: 44px; min-height: 44px;
  margin: auto 8px auto 0; overflow: hidden; gap: 0;
}
.stepper--ingrediente .stepper-btn {
  width: 44px; height: 100%; border: none; background: transparent;
  color: var(--brown-mid); font-size: var(--fs-xl); font-weight: 700; flex-shrink: 0;
}
.stepper--ingrediente .stepper-btn:active { background: var(--cream-deep); }
.stepper--ingrediente .stepper-btn:disabled { opacity: 1; }
.stepper--ingrediente .stepper-val {
  display: flex; align-items: center; flex: 1; min-width: 0;
}
.stepper--ingrediente .stepper-input {
  flex: 1; min-width: 0; width: 100%; min-height: 44px; border: none;
  background: transparent; padding: 4px 2px; font-size: var(--fs-md);
  font-family: var(--mono); font-weight: 800; color: var(--brown-dark);
}
.stepper--ingrediente .stepper-input:focus { box-shadow: none; background: transparent; color: var(--brown-dark); }
.stepper--ingrediente .stepper-val small {
  display: inline; font-size: var(--fs-sm); color: var(--muted); font-weight: 800;
  margin-right: 4px; text-transform: lowercase; flex-shrink: 0;
}

/* Rendimento (Receitas): caixa única, −/+ transparentes nas pontas */
.stepper--rendimento {
  gap: 0; align-items: stretch; border: 1px solid var(--border2);
  border-radius: var(--r-md); background: var(--surface); overflow: hidden;
}
.stepper--rendimento .stepper-val { flex: 1; min-width: 0; display: flex; }
.stepper--rendimento .stepper-input {
  flex: 1; width: 100%; min-width: 0; min-height: 50px; padding: 12px 2px;
  border: 0; border-radius: 0; background: transparent; font-size: var(--fs-xl);
}
.stepper--rendimento .stepper-input:focus { box-shadow: 0 0 0 3px var(--accent-soft); background: transparent; color: var(--text); }
.stepper--rendimento .stepper-btn {
  width: 36px; min-width: 36px; min-height: 48px; flex-shrink: 0;
  border: 0; border-radius: 0; background: transparent;
  color: var(--accent); font-size: var(--fs-5xl); line-height: 1;
}
.stepper--rendimento .stepper-btn:active { background: var(--accent-soft); }

/* Caderneta (etapa 6): pílula creme do lançar fiado — botão transparente,
   número mono digitável no meio. caderneta = categoria/produto (44px),
   caderneta-mini = variante de outro valor (36px), caderneta-linha =
   editar venda (38px, número só leitura). Desenho idêntico ao antigo
   .cad-stepper/--mini/--linha da TabCaderneta. */
.stepper--caderneta, .stepper--caderneta-mini, .stepper--caderneta-linha {
  gap: 0; flex-shrink: 0; margin-top: 6px;
  background: var(--bg); border: 1px solid var(--border);
  border-radius: var(--r-full); overflow: hidden;
}
.stepper--caderneta .stepper-btn, .stepper--caderneta-mini .stepper-btn,
.stepper--caderneta-linha .stepper-btn {
  border: none; border-radius: 0; background: transparent;
  color: var(--brown); font-family: var(--font); font-weight: 700; cursor: pointer;
  display: flex; align-items: center; justify-content: center;
}
.stepper--caderneta .stepper-btn:active, .stepper--caderneta-mini .stepper-btn:active,
.stepper--caderneta-linha .stepper-btn:active { background: var(--border); }
.stepper--caderneta .stepper-btn:disabled, .stepper--caderneta-mini .stepper-btn:disabled,
.stepper--caderneta-linha .stepper-btn:disabled { color: var(--muted); opacity: 1; }
.stepper--caderneta .stepper-btn { width: 44px; height: 44px; font-size: var(--fs-4xl); }
.stepper--caderneta-mini .stepper-btn {
  width: 36px; height: 36px; min-width: 36px; min-height: 36px; font-size: var(--fs-3xl);
}
.stepper--caderneta-linha .stepper-btn {
  width: 38px; height: 38px; min-width: 38px; min-height: 38px; font-size: var(--fs-3xl);
}
.stepper--caderneta .stepper-val, .stepper--caderneta-mini .stepper-val,
.stepper--caderneta-linha .stepper-val {
  text-align: center; font-weight: 800; color: var(--text); font-family: var(--mono);
}
.stepper--caderneta .stepper-val { min-width: 30px; font-size: var(--fs-2xl); }
.stepper--caderneta-mini .stepper-val { min-width: 24px; font-size: var(--fs-lg); }
.stepper--caderneta-linha .stepper-val { min-width: 26px; font-size: var(--fs-lg); }
.stepper--caderneta .stepper-input, .stepper--caderneta-mini .stepper-input,
.stepper--caderneta-linha .stepper-input {
  width: calc(3ch + 10px); min-width: 0; padding: 0 2px; box-sizing: border-box;
  border: 0; border-radius: var(--r-sm); background: transparent; color: var(--text);
  font-family: var(--mono); font-weight: 800; text-align: center;
}
.stepper--caderneta .stepper-input { height: 44px; }
.stepper--caderneta-mini .stepper-input { height: 36px; min-height: 36px; }
.stepper--caderneta .stepper-input:focus, .stepper--caderneta-mini .stepper-input:focus,
.stepper--caderneta-linha .stepper-input:focus {
  outline: none; background: var(--surface); color: var(--brown);
  box-shadow: inset 0 0 0 1.5px var(--brown);
}
.stepper--caderneta .stepper-input:disabled, .stepper--caderneta-mini .stepper-input:disabled,
.stepper--caderneta-linha .stepper-input:disabled { color: var(--muted); }
</style>
