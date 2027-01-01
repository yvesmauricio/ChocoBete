// Etapa 5 dos componentes únicos (2027-01-01), frente Stepper: contrato do
// Stepper único + migração de EditarPedido, PedidosCardapio (prontas e
// produzir), TabCozinha e TabReceitas (ingrediente e rendimento), sem
// mudança visual/comportamento. Estoque continua sem stepper (decisão de
// Yves) e Painel/Caderneta são de outra frente.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { interpretarQuantidade, QTD_MAXIMA } from '../src/modules/quantidadeStepper.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const stepper = ler('src/components/ui/Stepper.vue')
const editar = ler('src/components/pedidos/EditarPedido.vue')
const pedidos = ler('src/components/cardapio/PedidosCardapio.vue')
const cozinha = ler('src/views/TabCozinha.vue')
const receitas = ler('src/views/TabReceitas.vue')
const mainCss = ler('src/assets/main.css')

function propsDe(fonte) {
  const bloco = fonte.match(/defineProps\(\{([\s\S]*?)\n\}\)/)[1]
  return [...bloco.matchAll(/^ {2}(\w+):/gm)].map(m => m[1])
}

test('contrato: v-model Number, 8 props, emits change/invalido, slots', () => {
  assert.match(stepper, /defineModel\(\{ type: Number/)
  assert.deepEqual(propsDe(stepper),
    ['min', 'max', 'passo', 'unidade', 'rotulo', 'editavel', 'repetir', 'variante'])
  assert.match(stepper, /defineEmits\(\['change', 'invalido'\]\)/)
  for (const slot of ['menos', 'mais', 'valor', 'sub']) {
    assert.match(stepper, new RegExp(`<slot name="${slot}">`))
  }
  // variantes desenhadas: padrão + as de cada tela
  for (const v of ['compras', 'cozinha', 'compacto', 'ingrediente', 'rendimento']) {
    assert.match(stepper, new RegExp(`\\.stepper--${v} \\{`))
  }
})

test('contrato: inteiro zero/inválido mantém e emite invalido; decimal vai cru', () => {
  assert.match(stepper, /interpretarQuantidade\(texto, \{ min: props\.min, max: props\.max \?\? QTD_MAXIMA \}\)/)
  assert.match(stepper, /ev\.target\.value = atual/)
  assert.match(stepper, /emit\('invalido', \{ motivo: r\.motivo, texto, atual \}\)/)
  assert.match(stepper, /emit\('change', n, \{ origem: 'digitado', texto \}\)/)
  assert.match(stepper, /emit\('change', novo, \{ origem: 'passo', delta:/)
  // a regra por trás: zero abaixo do mínimo 1, teto 999
  assert.equal(QTD_MAXIMA, 999)
  assert.deepEqual(interpretarQuantidade('0', { min: 1 }), { ok: false, motivo: 'abaixoMin' })
  assert.deepEqual(interpretarQuantidade('1000', { min: 1 }), { ok: false, motivo: 'acimaMax' })
  assert.deepEqual(interpretarQuantidade('50', { min: 1 }), { ok: true, qtd: 50 })
})

test('contrato: repetir segurar e limites por variante', () => {
  assert.match(stepper, /criarRepeticaoSegurar\(\)/)
  assert.match(stepper, /if \(!props\.repetir\) return/)
  assert.match(stepper, /onBeforeUnmount\(\(\) => repeticao\.soltar\(\)\)/)
  // cozinha/ingrediente nunca desabilitaram o −; as outras travam nos limites
  assert.match(stepper, /travaLimites = computed\(\(\) => !\['cozinha', 'ingrediente'\]\.includes\(props\.variante\)\)/)
  assert.match(stepper, /desabilitaMenos = computed\(\(\) => travaLimites\.value && Number\(modelo\.value\) <= props\.min\)/)
  assert.match(stepper, /desabilitaMais = computed\(\(\) => travaLimites\.value && props\.max != null/)
})

test('contrato: attrs nativos no input (id/placeholder), classe na raiz', () => {
  assert.match(stepper, /defineOptions\(\{ inheritAttrs: false \}\)/)
  assert.match(stepper, /:class="\[`stepper--\$\{variante\}`, attrs\.class\]"/)
  assert.match(stepper, /v-bind="attrsCampo"/)
  assert.match(stepper, /delete resto\.class/)
  // botões compacto/compras: desenho 34px, alvo 44px da base (como antes)
  assert.match(stepper, /\.stepper-btn \{\n  min-width: 44px; min-height: 44px;/)
  assert.doesNotMatch(stepper, /min-width: 34px; min-height: 34px/)
})

test('EditarPedido: inteiro + repetir 1..999, aviso de zero igual, lixeira fora', () => {
  assert.match(editar, /import Stepper from '\.\.\/ui\/Stepper\.vue'/)
  assert.match(editar, /<Stepper :model-value="i\.qtd" :min="1" :max="QTD_MAXIMA" editavel="inteiro" repetir/)
  assert.match(editar, /@change="novo => definirQtd\(i, novo\)"/)
  assert.match(editar, /@invalido="\(\{ motivo, atual \}\) => avisarQtd\(i, motivo, atual\)"/)
  assert.match(editar, /Quantidade zero não remove \$\{i\.nome\} — mantive \$\{atual\}\. Para tirar do pedido, use a lixeira\./)
  assert.match(editar, /Quantidade inválida para \$\{i\.nome\} — mantive \$\{atual\}\. Digite um número inteiro de 1 a \$\{QTD_MAXIMA\}\./)
  // remover continua botão explícito, fora do Stepper
  assert.match(editar, /:aria-label="`Remover \$\{i\.nome\}`" :disabled="itens\.length === 1" @click="itens\.splice\(idx, 1\)"/)
  // morto fora: repetição/digitação próprias e o CSS do campo antigo
  assert.doesNotMatch(editar, /repetirQtd|digitarQtd|ep-qtd-input|criarRepeticaoSegurar|interpretarQuantidade/)
})

test('PedidosCardapio: prontas compacto por delta, teto no total do sabor', () => {
  assert.match(pedidos, /import Stepper from '\.\.\/ui\/Stepper\.vue'/)
  assert.match(pedidos, /<Stepper :model-value="t\.pronta" variante="compacto" :min="0" :max="t\.max" rotulo="uma"/)
  assert.match(pedidos, /@change="\(novo, \{ delta \}\) => ajustarProntas\(t, delta\)"/)
  assert.match(pedidos, /<template #menos><i class="fas fa-minus"><\/i><\/template>/)
  assert.match(pedidos, /<template #mais><i class="fas fa-plus"><\/i><\/template>/)
})

test('PedidosCardapio: produzir inteiro com mínimo do pedido e sem teto prático', () => {
  assert.match(pedidos, /<Stepper :model-value="l\.produzir" variante="compacto" editavel="inteiro"/)
  assert.match(pedidos, /:min="l\.minimo" :max="999999999" :rotulo="'Quantas ' \+ l\.nome \+ ' produzir'"/)
  assert.match(pedidos, /@change="novo => definirProduzir\(l, novo\)"/)
  assert.match(pedidos, /@invalido="\(\{ texto \}\) => produzirInvalido\(l, texto\)"/)
  // abaixo do mínimo/vazio/decimal: avisa igual e crava no mínimo (piso)
  assert.match(pedidos, /function produzirInvalido\(l, texto\) \{\n  const n = Math\.floor\(Number\(texto\) \|\| 0\)\n  if \(n < l\.minimo\) s\.notify\(`Os pedidos precisam de \$\{l\.minimo\} de \$\{l\.nome\}\.`, 'error'\)\n  definirProduzir\(l, Math\.max\(l\.minimo, n\)\)/)
  assert.doesNotMatch(pedidos, /pd-pronta-ctl|pd-produzir-input|digitarProduzir/)
})

test('TabCozinha: cozinha decimal por passo, digitado cru, Tirar 1 fora', () => {
  assert.match(cozinha, /import Stepper from '\.\.\/components\/ui\/Stepper\.vue'/)
  assert.match(cozinha, /<Stepper :model-value="qtdItem\(r\)" variante="cozinha" editavel="decimal"/)
  assert.match(cozinha, /:passo="getPassoProducao\(r\)" :unidade="r\.unidade_rendimento \|\| 'un'" :rotulo="r\.nome"/)
  assert.match(cozinha, /<template #menos>−\{\{ getPassoProducao\(r\) \}\}<\/template>/)
  assert.match(cozinha, /<template #mais>\+\{\{ getPassoProducao\(r\) \}\}<\/template>/)
  // passo chama diminuir/aumentar (feedback/vibrar/remover no zero vivem lá);
  // digitado chama a edição manual com o texto cru
  assert.match(cozinha, /function mudarQtdStepper\(r, \{ origem, delta, texto \}\) \{\n  if \(origem === 'digitado'\) editarQtdCard\(r, texto\)\n  else if \(delta < 0\) diminuirPasso\(r\)\n  else aumentarPasso\(r, eventoCliqueStepper\)/)
  assert.match(cozinha, /@click\.capture="eventoCliqueStepper = \$event"/)
  // ajuste fino continua fora do Stepper
  assert.match(cozinha, /class="qa-fine" aria-label="Diminuir 1 unidade" @click="diminuirUm\(r\)"/)
  assert.doesNotMatch(cozinha, /qa-stepper|qa-step-btn|qa-qtd/)
})

test('TabReceitas: ingrediente decimal, passo por unidade, id do foco preservado', () => {
  assert.match(receitas, /import Stepper from '\.\.\/components\/ui\/Stepper\.vue'/)
  assert.match(receitas, /<Stepper :id="'ing-qty-' \+ i" v-model="ing\.quantidade" class="ing-qty-stepper"/)
  assert.match(receitas, /variante="ingrediente" editavel="decimal" :min="0"/)
  assert.match(receitas, /:passo="passoIngrediente\(ing\)" :unidade="getUnidade\(ing\)" rotulo="quantidade"/)
  assert.match(receitas, /placeholder="0" @change="\(novo, detalhe\) => aoDigitarIngrediente\(ing, detalhe\)"/)
  // passo igual ao stepQty antigo: g/ml/cm 5, kg/L 0,1, resto 1
  assert.match(receitas, /return \(u === 'g' \|\| u === 'ml' \|\| u === 'cm'\) \? 5 : \(u === 'kg' \|\| u === 'L'\) \? 0\.1 : 1/)
  // digitado arredonda nas casas da receita; esvaziado volta a ''
  assert.match(receitas, /if \(!texto\) ing\.quantidade = ''\n  else if \(ing\.quantidade\) ing\.quantidade = arredondar\(ing\.quantidade, casasReceita\(getUnidade\(ing\)\)\)/)
  // foco ao adicionar continua achando o campo pelo id
  assert.match(receitas, /document\.getElementById\(`ing-qty-\$\{idx\}`\)/)
  // altura do painel continua valendo pela classe na raiz
  assert.match(receitas, /\.rec-pane \.ing-qty-stepper \{ margin: 0; height: 36px; \}/)
})

test('TabReceitas: rendimento decimal min 1, id rec-rend e arredondar no digitado', () => {
  assert.match(receitas, /<label class="label" for="rec-rend">Rendimento<\/label>/)
  assert.match(receitas, /<Stepper id="rec-rend" v-model="form\.rendimento" variante="rendimento"/)
  assert.match(receitas, /editavel="decimal" :min="1" rotulo="rendimento" placeholder="1"/)
  assert.match(receitas, /if \(!texto\) form\.rendimento = ''\n  else if \(form\.rendimento\) form\.rendimento = arredondar\(form\.rendimento, casasEstoque\(form\.unidade_rendimento\)\)/)
  // passo −/+ não passa pelo arredondar (só digitado), como antes
  assert.match(receitas, /function aoDigitarRendimento\(\{ origem, texto \}\) \{\n  if \(origem !== 'digitado'\) return/)
  assert.doesNotMatch(receitas, /rec-passo|stepQty|ing-qty-btn|ing-input-slim|ing-unit-slim/)
  // CSS global do stepper de ingrediente antigo saiu (vive na variante)
  assert.doesNotMatch(mainCss, /\.ing-qty-stepper \{|\.ing-qty-btn|\.ing-input-slim|\.ing-unit-slim/)
})
