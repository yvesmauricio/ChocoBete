<template>
  <BaseModal :title="titulo" @close="sair">
    <div class="te">
      <!-- ── Etiqueta: prévia ao vivo; no layout livre os blocos se arrastam e se redimensionam ── -->
      <div class="te-topo">
        <div class="te-canvas-wrap">
          <div ref="canvasEl" class="te-canvas" :style="{ aspectRatio: `${caixa.w} / ${caixa.h}` }">
            <div class="te-svg" v-html="render.svg"></div>
            <svg
              v-if="livre" class="te-ov" :viewBox="viewBox" preserveAspectRatio="xMidYMid meet"
              @pointermove="mover" @pointerup="soltar" @pointercancel="soltar" @pointerdown.self="selId = ''"
            >
              <g v-for="b in blocosVisiveis" :key="b.id">
                <rect
                  class="te-hit" :class="{ 'is-sel': b.id === selId }"
                  :x="caixa.x + b.x" :y="caixa.y + b.y" :width="Math.max(b.w, 0.8)" :height="Math.max(b.tipo === 'linha' ? Math.abs(b.h) : b.h, 0.8)"
                  :stroke-width="px(1.4)" :stroke-dasharray="`${px(4)} ${px(3)}`"
                  @pointerdown="iniciar($event, b, 'mover')"
                />
                <template v-if="b.id === selId">
                  <rect
                    v-for="h in ALCAS" :key="h.id" class="te-alca"
                    :x="alcaX(b, h) - px(7)" :y="alcaY(b, h) - px(7)" :width="px(14)" :height="px(14)" :rx="px(3)"
                    :stroke-width="px(1.5)" :style="{ cursor: h.cursor }"
                    @pointerdown="iniciar($event, b, h.id)"
                  />
                </template>
              </g>
            </svg>
          </div>
        </div>
        <p class="te-nota" role="status">
          <i class="fas fa-ruler-combined" aria-hidden="true"></i>
          <span>{{ notaCaixa }}</span>
        </p>
        <div v-if="erro" class="te-erro" role="alert"><i class="fas fa-circle-exclamation" aria-hidden="true"></i> {{ erro }}</div>
      </div>

      <!-- ── Dados de teste ── -->
      <div class="te-grupo te-teste">
        <div>
          <label class="label" for="te-sabor">Testar com o nome</label>
          <input id="te-sabor" v-model="saborTeste" class="input" maxlength="60" />
        </div>
        <div>
          <label class="label" for="te-amostra">Preenchidos</label>
          <select id="te-amostra" v-model="amostra" class="input te-amostra" title="Quais campos aparecem na prévia: com os vazios, o bloco some">
            <option value="completo">Todos</option>
            <option value="minimo">Só nome/contato</option>
          </select>
        </div>
      </div>

      <!-- ── Blocos ── -->
      <div class="te-barra">
        <span class="label te-rotulo">Blocos</span>
        <div class="te-add" role="group" aria-label="Adicionar bloco">
          <button v-for="t in ADICIONAR" :key="t.tipo" type="button" class="te-add-btn" :aria-label="`Adicionar ${t.nome}`" @click="adicionar(t.tipo)">
            <i :class="t.icone" aria-hidden="true"></i><span>{{ t.nome }}</span>
          </button>
        </div>
      </div>

      <div class="te-chips" role="listbox" aria-label="Blocos da etiqueta">
        <button
          v-for="b in draft.blocos" :key="b.id" type="button" class="te-chip" role="option"
          :class="{ 'is-sel': b.id === selId, 'is-off': b.visivel === false }" :aria-selected="b.id === selId"
          @click="selId = b.id"
        >
          <i :class="ICONE[b.tipo]" aria-hidden="true"></i>
          <span>{{ rotuloBloco(b) }}</span>
        </button>
      </div>

      <!-- ── Propriedades do bloco selecionado ── -->
      <div v-if="sel" class="te-props">
        <div class="te-props-topo">
          <strong class="te-props-tit"><i :class="ICONE[sel.tipo]" aria-hidden="true"></i> {{ NOME[sel.tipo] }}</strong>
          <div class="te-acoes">
            <button type="button" class="te-ic" aria-label="Subir (passa para trás)" :disabled="indiceSel <= 0" @click="mudarOrdem(-1)"><i class="fas fa-arrow-up"></i></button>
            <button type="button" class="te-ic" aria-label="Descer (passa para frente)" :disabled="indiceSel >= draft.blocos.length - 1" @click="mudarOrdem(1)"><i class="fas fa-arrow-down"></i></button>
            <button type="button" class="te-ic" :aria-label="sel.visivel === false ? 'Mostrar' : 'Esconder'" @click="sel.visivel = sel.visivel === false"><i :class="sel.visivel === false ? 'fas fa-eye-slash' : 'fas fa-eye'"></i></button>
            <button type="button" class="te-ic" aria-label="Duplicar" @click="duplicar"><i class="far fa-clone"></i></button>
            <button type="button" class="te-ic te-ic--del" aria-label="Apagar bloco" @click="apagar"><i class="fas fa-trash"></i></button>
          </div>
        </div>

        <!-- Texto / QR: conteúdo com campos -->
        <div v-if="sel.tipo === 'texto' || sel.tipo === 'qr'" class="te-campo">
          <label class="label" for="te-texto">{{ sel.tipo === 'qr' ? 'Conteúdo do QR code' : 'Texto' }}</label>
          <input id="te-texto" v-model="sel.texto" class="input" maxlength="300" :placeholder="sel.tipo === 'qr' ? 'https://instagram.com/{instagram}' : 'Ex.: Validade: {validade}'" />
          <select class="input te-inserir" aria-label="Inserir campo" @change="inserirCampo($event)">
            <option value="">+ Inserir campo…</option>
            <optgroup label="De cada etiqueta">
              <option v-for="c in CAMPOS.filter(c => c.origem === 'etiqueta')" :key="c.id" :value="c.id">{{ c.rotulo }}</option>
            </optgroup>
            <optgroup label="Da loja">
              <option v-for="c in CAMPOS.filter(c => c.origem === 'loja')" :key="c.id" :value="c.id">{{ c.rotulo }}</option>
            </optgroup>
          </select>
          <p class="hint">Campo entre chaves, ex.: <code>{validade}</code>. Se todos os campos do bloco estiverem vazios, o bloco some.</p>
        </div>

        <template v-if="sel.tipo === 'texto'">
          <div class="te-grade">
            <div class="te-campo">
              <label class="label" for="te-fonte">Fonte</label>
              <select id="te-fonte" v-model="sel.fonte" class="input">
                <option v-for="f in listaFontes" :key="f.id" :value="f.id">{{ f.rotulo }}</option>
              </select>
            </div>
            <div class="te-campo">
              <label class="label" for="te-cor">Cor</label>
              <input id="te-cor" v-model="sel.cor" type="color" class="te-cor" />
            </div>
            <div class="te-campo">
              <label class="label" for="te-tam">Tamanho (pt)</label>
              <input id="te-tam" v-model.number="sel.tam" type="number" class="input" min="3" max="60" step="0.5" inputmode="decimal" />
            </div>
            <div class="te-campo">
              <label class="label" for="te-tmin">Mínimo ao encolher</label>
              <input id="te-tmin" v-model.number="sel.tamMin" type="number" class="input" min="3" max="60" step="0.5" inputmode="decimal" />
            </div>
            <div class="te-campo">
              <label class="label" for="te-ml">Linhas no máximo</label>
              <input id="te-ml" v-model.number="sel.maxLinhas" type="number" class="input" min="1" max="8" step="1" inputmode="numeric" />
            </div>
          </div>
          <div class="te-chk">
            <label class="te-chk-i"><input v-model="sel.negrito" type="checkbox" /> Negrito</label>
            <label class="te-chk-i"><input v-model="sel.maiusculas" type="checkbox" /> MAIÚSCULAS</label>
          </div>
          <div class="te-campo">
            <span class="label">Alinhamento</span>
            <div class="te-seg" role="group" aria-label="Alinhamento horizontal">
              <button v-for="a in ALINHAMENTOS" :key="a.id" type="button" class="te-seg-btn" :class="{ 'is-ativo': sel.alinha === a.id }" :aria-pressed="sel.alinha === a.id" :aria-label="a.nome" @click="sel.alinha = a.id"><i :class="a.icone" aria-hidden="true"></i></button>
              <template v-if="livre">
                <span class="te-seg-sep" aria-hidden="true"></span>
                <button v-for="v in VALIGN" :key="v.id" type="button" class="te-seg-btn" :class="{ 'is-ativo': (sel.valign || 'middle') === v.id }" :aria-pressed="(sel.valign || 'middle') === v.id" :aria-label="v.nome" @click="sel.valign = v.id"><i :class="v.icone" aria-hidden="true"></i></button>
              </template>
            </div>
          </div>
        </template>

        <template v-if="sel.tipo === 'imagem'">
          <p class="hint te-logo-dica">
            <i :class="imagemAtual ? 'fas fa-circle-check' : 'fas fa-triangle-exclamation'" aria-hidden="true"></i>
            <span v-if="sel.imagem">Usa uma imagem exclusiva deste template. A transparência de PNG é preservada.</span>
            <span v-else-if="temLogo">Usa o logo cadastrado em Ajustes. A transparência de PNG é preservada.</span>
            <span v-else>Nenhum logo cadastrado. Escolha uma imagem ou cadastre o logo em Ajustes › Empresa.</span>
          </p>
          <div class="te-imagem-acoes">
            <button type="button" class="btn btn-secondary btn-sm" @click="entradaImagem?.click()">
              <i class="far fa-image" aria-hidden="true"></i> Escolher outra imagem
            </button>
            <button v-if="sel.imagem" type="button" class="btn btn-secondary btn-sm" @click="usarLogoCadastrado">
              Usar logo cadastrado
            </button>
            <input ref="entradaImagem" class="te-arquivo" type="file" accept="image/*" @change="escolherImagem" />
          </div>
          <img v-if="imagemAtual" class="te-imagem-preview" :src="imagemAtual" alt="Prévia da imagem do bloco" />
          <p v-if="erroImagem" class="te-erro" role="alert">{{ erroImagem }}</p>
          <div class="te-campo">
            <span class="label">Posição do logo na caixa</span>
            <div class="te-seg" role="group" aria-label="Posição do logo">
              <button v-for="a in ALINHAMENTOS" :key="a.id" type="button" class="te-seg-btn" :class="{ 'is-ativo': sel.alinha === a.id }" :aria-pressed="sel.alinha === a.id" :aria-label="a.nome" @click="sel.alinha = a.id"><i :class="a.icone" aria-hidden="true"></i></button>
              <span class="te-seg-sep" aria-hidden="true"></span>
              <button v-for="v in VALIGN" :key="v.id" type="button" class="te-seg-btn" :class="{ 'is-ativo': (sel.valign || 'middle') === v.id }" :aria-pressed="(sel.valign || 'middle') === v.id" :aria-label="v.nome" @click="sel.valign = v.id"><i :class="v.icone" aria-hidden="true"></i></button>
            </div>
          </div>
        </template>

        <div v-if="sel.tipo === 'qr' || sel.tipo === 'linha'" class="te-grade">
          <div class="te-campo">
            <label class="label" for="te-cor2">Cor</label>
            <input id="te-cor2" v-model="sel.cor" type="color" class="te-cor" />
          </div>
          <div v-if="sel.tipo === 'linha'" class="te-campo">
            <label class="label" for="te-esp">Espessura (mm)</label>
            <input id="te-esp" v-model.number="sel.espessura" type="number" class="input" min="0.05" max="3" step="0.05" inputmode="decimal" />
          </div>
        </div>

        <div v-if="sel.tipo === 'retangulo' || sel.tipo === 'circulo'" class="te-grade">
          <div class="te-campo">
            <label class="label" for="te-borda">Borda (mm)</label>
            <input id="te-borda" v-model.number="sel.borda" type="number" class="input" min="0" max="3" step="0.1" inputmode="decimal" />
          </div>
          <div class="te-campo">
            <label class="label" for="te-cb">Cor da borda</label>
            <input id="te-cb" v-model="sel.corBorda" type="color" class="te-cor" />
          </div>
          <div class="te-campo">
            <label class="te-chk-i te-fill"><input type="checkbox" :checked="!!sel.preenchimento" @change="sel.preenchimento = $event.target.checked ? '#f5e6c8' : null" /> Preenchimento</label>
            <input v-if="sel.preenchimento" v-model="sel.preenchimento" type="color" class="te-cor" aria-label="Cor do preenchimento" />
          </div>
        </div>

        <!-- Posição e tamanho (layout livre) -->
        <div v-if="livre" class="te-grade te-pos">
          <div class="te-campo"><label class="label" for="te-x">Esquerda (mm)</label><input id="te-x" v-model.number="sel.x" type="number" class="input" step="0.5" inputmode="decimal" /></div>
          <div class="te-campo"><label class="label" for="te-y">Topo (mm)</label><input id="te-y" v-model.number="sel.y" type="number" class="input" step="0.5" inputmode="decimal" /></div>
          <div class="te-campo"><label class="label" for="te-w">{{ sel.tipo === 'linha' ? 'Comprimento X' : 'Largura' }} (mm)</label><input id="te-w" v-model.number="sel.w" type="number" class="input" step="0.5" inputmode="decimal" /></div>
          <div class="te-campo"><label class="label" for="te-h">{{ sel.tipo === 'linha' ? 'Comprimento Y' : 'Altura' }} (mm)</label><input id="te-h" v-model.number="sel.h" type="number" class="input" step="0.5" inputmode="decimal" /></div>
        </div>
      </div>
      <p v-else class="hint te-vazio">Toque num bloco (na etiqueta ou na lista) para editar. Use os botões acima para adicionar.</p>

      <!-- ── Geral ── -->
      <div class="te-grupo">
        <label class="label" for="te-nome">Nome do template</label>
        <input id="te-nome" v-model="draft.nome" class="input" maxlength="60" placeholder="Ex.: Etiqueta de produto" />
      </div>
      <div v-if="!livre" class="te-grade">
        <div class="te-campo">
          <label class="label" for="te-dx">Ajuste horizontal (mm)</label>
          <input id="te-dx" v-model.number="draft.dx" type="number" class="input" min="-5" max="5" step="0.1" inputmode="decimal" />
        </div>
        <div class="te-campo">
          <label class="label" for="te-dy">Ajuste vertical (mm)</label>
          <input id="te-dy" v-model.number="draft.dy" type="number" class="input" min="-5" max="5" step="0.1" inputmode="decimal" />
        </div>
      </div>
      <p v-if="!livre" class="hint">
        Layout em pilha: os textos ficam um embaixo do outro, centralizados na etiqueta, e encolhem juntos para caber.
        Para posicionar cada coisa onde quiser (logo, QR, linhas), crie um template livre.
      </p>
    </div>

    <template #foot>
      <button type="button" class="btn btn-primary te-salvar" :disabled="!!erro" @click="salvar">
        <i class="fas fa-check"></i> Salvar e usar
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { reactive, computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import BaseModal from './BaseModal.vue'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { CAMPOS, MAX_BLOCOS, normalizarTemplate } from '../composables/etiquetasTemplate.js'
import { ALINHAMENTOS, FONTES } from '../composables/etiquetasEstilo.js'
import { montarSvgEtiqueta } from '../composables/etiquetasPdfCore.js'
import { prepararImagensTemplate } from '../composables/etiquetasImagens.js'
import { gerarQrMatriz } from '../services/qrCodeService.js'
import { processarLogo } from '../utils.js'

const props = defineProps({
  template: { type: Object, default: null },   // template a editar; null = novo (em branco)
  modelo: { type: Object, required: true },    // folha em uso (define o tamanho da etiqueta)
  logo: { type: String, default: '' },         // data URL do logo da loja
  globais: { type: Object, default: () => ({}) }, // { loja, instagram, whatsapp }
  contato: { type: String, default: '' }
})
const emit = defineEmits(['close', 'salvar'])
const confirmar = useAppConfirm()

// ── Constantes de tela ──────────────────────────────────────────────────────
const ICONE = { texto: 'fas fa-font', imagem: 'far fa-image', qr: 'fas fa-qrcode', linha: 'fas fa-minus', retangulo: 'far fa-square', circulo: 'far fa-circle' }
const NOME = { texto: 'Texto', imagem: 'Logo', qr: 'QR code', linha: 'Linha', retangulo: 'Retângulo', circulo: 'Círculo' }
const ADICIONAR = [
  { tipo: 'texto', nome: 'Texto', icone: ICONE.texto },
  { tipo: 'imagem', nome: 'Logo', icone: ICONE.imagem },
  { tipo: 'qr', nome: 'QR', icone: ICONE.qr },
  { tipo: 'linha', nome: 'Linha', icone: ICONE.linha },
  { tipo: 'retangulo', nome: 'Quadro', icone: ICONE.retangulo },
  { tipo: 'circulo', nome: 'Círculo', icone: ICONE.circulo }
]
const VALIGN = [
  { id: 'top', nome: 'Alinhar em cima', icone: 'fas fa-arrow-up-long' },
  { id: 'middle', nome: 'Centralizar na vertical', icone: 'fas fa-arrows-up-down' },
  { id: 'bottom', nome: 'Alinhar embaixo', icone: 'fas fa-arrow-down-long' }
]
const ALCAS = [
  { id: 'nw', fx: 0, fy: 0, cursor: 'nwse-resize' }, { id: 'ne', fx: 1, fy: 0, cursor: 'nesw-resize' },
  { id: 'sw', fx: 0, fy: 1, cursor: 'nesw-resize' }, { id: 'se', fx: 1, fy: 1, cursor: 'nwse-resize' }
]
const listaFontes = Object.entries(FONTES).map(([id, f]) => ({ id, rotulo: f.rotulo || f.nome || id }))

// ── Rascunho ────────────────────────────────────────────────────────────────
const caixa0 = props.modelo.etiqueta
const W0 = caixa0.w, H0 = props.modelo.forma === 'circulo' ? caixa0.w : caixa0.h
const clone = (o) => JSON.parse(JSON.stringify(o))
const emBranco = () => ({
  id: '', nome: 'Novo template', layout: 'livre', dx: 0, dy: 0,
  blocos: [{ id: 'b1', tipo: 'texto', texto: '{sabor}', x: 2, y: Math.round(H0 * 0.3 * 2) / 2, w: Math.max(4, W0 - 4), h: Math.max(3, Math.round(H0 * 0.4 * 2) / 2), tam: 12, tamMin: 6, negrito: true, fonte: 'sans', cor: '#000000', maiusculas: false, maxLinhas: 2, alinha: 'center', valign: 'middle', visivel: true }]
})
const draft = reactive(props.template ? clone(props.template) : emBranco())
const original = JSON.stringify(draft)
const livre = computed(() => draft.layout === 'livre')
const selId = ref(draft.blocos[0]?.id || '')
const sel = computed(() => draft.blocos.find(b => b.id === selId.value) || null)
const indiceSel = computed(() => draft.blocos.findIndex(b => b.id === selId.value))
const titulo = computed(() => (props.template && props.template.id ? 'Editar template' : 'Novo template'))

// ── Prévia: o MESMO motor da impressão ──────────────────────────────────────
const saborTeste = ref('Brigadeiro')
const amostra = ref('completo')
const imagens = ref({})
const entradaImagem = ref(null)
const erroImagem = ref('')
const temLogo = computed(() => !!props.logo)
const imagemAtual = computed(() => sel.value?.fonte === 'logo' ? props.logo : sel.value?.imagem || '')
const fontesImagem = computed(() => draft.blocos
  .filter(b => b.tipo === 'imagem')
  .map(b => `${b.fonte || 'logo'}|${b.imagem || ''}`))
watch([() => props.logo, fontesImagem], async ([logo], _, onCleanup) => {
  let vigente = true
  onCleanup(() => { vigente = false })
  try {
    const prontas = await prepararImagensTemplate(draft, logo)
    if (vigente) imagens.value = prontas
  } catch (err) {
    if (vigente) {
      imagens.value = {}
      erroImagem.value = err?.message || 'Não foi possível carregar a imagem.'
    }
  }
}, { immediate: true })
async function escolherImagem(ev) {
  const arquivo = ev.target.files?.[0]
  ev.target.value = ''
  if (!arquivo || !sel.value) return
  erroImagem.value = ''
  const blocoId = sel.value.id
  try {
    const imagem = await processarLogo(arquivo, { maxLado: 480 })
    const bloco = draft.blocos.find(b => b.id === blocoId)
    if (!bloco) return
    bloco.fonte = `imagem-${bloco.id}`
    bloco.imagem = imagem
  } catch (err) {
    erroImagem.value = err?.message || 'Não foi possível carregar a imagem.'
  }
}
function usarLogoCadastrado() {
  if (!sel.value) return
  sel.value.fonte = 'logo'
  sel.value.imagem = ''
  erroImagem.value = ''
}

const campos = computed(() => {
  const c = {}
  for (const x of CAMPOS) c[x.id] = x.exemplo
  c.sabor = saborTeste.value || c.sabor
  c.contato = props.contato || c.contato
  c.loja = props.globais.loja || c.loja
  c.instagram = props.globais.instagram || c.instagram
  c.whatsapp = props.globais.whatsapp || c.whatsapp
  if (amostra.value === 'minimo') for (const x of CAMPOS) if (x.origem === 'etiqueta' && x.id !== 'sabor' && x.id !== 'nome') c[x.id] = ''
  return c
})

// Última versão válida: enquanto o rascunho está inválido (ex.: sem blocos) a prévia não pisca em branco
let ultimoValido = normalizarTemplate({ ...clone(draft), id: draft.id || 'rascunho' }).template
const normalizado = computed(() => {
  const r = normalizarTemplate({ ...clone(draft), id: draft.id || 'rascunho' })
  if (r.template) ultimoValido = r.template
  return r
})
const erro = computed(() => normalizado.value.erro || '')
const tpl = computed(() => normalizado.value.template || ultimoValido)
const blocosVisiveis = computed(() => (livre.value ? tpl.value.blocos.filter(b => b.visivel !== false) : []))

const render = computed(() => montarSvgEtiqueta(
  tpl.value, campos.value, undefined, props.modelo,
  { imagens: imagens.value, qr: gerarQrMatriz, globais: {} }
))
const caixa = computed(() => render.value.caixa)
const viewBox = computed(() => `${caixa.value.x} ${caixa.value.y} ${caixa.value.w} ${caixa.value.h}`)
const notaCaixa = computed(() => {
  const m = props.modelo
  const medida = m.forma === 'circulo' ? `${fmt(W0)} mm de diâmetro` : `${fmt(W0)} × ${fmt(H0)} mm`
  return livre.value
    ? `Etiqueta de ${medida} (${m.nome}). Arraste os blocos; as medidas valem para esta folha.`
    : `Etiqueta de ${medida} (${m.nome}).`
})
const fmt = (v) => String(Math.round(v * 100) / 100).replace('.', ',')

// ── Arrastar e redimensionar ────────────────────────────────────────────────
const canvasEl = ref(null)
const largPx = ref(300)
let ro = null
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !canvasEl.value) return
  ro = new ResizeObserver(() => { largPx.value = canvasEl.value?.clientWidth || 300 })
  ro.observe(canvasEl.value)
  largPx.value = canvasEl.value.clientWidth || 300
})
onBeforeUnmount(() => ro?.disconnect())
// pixels de tela → unidades do viewBox (mm), para alças de tamanho constante
const px = (n) => (n * caixa.value.w) / Math.max(largPx.value, 1)
const alcaX = (b, h) => caixa.value.x + b.x + h.fx * Math.max(b.w, 0.8)
const alcaY = (b, h) => caixa.value.y + b.y + h.fy * Math.max(b.tipo === 'linha' ? Math.abs(b.h) : b.h, 0.8)

const snap = (v) => Math.round(v * 2) / 2
let arrasto = null
function iniciar(ev, bn, modo) {
  ev.preventDefault()
  ev.stopPropagation()
  const b = draft.blocos.find(x => x.id === bn.id)
  if (!b) return
  selId.value = b.id
  arrasto = { modo, id: b.id, x0: ev.clientX, y0: ev.clientY, o: { x: bn.x, y: bn.y, w: bn.w, h: bn.h } }
  try { ev.currentTarget.setPointerCapture(ev.pointerId) } catch { /* sem captura: segue pelo svg */ }
}
function mover(ev) {
  if (!arrasto) return
  const b = draft.blocos.find(x => x.id === arrasto.id)
  const r = canvasEl.value?.getBoundingClientRect()
  if (!b || !r || !r.width) return
  const k = caixa.value.w / r.width
  const dx = (ev.clientX - arrasto.x0) * k
  const dy = (ev.clientY - arrasto.y0) * k
  const o = arrasto.o
  if (arrasto.modo === 'mover') {
    b.x = snap(o.x + dx); b.y = snap(o.y + dy)
    return
  }
  const minimo = b.tipo === 'linha' ? 0 : 1
  let x = o.x, y = o.y, w = o.w, h = o.h
  if (arrasto.modo.includes('e')) w = Math.max(minimo, snap(o.w + dx))
  if (arrasto.modo.includes('w')) { const nx = snap(o.x + dx); w = Math.max(minimo, o.w + (o.x - nx)); x = o.x + o.w - w }
  if (arrasto.modo.includes('s')) h = Math.max(minimo, snap(o.h + dy))
  if (arrasto.modo.includes('n')) { const ny = snap(o.y + dy); h = Math.max(minimo, o.h + (o.y - ny)); y = o.y + o.h - h }
  Object.assign(b, { x, y, w, h })
}
function soltar() { arrasto = null }

// ── Blocos ──────────────────────────────────────────────────────────────────
function novoId() {
  const usados = new Set(draft.blocos.map(b => b.id))
  let n = draft.blocos.length + 1
  while (usados.has(`b${n}`)) n++
  return `b${n}`
}
function adicionar(tipo) {
  if (draft.blocos.length >= MAX_BLOCOS) return
  if (!livre.value && tipo !== 'texto') return
  const w = Math.max(4, Math.min(30, W0 - 4)), h = Math.max(2, Math.min(6, H0 - 4))
  const base = { id: novoId(), tipo, visivel: true, x: 2, y: 2, w, h }
  const lado = Math.max(2, Math.min(14, W0 - 4, H0 - 4))
  const extra = {
    texto: { texto: 'Texto', fonte: 'sans', tam: 9, tamMin: 5, negrito: false, cor: '#000000', maiusculas: false, maxLinhas: 2, alinha: livre.value ? 'left' : 'center', valign: 'middle' },
    imagem: { fonte: 'logo', w: Math.max(2, Math.min(14, W0 - 4)), h: Math.max(2, Math.min(10, H0 - 4)), alinha: 'center', valign: 'middle' },
    qr: { texto: 'https://', w: lado, h: lado, cor: '#000000' },
    linha: { w: Math.max(4, W0 - 4), h: 0, espessura: 0.3, cor: '#000000' },
    retangulo: { borda: 0.3, corBorda: '#000000', preenchimento: null, w: Math.max(4, W0 - 4), h: Math.max(3, H0 - 4) },
    circulo: { borda: 0.3, corBorda: '#000000', preenchimento: null, w: lado, h: lado }
  }[tipo]
  const b = { ...base, ...extra }
  draft.blocos.push(b)
  selId.value = b.id
}
function duplicar() {
  const b = sel.value
  if (!b || draft.blocos.length >= MAX_BLOCOS) return
  const c = { ...clone(b), id: novoId() }
  if (livre.value) { c.x = (c.x || 0) + 2; c.y = (c.y || 0) + 2 }
  draft.blocos.splice(indiceSel.value + 1, 0, c)
  selId.value = c.id
}
function apagar() {
  const i = indiceSel.value
  if (i < 0) return
  draft.blocos.splice(i, 1)
  selId.value = draft.blocos[Math.min(i, draft.blocos.length - 1)]?.id || ''
}
function mudarOrdem(d) {
  const i = indiceSel.value, j = i + d
  if (i < 0 || j < 0 || j >= draft.blocos.length) return
  const [b] = draft.blocos.splice(i, 1)
  draft.blocos.splice(j, 0, b)
}
function inserirCampo(ev) {
  const id = ev.target.value
  ev.target.value = ''
  if (!id || !sel.value) return
  sel.value.texto = `${sel.value.texto || ''}{${id}}`
}
// Nome da camada na faixa de blocos: campo puro vira o nome do campo ({instagram} → "Instagram");
// texto livre troca cada {campo} pelo nome dele e corta numa palavra inteira (nunca no meio dela).
function rotuloBloco(b) {
  if (b.tipo !== 'texto') return NOME[b.tipo]
  const bruto = String(b.texto || '').trim()
  if (!bruto) return 'Texto'
  const campo = (id) => CAMPOS.find(c => c.id === id.toLowerCase())?.rotulo
  const unico = bruto.match(/^\{([a-z_][a-z0-9_]*)\}$/i)
  if (unico && campo(unico[1])) return campo(unico[1])
  const limpo = bruto.replace(/\{([a-z_][a-z0-9_]*)\}/gi, (_, id) => campo(id) || id).replace(/\s+/g, ' ')
  if (limpo.length <= 18) return limpo
  const corte = limpo.slice(0, 18)
  const ate = corte.lastIndexOf(' ')
  return (ate > 5 ? corte.slice(0, ate) : corte).trim()
}

// ── Salvar / sair ───────────────────────────────────────────────────────────
function salvar() {
  const r = normalizarTemplate({ ...clone(draft), id: draft.id || 'novo' })
  if (r.erro) return
  emit('salvar', { ...r.template, id: draft.id || undefined })
}
async function sair() {
  if (JSON.stringify(draft) !== original) {
    const ok = await confirmar.ask('Descartar as alterações deste template?', {
      title: 'Sair sem salvar', icon: 'fas fa-triangle-exclamation', type: 'danger', confirmLabel: 'Descartar', cancelLabel: 'Continuar editando'
    })
    if (!ok) return
  }
  emit('close')
}
</script>

<style scoped>
.te { padding: 0 16px 24px; }
.te-topo { position: sticky; top: 0; z-index: 3; margin: 0 -16px 12px; padding: 12px 16px 8px; background: var(--bg); border-bottom: 1px solid var(--border); }
.te-canvas-wrap { background: repeating-conic-gradient(#f3ede4 0% 25%, #faf6ef 0% 50%) 0 0 / 14px 14px; border-radius: var(--r-md); padding: 10px; display: flex; justify-content: center; }
.te-canvas { position: relative; width: 100%; max-width: 420px; max-height: 38vh; margin: 0 auto; box-shadow: var(--shadow-sm); line-height: 0; }
.te-svg { position: absolute; inset: 0; }
.te-svg :deep(svg) { display: block; width: 100%; height: 100%; }
.te-ov { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
.te-hit { fill: rgba(0,0,0,.001); stroke: rgba(160,110,40,.45); cursor: move; touch-action: none; }
.te-hit.is-sel { stroke: var(--brown); fill: rgba(160,110,40,.07); }
.te-alca { fill: var(--surface); stroke: var(--brown); touch-action: none; }
.te-nota { margin: 8px 0 0; font-size: var(--fs-xs); color: var(--muted); display: flex; gap: 6px; line-height: 1.35; }
.te-erro { margin-top: 6px; font-size: var(--fs-sm); font-weight: 700; color: var(--red); }

.te-grupo { margin-bottom: 14px; }
.te-grupo .label, .te-campo .label { display: block; margin-bottom: 6px; }
.te-grupo .input, .te-campo .input { width: 100%; }
.te-teste { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 0 10px; }
.te-amostra { padding-right: 28px; }

.te-barra { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; margin: 4px 0 8px; }
.te-rotulo { margin: 0; }
.te-add { display: flex; gap: 6px; flex-wrap: wrap; }
.te-add-btn { min-height: 36px; padding: 0 10px; border-radius: var(--r-sm); border: 1.5px solid var(--border2); background: var(--surface); color: var(--brown-dark); font-size: var(--fs-xs); font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; }
.te-add-btn:active { background: var(--gold-bg); }

.te-chips { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 10px; -webkit-overflow-scrolling: touch; }
.te-chip { flex: 0 0 auto; min-height: 38px; padding: 0 12px; border-radius: var(--r-full); border: 1.5px solid var(--border2); background: var(--surface); color: var(--muted); font-size: var(--fs-xs); font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.te-chip.is-sel { background: var(--gold-bg); border-color: var(--gold-dark); color: var(--gold-dark); }
.te-chip.is-off { opacity: .5; }

.te-props { border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); padding: 12px; margin-bottom: 16px; }
.te-props-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.te-props-tit { font-size: var(--fs-md); color: var(--brown-dark); display: inline-flex; gap: 6px; align-items: center; }
.te-acoes { display: flex; gap: 4px; }
.te-ic { width: 38px; height: 38px; border-radius: var(--r-sm); border: 1.5px solid var(--border2); background: var(--bg); color: var(--brown-dark); cursor: pointer; }
.te-ic:disabled { opacity: .35; cursor: default; }
.te-ic--del { color: var(--red); }
.te-campo { margin-bottom: 10px; }
.te-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }
.te-pos { border-top: 1px dashed var(--border2); padding-top: 10px; margin-top: 4px; }
.te-inserir { margin-top: 6px; }
.te-cor { width: 100%; height: 44px; padding: 2px; border: 1.5px solid var(--border2); border-radius: var(--r-sm); background: var(--surface); }
.te-chk { display: flex; gap: 18px; margin-bottom: 10px; }
.te-chk-i { display: inline-flex; align-items: center; gap: 8px; font-size: var(--fs-md); font-weight: 600; min-height: 36px; }
.te-fill { margin-bottom: 6px; }
.te-seg { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.te-seg-btn { width: 44px; height: 44px; border-radius: var(--r-sm); border: 1.5px solid var(--border2); background: var(--surface); color: var(--muted); cursor: pointer; }
.te-seg-btn.is-ativo { background: var(--gold-bg); border-color: var(--gold-dark); color: var(--gold-dark); }
.te-seg-sep { width: 1px; height: 28px; background: var(--border2); margin: 0 4px; }
.te-logo-dica i { margin-right: 4px; color: var(--gold-dark); }
.te-imagem-acoes { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 10px; }
.te-arquivo { display: none; }
.te-imagem-preview { display: block; width: 64px; height: 64px; object-fit: contain; margin: 0 0 10px; border: 1px solid var(--border); border-radius: var(--r-sm); background-color: var(--surface); background-image: linear-gradient(45deg, var(--bg) 25%, transparent 25%), linear-gradient(-45deg, var(--bg) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--bg) 75%), linear-gradient(-45deg, transparent 75%, var(--bg) 75%); background-size: 12px 12px; background-position: 0 0, 0 6px, 6px -6px, -6px 0; }
.te-vazio { margin: 0 0 16px; }
.te-salvar { flex: 1; }
code { background: var(--gold-bg); padding: 0 4px; border-radius: var(--r-xs); }
</style>
