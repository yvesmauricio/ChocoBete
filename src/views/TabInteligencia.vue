<template>
  <div class="tab-inteligencia">
    <TelaHeader titulo="Inteligência" voltar>
      <!-- ── Seções da aba (mesmo padrão de navegação do Financeiro) ── -->
      <div v-if="temBaseInteligencia" ref="abaStripEl" class="aba-nav">
        <button v-for="a in ABAS" :key="a.id" type="button" class="aba-btn"
          :ref="el => setAbaRef(el, a.id)" :class="{ active: secao === a.id }" :data-id="a.id" @click="secao = a.id">
          <i :class="a.icon"></i> {{ a.label }}
        </button>
      </div>
    </TelaHeader>

    <section class="tab-content">
      <div v-if="s.loading" class="loading-box">
        <div class="spinner spinner-sm"></div>
      </div>
      <template v-else>

        <div id="int-topo" class="int-topo"></div>

        <!-- ══ RESUMO · CLIENTES · PRODUTOS: o Guia do negócio mostra uma parte de cada vez ══ -->
        <GuiaNegocio v-show="SECOES_GUIA.includes(secao)" :secao="secao" @secao="secao = $event" />

        <!-- ══ PREÇOS: uma conta só, com os custos reais do negócio ══ -->
        <PrecoCerto v-show="secao === 'precos'" />

        <!-- ══ INVESTIR: proposta Pix MEI com os números do negócio ══ -->
        <PropostaInvestimento v-show="secao === 'investir'" :coletar="coletarDados" @prompt-ia="entregarPrompt" />

        <!-- ══ CONSULTAR IA ══ -->
        <div v-show="secao === 'ia'" class="int-bloco">
          <div class="int-bloco-titulo"><i class="fas fa-robot"></i> Conversar com uma IA sobre o meu negócio</div>
          <div class="ia-grid-int">
            <button v-for="p in PROMPTS" :key="p.id" class="ia-btn-int" :disabled="preparandoIA || semDadosIA" @click="dispararPrompt(p)">
              <div class="ia-btn-ico-int" :style="{ background: p.bg, color: p.cor }">
                <i :class="p.icon"></i>
              </div>
              <div class="ia-btn-body-int">
                <div class="ia-btn-titulo-int">{{ p.titulo }}</div>
                <div class="ia-btn-sub-int">{{ p.sub }}</div>
              </div>
              <i class="fas fa-chevron-right" style="color:var(--muted);font-size: var(--fs-sm);flex-shrink:0"></i>
            </button>
          </div>
          <div v-if="semDadosIA" class="ia-hint-int" role="status">
            <i class="fas fa-circle-info"></i>
            Ainda não há dados para analisar: cadastre uma receita, registre vendas ou importe um extrato. Com os primeiros números, os textos para a IA liberam aqui.
          </div>
          <div v-if="semDadosIA" class="int-acoes-vazio">
            <button type="button" class="btn btn-primary btn-sm" @click="cadastrarReceita">
              <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar receita
            </button>
            <button type="button" class="btn btn-secondary btn-sm" @click="importarExtrato">
              <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
            </button>
          </div>
          <div v-else class="ia-hint-int">
            <i class="fas fa-info-circle"></i>
            O texto sai com seus números (vendas, margens, custos). Clientes vão só com iniciais — nomes e telefones não são enviados.
          </div>
        </div>

      </template>

      <!-- ══ MODAL SELETOR DE IA ══ -->
      <BaseModal v-if="modalIA" title="Abrir na sua IA preferida" @close="modalIA = false">
        <div class="modal-inner">
          <p class="hint mb-16">O texto com seus dados foi copiado! Escolha onde deseja colar para analisar:</p>

          <div class="ia-selector-grid">
            <button v-for="ai in listaAIs" :key="ai.id" class="ia-choice-btn" @click="abrirIA(ai)">
              <div class="ia-choice-ico" :class="ai.id">
                <i :class="ai.icon"></i>
              </div>
              <span>{{ ai.nome }}</span>
            </button>
          </div>
          <div class="ia-hint-int mt-24">
            <i class="fas fa-info-circle"></i>
            Se o texto não aparecer sozinho, basta <strong>Colar</strong> no chat.
          </div>
        </div>
      </BaseModal>
    </section>
  </div>
</template>

<script setup>
import TelaHeader from '../components/TelaHeader.vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useStore } from '../store.js'
import { useTabScroll } from '../composables/useTabScroll.js'
import { db, listarPedidosCardapio } from '../db.js'
import BaseModal from '../components/BaseModal.vue'
import GuiaNegocio from '../components/GuiaNegocio.vue'
import PrecoCerto from '../components/PrecoCerto.vue'
import PropostaInvestimento from '../components/PropostaInvestimento.vue'
import { hoje, getLojas } from '../composables/useCaderneta.js'
import {
  criarCustoDoItem, analisarClientes, clientesQueSumiram, analisarProdutos,
  combosFrequentes, resumoDoMes, analisarLojas,
} from '../modules/guiaNegocio.js'
import { baseFinanceira, riscoFiado, listaPrecoCerto } from '../modules/precoCerto.js'
import { conciliar } from '../modules/conciliacao.js'
import { analisarSaude } from '../modules/saudeFinanceira.js'
import { carregarAtribuicoesDas } from '../composables/useDasAtribuicoes.js'
import { analisarProducao } from '../modules/producaoSemanal.js'
import { analisarRealidade } from '../modules/realidadeExtrato.js'
import { PROMPTS, montarContexto, gerarPrompt } from '../modules/promptsIA.js'
import { analisarClientesPedidos } from '../modules/analisePedidosClientes.js'
import { faturadoParaProposta } from '../modules/propostaInvestimento.js'

const s = useStore()

// ── Seções da aba ───────────────────────────────────────────
const ABAS = [
  { id: 'acoes',    label: 'Ações',    icon: 'fas fa-list-check' },
  { id: 'resumo',   label: 'Resumo',   icon: 'fas fa-gauge-high' },
  { id: 'clientes', label: 'Clientes', icon: 'fas fa-users' },
  { id: 'produtos', label: 'Produtos', icon: 'fas fa-cookie-bite' },
  { id: 'precos',   label: 'Preços',   icon: 'fas fa-tag' },
  { id: 'investir', label: 'Investir', icon: 'fas fa-hand-holding-dollar' },
  { id: 'ia',       label: 'IA',       icon: 'fas fa-robot' },
]
const SECOES_GUIA = ['acoes', 'resumo', 'clientes', 'produtos']
const secao = ref('acoes')
// Sem receita nem lançamento, as seções somem: a tela é o vazio do Guia
// com o próximo passo. Voltam com o primeiro cadastro/extrato.
const temBaseInteligencia = computed(() =>
  s.receitas.some(r => !r.exemplo) || s.financeiro.length > 0 || (s.producoes || []).length > 0)
function cadastrarReceita() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'inteligencia' })
}
function importarExtrato() {
  s.navegar('financeiro', { modo: 'importar', origem: 'inteligencia' })
}
const { stripEl: abaStripEl, setTabRef: setAbaRef } = useTabScroll(secao)
// Ao trocar de seção, volta para o começo do conteúdo
watch(secao, () => nextTick(() => document.getElementById('int-topo')?.scrollIntoView({ block: 'start' })))

// Sem dado nenhum (banco zerado e nem fiado lançado) o prompt sairia
// afirmando um negócio sobre R$ 0: botões desabilitados com o motivo na tela.
const temFiado = ref(false)
onMounted(async () => {
  try { temFiado.value = (await db.cad_fiados.count()) > 0 } catch { /* sem caderneta neste aparelho */ }
})
const semDadosIA = computed(() => s.bancoVazio && !temFiado.value)

// ── Seletor de IA ───────────────────────────────────────────
const modalIA = ref(false)
const preparandoIA = ref(false)
const promptGerado = ref('')
// URLs com o texto inteiro podem ser cortadas em textos longos: nesses casos abre só a IA e a pessoa cola.
const LIMITE_URL = 6000
const listaAIs = [
  { id: 'gemini',   nome: 'Gemini',   icon: 'fas fa-wand-magic-sparkles', base: 'https://gemini.google.com/app', url: p => `https://gemini.google.com/app?q=${encodeURIComponent(p)}` },
  { id: 'chatgpt',  nome: 'ChatGPT',  icon: 'fas fa-comment-dots',        base: 'https://chatgpt.com/',          url: p => `https://chatgpt.com/?q=${encodeURIComponent(p)}` },
  { id: 'claude',   nome: 'Claude',   icon: 'fas fa-robot',               base: 'https://claude.ai/new',         url: p => `https://claude.ai/new?q=${encodeURIComponent(p)}` },
  { id: 'deepseek', nome: 'DeepSeek', icon: 'fas fa-brain',               base: 'https://chat.deepseek.com/',    url: () => 'https://chat.deepseek.com/' },
]

// Junta os mesmos números do Guia e do Preço certo (usado pelos prompts e pela proposta do Pix MEI)
async function coletarDados() {
  const [fiados, clientes, lojasBase, historicoPrecos, financeiro, producoes, pedidosCardapio, clientesPedidos] = await Promise.all([
    db.cad_fiados.toArray(), db.cad_clientes.toArray(), getLojas({ incluirArquivadas: true }), db.historico_precos_venda.toArray(), db.financeiro.toArray(), db.producoes.toArray(),
    listarPedidosCardapio(), db.clientes_pedidos.toArray().catch(() => []),
  ])
  const entradas = financeiro.filter(e => e.categoria === 'Receita de Vendas' && Number(e.valor) > 0)
  const conc = conciliar({ entradas, fiados, clientes, hoje: hoje() })
  const hj = hoje()
  const receitas = s.receitas.filter(r => !r.eh_intermediaria && !r.exemplo).map(r => {
    const info = s.getCustoInfo(r)
    return {
      uuid: r.uuid, nome: r.nome, categoria: r.categoria, tamanho: r.tamanho,
      custoUnit: info.custoTotal / (r.rendimento || 1), preco: Number(r.preco_sugerido || 0),
      custoCompleto: info.completo, faltandoCusto: info.faltando,
    }
  })
  const custoDoItem = criarCustoDoItem(receitas)
  // Produção semanal: usa TODAS as receitas (para reconhecer e descartar as intermediárias)
  const producao = analisarProducao({
    producoes, fiados, hoje: hj,
    receitas: s.receitas.filter(r => !r.exemplo).map(r => ({ uuid: r.uuid, nome: r.nome, categoria: r.categoria, unidade_rendimento: r.unidade_rendimento, eh_intermediaria: !!r.eh_intermediaria })),
  })
  const metaRetirada = Number(s.company?.meta_salario_mensal || 0)
  // Teto MEI só entra no texto se o cadastro disser que é MEI (CNPJ ou data
  // de abertura): o valor padrão de fábrica não afirma regime de ninguém.
  const ehMei = !!(s.company?.cnpj || s.company?.mei_data_abertura)
  const tetoMei = ehMei ? (Number(s.company?.teto_mei_anual) || 0) : 0
  const faturado = faturadoParaProposta({ relatorio: s.relatorioMensalMei, hoje: hj })
  const faturadoAno = faturado.valor
  const base = baseFinanceira({ relatorio: s.relatorioMensalMei, hoje: hj, metaRetirada })
  const risco = riscoFiado({ fiados, hoje: hj })
  const analise = analisarClientes({ fiados, clientes, lojas: lojasBase, hoje: hj })
  const mes = resumoDoMes({ fiados, custoDoItem, hoje: hj })
  const produtos = analisarProdutos({ fiados, custoDoItem, hoje: hj })
  // Extrato = verdade em dinheiro; Caderneta e produção = amostra para converter em unidades
  const realidade = analisarRealidade({ relatorio: s.relatorioMensalMei, conc, produtos, producao, fiados, hoje: hj })
  const contexto = montarContexto({
    empresa: s.company?.nome || '', hoje: hj,
    mes, base, risco,
    precos: listaPrecoCerto({ receitas, base, risco, fiados, historicoPrecos, hoje: hj }),
    produtos,
    clientes: analise, sumiram: clientesQueSumiram(analise),
    combosJuntos: combosFrequentes(fiados),
    lojas: analisarLojas({ fiados, lojas: lojasBase, hoje: hj }),
    canais: { meses: conc.meses, pagadores: conc.pagadoresAvista },
    saude: analisarSaude({
      financeiro, fiados, relatorio: s.relatorioMensalMei, producoes, hoje: hj, metaRetirada, dasAtribuicoes: await carregarAtribuicoesDas(),
      receitas: s.receitas.filter(r => !r.exemplo).map(r => ({ uuid: r.uuid, intermediaria: !!r.eh_intermediaria, custoUnit: s.getCustoTotal(r) / (r.rendimento || 1), preco: Number(r.preco_sugerido || 0) })),
    }),
    metaRetirada, tetoMei, faturadoAno, faturadoAnoRef: faturado.ano, faturadoAnoFechado: faturado.anoFechado,
    // Clientes de pedidos (site + balcão), juntados pelo mesmo cadastro da tela de Clientes
    pedidosClientes: analisarClientesPedidos({ pedidos: pedidosCardapio, salvos: clientesPedidos.filter(c => !c.exemplo), hoje: hj }),
  })
  return { hj, base, mes, produtos, tetoMei, faturadoAno, faturadoAnoRef: faturado.ano, faturadoAnoFechado: faturado.anoFechado, contexto, producao, realidade }
}

async function montarPrompt(id) {
  const { contexto } = await coletarDados()
  return gerarPrompt(id, contexto)
}

// Copia o texto e abre o seletor de IA (usado pelos botões da aba e pela proposta do Pix MEI)
async function entregarPrompt(texto) {
  promptGerado.value = texto
  // Copia primeiro (essencial no celular)
  try {
    await navigator.clipboard.writeText(texto)
    s.notify('Texto copiado! Escolha a IA abaixo.')
  } catch {
    s.notify('Escolha a IA e cole o texto.', 'warning')
  }
  modalIA.value = true
}

async function dispararPrompt(p) {
  if (preparandoIA.value) return
  preparandoIA.value = true
  let texto
  try {
    texto = await montarPrompt(p.id)
  } catch (e) {
    console.error(e); s.notify('Não deu para montar o texto agora.', 'error'); preparandoIA.value = false; return
  }
  preparandoIA.value = false
  await entregarPrompt(texto)
}

function abrirIA(ai) {
  const comTexto = ai.url(promptGerado.value)
  window.open(comTexto.length > LIMITE_URL ? ai.base : comTexto, '_blank')
  modalIA.value = false
}
</script>

<style scoped>
.tab-inteligencia .aba-btn { flex: 0 0 auto; padding-left: 14px; padding-right: 14px; }
.int-topo { scroll-margin-top: 112px; height: 0; }
/* ── Estrutura base ── */
.tab-content {
  padding: 14px 16px max(96px, calc(72px + env(safe-area-inset-bottom)));
  display: flex;
  flex-direction: column;
  gap: 0;
}

.int-bloco {
  margin-bottom: 16px;
}

.int-bloco-titulo {
  font-size: var(--fs-sm);
  font-weight: 800;
  text-transform: uppercase;
  color: var(--muted);
  letter-spacing: .5px;
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  padding: 0 2px;
}

/* ── IA ── */
.ia-grid-int {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 8px;
}

.ia-btn-int {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 13px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  cursor: pointer;
  text-align: left;
  transition: background var(--t);
  width: 100%;
}

.ia-btn-int:active {
  background: var(--cream);
  transform: scale(0.98);
}

.ia-btn-ico-int {
  width: 34px;
  height: 34px;
  border-radius: var(--r-sm);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-md);
}

.ia-btn-body-int {
  flex: 1;
  min-width: 0;
}

.ia-btn-titulo-int {
  font-size: var(--fs-sm);
  font-weight: 800;
  color: var(--brown-dark);
}

.ia-btn-sub-int {
  font-size: var(--fs-sm);
  color: var(--muted);
  margin-top: 2px;
}

.ia-hint-int {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 14px;
  background: var(--blue-bg);
  border: 1px solid var(--blue-border);
  border-radius: var(--r-sm);
  font-size: var(--fs-sm);
  color: var(--blue);
  line-height: 1.4;
}
.int-acoes-vazio { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }

.mb-16 {
  margin-bottom: 16px;
}

/* Seletor de IA */
.modal-inner {
  padding: 16px 16px 24px;
}

.ia-selector-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 8px 0;
}
.ia-choice-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 20px 10px;
  background: var(--surface);
  border: 1.5px solid var(--border);
  border-radius: var(--r-lg);
  transition: all var(--t);
  border-bottom: 3px solid var(--border);
}
.ia-choice-btn:active { transform: scale(0.96); background: var(--gold-bg); }
.ia-choice-ico {
  width: 44px; height: 44px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-3xl);
}
.ia-choice-ico.gemini   { background: var(--blue-bg); color: #1a73e8; }
.ia-choice-ico.chatgpt  { background: var(--green-bg); color: #10a37f; }
.ia-choice-ico.claude   { background: var(--orange-bg); color: #d97706; }
.ia-choice-ico.deepseek { background: var(--purple-bg); color: var(--purple); }
.ia-choice-btn span { font-size: var(--fs-md); font-weight: 700; color: var(--brown-dark); }
</style>