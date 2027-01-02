// P1 da auditoria de telas vazias (2027-01-01): toda tela principal
// vazia tem ação primária, busca/filtros/abas/KPI zerados somem até o
// 1º item, nenhuma instrução impossível, kit órfão não salva,
// Continuar(0) das Etiquetas explica o motivo e a Inteligência sem
// dado não celebra nem mostra Páscoa. Com dados, nada muda.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { motivoKitOrfao } from '../src/modules/kitsMontaveis.js'
import { montarAcoesSemana } from '../src/modules/acoesSemana.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const pedidos = ler('src/components/cardapio/PedidosCardapio.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const producao = ler('src/views/TabProducao.vue')
const cozinha = ler('src/views/TabCozinha.vue')
const briefing = ler('src/views/TabBriefing.vue')
const etiquetas = ler('src/views/TabEtiquetas.vue')
const etqRodape = ler('src/components/etiquetas/EtqRodape.vue')
const financeiro = ler('src/views/TabFinanceiro.vue')
const guia = ler('src/components/GuiaNegocio.vue')
const inteligencia = ler('src/views/TabInteligencia.vue')
const precoCerto = ler('src/components/PrecoCerto.vue')
const caderneta = ler('src/views/TabCaderneta.vue')
const painel = ler('src/views/TabPainel.vue')
const clientes = ler('src/components/clientes/ClientesMiolo.vue')
const insumos = ler('src/views/TabInsumos.vue')
const receitas = ler('src/views/TabReceitas.vue')
const kitsModal = ler('src/components/KitsMontaveisModal.vue')
const vendasConsulta = ler('src/views/TabVendasConsulta.vue')
const store = ler('src/store.js')

// ── Kit órfão (função pura) ──────────────────────────────────
test('kit sem categoria não salva; com categoria e item ativo, salva', () => {
  const itens = [{ categoria: 'Trufa' }, { categoria: 'Cone' }]
  assert.match(motivoKitOrfao({ categorias: [] }, itens), /sem categoria, o kit não aparece no balcão/)
  assert.match(motivoKitOrfao({}, itens), /pelo menos uma categoria/)
  assert.match(motivoKitOrfao({ categorias: ['Bolo'] }, itens), /Nenhum item ativo nas categorias escolhidas/)
  assert.equal(motivoKitOrfao({ categorias: ['Trufa'] }, itens), '')
  // Sem itens conhecidos, categoria escolhida não bloqueia sozinha.
  assert.equal(motivoKitOrfao({ categorias: ['Trufa'] }, []), '')
  assert.equal(motivoKitOrfao({ categorias: ['Trufa'] }, null), '')
})

test('kit órfão: modal avisa no passo 1, bloqueia avançar e salvar', () => {
  assert.match(kitsModal, /motivoKitOrfao\(f, props\.itens\)/)
  assert.match(kitsModal, /const motivoOrfao = motivoKitOrfao\(f, props\.itens\)/)
  assert.match(kitsModal, /Nenhuma categoria disponível ainda/)
  assert.match(kitsModal, /sem ela, o kit não aparece no balcão e não salva/)
  assert.match(kitsModal, /@click="emit\('cadastrar-receita'\)"/)
  assert.match(kitsModal, /:disabled="!categorias\.length"/) // Novo kit sem categoria disponível
})

// ── Inteligência sem dado (função pura) ──────────────────────
test('sem nada cadastrado, Ações não mostra Páscoa nem ação alguma', () => {
  assert.deepEqual(montarAcoesSemana({ hoje: '2027-01-01' }), [])
  assert.deepEqual(montarAcoesSemana({
    hoje: '2027-01-01', fiados: [], clientes: [], sumiram: [],
    financeiro: [], produtos: [], producao: null, das: null, temCadastro: false,
  }), [])
})

test('com histórico, Páscoa continua na janela (regressão)', () => {
  const acoes = montarAcoesSemana({
    hoje: '2027-01-01',
    financeiro: [
      { data: '2026-04-10', categoria: 'Receita de Vendas', valor: 3452 },
      { data: '2026-03-10', categoria: 'Receita de Vendas', valor: 1800 },
      { data: '2026-05-10', categoria: 'Receita de Vendas', valor: 1900 },
    ],
  })
  assert.ok(acoes.some(a => a.tipo === 'pascoa'))
  // Só cadastro (receita) também já é "cadastrou algo": Páscoa pode vir.
  const soCadastro = montarAcoesSemana({ hoje: '2027-01-01', temCadastro: true })
  assert.ok(soCadastro.some(a => a.tipo === 'pascoa'))
})

test('Guia zerado: vazio com Cadastrar receita/Importar, sem celebração', () => {
  assert.match(guia, /v-else-if="semNadaCadastrado"/)
  assert.match(guia, /titulo="Nada cadastrado ainda"/)
  assert.match(guia, /@click="cadastrarReceita"[\s\S]*?Cadastrar receita/)
  assert.match(guia, /@click="importarExtrato"[\s\S]*?Importar extrato/)
  assert.match(guia, /temCadastro: s\.receitas\.some\(r => !r\.exemplo\)/)
  // Abas da Inteligência somem zeradas e voltam com o 1º cadastro.
  assert.match(inteligencia, /v-if="temBaseInteligencia" ref="abaStripEl"/)
  assert.match(inteligencia, /s\.receitas\.some\(r => !r\.exemplo\) \|\| s\.financeiro\.length > 0/)
  // Preços e IA sem dado também têm ação primária.
  assert.match(precoCerto, /titulo="Nenhuma receita com preço ainda"/)
  assert.match(precoCerto, /Cadastrar receita/)
  assert.match(inteligencia, /v-if="semDadosIA" class="int-acoes-vazio"/)
})

// ── Pedidos ──────────────────────────────────────────────────
test('Pedidos vazio: ação conforme receita/perfil; chrome zerado some', () => {
  assert.match(pedidos, /v-if="pedidosSalvos\.length" class="vc-topo"|class="vc-topo"[^>]*v-if="pedidosSalvos\.length"/)
  assert.match(pedidos, /Cadastrar receita/)
  assert.match(pedidos, /Copiar aviso para o Admin/)
  assert.match(pedidos, /Novo pedido/)
  assert.doesNotMatch(pedidos, /Tela cheia/) // instrução impossível fora
})

// ── Produção / Cozinha / Briefing ────────────────────────────
test('Produção/Cozinha/Briefing sem receita: Nova receita, sem chips fixos', () => {
  for (const tela of [producao, cozinha, briefing]) {
    assert.match(tela, /Nova receita/)
    assert.match(tela, /navegar\('receitas', \{ modo: 'nova-receita'/)
  }
  assert.doesNotMatch(briefing, /receitas acima/)
  // Chips nascem das receitas existentes (ordem antiga preservada).
  assert.match(cozinha, /CATEGORIAS_ORDEM/)
  assert.match(briefing, /CATEGORIAS_ORDEM/)
  assert.match(producao, /v-if="gruposProducao\.length"/) // abas só com lote
})

// ── Cardápio ─────────────────────────────────────────────────
test('Cardápio vazio: Admin vai pra Receitas; Bete pede ao Admin com ação', () => {
  assert.match(cardapio, /Ir para Receitas/)
  assert.match(cardapio, /Peça ao Admin/)
  assert.match(cardapio, /Copiar aviso para o Admin/)
  assert.doesNotMatch(cardapio, /lista abaixo/)
  assert.doesNotMatch(cardapio, /aba Receitas/)
  assert.match(cardapio, /v-if="todosGrupos\.length" class="cp-tabs/)
})

// ── Etiquetas ────────────────────────────────────────────────
test('Etiquetas: Cadastrar receita/insumo e Continuar(0) com motivo visível', () => {
  assert.match(etiquetas, /Cadastrar receita/)
  assert.match(etiquetas, /Cadastrar insumo/)
  assert.match(etiquetas, /const motivoContinuar = computed/)
  assert.match(etiquetas, /'Cadastre uma receita para continuar\.'/)
  assert.match(etiquetas, /'Escolha pelo menos 1 etiqueta para continuar\.'/)
  assert.match(etiquetas, /:motivo-avancar="motivoContinuar"/)
  assert.match(etqRodape, /motivoAvancar/)
  assert.match(etqRodape, /class="rd-motivo" role="status"/)
  assert.match(etiquetas, /previaComExemplo/) // prévia fictícia com selo Exemplo
  assert.match(etiquetas, />Exemplo</)
})

// ── Financeiro ───────────────────────────────────────────────
test('Financeiro zerado: Cadastrar conta sem conta, Importar com conta', () => {
  assert.match(financeiro, /const temBaseFinanceira = computed/)
  assert.match(financeiro, /v-if="temBaseFinanceira" ref="grupoStripEl"/)
  assert.match(financeiro, /v-if="s\.financeiro\.length" class="mv-resumo"/)
  assert.match(financeiro, /v-if="s\.financeiro\.length" class="lancamentos-sticky"/)
  assert.match(financeiro, /@click="cadastrarConta"[\s\S]*?Cadastrar conta/)
  assert.match(financeiro, /Importar extrato/)
  assert.match(financeiro, /navegar\('ajustes', \{ modo: 'contas', origem: 'financeiro' \}\)/)
  // KPI zerado de Documentos MEI e Meta somem sem lançamento/dado.
  assert.match(financeiro, /v-if="s\.financeiro\.length" class="sheet-card teto-card"/)
  assert.match(financeiro, /v-if="itemMeta" class="mt-bloco"/)
  assert.match(financeiro, /v-if="relatorioAnualMeses\.length" class="an-hero"/)
})

// ── Cobranças / Bete ─────────────────────────────────────────
test('Cobranças nunca lançou ≠ tudo pago; Lançar fiado e chrome zerado some', () => {
  assert.match(caderneta, /v-if="stats\.qtdCompras > 0" class="vc-topo"/)
  assert.match(caderneta, /Nenhum fiado lançado ainda/)
  assert.match(caderneta, /Nenhum fiado em aberto: está tudo pago/)
  assert.match(caderneta, /@click="irParaNovaVenda"[\s\S]*?Lançar fiado/)
  assert.match(caderneta, /v-if="lojas\.length > 1" class="cad-arq-link" @click="abrirRepetidos"/)
  assert.doesNotMatch(caderneta, /Toque em \+ para adicionar/)
})

// ── Compras ──────────────────────────────────────────────────
test('Compras seletor sem insumo: Cadastrar insumo, busca some', () => {
  assert.match(painel, /v-if="s\.produtos\.length" class="seletor-busca"/)
  assert.match(painel, /titulo="Nenhum insumo cadastrado ainda"/)
  assert.match(painel, /navegar\('insumos', \{ modo: 'novo-insumo', origem: 'compras' \}\)/)
  assert.match(painel, /v-if="listaCompras\.length" class="lc-resumo"/)
})

// ── Clientes / Estoque / Receitas (manter ação, esconder busca) ──
test('Clientes/Estoque/Receitas: ação mantida, busca/abas só com 1 item', () => {
  assert.match(clientes, /v-if="clientes\.length"/)
  assert.match(clientes, /Novo cliente/)
  assert.match(insumos, /<BuscaChips v-if="s\.produtos\.length"/)
  assert.match(receitas, /<BuscaChips v-if="s\.receitas\.length"/)
  assert.match(receitas, /v-if="s\.receitas\.length"[^>]*[Pp]ublicar|Publicar/)
})

// ── VendasConsulta (só consulta) ─────────────────────────────
test('VendasConsulta zerada: sem KPI/abas/busca e diz quem cadastra', () => {
  assert.match(vendasConsulta, /const temDadosConsulta = computed/)
  assert.match(vendasConsulta, /v-if="temDadosConsulta" class="vc-kpis"/)
  assert.match(vendasConsulta, /cadastrados no aparelho de vendas/)
  assert.match(vendasConsulta, /Atualizar dados/)
})

// ── Navegação com intenção dos atalhos do vazio ──────────────
test('modos novos registrados e consumidos uma vez', () => {
  for (const linha of [
    "ajustes: ['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor']",
    "receitas: ['nova-receita']",
    "financeiro: ['importar']",
    "insumos: ['abrir-insumo', 'novo-insumo']",
  ]) assert.ok(store.includes(linha), linha)
  assert.match(receitas, /consumirPedidoNavegacao\('receitas', \['nova-receita'\]\)/)
  assert.match(insumos, /consumirPedidoNavegacao\('insumos', \['abrir-insumo', 'novo-insumo'\]\)/)
  assert.match(financeiro, /consumirPedidoNavegacao\('financeiro', \['importar'\]\)/)
})
