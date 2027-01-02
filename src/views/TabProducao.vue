<template>
  <div class="pd-root">
    <!-- Nova produção avulsa virou FAB (+) global, fora do cabeçalho -->
    <TelaHeader titulo="Produção">
      <div v-if="gruposProducao.length" class="pd-abas" role="group" aria-label="Mostrar produções">
        <button type="button" class="pd-aba" :class="{ 'pd-aba--on': !verFeitos }" :aria-pressed="!verFeitos" @click="mostrarAba('pendentes')">A produzir ({{ gruposAgendados.length }})</button>
        <button type="button" class="pd-aba" :class="{ 'pd-aba--on': verFeitos }" :aria-pressed="verFeitos" @click="mostrarAba('historico')">Já produzidos</button>
      </div>
    </TelaHeader>

    <div v-if="s.loading" class="loading-box">
      <div class="spinner spinner-sm"></div>
    </div>

    <template v-else>
      <div v-if="avisoConcluido && !verFeitos" class="pd-aviso" role="status">
        <span><i class="fas fa-check-circle" aria-hidden="true"></i> Lote concluído</span>
        <button type="button" @click="mostrarAba('historico')">Ver</button>
      </div>

      <!-- Faixa única de destaque: só quando há 2 ou mais lotes no dia -->
      <button v-if="!verFeitos && lotesHoje.length >= 2" type="button" class="pd-dia-banner" @click="abrirResumoHoje">
        <span><b>Lotes de hoje</b><small>Ver tudo junto para derreter e pesar</small></span>
        <i class="fas fa-chevron-right" aria-hidden="true"></i>
      </button>

      <!-- ─── A produzir ─── -->
      <section v-if="!verFeitos" aria-label="A produzir">
        <div class="pd-produzir-head">
          <div v-if="gruposSelecionaveis.length > 1 || selecionando" class="pd-sel-acoes">
            <button v-if="selecionando" type="button" class="pd-sel-btn" @click="alternarTodos">{{ todosSelecionados ? 'Limpar' : 'Todos' }}</button>
            <button type="button" class="pd-sel-btn pd-sel-btn--pri" :aria-pressed="selecionando" @click="alternarSelecao">
              <i class="fas" :class="selecionando ? 'fa-xmark' : 'fa-list-check'" aria-hidden="true"></i> {{ selecionando ? 'Cancelar' : 'Selecionar' }}
            </button>
          </div>
        </div>
        <div v-if="gruposAgendados.length" class="production-groups">
          <article v-for="grupo in gruposAgendados" :key="grupo.id" class="production-card card-agendado" :class="{ 'card-locked': travado(grupo), 'card-sel': selecionando && estaSelecionado(grupo) }">
            <div class="lote-card-content">
              <div class="lote-hdr-row">
                <button v-if="selecionando" type="button" role="checkbox" class="pd-sel-box" :class="{ 'pd-sel-box--on': estaSelecionado(grupo) }"
                  :aria-checked="estaSelecionado(grupo)" :disabled="travado(grupo)" :aria-label="'Selecionar ' + tituloGrupo(grupo)" @click="alternarGrupo(grupo)">
                  <i class="fas fa-check" aria-hidden="true"></i>
                </button>
                <div class="lote-info" @click="selecionando && alternarGrupo(grupo)">
                  <h4 class="lote-titulo">{{ tituloGrupo(grupo) }}</h4>
                  <p class="lote-meta--apoio">{{ apoioGrupo(grupo) }} • {{ resumoQtd(grupo) }}</p>
                </div>
                <span v-if="travado(grupo)" class="lbadge lbadge-scheduled"><i class="fas fa-pencil" aria-hidden="true"></i> Em edição na Cozinha</span>
                <span v-else-if="grupoAtrasado(grupo)" class="lbadge lbadge-warning">Atrasado</span>
              </div>

              <template v-if="travado(grupo)">
                <div class="pd-card-actions">
                  <button type="button" class="btn btn-primary pd-produzir" @click="continuarEdicao">Continuar</button>
                  <button type="button" class="btn btn-secondary pd-cancelar-edicao" @click="cancelarEdicao">Cancelar edição</button>
                </div>
              </template>
              <template v-else>
                <div class="pd-receitas-chips" @click="selecionando && alternarGrupo(grupo)">
                  <span v-for="receita in receitasResumoGrupo(grupo)" :key="receita.nome + receita.unidade" class="pd-receita-chip"><b>{{ receita.qtd }}</b> {{ receita.nome }}</span>
                </div>
                <p v-if="semReceitaGrupo(grupo).length" class="pd-sem-receita"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> Sem receita: {{ semReceitaGrupo(grupo).join(', ') }} — não entra na produção e o pedido não fica pronto ao concluir.</p>
                <div v-if="!selecionando" class="pd-card-actions">
                  <button type="button" class="btn btn-primary pd-produzir" @click="abrirResumoLote(grupo)">Iniciar produção <i class="fas fa-arrow-right" aria-hidden="true"></i></button>
                  <button type="button" class="btn btn-secondary pd-mais" :aria-label="'Mais ações de ' + tituloGrupo(grupo)" aria-haspopup="dialog" @click="abrirMenuLote(grupo)"><i class="fas fa-ellipsis" aria-hidden="true"></i></button>
                </div>
              </template>
            </div>
          </article>
        </div>
        <EstadoVazio v-else variante="simples" class="pd-vazio"
          :titulo="s.receitas.length ? '' : 'Nenhuma receita cadastrada ainda'"
          :texto="s.receitas.length
            ? 'Nenhum lote a produzir. Os lotes nascem dos pedidos com data combinada — ou produza avulso, para pronta-entrega.'
            : 'A produção nasce das suas receitas: cadastre a primeira e os lotes a produzir aparecem aqui.'">
          <button v-if="!s.receitas.length" type="button" class="btn btn-primary mt-12" @click="novaReceita">
            <i class="fas fa-plus" aria-hidden="true"></i> Nova receita
          </button>
          <button v-else type="button" class="btn btn-primary mt-12" @click="s.setTab('cozinha')">
            <i class="fas fa-utensils" aria-hidden="true"></i> Produzir avulso
          </button>
        </EstadoVazio>
      </section>

      <!-- ─── Feitos ─── -->
      <section v-else aria-label="Já produzidos">
        <div v-if="gruposFeitos.length" class="pd-feitos-head">
          <span class="pd-contador">{{ contadorFeitos }}</span>
        </div>
        <label v-if="gruposFeitos.length" class="search-wrap pd-feitos-busca">
          <i class="fas fa-search search-icon" aria-hidden="true"></i>
          <input v-model="busca" class="search-input" type="search" placeholder="Buscar por nome, cliente ou receita" aria-label="Buscar entre os lotes feitos" />
        </label>

        <div v-if="gruposFeitosExibidos.length" class="production-groups pd-feitos">
          <article v-for="grupo in gruposFeitosExibidos" :key="grupo.id" class="production-card card-feito" :class="{ 'card-locked': travado(grupo) }">
            <button type="button" class="pd-feito-toggle" :aria-expanded="isGrupoAberto(grupo.id)" @click="toggleGrupo(grupo.id)">
              <span class="pd-feito-l1">
                <i class="fas fa-check-circle pd-feito-ok" aria-hidden="true"></i>
                <span class="pd-feito-titulo">{{ tituloGrupo(grupo) }}</span>
                <span class="pd-total-badge">{{ badgeTotal(grupo) }}</span>
              </span>
              <span class="pd-feito-l2">{{ apoioGrupo(grupo) }} • {{ textoSabores(totaisGrupo(grupo).sabores) }}</span>
              <span v-if="isGrupoAberto(grupo.id)" class="pd-feito-l3">{{ resumoFeitoGrupo(grupo) }}</span>
            </button>

            <div v-if="travado(grupo)" class="pd-card-actions pd-feito-travado">
              <span class="lbadge lbadge-scheduled"><i class="fas fa-pencil" aria-hidden="true"></i> Em edição na Cozinha</span>
              <button type="button" class="btn btn-primary pd-produzir" @click="continuarEdicao">Continuar</button>
              <button type="button" class="btn btn-secondary pd-cancelar-edicao" @click="cancelarEdicao">Cancelar edição</button>
            </div>
            <footer v-else-if="isGrupoAberto(grupo.id)" class="pd-feito-rodape">
              <button type="button" class="pd-rodape-btn pd-rodape-btn--detalhes" :aria-expanded="isGrupoAberto(grupo.id)" @click="toggleGrupo(grupo.id)">
                Itens <i class="fas" :class="isGrupoAberto(grupo.id) ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></i>
              </button>
              <button type="button" class="pd-rodape-btn" :aria-label="'Enviar ' + tituloGrupo(grupo) + ' para etiquetas'" @click="enviarLoteParaEtiquetas(grupo)">
                <i class="fas fa-tags" aria-hidden="true"></i> Etiquetas
              </button>
              <button type="button" class="pd-rodape-btn" :disabled="repetindoId === grupo.id" :aria-label="'Repetir ' + tituloGrupo(grupo) + ' como nova produção'" @click="repetirProducao(grupo)">
                <i class="fas fa-rotate-right" aria-hidden="true"></i> Repetir
              </button>
            </footer>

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
          </article>
        </div>
        <EstadoVazio v-else variante="simples" class="pd-vazio"
          :titulo="!s.receitas.length && !busca.trim() ? 'Nenhuma receita cadastrada ainda' : ''"
          :texto="busca.trim() ? 'Nenhum resultado entre os já produzidos.' : !s.receitas.length ? 'Cadastre a primeira receita para começar a produzir e guardar o histórico aqui.' : 'Nenhuma produção feita ainda.'">
          <button v-if="!s.receitas.length && !busca.trim()" type="button" class="btn btn-primary mt-12" @click="novaReceita">
            <i class="fas fa-plus" aria-hidden="true"></i> Nova receita
          </button>
          <button v-else-if="!busca.trim()" type="button" class="btn btn-primary mt-12" @click="s.setTab('cozinha')">
            <i class="fas fa-utensils" aria-hidden="true"></i> Produzir agora
          </button>
        </EstadoVazio>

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

    <!-- Barra do modo seleção: soma só os lotes marcados -->
    <Transition name="pd-barra">
      <div v-if="selecionando" class="pd-sel-barra" role="region" aria-label="Soma das produções selecionadas">
        <span class="pd-sel-resumo">
          <b>{{ selecionadosGrupos.length }} {{ selecionadosGrupos.length === 1 ? 'lote' : 'lotes' }}</b>
          <small>{{ resumoSelecao }}</small>
        </span>
        <button type="button" class="btn btn-primary pd-sel-somar" :disabled="!selecionadosGrupos.length" @click="abrirSomaSelecionados">
          Somar produções <i class="fas fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
    </Transition>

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
import TelaHeader from '../components/TelaHeader.vue'
import '../assets/checklist.css'
import { ref, computed, reactive, onMounted, watch, inject } from 'vue'
import { useStore } from '../store.js';
import { dataHoraBR, fmtQtd as fmtQ, getNowLocal, textoEtiquetaReceita, limparApenasSabor } from '../utils.js'; // Corrected import
import BaseModal from '../components/BaseModal.vue'
import MenuAcoes from '../components/MenuAcoes.vue'
import { diaCurto, diaSemanaData, capitalizar } from '../modules/diaCurto.js'
import { useModalStack } from '../composables/useModalStack.js'
import { infoDoLote, descricaoAutomatica } from '../modules/loteInfo.js'
import { ehLotePedido as ehDataDePedido, entregaDoLote } from '../modules/producaoPedidos.js'
import { sincronizarProducaoAgendada } from '../services/producaoAgendada.js'
import DiaProducao from '../components/DiaProducao.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import { useConfirm } from '../composables/useConfirm.js'
import { useListFilter } from '../composables/useListFilter.js'
import { imprimirEtiquetasProducao } from '../composables/useEtiquetasProducao.js'
import { conferirEstoqueProducao, textoAvisoEstoque } from '../modules/estoqueProducao.js'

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

// ── Abas "A produzir" / "Já produzidos" ──
const verFeitos = computed(() => s.producaoVisao === 'historico')
const avisoConcluido = ref(false)
function mostrarAba(aba) {
  if (selecionando.value) alternarSelecao()
  avisoConcluido.value = false
  s.producaoVisao = aba
}
// Ao sair da tela, a próxima visita começa em "A produzir".
watch(() => s.tab, (_nova, anterior) => {
  if (anterior !== 'producao') return
  avisoConcluido.value = false
  s.producaoVisao = 'pendentes'
})

// ── FAB: nova produção avulsa (pronta-entrega / Dia a Dia) ──
// Mesmo FAB global de Receitas/Estoque; some durante a seleção de lotes,
// quando a barra de soma ocupa o rodapé.
const registerFab = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const _fabConfig = { icon: 'fas fa-plus', label: 'Nova produção avulsa', action: () => s.setTab('cozinha') }
function sincronizarFab() {
  // Sem receita, o "+" cairia numa Cozinha vazia: o vazio já tem o botão certo.
  if (s.tab === 'producao' && !selecionando.value && s.receitas.length) registerFab?.(_fabConfig, 'producao')
  else unregisterFab?.('producao')
}
onMounted(sincronizarFab)
watch(() => s.tab, sincronizarFab)
watch(() => s.receitas.length, sincronizarFab)

function novaReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'producao' })
}

// ── Seleção de produções para somar (Dia de produção) ──
// Escolhe lotes "A produzir" de qualquer data e abre o Dia de produção só com eles:
// insumos para pesar e receitas para montar já vêm somados.
const selecionando = ref(false)
watch(selecionando, sincronizarFab)
const idsSelecionados = ref([])
const gruposSelecionaveis = computed(() => gruposAgendados.value.filter(g => !travado(g)))
const selecionadosGrupos = computed(() => gruposSelecionaveis.value.filter(g => idsSelecionados.value.includes(g.id)))
const estaSelecionado = (grupo) => idsSelecionados.value.includes(grupo.id)
const todosSelecionados = computed(() => gruposSelecionaveis.value.length > 0 && selecionadosGrupos.value.length === gruposSelecionaveis.value.length)
function alternarSelecao() {
  selecionando.value = !selecionando.value
  idsSelecionados.value = []
}
function alternarGrupo(grupo) {
  if (travado(grupo)) return
  idsSelecionados.value = estaSelecionado(grupo)
    ? idsSelecionados.value.filter(id => id !== grupo.id)
    : [...idsSelecionados.value, grupo.id]
}
function alternarTodos() {
  idsSelecionados.value = todosSelecionados.value ? [] : gruposSelecionaveis.value.map(g => g.id)
}
// "120 un • 8 sabores" — soma das unidades e dos sabores distintos dos lotes marcados
const resumoSelecao = computed(() => {
  const lotes = selecionadosGrupos.value
  if (!lotes.length) return 'Toque nos lotes para somar'
  const un = lotes.reduce((t, g) => t + totaisGrupo(g).un, 0)
  const sabores = new Set(lotes.flatMap(g => (g.itens || []).map(i => limpar(i.nome_receita || i.receita_nome)).filter(Boolean))).size
  return un > 0 ? `${fmtQ(un)} un • ${textoSabores(sabores)}` : textoSabores(sabores)
})
function abrirSomaSelecionados() {
  const lotes = selecionadosGrupos.value
  if (!lotes.length) return
  lotesResumoAtivos.value = lotes.map(l => ({ ...l, titulo: tituloGrupo(l) }))
  const datas = [...new Set(lotes.map(l => String(l.data || '').slice(0, 10)).filter(Boolean))]
  diaResumoTexto.value = datas.length === 1 ? textoDiaLongo(datas[0]) : `Soma de ${lotes.length} produções`
  selecionando.value = false
  idsSelecionados.value = []
  diaProducaoAberto.value = true
}

const semReceitaGrupo = (grupo) => [...new Set((grupo.itens || []).flatMap(i => i.sem_receita || []))]

async function concluirLoteDoDia(grupo) {
  if (travado(grupo)) return s.notify('Este lote está em edição. Termine ou cancele a edição.', 'error')
  // C5/C17: avisa falta/vencido e item sem receita antes de concluir, mas
  // nunca trava — confirmar conclui e o déficit fica registrado.
  const mapaUso = {}
  for (const item of grupo.itens || []) {
    if (!item.agendado) continue
    const r = s.receitas.find(x => x.uuid === item.receita_id)
    const fator = (Number(item.quantidade_produzida || item.quantidade || 0)) / (Number(item.rendimento_base) || Number(r?.rendimento) || 1)
    s.expandirIngredientes(item.ingredientes_snapshot || r?.ingredientes || [], fator, mapaUso)
  }
  const avisoEstoque = textoAvisoEstoque(conferirEstoqueProducao(Object.values(mapaUso), s.produtos))
  const semReceita = semReceitaGrupo(grupo)
  const texto = `Concluir "${grupo.titulo}"? Os insumos serão baixados do estoque.`
    + (avisoEstoque ? `\n\n⚠️ Confira o estoque:\n${avisoEstoque}` : '')
    + (semReceita.length ? `\n\n⚠️ Sem receita encontrada: ${semReceita.join(', ')}. Esse item não foi produzido e os pedidos não serão marcados como prontos.` : '')
  const ok = await confirm.ask(texto, {
    title: 'Concluir produção', icon: 'fas fa-check-double', confirmLabel: 'Concluir', type: 'primary'
  })
  if (!ok) return
  fecharResumoDia()
  if (await s.concluirLoteAgendado(grupo.id)) avisoConcluido.value = true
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
const ehPresenteItem = (i) => i.presente === true || (i.gerar_financeiro === false && i.origem === 'bete')
function automatico(itens) {
  // Presente e base intermediária não são venda; o resto é valor POTENCIAL
  // (preço × produzido, inclui sobra ainda não vendida) — C16.
  const vendaveis = itens.filter(i => !ehPresenteItem(i) && !i.eh_intermediaria)
  return {
    descricao_lote: descricaoAutomatica(itens, s.receitas),
    valor_encomenda: Math.round(vendaveis.reduce((t, i) => t + getVendaProducao(i), 0) * 100) / 100,
  }
}
function identificacao(itens) {
  const digitado = infoDoLote(itens), auto = automatico(itens)
  return {
    descricao_lote: digitado.descricao_lote || auto.descricao_lote,
    // Zero digitado (cortesia) vale; só sem valor informado usa o automático.
    valor_encomenda: digitado.valor_encomenda ?? auto.valor_encomenda,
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
    // C16: agendado não foi produzido; presente/intermediária não é venda.
    // vendaTotal/lucroTotal são POTENCIAIS (incluem sobra não vendida).
    if (!item.agendado) {
      grupo.custoProducaoTotal = (grupo.custoProducaoTotal || 0) + getCustoProducao(item)
      if (!ehPresenteItem(item) && !item.eh_intermediaria) {
        grupo.custoTotal += getCustoProducao(item)
        grupo.vendaTotal += getVendaProducao(item)
      }
    }
    grupo.quantidadeTotalNum += Number(item.quantidade_produzida || item.quantidade || 0)
    grupo.agendado = grupo.agendado || Boolean(item.agendado)
    if (item.eh_intermediaria) grupo.temBase = true
    else grupo.temFinal = true
  }

  return Array.from(mapa.values()).map(grupo => ({
    ...grupo,
    ...identificacao(grupo.itens),
    lucroTotal: grupo.vendaTotal - grupo.custoTotal, // potencial, não realizado
    lucroPotencialTotal: grupo.vendaTotal - grupo.custoTotal,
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

// Lote de pedidos: o título é a cliente e a data da entrega vem embaixo.
function tituloGrupo(grupo) {
  if (ehLotePedido(grupo)) return grupo.descricao_lote || 'Pedido'
  return grupo.descricao_lote || dataHoraBR(grupo.data)
}

function apoioGrupo(grupo) {
  if (ehLotePedido(grupo)) {
    const entrega = diaCurto(entregaDoLote(grupo.data))
    return entrega ? `Entrega ${entrega}` : 'Sem data de entrega'
  }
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

// ── Totais do lote (somados dos itens, sempre atualizados) ────────────────────
// Unidades = soma só dos itens contados em "un" (g/kg/ml não viram "unidades"); sabores = receitas distintas.
function totaisGrupo(grupo) {
  const itens = grupo.itens || []
  const sabores = new Set(itens.map(i => limpar(i.nome_receita || i.receita_nome)).filter(Boolean)).size
  const un = itens.reduce((t, i) => (i.unidade_rendimento || 'un') === 'un' ? t + Number(i.quantidade_produzida || i.quantidade || 0) : t, 0)
  return { un, sabores }
}
const textoSabores = (n) => `${n} ${n === 1 ? 'sabor' : 'sabores'}`
// "50 un (6 sabores)" — ou só "6 sabores" quando o lote não tem itens em unidades
function resumoQtd(grupo) {
  const { un, sabores } = totaisGrupo(grupo)
  return un > 0 ? `${fmtQ(un)} un (${textoSabores(sabores)})` : textoSabores(sabores)
}
function badgeTotal(grupo) {
  const { un } = totaisGrupo(grupo)
  return un > 0 ? `${fmtQ(un)} un` : fmtQ(grupo.quantidadeTotalNum, grupo.unidadeResumo)
}
const contadorFeitos = computed(() => {
  if (busca.value.trim()) return `${gruposFeitosFiltrados.value.length} ${gruposFeitosFiltrados.value.length === 1 ? 'resultado' : 'resultados'}`
  return mostrarTodosFeitos.value ? `${gruposFeitos.value.length} lotes` : 'Últimos lotes'
})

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
    `Ir para a tela de Etiquetas com ${lista.length} sabor${lista.length > 1 ? 'es' : ''} selecionado${lista.length > 1 ? 's' : ''}? Você sairá da tela Produção.`,
    { title: 'Imprimir Etiquetas', icon: 'fas fa-tags', confirmLabel: 'Ir para Etiquetas' }
  )
  if (!ok) return
  s.navegar('etiquetas', { modo: 'pre-selecao', origem: 'producao', params: { itens: lista } })
}

// Etiqueta de CONTROLE da produção: trufa = 1 por forma (só o sabor); demais = sabor + quantidade.
async function imprimirProducao(itens) {
  await imprimirEtiquetasProducao(s, confirm, itens)
}

async function imprimirEtiqueta(p) {
  await irParaEtiquetas(agruparPorSabor([p]))
}

// Atalho do card: manda os sabores e quantidades do lote direto para o Gestor de Etiquetas (sem confirmação).
function enviarLoteParaEtiquetas(grupo) {
  const lista = agruparPorSabor(grupo.itens || [])
  if (!lista.length) return s.notify('Não há etiquetas válidas neste lote.', 'error')
  s.navegar('etiquetas', { modo: 'pre-selecao', origem: 'producao', params: { itens: lista } })
}

// Atalho do card: duplica o lote como nova produção "A produzir" (hoje). Não baixa estoque —
// isso só acontece quando a nova produção for concluída (mesmo fluxo de qualquer lote agendado).
const repetindoId = ref(null)

// Chave única do lote (data_producao). Se já houver lote no mesmo minuto, avança os segundos.
function novaMarcaDeLote() {
  const usadas = new Set(s.producoes.map(p => p.data_producao))
  let marca = getNowLocal()
  for (let seg = 1; usadas.has(marca) && seg < 60; seg++) marca = `${getNowLocal()}:${String(seg).padStart(2, '0')}`
  return marca
}

async function repetirProducao(grupo) {
  if (repetindoId.value) return
  repetindoId.value = grupo.id
  try {
    const marca = novaMarcaDeLote()
    const dePedido = ehLotePedido(grupo)
    const novos = (grupo.itens || []).map(item => {
      const copia = JSON.parse(JSON.stringify(item))
      delete copia.uuid          // o store gera um uuid novo
      delete copia.info_pedidos  // vínculo com pedidos não se repete
      const qtd = Number(copia.quantidade_produzida || copia.quantidade || 0)
      const r = s.receitas.find(x => x.uuid === copia.receita_id)
      const atualizado = r ? {
        // receita ainda existe: reaproveita ingredientes e custos de hoje
        rendimento_base: r.rendimento || 1,
        ingredientes_snapshot: JSON.parse(JSON.stringify(r.ingredientes || [])),
        custo_unitario_snapshot: s.getCustoProducaoReceita(r, qtd) / (qtd || 1),
        preco_unitario_snapshot: r.preco_sugerido || 0,
        custo_snapshot_version: 2,
      } : {}
      return {
        ...copia,
        ...atualizado,
        quantidade_produzida: qtd,
        agendado: true,
        estoque_baixado: false,
        data_producao: marca, data_inicio: marca, data_fim: '', tempo_real_min: 0,
        valor_encomenda: dePedido ? 0 : (Number(copia.valor_encomenda) || 0),
      }
    })
    if (!novos.length) return
    await s.registrarLoteProducao(novos)
    s.notify(`"${tituloGrupo(grupo)}" repetido em A produzir.`)
  } catch (error) {
    console.error('Erro ao repetir produção:', error)
    s.notify('Não foi possível repetir o lote.', 'error')
  } finally {
    repetindoId.value = null
  }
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
    `Mover "${tituloGrupo(grupo)}" para Já produzidos? O estoque não será alterado. Deixe sem marcar os lotes que ainda serão produzidos, como as encomendas para o dia 21.`,
    { title: 'Marcar como produzida', icon: 'fas fa-check-circle', confirmLabel: 'Mover', type: 'primary' }
  )
  if (!ok) return

  try {
    const atualizado = await s.marcarLoteProducaoConcluido(grupo.id)
    if (atualizado) {
      s.notify('Lote movido para Já produzidos. O estoque não foi alterado.')
      avisoConcluido.value = true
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
/* Título da tela: padrão único em main.css (.tab-title). */

.production-groups { display: flex; flex-direction: column; gap: 0; padding: 4px 0 12px; }

/* ── Faixa "Hoje tem N lotes" ── */
.pd-dia-banner { width: calc(100% - 32px); min-height: 72px; margin: 0 16px 8px; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid rgba(212,100,132,.35); border-radius: var(--r-lg); background: var(--gold-bg); color: var(--gold-dark); text-align: left; cursor: pointer; }
.pd-dia-banner span { display: grid; gap: 2px; }
.pd-dia-banner b { color: var(--brown-dark); font: 400 var(--fs-3xl)/1.2 var(--font-display); font-synthesis: none; }
.pd-dia-banner small { font-size: var(--fs-sm); font-weight: 700; color: var(--gold-dark); }

.pd-root {
  max-width: 100%;
  /* respiro pro FAB (+) não cobrir o último card nem a barra de seleção */
  padding-bottom: calc(var(--fab-size) + 28px);
}

.pd-abas { display: flex; gap: 4px; padding: 4px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--bg); }
.pd-aba { flex: 1; min-height: 44px; border: 0; border-radius: var(--r-full); background: transparent; color: var(--ink-soft); font: 800 var(--fs-md) var(--font); cursor: pointer; }
.pd-aba--on { background: var(--ink); color: var(--surface); }
.pd-sem-receita { margin: 8px 0 0; padding: 8px 10px; border-radius: var(--r-md); background: var(--amber-bg); color: var(--amber-ink); font-size: var(--fs-sm); font-weight: 700; line-height: 1.35; }
.pd-aviso { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 12px 16px 0; padding: 4px 6px 4px 16px; border-radius: var(--r-md); background: var(--green-bg); color: var(--green); font-weight: 700; }
.pd-aviso button { min-height: 44px; padding: 0 16px; border: 0; background: transparent; color: inherit; font: 800 var(--fs-md) var(--font); text-decoration: underline; cursor: pointer; }
.pd-produzir-head { min-height: 16px; padding: 4px 0; }
.pd-feitos-head { padding: 0 0 8px 16px; }
.pd-feito-ok { flex-shrink: 0; color: var(--green); }


.pd-section-title { margin: 22px 16px 12px; color: var(--ink); font: 400 var(--fs-4xl) var(--font-display); font-synthesis: none; }
.pd-produzir-head { display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin-right: 16px; }
.pd-produzir-head .pd-section-title { margin-right: 0; }
.pd-sel-acoes { display: flex; gap: 8px; flex-shrink: 0; margin-top: 10px; }
.pd-sel-btn { min-height: 40px; padding: 0 14px; border-radius: var(--r-full); border: 1px solid var(--border2); background: var(--surface); color: var(--ink); font: inherit; font-size: var(--fs-sm); font-weight: 800; white-space: nowrap; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.pd-sel-btn--pri[aria-pressed="false"] { background: var(--accent-soft); color: var(--accent); border-color: transparent; }
.pd-sel-btn:active { transform: scale(.97); }
.pd-sel-box { flex-shrink: 0; width: 28px; height: 28px; margin-top: 2px; display: grid; place-items: center; border-radius: var(--r-s); border: 2px solid var(--border2); background: var(--surface); color: transparent; font-size: var(--fs-sm); cursor: pointer; padding: 0; }
.pd-sel-box--on { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.pd-sel-box:disabled { opacity: .4; cursor: not-allowed; }
.card-sel { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
.pd-sel-barra {
  position: fixed; left: 12px; right: 12px; bottom: calc(72px + env(safe-area-inset-bottom)); z-index: calc(var(--z-header) + 6);
  max-width: 456px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 10px 10px 16px; border-radius: var(--r-lg); background: var(--surface); border: 1px solid var(--border2); box-shadow: 0 6px 20px rgba(62,31,27,.22);
}
.pd-sel-resumo { display: grid; gap: 1px; min-width: 0; }
.pd-sel-resumo b { color: var(--ink); font-size: var(--fs-lg); }
.pd-sel-resumo small { color: var(--ink-soft); font-size: var(--fs-xs); font-weight: 700; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.pd-sel-somar { flex-shrink: 0; min-height: 48px; border-radius: var(--r-full); background: var(--ink); white-space: nowrap; }
.pd-barra-enter-active, .pd-barra-leave-active { transition: transform .18s ease, opacity .18s ease; }
.pd-barra-enter-from, .pd-barra-leave-to { transform: translateY(16px); opacity: 0; }
.pd-feitos-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-right: 16px; }
.pd-feitos-head .pd-section-title { margin-right: 0; }
.pd-contador { flex-shrink: 0; padding: 4px 10px; border-radius: var(--r-full); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-xs); font-weight: 700; margin-top: 10px; }
.pd-feitos-busca { display: block; width: auto; margin: 0 16px 10px; }
/* Delta sobre o EstadoVazio simples: aqui o vazio sempre foi texto à
   esquerda na margem da tela, não centrado — visual de sempre. */
.pd-vazio.estado-vazio { margin: 0 16px 8px; padding: 0; align-items: flex-start; text-align: left; color: var(--ink-soft); }
.pd-vazio.estado-vazio :deep(p) { font-size: var(--fs-lg); max-width: none; }
.pd-ver-mais { display: flex; margin: 12px 16px 0; border-radius: var(--r-full); }

/* ── Cartões: brancos, borda fina, raio 16 ── */
.production-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); margin: 0 16px; overflow: hidden; }
.card-agendado { margin-bottom: 12px; }
.card-locked { opacity: .8; border-style: dashed; }
.lote-card-content { display: grid; gap: 10px; padding: 14px; }
.lote-hdr-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; width: 100%; }
.lote-info { flex: 1; min-width: 0; }
.lote-titulo { display: block; margin: 0; font: 400 var(--fs-4xl)/1.25 var(--font-display); font-synthesis: none; color: var(--ink); white-space: normal; overflow-wrap: break-word; }
.lote-meta--apoio { margin: 2px 0 0; color: var(--ink-soft); font-size: var(--fs-sm); line-height: 1.4; overflow-wrap: break-word; }

/* Pílulas de estado */
.lbadge { flex-shrink: 0; max-width: 100%; white-space: nowrap; font-size: var(--fs-sm); font-weight: 700; padding: 5px 10px; border-radius: var(--r-full); border: 0; display: inline-flex; align-items: center; gap: 5px; }
.lbadge-scheduled { background: var(--accent-soft); color: var(--accent); }
.pd-pilula-status { background: var(--accent-soft); color: var(--accent); }
.lbadge-warning { background: var(--red-bg); color: var(--red); }

/* Sabores do lote */
.pd-receitas-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.pd-receita-chip { max-width: 100%; background: var(--accent-soft); color: var(--ink); border-radius: var(--r-full); padding: 5px 10px; font-size: var(--fs-sm); line-height: 1.3; overflow-wrap: break-word; }
.pd-receita-chip b { font-weight: 800; font-variant-numeric: tabular-nums; }

/* Ações: botão largo + "⋯" circular */
.pd-card-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pd-card-actions .btn { min-height: 48px; border-radius: var(--r-full); }
.pd-card-actions .btn-primary { background: var(--ink); }
.pd-card-actions .pd-mais { width: 48px; min-width: 48px; padding: 0; border-radius: 50%; border: 1px solid var(--border2); background: var(--surface); color: var(--ink); font-size: var(--fs-xl); flex-shrink: 0; }
.pd-produzir { flex: 1; gap: 8px; }
.pd-cancelar-edicao { min-width: 96px; }
.pd-mais-item { width: 44px; height: 44px; flex-shrink: 0; border: 0; border-radius: 50%; background: transparent; color: var(--brown-mid); font-size: var(--fs-xl); cursor: pointer; }
.pd-mais-item:active { background: var(--accent-soft); }

/* ── "Feitos": cartões escaneáveis (título + total / data + sabores / resumo / atalhos) ── */
.pd-feitos { gap: 8px; }
.card-feito { margin-bottom: 0; }
.pd-feito-toggle { width: 100%; display: flex; flex-direction: column; align-items: stretch; gap: 3px; padding: 14px 14px 10px; border: 0; background: transparent; color: inherit; text-align: left; font: inherit; cursor: pointer; }
.pd-feito-l1 { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; }
.pd-feito-titulo { flex: 1; min-width: 0; color: var(--ink); font: 800 var(--fs-xl)/1.3 var(--font); overflow-wrap: break-word; }
.pd-total-badge { flex-shrink: 0; padding: 3px 10px; border-radius: var(--r-full); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-sm); font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pd-feito-l2 { color: var(--ink-soft); font-size: var(--fs-sm); font-weight: 600; }
.pd-feito-l3 { color: var(--ink-soft); font-size: var(--fs-sm); line-height: 1.4; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.pd-feito-travado { padding: 0 14px 14px; }

.pd-feito-rodape { display: flex; align-items: center; justify-content: flex-end; gap: 6px; padding: 4px 8px; border-top: 1px solid var(--border); }
.pd-rodape-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 10px; border: 0; border-radius: var(--r-full); background: transparent; color: var(--accent); font: 700 var(--fs-sm) var(--font); white-space: nowrap; cursor: pointer; }
.pd-rodape-btn:active { background: var(--accent-soft); }
.pd-rodape-btn:disabled { opacity: .5; cursor: default; }
.pd-rodape-btn--detalhes { margin-right: auto; color: var(--ink-soft); }
.pd-rodape-btn i { font-size: var(--fs-sm); }

.pd-detalhe-acoes { padding: 10px 14px 14px; }
.pd-detalhe-acoes .btn { min-height: 48px; border-radius: var(--r-full); }

/* ── Itens do lote ── */
.lote-body { border-top: 1px solid var(--border); background: var(--bg); }
.item-linha { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 14px; min-height: 52px; }
.lote-body > .item-linha { border-bottom: 1px solid var(--border); }
.lote-body > .item-linha:last-child { border-bottom: none; }
.item-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.item-nome { font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); }
.item-qtd { font-size: var(--fs-lg); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--brown); flex-shrink: 0; }
.item-qtd small { font-size: var(--fs-sm); font-weight: 600; color: var(--ink-soft); }
.item-edit-inline { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.item-qty-input { width: 72px; min-height: 44px; padding: 8px 6px; border-radius: var(--r-sm); border: 1.5px solid var(--brown); font: 800 var(--fs-lg) var(--font); font-variant-numeric: tabular-nums; text-align: center; background: var(--surface); }
.item-edit-ok { width: 44px; height: 44px; border-radius: var(--r-sm); background: var(--brown); color: var(--surface); border: none; font-size: var(--fs-md); display: flex; align-items: center; justify-content: center; cursor: pointer; }


/* ── Foco visível e movimento reduzido ── */
.pd-dia-banner:focus-visible, .pd-feito-toggle:focus-visible, .pd-rodape-btn:focus-visible, .pd-detalhe-acoes .btn:focus-visible, .pd-mais-item:focus-visible,
.pd-card-actions .btn:focus-visible, .pd-ver-mais:focus-visible, .item-edit-ok:focus-visible {
  outline: 3px solid var(--gold-dark); outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
</style>