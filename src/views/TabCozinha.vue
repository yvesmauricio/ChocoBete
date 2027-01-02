<template>
  <div class="tab-cozinha">
    <TelaHeader titulo="Produzir">
      <!-- Só busca + menu no cabeçalho: pesagem/produções/limpar lote
           vivem no menu ⋯, senão o título cortava em 360px. -->
      <template v-if="s.receitas.length" #acoes>
          <button type="button" class="btn-icon filtro-toggle-btn" :class="{ active: buscaAberta || busca }" title="Buscar receita" aria-label="Buscar receita" @click="alternarBusca">
            <i class="fas fa-search" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon" title="Mais ações" aria-label="Mais ações da cozinha" @click="menuCabecalho = true">
            <i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>
          </button>
      </template>

      <div v-if="buscaAberta" class="search-wrap cz-busca">
        <i class="fas fa-search search-icon"></i>
        <input ref="buscaEl" v-model="busca" class="search-input" type="search" placeholder="Buscar receita…" />
      </div>

      <!-- Barra de categorias — dentro do header para ficar grudada -->
      <div v-if="s.receitas.length" ref="chipsEl" class="cat-chips chips-padded" style="margin: 4px -16px 0; padding-bottom: 10px;">
        <button
          v-for="c in categorias"
          :key="c"
          class="chip"
          :class="{ active: catAtiva === c }"
          :ref="el => setChipRef(el, c)"
          @click="catAtiva = c; busca = ''"
        >{{ c === 'No lote' ? `No lote (${s.cozinhaLote.length})` : c }}</button>
      </div>
    </TelaHeader>
    <div v-if="s.loteOriginalEmEdicao" class="edit-mode-notice">
      <i class="fas fa-wrench"></i>
      <span>Você está corrigindo um lote de <strong>{{ dataHoraBR(s.loteOriginalEmEdicao) }}</strong></span>
      <button class="btn-discard-banner" @click="handleDescartar">Descartar</button>
    </div>

    <div
      class="cozinha-body"
      :class="{ 'cozinha-body--acao-fixa': s.cozinhaLote.length }"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
      @touchcancel="resetTouch"
    >
      <div ref="gridEl" class="quick-add-grid">
        <div
          v-for="r in receitasFiltradas"
          :key="r.uuid"
          class="qa-card no-select"
          :class="[catClasse(r), { 'qa-card--inlote': qtdItem(r) }]"
          role="button"
          tabindex="0"
          @click="onCardClick(r, $event)"
          @keydown.enter.self.prevent="onCardClick(r, $event)"
        >
          <div class="qa-top">
            <img v-if="r.foto" :src="r.foto" alt="" class="qa-ico qa-foto" />
            <div v-else class="qa-ico"><i class="fas" :class="iconeReceita(r)"></i></div>
            <span class="qa-passo">{{ rotuloPasso(r) }}</span>
          </div>
          <!-- Mesmo tamanho de fonte em todos os cards; até 2 linhas, sempre com a mesma altura -->
          <span class="qa-name" :title="r.nome">{{ r.nome }}</span>
          <button v-if="formaDe(r)?.foto" type="button" class="qa-forma" :aria-label="'Ampliar foto da forma de ' + r.nome" @click.stop="formaVista = formaDe(r)">
            <i class="fas fa-shapes"></i> {{ formaDe(r).codigo || formaDe(r).nome }}
          </button>
          <span v-else-if="formaDe(r)" class="qa-forma qa-forma--sem-foto" :title="'Forma sem foto: ' + (formaDe(r).codigo || formaDe(r).nome)">
            <i class="fas fa-shapes"></i> {{ formaDe(r).codigo || formaDe(r).nome }}
          </span>

          <!-- Já no lote: ajuste de quantidade no próprio card -->
          <!-- capture guarda o clique pro feedback +N do aumentarPasso:
               o @change do Stepper não carrega o evento do botão -->
          <div v-if="qtdItem(r)" class="qa-ctrl" @click.stop @click.capture="eventoCliqueStepper = $event">
            <Stepper :model-value="qtdItem(r)" variante="cozinha" editavel="decimal"
              :passo="getPassoProducao(r)" :unidade="r.unidade_rendimento || 'un'" :rotulo="r.nome"
              @change="(novo, detalhe) => mudarQtdStepper(r, detalhe)">
              <template #menos>−{{ getPassoProducao(r) }}</template>
              <template #mais>+{{ getPassoProducao(r) }}</template>
            </Stepper>
            <!-- Ajuste fino: tirar uma unidade por vez -->
            <button v-if="getPassoProducao(r) > 1" type="button" class="qa-fine" aria-label="Diminuir 1 unidade" @click="diminuirUm(r)">
              <i class="fas fa-minus"></i> Tirar 1 {{ r.unidade_rendimento || 'un' }}
            </button>
          </div>
          <div v-else class="qa-add"><i class="fas fa-plus"></i> Adicionar</div>
        </div>

        <EstadoVazio v-if="!s.receitas.length" variante="destaque" class="qa-vazio" icone="fas fa-mortar-pestle"
          titulo="Nenhuma receita cadastrada ainda"
          texto="É aqui que você monta o lote do dia. Cadastre a primeira receita e ela aparece nesta grade para produzir.">
          <button type="button" class="btn btn-primary" @click="novaReceita">
            <i class="fas fa-plus" aria-hidden="true"></i> Nova receita
          </button>
        </EstadoVazio>
        <EstadoVazio v-else-if="!receitasFiltradas.length" variante="simples" class="qa-vazio"
          :texto="busca ? 'Nenhuma receita encontrada.' : catAtiva === 'No lote' ? 'Nenhuma receita no lote ainda.' : 'Nenhuma receita nesta categoria.'" />
      </div>

      <div v-if="s.cozinhaLote.length" class="batch-content">
        <div class="section-label"><i class="fas fa-clipboard-list"></i> Ingredientes por receita</div>

        <div class="planned-items">
          <div v-for="(item, idx) in s.cozinhaLote" :key="idx" class="plan-group">
            <div class="plan-row">
              <div class="plan-card no-select" @click="toggleItemProducao(item)">
                <div class="plan-info">
                  <div class="plan-name">
                    <i class="fas" :class="item.aberto ? 'fa-chevron-down' : 'fa-chevron-right'" style="font-size: var(--fs-sm); margin-right: 4px; color: var(--gold-dark)"></i>
                    {{ item.nome }}
                  </div>
                  <div class="plan-sub">
                    <strong style="color: var(--brown-dark)">{{ fmtQ(item.peso_total, 'g') }}</strong> • {{ item.qtd_produzir }} {{ item.unidade }}
                  </div>
                </div>
              </div>
              <button type="button" class="plan-gift" :class="{ 'plan-gift--ativo': item.presente }" :aria-pressed="!!item.presente" :aria-label="item.presente ? `Desmarcar ${item.nome} como presente` : `Marcar ${item.nome} como presente`" @click.stop="togglePresenteItem(item)">
                <i class="fas fa-gift" aria-hidden="true"></i>
                <span>{{ item.presente ? 'Presente' : 'Marcar presente' }}</span>
              </button>
            </div>
            <div v-if="item.aberto" class="plan-details">
              <div v-for="ing in calcularIngredientesItem(item)" :key="ing.id" class="plan-ing-row">
                <div class="plan-ing-info">
                  <span class="plan-ing-nome"><i v-if="ing.tipo === 'receita'" class="fas fa-mortar-pestle insumo-tipo-ico"></i> {{ ing.nome }}</span>
                  <span class="plan-ing-qtd">{{ fmtQ(ing.total, ing.unidade) }}</span>
                </div>
                <SubComposicao :subs="ing.subIngredientes" />
              </div>
            </div>
          </div>
        </div>

        <div class="sheet-card mt-16">
          <div class="sheet-body">
            <div class="pz-head">
              <button type="button" class="pz-titulo pz-titulo--abrir" :aria-expanded="totalPesarAberto" @click="totalPesarAberto = !totalPesarAberto">
                <span class="pz-titulo-ico"><i class="fas fa-scale-balanced"></i></span>
                <span class="pz-titulo-txt">
                  <h3>Total para pesar</h3>
                  <p>{{ resumoPainel }} · {{ ingredientesParaPesar.length }} {{ ingredientesParaPesar.length === 1 ? 'ingrediente' : 'ingredientes' }}</p>
                </span>
                <i class="fas pz-seta" :class="totalPesarAberto ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
              </button>
              <button type="button" class="pz-expandir" @click="painelPesagemAberto = true">
                <i class="fas fa-expand"></i> Tela cheia
              </button>
            </div>

            <div class="pz-prog">
              <div class="pz-prog-txt">
                <span><b>{{ pesadosCount }}</b> de {{ ingredientesParaPesar.length }} pesados</span>
                <span v-if="pesadosCount && pesadosCount === ingredientesParaPesar.length" class="pz-prog-ok"><i class="fas fa-circle-check"></i> Tudo pesado</span>
              </div>
              <div class="pz-bar"><span :style="{ width: pesadosPct + '%' }"></span></div>
            </div>

            <div v-if="totalPesarAberto" class="pz-lista">
              <div
                v-for="ing in ingredientesParaPesar"
                :key="ing.id"
                class="pz-item"
                :class="{ 'pz-item--feito': s.cozinhaChecklist[ing.id] }"
                role="checkbox"
                tabindex="0"
                :aria-checked="!!s.cozinhaChecklist[ing.id]"
                @click="toggleCheck(ing.id)"
                @keydown.space.prevent="toggleCheck(ing.id)"
                @keydown.enter.prevent="toggleCheck(ing.id)"
              >
                <span class="pz-check"><i class="fas fa-check"></i></span>
                <div class="pz-corpo">
                  <div class="pz-linha">
                    <span class="pz-nome"><i v-if="ing.tipo === 'receita'" class="fas fa-mortar-pestle pz-nome-ico"></i>{{ ing.nome }}</span>
                    <span class="pz-qtd"><b>{{ fmtQ(ing.total) }}</b><small>{{ ing.unidade }}</small></span>
                  </div>
                  <SubComposicao :subs="ing.subIngredientes" class="pz-sub" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="cz-identificar">
        <div class="fg">
          <label class="label" for="cz-desc">Nome do lote</label>
          <input id="cz-desc" v-model="descricaoLote" type="text" class="input" maxlength="120" placeholder="Automática se ficar em branco">
          <div class="cz-nomes-rapidos" aria-label="Sugestões de nome do lote">
            <button type="button" @click="descricaoLote = 'Dia a Dia'">Dia a Dia</button>
            <button v-for="cliente in clientesPendentes" :key="cliente" type="button" @click="adicionarCliente(cliente)">{{ cliente }}</button>
          </div>
        </div>

        </div>
        <!-- Ação rara: fora da barra fixa para não competir com Produzir/Agendar -->
        <button v-if="!s.loteOriginalEmEdicao" class="btn btn-secondary btn-full mt-16 cozinha-presente-btn" @click="finalizarLote(false, true)">
          <i class="fas fa-gift"></i> Lote inteiro como presente
          <small>todos os itens não geram venda • baixa o estoque</small>
        </button>

      </div>
      <EstadoVazio v-else-if="s.receitas.length" icone="fas fa-mortar-pestle" titulo="Lote vazio"
        texto="Toque nas receitas para adicionar ao lote e calcular o preparo total." />
    </div>

    <!-- ── Ações do lote — fixas no rodapé, sempre visíveis (sem depender de rolagem) ── -->
    <div v-if="s.cozinhaLote.length" :class="s.loteOriginalEmEdicao ? 'cozinha-actions-fixa' : 'cozinha-actions-fixa cozinha-actions-fixa--grid'">
      <button type="button" class="cz-resumo" @click="painelPesagemAberto = true" aria-label="Ver total para pesar">
        <span class="cz-resumo-txt">
          <strong>{{ s.cozinhaLote.length }} {{ s.cozinhaLote.length === 1 ? 'receita' : 'receitas' }}</strong>
          <small>{{ resumoLote.peso > 0 ? fmtQ(resumoLote.peso, 'g') : 'toque para ver o total a pesar' }}</small>
        </span>
        <span class="cz-resumo-link">Ver pesagem <i class="fas fa-chevron-up"></i></span>
      </button>
      <button v-if="!s.loteOriginalEmEdicao" class="btn btn-secondary btn-lg" @click="finalizarLote(true)">
        <i class="fas fa-calendar-plus"></i> Agendar
      </button>
      <button class="btn btn-primary btn-lg" :class="{ 'btn-full': s.loteOriginalEmEdicao }" @click="finalizarLote(false)">
        <i class="fas fa-check-double"></i> {{ editandoAgendado ? 'Salvar alterações' : s.loteOriginalEmEdicao ? 'Salvar Produção' : 'Produzir' }}
      </button>
    </div>

<!-- MELHORIA 3: Feedbacks flutuantes (+12 un) -->
<Teleport to="body">
  <div
    v-for="fb in feedbacks"
    :key="fb.id"
    class="feedback-float"
    :style="{ left: fb.x + 'px', top: fb.y + 'px' }"
  >{{ fb.text }}</div>
</Teleport>

<MenuAcoes
  :aberto="menuCabecalho"
  titulo="Produzir"
  :acoes="acoesCabecalho"
  @fechar="menuCabecalho = false"
  @escolher="escolherAcaoCabecalho"
/>

<!-- ── Painel de pesagem — somente leitura (componente compartilhado com Produções) ── -->
<PainelPesagem
  :aberto="painelPesagemAberto"
  :receitas="receitasPainel"
  :resumo="resumoPainel"
  :ingredientes="ingredientesParaPesar"
  :checklist="s.cozinhaChecklist"
    nota="Somente visualização — edite o lote na tela Produzir"
  @fechar="painelPesagemAberto = false"
/>

  <Teleport to="body">
    <div v-if="formaVista" class="qa-forma-overlay" @click.self="formaVista = null">
      <div class="qa-forma-visualizador" role="dialog" aria-modal="true" aria-label="Foto ampliada da forma">
        <button type="button" class="qa-forma-fechar" aria-label="Fechar imagem" @click="formaVista = null">
          <i class="fas fa-xmark"></i>
        </button>
        <img :src="formaVista.foto" :alt="'Foto da forma ' + formaVista.nome" />
      </div>
    </div>
  </Teleport>
</div>
</template>

<script setup>
import { resumoDoLote } from '../modules/etiquetasProducao.js'
import '../assets/checklist.css'
import { ref, computed, watch, nextTick, onMounted, inject } from 'vue'
import { carregarCatalogo } from '../modules/catalogoFormas.js'
import { useStore } from '../store.js'
import SubComposicao from '../components/SubComposicao.vue'
import TelaHeader from '../components/TelaHeader.vue'
import PainelPesagem from '../components/PainelPesagem.vue'
import MenuAcoes from '../components/MenuAcoes.vue'
import Stepper from '../components/ui/Stepper.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import { ordenarParaPesagem } from '../modules/ordemPesagem.js'
import { infoDoLote } from '../modules/loteInfo.js'
import { fmtQtd as fmtQ, getNowLocal, normalizar, dataHoraBR } from '../utils.js' // Corrected import
import { useConfirm } from '../composables/useConfirm.js'
import { listarPedidosCardapio, configGet } from '../db.js'
import { ehLotePedido } from '../modules/producaoPedidos.js'
import { pedidosCobertosPorProducao } from '../modules/pedidosProntos.js'
import { sincronizarProducaoAgendada } from '../services/producaoAgendada.js'
import { conferirEstoqueProducao, textoAvisoEstoque } from '../modules/estoqueProducao.js'

const s = useStore()
const confirm = useConfirm()

// Menu ⋯ do cabeçalho (ações que não cabem na linha do título em 360px)
const menuCabecalho = ref(false)
const acoesCabecalho = computed(() => [
  ...(ingredientesAgrupados.value.length
    ? [{ id: 'pesagem', rotulo: 'Painel de pesagem', icone: 'fas fa-scale-balanced' }] : []),
  { id: 'producoes', rotulo: 'Ver produções', icone: 'fas fa-clock-rotate-left' },
  ...(s.cozinhaLote.length && !s.loteOriginalEmEdicao
    ? [{ id: 'limpar', rotulo: 'Limpar lote', icone: 'fas fa-trash-alt', perigo: true }] : []),
])
function escolherAcaoCabecalho(id) {
  menuCabecalho.value = false
  if (id === 'pesagem') painelPesagemAberto.value = true
  else if (id === 'producoes') s.setTab('producao')
  else if (id === 'limpar') confirmarLimparLote()
}

// Descrição e valor da encomenda do lote que está sendo montado (rascunho fica no aparelho)
const CHAVE_INFO = 'cozinha_info_lote'
const lerInfo = () => { try { return JSON.parse(localStorage.getItem(CHAVE_INFO)) || {} } catch { return {} } }
const descricaoLote = ref(lerInfo().descricao_lote || 'Dia a Dia')
const valorEncomenda = ref(lerInfo().valor_encomenda || 0)
const pedidosAbertos = ref([])
const clientesPendentes = computed(() => [...new Set(pedidosAbertos.value
  .filter(p => p.status !== 'entregue' && p.status !== 'cancelado')
  .map(p => String(p.clienteNome || '').trim())
  .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')))
async function carregarClientesPendentes() {
  try { pedidosAbertos.value = await listarPedidosCardapio() } catch { pedidosAbertos.value = [] }
}
function adicionarCliente(nome) {
  const nomes = descricaoLote.value.split(',').map(x => x.trim()).filter(Boolean)
  if (!nomes.includes(nome)) nomes.push(nome)
  descricaoLote.value = nomes.join(', ')
}
onMounted(carregarClientesPendentes)
watch(() => s.dadosVersao, carregarClientesPendentes)
watch([descricaoLote, valorEncomenda], () => {
  try { localStorage.setItem(CHAVE_INFO, JSON.stringify({ descricao_lote: descricaoLote.value, valor_encomenda: valorEncomenda.value })) } catch { /* sem espaço: segue sem rascunho */ }
})
// Ao abrir um lote para corrigir, traz o que ele já tinha
const valorZeroExplicito = ref(false) // lote de cortesia: valor 0 digitado, não "sem valor"
watch(() => s.loteOriginalEmEdicao, (data, antes) => {
  if (!data && !antes) return
  const info = infoDoLote(s.producoes.filter(p => p.data_producao === data))
  descricaoLote.value = info.descricao_lote
  valorEncomenda.value = info.valor_encomenda ?? 0
  valorZeroExplicito.value = info.valor_encomenda === 0
}, { immediate: true })

// ── FAB ─────────────────────────────────────────────────────
const registerFab   = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const gridEl = ref(null)

function scrollParaGrid() {
  const main = document.querySelector('.main')
  if (main) main.scrollTo({ top: 0, behavior: 'smooth' })
}

const _fabConfig = { icon: 'fas fa-layer-group', label: 'Ir para receitas', action: scrollParaGrid }
function sincronizarFabCozinha() {
  if (s.tab === 'cozinha' && s.receitas.length) registerFab?.(_fabConfig, 'cozinha')
  else unregisterFab?.('cozinha')
}
onMounted(sincronizarFabCozinha)
watch(() => s.tab, sincronizarFabCozinha)
watch(() => s.receitas.length, sincronizarFabCozinha)

function novaReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'cozinha' })
}

const CATEGORIAS_ORDEM = ['Todas', 'No lote', 'Trufa', 'Cone', 'Barra', 'Brownie', 'Bolo', 'Ovo', 'Base', 'Presentes', 'Festa']
const catAtiva = ref('Trufa')
const chipsEl = ref(null)
const chipRefs = ref({})
const touchStartX = ref(0)
const touchStartY = ref(0)

// Categorias com chip/identidade própria: nelas o nome NÃO transforma a receita
// em "trufa" (ex.: "Caixa 6 trufas Tradicionais" é Presentes e não entra em Trufa).
// Receitas de categoria vazia/antiga (ex.: "Festa") ainda são reconhecidas pelo nome.
const CATEGORIAS_PROPRIAS = ['cone', 'barra', 'brownie', 'bolo', 'ovo', 'pascoa', 'base', 'presentes']
function ehTrufa(r) {
  const cat = normalizar(r.categoria)
  if (cat.includes('trufa')) return true
  if (CATEGORIAS_PROPRIAS.some(c => cat.includes(c))) return false
  return normalizar(r.nome).includes('trufa')
}

function ehFesta(r) {
  return normalizar(r.tamanho) === 'festa'
}

// Chips só das categorias que têm receita (a ordem é a de sempre):
// categoria zerada não vira chip, e sem receita nenhum chip aparece.
function temNaCategoria(c) {
  if (c === 'Todas') return s.receitas.length > 0
  if (c === 'No lote') return s.cozinhaLote.length > 0
  if (c === 'Festa') return s.receitas.some(r => ehTrufa(r) && ehFesta(r))
  if (c === 'Trufa') return s.receitas.some(r => ehTrufa(r) && !ehFesta(r))
  return s.receitas.some(r => r.categoria === c)
}
const categorias = computed(() => CATEGORIAS_ORDEM.filter(temNaCategoria))
// Categoria ativa que ficou vazia (ex.: primeira receita não é trufa):
// cai pra Todas em vez de mostrar grade vazia sem explicação.
watch(categorias, (cats) => {
  if (cats.length && !cats.includes(catAtiva.value)) catAtiva.value = 'Todas'
})

// Busca (ícone de lupa no cabeçalho)
const busca = ref('')
const buscaAberta = ref(false)

// Forma de cada receita (do catálogo); recarrega ao voltar para esta tela
const catalogo = ref([])
const formaVista = ref(null)
watch(() => s.tab, async () => { catalogo.value = await carregarCatalogo() }, { immediate: true })
const formaDe = (r) => r.forma_id ? catalogo.value.find(f => f.id === r.forma_id) : null
const buscaEl = ref(null)
function alternarBusca() {
  buscaAberta.value = !buscaAberta.value
  if (buscaAberta.value) nextTick(() => buscaEl.value?.focus())
  else busca.value = ''
}

const receitasFiltradas = computed(() => {
  const termo = normalizar(busca.value || '').trim()
  if (termo) {
    return s.receitas
      .filter(r => normalizar(r.nome).includes(termo))
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  }

  if (catAtiva.value === 'No lote') {
    return s.receitas
      .filter(r => qtdNoLote.value[r.uuid])
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  }

  if (catAtiva.value === 'Todas') {
    return [...s.receitas].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  }

  if (catAtiva.value === 'Festa') {
    return [...s.receitas]
      .filter(r => ehTrufa(r) && ehFesta(r))
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  }

  if (catAtiva.value === 'Trufa') {
    return [...s.receitas]
      .filter(r => ehTrufa(r) && !ehFesta(r))
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  }

  const base = s.receitas.filter(r => r.categoria === catAtiva.value)
  return [...base].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
})

// MELHORIA 2: Mapa reativo de quantidades no lote
const qtdNoLote = computed(() => {
  const map = {}
  s.cozinhaLote.forEach(item => { map[item.receita_id] = item.qtd_produzir })
  return map
})

// MELHORIA 3: Estado dos feedbacks flutuantes
const feedbacks = ref([])
let _feedbackId = 0

function setChipRef(el, categoria) {
  if (el) chipRefs.value[categoria] = el
  else delete chipRefs.value[categoria]
}

function scrollCategoriaAtiva() {
  const chipEl = chipRefs.value[catAtiva.value]
  if (!chipEl) return
  chipEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
}

function navegarCategoria(delta) {
  const idxAtual = categorias.value.indexOf(catAtiva.value)
  if (idxAtual === -1) return

  const proxIdx = Math.min(categorias.value.length - 1, Math.max(0, idxAtual + delta))
  if (proxIdx === idxAtual) return

  catAtiva.value = categorias.value[proxIdx]
  if (navigator.vibrate) navigator.vibrate(8)
}

function onTouchStart(e) {
  if (e.touches.length !== 1) return
  touchStartX.value = e.touches[0].clientX
  touchStartY.value = e.touches[0].clientY
}

function onTouchEnd(e) {
  if (!touchStartX.value && !touchStartY.value) return

  const touch = e.changedTouches?.[0]
  if (!touch) return

  const deltaX = touch.clientX - touchStartX.value
  const deltaY = touch.clientY - touchStartY.value
  const swipeHorizontal = Math.abs(deltaX) >= 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2

  if (swipeHorizontal) navegarCategoria(deltaX < 0 ? 1 : -1)
  resetTouch()
}

function resetTouch() {
  touchStartX.value = 0
  touchStartY.value = 0
}

function getPassoProducao(r) {
  if (ehTrufa(r)) {
    const peso = Number(r.peso_unitario || 0)
    if (peso >= 30) return 8 // Forma de 8 cavidades
    if (peso > 0) return 12  // Forma de 12 cavidades (19g ou menor — ex: tamanho "Festa")
  }
  return r.rendimento || 1
}

// ─── MELHORIA 3: Feedback visual (+N un) ─────────────────────────────────
function mostrarFeedback(r, e) {
  const el = e.target.closest('.qa-card')
  if (!el) return
  const rect = el.getBoundingClientRect()
  const passo = getPassoProducao(r)
  const texto = ehTrufa(r)
    ? '+1 Forma'
    : `+${passo} ${r.unidade_rendimento}`
  const id = _feedbackId++
  feedbacks.value.push({
    id,
    text: texto,
    x: rect.left + rect.width / 2,
    y: rect.top + 8
  })
  setTimeout(() => {
    feedbacks.value = feedbacks.value.filter(f => f.id !== id)
  }, 750)
}

// ─── Cards: toque soma um passo; controles de quantidade no próprio card ───
function qtdItem(r) { return qtdNoLote.value[r.uuid] || 0 }
function idxNoLote(r) { return s.cozinhaLote.findIndex(i => i.receita_id === r.uuid) }

function onCardClick(r, e) {
  adicionarAoLote(r)
  mostrarFeedback(r, e)
}

function aumentarPasso(r, e) {
  adicionarAoLote(r)
  if (e) mostrarFeedback(r, e)
  if (navigator.vibrate) navigator.vibrate(5)
}

// Diminui um passo (uma forma / um rendimento). Zera → sai do lote.
function diminuirPasso(r) {
  const idx = idxNoLote(r)
  if (idx >= 0) ajustarQtd(idx, -getPassoProducao(r))
  if (navigator.vibrate) navigator.vibrate(5)
}

// Ajuste fino: tira uma unidade por vez.
function diminuirUm(r) {
  const idx = idxNoLote(r)
  if (idx >= 0) ajustarQtd(idx, -1)
  if (navigator.vibrate) navigator.vibrate(5)
}

function editarQtdCard(r, valor) {
  const idx = idxNoLote(r)
  if (idx >= 0) atualizarQtdManual(idx, valor)
}

// Stepper do card: passo (−/+ forma) mantém feedback/vibrar e zerar sai do
// lote; número digitado vai cru pra edição manual (zero/inválido também sai).
let eventoCliqueStepper = null
function mudarQtdStepper(r, { origem, delta, texto }) {
  if (origem === 'digitado') editarQtdCard(r, texto)
  else if (delta < 0) diminuirPasso(r)
  else aumentarPasso(r, eventoCliqueStepper)
}

// Aparência do card por categoria
function catClasse(r) {
  if (ehTrufa(r)) return ehFesta(r) ? 'cat-festa' : 'cat-trufa'
  const c = normalizar(r.categoria)
  const k = ['cone', 'barra', 'brownie', 'bolo', 'ovo', 'base', 'presentes'].find(x => c.includes(x))
  return k ? `cat-${k}` : 'cat-outro'
}

const ICONES_CAT = {
  'cat-trufa': 'fa-circle', 'cat-festa': 'fa-champagne-glasses', 'cat-cone': 'fa-ice-cream',
  'cat-barra': 'fa-bars', 'cat-brownie': 'fa-cookie', 'cat-bolo': 'fa-cake-candles',
  'cat-ovo': 'fa-egg', 'cat-base': 'fa-blender', 'cat-presentes': 'fa-gift', 'cat-outro': 'fa-cookie-bite'
}
function iconeReceita(r) {
  if (r.eh_intermediaria) return 'fa-blender'
  if (r.eh_kit) return 'fa-gift'
  return ICONES_CAT[catClasse(r)] || 'fa-cookie-bite'
}

function rotuloPasso(r) {
  const passo = getPassoProducao(r)
  const un = r.unidade_rendimento || 'un'
  return ehTrufa(r) ? `+1 forma (${passo} ${un})` : `+${passo} ${un}`
}

// Resumo do lote (barra fixa)
const resumoLote = computed(() => ({
  peso: s.cozinhaLote.reduce((acc, i) => acc + (i.peso_total || 0), 0)
}))

function toggleItemProducao(item) {
  item.aberto = !item.aberto
}

async function handleDescartar() {
  const ok = await confirm.ask(
    'Descartar a correção deste lote? As quantidades montadas aqui são apagadas e o lote original continua como estava.',
    { title: 'Descartar correção', icon: 'fas fa-trash-alt', type: 'warning', confirmLabel: 'Descartar correção', cancelLabel: 'Continuar corrigindo' }
  )
  if (!ok) return
  limparLote()
  s.setTab('producao')
}

function toggleCheck(id) {
  s.cozinhaChecklist[id] = !s.cozinhaChecklist[id]
  s.salvarCozinhaLocal()
}

function adicionarAoLote(r) {
  const existente = s.cozinhaLote.find(item => item.receita_id === r.uuid)
  const passo = getPassoProducao(r)
  
  if (existente) {
    existente.qtd_produzir += passo
    existente.peso_total = existente.qtd_produzir * (existente.peso_unitario || 0)
  } else {
    s.cozinhaLote.push({
      receita_id: r.uuid,
      nome: r.nome,
      qtd_produzir: passo,
      rendimento_base: r.rendimento || 1,
      unidade: r.unidade_rendimento,
      peso_unitario: r.peso_unitario || 0,
      peso_total: passo * (r.peso_unitario || 0),
      eh_intermediaria: r.eh_intermediaria,
      ingredientes: r.ingredientes || [],
      presente: false,
      aberto: false
    })
  }
  s.salvarCozinhaLocal()
}

function togglePresenteItem(item) {
  item.presente = !item.presente
  s.salvarCozinhaLocal()
}

function ajustarQtd(idx, delta) {
  const item = s.cozinhaLote[idx]
  item.qtd_produzir = Math.max(0, item.qtd_produzir + delta)
  item.peso_total = item.qtd_produzir * (item.peso_unitario || 0)
  if (item.qtd_produzir === 0) s.cozinhaLote.splice(idx, 1)
  s.salvarCozinhaLocal()
}

function atualizarQtdManual(idx, valor) {
  const n = Number(String(valor).replace(',', '.'))
  if (isNaN(n) || n <= 0) {
    s.cozinhaLote.splice(idx, 1)
    s.salvarCozinhaLocal()
    return
  }
  const item = s.cozinhaLote[idx]
  item.qtd_produzir = n
  item.peso_total = n * (item.peso_unitario || 0)
  s.salvarCozinhaLocal()
}

// Quantos níveis de sub-receita abrir na lista de pesagem (receita dentro de receita dentro de...)
const PROFUNDIDADE_SUBRECEITAS = 6

/** Reordena a lista plana em profundidade (pai → filhos) usando paiChave. */
function ordenarEmArvore(lista) {
  const filhosPor = new Map()
  lista.forEach(x => {
    const k = x.paiChave || ''
    if (!filhosPor.has(k)) filhosPor.set(k, [])
    filhosPor.get(k).push(x)
  })
  const saida = []
  const visitar = (k) => (filhosPor.get(k) || []).forEach(x => { saida.push(x); visitar(x.chave) })
  visitar('')
  return saida
}

function calcularIngredientesItem(item) {
  const fator = item.qtd_produzir / (item.rendimento_base || 1);
  // Recria o objeto de receita mínimo para a função do store
  const pseudoRecipe = { 
    eh_intermediaria: item.eh_intermediaria, 
    ingredientes: item.ingredientes 
  };
  
  const mapa = s.getProductionIngredients(pseudoRecipe, fator, PROFUNDIDADE_SUBRECEITAS);
  return Object.values(mapa)
    .filter(ing => !ing.oculto)
    .map(ing => ({
      ...ing,
      total: ing.unidade === 'un' ? Math.ceil(ing.total - 0.001) : ing.total
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome));
}

function formasParaItem(item) {
  const r = s.receitas.find(rcp => rcp.uuid === item.receita_id)
  if (!r) return null
  const passo = getPassoProducao(r) || (r.rendimento || 1)
  if (!passo || passo <= 1) return null
  return Math.ceil((item.qtd_produzir || 0) / passo)
}

const ingredientesAgrupados = computed(() => {
  const acumulador = {};
  s.cozinhaLote.forEach(item => {
    const fator = item.qtd_produzir / (item.rendimento_base || 1);
    const pseudoRecipe = { 
      eh_intermediaria: item.eh_intermediaria, 
      ingredientes: item.ingredientes 
    };
    const prodIngredients = s.getProductionIngredients(pseudoRecipe, fator, PROFUNDIDADE_SUBRECEITAS);
    for (const key in prodIngredients) {
      const ing = prodIngredients[key];

      // Filtra insumos ocultos antes de acumular
      if (ing.oculto) continue;

      if (!acumulador[key]) {
        acumulador[key] = { 
          ...ing, 
          total: 0,
          subIngredientes: []
        };
      }
      acumulador[key].total += ing.total;

      // Agrupa sub-ingredientes para o consolidado da cozinha
      if (ing.subIngredientes?.length) {
        ing.subIngredientes.forEach(sub => {
          const existingSub = acumulador[key].subIngredientes.find(s => s.chave === sub.chave);
          if (existingSub) {
            existingSub.total += sub.total;
          } else {
            acumulador[key].subIngredientes.push({ ...sub });
          }
        });
      }
    }
  });

  return Object.values(acumulador).map(ing => {
    if (ing.unidade === 'un') {
      ing.total = Math.ceil(ing.total - 0.001);
    }
    ing.subIngredientes = ordenarEmArvore(ing.subIngredientes);
    return ing;
  }).sort((a, b) => a.nome.localeCompare(b.nome));
});

// ── Ordem de pesagem: chocolates → recheios (A–Z) → demais insumos (A–Z) ──
const ingredientesParaPesar = computed(() => ordenarParaPesagem(ingredientesAgrupados.value))

const painelPesagemAberto = ref(false)
const totalPesarAberto = ref(false)

// Progresso da pesagem (barra na lista) e receitas mostradas no painel
const pesadosCount = computed(() => ingredientesParaPesar.value.filter(i => s.cozinhaChecklist[i.id]).length)
const pesadosPct = computed(() => ingredientesParaPesar.value.length
  ? Math.round((pesadosCount.value / ingredientesParaPesar.value.length) * 100) : 0)
const resumoPainel = computed(() => resumoDoLote(s.cozinhaLote, s.receitas))
const receitasPainel = computed(() => s.cozinhaLote.map(item => ({
  id: item.receita_id,
  nome: item.nome,
  qtd: item.qtd_produzir,
  formas: formasParaItem(item) || ''
})))
const produtosNecessariosLote = computed(() => {
  const mapa = {}
  s.cozinhaLote.forEach(item => {
    const fator = item.qtd_produzir / (item.rendimento_base || 1)
    s.expandirIngredientes(item.ingredientes, fator, mapa)
  })
  return Object.values(mapa)
})

// Lote aberto por "Editar produção" que ainda estava A PRODUZIR: salvar só atualiza o lote,
// ele continua agendado (sem baixar estoque e sem marcar pedidos como prontos).
const editandoAgendado = computed(() => !!s.loteOriginalEmEdicao
  && s.producoes.some(p => p.data_producao === s.loteOriginalEmEdicao && p.agendado))

async function finalizarLote(apenasAgendar = false, isPresente = false) {
  const eraAgendado = editandoAgendado.value // lido antes de substituir o lote antigo
  if (eraAgendado) apenasAgendar = true
  // MELHORIA 5: Resumo detalhado antes de confirmar
  const linhas = s.cozinhaLote.map(item => `• ${item.qtd_produzir} ${item.unidade}  —  ${item.nome}`)
  const totalItens = s.cozinhaLote.reduce((acc, item) => acc + item.qtd_produzir, 0)
  let resumo = linhas.join('\n') + `\n\nTotal: ${totalItens} unidades`
  // C5: falta/vencido avisa ANTES de concluir, mas nunca trava — confirmar
  // produz do mesmo jeito e o déficit fica registrado. Editando lote já
  // baixado, o que o lote antigo devolve conta como estoque disponível.
  if (!apenasAgendar) {
    let produtosConferencia = s.produtos
    if (s.loteOriginalEmEdicao && !eraAgendado) {
      const devolve = {}
      for (const p of s.producoes.filter(x => x.data_producao === s.loteOriginalEmEdicao && !x.agendado && x.estoque_baixado !== false)) {
        const r = s.receitas.find(x => x.uuid === p.receita_id)
        const fator = (Number(p.quantidade_produzida || p.quantidade || 0)) / (Number(p.rendimento_base) || Number(r?.rendimento) || 1)
        s.expandirIngredientes(p.ingredientes_snapshot || r?.ingredientes || [], fator, devolve)
      }
      produtosConferencia = s.produtos.map(p => devolve[p.uuid]
        ? { ...p, estoque_atual: (Number(p.estoque_atual) || 0) + devolve[p.uuid].total }
        : p)
    }
    const aviso = textoAvisoEstoque(conferirEstoqueProducao(produtosNecessariosLote.value, produtosConferencia))
    if (aviso) resumo += `\n\n⚠️ Confira o estoque:\n${aviso}`
  }

  const titulo = eraAgendado
    ? 'Salvar alterações da produção?'
    : apenasAgendar
    ? `Agendar ${s.cozinhaLote.length} receita(s) na agenda?`
    : isPresente
      ? `Registrar produção de presente?`
      : `Registrar ${s.cozinhaLote.length} receita(s)?`

  const ok = await confirm.ask(
    resumo,
    {
      title: titulo,
      icon: apenasAgendar ? 'fas fa-calendar-plus' : isPresente ? 'fas fa-gift' : 'fas fa-check-double',
      confirmLabel: eraAgendado ? 'Salvar' : apenasAgendar ? 'Agendar' : isPresente ? 'Presentear' : 'Registrar',
      type: 'primary'
    }
  )
  if (!ok) return

  const loteAntigo = s.loteOriginalEmEdicao
    ? s.producoes.filter(p => p.data_producao === s.loteOriginalEmEdicao)
    : []
  const infoPedidos = loteAntigo.find(p => p.info_pedidos)?.info_pedidos
  const semReceitaAntigo = [...new Set(loteAntigo.flatMap(p => p.sem_receita || []))]
  // C6: corrigir um lote não reescreve o snapshot com preços de hoje.
  const snapshotAntigo = new Map(loteAntigo.map(p => [p.receita_id, p]))

  // Se é uma edição de lote existente, mantém a data original para não sumir do histórico
  const data = s.loteOriginalEmEdicao || getNowLocal()
  const tudoPresente = isPresente || (s.cozinhaLote.length > 0 && s.cozinhaLote.every(item => item.presente))
  const producoes = s.cozinhaLote.map(item => {
    const presente = isPresente || !!item.presente
    const antigo = snapshotAntigo.get(item.receita_id)
    return ({
    uuid: crypto.randomUUID(),
    receita_id: item.receita_id,
    receita_nome: item.nome,
    quantidade_produzida: item.qtd_produzir,
    // rendimento da receita no momento da produção — necessário pra estornar o estoque na escala certa
    rendimento_base: item.rendimento_base || 1,
    unidade_rendimento: item.unidade,
    eh_intermediaria: item.eh_intermediaria,
    agendado: apenasAgendar,
    estoque_baixado: !apenasAgendar,
    data_producao: data,
    data_inicio: data,
    data_fim: '',
    tempo_real_min: 0,
    ingredientes_snapshot: JSON.parse(JSON.stringify(item.ingredientes)),
    custo_unitario_snapshot: antigo?.custo_unitario_snapshot ?? (function() {
      const r = s.receitas.find(rec => rec.uuid === item.receita_id)
      if (!r) return 0
      return s.getCustoProducaoReceita(r, item.qtd_produzir) / (item.qtd_produzir || 1)
    })(),
    preco_unitario_snapshot: antigo?.preco_unitario_snapshot ?? (s.receitas.find(rec => rec.uuid === item.receita_id)?.preco_sugerido || 0),
    custo_snapshot_version: antigo?.custo_snapshot_version ?? 2,
    presente,
    gerar_financeiro: !presente,
    origem: presente ? 'bete' : undefined,
    descricao_lote: descricaoLote.value.trim(),
    // Cortesia/presente = 0 de verdade; sem valor informado = null (a tela
    // de Produções calcula o automático). Não confundir os dois (C20).
    valor_encomenda: tudoPresente ? 0
      : Number(valorEncomenda.value) > 0 ? Number(valorEncomenda.value)
      : valorZeroExplicito.value ? 0 : null,
    ...(infoPedidos ? { info_pedidos: { ...infoPedidos } } : {}),
    ...(semReceitaAntigo.length ? { sem_receita: semReceitaAntigo } : {}),
  })})
  try {
    // C4: lote + baixa (e devolução do lote antigo, na edição) numa
    // transação só — falha no meio não deixa lote parcial nem baixa órfã.
    await s.registrarLoteComBaixa(producoes, produtosNecessariosLote.value, {
      loteAnterior: s.loteOriginalEmEdicao || null,
      baixar: !apenasAgendar,
    })
  } catch (err) {
    console.error('Não deu para registrar o lote:', err)
    s.notify('Não deu para registrar a produção. Nada foi alterado — confira e tente de novo.', 'error')
    return
  }

  if (!apenasAgendar) {
    // Faltando item sem receita, os pedidos não viram "prontos" (C17).
    if (semReceitaAntigo.length) {
      s.notify(`Falta item sem receita (${semReceitaAntigo.join(', ')}): os pedidos não foram marcados como prontos.`, 'warning', 6000)
    } else {
      await s.marcarLoteProducaoConcluido(data)
    }
    // Produção feita fora do lote dos pedidos: oferece marcar como prontos os pedidos que ela cobre
    if (!isPresente && !ehLotePedido(data)) await oferecerMarcarProntos(producoes, data)
  }

  limparLote()
  s.notify(eraAgendado ? 'Produção atualizada. Continua em "A produzir".' : apenasAgendar ? 'Lote agendado!' : isPresente ? 'Presente registrado!' : 'Lote registrado.')
  s.producaoVisao = apenasAgendar ? 'pendentes' : 'historico'
  s.setTab('producao')
}

// Depois de produzir na Cozinha, pergunta se os pedidos agendados que essa produção cobre já estão prontos.
async function oferecerMarcarProntos(itens, dataLote) {
  try {
    const cobertos = pedidosCobertosPorProducao(itens, await listarPedidosCardapio(), s.receitas, await configGet('producao_ajustes', {}) || {})
    if (!cobertos.length) return
    const diaBR = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' }) }
    const resumo = cobertos.map(g => `• ${diaBR(g.data)}: ${g.pedidos.length} ${g.pedidos.length === 1 ? 'pedido' : 'pedidos'}`).join('\n')
    const ok = await confirm.ask(`Esta produção cobre pedidos agendados:\n${resumo}\n\nMarcar como prontos?`, {
      title: 'Pedidos prontos', icon: 'fas fa-circle-check', confirmLabel: 'Marcar como prontos', type: 'primary'
    })
    if (!ok) return
    const n = await s.marcarPedidosComoProntos(cobertos.flatMap(g => g.pedidos.map(p => p.uuid)), dataLote)
    // O lote "a produzir" desses pedidos deixa de existir: já foi feito
    await sincronizarProducaoAgendada(s, cobertos.map(g => g.data), { silencioso: true })
    s.notify(n === 1 ? '1 pedido pronto. Veja em Pedidos, filtro Prontos.' : `${n} pedidos prontos. Veja em Pedidos, filtro Prontos.`)
  } catch (err) {
    console.error('Não deu para marcar pedidos como prontos:', err)
  }
}

async function confirmarLimparLote() {
  const n = s.cozinhaLote.length
  if (!n) return
  const ok = await confirm.ask(
    `Limpar o lote com ${n} ${n === 1 ? 'item' : 'itens'}? As quantidades montadas são apagadas.`,
    { title: 'Limpar lote', icon: 'fas fa-trash-alt', type: 'warning', confirmLabel: 'Limpar lote', cancelLabel: 'Manter lote' }
  )
  if (!ok) return
  limparLote()
}

function limparLote() {
  s.cozinhaLote = []
  s.cozinhaChecklist = {}
  s.loteOriginalEmEdicao = null
  descricaoLote.value = 'Dia a Dia'
  valorEncomenda.value = 0
  valorZeroExplicito.value = false
  s.salvarCozinhaLocal()
}

watch(catAtiva, () => {
  nextTick(scrollCategoriaAtiva)
}, { immediate: true })
</script>

<style scoped>
/* ── Layout normal da tela de cozinha (agora aba principal) ── */
.tab-cozinha    { display:flex; flex-direction:column; }
.cozinha-body   { flex:1; }

/* Reserva espaço para a barra de ações fixa não cobrir o fim do conteúdo */
.cozinha-body--acao-fixa { padding-bottom: calc(220px + env(safe-area-inset-bottom)); }

/* Barra de ações do lote — fixa no rodapé, acima da AppNav inferior,
   sempre visível (mesmo padrão usado na tela de Etiquetas). Evita que
   o usuário precise rolar até o fim para Agendar/Presentear/Produzir. */
.cozinha-actions-fixa {
  position: fixed;
  left: 0; right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  max-width: 430px; margin: 0 auto;
  padding: 10px 16px;
  background: var(--surface);
  border-top: 1px solid var(--border);
  box-shadow: 0 -6px 18px rgba(95,45,47,.08);
  z-index: calc(var(--z-header) + 1);
}
.cozinha-actions-fixa--grid { display: grid; grid-template-columns: 1fr 1.7fr; gap: 10px; }
/* Resumo do lote no topo da barra fixa (abre o painel de pesagem) */
.cz-resumo { grid-column: 1 / -1; display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; margin:0 0 10px; padding:2px 2px 8px; background:none; border:none; border-bottom:1px solid var(--border); text-align:left; cursor:pointer; font-family:var(--font); -webkit-tap-highlight-color:transparent; }
.cz-resumo-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
.cz-resumo-txt strong { font-size:var(--fs-lg); font-weight:800; color:var(--brown-dark); }
.cz-resumo-txt small { font-size: var(--fs-sm); font-weight:600; color:var(--muted); }
.cz-resumo-link { flex:none; display:inline-flex; align-items:center; gap:6px; font-size: var(--fs-sm); font-weight:800; color:var(--gold-dark); }
.cz-resumo-link i { font-size: var(--fs-sm); }
.cozinha-presente-btn { flex-direction: column; gap: 2px; padding: 10px 12px; }
.cozinha-presente-btn small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }

/* ── Filtro de receitas no modal ── */


/* ── Grid de adição rápida ── */
.quick-add-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; padding:14px 14px 18px; border-bottom:1px solid var(--border); }

.qa-card { --tint:var(--gold-bg); --cor:var(--gold-dark);
  position:relative; display:flex; flex-direction:column; gap:8px; padding:10px;
  background:var(--surface); border:1px solid var(--border); border-radius:var(--r-lg);
  cursor:pointer; user-select:none; -webkit-touch-callout:none; touch-action:manipulation;
  transition:border-color var(--t), background var(--t), transform var(--t); }
.qa-card:active { transform:scale(.98); }
.qa-card:focus-visible { outline:2px solid var(--gold-dark); outline-offset:2px; }
.qa-card--inlote { border-color:var(--gold-dark); background:var(--gold-bg); }

.qa-card.cat-trufa, .qa-card.cat-festa { --tint:var(--purple-bg); --cor:var(--purple); }
.qa-card.cat-cone      { --tint:var(--teal-bg);   --cor:var(--teal); }
.qa-card.cat-barra     { --tint:var(--green-bg);  --cor:var(--green); }
.qa-card.cat-brownie   { --tint:var(--orange-bg); --cor:var(--orange); }
.qa-card.cat-bolo      { --tint:var(--gold-bg);   --cor:var(--gold-dark); }
.qa-card.cat-ovo       { --tint:var(--blue-bg);   --cor:var(--blue); }
.qa-card.cat-base      { --tint:var(--cream-deep); --cor:var(--brown-mid); }
.qa-card.cat-presentes { --tint:var(--red-bg);    --cor:var(--red); }

/* Imagem do produto em formato panorâmico para manter os cards compactos. */
.qa-top  { position:relative; width:100%; aspect-ratio:16 / 10; min-width:0; overflow:hidden; border-radius:var(--r-md); background:var(--tint); }
.qa-ico  { width:100%; height:100%; border-radius:inherit; background:var(--tint); color:var(--cor); display:flex; align-items:center; justify-content:center; font-size:var(--fs-7xl); }
.qa-card--inlote .qa-ico { background:var(--surface); }
.qa-passo { position:absolute; top:8px; left:8px; max-width:calc(100% - 16px); min-width:0; padding:5px 9px; border:1px solid rgba(255,255,255,.8); border-radius:var(--r-full); background:rgba(255,255,255,.94); color:var(--cor); box-shadow:var(--shadow-sm); font-size: var(--fs-sm); font-weight:800; line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.qa-card--inlote .qa-passo { background:rgba(255,255,255,.96); }

/* Nome inteiro: quebra entre palavras, sem clamp/reticências. */
.qa-name { font-size:var(--fs-md); font-weight:800; line-height:1.25; min-height:1.25em; color:var(--brown); overflow-wrap:break-word; word-break:normal; hyphens:none; }

/* Adicionar (ainda fora do lote): mesma altura do controle de quantidade */
.qa-add  { display:flex; flex:0 0 44px; align-items:center; justify-content:center; gap:6px; height:44px; min-height:44px; box-sizing:border-box; border:1.5px dashed var(--border2); border-radius:var(--r-full); font-size: var(--fs-sm); font-weight:800; color:var(--cor); }
.qa-add i { font-size: var(--fs-sm); }

/* Controle de quantidade dentro do card */
.qa-ctrl    { display:flex; flex-direction:column; gap:8px; cursor:default; }
/* Ajuste fino: largura total do card, fácil de tocar */
.qa-fine { display:flex; align-items:center; justify-content:center; gap:6px; width:100%; height:38px; border:1px dashed var(--border2); border-radius:var(--r-full); background:transparent; color:var(--muted); font-size: var(--fs-sm); font-weight:700; cursor:pointer; -webkit-tap-highlight-color:transparent; }
.qa-fine i { font-size: var(--fs-sm); }
.qa-fine:active { background:var(--red-bg); color:var(--red); border-color:var(--red-dim); }
.qa-vazio { grid-column:1 / -1; }

.cz-busca { margin:0 0 8px; }

/* ── Plano / itens do lote ── */
.plan-group    { margin-bottom:8px; border:1px solid var(--border); border-radius:var(--r-md); overflow:hidden; background:var(--surface); }
.planned-items { display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.plan-row      { display:flex; align-items:stretch; }
.plan-row .plan-card { flex:1; min-width:0; border:0; border-radius:0; }
.plan-gift     { flex:0 0 98px; display:grid; place-content:center; gap:3px; border:0; border-left:1px solid var(--border); background:var(--surface); color:var(--muted); font-size: var(--fs-sm); font-weight:700; cursor:pointer; }
.plan-gift i   { font-size:var(--fs-lg); }
.plan-gift--ativo { color:var(--red); background:var(--red-bg); }
.plan-card     { cursor:pointer; background:var(--surface); border:1px solid var(--border); border-radius:var(--r-md); padding:10px 12px; display:flex; justify-content:space-between; align-items:center; }
.plan-details  { background:var(--bg); padding:8px 12px; border-top:1px solid var(--border); }
.plan-ing-row  { padding:4px 0; border-bottom:1px solid rgba(0,0,0,.05); }
.plan-ing-row:last-child { border-bottom:none; }
.plan-ing-info { display:flex; justify-content:space-between; font-size:var(--fs-md); }
.plan-ing-nome { color:var(--brown-mid); font-weight:600; }
.insumo-tipo-ico { color:var(--gold-dark); font-size:.78em; }
.plan-ing-qtd  { font-family:var(--mono); font-weight:700; color:var(--brown); }
.plan-name     { font-weight:700; font-size:var(--fs-md); color:var(--brown); }
.plan-sub      { font-size: var(--fs-sm); color:var(--muted); }

.batch-content  { padding:16px; }

/* ── Controle de quantidade ── */

/* ── Checklist (pesagem — variante sem transição, exclusiva desta tela) ── */


/* ── Feedback flutuante (+N un) ── */
.feedback-float { position:fixed; transform:translateX(-50%); background:var(--brown-dark); color:var(--surface); font-size: var(--fs-sm); font-weight:800; padding:4px 10px; border-radius:var(--r-xl); pointer-events:none; z-index:var(--z-critical); animation:floatUp .75s ease forwards; white-space:nowrap; }

/* ── Animações ── */
@keyframes floatUp {
  0%   { opacity:1; transform:translateX(-50%) translateY(0); }
  100% { opacity:0; transform:translateX(-50%) translateY(-40px); }
}

./* ── Animação de pulso para item em edição ── */
.is-pulsing {
  animation: pulse-edit 1.2s infinite ease-in-out;
  border-color: var(--gold) !important;
  background: var(--gold-bg) !important;
  z-index: 5;
}
@keyframes pulse-edit {
  0% { transform: scale(1); }
  50% { transform: scale(1.03); }
  100% { transform: scale(1); }
}


/* Aviso de edição */
.edit-mode-notice { background: var(--gold-bg); border-bottom: 1px solid var(--gold-light); padding: 8px 12px 8px 16px; display: flex; align-items: center; gap: 10px; font-size: var(--fs-sm); color: var(--brown-mid); }
.edit-mode-notice i { color: var(--gold-dark); }
.btn-discard-banner { margin-left: auto; background: var(--red-bg); color: var(--red); border: 1px solid var(--red-dim); padding: 4px 10px; border-radius: var(--r-sm); font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; transition: all var(--t); }
.btn-discard-banner:active { background: var(--red); color: var(--surface); transform: scale(0.95); }

/* ── Estimativa de tempo ── */
.cz-identificar { margin-top: 16px; padding: 16px; background: var(--surface); border: 1.5px solid var(--border); border-radius: var(--r-md); }
.tempo-estimado-bar {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-top: 16px;
  padding: 12px 14px;
  background: var(--blue-bg); border: 1px solid var(--blue-border);
  border-radius: var(--r-md);
}
.teb-left { display: flex; align-items: center; gap: 10px; }
.teb-left i { color: var(--blue); font-size: var(--fs-md); flex-shrink: 0; }
.teb-titulo { font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark); }
.teb-sub { font-size: var(--fs-sm); color: var(--muted); margin-top: 1px; }
.teb-valor {
  font-size: var(--fs-2xl); font-weight: 800;
  font-family: var(--mono); color: var(--blue);
  flex-shrink: 0;
}

.pz-titulo--abrir { display: flex; align-items: center; gap: 10px; background: none; border: 0; font: inherit; text-align: left; cursor: pointer; padding: 0; min-height: 48px; }
.pz-titulo-txt { flex: 1; min-width: 0; }
.pz-seta { color: var(--muted); font-size: var(--fs-sm); }
</style>

<style scoped>

/* ── Total para pesar (lista com checks) ─────────────────── */
.pz-head   { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
.pz-titulo { display:flex; align-items:center; gap:10px; min-width:0; }
.pz-titulo h3 { margin:0; font-size:var(--fs-xl); font-weight:800; color:var(--brown-dark); line-height:1.2; }
.pz-titulo p  { margin:1px 0 0; font-size: var(--fs-sm); font-weight:600; color:var(--muted); }
.pz-titulo-ico { flex:none; width:38px; height:38px; border-radius:var(--r-md); background:var(--gold-bg); color:var(--gold-dark); display:flex; align-items:center; justify-content:center; }
.pz-expandir { flex:none; display:inline-flex; align-items:center; gap:6px; height:36px; padding:0 12px; border:1.5px solid var(--border2); border-radius:var(--r-full); background:var(--surface); color:var(--brown-mid); font-family:var(--font); font-size: var(--fs-sm); font-weight:800; cursor:pointer; -webkit-tap-highlight-color:transparent; }
.pz-expandir i { font-size: var(--fs-sm); }
.pz-expandir:active { background:var(--cream-deep); }

.pz-prog     { margin-bottom:12px; }
.pz-prog-txt { display:flex; justify-content:space-between; align-items:center; font-size: var(--fs-sm); font-weight:600; color:var(--muted); margin-bottom:6px; }
.pz-prog-txt b { color:var(--brown-dark); font-weight:800; }
.pz-prog-ok  { color:var(--green); font-weight:800; display:inline-flex; align-items:center; gap:5px; }
.pz-bar      { height:6px; border-radius:var(--r-s); background:var(--cream-deep); overflow:hidden; }
.pz-bar span { display:block; height:100%; border-radius:var(--r-s); background:var(--green); transition:width .25s ease; }

.pz-lista { display:flex; flex-direction:column; gap:8px; }
.pz-item  { display:flex; align-items:flex-start; gap:12px; padding:12px 14px; min-height:60px; background:var(--bg); border:1px solid var(--border); border-radius:var(--r-md); cursor:pointer; user-select:none; -webkit-tap-highlight-color:transparent; transition:opacity var(--t), background var(--t), border-color var(--t); }
.pz-item:active { background:var(--cream-deep); }
.pz-item:focus-visible { outline:2px solid var(--gold-dark); outline-offset:2px; }
.pz-check { flex:none; width:30px; height:30px; border-radius:50%; border:2px solid var(--border2); background:var(--surface); color:transparent; display:flex; align-items:center; justify-content:center; font-size: var(--fs-sm); transition:all var(--t); }
.pz-corpo { flex:1; min-width:0; }
.pz-linha { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:30px; }
.pz-nome  { min-width:0; font-size:var(--fs-xl); font-weight:700; line-height:1.25; color:var(--brown); overflow-wrap:break-word; }
.pz-nome-ico { font-size: var(--fs-sm); margin-right:6px; color:var(--gold-dark); opacity:.85; }
.pz-qtd   { flex:none; display:inline-flex; align-items:baseline; gap:4px; font-family:var(--mono); font-variant-numeric:tabular-nums; }
.pz-qtd b { font-size:var(--fs-3xl); font-weight:800; color:var(--brown-dark); }
.pz-qtd small { font-size: var(--fs-sm); font-weight:700; color:var(--muted); }
.pz-sub   { margin-top:8px; padding-left:10px; border-left:2px solid var(--border); }
.pz-sub :deep(.c-brown) { display:none; }
.pz-sub :deep(.plan-sub-item) { font-size: var(--fs-sm); }

.pz-item--feito { opacity:.55; background:var(--surface); }
.pz-item--feito .pz-check { background:var(--green); border-color:var(--green); color:var(--surface); }
.pz-item--feito .pz-nome  { text-decoration:line-through; color:var(--muted); }

.qa-foto { display:block; width:100%; height:100%; object-fit:cover; border-radius:inherit; }
.qa-forma { align-self: flex-start; max-width: 100%; min-height: 32px; margin-top: -4px; padding: 4px 10px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--surface); color: var(--brown-mid); font-size: var(--fs-sm); font-weight: 800; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; cursor: pointer; }
.qa-forma--sem-foto { cursor: default; opacity: .8; }
.qa-forma-overlay { position:fixed; inset:0; z-index:var(--z-modal); display:flex; align-items:center; justify-content:center; padding:20px; background:rgba(43,21,22,.58); }
.qa-forma-visualizador { position:relative; display:flex; align-items:center; justify-content:center; max-width:92vw; max-height:86vh; padding:10px; border-radius:var(--r-xl); background:var(--surface); box-shadow:var(--shadow-md); }
.qa-forma-visualizador img { display:block; width:auto; height:auto; max-width:calc(92vw - 20px); max-height:calc(86vh - 20px); object-fit:contain; border-radius:var(--r-md); }
.qa-forma-fechar { position:absolute; top:14px; right:14px; display:flex; align-items:center; justify-content:center; width:38px; height:38px; border:1px solid var(--border); border-radius:50%; background:rgba(255,255,255,.94); color:var(--brown-mid); box-shadow:var(--shadow-sm); font-size:var(--fs-xl); cursor:pointer; }
.cz-nomes-rapidos { display:flex; flex-wrap:wrap; gap:7px; margin-top:8px; }
.cz-nomes-rapidos button { min-height:40px; padding:0 13px; border:1px solid #d9c3c0; border-radius:var(--r-full); background:var(--surface); color:var(--brown); font:inherit; font-size:var(--fs-md); cursor:pointer; }
.cz-nomes-rapidos button:focus-visible { outline:3px solid rgba(164,62,94,.4); outline-offset:2px; }
/* resumo quebra em vez de cortar (regra do cabeçalho em 360px) */
.tab-cozinha .tab-actions .btn-icon { min-width: 38px; min-height: 38px; padding: 8px; }
</style>
