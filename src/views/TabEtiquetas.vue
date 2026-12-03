<template>
  <div class="tab-etiquetas">

    <div class="tab-hdr">
      <div class="tab-hdr-top">
        <h2 class="tab-title"><i class="fas fa-tags"></i> Etiquetas</h2>
        <!-- Folha adesiva em uso: atalho sempre à mão. Cada folha tem as suas medidas e a sua "próxima etiqueta livre" -->
        <button type="button" class="etq-folha-chip" :aria-label="`Folha em uso: ${modelo.nome}. Trocar folha`" @click="abrirModal('folha')">
          <span class="etq-folha-mini" v-html="miniaturaFolha" aria-hidden="true"></span>
          <span class="etq-folha-nome">{{ modelo.nome }}</span>
          <i class="fas fa-repeat" aria-hidden="true"></i>
        </button>
      </div>
      <p class="tab-subtitle">{{ tituloPasso }}</p>
    </div>

    <!-- ── Indicador de etapas ── -->
    <div class="etq-steps">
      <button
        v-for="(s2, idx) in passos"
        :key="s2.id"
        class="etq-step"
        :class="{ ativo: passoAtual === idx + 1, concluido: passoAtual > idx + 1 }"
        :disabled="idx + 1 > passoMaximoAlcancado || (folhaCheiaSelecionada && s2.id === 'posicao')"
        :aria-current="passoAtual === idx + 1 ? 'step' : undefined"
        @click="irParaPasso(idx + 1)"
      >
        <span class="etq-step-bola">
          <i v-if="passoAtual > idx + 1" class="fas fa-check"></i>
          <template v-else>{{ idx + 1 }}</template>
        </span>
        <span class="etq-step-label">{{ s2.label }}</span>
      </button>
    </div>

    <div class="etq-content">
      <!-- Depois de imprimir: confirma se saiu certo, ou leva direto ao ajuste -->
      <div v-if="aposImpressao && passoAtual === 1" class="etq-apos" role="status">
        <i class="fas fa-circle-check" aria-hidden="true"></i>
        <span class="etq-apos-txt">Saiu alinhado na folha?</span>
        <button type="button" class="btn btn-secondary btn-sm" @click="aposImpressao = false">Sim</button>
        <button type="button" class="btn btn-secondary btn-sm" @click="abrirAjusteDaImpressao">Ajustar</button>
      </div>

      <div class="sheet-card">
        <div class="sheet-body">

          <!-- ════════════════ PASSO 1 — TIPO E MODELO ════════════════ -->
          <div v-if="passoAtual === 1" class="etq-passo">
            <h3 id="etq-tit-tipo" class="etq-secao-tit">O que você quer imprimir?</h3>
            <div class="etq-tipos" role="radiogroup" aria-labelledby="etq-tit-tipo">
              <button
                v-for="t in TIPOS_TELA" :key="t.id" type="button" class="etq-tipo" role="radio"
                :class="{ ativo: uso === t.id }" :aria-checked="uso === t.id" @click="escolherTipo(t.id)"
              >
                <i :class="t.icone" aria-hidden="true"></i>
                <span>{{ t.nome }}</span>
              </button>
            </div>
            <p class="hint etq-tipo-desc">{{ tipoAtual.descricao }}.</p>

            <h3 class="etq-secao-tit etq-secao-tit--prox">Qual modelo de etiqueta?</h3>
            <EtiquetaEscolhaModelo
              :atual-id="templateEmUso.id"
              :uso-nome="tipoAtual.nome"
              @escolher="escolherModelo"
              @preset="novoPreset(uso)"
              @gerenciar="abrirModal('templates')"
            />

            <!-- Como vai ficar: a prévia já mostra o modelo escolhido, antes de escolher as quantidades -->
            <div class="etq-estilo">
              <div class="etq-estilo-topo">
                <span class="etq-outras-rotulo">Como vai ficar</span>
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
              <span class="etq-modelo-linha-txt"><i :class="tipoAtual.icone" aria-hidden="true"></i> {{ tipoAtual.nome }} · {{ nomeModelo }}</span>
              <span class="etq-link">Trocar</span>
            </button>

            <p class="hint mb-12">{{ dicaItens }}</p>

            <div v-if="receitasParaEtiqueta.length" class="etq-sabores-list">
              <div
                v-for="r in receitasParaEtiqueta"
                :key="r._textoSabor"
                class="etq-sabor-row no-select sticky-touch"
                :class="{ 'etq-sabor-row--ativo': etqQtds[r._textoSabor] > 0 }"
                role="button"
                tabindex="0"
                @click="selecionarFolhaSabor(r._textoSabor)"
                @keydown.enter.prevent="selecionarFolhaSabor(r._textoSabor)"
              >
                <div class="etq-sabor-info">
                  <span class="etq-sabor-nome">{{ r._textoSabor }}</span>
                  <span class="badge-shortcut">Folha</span>
                </div>
                <div class="qty-ctrl-sm" @click.stop>
                  <button class="btn-qty-sm" :disabled="!etqQtds[r._textoSabor]" :aria-label="`Menos uma etiqueta de ${r._textoSabor}`" @click="ajustarQtdEtiqueta(r._textoSabor, -1)">-</button>
                  <input
                    type="number"
                    class="qty-input-cozinha"
                    min="0"
                    :max="porFolha"
                    :value="etqQtds[r._textoSabor] || 0"
                    :aria-label="`Quantidade de etiquetas de ${r._textoSabor}`"
                    inputmode="numeric"
                    @change="e => atualizarQtdEtiquetaManual(r._textoSabor, e.target.value)"
                  />
                  <button class="btn-qty-sm" :disabled="Number(etqQtds[r._textoSabor] || 0) >= porFolha" :aria-label="`Mais uma etiqueta de ${r._textoSabor}`" @click="ajustarQtdEtiqueta(r._textoSabor, 1)">+</button>
                </div>
              </div>
            </div>
            <p v-else class="hint">{{ uso === 'armazenamento' ? 'Nenhum insumo cadastrado ainda.' : 'Nenhuma receita cadastrada ainda.' }}</p>

            <p v-if="uso === 'produto'" class="hint mt-12">Para mostrar ou esconder uma receita aqui, ajuste “Usar em etiquetas” no cadastro da receita.</p>
            <p v-else-if="uso === 'armazenamento'" class="hint mt-12">Validade após aberto e código interno ficam no cadastro de cada insumo.</p>
          </div>

          <!-- ════════════════ PASSO 3 — POSIÇÃO NA FOLHA ════════════════ -->
          <div v-if="passoAtual === 3 && !folhaCheiaSelecionada" class="etq-passo etq-passo--folha">
            <p class="hint mb-12">Diga ao sistema onde, na folha física, as próximas etiquetas devem ser impressas.</p>

            <!-- Seletor de modo: cartões grandes, fácil de tocar -->
            <div class="etq-modo-cards">
              <button class="etq-modo-card" :class="{ ativo: !modoManual }" @click="definirModo(false)">
                <i class="fas fa-list-ol"></i>
                <span class="etq-modo-card-titulo">Sequencial</span>
                <span class="etq-modo-card-desc">Continua de onde parou na folha</span>
              </button>
              <button class="etq-modo-card" :class="{ ativo: modoManual }" @click="definirModo(true)">
                <i class="fas fa-hand-pointer"></i>
                <span class="etq-modo-card-titulo">Manual</span>
                <span class="etq-modo-card-desc">Toque nas posições vazias da folha</span>
              </button>
            </div>

            <!-- Posição inicial — só no modo sequencial -->
            <div v-if="!modoManual" class="fg mb-12 mt-16">
              <label class="label">Próxima etiqueta livre na folha</label>
              <div class="input-with-icon">
                <i class="fas fa-tag"></i>
                <input v-model.number="posicaoProxima" type="number" class="input" min="1" :max="porFolha" />
              </div>
            </div>

            <p v-if="modoManual" class="hint mb-8 mt-16">Marque exatamente {{ totalEtiquetasSelecionadas }} posição{{ totalEtiquetasSelecionadas > 1 ? 'ões' : '' }} na folha. As etiquetas da sua lista são distribuídas na ordem em que você for marcando.</p>

            <!-- Resumo dos sabores escolhidos (só no layout de desktop, ao lado da folha) -->
            <div class="etq-sabores-resumo">
              <div class="etq-sabores-resumo-tit"><i class="fas fa-tags"></i> Etiquetas escolhidas</div>
              <div v-for="r in receitasParaEtiqueta.filter(x => etqQtds[x._textoSabor] > 0)" :key="r._textoSabor" class="etq-sabores-resumo-item">
                <span class="etq-sabores-resumo-nome">{{ r._textoSabor }}</span>
                <span class="etq-sabores-resumo-qtd">{{ etqQtds[r._textoSabor] }}</span>
              </div>
              <div class="etq-sabores-resumo-total"><span>Total</span><strong>{{ totalEtiquetasSelecionadas }}</strong></div>
            </div>

            <!-- Preview da folha -->
            <div class="etq-preview-wrap">
              <div class="etq-preview-hdr">
                <span class="etq-preview-titulo"><i class="fas fa-eye"></i> {{ modelo.nome }}</span>
                <button class="etq-help-btn" aria-label="Mostrar legenda" @click="mostrarLegenda = !mostrarLegenda" title="Legenda">
                  <i class="fas fa-circle-question"></i>
                </button>
                <div v-if="totalFolhasNav > 1" class="etq-preview-nav">
                  <button class="etq-nav-btn" :disabled="folhaPreviewAtual <= 1" aria-label="Folha anterior" @click="folhaPreviewAtual--">‹</button>
                  <span>{{ folhaPreviewAtual }} / {{ totalFolhasNav }}</span>
                  <button class="etq-nav-btn" :disabled="folhaPreviewAtual >= totalFolhasNav" aria-label="Próxima folha" @click="folhaPreviewAtual++">›</button>
                </div>
              </div>

              <div v-if="mostrarLegenda" class="etq-preview-legenda">
                <span class="etq-leg-item"><span class="etq-leg-dot etq-dot-usada"></span>já usada</span>
                <span class="etq-leg-item"><span class="etq-leg-dot etq-dot-vazio"></span>vazia</span>
                <span class="etq-leg-item"><span class="etq-leg-dot etq-dot-selecionada"></span>{{ modoManual ? 'marcada' : 'será impressa' }}</span>
                <span v-if="!modoManual" class="etq-leg-item"><span class="etq-leg-dot etq-dot-inicio"></span>início</span>
              </div>

              <div class="etq-folha" :style="estiloFolha">
                <div
                  v-for="cel in celulasPreview" :key="cel.pos"
                  class="etq-celula"
                  :class="[`etq-cel-${cel.estado}`, { 'etq-cel-clicavel': modoManual, 'etq-celula--redonda': modelo.forma === 'circulo' }]"
                  :title="`Posição ${cel.pos}${cel.texto ? ': ' + cel.texto : ''}`"
                  @click="modoManual && toggleCelulaManual(cel)"
                >
                  <span v-if="cel.texto" class="etq-cel-txt">{{ cel.texto }}</span>
                </div>
              </div>

              <div v-if="modoManual" class="etq-resumo etq-resumo-manual">
                <i class="fas fa-circle-info"></i>
                {{ posicoesManualMarcadas.size }} / {{ totalEtiquetasSelecionadas }} posiç{{ totalEtiquetasSelecionadas > 1 ? 'ões marcadas' : 'ão marcada' }}
                <button v-if="posicoesManualMarcadas.size" class="etq-limpar-marcas" @click="posicoesManualMarcadas.clear()">Limpar</button>
              </div>
            </div>
          </div>

          <!-- ════════════════ PASSO 4 — CONFERIR E IMPRIMIR ════════════════ -->
          <div v-if="passoAtual === 4" class="etq-passo">
            <p class="hint mb-12">Confira o resultado e imprima.</p>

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
              <p class="etq-outras-dica etq-estilo-resumo">
                <i class="fas fa-tag" aria-hidden="true"></i> {{ tipoAtual.nome }} · {{ nomeModelo }}
              </p>
            </div>

            <!-- Resumo dos itens escolhidos -->
            <div class="etq-resumo-card">
              <div class="etq-resumo-card-row" v-for="r in receitasComQtd" :key="r._textoSabor">
                <span class="etq-resumo-card-nome">{{ r._textoSabor }}</span>
                <span class="etq-resumo-card-qtd">{{ etqQtds[r._textoSabor] }}×</span>
              </div>
              <div class="etq-resumo-card-total">
                <span><i class="fas fa-tags"></i> {{ totalEtiquetasSelecionadas }} etiqueta{{ totalEtiquetasSelecionadas > 1 ? 's' : '' }}</span>
                <span>{{ folhaCheiaSelecionada ? '1 folha completa' : (modoManual ? `${posicoesManualMarcadas.size} posição marcada` : `${totalFolhasEtiqueta} folha${totalFolhasEtiqueta > 1 ? 's' : ''}`) }}</span>
              </div>
            </div>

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
      @close="fecharModal"
      @editar="editarTemplate"
      @novo-pilha="novoPilha"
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
    <div v-if="menuMetodo" class="etq-menu-bg" @click="menuMetodo = false"></div>
    <div class="etq-passo-nav">
      <button v-if="passoAtual > 1" class="btn btn-secondary" @click="voltarPasso">
        <i class="fas fa-arrow-left"></i> Voltar
      </button>
      <button v-if="passoAtual < 4" class="btn btn-primary" :disabled="!podeAvancar" @click="avancarPasso">
        Continuar <i class="fas fa-arrow-right"></i>
      </button>
      <!-- Imprimir: o botão grande usa a forma lembrada neste aparelho; a seta oferece a outra -->
      <div v-if="passoAtual === 4" class="etq-imprimir">
        <button class="btn btn-primary etq-imprimir-main" :disabled="!podeGerar" @click="gerarEtiquetasAvulsas(metodo)">
          <i :class="ICONE_METODO[metodo]"></i> {{ ROTULO_METODO[metodo] }}
        </button>
        <button
          class="btn btn-primary etq-imprimir-seta" :disabled="!podeGerar" aria-haspopup="menu" :aria-expanded="menuMetodo"
          aria-label="Outras formas de imprimir" @click="menuMetodo = !menuMetodo"
        >
          <i class="fas fa-chevron-up"></i>
        </button>
        <div v-if="menuMetodo" class="etq-menu" role="menu">
          <button class="etq-menu-item" role="menuitem" @click="gerarPeloMenu(outroMetodo)">
            <i :class="ICONE_METODO[outroMetodo]"></i> {{ ROTULO_MENU[outroMetodo] }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, computed, onMounted, nextTick } from 'vue'
import { useStore } from '../store.js'
import { textoEtiquetaReceita } from '../utils.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { useModalStack } from '../composables/useModalStack.js'
import { normalizarEstilo, estiloEhPadrao } from '../composables/etiquetasEstilo.js'
import EtiquetaPreview from '../components/EtiquetaPreview.vue'
import EtiquetaModelosModal from '../components/EtiquetaModelosModal.vue'
import EtiquetaTemplatesModal from '../components/EtiquetaTemplatesModal.vue'
import EtiquetaTemplateEditor from '../components/EtiquetaTemplateEditor.vue'
import EtiquetaEscolhaModelo from '../components/EtiquetaEscolhaModelo.vue'
import AjusteImpressaoModal from '../components/AjusteImpressaoModal.vue'
import { modeloDoUso, templateDoEstilo, patchSalvarTemplate, patchEscolherTemplate, globaisDaLoja } from '../composables/etiquetasTemplate.js'
import { presetTemplate, TIPOS_ETIQUETA } from '../composables/etiquetasPresets.js'
import {
  camposDaReceita, camposDoInsumo, camposUsadosPeloTemplate, proximoLote, consomeSequencia, dataISO, lerDataISO
} from '../composables/etiquetasCampos.js'
import {
  modeloAtual, lerPosicao, patchPosicao, descreverModelo, montarSvgModelo, areaUtil, criarGrade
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
const descricaoFolha = computed(() => descreverModelo(modelo.value))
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
function novoPilha() {
  templateEditando.value = { ...JSON.parse(JSON.stringify(templateDoEstilo(estiloAtual.value))), id: '', nome: 'Nova pilha' }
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

// Frase curta sob o título: diz o que fazer neste passo
const tituloPasso = computed(() => {
  if (passoAtual.value === 1) return 'Escolha o que imprimir e o modelo da etiqueta'
  if (passoAtual.value === 2) return uso.value === 'marca' ? 'Escolha quantas etiquetas imprimir' : `Escolha ${uso.value === 'armazenamento' ? 'os insumos' : 'os sabores'} e as quantidades`
  if (passoAtual.value === PASSO_POSICAO) return 'Escolha onde imprimir na folha'
  return 'Confira e imprima'
})
const dicaItens = computed(() => {
  if (uso.value === 'armazenamento') return 'Toque nos insumos para adicionar às etiquetas.'
  if (uso.value === 'marca') return 'Escolha quantas etiquetas da marca imprimir.'
  return 'Toque nos sabores para adicionar às etiquetas.'
})

function irParaPasso(n) {
  if (folhaCheiaSelecionada.value && n === PASSO_POSICAO) return
  if (n <= passoMaximoAlcancado.value) passoAtual.value = n
}

function avancarPasso() {
  if (!podeAvancar.value) return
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
  let n = passoAtual.value - 1
  if (n === PASSO_POSICAO && folhaCheiaSelecionada.value) n-- // sem tela de posição quando a folha está cheia
  passoAtual.value = Math.max(1, n)
}

const podeAvancar = computed(() => {
  if (passoAtual.value === 1) return true // sempre há um modelo escolhido
  if (passoAtual.value === 2) return totalEtiquetasSelecionadas.value > 0
  if (passoAtual.value === PASSO_POSICAO) return modoManual.value ? posicoesManualMarcadas.size === totalEtiquetasSelecionadas.value : true
  return true
})

// ── Etiquetas ──────────────────────────────────────────────────
const etqQtds = reactive({})
const mostrarLegenda = ref(false)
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

watch(uso, () => {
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

  s.etiquetasPreSelecao = null // consome o sinal — não reaplica em próximas visitas

  if (algumEncontrado) {
    // Já sabe o que imprimir: vai direto para a posição na folha (ou para o final, se ocupa a folha inteira).
    const destino = folhaCheiaSelecionada.value ? PASSO_FINAL : PASSO_POSICAO
    passoMaximoAlcancado.value = destino
    passoAtual.value = destino
  } else {
    s.notify('Não foi possível localizar os sabores dessa produção na lista de etiquetas. Verifique o filtro de palavras bloqueadas.', 'error')
  }
}

// A aba agora é montada sob demanda: ao vir de Produção, o sinal já está
// preenchido quando esta tela monta. Aplicamos em onMounted (e não com
// `immediate`) porque aplicarPreSelecao usa computeds declarados mais abaixo.
watch(() => s.etiquetasPreSelecao, (val) => {
  if (val && val.length) aplicarPreSelecao(val)
})
onMounted(() => {
  if (s.etiquetasPreSelecao?.length) aplicarPreSelecao(s.etiquetasPreSelecao)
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
const ICONE_METODO = { direta: 'fas fa-print', pdf: 'fas fa-file-pdf' }
const ROTULO_METODO = { direta: 'Imprimir', pdf: 'Gerar PDF' }
const ROTULO_MENU = { direta: 'Imprimir direto', pdf: 'Gerar PDF' }
const metodo = ref(lerMetodo())
const calStatus = ref(false)
const menuMetodo = ref(false)     // menu da seta ao lado do botão Imprimir
const aposImpressao = ref(false)  // "Saiu alinhado?" depois de imprimir
const outroMetodo = computed(() => (metodo.value === 'pdf' ? 'direta' : 'pdf'))
function gerarPeloMenu(forma) {
  menuMetodo.value = false
  gerarEtiquetasAvulsas(forma)
}
function abrirAjusteDaImpressao() {
  aposImpressao.value = false
  abrirModal('ajuste-impressao')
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

async function gerarEtiquetasAvulsas(formato) {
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
      lembrarForma()
      Object.keys(etqQtds).forEach(k => delete etqQtds[k])
      posicoesManualMarcadas.clear()
      resetarWizard()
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
    const continuar = await confirmar.ask(
      `A próxima etiqueta livre é a ${startPos + 1}. Toque em "Continuar" para reaproveitar a folha atual ou em "Nova folha" para recomeçar da primeira etiqueta.`,
      {
        title: 'Como deseja imprimir?',
        icon: 'fas fa-tags',
        type: 'primary',
        confirmLabel: 'Continuar',
        cancelLabel: 'Nova folha'
      }
    )
    startPos = continuar ? startPos : 0
  }

  const resultado = await executar(etiquetas, contato, startPos, 'etiquetas-avulsas', null, estilo, folha, opcoes)

  if (resultado.ok) {
    Object.assign(company, patchPosicao(company, folha, resultado.novaPosicao))
    registrarUsoCampos()
    s.saveCompany({ ...company })
    s.notify(`${verbo}! ${resultado.totalFolhas} folha${resultado.totalFolhas > 1 ? 's' : ''}. Próxima posição: ${resultado.novaPosicao}.${avisoForma}`)
    lembrarForma()
    Object.keys(etqQtds).forEach(k => delete etqQtds[k])
    resetarWizard()
  } else {
    s.notify(resultado.erro, 'error')
  }
}
</script>

<style scoped>
.tab-etiquetas { padding-bottom: 100px; background: var(--bg); }
.etq-secao-tit { margin: 0 0 10px; font-size: .98rem; font-weight: 800; color: var(--brown-dark); }
.etq-secao-tit--prox { margin-top: 22px; }
.etq-tipos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 8px; }
.etq-tipo { min-height: 78px; padding: 8px 4px; border-radius: var(--r-md); border: 1.5px solid var(--border2); background: var(--surface); color: var(--muted); font-size: .84rem; font-weight: 800; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; transition: border-color .15s, background .15s; }
.etq-tipo i { font-size: 1.35rem; }
.etq-tipo.ativo { background: var(--gold-bg); border-color: var(--brown); color: var(--brown-dark); }
.etq-tipo.ativo i { color: var(--brown); }
.etq-tipo-desc { margin: 0; }
.etq-campos { margin-bottom: 16px; padding: 12px; border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.etq-aviso { display: flex; gap: 8px; font-size: .78rem; color: var(--brown-mid); background: var(--gold-bg); border-radius: var(--r-sm); padding: 8px 10px; margin-top: 6px; line-height: 1.35; }
.etq-content { padding: 16px; display: flex; flex-direction: column; gap: 16px; }

/* ── Indicador de etapas ── */
.etq-steps { display: flex; align-items: center; padding: 4px 16px 0; gap: 4px; }
.etq-step {
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  flex: 1; border: none; background: transparent; padding: 6px 2px;
  opacity: .55; transition: opacity .15s;
}
.etq-step:disabled { cursor: default; }
.etq-step.ativo, .etq-step.concluido { opacity: 1; }
.etq-step-bola {
  width: 28px; height: 28px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: .72rem; font-weight: 800;
  background: var(--cream); color: var(--brown-mid);
  border: 1.5px solid var(--border);
  transition: background .15s, border-color .15s, color .15s;
}
.etq-step.ativo .etq-step-bola { background: var(--brown-dark); border-color: var(--brown-dark); color: #fff; }
.etq-step.concluido .etq-step-bola { background: var(--gold-bg); border-color: var(--gold-dark); color: var(--gold-dark); }
.etq-step-label { font-size: .74rem; font-weight: 700; color: var(--muted); }
.etq-step.ativo .etq-step-label { color: var(--brown-dark); }

.etq-passo { display: flex; flex-direction: column; }

/* Barra fixa no rodapé: Voltar/Continuar sempre visíveis, sem exigir
   rolagem até o fim da tela. Fica acima da AppNav inferior (~64px) e
   respeita a mesma largura/centralização do "shell" do app. */
.etq-passo-nav {
  position: fixed;
  left: 0; right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  max-width: 480px; margin: 0 auto;
  display: flex; justify-content: space-between; gap: 8px;
  padding: 10px 16px;
  background: var(--surface);
  border-top: 1px solid var(--border);
  box-shadow: 0 -6px 18px rgba(61,31,7,.08);
  z-index: calc(var(--z-header) + 1);
}
.etq-passo-nav .btn { flex: 1; min-height: 48px; }
.etq-imprimir { position: relative; flex: 1; display: flex; gap: 2px; }
.etq-imprimir-main { flex: 1; border-top-right-radius: 6px; border-bottom-right-radius: 6px; }
.etq-imprimir-seta { flex: 0 0 52px !important; border-top-left-radius: 6px; border-bottom-left-radius: 6px; }
.etq-menu { position: absolute; right: 0; bottom: calc(100% + 8px); min-width: 210px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); box-shadow: 0 8px 24px rgba(61,31,7,.18); overflow: hidden; z-index: 2; }
.etq-menu-item { width: 100%; min-height: 48px; display: flex; align-items: center; gap: 10px; padding: 0 16px; border: none; background: transparent; font-size: .92rem; font-weight: 700; color: var(--brown-dark); text-align: left; cursor: pointer; }
.etq-menu-item:active { background: var(--gold-bg); }
.etq-menu-item i { color: var(--gold-dark); }
.etq-menu-bg { position: fixed; inset: 0; z-index: var(--z-header); }
.btn-full { width: 100%; }

/* ── Sabores: lista no mesmo ritmo dos itens planejados da Cozinha ── */
.etq-sabores-list {
  display:flex; flex-direction:column; gap:8px;
  max-height:50vh; overflow-y:auto; -webkit-overflow-scrolling:touch; padding:2px;
}
.etq-sabor-row {
  background:#fff; border:1px solid var(--border); border-radius:var(--r-md);
  padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:10px;
  cursor:pointer; user-select:none; -webkit-touch-callout:none; transition:background var(--t), border-color var(--t);
}
.etq-sabor-row:active { background:var(--gold-bg); transform:scale(.99); }
.etq-sabor-row--ativo { border-color:var(--gold-dark); background:var(--gold-bg); }
.etq-sabor-info { flex:1; min-width:0; display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
.etq-sabor-nome {
  font-weight:700; font-size:.9rem; color:var(--brown);
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:100%;
}
.badge-shortcut {
  padding:2px 10px; border-radius:var(--r-full); background:var(--gold-bg); border:1px solid #e8d5a0;
  color:var(--gold-dark); font-size:.74rem; font-weight:700; white-space:nowrap;
}
.qty-ctrl-sm { display:flex; align-items:center; gap:12px; background:var(--bg); border-radius:20px; padding:4px; border:1px solid var(--border); flex-shrink:0; }
.btn-qty-sm { border:none; background:#fff; width:40px; height:40px; border-radius:50%; font-size:1.2rem; font-weight:bold; color:var(--gold-dark); box-shadow:var(--shadow-sm); cursor:pointer; }
.btn-qty-sm:disabled { opacity:.35; cursor:default; }
.qty-input-cozinha { width:56px; border:none; background:#fff; border-radius:4px; text-align:center; font-family:var(--mono); font-weight:800; font-size:1.1rem; color:var(--brown-dark); padding:0; appearance:none; -moz-appearance:textfield; }
.qty-input-cozinha::-webkit-outer-spin-button,
.qty-input-cozinha::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }
.qty-input-cozinha:focus { outline:none; }

/* ── Cartões de modo (passo 2) ── */
.etq-modo-cards { display: flex; gap: 10px; }
.etq-modo-card {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 16px 10px; border: 1.5px solid var(--border); border-radius: var(--r-md);
  background: var(--surface); transition: border-color .15s, background .15s;
}
.etq-modo-card i { font-size: 1.3rem; color: var(--muted); }
.etq-modo-card-titulo { font-size: .82rem; font-weight: 700; color: var(--text); }
.etq-modo-card-desc { font-size: .76rem; color: var(--muted); text-align: center; line-height: 1.3; }
.etq-modo-card.ativo { border-color: var(--brown); background: var(--gold-bg); }
.etq-modo-card.ativo i { color: var(--brown); }

/* ── Resumo final (passo 3) ── */
.etq-resumo-card { border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; }
.etq-resumo-card-row {
  display: flex; justify-content: space-between; gap: 8px;
  padding: 9px 12px; font-size: .83rem; color: var(--text);
  border-bottom: 1px solid var(--border);
}
.etq-resumo-card-row:last-of-type { border-bottom: none; }
.etq-resumo-card-nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etq-resumo-card-qtd { font-weight: 800; color: var(--brown-dark); flex-shrink: 0; }
.etq-resumo-card-total {
  display: flex; justify-content: space-between; gap: 8px;
  padding: 10px 12px; background: var(--cream);
  font-size: .78rem; font-weight: 700; color: var(--brown-dark);
}
.etq-resumo-card-total i { color: var(--gold-dark); margin-right: 4px; }

.etq-resumo {
  margin-top: 10px; padding: 10px 12px; border-radius: var(--r-md);
  background: var(--cream); border: 1px solid var(--border);
  font-size: .8rem; color: var(--brown-dark); font-weight: 600;
  display: flex; align-items: center; gap: 8px;
}
.etq-resumo i { color: var(--gold-dark); }

.etq-preview-wrap { margin-top: 12px; border: 1px solid var(--border); border-radius: var(--r-lg); overflow: hidden; }
.etq-preview-hdr { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: var(--surface); border-bottom: 1px solid var(--border); }
.etq-preview-titulo { font-size: .75rem; font-weight: 700; color: var(--brown-dark); display: flex; align-items: center; gap: 6px; }
.etq-help-btn { border: none; background: transparent; color: var(--muted); font-size: .95rem; min-width: 40px; min-height: 40px; }
.etq-preview-nav { display: flex; align-items: center; gap: 6px; font-size: .8rem; color: var(--muted); margin-left: auto; }
.etq-nav-btn { border: none; background: transparent; color: var(--brown-mid); font-size: 1.2rem; min-width: 40px; min-height: 40px; cursor: pointer; }
.etq-nav-btn:disabled { opacity: .3; cursor: default; }

.etq-preview-legenda { display: flex; gap: 10px; flex-wrap: wrap; padding: 6px 12px; background: var(--cream); border-bottom: 1px solid var(--border); }
.etq-leg-item { display: flex; align-items: center; gap: 4px; font-size: .74rem; color: var(--muted); }
.etq-leg-dot { width: 8px; height: 8px; border-radius: 2px; flex-shrink: 0; }
.etq-dot-usada { background: #c8b8a8; border: 1px solid #b0a090; }
.etq-dot-vazio { background: var(--surface); border: 1px solid var(--border); }
.etq-dot-selecionada { background: var(--brown-dark); }
.etq-dot-inicio { background: var(--gold); border: 1px solid var(--gold-dark); }

.etq-folha { display: grid; gap: 1.5px; padding: 4px; background: var(--cream); } /* colunas, linhas, proporção, margens e vãos vêm do modelo (estiloFolha) */
.etq-celula { border-radius: 2px; display: flex; align-items: center; justify-content: center; overflow: hidden; transition: background .15s; min-height: 0; min-width: 0; }
.etq-celula--redonda { border-radius: 50%; aspect-ratio: 1; height: 100%; justify-self: center; }

/* Folha em uso: atalho compacto no cabeçalho */
.etq-folha-chip {
  display: flex; align-items: center; gap: 8px; min-height: 40px; max-width: 62%; padding: 4px 12px 4px 8px;
  border: 1px solid var(--border2); border-radius: var(--r-full); background: var(--surface); cursor: pointer;
  color: var(--brown-dark); -webkit-tap-highlight-color: transparent;
}
.etq-folha-chip:active { background: var(--gold-bg); }
.etq-folha-chip i { color: var(--gold-dark); font-size: .8rem; flex-shrink: 0; }
.etq-folha-mini { width: 22px; flex-shrink: 0; line-height: 0; }
.etq-folha-mini :deep(svg) { display: block; width: 100%; height: auto; box-shadow: var(--shadow-sm); }
.etq-folha-nome { font-size: .8rem; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etq-cel-vazio { background: var(--surface); border: .5px solid var(--border); }
.etq-cel-usada { background: #ddd5ca; border: .5px solid #c0b0a0; }
.etq-cel-selecionada { background: var(--brown-dark); border: .5px solid var(--brown-dark); }
.etq-cel-inicio { background: var(--gold); border: 1.5px solid var(--gold-dark); }
.etq-cel-txt { font-size: 5px; color: #fff; text-align: center; line-height: 1.1; padding: 1px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; word-break: break-word; }

.input-with-icon { position: relative; }
.input-with-icon i { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--muted); font-size: .85rem; }
.input-with-icon .input { padding-left: 34px; }

.etq-cel-clicavel { cursor: pointer; touch-action: manipulation; }
.etq-cel-clicavel.etq-cel-vazio:active { background: var(--gold-bg); }
.etq-cel-clicavel.etq-cel-selecionada:active { opacity: .8; }

.etq-resumo-manual { justify-content: space-between; }
.etq-limpar-marcas {
  margin-left: auto; border: none; background: transparent;
  color: var(--red, #b3261e); font-size: .8rem; min-height: 40px; font-weight: 700;
  text-decoration: underline; padding: 2px 4px;
}

/* ── Rótulos e dicas ── */
.etq-outras-rotulo { font-size: .86rem; font-weight: 800; color: var(--brown-dark); }
.etq-outras-dica { margin: 10px 0 0; font-size: .82rem; line-height: 1.45; color: var(--muted); }
.etq-outras-dica i { color: var(--gold-dark); margin-right: 4px; }
/* Prévia da etiqueta (passos Modelo e Imprimir) */
.etq-estilo { margin-top: 18px; display: flex; flex-direction: column; gap: 10px; }
.etq-estilo-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.etq-estilo--primeiro { margin-top: 0; }
.etq-estilo-resumo { margin: 0; }
.etq-estilo-resumo i { color: var(--gold-dark); margin-right: 4px; }
.etq-link { background: none; border: none; padding: 0; font: inherit; font-weight: 800; color: var(--gold-dark); text-decoration: underline; cursor: pointer; }

/* ── Linha do modelo escolhido (passo Itens) ── */
.etq-modelo-linha {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 46px; margin-bottom: 12px; padding: 0 12px;
  border: 1px solid var(--border); border-radius: var(--r-md); background: var(--cream); cursor: pointer; text-align: left;
}
.etq-modelo-linha-txt { font-size: .84rem; font-weight: 700; color: var(--brown-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etq-modelo-linha-txt i { color: var(--gold-dark); margin-right: 6px; }

/* ── Depois de imprimir ── */
.etq-apos { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: var(--r-md); background: var(--green-bg); border: 1px solid var(--border); }
.etq-apos > i { color: var(--green); }
.etq-apos-txt { flex: 1; font-size: .86rem; font-weight: 700; color: var(--brown-dark); }

/* ── Mais opções (técnicas, escondidas) ── */
.etq-mais { margin-top: 8px; border: 1px dashed var(--border2); border-radius: var(--r-md); background: var(--bg); }
.etq-mais summary { min-height: 48px; display: flex; align-items: center; padding: 0 14px; font-size: .88rem; font-weight: 800; color: var(--brown-mid); cursor: pointer; }
.etq-mais-corpo { padding: 0 14px 14px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.etq-mais-corpo .etq-outras-dica { margin: 0; }
</style>
