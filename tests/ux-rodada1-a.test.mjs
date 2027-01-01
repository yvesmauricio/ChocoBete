// Rodada 1 UX (auditoria 2026-12-31), itens 1-2:
// 1) Repor também na folha ⋯ do estoque (além do botão na linha).
// 2) Pendência de publicação global: editar receita (preço/nome/foto e
//    demais campos que afetam o site) e preço dentro do item do Cardápio
//    marcam "Publicar" pendente; toast ao salvar receita lembra publicar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { receitaAfetaSite } from '../src/modules/publicacaoPendente.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const insumos = ler('src/views/TabInsumos.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const receitasVue = ler('src/views/TabReceitas.vue')
const store = ler('src/store.js')
const db = ler('src/db.js')

// Trecho de uma função, do marcador até o próximo marcador (ou fim).
function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 1: Repor na folha ⋯ ──────────────────────────────────────────
test('folha ⋯ do estoque tem Repor chamando a mesma entrada de compra da linha', () => {
  const acoes = trecho(insumos, 'function acoesDoItem(p)', 'function limparFiltros')
  assert.match(acoes, /\{ rotulo: 'Repor', icone: 'fas fa-plus', cor: 'share', aoTocar: \(\) => repor\(p\) \}/)
  // botão visível na linha continua existindo (quando precisa repor)
  assert.match(insumos, /class="est-repor"[\s\S]*?@click\.stop="repor\(p\)"/)
  // repor() abre a entrada de compra (a mesma do toque longo)
  assert.match(trecho(insumos, 'function repor(p)', 'const formVazio'), /abrirModalPreco\(p\)/)
})

// ── Item 2: regra do que afeta o site ─────────────────────────────────
const base = {
  uuid: 'r1', nome: 'Trufa Tradicional', categoria: 'Trufa', tamanho: '',
  descricao_comercial: 'Chocolate ao leite.', foto: 'data:image/jpeg;base64,A',
  preco_sugerido: 7, peso_unitario: 30, rendimento: 10,
  unidade_rendimento: 'un', eh_intermediaria: 0, eh_kit: false,
  ingredientes: [{ id: 'i1', tipo: 'produto', quantidade: 300 }],
}

test('preço, nome, foto e demais campos do site marcam pendência', () => {
  for (const mudanca of [
    { preco_sugerido: 8 },
    { nome: 'Trufa Tradicional 30g' },
    { foto: 'data:image/jpeg;base64,B' },
    { foto: '' },
    { descricao_comercial: 'Nova descrição.' },
    { categoria: 'Cones' },
    { tamanho: 'Festa' },
    { peso_unitario: 35 },
    { rendimento: 12 },
    { unidade_rendimento: 'g' },
    { eh_intermediaria: 1 },
    { eh_kit: true },
    { ingredientes: [{ id: 'i1', tipo: 'produto', quantidade: 350 }] },
  ]) {
    assert.equal(receitaAfetaSite(base, { ...base, ...mudanca }), true, JSON.stringify(mudanca))
  }
})

test('mudança só interna (custo/validade/mão de obra) não marca pendência', () => {
  assert.equal(receitaAfetaSite(base, { ...base }), false)
  assert.equal(receitaAfetaSite(base, {
    ...base, validade_dias: 7, conservacao: 'Geladeira', mao_de_obra_fixa: 12,
  }), false)
  // categoria 'Nenhuma' é normalizada pra '' ao salvar: não é mudança
  assert.equal(receitaAfetaSite({ ...base, categoria: 'Nenhuma' }, { ...base, categoria: '' }), false)
})

test('receita nova elegível e exclusão de elegível afetam o site; base não', () => {
  assert.equal(receitaAfetaSite(null, base), true)
  assert.equal(receitaAfetaSite(null, { ...base, eh_intermediaria: 1 }), false)
  assert.equal(receitaAfetaSite(base, null), true)
  assert.equal(receitaAfetaSite({ ...base, eh_intermediaria: 1 }, null), false)
  // base/intermediária: só o nome pode aparecer (descrição de kit)
  const intermediaria = { ...base, eh_intermediaria: 1 }
  assert.equal(receitaAfetaSite(intermediaria, { ...intermediaria, preco_sugerido: 9 }), false)
  assert.equal(receitaAfetaSite(intermediaria, { ...intermediaria, nome: 'Recheio novo' }), true)
})

// ── Item 2: mecanismo global na store, reusado pelo Cardápio ──────────
test('store é a dona da pendência: marca, limpa, persiste e restaura', () => {
  assert.match(store, /const publicacaoPendente = ref\(false\)/)
  assert.match(trecho(store, 'function marcarPublicacaoPendente()', 'function limparPublicacaoPendente'),
    /configSet\('publicacao_pendente', true\)/)
  assert.match(trecho(store, 'function limparPublicacaoPendente()', 'function concluirPublicacaoCardapio'),
    /configSet\('publicacao_pendente', false\)/)
  assert.match(store, /configGet\('publicacao_pendente', false\)/)
  assert.match(store, /if \(publicacaoPendenteSalva\) publicacaoPendente\.value = true/)
  // estado deste aparelho: não viaja no backup/sincronização
  assert.match(db, /'publicacao_pendente',/)
  assert.match(store, /publicacaoPendente, marcarPublicacaoPendente, limparPublicacaoPendente,/)
})

test('salvar receita marca pendência e o toast lembra de publicar', () => {
  const salvar = trecho(store, 'async function salvarReceita(dados)', 'function normalizeReceitaCategoria')
  assert.match(salvar, /const afetaSite = receitaAfetaSite\(antiga, obj\)/)
  assert.match(salvar, /if \(afetaSite\) marcarPublicacaoPendente\(\)/)
  assert.match(salvar, /Lembre de publicar o cardápio para o cliente ver\./)
  const excluir = trecho(store, 'async function excluirReceita(uuid)', '// ── PRODUÇÃO')
  assert.match(excluir, /receitaAfetaSite\(antiga, null\)\) marcarPublicacaoPendente\(\)/)
})

test('preço dentro do item do Cardápio marca pendência (via sincronizarPrecoReceita)', () => {
  const sincronizar = trecho(store, 'async function sincronizarPrecoReceita', '// ── CRUD: INGREDIENTES')
  assert.match(sincronizar, /marcarPublicacaoPendente\(\)/)
  // o caminho do item e o do preço em massa passam por essa função
  assert.match(trecho(cardapio, 'async function confirmarPreco(r)', 'function avisoPreco19g'),
    /s\.sincronizarPrecoReceita\(r\.uuid, preco/)
  assert.match(trecho(cardapio, 'async function aplicarPrecoCategoria(grupo)', '// ── Histórico de Preços'),
    /s\.sincronizarPrecoReceita\(item\.uuid, preco/)
})

test('Cardápio lê a pendência da store (sem ref local duplicado) e publicar limpa', () => {
  assert.match(cardapio, /const alteracoesPendentes = computed\(\(\) => s\.publicacaoPendente\)/)
  assert.doesNotMatch(cardapio, /alteracoesPendentes = ref\(/)
  assert.doesNotMatch(cardapio, /alteracoesPendentes\.value =/)
  assert.match(trecho(cardapio, 'function salvar()', 'async function flushSalvar'),
    /s\.marcarPublicacaoPendente\(\)/)
  assert.match(trecho(cardapio, 'function marcarLinkPublicado(usarServidor)', 'function textoResultadoPublicacao'),
    /s\.limparPublicacaoPendente\(\)/)
  // FAB continua mostrando Publicado só sem pendência
  assert.match(cardapio, /linkStatus === 'pronto' && !alteracoesPendentes \? 'Publicado' : 'Publicar'/)
})

test('FAB Publicar de Receitas mostra a pendência global', () => {
  assert.match(receitasVue, /'rec-fab-publicar--pendente': s\.publicacaoPendente/)
  assert.match(receitasVue, /há alterações não publicadas/)
})
