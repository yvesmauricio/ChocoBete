<template>
  <BaseModal title="Ajustar impressão" @close="emit('close')">
    <div class="ai">
      <!-- Avisos sobre o salvamento neste aparelho -->
      <p v-if="gravacaoFalhou" class="ai-aviso ai-aviso--erro" role="alert">
        <i class="fas fa-triangle-exclamation" aria-hidden="true"></i>
        <span>Não foi possível gravar no banco do aparelho. O ajuste vale por enquanto, mas pode voltar ao normal quando você reabrir o app. Feche outras janelas do app e tente de novo.</span>
      </p>
      <p v-else-if="semPersistencia" class="ai-aviso" role="status">
        <i class="fas fa-circle-info" aria-hidden="true"></i>
        <span>Este navegador pode apagar os dados do app quando faltar espaço no celular. Para proteger o ajuste, instale o app na tela inicial (menu do navegador › Instalar app).</span>
      </p>

      <!-- ── Forma de imprimir ── -->
      <section class="ai-secao" aria-labelledby="ai-forma">
        <h4 id="ai-forma" class="ai-titulo">Forma de imprimir neste aparelho</h4>
        <div class="ai-card" role="radiogroup" aria-label="Forma de imprimir">
          <button
            v-for="m in FORMAS" :key="m.id" type="button" class="ai-opcao"
            :class="{ 'is-ativa': metodo === m.id }" role="radio" :aria-checked="metodo === m.id"
            @click="definirMetodo(m.id)"
          >
            <span class="ai-tile"><i :class="m.icone" aria-hidden="true"></i></span>
            <span class="ai-txt">
              <span class="ai-nome">{{ m.nome }}</span>
            </span>
            <span class="ai-radio" aria-hidden="true"></span>
          </button>
        </div>
      </section>

      <!-- ── Calibração ── -->
      <section class="ai-secao" aria-labelledby="ai-cal">
        <details class="ai-mais">
        <summary id="ai-cal" class="ai-titulo">A etiqueta sai menor ou deslocada?</summary>

        <div class="ai-card">
          <div class="ai-abas" role="tablist" aria-label="Qual forma ajustar">
            <button
              v-for="c in FORMAS" :key="c.id" type="button" role="tab" class="ai-aba"
              :class="{ 'is-ativa': caminho === c.id }" :aria-selected="caminho === c.id"
              @click="caminho = c.id"
            >
              {{ c.curto }}
              <span class="ai-aba-estado" :class="{ 'is-on': ativaDe(c.id) }">{{ ativaDe(c.id) ? 'ajustado' : 'sem ajuste' }}</span>
            </button>
          </div>

          <div class="ai-linha">
            <span class="ai-tile" :class="{ 'ai-tile--on': calAtiva }"><i class="fas fa-ruler-combined" aria-hidden="true"></i></span>
            <span class="ai-txt">
              <span class="ai-nome">{{ calAtiva ? 'Ajuste aplicado' : 'Sem ajuste' }}</span>
              <span class="ai-sub">{{ calAtiva ? calDescricao : 'Imprime como desenhado.' }}</span>
            </span>
          </div>

          <details class="ai-ajuda">
            <summary><i class="fas fa-circle-info" aria-hidden="true"></i> Como medir</summary>
            <ol class="ai-passos">
              <li>Imprima a folha de teste em <b>A4</b>, sem “ajustar à página”.</li>
              <li>Meça com régua, em milímetros, as distâncias A, B, C e D.</li>
              <li>Digite os valores e salve.</li>
            </ol>
          </details>

          <div class="ai-acoes">
            <button type="button" class="btn btn-secondary" @click="imprimirTeste"><i class="fas fa-print"></i> Imprimir folha de teste</button>
          </div>

          <div class="ai-acoes">
            <button type="button" class="btn btn-secondary" @click="usarPadrao"><i class="fas fa-rotate-left"></i> Padrão: 190 · 270 · 10 · 10</button>
          </div>

          <div class="ai-campos">
            <div class="fg">
              <label class="label" for="ai-a">A · Largura</label>
              <input id="ai-a" v-model="med.larguraMm" class="input" inputmode="decimal" placeholder="mm" />
            </div>
            <div class="fg">
              <label class="label" for="ai-b">B · Altura</label>
              <input id="ai-b" v-model="med.alturaMm" class="input" inputmode="decimal" placeholder="mm" />
            </div>
            <div class="fg">
              <label class="label" for="ai-c">C · Esquerda</label>
              <input id="ai-c" v-model="med.esquerdaMm" class="input" inputmode="decimal" placeholder="mm" />
            </div>
            <div class="fg">
              <label class="label" for="ai-d">D · Topo</label>
              <input id="ai-d" v-model="med.topoMm" class="input" inputmode="decimal" placeholder="mm" />
            </div>
          </div>
          <p v-if="erro" class="ai-erro" role="alert">{{ erro }}</p>

          <div class="ai-acoes">
            <button type="button" class="btn btn-primary" @click="salvarCal"><i class="fas fa-check"></i> Salvar</button>
          </div>
        </div>
        </details>
      </section>
    </div>
  </BaseModal>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
import { useStore } from '../store.js'
import { calcularCalibracao } from '../composables/etiquetasPdfCore.js'
import {
  lerMetodo, salvarMetodo, lerCalibracao, lerMedidas, salvarCalibracao, carregarPrefsEtiquetas,
  calibracaoAtiva, descreverCalibracao, imprimirFolhaTeste, statusGravacaoPrefs, armazenamentoPersistente
} from '../composables/useEtiquetasPdf.js'

const emit = defineEmits(['close', 'mudou'])
const s = useStore()

const FORMAS = [
  { id: 'direta', icone: 'fas fa-print', nome: 'Imprimir direto', curto: 'Direto', desc: 'Abre na hora o diálogo de impressão do Android, já com a folha. Recomendado no celular.' },
  { id: 'pdf', icone: 'fas fa-file-pdf', nome: 'Gerar PDF', curto: 'PDF', desc: 'Gera o PDF e abre o Compartilhar, para enviar a outro app de impressão. O ajuste já vai dentro do arquivo.' }
]

const metodo = ref(lerMetodo())
const caminho = ref(metodo.value)
const versao = ref(0) // força a releitura das preferências depois de salvar
const med = reactive({ larguraMm: '', alturaMm: '', esquerdaMm: '', topoMm: '' })
const erro = ref('')
const gravacaoFalhou = ref(false)
const semPersistencia = ref(false)

const calAtual = computed(() => { void versao.value; return lerCalibracao(caminho.value) })
const calAtiva = computed(() => calibracaoAtiva(calAtual.value))
const calDescricao = computed(() => descreverCalibracao(calAtual.value))
const ativaDe = (id) => { void versao.value; return calibracaoAtiva(lerCalibracao(id)) }

const mmParaCampo = (v) => String(v).replace('.', ',')
const lerMm = (v) => parseFloat(String(v ?? '').trim().replace(',', '.'))

function preencherCampos() {
  Object.keys(med).forEach(k => { med[k] = '' })
  erro.value = ''
  const m = lerMedidas(caminho.value)
  if (!m) return
  med.larguraMm = mmParaCampo(m.larguraMm)
  med.alturaMm = mmParaCampo(m.alturaMm)
  med.esquerdaMm = mmParaCampo(m.esquerdaMm)
  med.topoMm = mmParaCampo(m.topoMm)
}
// Ao trocar de aba mostra as medidas salvas daquela forma
watch(caminho, preencherCampos)

onMounted(async () => {
  await carregarPrefsEtiquetas() // lê o que está no banco do aparelho antes de mostrar
  metodo.value = lerMetodo()
  caminho.value = metodo.value
  versao.value++
  preencherCampos()
  gravacaoFalhou.value = statusGravacaoPrefs().ok === false // a última gravação desta sessão falhou?
  semPersistencia.value = (await armazenamentoPersistente()) === false
})

// Confirma ao usuário que ficou salvo (ou avisa que o banco falhou)
function confirmarSalvamento(gravou, textoOk) {
  gravacaoFalhou.value = !gravou
  if (gravou) s.notify(textoOk)
  else s.notify('Não foi possível gravar no banco do aparelho. Pode voltar ao normal ao reabrir o app.', 'error')
  versao.value++
  emit('mudou')
}

async function definirMetodo(id) {
  metodo.value = id
  caminho.value = id // já mostra o ajuste da forma escolhida
  confirmarSalvamento(await salvarMetodo(id), 'Forma de imprimir salva neste aparelho.')
}

async function imprimirTeste() {
  const r = await imprimirFolhaTeste(caminho.value)
  if (!r.ok && r.erro) s.notify(r.erro, 'error')
}

async function salvarCal() {
  const medidas = {
    larguraMm: lerMm(med.larguraMm),
    alturaMm: lerMm(med.alturaMm),
    esquerdaMm: lerMm(med.esquerdaMm),
    topoMm: lerMm(med.topoMm)
  }
  const r = calcularCalibracao(medidas)
  if (r.erro) { erro.value = r.erro; return }
  erro.value = ''
  const gravou = await salvarCalibracao(r, caminho.value, medidas)
  preencherCampos()
  confirmarSalvamento(gravou, 'Ajuste salvo neste aparelho. Imprima as etiquetas e confira na folha.')
}

// Medidas ideais da folha de teste: aplicar volta a imprimir sem correção
async function usarPadrao() {
  Object.assign(med, { larguraMm: '190', alturaMm: '270', esquerdaMm: '10', topoMm: '10' })
  await salvarCal()
}

</script>

<style scoped>
.ai { padding: 4px 16px 32px; display: flex; flex-direction: column; gap: 22px; }
.ai-secao { display: flex; flex-direction: column; gap: 8px; }
.ai-titulo { margin: 0; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.ai-desc { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

.ai-aviso { display: flex; gap: 10px; margin: 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--orange-bg); color: var(--brown-mid); font-size: var(--fs-sm); line-height: 1.4; }
.ai-aviso i { margin-top: 2px; color: var(--orange); }
.ai-aviso--erro { background: var(--red-bg); color: var(--red); }
.ai-aviso--erro i { color: var(--red); }

.ai-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; }

.ai-opcao { width: 100%; display: flex; align-items: center; gap: 12px; padding: 14px 16px; min-height: 68px; border: none; border-top: 1px solid var(--border); background: transparent; text-align: left; cursor: pointer; }
.ai-opcao:first-child { border-top: none; }
.ai-opcao.is-ativa { background: var(--cream); }
.ai-tile { width: 42px; height: 42px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-xl); }
.ai-opcao.is-ativa .ai-tile { background: var(--brown); color: var(--surface); }
.ai-tile--on { background: var(--green-bg); color: var(--green); }
.ai-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ai-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); line-height: 1.3; }
.ai-sub { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); overflow-wrap: anywhere; }
.ai-radio { position: relative; width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); }
.ai-radio::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: var(--surface); opacity: 0; }
.ai-opcao.is-ativa .ai-radio { border-color: var(--brown); background: var(--brown); }
.ai-opcao.is-ativa .ai-radio::after { opacity: 1; }

.ai-abas { display: flex; border-bottom: 1px solid var(--border); }
.ai-aba { flex: 1; min-height: 52px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border: none; background: transparent; font-size: var(--fs-md); font-weight: 800; color: var(--muted); cursor: pointer; border-bottom: 3px solid transparent; }
.ai-aba.is-ativa { color: var(--brown-dark); border-bottom-color: var(--brown); background: var(--cream); }
.ai-aba-estado { font-size: var(--fs-xs); font-weight: 700; color: var(--muted); }
.ai-aba-estado.is-on { color: var(--green); }

.ai-linha { display: flex; align-items: flex-start; gap: 12px; padding: 16px; }
.ai-passos { margin: 0; padding: 0 16px 14px 36px; font-size: var(--fs-sm); line-height: 1.5; color: var(--text); }
.ai-passos li + li { margin-top: 4px; }
.ai-acoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; padding: 0 16px 16px; }
.ai-acoes .btn { width: 100%; min-height: 46px; }
.ai-campos { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 0 16px 8px; }
.ai-campos .fg { margin: 0; }
.ai-ideal { font-weight: 600; color: var(--muted); font-size: var(--fs-xs); }
.ai-erro { margin: 0; padding: 0 16px 12px; font-size: var(--fs-sm); font-weight: 700; color: var(--red); }
@media (max-width: 380px) { .ai-campos { grid-template-columns: 1fr; } }
.ai-mais > summary, .ai-ajuda > summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 8px; }
.ai-mais > summary { justify-content: space-between; margin: 0; }
.ai-mais > summary::after { content: '›'; font-size: var(--fs-4xl); color: var(--accent); }
.ai-mais[open] > summary::after { transform: rotate(90deg); }
.ai-ajuda > summary { font-size: var(--fs-md); color: var(--accent); font-weight: 700; padding-inline: 12px; }
.ai-campos { grid-template-columns: 1fr 1fr; }
</style>
