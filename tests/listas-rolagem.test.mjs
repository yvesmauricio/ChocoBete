// Listas legíveis + rolagem sem deslocamento (capturas 01/01/2027).
// Compras: nome espremido em coluna estreita pelo stepper/preço/⋯.
// Estoque: nome truncado quando o + Repor aparecia na coluna da direita.
// Rolagem: cabeçalho encolhia (padding/fonte) no meio do gesto e a
// barra se deslocava com o conteúdo saltando por baixo; barra
// secundária fixa grudava em top:0 por cima do cabeçalho.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const semComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '')

test('Compras: nome em cima na largura toda, controles embaixo, sem clamp', () => {
  const painel = ler('src/views/TabPainel.vue')
  assert.match(painel, /\.lc-item \{[^}]*display: grid; grid-template-columns: 30px minmax\(0, 1fr\);/)
  assert.match(painel, /\.lc-right \{ grid-column: 2; display: flex; flex-direction: row;/)
  for (const sel of ['lc-nome', 'lc-sub']) {
    const regra = painel.match(new RegExp(`\\.${sel} \\{[^}]*\\}`))[0]
    assert.doesNotMatch(regra, /line-clamp|ellipsis|overflow: hidden/, `${sel} ainda corta`)
    assert.match(regra, /overflow-wrap: break-word/)
  }
})

test('Estoque: + Repor na linha do preço, nome sem clamp', () => {
  const insumos = ler('src/views/TabInsumos.vue')
  const sub = insumos.slice(insumos.indexOf('<template #sub>'), insumos.indexOf('<template #right>'))
  const right = insumos.slice(insumos.indexOf('<template #right>'), insumos.indexOf('</LinhaLista>'))
  assert.ok(sub.includes('est-repor'), 'Repor fora da linha do preço')
  assert.ok(!right.includes('est-repor'), 'Repor ainda disputa a coluna do nome')
  assert.doesNotMatch(semComentarios(insumos), /:deep\(\.row-name\)[^}]*line-clamp/)
})

test('listas irmãs sem nome truncado (Receitas, Clientes, Financeiro, Cardápio, Cozinha, Produção)', () => {
  const casos = [
    ['src/views/TabReceitas.vue', /:deep\(\.row-name\) \{[^}]*\}/g],
    ['src/components/clientes/ClientesMiolo.vue', /\.cl-nome \{[^}]*\}/g],
    ['src/components/FinanceListRow.vue', /\.finance-row-title \{[^}]*\}/g],
    ['src/views/TabCardapio.vue', /\.cp-item-nome \{[^}]*\}/g],
    ['src/views/TabCozinha.vue', /\.qa-name \{[^}]*\}/g],
    ['src/views/TabProducao.vue', /\.pd-feito-l3 \{[^}]*\}/g],
  ]
  for (const [arquivo, re] of casos) {
    for (const regra of ler(arquivo).match(re) || []) {
      assert.doesNotMatch(regra, /line-clamp|text-overflow: ellipsis/, `${arquivo}: ${regra}`)
    }
  }
})

test('cabeçalho fixo com altura constante: nada encolhe ao rolar', () => {
  const main = semComentarios(ler('src/assets/main.css'))
  assert.match(main, /\.tab-hdr\{[^}]*position:sticky;top:0/)
  assert.doesNotMatch(main, /main--rolando[^{]*\{[^}]*(padding|font-size)/)
  const etq = semComentarios(ler('src/components/etiquetas/EtqTopo.vue'))
  assert.match(etq, /\.et-topo \{[^}]*position: sticky; top: 0/)
  assert.doesNotMatch(etq, /main--rolando[^{]*\{[^}]*(padding|font-size)/)
})

test('barra secundária fixa gruda abaixo do cabeçalho medido', () => {
  const header = ler('src/components/TelaHeader.vue')
  assert.match(header, /ResizeObserver/)
  assert.match(header, /--altura-cabecalho/)
  assert.match(ler('src/views/TabFinanceiro.vue'),
    /\.lancamentos-sticky \{ position: sticky; top: var\(--altura-cabecalho/)
  assert.match(ler('src/views/TabCardapio.vue'),
    /\.cp-tabs--sticky \{ position: sticky; top: var\(--altura-cabecalho/)
})

test('sem overflow-x:hidden em tela inteira', () => {
  for (const arquivo of ['src/assets/main.css', 'src/components/BaseModal.vue',
    'src/views/TabProducao.vue', 'src/views/TabCaderneta.vue']) {
    assert.doesNotMatch(semComentarios(ler(arquivo)), /overflow-x:\s*hidden/, arquivo)
  }
})
