<template>
  <div class="shell" :class="{ 'shell--bete': perfilInfo?.tipo === 'caderneta' || perfilInfo?.tipo === 'consulta' }">

    <!-- ══ CONFIGURAÇÃO DO APARELHO (1ª abertura, ou editar nome/tipo) ═══
         Cada aparelho diz quem é (Vendedor ou Admin) e daí em diante só abre o módulo dele. -->
    <ConfigurarAparelho
      v-if="aparelhoCarregado && (!aparelho || editandoAparelho)"
      :edicao="!!aparelho"
      @pronto="aoConfigurarAparelho"
      @cancelar="editandoAparelho = false"
    />

    <!-- Onboarding de negócio (P3): só primeiro acesso do Admin com
         banco zerado. Bete não vê; quem já tem dados nunca vê. -->
    <OnboardingNegocio
      v-if="mostrarOnboarding && perfilInfo?.tipo === 'admin' && !editandoAparelho"
      @pronto="mostrarOnboarding = false"
    />

    <!-- ══ MODO ADMIN ═══════════════════════════════════════════ -->
    <template v-if="perfilInfo?.tipo === 'admin'">
      <!-- Admin temporário (aparelho vendedor): faixa fixa fora da área que
           rola, visível em qualquer tela do Admin, com a saída sempre à mão —
           nunca entregar o aparelho da Bete ainda em Admin sem perceber. -->
      <div v-if="modoAdminTemporario" class="admin-temp-faixa" role="status">
        <span class="admin-temp-txt"><i class="fas fa-lock-open" aria-hidden="true"></i> Modo Admin temporário</span>
        <button type="button" class="admin-temp-sair" @click="voltarParaVendas">Sair</button>
      </div>
      <!-- Cabeçalho SaaS limpo: cada tela traz só título (+ voltar nas
           secundárias) e sync discreto (TelaHeader/CabecalhoAcoes).
           Logo/empresa só no Painel. Ao rolar, .main--rolando só mostra
           a divisória do cabeçalho fixo, sem mudar a altura (main.css). -->
      <main ref="mainEl" class="main" :data-nav="s.navDir" @scroll.passive="aoRolarMain">
        <TabReceitas     v-if="abasVisitadas.receitas" v-show="s.tab === 'receitas'" />
        <TabProducao     v-if="abasVisitadas.producao" v-show="s.tab === 'producao'" />
        <TabPainel       v-if="abasVisitadas.painel" v-show="s.tab === 'painel'" :modulos="perfilInfo.modulos" />
        <TabInsumos      v-if="abasVisitadas.insumos" v-show="s.tab === 'insumos'" />
        <TabInteligencia v-if="abasVisitadas.inteligencia" v-show="s.tab === 'inteligencia'" />
        <TabFinanceiro   v-if="abasVisitadas.financeiro" v-show="s.tab === 'financeiro'" />
        <TabCozinha      v-if="abasVisitadas.cozinha" v-show="s.tab === 'cozinha'" />
        <TabBriefing     v-if="abasVisitadas.briefing" v-show="s.tab === 'briefing'" />
        <TabClientes     v-if="abasVisitadas.clientes" v-show="s.tab === 'clientes'" />
        <TabAjustes      v-if="abasVisitadas.ajustes" v-show="s.tab === 'ajustes'" />
        <TabEtiquetas    v-if="abasVisitadas.etiquetas" v-show="s.tab === 'etiquetas'" />
        <TabCardapio     v-if="abasVisitadas.cardapio" v-show="s.tab === 'cardapio'" />
        <TabPedidos      v-if="abasVisitadas.pedidos" v-show="s.tab === 'pedidos'" />
        <TabKits         v-if="abasVisitadas.kits" v-show="s.tab === 'kits'" />
      </main>

      <AppNav :modulos="perfilInfo.modulos" />

      <!-- FAB contextual — canto inferior direito, acima da nav -->
      <Transition name="fab-pop">
        <button
          v-if="fabConfig"
          class="fab" :class="`fab--${s.tab}`"
          :title="fabConfig.label"
          :aria-label="fabConfig.label"
          @click="fabConfig.action()"
        >
          <i :class="fabConfig.icon"></i>
        </button>
      </Transition>


      <!-- Sync do Admin vive no cabeçalho de cada tela (CabecalhoAcoes);
           perfil é atalho do Painel, fora do cabeçalho. -->
    </template>

    <!-- ══ MODO BETE (Caderneta) ═══════════════════════════════ -->
    <template v-if="perfilInfo?.tipo === 'caderneta'">
      <main class="main main--bete">
        <!-- Aparelho Vendedor: o botão do cabeçalho abre "Este aparelho", não troca de perfil. -->
        <TabCaderneta @trocar-perfil="mostrarAparelho = true" />
      </main>

      <!-- O indicador de sync da Bete agora é um botão no cabeçalho do Início
           (TabCaderneta.vue), não mais uma bolinha flutuante. -->

    </template>

    <!-- ══ VENDAS SOMENTE CONSULTA (aparelho Admin) ═════════════ -->
    <template v-if="perfilInfo?.tipo === 'consulta'">
      <main class="main main--bete">
        <TabVendasConsulta @voltar="voltarAoAdmin" />
      </main>
    </template>

    <AparelhoSheet
      v-if="mostrarAparelho"
      @fechar="mostrarAparelho = false"
      @abrir-admin="abrirAdminTemporario"
      @editar-aparelho="editarAparelho"
    />

    <!-- ─── Confirmação Global (compartilhada) ────────────────── -->
    <ConfirmDialog />

    <!-- Aviso de nova versão do app (PWA) -->
    <AtualizacaoBanner />

    <!-- Toast global -->
    <Transition name="fade" mode="out-in">
      <div
        v-if="s.toast"
        :key="s.toast.id"
        class="toast"
        :class="[`toast-${s.toast.tipo}`, { 'toast--sutil': perfilInfo?.tipo === 'caderneta' }]"
        :role="s.toast.tipo === 'error' ? 'alert' : 'status'"
      >
        {{ s.toast.msg }}
      </div>
    </Transition>

    <!-- Loader global -->
    <Transition name="fade">
      <div v-if="s.loading" class="loader-overlay">
        <div class="spinner"></div>
        <p>Carregando dados…</p>
        <!-- Saída de emergência: se a carga demorar demais, dá para recarregar sem fechar o app -->
        <template v-if="loaderLento">
          <p class="loader-lento">Está demorando mais que o normal.</p>
          <button type="button" class="btn btn-secondary" @click="recarregarApp">
            <i class="fas fa-rotate-right"></i> Recarregar
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, computed, ref, provide, watch, nextTick } from 'vue'
import { useStore } from './store.js'
import { useAndroidBackGuard } from './composables/useAndroidBackGuard.js'
import { useVoltarAndroid } from './composables/useVoltarAndroid.js'
import { garantirSentinelaVoltar } from './composables/overlayHistory.js'
import { tentarReconectarSilenciosamente, iniciarRenovacaoPorToque } from './services/googleDriveBackup.js'
import { iniciarMonitorPedidosSite } from './services/pedidosSite.js'
import { sincronizarProducaoAgendada } from './services/producaoAgendada.js'
import { sincronizarServidorSePiloto } from './services/syncServidor.js'
import AppNav         from './components/AppNav.vue'
import ConfirmDialog  from './components/ConfirmDialog.vue'
import AtualizacaoBanner from './components/AtualizacaoBanner.vue'
import ConfigurarAparelho from './views/ConfigurarAparelho.vue'
import OnboardingNegocio from './components/OnboardingNegocio.vue'
import { deveMostrarOnboarding } from './services/onboarding.js'
import AparelhoSheet  from './components/AparelhoSheet.vue'
import { aparelho, aparelhoCarregado, carregarAparelho } from './store/aparelho.js'
import {
  TabReceitas, TabProducao, TabPainel, TabInsumos, TabInteligencia, TabFinanceiro,
  TabCozinha, TabAjustes, TabBriefing, TabEtiquetas, TabCardapio, TabPedidos, TabKits, TabCaderneta, TabVendasConsulta, TabClientes
} from './views/abasAsync.js'

const s = useStore()

// ── FAB contextual ──────────────────────────────────────────
const fabConfig  = ref(null)
const fabOwnerId = ref(null)
provide('registerFab', (config, ownerId) => {
  fabOwnerId.value = ownerId
  fabConfig.value  = config
})
provide('unregisterFab', (ownerId) => {
  if (fabOwnerId.value === ownerId) {
    fabConfig.value  = null
    fabOwnerId.value = null
  }
})

// ── Perfil ─────────────────────────────────────────────────
const perfil = ref(null) // null = ainda não entrou (carregando / aparelho sem configuração)

// Resolve o perfil atual ('ym' = Admin, 'bete' = Vendas) para o "tipo" de
// casca que a tela deve montar.
// Aparelho Vendedor só abre a Caderneta. A única exceção é o "modo Admin temporário"
// (liberado pelo PIN, para restaurar dados etc.), que some ao sair ou reabrir o app.
const mostrarAparelho = ref(false)
const editandoAparelho = ref(false)
const mostrarOnboarding = ref(false)
const modoAdminTemporario = ref(false)

const perfilInfo = computed(() => {
  if (!aparelho.value) return null
  const vendedor = aparelho.value.papel === 'vendedor'
  if (vendedor && !modoAdminTemporario.value && perfil.value !== 'bete') return null
  if (perfil.value === 'ym') return { tipo: 'admin', modulos: s.perfis.ym.modulos }
  // 'bete' = Vendas: no aparelho do vendedor é a Caderneta completa; no Admin, só consulta.
  if (perfil.value === 'bete') return { tipo: vendedor ? 'caderneta' : 'consulta' }
  return null
})

// ── Abas sob demanda ───────────────────────────────────────
// Cada aba só é montada (e seu código só é baixado) na 1ª vez que é aberta.
// Depois disso continua montada com v-show, como antes — o estado dela
// (filtros, formulários, rascunhos) não se perde ao trocar de aba.
// Ao sair do perfil (volta pra seleção), zera: o próximo perfil começa leve.
const abasVisitadas = reactive({})

// Pedidos e Montar Kits são telas próprias (TabPedidos/TabKits), como
// qualquer aba: a visível é sempre s.tab, sem tela de origem por baixo.

watch([() => s.tab, perfilInfo], ([tab, info]) => {
  if (info?.tipo !== 'admin') {
    for (const k of Object.keys(abasVisitadas)) delete abasVisitadas[k]
    return
  }
  abasVisitadas[tab] = true
}, { immediate: true })

// Pedidos pro Cardápio que NÃO trocam de aba ('novo-pedido' do FAB do
// Painel, 'publicar' de Receitas): monta o Cardápio escondido mesmo sem
// a pessoa ter passado por ele — ele consome o pedido uma vez e abre a
// tela cheia de balcão / publica, sem cair na lista antes.
watch(() => s.pedidoNavegacao, (pedido) => {
  if (pedido?.destino === 'cardapio'
    && (pedido.modo === 'novo-pedido' || pedido.modo === 'publicar')
    && perfilInfo.value?.tipo === 'admin') abasVisitadas.cardapio = true
})

// Rolagem: todas as telas dividem o mesmo <main>. Trocar de aba sempre
// volta ao início da tela (pedido do Yves, vale pro app inteiro).
const mainEl = ref(null)
// Divisória do cabeçalho ao rolar: classe direto no <main> (sem re-render),
// com histerese (liga >24px, desliga <4px) pra não piscar no limiar.
function aoRolarMain() {
  const el = mainEl.value
  if (!el) return
  if (el.scrollTop > 24) el.classList.add('main--rolando')
  else if (el.scrollTop < 4) el.classList.remove('main--rolando')
}
function voltarAoInicio() {
  nextTick(() => {
    if (mainEl.value) { mainEl.value.scrollTop = 0; mainEl.value.classList.remove('main--rolando') }
    document.querySelectorAll('.modal-body, .vc-corpo, .tp-corpo').forEach(el => { el.scrollTop = 0 })
  })
}
watch(() => s.tab, voltarAoInicio)
// Abas internas (Financeiro, Vendas, Pedidos, receita etc.): qualquer
// toque numa aba volta a rolagem ao início depois da troca.
function aoTocarAba(e) {
  if (e.target.closest('.aba-btn, .vc-aba, .seg-btn, [role="tab"]')) voltarAoInicio()
}
onMounted(() => document.addEventListener('click', aoTocarAba, true))
onUnmounted(() => document.removeEventListener('click', aoTocarAba, true))

async function onSelecionarPerfil(p) {
  // Para a Bete: antes de abrir, traz o que outro aparelho tiver salvo no
  // Drive (se não há alterações pendentes aqui). Antes ela só ENVIAVA ao
  // entrar — um app que ficou aberto por horas mandava a foto velha por
  // cima do que o outro aparelho tinha feito. O limite de 4 s evita travar
  // a entrada com internet ruim.
  if (p === 'bete' && aparelho.value?.papel === 'vendedor' && s.googleDriveConfigured) {
    await Promise.race([s.iniciarSync(), new Promise(resolve => setTimeout(resolve, 4000))])
    perfil.value = p
    if (s.hasLocalChanges) s.syncImediato()
    return
  }
  perfil.value = p
}

// Aparelho Admin: o app já abre direto no Admin. As vendas (somente consulta)
// são um atalho no cabeçalho; "voltar" traz de volta ao Admin.
function abrirVendasConsulta() { perfil.value = 'bete' }
function voltarAoAdmin() { perfil.value = 'ym' }

function voltarParaVendas() {
  modoAdminTemporario.value = false
  perfil.value = 'bete'
  if (s.hasLocalChanges) s.syncImediato()
}

function abrirAdminTemporario() {
  mostrarAparelho.value = false
  modoAdminTemporario.value = true
  perfil.value = 'ym'
  s.setTab('ajustes')
}

function editarAparelho() {
  mostrarAparelho.value = false
  editandoAparelho.value = true
}

// Depois de configurar (ou mudar) o aparelho: entra direto no que ele vai usar.
async function aoConfigurarAparelho() {
  editandoAparelho.value = false
  modoAdminTemporario.value = false
  await entrarConformeAparelho()
}

async function entrarConformeAparelho() {
  if (aparelho.value?.papel === 'vendedor') {
    mostrarOnboarding.value = false
    await onSelecionarPerfil('bete')
  } else if (aparelho.value?.papel === 'admin') {
    perfil.value = 'ym'
    // Wizard só no primeiro acesso zerado; falha de leitura não trava a entrada.
    mostrarOnboarding.value = await deveMostrarOnboarding(s, 'admin').catch(() => false)
  }
}

// Primeira configuração do aparelho: entra no módulo assim que `aparelho` é gravado.
// Não dá para depender só do evento `pronto` do ConfigurarAparelho: `salvarAparelho()`
// preenche `aparelho`, o `v-if` da tela fecha e desmonta o componente ANTES de o
// `emit('pronto')` rodar — e o Vue ignora emit de componente já desmontado. Resultado:
// `perfil` ficava null e a tela em branco até recarregar (onMounted chamava
// entrarConformeAparelho). Na edição (`editandoAparelho`) a tela continua montada e o
// `pronto` chega normalmente, então não entra aqui.
watch(aparelho, (novo) => {
  if (novo && perfil.value === null && !editandoAparelho.value) entrarConformeAparelho()
})

// Troca do TIPO do aparelho (Admin ⇄ Vendedor) feita fora do fluxo acima — por exemplo, pela
// tela Ajustes do Admin, que grava o novo tipo mas não avisa o App. Sem isto o `perfil` ficava
// no antigo ('ym') enquanto o aparelho já era Vendedor: `perfilInfo` virava null (tela vazia)
// até recarregar a página. Aqui o App entra sozinho no perfil do novo tipo.
// Na edição feita pelo próprio App (`editandoAparelho`), quem entra é `aoConfigurarAparelho`.
watch(() => aparelho.value?.papel, (novo, antigo) => {
  if (!novo || !antigo || novo === antigo) return   // só quando um aparelho JÁ configurado muda de tipo
  if (editandoAparelho.value) return
  mostrarAparelho.value = false
  modoAdminTemporario.value = false
  entrarConformeAparelho()
})

// Atalho de perfil do PAINEL (fora dos cabeçalhos, onde cortava título/resumo).
// Aparelho Admin: abre as vendas em somente consulta. No modo Admin
// temporário do aparelho vendedor quem sai é a faixa fixa no topo de
// qualquer tela — sem repetir a saída num cartão do Painel.
const atalhoPerfil = computed(() => {
  if (!aparelho.value || perfil.value !== 'ym') return null
  if (aparelho.value.papel === 'vendedor') return null
  const nome = s.perfis.bete.nome || 'Bete'
  return {
    // Nome padrão do perfil é "Vendas": "Vendas da Vendas" não diz nada.
    label: nome === 'Vendas' ? 'Caderneta de vendas' : `Vendas da ${nome}`,
    descricao: 'Lojas, clientes e cobranças · somente consulta',
    icone: 'fa-book-open',
    acao: abrirVendasConsulta
  }
})
provide('atalhoPerfil', atalhoPerfil)

// ── Sync ─────────────────────────────────────────────────
// Nota: para a Bete, o sync já dispara em cada alteração real de dados
// (ver s.syncImediato() nas funções de salvar/receber/quitar/excluir em
// TabCaderneta.vue). Não sincronizamos aqui de novo ao voltar o foco —
// isso disparava um sync extra a cada troca de tela ou volta do WhatsApp,
// mesmo sem nada ter mudado.
let escondidoDesde = 0
const REVERIFICAR_APOS_MS = 5 * 60_000
// Loader travado: depois de ~12 s oferece "Recarregar" (não perde nada: os dados ficam salvos no aparelho)
const loaderLento = ref(false)
let _timerLoaderLento = null
watch(() => s.loading, (ligado) => {
  clearTimeout(_timerLoaderLento)
  loaderLento.value = false
  if (ligado) _timerLoaderLento = setTimeout(() => { loaderLento.value = true }, 12000)
})
const recarregarApp = () => location.reload()

const onVisibilityChange = async () => {
  if (document.visibilityState === 'hidden') {
    escondidoDesde = Date.now()
    s.salvarBackupLocalAgora() // grava já a cópia na pasta local, sem esperar o intervalo
    return
  }
  if (document.visibilityState === 'visible') {
    sincronizarPiloto()
    if (perfilInfo.value?.tipo === 'admin') {
      await s.iniciarSync()
    } else if (perfilInfo.value?.tipo === 'consulta') {
      // A própria tela de consulta atualiza ao voltar (TabVendasConsulta).
    } else if (perfilInfo.value?.tipo === 'caderneta' && escondidoDesde && Date.now() - escondidoDesde > REVERIFICAR_APOS_MS) {
      // Bete: só reconfere o Drive se ficou um tempo fora do app (voltar do
      // WhatsApp em segundos não precisa) — evita enviar por cima de algo novo.
      await s.iniciarSync()
    }
  }
}

// Piloto offline-first (etapa 3): só roda se ligado neste aparelho; o Drive
// continua em paralelo. Falha aqui não bloqueia nada — a fila fica guardada.
const sincronizarPiloto = () => { sincronizarServidorSePiloto().catch(() => {}) }
// Snapshot/delta aplicado no Dexie: a tela recarrega na hora, sem o
// usuário precisar fechar e reabrir para ver os dados que chegaram.
const aoSyncServidorAplicado = () => { s.recarregarAposSyncServidor().catch(() => {}) }

// Voltou a internet: envia o que ficou pendente enquanto estava offline.
const onOnline = () => { if (s.hasLocalChanges) s.syncImediato(); sincronizarPiloto() }

// Impede que o botão/gesto "Voltar" do Android feche o app de primeira —
// o primeiro toque navega para a aba inicial; só sai do app a partir dela.
useAndroidBackGuard({
  getTab: () => s.tab,
  setTab: (t) => s.setTab(t),
  tabInicial: 'painel',
  voltar: () => s.voltar(),
})
// Editar nome/tipo do aparelho é tela sobreposta: "Voltar" cancela a edição.
// (Na 1ª configuração não há para onde voltar, então não registra.)
useVoltarAndroid(computed(() => editandoAparelho.value), () => { editandoAparelho.value = false })
// Fora do Painel sempre há sentinela: mesmo que um "Voltar" no Painel a tenha
// consumido (próximo sairia do app), trocar de aba rearma para o "Voltar"
// desfazer um passo de navegação em vez de sair.
watch(() => s.tab, (t) => { if (t !== 'painel') garantirSentinelaVoltar() })

// Pedidos feitos no site: o app confere o servidor enquanto está aberto. Sem a chave do
// servidor em Ajustes isto não faz nada. Pedido novo vira aviso + vai pro Drive (outros aparelhos).
let pararMonitorPedidosSite = null
// Acesso ao Google Drive: renova no toque quando vence e sincroniza o que ficou esperando.
let pararRenovacaoDrive = null
function aoTokenDriveRenovado() { s.agendarSync?.(); s.syncImediato?.() }
// Pedido mudou em OUTRO aparelho (reagendado, cancelado, entregue): recalcula o lote agendado dessas datas.
// Primeiro sincroniza o Drive, para este aparelho já ter os pedidos de balcão antes de calcular.
async function aoMudarDatasDePedidos(e) {
  const datas = e?.detail?.datas || []
  if (!datas.length) return
  try {
    if (s.googleDriveConfigured) await s.syncImediato?.()
    await sincronizarProducaoAgendada(s, datas, { silencioso: true })
    if (s.googleDriveConfigured) s.syncImediato?.()
  } catch { /* a próxima mudança tenta de novo */ }
}
// Drive: confere de tempos em tempos (só quando o app está visível) se outro aparelho salvou algo
let timerDrive = null
const INTERVALO_DRIVE_MS = 30_000
function iniciarConsultaDrive() {
  timerDrive = setInterval(() => {
    if (document.visibilityState !== 'visible') return
    const tipo = perfilInfo.value?.tipo
    if (tipo === 'admin' || tipo === 'caderneta') s.verificarDriveMudou?.()
  }, INTERVALO_DRIVE_MS)
}
function aoChegarPedidosDoSite(qtd, atualizados = 0) {
  if (qtd > 0) s.notify?.(qtd === 1 ? 'Novo pedido do site!' : `${qtd} novos pedidos do site!`, 'success')
  window.dispatchEvent(new CustomEvent('pedidos-site:novos'))
  if (s.googleDriveConfigured) { s.agendarSync?.(); s.syncImediato?.() }
}

onMounted(async () => {
  window.addEventListener('sync-servidor:aplicado', aoSyncServidorAplicado)
  await s.init()
  await carregarAparelho()
  await entrarConformeAparelho()
  sincronizarPiloto()
  tentarReconectarSilenciosamente()
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('online', onOnline)
  pararMonitorPedidosSite = iniciarMonitorPedidosSite({ aoChegar: aoChegarPedidosDoSite, intervaloMs: 15000 })
  pararRenovacaoDrive = iniciarRenovacaoPorToque()
  window.addEventListener('pedidos-site:datas', aoMudarDatasDePedidos)
  iniciarConsultaDrive()
  window.addEventListener('google-drive:token-renovado', aoTokenDriveRenovado)
})

onUnmounted(() => {
  window.removeEventListener('mousemove', onMouseDragMove)
  window.removeEventListener('mouseup', onMouseDragEnd)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  window.removeEventListener('online', onOnline)
  pararMonitorPedidosSite?.()
  pararRenovacaoDrive?.()
  window.removeEventListener('pedidos-site:datas', aoMudarDatasDePedidos)
  clearInterval(timerDrive)
  window.removeEventListener('google-drive:token-renovado', aoTokenDriveRenovado)
  window.removeEventListener('sync-servidor:aplicado', aoSyncServidorAplicado)
})
</script>

<style scoped>
/* ── Posições fixas dos elementos flutuantes (sem colisão) ─────
   
   Zona superior (topo, fora do conteúdo):
     Toast           → topo-centro, z mais alto, some sozinho
     Sync            → no cabeçalho de cada tela (não flutua)

   Zona inferior (acima da nav = bottom: 64px + gap):
     FAB             → canto direito  (bottom: 80px, right: 16px)
     Timer           → canto esquerdo (bottom: 80px, left: 16px)  ← posição inicial
     
   Não sobrepõem porque estão em lados opostos.
   O timer é arrastável — se o usuário mover para a direita pode colidir
   com o FAB, mas só se arrastar intencionalmente.
──────────────────────────────────────────────────────────────── */

/* ── Faixa do Admin temporário ─────────────────────────────
   Fora do <main> que rola: fica fixa no topo em qualquer tela do
   Admin. Uma linha só em 360px; Sair com alvo de 44px. */
.admin-temp-faixa {
  flex-shrink: 0;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: max(6px, env(safe-area-inset-top)) 12px 6px 16px;
  background: var(--ink); color: var(--surface);
}
.admin-temp-txt {
  display: inline-flex; align-items: center; gap: 8px; min-width: 0;
  font-size: var(--fs-md); font-weight: 800; white-space: nowrap;
}
.admin-temp-sair {
  flex-shrink: 0; min-height: 44px; padding: 0 18px;
  border: 1px solid var(--surface); border-radius: var(--r-full);
  background: transparent; color: var(--surface);
  font-family: var(--font); font-size: var(--fs-md); font-weight: 800; cursor: pointer;
}
.admin-temp-sair:active { transform: scale(.96); }

/* ── FAB ─────────────────────────────────────────────────── */
.fab {
  position: fixed;
  bottom: var(--fab-bottom);
  right: var(--fab-right);
  width: var(--fab-size); height: var(--fab-size);
  border-radius: 50%;
  background: var(--accent);
  color: var(--surface);
  border: none;
  font-size: var(--fs-3xl);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 3px 12px rgba(95,45,47,.3);
  z-index: calc(var(--z-header) + 5);
  cursor: pointer;
  transition: transform var(--t), box-shadow var(--t);
}
.fab:active { transform: scale(.91); box-shadow: 0 2px 8px rgba(95,45,47,.2); }
.fab-pop-enter-active { animation: fab-in .22s cubic-bezier(.34,1.56,.64,1); }
.fab-pop-leave-active { animation: fab-in .15s ease-in reverse; }
@keyframes fab-in {
  from { opacity:0; transform: scale(.4); }
  to   { opacity:1; transform: scale(1); }
}

</style>
