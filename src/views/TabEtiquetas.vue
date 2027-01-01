<template>
  <div class="tab-etiquetas">

    <!-- Topo próprio: voltar + "Etiquetas" + folha em uso, e os 4 passos numa linha -->
    <EtqTopo
      :passos="passos" :passo-atual="passoAtual" :passo-maximo="passoMaximoAlcancado" :folha-cheia="folhaCheiaSelecionada"
      :folha-nome="modelo.nome" :folha-miniatura="miniaturaFolha"
      @ir="irParaPasso" @trocar-folha="abrirModal('folha')"
    />

    <div class="etq-content">
      <!-- Depois de imprimir: a seleção fica até responder se saiu alinhado.
           "Sim" limpa e volta ao início; "Ajustar" mantém tudo para reimprimir. -->
      <div v-if="aposImpressao" class="etq-apos" role="status">
        <i class="fas fa-circle-check" aria-hidden="true"></i>
        <span class="etq-apos-txt">Saiu alinhado na folha?</span>
        <button type="button" class="btn btn-secondary btn-sm" @click="confirmarImpressaoOk">Sim</button>
        <button type="button" class="btn btn-secondary btn-sm" @click="abrirAjusteDaImpressao">Ajustar</button>
      </div>

      <div class="sheet-card">
        <div class="etq-corpo">

          <!-- ════════════════ PASSO 1 — TIPO E MODELO ════════════════ -->
          <div v-if="passoAtual === 1" class="etq-passo">
            <h3 class="etq-secao-tit">O que imprimir</h3>
            <EtqTipos :tipos="TIPOS_TELA" :model-value="uso" @escolher="escolherTipo" />

            <h3 class="etq-secao-tit etq-secao-tit--prox">Modelo de etiqueta</h3>
            <EtiquetaEscolhaModelo
              :atual-id="templateEmUso.id"
              :uso-nome="tipoAtual.nome"
              :folha="modelo"
              @escolher="escolherModelo"
              @preset="novoPreset(uso)"
              @gerenciar="abrirModal('templates')"
            />

            <!-- Como vai ficar: a prévia já mostra o modelo escolhido, antes de escolher as quantidades -->
            <div class="etq-estilo">
              <div class="etq-estilo-topo">
                <span class="etq-outras-rotulo">Como vai ficar <span v-if="previaComExemplo" class="etq-selo-exemplo">Exemplo</span></span>
                <button type="button" class="btn btn-secondary btn-sm" @click="editarTemplate(templateEmUso)">
                  <i class="fas fa-pen" aria-hidden="true"></i> Editar modelo
                </button>
              </div>
              <EtiquetaPreview
                :sabores="previaItens" :contato="contatoEtiqueta" :estilo="estiloAtual" :modelo="modelo"
                :template="templateEmUso" :globais="globaisLoja" :logo="company.logo || ''"
              />
            </div>
          </div>

          <!-- ════════════════ PASSO 2 — ITENS E QUANTIDADES ════════════════ -->
          <div v-if="passoAtual === 2" class="etq-passo">
            <button type="button" class="etq-modelo-linha" @click="passoAtual = 1">
              <span class="etq-modelo-linha-txt"><i :class="tipoAtual.icone" aria-hidden="true"></i> {{ tipoAtual.nome }} • {{ nomeModelo }}</span>
              <span class="etq-link">Trocar</span>
            </button>

            <div v-if="uso !== 'marca' && receitasParaEtiqueta.length" class="etq-busca">
              <i class="fas fa-search" aria-hidden="true"></i>
              <input
                v-model="buscaSabor" type="search" class="etq-busca-input" enterkeyhint="search" autocomplete="off"
                :placeholder="uso === 'armazenamento' ? 'Buscar insumo...' : 'Buscar sabor...'"
                :aria-label="uso === 'armazenamento' ? 'Buscar insumo' : 'Buscar sabor'"
              />
            </div>

            <EtqSaboresLista
              v-if="receitasFiltradas.length"
              :itens="receitasFiltradas" :qtds="etqQtds" :por-folha="porFolha"
              @alternar="selecionarFolhaSabor" @ajustar="ajustarQtdEtiqueta" @digitar="atualizarQtdEtiquetaManual"
            />
            <p v-else-if="receitasParaEtiqueta.length" class="hint">
              Nada encontrado para “{{ buscaSabor }}”.
              <button type="button" class="etq-link" @click="buscaSabor = ''">Limpar busca</button>
            </p>
            <EstadoVazio v-else variante="mini" :icone="uso === 'armazenamento' ? 'fas fa-box-open' : 'fas fa-book-open'"
              :titulo="uso === 'armazenamento' ? 'Nenhum insumo cadastrado ainda' : 'Nenhuma receita cadastrada ainda'"
              :texto="uso === 'armazenamento'
                ? 'As etiquetas de armazenamento nascem dos insumos do Estoque. Cadastre o primeiro para escolher aqui.'
                : 'As etiquetas nascem das suas receitas. Cadastre a primeira para escolher os sabores e as quantidades aqui.'">
              <button v-if="uso === 'armazenamento'" type="button" class="btn btn-primary btn-sm" @click="cadastrarInsumo">
                <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar insumo
              </button>
              <button v-else type="button" class="btn btn-primary btn-sm" @click="cadastrarReceita">
                <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar receita
              </button>
            </EstadoVazio>

            <p v-if="uso === 'produto' && receitasParaEtiqueta.length" class="hint mt-12">Para mostrar ou esconder uma receita aqui, ajuste “Usar em etiquetas” no cadastro da receita.</p>
            <p v-else-if="uso === 'armazenamento' && receitasParaEtiqueta.length" class="hint mt-12">Validade após aberto e código interno ficam no cadastro de cada insumo.</p>
          </div>

          <!-- ════════════════ PASSO 3 — POSIÇÃO NA FOLHA ════════════════ -->
          <div v-if="passoAtual === 3 && !folhaCheiaSelecionada" class="etq-passo etq-passo--folha">
            <div class="etq-seg" role="group" aria-label="Como posicionar as etiquetas">
              <button type="button" class="etq-seg-btn" :class="{ ativo: !modoManual }" :aria-pressed="!modoManual" @click="definirModo(false)">
                <i class="fas fa-list-ol" aria-hidden="true"></i> Sequencial
              </button>
              <button type="button" class="etq-seg-btn" :class="{ ativo: modoManual }" :aria-pressed="modoManual" @click="definirModo(true)">
                <i class="fas fa-hand-pointer" aria-hidden="true"></i> Manual
              </button>
            </div>
            <p v-if="modoManual" class="etq-seg-dica">Marque {{ totalEtiquetasSelecionadas }} posição{{ totalEtiquetasSelecionadas > 1 ? 'ões' : '' }}; as etiquetas saem na ordem das marcas.</p>

            <!-- Mapa da folha: o "Início" mora no cabeçalho do próprio card -->
            <EtqFolhaMapa
              v-model:inicio="posicaoProxima" v-model:folha-atual="folhaPreviewAtual"
              :nome="modelo.nome" :celulas="celulasPreview" :estilo-folha="estiloFolha" :forma="modelo.forma"
              :manual="modoManual" :inicio-pos="folhaPreviewAtual === 1 ? posicaoProxima : 0" :por-folha="porFolha"
              :total-folhas="totalFolhasNav" :marcadas="posicoesManualMarcadas.size" :total="totalEtiquetasSelecionadas"
              @celula="toggleCelulaManual" @limpar="posicoesManualMarcadas.clear()"
            />
          </div>

          <!-- ════════════════ PASSO 4 — CONFERIR E IMPRIMIR ════════════════ -->
          <div v-if="passoAtual === 4" class="etq-passo">
            <!-- Prévia da etiqueta, logo no topo: é o que a pessoa quer conferir -->
            <div class="etq-estilo etq-estilo--primeiro">
              <div class="etq-estilo-topo">
                <span class="etq-outras-rotulo">Como vai ficar</span>
                <button type="button" class="btn btn-secondary btn-sm" @click="passoAtual = 1">
                  <i class="fas fa-object-group" aria-hidden="true"></i> Trocar modelo
                </button>
              </div>
              <EtiquetaPreview
                :sabores="previaItens" :contato="contatoEtiqueta" :estilo="estiloAtual" :modelo="modelo"
                :template="templateEmUso" :globais="globaisLoja" :logo="company.logo || ''"
              />
            </div>

            <!-- Resumo dos itens escolhidos -->
            <EtqResumoFinal class="etq-resumo-final" :itens="itensResumo" :total="totalEtiquetasSelecionadas" :folhas-texto="resumoFolhas" />

            <!-- Datas, lote e responsável: só aparecem se o modelo usa esses campos -->
            <div v-if="mostraData || mostraLote || mostraResp" class="etq-campos">
              <div v-if="mostraData" class="fg">
                <label class="label" for="etq-data">{{ perguntaData }}</label>
                <input id="etq-data" v-model="dataBase" type="date" class="input" />
                <p class="hint">A validade é calculada a partir desta data.</p>
              </div>
              <div v-if="mostraLote" class="fg">
                <label class="label" for="etq-lote">Lote</label>
                <input id="etq-lote" v-model="lote" class="input" maxlength="30" autocomplete="off" />
                <p class="hint">Sugerido: dia + número da impressão. Se você digitar outro, a sequência do dia não avança.</p>
              </div>
              <div v-if="mostraResp" class="fg">
                <label class="label" for="etq-resp">Responsável</label>
                <input id="etq-resp" v-model="responsavel" class="input" maxlength="40" placeholder="Ex: Ana" autocomplete="off" />
              </div>
              <div v-for="a in avisosCampos" :key="a.rotulo" class="etq-aviso" role="status">
                <i class="fas fa-circle-info" aria-hidden="true"></i>
                <span>Sem <strong>{{ a.rotulo }}</strong> cadastrada: {{ a.itens.join(', ') }}. Esse texto não aparece na etiqueta.</span>
              </div>
            </div>

            <!-- Opções técnicas escondidas: quem só quer imprimir não precisa vê-las -->
            <details class="etq-mais">
              <summary>Mais opções</summary>
              <div class="etq-mais-corpo">
                <p class="etq-outras-dica">
                  <i class="fas fa-ruler-combined" aria-hidden="true"></i>
                  {{ calStatus ? 'Ajuste de impressão aplicado.' : 'Sem ajuste de impressão.' }}
                  Se a etiqueta sai menor ou deslocada, calibre uma vez.
                </p>
                <button type="button" class="btn btn-secondary btn-sm" @click="abrirAjusteDaImpressao">
                  <i class="fas fa-sliders" aria-hidden="true"></i> Ajustar impressão
                </button>
              </div>
            </details>
          </div>

        </div>
      </div>
    </div>

    <!-- ── Escolha / cadastro da folha de etiquetas ── -->
    <EtiquetaModelosModal v-if="modal === 'folha'" :atual-id="modelo.id" @close="fecharModal" />

    <!-- ── Modelos da etiqueta: lista completa e editor visual ── -->
    <EtiquetaTemplatesModal
      v-if="modal === 'templates'"
      :atual-id="templateEmUso.id"
      :uso="uso"
      :uso-nome="tipoAtual.nome"
      :folha="modelo"
      @close="fecharModal"
      @editar="editarTemplate"
      @preset="novoPreset"
    />
    <EtiquetaTemplateEditor
      v-if="modal === 'template-editor'"
      :template="templateEditando"
      :modelo="modelo"
      :logo="company.logo || ''"
      :globais="globaisLoja"
      :contato="contatoEtiqueta"
      @close="fecharModal"
      @salvar="salvarTemplate"
    />

    <!-- ── Forma de imprimir e calibração (o mesmo modal de Ajustes) ── -->
    <AjusteImpressaoModal v-if="modal === 'ajuste-impressao'" @close="aoFecharAjusteImpressao" @mudou="atualizarPreferencias" />

    <!-- ── Navegação entre passos — fixa no rodapé, sempre visível ── -->
    <div class="etq-passo-nav">
      <EtqRodape
        :passo-atual="passoAtual" :pode-avancar="podeAvancar" :motivo-avancar="motivoContinuar" :pode-gerar="podeGerar" :total="totalEtiquetasSelecionadas"
        :metodo="metodo" :folhas-texto="folhasTexto" :gerando="gerando"
        @voltar="voltarPasso" @avancar="avancarPasso" @gerar="gerarEtiquetasAvulsas"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, computed, onMounted, nextTick } from 'vue'
import { useStore } from '../store.js'
import { textoEtiquetaReceita } from '../utils.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { useModalStack } from '../composables/useModalStack.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { normalizarEstilo, estiloEhPadrao } from '../composables/etiquetasEstilo.js'
import EtiquetaPreview from '../components/EtiquetaPreview.vue'
import EtiquetaModelosModal from '../components/EtiquetaModelosModal.vue'
import EtiquetaTemplatesModal from '../components/EtiquetaTemplatesModal.vue'
import EtiquetaTemplateEditor from '../components/EtiquetaTemplateEditor.vue'
import EtiquetaEscolhaModelo from '../components/EtiquetaEscolhaModelo.vue'
import AjusteImpressaoModal from '../components/AjusteImpressaoModal.vue'
import EtqTopo from '../components/etiquetas/EtqTopo.vue'
import EtqTipos from '../components/etiquetas/EtqTipos.vue'
import EtqSaboresLista from '../components/etiquetas/EtqSaboresLista.vue'
import EtqFolhaMapa from '../components/etiquetas/EtqFolhaMapa.vue'
import EtqRodape from '../components/etiquetas/EtqRodape.vue'
import EtqResumoFinal from '../components/etiquetas/EtqResumoFinal.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import { modeloDoUso, modelosDaLoja, idDoUso, patchSalvarTemplate, patchEscolherTemplate, globaisDaLoja } from '../composables/etiquetasTemplate.js'
import { presetTemplate, TIPOS_ETIQUETA } from '../composables/etiquetasPresets.js'
import {
  camposDaReceita, camposDoInsumo, camposUsadosPeloTemplate, proximoLote, consomeSequencia, dataISO, lerDataISO
} from '../composables/etiquetasCampos.js'
import {
  modeloAtual, lerPosicao, patchPosicao, montarSvgModelo, areaUtil, criarGrade
} from '../composables/etiquetasModelos.js'
import {
  imprimirEtiquetas, gerarPdfEtiquetas, lerMetodo, salvarMetodo, lerCalibracao, calibracaoAtiva, carregarPrefsEtiquetas
} from '../composables/useEtiquetasPdf.js'

const s = useStore()
const confirmar = useAppConfirm()
const company = reactive({ ...s.company })

// Sincroniza com a store quando carregada
watch(() => s.company, (val) => {
  if (val) Object.assign(company, JSON.parse(JSON.stringify(val)))
}, { deep: true, immediate: true })

// ── Folha de etiquetas em uso (medidas + "próxima etiqueta livre" de cada folha) ──
// Mora em company (etiqueta_modelo_id, etiqueta_modelos, posicoes_folha) → vai no backup e na sincronização.
const modelo = computed(() => modeloAtual(company))
const porFolha = computed(() => modelo.value.colunas * modelo.value.linhas)
const miniaturaFolha = computed(() => montarSvgModelo(modelo.value))

// Próxima posição livre DESTA folha (1…porFolha). Edita só a cópia local; grava ao gerar.
const posicaoProxima = computed({
  get: () => lerPosicao(company, modelo.value),
  set: (v) => {
    if (v === '' || v == null) return // campo apagado enquanto digita: espera o próximo número
    Object.assign(company, patchPosicao(company, modelo.value, v))
  }
})

// Preview da folha: mesma proporção, margens e vãos do modelo (só a área que as etiquetas ocupam)
const estiloFolha = computed(() => {
  const m = modelo.value
  const a = areaUtil(m)
  const g = criarGrade(m)
  const pct = (mm, base) => `${Math.round((mm / base) * 10000) / 100}%`
  const vao = (mm, total) => `max(1.5px, ${pct(mm, total)})`
  return {
    aspectRatio: `${a.w} / ${a.h}`,
    '--etq-ratio': a.w / a.h,
    gridTemplateColumns: `repeat(${m.colunas}, 1fr)`,
    gridTemplateRows: `repeat(${m.linhas}, 1fr)`,
    padding: `${pct(a.topo, a.w)} ${pct(a.dir, a.w)} ${pct(a.topo, a.w)} ${pct(a.esq, a.w)}`,
    columnGap: vao(m.espaco.h, a.usadoW),
    rowGap: vao(m.espaco.v, a.usadoH)
  }
})

// Trocou de folha (ou editou as medidas): quantidades e marcações manuais antigas podem não caber mais
watch(() => `${modelo.value.id}|${porFolha.value}`, () => {
  for (const k of Object.keys(etqQtds)) etqQtds[k] = Math.min(porFolha.value, Number(etqQtds[k]) || 0)
  posicoesManualMarcadas.clear()
  folhaPreviewAtual.value = 1
  if (passoAtual.value === 3 && folhaCheiaSelecionada.value) passoAtual.value = 4 // folha cheia não precisa escolher posição
})

// ── Estilo da etiqueta (fonte, tamanho, cor, alinhamento, posição) ──
// Fica em company.etiqueta_estilo → vai junto no backup e na sincronização.
const { modal, abrirModal, fecharModal } = useModalStack()
const estiloAtual = computed(() => normalizarEstilo(company.etiqueta_estilo))
const estiloPadrao = computed(() => estiloEhPadrao(estiloAtual.value))
const contatoEtiqueta = computed(() =>
  company.contato_etiqueta?.trim() || [company.nome, company.whatsapp_pedidos].filter(Boolean).join(' ').trim()
)

// ── Template da etiqueta (company.etiqueta_templates / etiqueta_template_id) ──
// Sempre há um modelo em uso: o escolhido, o primeiro da loja ou o modelo inicial embutido (nunca nulo)
const templateEmUso = computed(() => modeloDoUso(company, uso.value))
const globaisLoja = computed(() => globaisDaLoja(company))
// ── Campos que o template usa (data, lote, responsável) ──
const dataBase = ref(dataISO(new Date())) // fabricação (produto) ou abertura (armazenamento)
const loteManual = ref(null)             // null = usa o lote sugerido do dia
const responsavel = ref(company.etiqueta_responsavel || '')
const camposUsados = computed(() => camposUsadosPeloTemplate(templateEmUso.value))
const dataEscolhida = computed(() => lerDataISO(dataBase.value) || new Date())
const sugestaoLote = computed(() => proximoLote(dataEscolhida.value, company.etiqueta_lote_ultimo))
const lote = computed({ get: () => loteManual.value ?? sugestaoLote.value.lote, set: v => { loteManual.value = v } })
const perguntaData = computed(() => (uso.value === 'armazenamento' ? 'Data de abertura' : 'Data de fabricação'))
const mostraData = computed(() => ['fabricacao', 'abertura', 'validade'].some(c => camposUsados.value.has(c)))
const mostraLote = computed(() => uso.value === 'produto' && camposUsados.value.has('lote'))
const mostraResp = computed(() => camposUsados.value.has('responsavel'))

function camposDoItem(r) {
  const base = { responsavel: responsavel.value }
  if (uso.value === 'produto') return camposDaReceita(r, { fabricacao: dataEscolhida.value, lote: lote.value, ...base })
  if (uso.value === 'armazenamento') return camposDoInsumo(r, { abertura: dataEscolhida.value, ...base })
  return {}
}
const itemPorTexto = computed(() => new Map(receitasParaEtiqueta.value.map(r => [r._textoSabor, r])))
const celulaDoTexto = (texto) => {
  const r = itemPorTexto.value.get(texto)
  return { sabor: texto, campos: r ? camposDoItem(r) : {} }
}
// O que vai para o gerador: com template, cada etiqueta leva os seus campos; sem template, só o texto do sabor
const etiquetasParaGerar = computed(() => listaEtiquetasPlana.value.map(celulaDoTexto))
const previaItens = computed(() =>
  (uso.value === 'marca' ? Array(3).fill(null).map(() => celulaDoTexto(receitasParaEtiqueta.value[0]._textoSabor)) : saboresPrevia.value.map(celulaDoTexto))
    .map(c => ({ ...c, contato: contatoEtiqueta.value })))

// Campos que o template usa e que alguns itens escolhidos não têm cadastrados (o bloco some na etiqueta)
const CADASTRO = {
  produto: { descricao: 'descrição', validade: 'validade em dias', conservacao: 'conservação', peso: 'peso', preco: 'preço' },
  armazenamento: { validade: 'validade após aberto', codigo: 'código interno', conservacao: 'conservação' }
}
const avisosCampos = computed(() => {
  if (uso.value === 'marca') return []
  const faltas = []
  for (const [campo, rotulo] of Object.entries(CADASTRO[uso.value] || {})) {
    if (!camposUsados.value.has(campo)) continue
    const sem = receitasComQtd.value.filter(r => !camposDoItem(r)[campo]).map(r => r._textoSabor)
    if (sem.length) faltas.push({ rotulo, itens: sem })
  }
  return faltas
})

function registrarUsoCampos() {
  const patch = {}
  if (mostraLote.value && consomeSequencia(lote.value, sugestaoLote.value)) patch.etiqueta_lote_ultimo = sugestaoLote.value.estado
  if (mostraResp.value && responsavel.value.trim() !== (company.etiqueta_responsavel || '')) patch.etiqueta_responsavel = responsavel.value.trim()
  loteManual.value = null
  if (!Object.keys(patch).length) return
  Object.assign(company, patch)
  s.saveCompany(patch)
}

const templateEditando = ref(null)
let encerrarLista = false
watch(modal, (m) => {
  if (m === 'templates' && encerrarLista) { encerrarLista = false; fecharModal() }
})
function editarTemplate(t) {
  templateEditando.value = t ? JSON.parse(JSON.stringify(t)) : null // cópia: o modelo inicial é imutável
  abrirModal('template-editor')
}
function novoPreset(tipo) {
  templateEditando.value = presetTemplate(tipo, modelo.value, estiloAtual.value)
  abrirModal('template-editor')
}
function salvarTemplate(bruto) {
  const r = patchSalvarTemplate(company, bruto, uso.value)
  if (r.erro) { s.notify(r.erro, 'error'); return }
  s.saveCompany(r.patch)
  encerrarLista = true // fecha o editor e, quando a lista reaparecer, ela também
  fecharModal()
  s.notify('Modelo salvo e em uso.')
}

// ── Wizard: controle de passos ──────────────────────────────────
// 1 Modelo (tipo + modelo da etiqueta) → 2 Itens e quantidades → 3 Posição na folha → 4 Imprimir
const ROTULO_ITENS = { produto: 'Sabores', armazenamento: 'Insumos', marca: 'Quantidade' }
const passos = computed(() => [
  { id: 'modelo', label: 'Modelo' },
  { id: 'itens', label: ROTULO_ITENS[uso.value] || 'Itens' },
  { id: 'posicao', label: 'Posição' },
  { id: 'gerar', label: 'Imprimir' },
])
const PASSO_POSICAO = 3
const PASSO_FINAL = 4
const passoAtual = ref(1)
const passoMaximoAlcancado = ref(1)
const gerando = ref(false) // trava o gerar (sem toque duplo) até a impressão responder

function irParaPasso(n) {
  if (folhaCheiaSelecionada.value && n === PASSO_POSICAO) return
  if (n <= passoMaximoAlcancado.value) passoAtual.value = n
}

function avancarPasso() {
  if (gerando.value || !podeAvancar.value) return
  if (passoAtual.value === 2 && folhaCheiaSelecionada.value) {
    // Se já ocupa uma folha inteira, não precisa escolher posição.
    modoManual.value = false
    posicoesManualMarcadas.clear()
    posicaoProxima.value = 1
    passoAtual.value = PASSO_FINAL
    passoMaximoAlcancado.value = PASSO_FINAL
    return
  }
  passoAtual.value = Math.min(PASSO_FINAL, passoAtual.value + 1)
  passoMaximoAlcancado.value = Math.max(passoMaximoAlcancado.value, passoAtual.value)
}

function voltarPasso() {
  if (gerando.value) return // gerando: nem o rodapé nem o "Voltar" mudam de passo
  let n = passoAtual.value - 1
  if (n === PASSO_POSICAO && folhaCheiaSelecionada.value) n-- // sem tela de posição quando a folha está cheia
  passoAtual.value = Math.max(1, n)
}

// "Voltar" do Android volta um passo do wizard (igual ao Voltar do rodapé),
// em vez de sair do fluxo. No passo 1 não registra: aí o "Voltar" é o da
// navegação de abas. Só vale com a aba Etiquetas visível (ela fica montada).
useVoltarAndroid(
  computed(() => s.tab === 'etiquetas' && passoAtual.value > 1),
  voltarPasso
)

const podeAvancar = computed(() => {
  if (passoAtual.value === 1) return true // sempre há um modelo escolhido
  if (passoAtual.value === 2) return totalEtiquetasSelecionadas.value > 0
  if (passoAtual.value === PASSO_POSICAO) return modoManual.value ? posicoesManualMarcadas.size === totalEtiquetasSelecionadas.value : true
  return true
})

// Continuar desabilitado nunca fica sem explicação na tela.
const motivoContinuar = computed(() => {
  if (podeAvancar.value) return ''
  if (passoAtual.value === 2) {
    if (!receitasParaEtiqueta.value.length) {
      return uso.value === 'armazenamento'
        ? 'Cadastre um insumo para continuar.'
        : 'Cadastre uma receita para continuar.'
    }
    return 'Escolha pelo menos 1 etiqueta para continuar.'
  }
  if (passoAtual.value === PASSO_POSICAO && modoManual.value) {
    const faltam = totalEtiquetasSelecionadas.value - posicoesManualMarcadas.size
    return `Marque mais ${faltam} ${faltam === 1 ? 'posição' : 'posições'} na folha para continuar.`
  }
  return ''
})

function cadastrarReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'etiquetas' })
}
function cadastrarInsumo() {
  s.navegar('insumos', { modo: 'novo-insumo', origem: 'etiquetas' })
}

// ── Etiquetas ──────────────────────────────────────────────────
const etqQtds = reactive({})
const folhaPreviewAtual = ref(1)

function limitarQtdEtiqueta(valor) {
  return Math.min(porFolha.value, Math.max(0, Number.parseInt(valor, 10) || 0))
}

function selecionarFolhaSabor(texto) {
  etqQtds[texto] = Number(etqQtds[texto] || 0) > 0 ? 0 : porFolha.value
}

function ajustarQtdEtiqueta(texto, delta) {
  etqQtds[texto] = limitarQtdEtiqueta(Number(etqQtds[texto] || 0) + delta)
}

function atualizarQtdEtiquetaManual(texto, valor) {
  etqQtds[texto] = limitarQtdEtiqueta(valor)
}

// ── Modo manual: marcação individual de posições na folha ──
const modoManual = ref(false)
const posicoesManualMarcadas = reactive(new Map()) // posicaoGlobal0based -> true (ordem de inserção = ordem de impressão)

function definirModo(manual) {
  if (modoManual.value === manual) return
  modoManual.value = manual
  folhaPreviewAtual.value = 1
  posicoesManualMarcadas.clear()
}

function usaEtiqueta(r) {
  return r.usar_em_etiquetas ?? !Number(r.eh_intermediaria)
}

// Tipo de etiqueta: o que a lista do passo 1 mostra e de onde vêm os campos
//   produto → receitas · armazenamento → insumos · marca → uma única linha (a loja)
const uso = ref('produto')
const TIPOS_TELA = TIPOS_ETIQUETA.filter(t => t.id !== 'producao')
const tipoAtual = computed(() => TIPOS_TELA.find(t => t.id === uso.value))
const nomeModelo = computed(() => templateEmUso.value.nome)

// Trocar o tipo apaga as quantidades (cada tipo tem a sua lista): só pergunta se já havia algo escolhido
async function escolherTipo(id) {
  if (id === uso.value) return
  if (totalEtiquetasSelecionadas.value > 0) {
    const ok = await confirmar.ask('Ao trocar o tipo de etiqueta, as quantidades que você escolheu são apagadas. Deseja trocar?', {
      title: 'Trocar o tipo?', icon: 'fas fa-tags', type: 'warning', confirmLabel: 'Trocar', cancelLabel: 'Manter'
    })
    if (!ok) return
  }
  uso.value = id
  preselecionarModelo(id)
}

// Ao trocar o tipo, se ele ainda não tem modelo escolhido, já deixa marcado o "<Tipo> Padrão"
// (ex.: Produto → "Produto Padrão"), em vez de cair no primeiro modelo da lista, que pode ser de outro tipo.
const semAcento = (v) => String(v || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
function preselecionarModelo(tipoId) {
  const lista = modelosDaLoja(s.company)
  const salvo = idDoUso(s.company, tipoId)
  if (salvo && lista.some(m => m.id === salvo)) return // escolha da pessoa: não mexe
  const nome = semAcento(TIPOS_TELA.find(x => x.id === tipoId)?.nome)
  const alvo = lista.find(m => semAcento(m.nome) === `${nome} padrao`) || lista.find(m => semAcento(m.nome) === nome)
  if (alvo) s.saveCompany(patchEscolherTemplate(alvo.id, tipoId, s.company))
}

// Cada tipo guarda o seu modelo
function escolherModelo(id) {
  s.saveCompany(patchEscolherTemplate(id, uso.value, s.company))
}

const receitasParaEtiqueta = computed(() => {
  if (uso.value === 'marca') return [{ uuid: 'marca', _textoSabor: company.nome?.trim() || 'Minha marca' }]
  if (uso.value === 'armazenamento') {
    const vistos = new Set()
    return [...s.produtos]
      .filter(p => p?.nome && !vistos.has(p.nome) && vistos.add(p.nome))
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map(p => ({ ...p, _textoSabor: p.nome }))
  }
  const vistos = new Map()
  const ordenadas = [...s.receitas]
    .filter(usaEtiqueta)
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  for (const r of ordenadas) {
    const texto = textoEtiquetaReceita(r)
    if (!texto || vistos.has(texto)) continue
    vistos.set(texto, r)
  }
  return [...vistos.entries()]
    .map(([texto, r]) => ({ ...r, _textoSabor: texto }))
    .sort((a, b) => a._textoSabor.localeCompare(b._textoSabor))
})

// Busca rápida na lista do passo 2 (as quantidades dos itens escondidos pelo filtro continuam valendo)
const buscaSabor = ref('')
const receitasFiltradas = computed(() => {
  const q = semAcento(buscaSabor.value)
  return q ? receitasParaEtiqueta.value.filter(r => semAcento(r._textoSabor).includes(q)) : receitasParaEtiqueta.value
})

watch(uso, () => {
  buscaSabor.value = ''
  aposImpressao.value = false // trocar o tipo já apaga as quantidades (com confirmação)
  Object.keys(etqQtds).forEach(k => delete etqQtds[k])
  posicoesManualMarcadas.clear()
  folhaPreviewAtual.value = 1
  passoAtual.value = 1
  passoMaximoAlcancado.value = 1
})

// ── Pré-seleção vinda de Produção (botão "Etiqueta" num lote/produção) ──
// Depois de montada, a aba fica viva (v-show): por isso também observamos a
// mudança do sinal, e não só o onMounted.
async function aplicarPreSelecao(preSelecao) {
  if (!preSelecao || !preSelecao.length) return

  // A Produção sempre gera etiquetas de produto. Trocar o tipo limpa as quantidades (watch de `uso`),
  // então espera esse watch rodar antes de preencher.
  if (uso.value !== 'produto') {
    uso.value = 'produto'
    await nextTick()
  }

  let algumEncontrado = false
  for (const { texto, qtd } of preSelecao) {
    // Garante que o sabor exista na lista visível (pode estar filtrado/escondido)
    const existe = receitasParaEtiqueta.value.some(r => r._textoSabor === texto)
    if (!existe) continue
    etqQtds[texto] = limitarQtdEtiqueta(qtd || 1)
    algumEncontrado = true
  }

  if (algumEncontrado) {
    aposImpressao.value = false // seleção nova da Produção substitui a pendente de conferência
    // Já sabe o que imprimir: vai direto para a posição na folha (ou para o final, se ocupa a folha inteira).
    const destino = folhaCheiaSelecionada.value ? PASSO_FINAL : PASSO_POSICAO
    passoMaximoAlcancado.value = destino
    passoAtual.value = destino
  } else {
    s.notify('Não foi possível localizar os sabores dessa produção na lista de etiquetas. Verifique o filtro de palavras bloqueadas.', 'error')
  }
}

// A aba é montada sob demanda: ao vir de Produção, o pedido já está
// pendente quando esta tela monta. Consumimos em onMounted (e não com
// `immediate`) porque aplicarPreSelecao usa computeds declarados mais
// abaixo; o watch cobre as visitas seguintes (aba montada escondida).
// Consumir é uma vez só — não reaplica em próximas visitas.
function consumirPreSelecao() {
  const pedido = s.consumirPedidoNavegacao('etiquetas', ['pre-selecao'])
  if (pedido?.params?.itens?.length) aplicarPreSelecao(pedido.params.itens)
}
watch(() => s.pedidoNavegacao, consumirPreSelecao)
onMounted(() => {
  // finally: se pré-selecionar o modelo falhar, o pedido de
  // pré-seleção vindo de Produção ainda é consumido/aplicado.
  try { preselecionarModelo(uso.value) } finally { consumirPreSelecao() }
})

const totalEtiquetasSelecionadas = computed(() =>
  Object.values(etqQtds).reduce((acc, q) => acc + (Number(q) || 0), 0)
)

const folhaCheiaSelecionada = computed(() =>
  totalEtiquetasSelecionadas.value === porFolha.value
)

const receitasComQtd = computed(() =>
  receitasParaEtiqueta.value.filter(r => Number(etqQtds[r._textoSabor] || 0) > 0)
)

// Lista plana: um texto de sabor por etiqueta, repetido conforme a quantidade, na ordem da UI
const listaEtiquetasPlana = computed(() => {
  const etiquetas = []
  for (const r of receitasParaEtiqueta.value) {
    const qtd = Number(etqQtds[r._textoSabor] || 0)
    for (let i = 0; i < qtd; i++) etiquetas.push(r._textoSabor)
  }
  return etiquetas
})

// Nomes dos itens e os 3 primeiros escolhidos (alimentam a prévia da etiqueta)
const nomesDosSabores = computed(() => receitasParaEtiqueta.value.map(r => r._textoSabor))
const saboresPrevia = computed(() => {
  const escolhidos = [...new Set(listaEtiquetasPlana.value)]
  const base = escolhidos.length ? escolhidos : nomesDosSabores.value
  const tres = base.slice(0, 3)
  const reserva = ['Ninho', 'Maracujá', 'Prestígio']
  while (tres.length < 3) tres.push(reserva[tres.length])
  return tres
})

// Prévia com sabor fictício de reserva (Ninho/Maracujá/Prestígio) leva
// selo "Exemplo": ninguém confunde com receita cadastrada.
const previaComExemplo = computed(() =>
  uso.value !== 'marca' && saboresPrevia.value.some(nome => !nomesDosSabores.value.includes(nome)))

const totalFolhasEtiqueta = computed(() => {
  if (folhaCheiaSelecionada.value) return 1
  const startPos = posicaoProxima.value - 1
  return Math.max(1, Math.ceil((startPos + totalEtiquetasSelecionadas.value) / porFolha.value))
})

// Quantas folhas o preview manual precisa mostrar: cobre folhas já marcadas + 1 extra para continuar marcando
const folhasManual = computed(() => {
  if (!posicoesManualMarcadas.size) return 1
  const maiorPos = Math.max(...posicoesManualMarcadas.keys())
  const folhaDaMaior = Math.floor(maiorPos / porFolha.value) + 1
  return folhaDaMaior
})

const totalFolhasNav = computed(() => modoManual.value ? folhasManual.value : totalFolhasEtiqueta.value)

function toggleCelulaManual(cel) {
  const posGlobal = (folhaPreviewAtual.value - 1) * porFolha.value + (cel.pos - 1)
  if (posicoesManualMarcadas.has(posGlobal)) {
    posicoesManualMarcadas.delete(posGlobal)
  } else {
    // Não permite marcar além do que a lista de sabores cobre
    if (posicoesManualMarcadas.size >= listaEtiquetasPlana.value.length) {
      s.notify('Todas as etiquetas da lista já foram posicionadas. Aumente a quantidade de algum sabor para marcar mais posições.', 'error')
      return
    }
    posicoesManualMarcadas.set(posGlobal, true)
  }
}

const itensResumo = computed(() => receitasComQtd.value.map(r => ({ texto: r._textoSabor, qtd: Number(etqQtds[r._textoSabor]) || 0 })))
const resumoFolhas = computed(() => {
  if (folhaCheiaSelecionada.value) return '1 folha completa'
  if (modoManual.value) { const n = posicoesManualMarcadas.size; return `${n} posição${n === 1 ? '' : 'ões'} marcada${n === 1 ? '' : 's'}` }
  const n = totalFolhasEtiqueta.value
  return `${n} folha${n > 1 ? 's' : ''}`
})
const folhasTexto = computed(() => {
  const n = folhaCheiaSelecionada.value ? 1 : modoManual.value ? folhasManual.value : totalFolhasEtiqueta.value
  return `${n} folha${n > 1 ? 's' : ''}`
})

const podeGerar = computed(() =>
  modoManual.value ? posicoesManualMarcadas.size === totalEtiquetasSelecionadas.value : totalEtiquetasSelecionadas.value > 0
)

const celulasPreview = computed(() => {
  const folha = folhaPreviewAtual.value - 1

  if (modoManual.value) {
    // Ordem de marcação define a ordem de distribuição dos sabores
    const posicoesOrdenadas = [...posicoesManualMarcadas.keys()]
    const etiquetas = listaEtiquetasPlana.value
    const celulas = []
    for (let i = 0; i < porFolha.value; i++) {
      const posGlobal = folha * porFolha.value + i
      let estado = 'vazio'
      let texto = ''
      if (posicoesManualMarcadas.has(posGlobal)) {
        estado = 'selecionada'
        const idxNaOrdem = posicoesOrdenadas.indexOf(posGlobal)
        texto = idxNaOrdem >= 0 && idxNaOrdem < etiquetas.length ? etiquetas[idxNaOrdem] : ''
      }
      celulas.push({ estado, texto, pos: i + 1 })
    }
    return celulas
  }

  const startPos = posicaoProxima.value - 1
  const etiquetas = listaEtiquetasPlana.value
  const celulas = []
  for (let i = 0; i < porFolha.value; i++) {
    const posGlobal = folha * porFolha.value + i
    const idxEtiqueta = posGlobal - startPos
    let estado = 'vazio'
    let texto = ''
    if (posGlobal < startPos) {
      estado = 'usada'
    } else if (idxEtiqueta >= 0 && idxEtiqueta < etiquetas.length) {
      estado = 'selecionada'
      texto = etiquetas[idxEtiqueta]
    } else if (posGlobal === startPos && etiquetas.length > 0) {
      estado = 'inicio'
    }
    if (i === startPos && folha === 0 && etiquetas.length === 0) {
      estado = 'inicio'
    }
    celulas.push({ estado, texto, pos: i + 1 })
  }
  return celulas
})

watch([posicaoProxima, totalEtiquetasSelecionadas], () => {
  if (!modoManual.value) folhaPreviewAtual.value = 1
})

function resetarWizard() {
  passoAtual.value = 1
  passoMaximoAlcancado.value = 1
}

// ── Forma de gerar (configurada em Ajustes › Sistema, por aparelho) ──
const metodo = ref(lerMetodo())
const calStatus = ref(false)
const aposImpressao = ref(false)  // "Saiu alinhado?" depois de imprimir
function abrirAjusteDaImpressao() {
  // Mantém aposImpressao e a seleção: ao fechar o ajuste, dá para reimprimir
  // o mesmo ou responder "Sim" e só então limpar.
  abrirModal('ajuste-impressao')
}
// Só o "Sim" (saiu alinhado) limpa seleção/quantidades e reinicia o wizard.
function confirmarImpressaoOk() {
  aposImpressao.value = false
  Object.keys(etqQtds).forEach(k => delete etqQtds[k])
  posicoesManualMarcadas.clear()
  resetarWizard()
}
function aoFecharAjusteImpressao() {
  fecharModal()
  atualizarPreferencias() // a pessoa pode ter mudado a forma de imprimir ou o ajuste
}
function atualizarPreferencias() {
  metodo.value = lerMetodo()
  calStatus.value = calibracaoAtiva(lerCalibracao(metodo.value))
}
atualizarPreferencias()
carregarPrefsEtiquetas().then(atualizarPreferencias) // relê quando o banco do aparelho responder
// A aba fica montada: relê quando volta para cá (a pessoa pode ter mudado em Ajustes)
watch(() => s.tab, (t) => { if (t === 'etiquetas') atualizarPreferencias() })

// Trava durante gerar: toque duplo (ou nos dois botões) não gera duas vezes.
// A trava cobre também a pergunta "Continuar/Nova folha" e só solta no fim.
async function gerarEtiquetasAvulsas(formato) {
  if (gerando.value) return
  gerando.value = true
  try {
    await gerarEtiquetas(formato)
  } finally {
    gerando.value = false
  }
}

async function gerarEtiquetas(formato) {
  const forma = ['direta', 'pdf'].includes(formato) ? formato : metodo.value
  const gerar = forma === 'pdf' ? gerarPdfEtiquetas : imprimirEtiquetas
  // Sem o loader global ("Carregando dados…"): impressão direta e Compartilhar abrem telas do
  // Android e podem ficar pendentes até você voltar; segurar o loader aqui deixava a tela escura
  // e travada enquanto o menu do Android estava aberto.
  const executar = (...args) => gerar(...args)
  const folha = modelo.value
  const verbo = forma === 'direta' ? 'Impressão aberta' : 'Etiqueta gerada'
  const contato = contatoEtiqueta.value
  const estilo = estiloPadrao.value ? null : estiloAtual.value // null = padrão do template
  const opcoes = { template: templateEmUso.value, globais: globaisLoja.value, logo: company.logo || '' }
  const etiquetasGerar = etiquetasParaGerar.value
  // Usou a outra forma? Ela vira a forma padrão deste aparelho (o botão grande passa a usá-la)
  const trocouForma = forma !== metodo.value
  const lembrarForma = () => {
    aposImpressao.value = true
    if (!trocouForma) return
    metodo.value = forma
    salvarMetodo(forma)
  }
  const avisoForma = trocouForma ? ' A próxima impressão usa esta forma.' : ''

  // ── Modo manual: gera a partir das posições marcadas no preview ──
  if (modoManual.value) {
    if (posicoesManualMarcadas.size !== totalEtiquetasSelecionadas.value) return

    const posicoesOrdenadas = [...posicoesManualMarcadas.keys()]
    const etiquetas = etiquetasGerar
    const mapaPosicoes = new Map()
    posicoesOrdenadas.forEach((posGlobal, idx) => {
      if (idx < etiquetas.length) mapaPosicoes.set(posGlobal, etiquetas[idx])
    })

    const resultado = await executar([], contato, 0, 'etiquetas-avulsas', mapaPosicoes, estilo, folha, opcoes)

    if (resultado.ok) {
      registrarUsoCampos()
      s.notify(`${verbo}! ${mapaPosicoes.size} posição${mapaPosicoes.size > 1 ? 'ões' : ''} marcada${mapaPosicoes.size > 1 ? 's' : ''} impressa${mapaPosicoes.size > 1 ? 's' : ''}.${avisoForma}`)
      lembrarForma() // mostra "Saiu alinhado?"; seleção/posições ficam até o "Sim"
    } else {
      s.notify(resultado.erro, 'error')
    }
    return
  }

  // ── Modo sequencial (padrão) ──
  const etiquetas = etiquetasGerar
  if (!etiquetas.length) return

  let startPos = folhaCheiaSelecionada.value ? 0 : posicaoProxima.value - 1
  if (!folhaCheiaSelecionada.value && startPos > 0) {
    const escolhaFolha = await confirmar.ask(
      `A próxima etiqueta livre é a ${startPos + 1}. Toque em "Continuar" para reaproveitar a folha atual ou em "Nova folha" para recomeçar da primeira etiqueta.`,
      {
        title: 'Como deseja imprimir?',
        icon: 'fas fa-tags',
        type: 'primary',
        confirmLabel: 'Continuar',
        alternativaLabel: 'Nova folha',
        cancelLabel: 'Agora não'
      }
    )
    if (!escolhaFolha) return // saída neutra: não imprime e mantém as quantidades
    startPos = escolhaFolha === true ? startPos : 0
  }

  const resultado = await executar(etiquetas, contato, startPos, 'etiquetas-avulsas', null, estilo, folha, opcoes)

  if (resultado.ok) {
    Object.assign(company, patchPosicao(company, folha, resultado.novaPosicao))
    registrarUsoCampos()
    s.saveCompany({ ...company })
    s.notify(`${verbo}! ${resultado.totalFolhas} folha${resultado.totalFolhas > 1 ? 's' : ''}. Próxima posição: ${resultado.novaPosicao}.${avisoForma}`)
    lembrarForma() // mostra "Saiu alinhado?"; seleção/quantidades ficam até o "Sim"
  } else {
    s.notify(resultado.erro, 'error')
  }
}
</script>

<style scoped>
.tab-etiquetas { padding-bottom: 96px; background: var(--bg); }
.etq-content { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 10px; }
.etq-corpo { padding: 12px; }
.etq-passo { display: flex; flex-direction: column; }
.etq-secao-tit { margin: 0 0 8px; font-size: var(--fs-md); font-weight: 800; color: var(--ink); }
.etq-secao-tit--prox { margin-top: 14px; }
.etq-campos { margin-bottom: 12px; padding: 12px; border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.etq-aviso { display: flex; gap: 8px; font-size: var(--fs-xs); color: var(--brown-mid); background: var(--orange-bg); border-radius: var(--r-sm); padding: 8px 10px; margin-top: 6px; line-height: 1.35; }
.etq-resumo-final { margin-bottom: 12px; }

/* Barra fixa no rodapé: Voltar/Continuar sempre visíveis, sem exigir rolagem até o fim da tela.
   Fica acima da AppNav inferior (~64px) e respeita a largura/centralização do "shell" do app. */
.etq-passo-nav {
  position: fixed; left: 0; right: 0; bottom: calc(64px + env(safe-area-inset-bottom));
  max-width: 430px; margin: 0 auto; display: flex;
  padding: 8px 12px; background: var(--surface); border-top: 1px solid var(--border);
  box-shadow: 0 -6px 18px rgba(95,45,47,.08); z-index: calc(var(--z-header) + 1);
}

/* ── Passo 2: busca ── */
.etq-busca { position: relative; display: flex; align-items: center; margin-bottom: 10px; }
.etq-busca i { position: absolute; left: 14px; color: var(--muted); font-size: var(--fs-md); pointer-events: none; }
.etq-busca-input {
  width: 100%; height: 44px; padding: 0 14px 0 38px; border: 1px solid var(--border); border-radius: var(--r-full);
  background: var(--surface); color: var(--text); font-size: var(--fs-md); outline: none;
}
.etq-busca-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }

/* ── Passo 3: Sequencial | Manual ── */
.etq-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; margin-bottom: 8px; border-radius: var(--r-md); background: var(--accent-soft); }
.etq-seg-btn { min-height: 38px; border: 0; border-radius: var(--r-md); background: transparent; color: var(--accent); font-size: var(--fs-sm); font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.etq-seg-btn.ativo { background: var(--ink); color: var(--surface); }
.etq-seg-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.etq-seg-dica { margin: 0 2px 8px; font-size: var(--fs-xs); line-height: 1.35; color: var(--muted); }

/* ── Rótulos e dicas ── */
.etq-outras-rotulo { font-size: var(--fs-md); font-weight: 800; color: var(--ink); }
.etq-selo-exemplo { padding: 1px 8px; border-radius: var(--r-full); background: var(--orange-bg); color: var(--orange); font-size: var(--fs-xs); font-weight: 800; text-transform: uppercase; letter-spacing: .4px; }
.etq-outras-dica { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.etq-outras-dica i { color: var(--accent); margin-right: 4px; }
/* Prévia da etiqueta (passos Modelo e Imprimir) */
.etq-estilo { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.etq-estilo-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.etq-estilo--primeiro { margin-top: 0; margin-bottom: 12px; }
.etq-link { background: none; border: none; padding: 0; font: inherit; font-weight: 800; color: var(--accent); text-decoration: underline; cursor: pointer; }

/* ── Linha do modelo escolhido (passo Itens): o texto quebra, não é cortado ── */
.etq-modelo-linha {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; margin-bottom: 10px; padding: 6px 12px;
  border: 1px solid var(--border); border-radius: var(--r-md); background: var(--cream); cursor: pointer; text-align: left;
}
.etq-modelo-linha-txt { min-width: 0; font-size: var(--fs-sm); font-weight: 700; color: var(--ink); overflow-wrap: break-word; line-height: 1.25; }
.etq-modelo-linha-txt i { color: var(--accent); margin-right: 6px; }

/* ── Depois de imprimir ── */
.etq-apos { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: var(--r-md); background: var(--green-bg); border: 1px solid var(--border); }
.etq-apos > i { color: var(--green); }
.etq-apos-txt { flex: 1; font-size: var(--fs-md); font-weight: 700; color: var(--ink); }

/* ── Mais opções (técnicas, escondidas) ── */
.etq-mais { margin-top: 4px; border: 1px dashed var(--border2); border-radius: var(--r-md); background: var(--bg); }
.etq-mais summary { min-height: 48px; display: flex; align-items: center; padding: 0 14px; font-size: var(--fs-md); font-weight: 800; color: var(--brown-mid); cursor: pointer; }
.etq-mais-corpo { padding: 0 14px 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.etq-mais-corpo .etq-outras-dica { margin: 0; }
</style>
