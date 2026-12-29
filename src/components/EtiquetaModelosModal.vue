<template>
  <BaseModal :title="modo === 'form' ? (editandoId ? 'Editar folha' : 'Nova folha') : 'Folha de etiquetas'" @close="voltar">
    <!-- ═════════ Lista de folhas ═════════ -->
    <div v-if="modo === 'lista'" class="em">
      <p class="hint em-intro">
        Escolha a folha adesiva que está na impressora. Cada folha guarda a sua própria
        “próxima etiqueta livre”, então trocar de folha não bagunça a outra.
      </p>

      <div class="em-lista" role="radiogroup" aria-label="Folha de etiquetas">
        <div
          v-for="item in itens" :key="item.modelo.id"
          class="em-card" :class="{ 'is-ativa': item.modelo.id === atualId }"
        >
          <button
            type="button" class="em-card-main" role="radio" :aria-checked="item.modelo.id === atualId"
            @click="escolher(item.modelo.id)"
          >
            <span class="em-mini" v-html="miniatura(item.modelo)"></span>
            <span class="em-card-txt">
              <span class="em-card-nome">{{ item.modelo.nome }}</span>
              <span class="em-card-desc">{{ descreverModelo(item.modelo) }}</span>
              <span v-if="item.personalizado" class="em-tag">Da sua loja</span>
            </span>
            <span class="em-radio" aria-hidden="true"></span>
          </button>
          <div v-if="item.personalizado" class="em-card-acoes">
            <button type="button" class="btn btn-secondary btn-sm" @click="editar(item.modelo)"><i class="fas fa-pen"></i> Editar</button>
            <button type="button" class="btn btn-secondary btn-sm em-apagar" @click="apagar(item.modelo)"><i class="fas fa-trash"></i> Apagar</button>
          </div>
        </div>
      </div>

      <button type="button" class="btn btn-primary em-nova" @click="novo">
        <i class="fas fa-plus"></i> Nova folha personalizada
      </button>
      <p class="hint em-dica">
        Para uma folha que não está na lista (outra Pimaco, Avery, redonda…), cadastre as medidas:
        você confere o desenho aqui e pode imprimir um gabarito para testar contra a folha.
      </p>
    </div>

    <!-- ═════════ Formulário ═════════ -->
    <div v-else class="em">
      <div class="em-topo">
        <div v-if="validacao.modelo" class="em-folha" v-html="montarSvgModelo(validacao.modelo)"></div>
        <div v-else class="em-folha em-folha--vazia"><i class="fas fa-table-cells-large" aria-hidden="true"></i></div>
        <p class="em-aviso" :class="validacao.modelo ? 'em-aviso--ok' : formVazio ? 'em-aviso--neutro' : 'em-aviso--erro'" role="status">
          <i :class="validacao.modelo ? 'fas fa-circle-check' : formVazio ? 'fas fa-ruler-combined' : 'fas fa-circle-exclamation'" aria-hidden="true"></i>
          <span>{{ validacao.modelo ? `${validacao.modelo.colunas * validacao.modelo.linhas} etiquetas por folha (papel A4)` : formVazio ? 'Preencha as medidas da folha e o desenho aparece aqui.' : validacao.erro }}</span>
        </p>
      </div>

      <div class="em-grupo">
        <label class="label" for="em-nome">Nome da folha</label>
        <input id="em-nome" v-model="f.nome" class="input" placeholder="Ex.: Redonda 40 mm" maxlength="40" />
      </div>

      <div class="em-grupo">
        <span class="label">Formato da etiqueta</span>
        <div class="em-seg" role="group" aria-label="Formato da etiqueta">
          <button type="button" class="em-seg-btn" :class="{ 'is-ativo': f.forma === 'retangular' }" :aria-pressed="f.forma === 'retangular'" @click="f.forma = 'retangular'">
            <i class="far fa-square" aria-hidden="true"></i> Retangular
          </button>
          <button type="button" class="em-seg-btn" :class="{ 'is-ativo': f.forma === 'circulo' }" :aria-pressed="f.forma === 'circulo'" @click="f.forma = 'circulo'">
            <i class="far fa-circle" aria-hidden="true"></i> Redonda
          </button>
        </div>
      </div>

      <div class="em-grade">
        <div class="em-grupo">
          <label class="label" for="em-col">Colunas</label>
          <input id="em-col" v-model="f.colunas" class="input" inputmode="numeric" placeholder="7" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-lin">Linhas</label>
          <input id="em-lin" v-model="f.linhas" class="input" inputmode="numeric" placeholder="11" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-w">{{ f.forma === 'circulo' ? 'Diâmetro (mm)' : 'Largura (mm)' }}</label>
          <input id="em-w" v-model="f.w" class="input" inputmode="decimal" placeholder="28" />
        </div>
        <div v-if="f.forma !== 'circulo'" class="em-grupo">
          <label class="label" for="em-h">Altura (mm)</label>
          <input id="em-h" v-model="f.h" class="input" inputmode="decimal" placeholder="12" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-me">Margem esquerda (mm)</label>
          <input id="em-me" v-model="f.margemEsq" class="input" inputmode="decimal" placeholder="0" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-mt">Margem de cima (mm)</label>
          <input id="em-mt" v-model="f.margemTopo" class="input" inputmode="decimal" placeholder="0" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-eh">Vão entre colunas (mm)</label>
          <input id="em-eh" v-model="f.espacoH" class="input" inputmode="decimal" placeholder="0" />
        </div>
        <div class="em-grupo">
          <label class="label" for="em-ev">Vão entre linhas (mm)</label>
          <input id="em-ev" v-model="f.espacoV" class="input" inputmode="decimal" placeholder="0" />
        </div>
      </div>

      <div class="em-grupo">
        <label class="label" for="em-pad">Recuo do texto, de cada lado (mm) <span class="em-opc">opcional</span></label>
        <input id="em-pad" v-model="f.padding" class="input" inputmode="decimal" placeholder="automático" />
        <p class="hint">Espaço em branco entre a borda da etiqueta e o texto. Vazio = automático.</p>
      </div>

      <p class="hint em-dica">
        <i class="fas fa-ruler" aria-hidden="true"></i>
        Meça na folha, a partir da borda do <strong>papel</strong>. As medidas costumam vir na embalagem
        ou no catálogo do fabricante. Depois imprima o gabarito e confira contra a luz.
      </p>
    </div>

    <template #foot>
      <template v-if="modo === 'form'">
        <button type="button" class="btn btn-secondary" :disabled="!validacao.modelo || imprimindo" @click="gabarito">
          <i class="fas fa-print"></i> Gabarito
        </button>
        <button type="button" class="btn btn-primary em-salvar" :disabled="!validacao.modelo" @click="salvar">
          <i class="fas fa-check"></i> Salvar e usar
        </button>
      </template>
    </template>
  </BaseModal>
</template>

<script setup>
import { reactive, computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import { useStore } from '../store.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import {
  modelosDisponiveis, descreverModelo, montarSvgModelo, normalizarModelo,
  patchEscolherModelo, patchSalvarModelo, patchRemoverModelo, MODELO_PADRAO_ID
} from '../composables/etiquetasModelos.js'
import { imprimirGabarito, lerMetodo } from '../composables/useEtiquetasPdf.js'

defineProps({
  atualId: { type: String, default: MODELO_PADRAO_ID } // folha em uso
})
const emit = defineEmits(['close'])

const s = useStore()
const confirmar = useAppConfirm()

const itens = computed(() => modelosDisponiveis(s.company))
const modo = ref('lista') // 'lista' | 'form'
const editandoId = ref('')
const imprimindo = ref(false)

const mmTxt = (v) => String(Math.round(v * 100) / 100).replace('.', ',')
const vazio = () => ({
  nome: '', forma: 'retangular', colunas: '', linhas: '', w: '', h: '',
  margemEsq: '', margemTopo: '', espacoH: '', espacoV: '', padding: ''
})
const f = reactive(vazio())

// A folha digitada vira o mesmo objeto que o motor usa; enquanto estiver inválida mostra o motivo.
const validacao = computed(() => {
  const n = (v) => String(v ?? '').trim()
  return normalizarModelo({
    id: editandoId.value || 'rascunho',
    nome: n(f.nome) || 'Folha personalizada',
    forma: f.forma,
    colunas: n(f.colunas),
    linhas: n(f.linhas),
    etiqueta: { w: n(f.w), h: f.forma === 'circulo' ? n(f.w) : n(f.h) },
    margem: { esq: n(f.margemEsq), topo: n(f.margemTopo) },
    espaco: { h: n(f.espacoH), v: n(f.espacoV) },
    padding: n(f.padding)
  })
})

const miniatura = (m) => montarSvgModelo(m)
// Formulário ainda sem as medidas principais: mostra uma instrução, não um erro
const formVazio = computed(() => !String(f.colunas).trim() && !String(f.linhas).trim() && !String(f.w).trim())

function escolher(id) {
  s.saveCompany(patchEscolherModelo(id))
  emit('close')
}

function novo() {
  Object.assign(f, vazio())
  editandoId.value = ''
  modo.value = 'form'
}

function editar(m) {
  Object.assign(f, {
    nome: m.nome, forma: m.forma, colunas: String(m.colunas), linhas: String(m.linhas),
    w: mmTxt(m.etiqueta.w), h: m.forma === 'circulo' ? '' : mmTxt(m.etiqueta.h),
    margemEsq: mmTxt(m.margem.esq), margemTopo: mmTxt(m.margem.topo),
    espacoH: mmTxt(m.espaco.h), espacoV: mmTxt(m.espaco.v),
    padding: mmTxt(m.padding)
  })
  editandoId.value = m.id
  modo.value = 'form'
}

function salvar() {
  const bruto = validacao.value.modelo
  if (!bruto) return
  const r = patchSalvarModelo(s.company, { ...bruto, id: editandoId.value || undefined })
  if (r.erro) { s.notify(r.erro, 'error'); return }
  s.saveCompany(r.patch)
  s.notify('Folha salva e em uso.')
  emit('close')
}

async function apagar(m) {
  const ok = await confirmar.ask(
    `Apagar a folha “${m.nome}”? A posição guardada dela também será esquecida.`,
    { title: 'Apagar folha', icon: 'fas fa-trash', type: 'danger', confirmLabel: 'Apagar' }
  )
  if (!ok) return
  s.saveCompany(patchRemoverModelo(s.company, m.id))
  s.notify('Folha apagada.')
}

async function gabarito() {
  const m = validacao.value.modelo
  if (!m) return
  imprimindo.value = true
  try {
    const r = await imprimirGabarito(m, lerMetodo())
    if (!r.ok && r.erro) s.notify(r.erro, 'error')
  } finally {
    imprimindo.value = false
  }
}

function voltar() {
  if (modo.value === 'form') { modo.value = 'lista'; return }
  emit('close')
}
</script>

<style scoped>
.em { padding: 0 16px 24px; }
.em-intro { margin: 4px 0 12px; }
.em-dica { margin: 12px 0 0; }
.em-dica i { color: var(--gold-dark); margin-right: 4px; }

/* Lista */
.em-lista { display: flex; flex-direction: column; gap: 10px; }
.em-card { border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; transition: border-color var(--t), background var(--t); }
.em-card.is-ativa { border-color: var(--brown); background: var(--gold-bg); }
.em-card-main {
  width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px;
  border: none; background: transparent; text-align: left; cursor: pointer; min-height: 64px;
}
.em-mini { width: 44px; flex-shrink: 0; line-height: 0; }
.em-mini :deep(svg) { display: block; width: 100%; height: auto; box-shadow: var(--shadow-sm); }
.em-card-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.em-card-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.em-card-desc { font-size: var(--fs-xs); color: var(--muted); }
.em-tag { align-self: flex-start; margin-top: 2px; font-size: var(--fs-3xs); font-weight: 800; letter-spacing: .02em; color: var(--gold-dark); background: var(--gold-bg); border: 1px solid var(--gold-dark); border-radius: var(--r-full); padding: 1px 8px; }
.em-radio { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); position: relative; }
.em-card.is-ativa .em-radio { border-color: var(--brown); }
.em-card.is-ativa .em-radio::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--brown); }
.em-card-acoes { display: flex; gap: 8px; padding: 0 12px 12px; }
.em-apagar { color: var(--red); }
.em-nova { width: 100%; margin-top: 14px; }

/* Formulário */
.em-topo {
  position: sticky; top: 0; z-index: 3; margin: 0 -16px 14px; padding: 10px 16px;
  background: var(--bg); border-bottom: 1px solid var(--border);
  display: flex; align-items: center; gap: 14px;
}
.em-folha { width: 84px; flex-shrink: 0; line-height: 0; }
.em-folha :deep(svg) { display: block; width: 100%; height: auto; box-shadow: var(--shadow-sm); }
.em-folha--vazia {
  aspect-ratio: 210 / 297; display: flex; align-items: center; justify-content: center;
  background: var(--surface); border: 1px dashed var(--border2); color: var(--muted); font-size: var(--fs-3xl);
}
.em-aviso { margin: 0; display: flex; align-items: flex-start; gap: 8px; font-size: var(--fs-sm); line-height: 1.4; font-weight: 600; }
.em-aviso i { margin-top: 2px; }
.em-aviso--ok { color: var(--green); }
.em-aviso--erro { color: var(--red); }
.em-aviso--neutro { color: var(--muted); }

.em-grupo { margin-bottom: 12px; }
.em-grupo .label { display: block; margin-bottom: 6px; }
.em-grupo .input { width: 100%; }
.em-opc { font-weight: 500; color: var(--muted); font-size: var(--fs-xs); margin-left: 4px; }
.em-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; }

.em-seg { display: flex; gap: 8px; }
.em-seg-btn {
  flex: 1; min-height: 44px; border-radius: var(--r-sm); border: 1.5px solid var(--border2);
  background: var(--surface); color: var(--muted); font-size: var(--fs-md); font-weight: 700; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px; transition: all var(--t);
}
.em-seg-btn.is-ativo { background: var(--gold-bg); border-color: var(--gold-dark); color: var(--gold-dark); }

.em-salvar { flex: 1; }
</style>
