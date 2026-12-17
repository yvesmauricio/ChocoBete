<template>
  <div>
    <div class="tab-hdr">
      <div class="tab-hdr-top">
        <h2 class="tab-title">Produção</h2>
        <div class="tab-actions">
          <button class="btn btn-primary btn-sm" @click="s.setTab('cozinha')">Produzir</button>
        </div>
      </div>
    </div>

    <div v-if="s.loading" class="loading-box">
      <div class="spinner spinner-sm"></div>
    </div>

    <template v-else>
      <!-- Faixa única de destaque: só quando há 2 ou mais lotes no dia -->
      <button v-if="lotesHoje.length >= 2" type="button" class="pd-dia-banner" @click="abrirResumoHoje">
        <span><b>Hoje tem {{ lotesHoje.length }} lotes</b><small>Ver tudo junto para derreter e pesar</small></span>
        <i class="fas fa-chevron-right" aria-hidden="true"></i>
      </button>

      <!-- ─── A produzir ─── -->
      <section aria-labelledby="pd-h-produzir">
        <h3 id="pd-h-produzir" class="pd-section-title">A produzir</h3>
        <div v-if="gruposAgendados.length" class="production-groups">
          <article v-for="grupo in gruposAgendados" :key="grupo.id" class="production-card card-agendado" :class="{ 'card-locked': travado(grupo) }">
            <div class="lote-card-content">
              <div class="lote-hdr-row">
                <div class="lote-info">
                  <h4 class="lote-titulo">{{ tituloGrupo(grupo) }}</h4>
                  <p class="lote-meta--apoio">{{ apoioGrupo(grupo) }}</p>
                </div>
                <span v-if="travado(grupo)" class="lbadge lbadge-scheduled"><i class="fas fa-pencil" aria-hidden="true"></i> Em edição na Cozinha</span>
                <span v-else class="lbadge" :class="grupoAtrasado(grupo) ? 'lbadge-warning' : 'lbadge-scheduled'">{{ grupoAtrasado(grupo) ? 'Atrasado' : 'A produzir' }}</span>
              </div>

              <template v-if="travado(grupo)">
                <div class="pd-card-actions">
                  <button type="button" class="btn btn-primary pd-produzir" @click="continuarEdicao">Continuar</button>
                  <button type="button" class="btn btn-secondary pd-cancelar-edicao" @click="cancelarEdicao">Cancelar edição</button>
                </div>
              </template>
              <template v-else>
                <div class="pd-receitas-chips">
                  <span v-for="receita in receitasResumoGrupo(grupo)" :key="receita.nome + receita.unidade" class="pd-receita-chip"><b>{{ receita.qtd }}</b> {{ receita.nome }}</span>
                </div>
                <div class="pd-card-actions">
                  <button type="button" class="btn btn-primary pd-produzir" @click="abrirResumoLote(grupo)">Produzir</button>
                  <button type="button" class="btn btn-secondary pd-mais" :aria-label="'Mais ações de ' + tituloGrupo(grupo)" aria-haspopup="dialog" @click="abrirMenuLote(grupo)"><i class="fas fa-ellipsis" aria-hidden="true"></i></button>
                </div>
              </template>
            </div>
          </article>
        </div>
        <p v-else class="pd-vazio">Nenhum lote a produzir.</p>
      </section>

      <!-- ─── Feitos ─── -->
      <section aria-labelledby="pd-h-feitos">
        <h3 id="pd-h-feitos" class="pd-section-title">Feitos</h3>
        <label v-if="gruposFeitos.length" class="search-wrap pd-feitos-busca">
          <i class="fas fa-search search-icon" aria-hidden="true"></i>
          <input v-model="busca" class="search-input" type="search" placeholder="Buscar por nome, cliente ou receita" aria-label="Buscar entre os lotes feitos" />
        </label>

        <div v-if="gruposFeitosExibidos.length" class="production-groups pd-feitos">
          <div v-for="grupo in gruposFeitosExibidos" :key="grupo.id" class="production-card card-feito" :class="{ 'card-locked': travado(grupo) }">
            <div class="lote-card-content">
              <div class="lote-hdr-row">
                <button type="button" class="lote-hdr pd-feito-toggle" :aria-expanded="isGrupoAberto(grupo.id)" @click="toggleGrupo(grupo.id)">
                  <span class="lote-info">
                    <span class="lote-titulo">{{ tituloGrupo(grupo) }}</span>
                    <span class="lote-meta--apoio pd-linha">{{ apoioGrupo(grupo) }}. {{ resumoFeitoGrupo(grupo) }}</span>
                  </span>
                </button>
              </div>
              <div v-if="travado(grupo)" class="pd-card-actions pd-feito-travado">
                <span class="lbadge lbadge-scheduled"><i class="fas fa-pencil" aria-hidden="true"></i> Em edição na Cozinha</span>
                <button type="button" class="btn btn-primary pd-produzir" @click="continuarEdicao">Continuar</button>
                <button type="button" class="btn btn-secondary pd-cancelar-edicao" @click="cancelarEdicao">Cancelar edição</button>
              </div>
            </div>

            <!-- Detalhe do lote: itens com quantidade e menu por item -->
            <div v-if="isGrupoAberto(grupo.id) && !travado(grupo)" class="lote-body">
              <div v-for="p in grupo.itens" :key="p.uuid || p.id" class="item-linha">
                <div class="item-info">
                  <span class="item-nome">{{ limpar(p.nome_receita || p.receita_nome) }}</span>
                </div>
                <div v-if="itemEditando !== (p.uuid || p.id)" class="item-qtd">
                  {{ p.quantidade_produzida || p.quantidade }} <small>{{ p.unidade_rendimento || 'un' }}</small>
                </div>
                <div v-else class="item-edit-inline">
                  <input type="number" class="item-qty-input" v-model.number="editQtd" inputmode="decimal" aria-label="Nova quantidade" @keyup.enter="salvarEdicaoItem(p)" @blur="cancelarEdicaoItem" />
                  <button type="button" class="item-edit-ok" aria-label="Salvar quantidade" @mousedown.prevent="salvarEdicaoItem(p)"><i class="fas fa-check" aria-hidden="true"></i></button>
                </div>
                <button v-if="itemEditando !== (p.uuid || p.id)" type="button" class="pd-mais-item" :aria-label="'Mais ações de ' + limpar(p.nome_receita || p.receita_nome)" aria-haspopup="dialog" @click="abrirMenuItem(p)"><i class="fas fa-ellipsis" aria-hidden="true"></i></button>
              </div>
              <div class="pd-detalhe-acoes">
                <button type="button" class="btn btn-secondary" aria-haspopup="dialog" @click="abrirMenuLote(grupo)"><i class="fas fa-ellipsis" aria-hidden="true"></i> Ações do lote</button>
              </div>
            </div>
          </div>
        </div>
        <p v-else class="pd-vazio">{{ busca.trim() ? 'Nenhum resultado entre os feitos.' : 'Nenhuma produção feita ainda.' }}</p>

        <button v-if="temMaisFeitos" type="button" class="btn btn-secondary pd-ver-mais" @click="mostrarTodosFeitos = true">Ver mais</button>
      </section>
    </template>

    <!-- ─── Modal Editar Data do Lote ─── -->
    <BaseModal v-if="currentModal === 'edicao-lote'" title="Alterar data" @close="fecharModal">
      <div class="form-section">
        <div class="fg">
          <label class="label" for="pd-data">Quando o lote foi feito</label>
          <input id="pd-data" v-model="formEdicaoLote.data_producao" type="datetime-local" class="input" />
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

    <BaseModal v-if="currentModal === 'info-lote'" title="Editar nome" @close="fecharModal">
      <div class="form-section">
        <div class="fg">
          <label class="label" for="pd-desc">Nome do lote</label>
          <input id="pd-desc" v-model="formInfo.descricao_lote" type="text" class="input" maxlength="120" placeholder="Ex.: Dia a Dia, Maria e João" />
        </div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Cancelar</button>
        <button class="btn btn-primary" @click="salvarInfo">Salvar</button>
      </template>
    </BaseModal>

    <!-- Menus "⋯" -->
    <MenuAcoes :aberto="!!menuLoteAlvo" :titulo="menuLoteAlvo ? tituloGrupo(menuLoteAlvo) : ''" :subtitulo="menuLoteAlvo ? apoioGrupo(menuLoteAlvo) : ''" :acoes="acoesLote" @fechar="menuLoteId = null" @escolher="escolherAcaoLote" />
    <MenuAcoes :aberto="!!menuItemAlvo" :titulo="menuItemAlvo ? limpar(menuItemAlvo.nome_receita || menuItemAlvo.receita_nome) : ''" :acoes="acoesItem" @fechar="menuItemAlvo = null" @escolher="escolherAcaoItem" />

    <DiaProducao
      :aberto="diaProducaoAberto"
      :lotes="lotesResumo"
      :data-texto="diaResumoTexto"
      @fechar="fecharResumoDia"
      @concluir="concluirLoteDoDia"
    />
  </div>
</template>

<script setup>
import '../assets/checklist.css'
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { useStore } from '../store.js';
import { dataHoraBR, fmtQtd as fmtQ, getNowLocal, normalizar, textoEtiquetaReceita, limparApenasSabor } from '../utils.js'; // Corrected import
import BaseModal from '../components/BaseModal.vue'
import MenuAcoes from '../components/MenuAcoes.vue'
import { diaCurto, diaSemanaData, capitalizar } from '../modules/diaCurto.js'
import { useModalStack } from '../composables/useModalStack.js'
import { infoDoLote, descricaoAutomatica } from '../modules/loteInfo.js'
import { ehLotePedido as ehDataDePedido, entregaDoLote } from '../modules/producaoPedidos.js'
import { sincronizarProducaoAgendada } from '../services/producaoAgendada.js'
import DiaProducao from '../components/DiaProducao.vue'
import { useConfirm } from '../composables/useConfirm.js'
import { useListFilter } from '../composables/useListFilter.js'
import { imprimirEtiquetasProducao } from '../composables/useEtiquetasProducao.js'

const s = useStore()
const { modal: currentModal, abrirModal, fecharModal } = useModalStack()
const confirm = useConfirm()
const diaProducaoAberto = ref(false)
const hojeIso = getNowLocal().slice(0, 10)
const textoDiaLongo = (iso) => capitalizar(new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))
const hojeTexto = textoDiaLongo(hojeIso)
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
  diaResumoTexto.value = iso ? textoDiaLongo(iso) : hojeTexto
  diaProducaoAberto.value = true
}

function fecharResumoDia() {
  diaProducaoAberto.value = false
  lotesResumoAtivos.value = null
}

async function concluirLoteDoDia(grupo) {
  if (travado(grupo)) return s.notify('Este lote está em edição. Termine ou cancele a edição.', 'error')
  const ok = await confirm.ask(`Concluir "${grupo.titulo}"? Os insumos serão baixados do estoque.`, {
    title: 'Concluir produção', icon: 'fas fa-check-double', confirmLabel: 'Concluir', type: 'primary'
  })
  if (!ok) return
  fecharResumoDia()
  if (await s.concluirLoteAgendado(grupo.id)) s.notify('Produção concluída.')
}

const formEdicaoLote = reactive({ data_producao_original: '', data_producao: '' })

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

// A produzir: o mais próximo primeiro (atrasados no topo).
const gruposAgendados = computed(() => gruposProducao.value.filter(g => g.agendado)
  .sort((a, b) => String(a.data || '').localeCompare(String(b.data || ''))))
const gruposFeitos = computed(() => gruposProducao.value.filter(g => !g.agendado))
const gruposFeitosFiltrados = computed(() => {
  const datasEncontradas = new Set(listaFiltrada.value.map(p => p.data_producao))
  return gruposFeitos.value.filter(g => !busca.value.trim() || datasEncontradas.has(g.id))
})
// Feitos: últimos 30 dias, com "Ver mais"; a busca olha o histórico inteiro.
const mostrarTodosFeitos = ref(false)
const limiteFeitos = (() => {
  const d = new Date(hojeIso + 'T12:00:00')
  d.setDate(d.getDate() - 30)
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
})()
const feitosRecentes = computed(() => gruposFeitosFiltrados.value.filter(g => String(g.data || '').slice(0, 10) >= limiteFeitos))
const gruposFeitosExibidos = computed(() => (busca.value.trim() || mostrarTodosFeitos.value) ? gruposFeitosFiltrados.value : feitosRecentes.value)
const temMaisFeitos = computed(() => !busca.value.trim() && !mostrarTodosFeitos.value && gruposFeitosFiltrados.value.length > feitosRecentes.value.length)

const travado = (grupo) => s.loteOriginalEmEdicao === grupo.id

function toggleGrupo(id) {
  gruposAbertos.value[id] = !gruposAbertos.value[id]
}

const ehLotePedido = (grupo) => ehDataDePedido(grupo.data)

function tituloGrupo(grupo) {
  if (ehLotePedido(grupo)) {
    const entrega = diaCurto(entregaDoLote(grupo.data))
    return entrega ? `Entrega ${entrega}` : 'A produzir'
  }
  return grupo.descricao_lote || dataHoraBR(grupo.data)
}

function apoioGrupo(grupo) {
  if (ehLotePedido(grupo)) return grupo.descricao_lote || 'Pedido'
  const iso = String(grupo.data || '').slice(0, 10)
  const dia = diaSemanaData(iso)
  if (!dia) return ''
  return grupo.agendado && iso === getNowLocal().slice(0, 10) ? `Hoje, ${dia}` : capitalizar(dia)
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

function resumoFeitoGrupo(grupo) {
  return receitasResumoGrupo(grupo).map(item => `${item.nome} ${item.qtd}`).join(', ')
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
  await imprimirEtiquetasProducao(s, confirm, itens)
}

async function imprimirEtiqueta(p) {
  await irParaEtiquetas(agruparPorSabor([p]))
}

async function estornar(p) {
  if (ehDataDePedido(p.data_producao) && p.agendado) {
    s.notify('Este item vem de um pedido. Altere ou cancele o pedido.', 'error')
    return
  }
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
  const dePedido = ehLotePedido(grupo)
  const aviso = !dePedido ? 'Os insumos baixados serão devolvidos ao estoque.'
    : grupo.agendado ? 'Os pedidos agendados desta entrega ficarão "Sem data". Eles não são cancelados.'
    : 'Os insumos baixados serão devolvidos ao estoque e os pedidos voltam para "A produzir".'
  const ok = await confirm.ask(`Deseja excluir o lote "${tituloGrupo(grupo)}"? ${aviso}`, {
    title: 'Excluir lote', icon: 'fas fa-trash', confirmLabel: 'Excluir', type: 'warning'
  })
  if (!ok) return
  if (!dePedido) return s.estornarLotePorData(grupo.id)
  const entrega = entregaDoLote(grupo.data)
  if (grupo.agendado) await s.desagendarPedidos(entrega)
  await s.estornarLotePorData(grupo.id)
  if (!grupo.agendado) await sincronizarProducaoAgendada(s, [entrega])
}

async function handleRetomar(grupo) {
  if (ehLotePedido(grupo) && !grupo.agendado) {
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

// ── Menu "⋯" do lote ─────────────────────────────────────────────────────
const menuLoteId = ref(null)
const menuLoteAlvo = computed(() => gruposProducao.value.find(g => g.id === menuLoteId.value) || null)
function abrirMenuLote(grupo) { menuLoteId.value = grupo.id }

const acoesLote = computed(() => {
  const g = menuLoteAlvo.value
  if (!g) return []
  const lista = []
  if (g.agendado) {
    lista.push({ id: 'corrigir', rotulo: 'Editar produção', icone: 'fas fa-pencil' })
    if (!grupoTemPresenteParcial(g)) lista.push(isGrupoPresente(g)
      ? { id: 'presente', rotulo: 'Reverter presente', icone: 'fas fa-rotate-left' }
      : { id: 'presente', rotulo: 'Presentear', icone: 'fas fa-gift' })
  } else {
    lista.push({ id: 'corrigir', rotulo: 'Corrigir lote', icone: 'fas fa-wrench' })
  }
  lista.push(
    { id: 'etiquetas', rotulo: 'Etiquetas', icone: 'fas fa-tags' },
    { id: 'etiquetas-producao', rotulo: 'Etiquetas da produção', icone: 'fas fa-clipboard-list' },
  )
  lista.push(
    // lote de pedidos segue a data de entrega: muda-se no pedido
    ...(ehLotePedido(g) ? [] : [{ id: 'data', rotulo: 'Alterar data', icone: 'fas fa-calendar-alt' }]),
    { id: 'nome', rotulo: 'Editar nome', icone: 'fas fa-pen-to-square' },
  )
  if (g.agendado) lista.push({ id: 'produzida', rotulo: 'Marcar como produzida', icone: 'fas fa-check-circle' })
  else if (!ehLotePedido(g)) lista.push({ id: 'pendente', rotulo: 'Voltar para A produzir', icone: 'fas fa-rotate-left' })
  lista.push({ id: 'excluir', rotulo: 'Excluir', icone: 'fas fa-trash', perigo: true })
  return lista
})

function escolherAcaoLote(id) {
  const grupo = menuLoteAlvo.value
  menuLoteId.value = null
  if (!grupo) return
  const itens = grupo.itens || []
  const acoes = {
    presente: () => togglePresenteLote(grupo),
    corrigir: () => handleRetomar(grupo),
    etiquetas: () => irParaEtiquetas(agruparPorSabor(itens)),
    'etiquetas-producao': () => imprimirProducao(itens),
    data: () => abrirModalEdicaoLote(grupo),
    nome: () => abrirModalInfoLote(grupo),
    produzida: () => marcarGrupoProduzido(grupo),
    pendente: () => marcarGrupoPendente(grupo),
    excluir: () => excluirGrupo(grupo),
  }
  acoes[id]?.()
}

// ── Menu "⋯" do item (lotes feitos) ──────────────────────────────────────
const menuItemAlvo = ref(null)
function abrirMenuItem(p) { menuItemAlvo.value = p }
const acoesItem = computed(() => {
  const p = menuItemAlvo.value
  if (!p) return []
  return [
    { id: 'editar', rotulo: 'Editar quantidade', icone: 'fas fa-pencil' },
    { id: 'etiqueta', rotulo: 'Etiqueta', icone: 'fas fa-tag' },
    { id: 'etiqueta-producao', rotulo: 'Etiqueta da produção', icone: 'fas fa-clipboard-list' },
    isItemPresente(p)
      ? { id: 'presente', rotulo: 'Desfazer presente', icone: 'fas fa-rotate-left' }
      : { id: 'presente', rotulo: 'Marcar como presente', icone: 'fas fa-gift' },
    { id: 'excluir', rotulo: 'Excluir', icone: 'fas fa-trash', perigo: true },
  ]
})
function escolherAcaoItem(id) {
  const p = menuItemAlvo.value
  menuItemAlvo.value = null
  if (!p) return
  const acoes = {
    editar: () => iniciarEdicaoItem(p),
    etiqueta: () => imprimirEtiqueta(p),
    'etiqueta-producao': () => imprimirProducao([p]),
    presente: () => togglePresenteItem(p),
    excluir: () => estornar(p),
  }
  acoes[id]?.()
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
/* Título da tela: 30px, Young Serif (peso único), como no modelo */
.tab-title { font: 400 30px/1.1 var(--font-display); letter-spacing: -.01em; font-synthesis: none; }

.production-groups { display: flex; flex-direction: column; gap: 0; padding: 4px 0 12px; }

/* ── Faixa "Hoje tem N lotes" ── */
.pd-dia-banner { width: calc(100% - 32px); min-height: 72px; margin: 0 16px 8px; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid rgba(212,100,132,.35); border-radius: 18px; background: var(--gold-bg); color: var(--gold-dark); text-align: left; cursor: pointer; }
.pd-dia-banner span { display: grid; gap: 2px; }
.pd-dia-banner b { color: var(--brown-dark); font: 400 19px/1.2 var(--font-display, serif); font-synthesis: none; }
.pd-dia-banner small { font-size: .8125rem; font-weight: 700; color: var(--gold-dark); }

.pd-section-title { margin: 22px 16px 12px; color: var(--brown-dark); font: 400 23px var(--font-display, serif); font-synthesis: none; }
.pd-feitos-busca { margin: 0 16px 8px; }
.pd-vazio { margin: 0 16px 8px; color: var(--ink-soft); font-size: .9375rem; }
.pd-ver-mais { display: flex; margin: 12px 16px 0; border-radius: 999px; }

/* ── Cartão "A produzir": branco, borda fina, raio 20 ── */
.production-card { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; margin: 0 16px; overflow: hidden; }
.card-agendado { margin-bottom: 12px; }
.card-locked { opacity: .8; border-style: dashed; }
.lote-card-content { display: grid; gap: 10px; padding: 16px; }
.lote-hdr-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; width: 100%; }
.lote-hdr { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 0; cursor: pointer; user-select: none; }
.lote-hdr:active { background: transparent; }
.lote-info { flex: 1; min-width: 0; }
.lote-titulo { display: block; margin: 0; font: 400 1.3125rem/1.25 var(--font-display, serif); font-synthesis: none; color: var(--brown-dark); white-space: normal; overflow-wrap: anywhere; }
.lote-meta { display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap; }
.lote-meta--apoio { margin: 2px 0 0; color: var(--ink-soft); font-size: .8125rem; line-height: 1.4; overflow-wrap: anywhere; }
.pd-linha { display: block; }

/* Chips de estado (sem verde: só framboesa, neutro e alerta) */
.lbadge { flex-shrink: 0; max-width: 100%; white-space: nowrap; font-size: .8125rem; font-weight: 700; padding: 5px 10px; border-radius: 999px; border: 0; display: inline-flex; align-items: center; gap: 5px; }
.lbadge-scheduled { background: var(--gold-bg); color: var(--gold-dark); }
.lbadge-warning { background: var(--red-bg); color: var(--red); }

/* Quantidades por receita */
.pd-receitas-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pd-receita-chip { background: var(--cream-deep); color: var(--brown-dark); border-radius: 9px; padding: 5px 10px; font-size: .8125rem; line-height: 1.3; }
.pd-receita-chip b { font-weight: 800; font-variant-numeric: tabular-nums; }

/* Botões em pílula, 48px; "⋯" é um quadrado de 48px */
.pd-card-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pd-card-actions .btn:not(.pd-produzir):not(.pd-mais) { flex: 0 0 auto; }
.pd-mais { width: 48px; min-width: 48px; padding: 0; border: 1px solid var(--border2); background: var(--surface); color: var(--brown-dark); font-size: 1.05rem; flex-shrink: 0; }
.pd-mais-item { width: 44px; height: 44px; flex-shrink: 0; border: 0; border-radius: 50%; background: transparent; color: var(--brown-mid); font-size: 1rem; cursor: pointer; }
.pd-mais-item:active { background: var(--gold-bg); }
.pd-card-actions .btn { min-height: 48px; border-radius: 999px; }
.pd-card-actions .pd-mais { border-radius: 999px; }
.pd-produzir { flex: 1; }
.pd-cancelar-edicao { min-width: 96px; }

/* ── "Feitos": linhas simples separadas por filete ── */
.card-feito { background: transparent; border: 0; border-bottom: 1px solid var(--border); border-radius: 0; box-shadow: none; margin: 0 16px; overflow: visible; }
.card-feito:last-child { border-bottom: 0; }
.card-feito .lote-card-content { padding: 14px 0; gap: 0; }
.card-feito .lote-titulo { font: 800 1rem/1.3 var(--font-body, inherit); }
.pd-feito-toggle { flex: 1; min-width: 0; min-height: 48px; display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 0; border: 0; background: transparent; color: inherit; text-align: left; font: inherit; cursor: pointer; }
.pd-feito-toggle .lote-info { display: block; }
.pd-detalhe-acoes { padding: 10px 14px 14px; }
.pd-detalhe-acoes .btn { min-height: 48px; border-radius: 999px; }
.pd-feito-travado { margin-top: 10px; }
.card-feito .lote-meta--apoio { margin-top: 3px; }


/* ── Itens do lote ── */
.lote-body { border-top: 1px solid var(--border); background: var(--bg); }
.item-linha { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 14px; min-height: 52px; }
.lote-body > .item-linha { border-bottom: 1px solid var(--border); }
.lote-body > .item-linha:last-child { border-bottom: none; }
.item-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.item-nome { font-size: .9375rem; font-weight: 700; color: var(--brown-dark); }
.item-qtd { font-size: .9375rem; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--brown); flex-shrink: 0; }
.item-qtd small { font-size: .8125rem; font-weight: 600; color: var(--ink-soft); }
.item-edit-inline { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.item-qty-input { width: 72px; min-height: 44px; padding: 8px 6px; border-radius: var(--r-sm); border: 1.5px solid var(--brown); font: 800 .9375rem var(--font-body, inherit); font-variant-numeric: tabular-nums; text-align: center; background: var(--surface); }
.item-edit-ok { width: 44px; height: 44px; border-radius: var(--r-sm); background: var(--brown); color: #fff; border: none; font-size: .9rem; display: flex; align-items: center; justify-content: center; cursor: pointer; }


/* ── Foco visível e movimento reduzido ── */
.pd-dia-banner:focus-visible, .pd-feito-toggle:focus-visible, .pd-detalhe-acoes .btn:focus-visible, .pd-mais-item:focus-visible,
.pd-card-actions .btn:focus-visible, .pd-ver-mais:focus-visible, .item-edit-ok:focus-visible {
  outline: 3px solid var(--gold-dark); outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
</style>
