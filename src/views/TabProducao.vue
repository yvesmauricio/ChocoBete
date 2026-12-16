<template>
  <div>
    <div class="tab-hdr">
      <div class="tab-hdr-top">
        <h2 class="tab-title"><i class="fas fa-industry"></i> Produção</h2>
        <div class="tab-actions">
          <button class="btn btn-primary btn-sm" @click="s.setTab('cozinha')"><i class="fas fa-plus"></i> Nova produção</button>
        </div>
      </div>
    </div>

    <div v-if="s.loading" class="loading-box">
      <div class="spinner spinner-sm"></div>
    </div>

    <template v-else>
      <div class="pd-view-switch" role="tablist" aria-label="Visualização das produções">
        <button type="button" role="tab" :aria-selected="visualizacao === 'pendentes'" :class="{ ativo: visualizacao === 'pendentes' }" @click="visualizacao = 'pendentes'">
          A produzir <span>{{ gruposAgendados.length }}</span>
        </button>
        <button type="button" role="tab" :aria-selected="visualizacao === 'historico'" :class="{ ativo: visualizacao === 'historico' }" @click="visualizacao = 'historico'">
          Histórico <span>{{ gruposFeitos.length }}</span>
        </button>
      </div>

      <button v-if="visualizacao === 'pendentes' && lotesHoje.length" type="button" class="pd-dia-banner" @click="abrirResumoHoje">
        <span><b>Hoje tem {{ lotesHoje.length }} {{ lotesHoje.length === 1 ? 'lote' : 'lotes' }}</b><small>Ver o dia, somar insumos e escolher o que produzir</small></span>
        <i class="fas fa-chevron-right" aria-hidden="true"></i>
      </button>
      <label v-if="visualizacao === 'historico' && gruposFeitos.length" class="search-wrap pd-feitos-busca">
        <i class="fas fa-search search-icon"></i>
        <input v-model="busca" class="search-input" type="search" placeholder="Buscar por nome ou receita" aria-label="Buscar produção no histórico" />
      </label>
      <div v-if="gruposExibidos.length" class="production-groups">
        <template v-for="grupo in gruposExibidos" :key="grupo.id">
        <div class="production-card"
          :class="{ 'card-agendado': grupo.agendado, 'card-feito': !grupo.agendado, 'card-locked': s.loteOriginalEmEdicao === grupo.id }">

          <!-- Cabeçalho do lote -->
          <SwipeRow v-if="s.loteOriginalEmEdicao !== grupo.id" :row-id="'lote-' + grupo.id" :titulo="tituloGrupo(grupo)" class="lote-swipe">
            <div class="lote-card-content">
            <div class="lote-hdr-row">
              <div class="lote-hdr" @click="toggleGrupo(grupo.id)">
                <div class="lote-info">
                  <div class="lote-titulo">{{ tituloGrupo(grupo) }}</div>
                  <div v-if="grupo.agendado" class="lote-meta lote-meta--apoio">{{ apoioGrupo(grupo) }}</div>
                  <div v-else class="lote-meta lote-meta--apoio">{{ apoioGrupo(grupo) }} · {{ resumoItensGrupo(grupo) }}</div>
                </div>
                <span v-if="grupo.agendado" class="lbadge" :class="grupoAtrasado(grupo) ? 'lbadge-warning' : 'lbadge-scheduled'">{{ grupoAtrasado(grupo) ? 'Atrasado' : 'A produzir' }}</span>
                <span v-else class="lbadge lbadge-done"><i class="fas fa-check" aria-hidden="true"></i> Produzido</span>
              </div>
            </div>
            <div v-if="grupo.agendado" class="pd-receitas-chips">
              <span v-for="receita in receitasResumoGrupo(grupo)" :key="receita.nome + receita.unidade" class="pd-receita-chip"><b>{{ receita.qtd }}</b> {{ receita.nome }}</span>
            </div>
            <div v-if="grupo.agendado" class="pd-card-actions">
              <button type="button" class="btn btn-primary pd-produzir" @click="abrirResumoLote(grupo)">Ver dia</button>
            </div>
            <button v-if="grupo.agendado" type="button" class="pd-concluir" @click="marcarGrupoProduzido(grupo)">
              <i class="fas fa-check-circle" aria-hidden="true"></i> Já foi produzida
            </button>
            </div>

            <template #actions>
              <button class="swipe-btn edit" @click="abrirModalEdicaoLote(grupo)">
                <i class="fas fa-calendar-alt"></i>
                <span>Alterar data</span>
              </button>
              <button class="swipe-btn edit" @click="abrirModalInfoLote(grupo)">
                <i class="fas fa-pen-to-square"></i>
                <span>Editar nome</span>
              </button>
              <button v-if="!grupo.agendado && !String(grupo.id).includes('T08:07:07')" class="swipe-btn edit" @click="marcarGrupoPendente(grupo)">
                <i class="fas fa-rotate-left"></i>
                <span>Voltar para A produzir</span>
              </button>
              <button v-if="grupo.agendado && !grupoTemPresenteParcial(grupo)" class="swipe-btn gift" @click="togglePresenteLote(grupo)">
                <i :class="isGrupoPresente(grupo) ? 'fas fa-rotate-left' : 'fas fa-gift'"></i>
                <span>{{ isGrupoPresente(grupo) ? 'Reverter presente do lote' : 'Presentear lote inteiro' }}</span>
              </button>
              <button class="swipe-btn print" @click="irParaEtiquetas(agruparPorSabor(grupo.itens || []))">
                <i class="fas fa-tags"></i>
                <span>Etiquetas</span>
              </button>
              <button class="swipe-btn print" @click="imprimirProducao(grupo.itens || [])">
                <i class="fas fa-clipboard-list"></i>
                <span>Etiquetas da produção</span>
              </button>
              <button class="swipe-btn del" @click="excluirGrupo(grupo)">
                <i class="fas fa-trash"></i>
                <span>Excluir lote</span>
              </button>
            </template>
          </SwipeRow>

          <!-- Lote travado (em edição em Produzir): sem swipe, só status + retomar -->
          <div v-if="s.loteOriginalEmEdicao === grupo.id" class="lote-hdr-row">
            <div class="lote-hdr" @click="toggleGrupo(grupo.id)">
              <div class="lote-info">
                <div class="lote-titulo">{{ tituloGrupo(grupo) }}</div>
                <div class="lote-meta lote-meta--apoio">{{ apoioGrupo(grupo) }}</div>
                <div class="lote-meta">
                  <span class="lbadge lbadge-scheduled"><i class="fas fa-pencil"></i> Em edição na Cozinha</span>
                </div>
              </div>
            </div>
            <div class="lote-acts" @click.stop>
              <button class="btn btn-primary pd-produzir" @click="continuarEdicao" title="Continuar edição">
                Continuar
              </button>
              <button class="btn btn-secondary pd-cancelar-edicao" @click="cancelarEdicao" title="Cancelar edição">
                Cancelar edição
              </button>
            </div>
          </div>

          <!-- Itens do lote -->
          <div v-if="isGrupoAberto(grupo.id)" class="lote-body">
            <template v-if="s.loteOriginalEmEdicao !== grupo.id">
              <SwipeRow v-for="p in grupo.itens" :key="p.uuid || p.id" :row-id="'item-' + (p.uuid || p.id)" :titulo="limpar(p.nome_receita || p.receita_nome)" class="item-swipe">
                <div class="item-linha">
                  <div class="item-icon" :class="p.eh_intermediaria ? 'ic-blue' : 'ic-gold'">
                    <i :class="p.eh_intermediaria ? 'fas fa-blender' : 'fas fa-cookie-bite'"></i>
                  </div>
                  <div class="item-info">
                    <span class="item-nome">{{ limpar(p.nome_receita || p.receita_nome) }}</span>
                  </div>
                  <div class="item-qtd" v-if="!itemEditando || itemEditando !== (p.uuid || p.id)">
                    {{ p.quantidade_produzida || p.quantidade }} <small>{{ p.unidade_rendimento || 'un' }}</small>
                  </div>
                  <!-- Edição inline de quantidade -->
                  <div v-else class="item-edit-inline" @click.stop>
                    <input type="number" class="item-qty-input" v-model.number="editQtd"
                      inputmode="decimal" @keyup.enter="salvarEdicaoItem(p)" @blur="cancelarEdicaoItem" />
                    <button class="item-edit-ok" @mousedown.prevent="salvarEdicaoItem(p)">
                      <i class="fas fa-check"></i>
                    </button>
                  </div>
                </div>
                <template #actions>
                  <button class="swipe-btn edit" @click="iniciarEdicaoItem(p)">
                    <i class="fas fa-pencil"></i>
                    <span>Editar</span>
                  </button>
                  <button class="swipe-btn print" @click="imprimirEtiqueta(p)">
                    <i class="fas fa-tag"></i>
                    <span>Etiqueta</span>
                  </button>
                  <button class="swipe-btn print" @click="imprimirProducao([p])">
                    <i class="fas fa-clipboard-list"></i>
                    <span>Etiqueta da produção</span>
                  </button>
                  <button class="swipe-btn gift" @click="togglePresenteItem(p)">
                    <i :class="isItemPresente(p) ? 'fas fa-rotate-left' : 'fas fa-gift'"></i>
                    <span>{{ isItemPresente(p) ? 'Desfazer presente' : 'Marcar como presente' }}</span>
                  </button>
                  <button class="swipe-btn del" @click="estornar(p)">
                    <i class="fas fa-trash"></i>
                    <span>Excluir</span>
                  </button>
                </template>
              </SwipeRow>
            </template>
            <template v-else>
              <div v-for="p in grupo.itens" :key="p.uuid || p.id" class="item-linha">
                <div class="item-icon" :class="p.eh_intermediaria ? 'ic-blue' : 'ic-gold'">
                  <i :class="p.eh_intermediaria ? 'fas fa-blender' : 'fas fa-cookie-bite'"></i>
                </div>
                <div class="item-info">
                  <span class="item-nome">{{ limpar(p.nome_receita || p.receita_nome) }}</span>
                </div>
                <div class="item-qtd">
                  {{ p.quantidade_produzida || p.quantidade }} <small>{{ p.unidade_rendimento || 'un' }}</small>
                </div>
              </div>
            </template>
          </div>
        </div>
        </template>
      </div>
      <div v-else class="empty">
        <i :class="visualizacao === 'pendentes' ? 'fas fa-industry' : 'fas fa-box-archive'"></i>
        <h3>{{ visualizacao === 'pendentes' ? 'Nenhum lote a produzir' : busca ? 'Nenhum resultado no histórico' : 'Nenhuma produção no histórico' }}</h3>
        <button v-if="visualizacao === 'pendentes'" class="btn btn-primary mt-12" @click="s.setTab('cozinha')"><i class="fas fa-plus"></i> Iniciar Lote</button>
      </div>
    </template>

    <!-- ─── Modal Editar Datas do Lote ──────────────────────── -->
    <BaseModal v-if="currentModal === 'edicao-lote'" title="Editar Lote" @close="fecharModal">
      <div class="form-section">
        <div class="form-section-label"><i class="fas fa-fingerprint"></i> Data de registro</div>
        <div class="fg">
          <label class="label">Quando o lote foi feito</label>
          <input v-model="formEdicaoLote.data_producao" type="datetime-local" class="input" />
          <div class="hint"><i class="fas fa-info-circle"></i> Altere se o lote foi registrado no dia errado.</div>
        </div>
      </div>

      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Cancelar</button>
        <button class="btn btn-primary" @click="salvarEdicaoLote">
          <i v-if="saving" class="fas fa-spinner fa-spin"></i>
          <span v-else>Salvar</span>
        </button>
      </template>
    </BaseModal>

    <BaseModal v-if="currentModal === 'info-lote'" title="Editar nome do lote" @close="fecharModal">
      <div class="form-section">
        <div class="form-section-label"><i class="fas fa-pen-to-square"></i> Identificação</div>
        <div class="fg">
          <label class="label" for="pd-desc">Nome do lote</label>
          <input id="pd-desc" v-model="formInfo.descricao_lote" type="text" class="input" maxlength="120" placeholder="Ex.: Encomenda da Maria, aniversário" />
        </div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Cancelar</button>
        <button class="btn btn-primary" @click="salvarInfo">Salvar</button>
      </template>
    </BaseModal>

    <!-- Modal: Detalhamento de Custo por Item -->
    <BaseModal v-if="currentModal === 'detalhe-custo'" title="Detalhamento de Custo" @close="fecharModal">
      <div class="form-section">
        <div v-if="detalheItem">
          <div class="form-section-label">{{ limpar(detalheItem.nome_receita || detalheItem.receita_nome) }}</div>
          <div class="fg">
            <label class="label">Quantidade</label>
            <div>{{ detalheItem.quantidade_produzida || detalheItem.quantidade }} {{ detalheItem.unidade_rendimento || 'un' }}</div>
          </div>
          <div class="form-section-label">Ingredientes</div>
          <div class="tabela-wrap">
          <table class="tabela">
            <thead>
              <tr><th>Insumo</th><th class="cen">Qtd</th><th class="cen">Un</th><th class="num">Preço unit.</th><th class="num">Custo</th></tr>
            </thead>
            <tbody>
              <tr v-for="ing in detalheBreakdown.ingredientes" :key="ing.id">
                <td>{{ ing.nome }}</td>
                <td class="cen">{{ fmtQ(ing.total, ing.unidade) }}</td>
                <td class="cen">{{ ing.unidade }}</td>
                <td class="num">{{ R$(ing.unitPrice || 0) }}</td>
                <td class="num">{{ R$(ing.cost || 0) }}</td>
              </tr>
              <tr class="total">
                <td colspan="4" style="text-align:right">Mão-de-obra</td>
                <td class="num">{{ R$(detalheBreakdown.maoDeObra || 0) }}</td>
              </tr>
              <tr class="total">
                <td colspan="4" style="text-align:right">Total estimado</td>
                <td class="num">{{ R$(detalheBreakdown.total || 0) }}</td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>
        <div v-else class="cen">Nenhum item selecionado.</div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Fechar</button>
      </template>
    </BaseModal>

    <DiaProducao
      :aberto="diaProducaoAberto"
      :lotes="lotesResumo"
      :data-texto="diaResumoTexto"
      @fechar="fecharResumoDia"
      @produzir="abrirLoteDoDia"
      @nova-producao="abrirNovaProducao"
    />

  </div>
</template>

<script setup>
import '../assets/checklist.css'
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { useStore } from '../store.js';
import { R$, dataHoraBR, fmtQtd as fmtQ, getNowLocal, normalizar, textoEtiquetaReceita, limparApenasSabor } from '../utils.js'; // Corrected import
import BaseModal from '../components/BaseModal.vue'
import AppListRow from '../components/AppListRow.vue'
import SwipeRow from '../components/SwipeRow.vue'
import { useSwipe } from '../composables/useSwipe.js'
import { useModalStack } from '../composables/useModalStack.js'
import { infoDoLote, descricaoAutomatica } from '../modules/loteInfo.js'
import { diaSeguinte } from '../modules/producaoPedidos.js'
import DiaProducao from '../components/DiaProducao.vue'
import { useConfirm } from '../composables/useConfirm.js'
import { useListFilter } from '../composables/useListFilter.js'
import { imprimirEtiquetasProducao } from '../composables/useEtiquetasProducao.js'

const s = useStore()
const { closeAll } = useSwipe()
const { modal: currentModal, abrirModal, fecharModal } = useModalStack()
const confirm = useConfirm()
const diaProducaoAberto = ref(false)
const visualizacao = computed({
  get: () => s.producaoVisao,
  set: (valor) => { s.producaoVisao = valor }
})
const hojeIso = getNowLocal().slice(0, 10)
const hojeTexto = new Date(hojeIso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const lotesHoje = computed(() => gruposProducao.value
  .filter(grupo => grupo.agendado && String(grupo.data || '').slice(0, 10) === hojeIso)
  .map(grupo => ({ ...grupo, titulo: tituloGrupo(grupo) })))
const lotesResumoAtivos = ref(null)
const diaResumoTexto = ref(hojeTexto)
const lotesResumo = computed(() => lotesResumoAtivos.value || lotesHoje.value)

function abrirResumoHoje() {
  lotesResumoAtivos.value = null
  diaResumoTexto.value = hojeTexto
  diaProducaoAberto.value = true
}

function abrirResumoLote(grupo) {
  const iso = String(grupo.data || '').slice(0, 10)
  lotesResumoAtivos.value = gruposAgendados.value
    .filter(lote => String(lote.data || '').slice(0, 10) === iso)
    .map(lote => ({ ...lote, titulo: tituloGrupo(lote) }))
  diaResumoTexto.value = iso
    ? new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    : hojeTexto
  diaProducaoAberto.value = true
}

function fecharResumoDia() {
  diaProducaoAberto.value = false
  lotesResumoAtivos.value = null
}

function abrirNovaProducao() {
  fecharResumoDia()
  s.setTab('cozinha')
}

function abrirLoteDoDia(grupo) {
  fecharResumoDia()
  handleRetomar(grupo)
}

const formEdicaoLote = reactive({ data_producao_original: '', data_producao: '' })

const detalheItem = ref(null)
const detalheBreakdown = ref({ ingredientes: [], maoDeObra: 0, total: 0 })

function abrirDetalheCusto(p) {
  detalheItem.value = p
  detalheBreakdown.value = calcularBreakdown(p)
  abrirModal('detalhe-custo')
}

function calcularBreakdown(p) {
  const receita = s.receitas.find(r => r.uuid === p.receita_id) || (p.receita_snapshot && p.receita_snapshot)
  const qtd = Number(p.quantidade_produzida || p.quantidade || 0)
  if (!receita || qtd <= 0) return { ingredientes: [], maoDeObra: 0, total: 0 }

  const rendimento = Number(receita.rendimento || 1) || 1
  const fator = qtd / rendimento
  const pseudoRecipe = { ingredientes: p.ingredientes_snapshot || receita.ingredientes || [] }
  const mapa = s.getProductionIngredients(pseudoRecipe, fator)

  const ingredientes = []
  let custoInsumos = 0

  for (const key in mapa) {
    const entry = mapa[key]
    if (entry.tipo === 'produto') {
      const prod = s.produtos.find(x => x.uuid === entry.id)
      const unitPrice = prod ? s.getPrecoUnitarioInsumo(prod) : 0
      const cost = unitPrice * (entry.total || 0)
      ingredientes.push({ id: entry.id, nome: entry.nome, total: entry.total, unidade: entry.unidade, unitPrice, cost })
      custoInsumos += cost
      if (entry.subIngredientes?.length) {
        entry.subIngredientes.forEach(sub => {
          const prod2 = s.produtos.find(x => x.uuid === sub.id)
          const up = prod2 ? s.getPrecoUnitarioInsumo(prod2) : 0
          const c = up * (sub.total || 0)
          ingredientes.push({ id: sub.id, nome: sub.nome, total: sub.total, unidade: sub.unidade, unitPrice: up, cost: c })
          custoInsumos += c
        })
      }
    } else if (entry.tipo === 'receita') {
      // sub-recipe: its direct subIngredientes already provided
      entry.subIngredientes.forEach(sub => {
        const prod2 = s.produtos.find(x => x.uuid === sub.id)
        const up = prod2 ? s.getPrecoUnitarioInsumo(prod2) : 0
        const c = up * (sub.total || 0)
        ingredientes.push({ id: sub.id, nome: sub.nome, total: sub.total, unidade: sub.unidade, unitPrice: up, cost: c })
        custoInsumos += c
      })
    }
  }

  // Mão-de-obra
  const maoDeObra = s.getCustoMaoDeObra(receita) * fator

  const total = custoInsumos + (maoDeObra || 0)
  return { ingredientes, maoDeObra, total }
}

// Converte ISO UTC para string datetime-local (YYYY-MM-DDTHH:MM) no fuso local
function isoParaLocal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso.slice(0, 16)
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
         'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

// Converte string datetime-local (YYYY-MM-DDTHH:MM, horário local) para ISO UTC
function localParaISO(local) {
  if (!local) return ''
  return new Date(local).toISOString()
}
const saving = ref(false)

const gruposAbertos = ref({})

// Busca aplicada à seção de lotes feitos; os agendados seguem sempre visíveis.
const { busca, listaFiltrada } = useListFilter(
  computed(() => s.producoes.map(p => ({
    ...p,
    // a busca acha pelo sabor ou pela descrição do lote
    nome: `${p.nome_receita || p.receita_nome} ${p.descricao_lote || ''}`
  }))),
  {},
  'Todas'
)

watch(busca, (val) => s.producaoBusca = val)

// ── Computados ────────────────────────────────────────────────
const listaPeriodo = computed(() => s.producoes
  .filter(p => !!p.data_producao)
  .sort((a, b) => (b.data_producao || '').localeCompare(a.data_producao || '')))

// O nome digitado permanece; lotes sem nome usam o resumo automático.
function automatico(itens) {
  const presente = itens.every(i => i.gerar_financeiro === false)
  return {
    descricao_lote: descricaoAutomatica(itens, s.receitas),
    valor_encomenda: presente ? 0 : Math.round(itens.reduce((t, i) => t + getVendaProducao(i), 0) * 100) / 100,
  }
}
function identificacao(itens) {
  const digitado = infoDoLote(itens), auto = automatico(itens)
  return {
    descricao_lote: digitado.descricao_lote || auto.descricao_lote,
    valor_encomenda: digitado.valor_encomenda || auto.valor_encomenda,
  }
}

const gruposProducao = computed(() => {
  const mapa = new Map()

  for (const item of listaPeriodo.value) {
    const key = item.data_producao || 'sem-data'
    if (!mapa.has(key)) {
      mapa.set(key, {
        id: key,
        data: item.data_producao,
        itens: [],
        custoTotal: 0,
        vendaTotal: 0,
        quantidadeTotalNum: 0,
        unidadeResumo: item.unidade_rendimento || 'un',
        temBase: false,
        temFinal: false,
      })
    }

    const grupo = mapa.get(key)
    grupo.itens.push(item)
    grupo.custoTotal += getCustoProducao(item)
    grupo.vendaTotal += getVendaProducao(item) // Isso pode ser ajustado para usar o preço de venda do snapshot se houver
    grupo.quantidadeTotalNum += Number(item.quantidade_produzida || item.quantidade || 0)
    grupo.agendado = grupo.agendado || Boolean(item.agendado)
    if (item.eh_intermediaria) grupo.temBase = true
    else grupo.temFinal = true
  }

  return Array.from(mapa.values()).map(grupo => ({
    ...grupo,
    ...identificacao(grupo.itens),
    lucroTotal: grupo.vendaTotal - grupo.custoTotal,
    quantidadeTotal: `${fmtQ(grupo.quantidadeTotalNum, grupo.unidadeResumo)} total`
  })).sort((a, b) => {
    if (a.agendado !== b.agendado) return a.agendado ? -1 : 1
    return a.agendado
      ? String(b.data || '').localeCompare(String(a.data || ''))
      : String(b.data || '').localeCompare(String(a.data || ''))
  })
})

const gruposAgendados = computed(() => gruposProducao.value.filter(g => g.agendado))
const gruposFeitos = computed(() => gruposProducao.value.filter(g => !g.agendado))
const gruposFeitosFiltrados = computed(() => {
  const datasEncontradas = new Set(listaFiltrada.value.map(p => p.data_producao))
  return gruposFeitos.value.filter(g => !busca.value.trim() || datasEncontradas.has(g.id))
})
const gruposExibidos = computed(() => visualizacao.value === 'pendentes' ? gruposAgendados.value : gruposFeitosFiltrados.value)

function toggleGrupo(id) {
  gruposAbertos.value[id] = !gruposAbertos.value[id]
}

function tituloGrupo(grupo) {
  const pedidoAutomatico = String(grupo.data || '').includes('T08:07:07')
  if (pedidoAutomatico) {
    const entrega = diaSeguinte(String(grupo.data || '').slice(0, 10))
    const d = entrega ? new Date(entrega + 'T12:00:00') : null
    return d ? `Entrega ${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}` : 'A produzir'
  }
  return grupo.descricao_lote || dataHoraBR(grupo.data)
}

function apoioGrupo(grupo) {
  const pedidoAutomatico = String(grupo.data || '').includes('T08:07:07')
  if (pedidoAutomatico) return grupo.descricao_lote || 'Pedido'
  const iso = String(grupo.data || '').slice(0, 10)
  const dia = iso ? new Date(`${iso}T12:00:00`) : null
  if (!dia || Number.isNaN(dia.getTime())) return ''
  const hoje = getNowLocal().slice(0, 10)
  if (grupo.agendado && iso === hoje) return `Hoje, ${dia.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'numeric' })}`
  return dia.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'numeric' })
}

function receitasResumoGrupo(grupo) {
  const mapa = new Map()
  for (const item of grupo.itens || []) {
    const nome = limpar(item.nome_receita || item.receita_nome)
    const unidade = item.unidade_rendimento || 'un'
    const chave = `${nome}|${unidade}`
    mapa.set(chave, { nome, unidade, qtd: (mapa.get(chave)?.qtd || 0) + Number(item.quantidade_produzida || item.quantidade || 0) })
  }
  return [...mapa.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    .map(item => ({ ...item, qtd: `${fmtQ(item.qtd)}${item.unidade && item.unidade !== 'un' ? ` ${item.unidade}` : ''}` }))
}

function resumoItensGrupo(grupo) {
  return receitasResumoGrupo(grupo).map(item => `${item.qtd} ${item.nome}`).join(', ')
}

function grupoAtrasado(grupo) {
  return !!grupo.agendado && String(grupo.data || '').slice(0, 10) < hojeIso
}

function isGrupoAberto(id) {
  if (busca.value.trim().length > 1) return true
  return gruposAbertos.value[id] ?? false
}

/**
 * Custo de uma produção histórica.
 * Usa snapshot salvo no registro (imune a reajustes futuros de preços).
 * Fallback dinâmico para registros antigos sem snapshot.
 */
function getCustoProducao(p) {
  const qtd = p.quantidade_produzida || p.quantidade || 0
  if (p.custo_snapshot_version >= 2 && p.custo_unitario_snapshot != null) return p.custo_unitario_snapshot * qtd

  // Fallback para registros antigos sem snapshot confiável.
  const r = s.receitas.find(rec => rec.uuid === p.receita_id)
  return r ? s.getCustoProducaoReceita(r, qtd) : 0
}

function getVendaProducao(p) {
  const qtd = p.quantidade_produzida || p.quantidade || 0
  if (p.preco_unitario_snapshot != null) return p.preco_unitario_snapshot * qtd

  const r = s.receitas.find(rec => rec.uuid === p.receita_id)
  return r ? (r.preco_sugerido || 0) * qtd : 0
}

function limpar(n) {
  return String(n || '').replace(/\s*[-–]\s*(base|final|intermediária|intermediaria)\s*$/i, '').replace(/\s*\(.*?\)\s*$/i, '').trim()
}

function getTextoEtiqueta(p) {
  const receita = s.receitas.find(rec => rec.uuid === p.receita_id)
  if (receita) return textoEtiquetaReceita(receita)
  // Fallback quando a receita original foi excluída: usa o nome salvo na produção
  return limparApenasSabor(p.nome_receita || p.receita_nome)
}

function agruparPorSabor(itens) {
  const mapa = new Map()
  for (const item of itens) {
    const texto = getTextoEtiqueta(item)
    const qtd = Number(item.quantidade_produzida || item.quantidade || 0)
    if (!texto || qtd <= 0) continue
    mapa.set(texto, (mapa.get(texto) || 0) + qtd)
  }
  return [...mapa.entries()].map(([texto, qtd]) => ({ texto, qtd }))
}

async function irParaEtiquetas(lista) {
  if (!lista.length) {
    s.notify('Nao ha etiquetas validas para gerar', 'error')
    return
  }
  const ok = await confirm.ask(
    `Ir para a tela de Etiquetas com ${lista.length} sabor${lista.length > 1 ? 'es' : ''} selecionado${lista.length > 1 ? 's' : ''}? Você sairá da tela Produções.`,
    { title: 'Imprimir Etiquetas', icon: 'fas fa-tags', confirmLabel: 'Ir para Etiquetas' }
  )
  if (!ok) return
  s.etiquetasPreSelecao = lista
  s.setTab('etiquetas')
}

// Etiqueta de CONTROLE da produção: trufa = 1 por forma (só o sabor); demais = sabor + quantidade.
async function imprimirProducao(itens) {
  closeAll()
  await imprimirEtiquetasProducao(s, confirm, itens)
}

async function imprimirEtiqueta(p) {
  await irParaEtiquetas(agruparPorSabor([p]))
}

async function estornar(p) {
  closeAll()
  const nome = limpar(p.nome_receita || p.receita_nome)
  const ok = await confirm.ask(
    `Deseja cancelar a produção de "${nome}"? O registro será removido do histórico.`,
    { title: 'Cancelar Produção', icon: 'fas fa-rotate-left', confirmLabel: 'Sim, cancelar' }
  )
  if (!ok) return
  const id = p.uuid || p.id
  if (!id) return s.notify('Erro: identificador não encontrado', 'error')
  await s.estornarProducao(id)
}

async function excluirGrupo(grupo) {
  const ok = await confirm.ask(`Deseja excluir o lote "${tituloGrupo(grupo)}"? Os insumos baixados serão devolvidos ao estoque.`, {
    title: 'Excluir lote', icon: 'fas fa-trash', confirmLabel: 'Excluir', type: 'warning'
  })
  if (ok) await s.estornarLotePorData(grupo.id)
}

async function handleRetomar(grupo) {
  if (String(grupo.id).includes('T08:07:07') && !grupo.agendado) {
    s.notify('Para liberar os pedidos, cancele e estorne o lote completo.', 'error')
    return
  }
  if (!grupo.agendado) {
    const ok = await confirm.ask(
      `Este lote foi finalizado em ${dataHoraBR(grupo.data)}. Deseja abri-lo na tela Produzir para correções? O estoque será recomposto e re-calculado apenas quando você finalizar a nova versão.`,
      { title: 'Corrigir Lote Realizado', icon: 'fas fa-wrench', confirmLabel: 'Abrir para correção', type: 'warning' }
    )
    if (!ok) return
  }
  s.retomarLoteNaCozinha(grupo.id)
}

async function marcarGrupoProduzido(grupo) {
  const ok = await confirm.ask(
    `Mover "${tituloGrupo(grupo)}" para o Histórico? O estoque não será alterado. Deixe sem marcar os lotes que ainda serão produzidos, como as encomendas para o dia 21.`,
    { title: 'Marcar como produzida', icon: 'fas fa-check-circle', confirmLabel: 'Mover para Histórico', type: 'primary' }
  )
  if (!ok) return

  try {
    const atualizado = await s.marcarLoteProducaoConcluido(grupo.id)
    if (atualizado) {
      visualizacao.value = 'historico'
      s.notify('Lote movido para o Histórico. O estoque não foi alterado.')
    }
  } catch (error) {
    console.error('Erro ao concluir lote agendado:', error)
    s.notify('Não foi possível atualizar o lote.', 'error')
  }
}

async function marcarGrupoPendente(grupo) {
  const ok = await confirm.ask(
    `Voltar "${tituloGrupo(grupo)}" para A produzir? Isso altera somente o status do lote; o estoque não será modificado.`,
    { title: 'Reabrir lote', icon: 'fas fa-rotate-left', confirmLabel: 'Voltar para A produzir', type: 'warning' }
  )
  if (!ok) return

  try {
    const atualizado = await s.marcarLoteProducaoPendente(grupo.id)
    if (atualizado) {
      visualizacao.value = 'pendentes'
      s.notify('Lote voltou para A produzir. O estoque não foi alterado.')
    }
  } catch (error) {
    console.error('Erro ao reabrir lote:', error)
    s.notify('Não foi possível reabrir o lote.', 'error')
  }
}

function isItemPresente(item) {
  return item.presente === true || (item.gerar_financeiro === false && item.origem === 'bete')
}

function grupoTemPresenteParcial(grupo) {
  const itens = grupo.itens || []
  return !itens.every(isItemPresente) && !itens.every(item => item.gerar_financeiro !== false)
}

function isGrupoPresente(grupo) {
  return Array.isArray(grupo.itens) && grupo.itens.length > 0 && grupo.itens.every(isItemPresente)
}

async function togglePresenteItem(item) {
  const presente = !isItemPresente(item)
  const ok = await confirm.ask(
    presente
      ? `Marcar somente "${limpar(item.nome_receita || item.receita_nome)}" como presente? O item não contará como produção financeira.`
      : `Desfazer o presente de "${limpar(item.nome_receita || item.receita_nome)}"?`,
    { title: presente ? 'Marcar item como presente' : 'Desfazer presente', icon: presente ? 'fas fa-gift' : 'fas fa-rotate-left', confirmLabel: presente ? 'Marcar presente' : 'Desfazer', type: presente ? 'primary' : 'secondary' }
  )
  if (!ok) return

  try {
    const atualizado = await s.atualizarPresenteProducao(item.uuid || item.id, presente)
    if (atualizado) s.notify(presente ? 'Item marcado como presente.' : 'Presente desfeito para este item.')
  } catch (error) {
    console.error('Erro ao atualizar presente do item:', error)
    s.notify('Não foi possível atualizar o item.', 'error')
  }
}

async function togglePresenteLote(grupo) {
  if (!grupo.agendado) return

  const marcado = isGrupoPresente(grupo)
  const mensagem = marcado
    ? `Deseja reverter o presente de todos os itens deste lote? O histórico financeiro voltará a contar como produção comum.`
    : `Deseja marcar todos os itens deste lote como presente? O estoque continuará a ser baixado, mas eles não serão registrados como financeiros.`

  const ok = await confirm.ask(mensagem, {
    title: marcado ? 'Reverter presente do lote' : 'Presentear lote inteiro',
    icon: marcado ? 'fas fa-rotate-left' : 'fas fa-gift',
    confirmLabel: marcado ? 'Reverter' : 'Presentear',
    type: marcado ? 'secondary' : 'primary'
  })
  if (!ok) return

  await s.atualizarLoteFinanceiro(grupo.id, marcado ? true : false)
  s.notify(marcado ? 'Lote revertido para produção normal.' : 'Lote marcado como produção de presente.')
}

// Lote já está travado em edição: só volta pra Produzir, sem perguntar de novo
function continuarEdicao() {
  s.setTab('cozinha')
}

async function cancelarEdicao() {
  const ok = await confirm.ask(
    'Cancelar a edição deste lote? As alterações feitas na tela Produzir que ainda não foram salvas serão perdidas, e o lote volta ao estado original.',
    { title: 'Cancelar Edição', icon: 'fas fa-xmark', confirmLabel: 'Cancelar edição', type: 'warning' }
  )
  if (!ok) return
  s.cancelarEdicaoLote()
}

function abrirModalEdicaoLote(grupo) {
  formEdicaoLote.data_producao_original = grupo.data || ''
  formEdicaoLote.data_producao = isoParaLocal(grupo.data)
  abrirModal('edicao-lote')
}

const formInfo = reactive({ data: '', descricao_lote: '', valor_encomenda: 0 })

function abrirModalInfoLote(grupo) {
  // lê do lote inteiro: a busca pode estar mostrando só parte dos itens
  Object.assign(formInfo, { data: grupo.data, ...identificacao(s.producoes.filter(p => p.data_producao === grupo.data)) })
  abrirModal('info-lote')
}

async function salvarInfo() {
  const descricao = formInfo.descricao_lote.trim()
  // Preserva valor_encomenda nos registros sem colocá-lo na edição da tela.
  await s.salvarInfoLote(formInfo.data, { descricao_lote: descricao })
  fecharModal()
}

// ── Edição inline de item ──────────────────────────────────────────────────
const itemEditando = ref(null)
const editQtd = ref(0)

function iniciarEdicaoItem(p) {
  closeAll()
  itemEditando.value = p.uuid || p.id
  editQtd.value = p.quantidade_produzida || p.quantidade || 0
}

function cancelarEdicaoItem() {
  itemEditando.value = null
}

async function salvarEdicaoItem(p) {
  if (editQtd.value <= 0) return
  await s.editarItemProducao(p.uuid || p.id, { quantidade_produzida: editQtd.value })
  itemEditando.value = null
}

// ── Edição de datas (atualizada para aceitar salvar sem fim) ───────────────
async function salvarEdicaoLote() {
  saving.value = true
  try {
    const dados = { data_producao_nova: formEdicaoLote.data_producao ? localParaISO(formEdicaoLote.data_producao) : undefined }
    await s.atualizarLoteProducao(formEdicaoLote.data_producao_original, dados)
    fecharModal()
  } finally { saving.value = false }
}

onMounted(() => {
  busca.value = s.producaoBusca
  s.carregarProducoes(0)
})
</script>

<style scoped>
/* Identificação do lote */
.pd-lote-desc { font-weight: 600; overflow-wrap: anywhere; white-space: normal; }
.pd-lote-enc { font-size: .82rem; }

/* ── Navegação mensal (mesmo padrão do cal-header em TabPainel) ── */
.cal-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 8px;
}
.cal-nav { width: 44px; height: 44px; border: none; background: transparent; color: var(--brown-mid); font-size: 1rem; border-radius: var(--r-md); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.cal-nav:active { background: var(--gold-bg); }
.cal-nav:disabled { opacity: .35; pointer-events: none; }
.cal-titulo {
  font-size: .82rem; font-weight: 700; color: var(--brown-dark);
  text-transform: capitalize;
}
.mes-nav-producao { padding: 0 16px; margin-bottom: 0; }
.mes-nav-producao-titulo { font-size: 1.05rem; text-transform: none; display: inline-block; }
.mes-nav-producao-titulo::first-letter { text-transform: uppercase; }

/* ── Cards de lote (nova UI) ── */
.production-groups { display: flex; flex-direction: column; gap: 8px; padding: 4px 0 12px; }
.pd-view-switch { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin: 8px 16px 10px; padding: 4px; background: var(--cream); border: 1px solid var(--border); border-radius: 12px; }
.pd-view-switch button { min-height: 42px; display: flex; justify-content: center; align-items: center; gap: 8px; border: 0; border-radius: 9px; background: transparent; color: var(--muted); font: 700 .86rem var(--font-body, sans-serif); cursor: pointer; }
.pd-view-switch button.ativo { background: var(--surface); color: var(--brown-dark); box-shadow: var(--shadow-sm); }
.pd-view-switch button span { min-width: 22px; padding: 2px 6px; border-radius: 99px; background: var(--bg); font-size: .75rem; text-align: center; }
.production-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; margin: 0 16px; overflow: hidden; box-shadow: var(--shadow-sm); }
.card-agendado { border-color: var(--border); }
.card-feito { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: var(--shadow-sm); margin: 0 16px; }
.lote-card-content { display: grid; gap: 10px; padding: 14px; }
.lote-hdr-row { width: 100%; }
.lote-hdr { align-items: center; padding: 0; gap: 8px; }
.lote-hdr:active { background: transparent; }
.lote-info { min-width: 0; }
.lote-titulo { font: 700 1rem/1.3 var(--font-body, sans-serif); white-space: normal; }
.lote-meta--apoio { color: var(--muted); font-size: .78rem; line-height: 1.4; }
.lbadge-scheduled { background: var(--cream); border: 0; color: var(--brown-dark); font-size: .72rem; padding: 5px 9px; }
.lbadge-warning { background: var(--orange-bg); border: 0; color: var(--orange); font-size: .72rem; padding: 5px 9px; }
.pd-receitas-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pd-receita-chip { background: var(--cream); color: var(--brown-mid); border-radius: 10px; padding: 5px 9px; font-size: .74rem; }
.pd-receita-chip b { font-weight: 800; }
.pd-card-actions { display: flex; gap: 8px; }
.pd-card-actions .btn { min-height: 44px; border-radius: 14px; }
.pd-produzir { flex: 1; }
.pd-cancelar-edicao { min-width: 82px; }
.pd-concluir { justify-self: start; display: inline-flex; align-items: center; gap: 7px; min-height: 34px; padding: 0 6px; border: 0; background: transparent; color: var(--muted); font: 600 .78rem var(--font-body, sans-serif); cursor: pointer; }
.pd-concluir:active { color: var(--green, #3b7d58); }
.card-feito .lote-card-content { padding: 12px 14px; gap: 0; }
.card-feito .lote-titulo { font: 700 1rem/1.3 var(--font-body, sans-serif); }
.card-feito .lote-meta--apoio { font-size: .78rem; margin-top: 3px; }
.pd-section-title { margin: 14px 16px 0; font: 400 22px var(--font-display, Georgia, serif); color: var(--brown-dark); }
.pd-feitos-busca { margin: 8px 16px 0; }

/* Cabeçalho do lote */
.lote-hdr-row { display:flex; align-items:center; width:100%; }
.lote-hdr { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 0; cursor: pointer; user-select: none; }
.lote-hdr:active { background:transparent; }

/* SwipeRow do cabeçalho do lote: remove o "cartão dentro do cartão",
   já que .production-card já fornece a borda/sombra externas */
:deep(.lote-swipe.swipe-wrap) {
  margin:0 !important; border:none !important; border-radius:0 !important;
  box-shadow:none !important; background:transparent !important;
}
.lote-dot { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; margin-top: 1px; }
.dot-done      { background:var(--green); }
.dot-running   { background:var(--blue); animation:pulse-dot 1s infinite; }
.dot-scheduled { background:var(--gold-dark); }
.dot-pending   { background:var(--border2); }
@keyframes pulse-dot { 0%,100%{opacity:1} 50%{opacity:.3} }

.lote-info { flex:1; min-width:0; }
.lote-titulo { font: 700 1rem/1.3 var(--font-body, sans-serif); color: var(--brown-dark); white-space: normal; }
.lote-meta { display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap; }
.lbadge { max-width: 100%; white-space: nowrap; font-size: .74rem; font-weight: 700; padding: 3px 9px; border-radius: var(--r-full); border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
.lbadge-done      { background:var(--green-bg); border-color:var(--green-dim); color:var(--green); }
.lbadge-running   { background:var(--blue-bg); border-color:var(--blue-dim); color:var(--blue); }
.lbadge-paused    { background:var(--gold-bg); border-color:var(--gold); color:var(--gold-dark); }
.lbadge-tempo     { font-family:var(--mono); font-weight:800; font-variant-numeric:tabular-nums; white-space:nowrap; letter-spacing:-.01em; }
.lbadge-scheduled { background:var(--cream); border:0; color:var(--brown-dark); font-size:.72rem; padding:5px 9px; }
.lbadge-warning   { background:var(--orange-bg); border:0; color:var(--orange); font-size:.72rem; padding:5px 9px; cursor:help; }
.lbadge-est       { background:var(--cream); border-color:var(--border); color:var(--muted); }
.lbadge-sep       { color:var(--border2); font-size:.7rem; }
.lbadge-info { font-size: .78rem; color: var(--muted); font-weight: 600; }

/* Ações do lote */
.lote-acts { position: relative; display: flex; align-items: center; gap: 4px; flex-shrink: 0; padding-right: 10px; }
.lote-act-btn { width: 48px; height: 48px; border-radius: 14px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); font-size: .9rem; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: all var(--t); }
.lote-act-btn:active { transform:scale(.9); }
.act-play  { background:var(--green-bg); color:var(--green); border-color:var(--green-dim); }
.act-pause { background:var(--blue-bg); color:var(--blue); border-color:var(--blue-dim); }
.act-stop  { background:var(--orange-bg); color:var(--orange); border-color:var(--orange-dim); }
.act-retomar { background:var(--gold-bg); color:var(--gold-dark); border-color:var(--gold); }
.act-cancelar { background:var(--red-bg, #FCEBEB); color:var(--red, #A32D2D); border-color:var(--red, #A32D2D); }

.card-locked { opacity: 0.8; border-style: dashed; }

/* Tabela de detalhamento de custo — alinhada ao padrão visual do app (cartão, cabeçalho creme) */
.tabela-wrap {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  overflow: hidden;
  background: var(--surface);
}
.tabela { width: 100%; border-collapse: collapse; font-size: .82rem; }
.tabela th {
  background: var(--cream);
  color: var(--brown-dark);
  font-size: .66rem; font-weight: 800; text-transform: uppercase; letter-spacing: .4px;
  padding: 10px 10px; text-align: left; border-bottom: 1px solid var(--border);
}
.tabela td {
  padding: 10px; color: var(--text); border-bottom: 1px solid var(--border); vertical-align: middle;
}
.tabela tbody tr:last-child td { border-bottom: none; }
.tabela .cen { text-align: center; }
.tabela .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tabela tr.total td {
  font-weight: 800; color: var(--brown-dark); background: var(--gold-bg); border-bottom: none;
}
.tabela tr.total:first-of-type td { border-top: 1px solid var(--border2); }

.insumo-tipo-ico { color:var(--gold-dark); font-size:.78em; }
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }


/* Itens do lote */
.lote-body { border-top:1px solid var(--border); background:var(--bg); }
.item-linha { display: flex; align-items: center; gap: 10px; padding: 12px 14px; }
.lote-body > .item-linha { border-bottom:1px solid var(--border); }
.lote-body > .item-linha:last-child { border-bottom:none; }
.item-icon { width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: .88rem; }
.ic-gold { background:var(--gold-bg); color:var(--gold-dark); }
.ic-blue { background:var(--blue-bg); color:var(--blue); }
.item-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.item-nome { font-size: .92rem; font-weight: 700; color: var(--brown-dark); }
.item-qtd { font-size: .95rem; font-weight: 800; font-family: var(--mono); color: var(--brown); flex-shrink: 0; padding-right: 14px; }
.item-qtd small { font-size: .74rem; font-weight: 600; }
.item-edit-inline { display:flex; align-items:center; gap:4px; flex-shrink:0; padding-right:14px; }
.item-qty-input { width: 64px; padding: 8px 6px; border-radius: var(--r-sm); border: 1.5px solid var(--blue); font-size: .95rem; font-weight: 800; font-family: var(--mono); text-align: center; background: var(--surface); }
.item-edit-ok { width: 40px; height: 40px; border-radius: var(--r-sm); background: var(--green); color: #fff; border: none; font-size: .9rem; display: flex; align-items: center; justify-content: center; cursor: pointer; }

/* SwipeRow do item: mesmo raciocínio do cabeçalho, sem cartão duplicado */
:deep(.item-swipe.swipe-wrap) {
  margin:0 !important; border:none !important; border-radius:0 !important; box-shadow:none !important; background:transparent !important;
}
/* Divisória na largura total da linha (swipe-content), não no item-linha,
   que fica comprimido pelo indicador de swipe e deixaria a linha cortada */
:deep(.item-swipe .swipe-content) { border-bottom:1px solid var(--border); }
:deep(.item-swipe:last-child .swipe-content) { border-bottom:none; }

/* Tela fullscreen adicionar ao lote */
.add-lote-screen {
  position: fixed; inset: 0; z-index: var(--z-overlay);
  background: var(--bg); display: flex; flex-direction: column;
}
.add-lote-screen .view-header {
  height: 56px; background: var(--brown-dark);
  display: flex; align-items: center; padding: 0 8px; flex-shrink: 0;
}
.add-lote-screen .view-header .view-back-btn,
.add-lote-screen .view-header .view-action-btn {
  width: 40px; height: 40px; border-radius: var(--r-md);
  background: transparent; border: none; color: #fff;
  font-size: 1rem; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.add-lote-screen .view-header .view-title {
  flex: 1; font-size: .95rem; font-weight: 800; color: #fff;
  display: flex; align-items: center; gap: 8px; padding: 0 4px;
}
.add-lote-screen .modal-filter-bar { flex-shrink: 0; }
.add-lote-screen .view-body { flex: 1; overflow-y: auto; padding-bottom: 40px; }

/* Edição de datas */
.duracao-pill {
  display:inline-flex; align-items:center; gap:6px; margin-top:8px;
  padding:5px 12px; background:var(--blue-bg); border:1px solid var(--blue-dim);
  border-radius:var(--r-full); font-size:.75rem; font-weight:700; color:var(--blue);
}

.row-cost { font-weight:700; color:var(--orange) }

/* ── Card de preparo por receita ── */
.prep-card { background:var(--surface); border:1px solid var(--border); border-radius:var(--r-lg); overflow:hidden; margin-bottom:12px; box-shadow:var(--shadow-sm) }

.prep-card-head {
  width:100%; border:none; background:var(--surface); padding:16px 14px;
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  text-align:left; transition:background var(--t);
}
.prep-card-head:active { background:var(--gold-bg) }

.prep-card-summary { flex:1; min-width:0 }
.prep-card-summary .group-title { font-size:.92rem; font-weight:800; display:flex; align-items:center; gap:8px; flex-wrap:wrap }

.prep-badge { background:var(--cream); color:var(--brown-mid); border:1px solid var(--border); border-radius:var(--r-full); padding:4px 10px; font-size:.72rem; font-weight:700 }

.prep-meta  { display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; font-size:.78rem; color:var(--muted); align-items:center }
.prep-chip  { background:var(--cream); color:var(--muted); border:1px solid var(--border); border-radius:var(--r-full); padding:5px 10px; font-size:.74rem; font-weight:700 }

.prep-chevron      { font-size:.88rem; color:var(--muted); transition:transform var(--t) }
.prep-chevron.open { transform:rotate(180deg) }

.prep-card-body { background:var(--cream); padding:12px 14px 16px; border-top:1px solid var(--border) }

.prep-ingredient-row          { padding:12px 0; border-bottom:1px solid var(--border) }
.prep-ingredient-row:last-child { border-bottom:none }
.prep-ingredient-main         { display:flex; align-items:center; justify-content:space-between; gap:16px }
.prep-ingredient-name         { font-size:.88rem; font-weight:700; color:var(--brown-dark); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1 }
.prep-ingredient-qty          { font-size:.88rem; font-weight:700; font-family:var(--mono); color:var(--brown) }

.prep-sublist { margin-top:8px; padding-left:16px; display:grid; gap:6px }
.prep-subitem { display:flex; justify-content:space-between; gap:10px; font-size:.82rem; color:var(--muted) }
.prep-subitem strong { color:var(--brown); font-family:var(--mono) }

/* ── Resumo global de insumos ── */
.global-summary { display:flex; flex-direction:column; gap:6px; padding:10px; background:var(--bg); border:1px solid var(--border); border-radius:var(--r-md); margin-top:4px }
.global-item    { display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:#fff; border-radius:var(--r-sm); border:1px solid var(--border) }
.global-item span   { font-size:.86rem; font-weight:700; color:var(--brown) }
.global-item strong { font-size:.95rem; font-weight:800; font-family:var(--mono); color:var(--gold-dark) }

/* ══════════════════════════════════════════════════════════════
   Produção › lotes (classes pd-*)
══════════════════════════════════════════════════════════════ */
/* Resumo do mês */
.pd-resumo { margin: 12px 12px 4px; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 14px; }
.pd-resumo-topo { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.pd-resumo-titulo { margin: 0; font-size: 1rem; font-weight: 800; color: var(--brown-dark); }
.pd-resumo-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.pd-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: var(--r-full); background: var(--cream); color: var(--brown-mid); font-size: .76rem; font-weight: 700; white-space: nowrap; }
.pd-chip i { font-size: .7rem; color: var(--gold-dark); }
.pd-resumo-duo { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pd-resumo-item { display: flex; flex-direction: column; gap: 3px; padding: 12px; background: var(--bg); border-radius: 14px; min-width: 0; }
.pd-resumo-item span { font-size: .8rem; font-weight: 700; color: var(--muted); }
.pd-resumo-item strong { font-family: var(--mono); font-size: 1.05rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pd-resumo-lucro { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 16px; }
.pd-resumo-lucro--ok { background: var(--green-bg); color: var(--green); }
.pd-resumo-lucro--neg { background: var(--red-bg); color: var(--red); }
.pd-resumo-lucro > div { display: flex; flex-direction: column; }
.pd-resumo-lucro-lbl { font-size: .9rem; font-weight: 800; }
.pd-resumo-lucro small { font-size: .76rem; font-weight: 600; opacity: .85; }
.pd-resumo-lucro strong { flex-shrink: 0; white-space: nowrap; font-family: var(--mono); font-size: 1.3rem; font-weight: 800; font-variant-numeric: tabular-nums; }

/* Insumos usados no período */
.pd-dia-banner { width: calc(100% - 32px); min-height: 60px; margin: 0 16px 12px; padding: 10px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid rgba(212,100,132,.28); border-radius: 14px; background: var(--gold-bg); color: var(--brown-mid); text-align: left; cursor: pointer; }
.pd-dia-banner span { display: grid; gap: 4px; }
.pd-dia-banner b { color: var(--brown-dark); font: 700 .9rem var(--font-body, sans-serif); }
.pd-dia-banner small { font-size: .76rem; color: var(--muted); }
.pd-section-title { margin: 20px 16px 10px; color: #3f1c1e; font: 400 23px var(--font-display, serif); }
.lote-meta--apoio { color: var(--muted); font-size: .78rem; }
.pd-insumos { margin: 12px 12px 4px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); overflow: hidden; }
.pd-insumos-head { width: 100%; display: grid; grid-template-columns: 1fr auto; grid-template-areas: "tit seta" "sub seta"; align-items: center; column-gap: 12px; row-gap: 2px; padding: 14px 16px; background: none; border: 0; text-align: left; cursor: pointer; color: inherit; font: inherit; }
.pd-insumos-tit { grid-area: tit; font-size: 1rem; font-weight: 800; color: var(--brown-dark); display: inline-flex; align-items: center; gap: 8px; }
.pd-insumos-tit i { font-size: .85rem; color: var(--gold-dark); }
.pd-insumos-sub { grid-area: sub; font-size: .78rem; font-weight: 600; color: var(--muted); }
.pd-insumos-seta { grid-area: seta; color: var(--muted); font-size: .8rem; }
.pd-insumos-corpo { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.pd-insumos-check { display: inline-flex; align-items: center; gap: 8px; font-size: .85rem; font-weight: 700; color: var(--brown-mid); cursor: pointer; }
.pd-insumos-check input { width: 18px; height: 18px; accent-color: var(--brown-mid); }
.pd-insumos-datas { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pd-insumos-datas label { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.pd-insumos-datas label span { font-size: .78rem; font-weight: 700; color: var(--muted); }
.pd-insumos-busca { margin: 0; }
.pd-insumos-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; max-height: 420px; overflow-y: auto; border: 1px solid var(--border); border-radius: 14px; }
.pd-insumos-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; }
.pd-insumos-item + .pd-insumos-item { border-top: 1px solid var(--border); }
.pd-insumos-nome { font-size: .9rem; font-weight: 700; color: var(--brown-dark); min-width: 0; overflow-wrap: anywhere; }
.pd-insumos-qtd { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
.pd-insumos-qtd strong { font-family: var(--mono); font-size: .95rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pd-insumos-qtd small { font-size: .72rem; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.pd-insumos-vazio { margin: 0; padding: 14px 4px; text-align: center; font-size: .85rem; font-weight: 600; color: var(--muted); }
.pd-insumos-nota { margin: 0; font-size: .74rem; line-height: 1.4; color: var(--muted); }

/* Números do lote no celular (no computador já existem as colunas) */
.pd-lote-nums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 0 14px 12px; cursor: pointer; }
.pd-lote-nums span { display: flex; flex-direction: column; gap: 1px; padding: 7px 8px; background: var(--cream); border-radius: 10px; min-width: 0; }
.pd-lote-nums small { font-size: .7rem; font-weight: 700; color: var(--muted); }
.pd-lote-nums b { font-family: var(--mono); font-size: .8rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pd-lote-nums b.c-red { color: var(--red); }
.pd-lote-nums b.c-green { color: var(--green); }
html.is-desktop .pd-lote-nums { display: none; }
@media (max-width: 340px) { .pd-lote-nums b { font-size: .74rem; } }
.lote-act-btn:focus-visible, .cal-nav:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }
</style>
