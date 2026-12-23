<template>
  <div class="ecal">
    <!-- Qual caminho (só aparece quando quem usa não fixa um) -->
    <div v-if="!caminhoFixo" class="ecal-seg" role="tablist" aria-label="Ajustar qual forma de imprimir">
      <button
        v-for="c in CAMINHOS" :key="c.id" type="button" role="tab"
        class="ecal-seg-btn" :class="{ 'is-ativa': caminho === c.id }" :aria-selected="caminho === c.id"
        @click="caminho = c.id"
      >{{ c.label }}</button>
    </div>
    <p v-else class="ecal-caminho">
      <i :class="caminho === 'pdf' ? 'fas fa-file-pdf' : 'fas fa-print'" aria-hidden="true"></i>
      Ajuste de <strong>{{ caminho === 'pdf' ? 'PDF' : 'Imprimir direto' }}</strong>
    </p>

    <!-- Estado atual -->
    <div class="ecal-status" :class="{ 'is-on': ativa }">
      <div class="ecal-status-topo">
        <i :class="ativa ? 'fas fa-circle-check' : 'far fa-circle'" aria-hidden="true"></i>
        <strong>{{ ativa ? 'Ajuste aplicado' : 'Sem ajuste' }}</strong>
      </div>
      <div v-if="ativa" class="ecal-chips">
        <span class="ecal-chip">Escala {{ pct(cal.sx) }} × {{ pct(cal.sy) }}</span>
        <span class="ecal-chip">X {{ mm(cal.ox) }}</span>
        <span class="ecal-chip">Y {{ mm(cal.oy) }}</span>
      </div>
      <p v-else class="ecal-dica">As etiquetas saem como desenhadas. Calibre só se notar diferença na folha.</p>
    </div>

    <!-- Ajuste fino: o caminho mais curto quando só sobra um desvio pequeno -->
    <section class="ecal-bloco">
      <h5 class="ecal-tit">Ajuste fino <span class="ecal-sub">passo de {{ PASSO_TXT }} mm</span></h5>
      <div class="ecal-fino">
        <span class="ecal-fino-rot">Vertical</span>
        <button type="button" class="ecal-nudge" @click="mover(0, -PASSO)"><i class="fas fa-arrow-up" aria-hidden="true"></i> Subir</button>
        <button type="button" class="ecal-nudge" @click="mover(0, PASSO)"><i class="fas fa-arrow-down" aria-hidden="true"></i> Descer</button>
        <span class="ecal-fino-rot">Horizontal</span>
        <button type="button" class="ecal-nudge" @click="mover(-PASSO, 0)"><i class="fas fa-arrow-left" aria-hidden="true"></i> Esquerda</button>
        <button type="button" class="ecal-nudge" @click="mover(PASSO, 0)"><i class="fas fa-arrow-right" aria-hidden="true"></i> Direita</button>
      </div>
      <p class="ecal-dica">Mexe só na posição, na hora. Imprima de novo para conferir.</p>
    </section>

    <!-- Calibração completa com a folha de teste -->
    <section class="ecal-bloco">
      <h5 class="ecal-tit">Calibrar com a folha de teste</h5>
      <ol class="ecal-passos">
        <li>Imprima a folha de teste em papel <b>A4</b> comum, escala 100% (sem “ajustar à página”).</li>
        <li>Meça com régua, em milímetros.</li>
        <li>Digite e toque em <b>Calcular e salvar</b>.</li>
      </ol>
      <button type="button" class="btn btn-secondary btn-sm ecal-cheio" @click="imprimirTeste">
        <i class="fas fa-print" aria-hidden="true"></i> Imprimir folha de teste
      </button>

      <div class="ecal-campos">
        <label class="ecal-campo" :for="`${uid}-a`">
          <span class="ecal-campo-rot"><b>A</b> Largura <em>ideal 190</em></span>
          <span class="ecal-campo-in"><input :id="`${uid}-a`" v-model="med.larguraMm" class="input" inputmode="decimal" placeholder="190" /><i>mm</i></span>
        </label>
        <label class="ecal-campo" :for="`${uid}-b`">
          <span class="ecal-campo-rot"><b>B</b> Altura <em>ideal 270</em></span>
          <span class="ecal-campo-in"><input :id="`${uid}-b`" v-model="med.alturaMm" class="input" inputmode="decimal" placeholder="270" /><i>mm</i></span>
        </label>
        <label class="ecal-campo" :for="`${uid}-c`">
          <span class="ecal-campo-rot"><b>C</b> Margem esq. <em>ideal 10</em></span>
          <span class="ecal-campo-in"><input :id="`${uid}-c`" v-model="med.esquerdaMm" class="input" inputmode="decimal" placeholder="10" /><i>mm</i></span>
        </label>
        <label class="ecal-campo" :for="`${uid}-d`">
          <span class="ecal-campo-rot"><b>D</b> Margem topo <em>ideal 10</em></span>
          <span class="ecal-campo-in"><input :id="`${uid}-d`" v-model="med.topoMm" class="input" inputmode="decimal" placeholder="10" /><i>mm</i></span>
        </label>
      </div>
      <p v-if="erro" class="ecal-erro" role="alert">{{ erro }}</p>

      <button type="button" class="btn btn-primary ecal-cheio" @click="salvar">
        <i class="fas fa-check" aria-hidden="true"></i> Calcular e salvar
      </button>
      <button v-if="ativa" type="button" class="ecal-remover" @click="remover">
        <i class="fas fa-rotate-left" aria-hidden="true"></i> Remover ajuste
      </button>
    </section>

    <p class="ecal-dica ecal-rodape">
      Vale só para este aparelho e para esta forma de imprimir. Não vai no backup nem na sincronização.
    </p>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useStore } from '../store.js'
import { calcularCalibracao, CALIBRACAO_PADRAO } from '../composables/etiquetasPdfCore.js'
import {
  lerMetodo, lerCalibracao, lerMedidas, salvarCalibracao, limparCalibracao,
  carregarPrefsEtiquetas, calibracaoAtiva, imprimirFolhaTeste
} from '../composables/useEtiquetasPdf.js'

const props = defineProps({
  /** 'direta' | 'pdf'. Sem valor: mostra o seletor e começa pela forma padrão do aparelho. */
  caminhoFixo: { type: String, default: '' }
})
const emit = defineEmits(['mudou'])

const s = useStore()
const CAMINHOS = [
  { id: 'direta', label: 'Imprimir direto' },
  { id: 'pdf', label: 'PDF' }
]
const PASSO = 0.5
const PASSO_TXT = '0,5'
const uid = `ecal${Math.random().toString(36).slice(2, 7)}`

const caminho = ref(props.caminhoFixo === 'pdf' ? 'pdf' : props.caminhoFixo === 'direta' ? 'direta' : lerMetodo())
const cal = ref(lerCalibracao(caminho.value))
const ativa = computed(() => calibracaoAtiva(cal.value))
const med = reactive({ larguraMm: '', alturaMm: '', esquerdaMm: '', topoMm: '' })
const erro = ref('')

const fmt = (v, c = 1) => v.toFixed(c).replace('.', ',')
const pct = (v) => `${fmt(v * 100)}%`
const mm = (v) => `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))} mm`
const lerMm = (v) => parseFloat(String(v ?? '').trim().replace(',', '.'))

function limparCampos() {
  Object.keys(med).forEach(k => { med[k] = '' })
  erro.value = ''
}
function preencher() {
  limparCampos()
  cal.value = lerCalibracao(caminho.value)
  const m = lerMedidas(caminho.value)
  if (!m) return
  med.larguraMm = fmt(m.larguraMm, 2).replace(/,?0+$/, '')
  med.alturaMm = fmt(m.alturaMm, 2).replace(/,?0+$/, '')
  med.esquerdaMm = fmt(m.esquerdaMm, 2).replace(/,?0+$/, '')
  med.topoMm = fmt(m.topoMm, 2).replace(/,?0+$/, '')
}
watch(caminho, preencher)
watch(() => props.caminhoFixo, (c) => { if (c === 'pdf' || c === 'direta') caminho.value = c })
onMounted(async () => { await carregarPrefsEtiquetas(); preencher() })

async function imprimirTeste() {
  const r = await imprimirFolhaTeste(caminho.value)
  if (!r.ok && r.erro) s.notify(r.erro, 'error')
}

async function salvar() {
  const medidas = {
    larguraMm: lerMm(med.larguraMm), alturaMm: lerMm(med.alturaMm),
    esquerdaMm: lerMm(med.esquerdaMm), topoMm: lerMm(med.topoMm)
  }
  const r = calcularCalibracao(medidas)
  if (r.erro) { erro.value = r.erro; return }
  erro.value = ''
  await salvarCalibracao(r, caminho.value, medidas)
  preencher()
  emit('mudou')
  s.notify('Ajuste salvo neste aparelho. Imprima e confira na folha.')
}

// Soma um deslocamento em mm ao ajuste salvo (mantém as medidas digitadas, se houver)
async function mover(dx, dy) {
  const base = lerCalibracao(caminho.value) || { ...CALIBRACAO_PADRAO }
  const novo = {
    sx: base.sx, sy: base.sy,
    ox: Math.round((base.ox + dx) * 100) / 100,
    oy: Math.round((base.oy + dy) * 100) / 100
  }
  await salvarCalibracao(novo, caminho.value, lerMedidas(caminho.value))
  cal.value = lerCalibracao(caminho.value)
  emit('mudou')
}

async function remover() {
  await limparCalibracao(caminho.value)
  preencher()
  emit('mudou')
  s.notify('Ajuste removido.')
}
</script>

<style scoped>
.ecal { display: flex; flex-direction: column; gap: 14px; min-width: 0; padding: var(--ecal-pad, 14px 14px 20px); }
.ecal * { box-sizing: border-box; }

.ecal-seg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.ecal-seg-btn {
  min-height: 42px; padding: 8px 6px; border-radius: var(--r-sm); border: 1.5px solid var(--border2);
  background: var(--cream); color: var(--brown-mid); font: inherit; font-size: .85rem; font-weight: 700;
  white-space: nowrap; cursor: pointer;
}
.ecal-seg-btn.is-ativa { background: var(--brown); border-color: var(--brown); color: #fff; }
.ecal-caminho { margin: 0; font-size: .85rem; color: var(--muted); }
.ecal-caminho i { margin-right: 6px; color: var(--gold-dark); }

.ecal-status { border: 1px solid var(--border); border-radius: var(--r-md); padding: 12px 14px; background: var(--bg); }
.ecal-status.is-on { border-color: var(--gold-dark); background: var(--cream); }
.ecal-status-topo { display: flex; align-items: center; gap: 8px; font-size: .92rem; color: var(--brown-dark); }
.ecal-status.is-on .ecal-status-topo i { color: var(--gold-dark); }
.ecal-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.ecal-chip {
  font-size: .76rem; font-weight: 700; padding: 3px 9px; border-radius: 999px;
  background: var(--surface); border: 1px solid var(--border2); color: var(--brown-mid); white-space: nowrap;
}

.ecal-bloco { border: 1px solid var(--border); border-radius: var(--r-md); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.ecal-tit { margin: 0; font-size: .8rem; font-weight: 800; text-transform: uppercase; letter-spacing: .4px; color: var(--brown-dark); }
.ecal-sub { font-weight: 600; text-transform: none; letter-spacing: 0; color: var(--muted); margin-left: 4px; }
.ecal-dica { margin: 0; font-size: .78rem; line-height: 1.45; color: var(--muted); }

.ecal-fino { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.ecal-fino-rot { grid-column: 1 / -1; font-size: .74rem; font-weight: 700; color: var(--muted); margin-bottom: -2px; }
.ecal-nudge {
  min-height: 46px; padding: 8px 6px; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  border-radius: var(--r-sm); border: 1.5px solid var(--border2); background: var(--cream); color: var(--brown-mid);
  font: inherit; font-size: .84rem; font-weight: 700; white-space: nowrap; cursor: pointer;
}
.ecal-nudge:active { transform: scale(.96); background: var(--border); }

.ecal-passos { margin: 0; padding-left: 20px; font-size: .82rem; line-height: 1.45; color: var(--text); display: flex; flex-direction: column; gap: 3px; }
.ecal-cheio { width: 100%; white-space: nowrap; }

.ecal-campos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ecal-campo { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ecal-campo-rot { font-size: .78rem; font-weight: 700; color: var(--brown-dark); line-height: 1.25; }
.ecal-campo-rot b { display: inline-flex; width: 18px; height: 18px; align-items: center; justify-content: center; margin-right: 4px; border-radius: 50%; background: var(--brown); color: #fff; font-size: .68rem; }
.ecal-campo-rot em { display: block; font-style: normal; font-weight: 600; font-size: .7rem; color: var(--muted); margin-left: 22px; }
.ecal-campo-in { position: relative; display: block; }
.ecal-campo-in .input { width: 100%; padding-right: 34px; }
.ecal-campo-in i { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-style: normal; font-size: .74rem; color: var(--muted); pointer-events: none; }

.ecal-erro { margin: 0; font-size: .82rem; font-weight: 700; color: var(--red); }
.ecal-remover { align-self: center; background: none; border: none; padding: 6px; font: inherit; font-size: .82rem; font-weight: 700; color: var(--muted); text-decoration: underline; cursor: pointer; }
.ecal-rodape { text-align: center; }
</style>
