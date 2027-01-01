// Título/rótulo únicos, sem quebra dentro da palavra (2027-01-01).
// "Configurações" (editor do Cardápio) e "Compras" (Painel/Mais)
// partiam em "Configura/ções" e "Compra/s": overflow-wrap:anywhere
// encolhe o min-content a 1 letra e flex/grid espreme o texto.
// Padrão Morning Fold (aprovado 01/01/2027): título de tela/modal/
// folha = tokens --titulo-* (serifada 26px/400), seção/cartão =
// --titulo-secao-* (serifada 18px/400), e título,
// botão, tag, chip, segmented e aba com overflow-wrap/word-break
// normais + hyphens:none — quebra só entre palavras.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const tokens = ler('src/assets/tokens.css')
const main = ler('src/assets/main.css')

function arquivos(dir) {
  const out = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...arquivos(p))
    else if (/\.(vue|css)$/.test(nome)) out.push(p)
  }
  return out
}
// App inteiro, menos a página pública (escala própria) e a miniatura
// de mapa de etiquetas (texto de 5px impresso, não é leitura).
const fontesApp = arquivos(new URL('../src', import.meta.url).pathname)
  .filter((p) => !/cardapio-(publico|legado)\.css$/.test(p) && !p.includes('/icones/') && !p.endsWith('EtqFolhaMapa.vue'))
  .map((p) => [p.split('/src/')[1], readFileSync(p, 'utf8')])

test('tokens únicos de título e rótulo existem', () => {
  for (const t of ['--titulo-fonte: var(--font-display)', '--titulo-tamanho: var(--fs-5xl)', '--titulo-peso: 400',
    '--titulo-secao-tamanho: var(--fs-2xl)', '--titulo-secao-peso: 400', '--rotulo-tamanho: var(--fs-sm)', '--rotulo-espaco: .12em']) {
    assert.ok(tokens.includes(t), `token ausente: ${t}`)
  }
})

test('nenhum overflow-wrap:anywhere no app (causa da palavra partida)', () => {
  for (const [nome, texto] of fontesApp) {
    // comentários podem citar a regra proibida; declaração, não
    const semComentarios = texto.replace(/\/\*[\s\S]*?\*\//g, '')
    assert.doesNotMatch(semComentarios, /overflow-wrap:\s*anywhere/, `${nome} ainda usa anywhere`)
    assert.doesNotMatch(semComentarios, /word-break:\s*break-word/, `${nome} ainda usa word-break:break-word`)
  }
})

test('título principal único: tela, modal, folha e Mais no mesmo token', () => {
  const bloco = main.slice(main.indexOf('TÍTULO E RÓTULO ÚNICOS'))
  for (const sel of ['.tab-title', '.modal-title', '.lc-modal-titulo', '.cad-hdr-titulo',
    '.cad-modal-titulo', '.cp-fs-titulo', '.nav-overflow-head h2', '.ma-head h3', '.confirm-title']) {
    assert.ok(bloco.includes(`:root:root ${sel}`), `${sel} fora do padrão de título`)
  }
  assert.match(bloco, /font-size: var\(--titulo-tamanho\)/)
  assert.match(bloco, /font-weight: var\(--titulo-peso\)/)
  assert.match(bloco, /overflow-wrap: normal;\s*\n\s*word-break: normal;\s*\n\s*hyphens: none;/)
  // modal não é mais serifado maior que o título de tela
  const baseModal = ler('src/components/BaseModal.vue')
  assert.match(baseModal, /font: var\(--titulo-peso\) var\(--titulo-tamanho\)/)
  assert.doesNotMatch(baseModal, /--font-display/)
})

test('botão, tag, chip, segmented e aba não partem a palavra nem truncam', () => {
  const bloco = main.slice(main.indexOf('Rótulo de ação'))
  for (const sel of ['button', '.btn', '.chip', '.badge', '.seg-btn', '.cp-tab', '.nav-overflow-label']) {
    assert.ok(bloco.includes(`:root:root ${sel}`), `${sel} fora do padrão de rótulo`)
  }
  assert.match(bloco, /overflow-wrap: normal/)
  assert.match(bloco, /hyphens: none/)
  // selo/tag sem reticências
  assert.doesNotMatch(main.match(/\.badge\{[^}]*\}/)[0], /ellipsis/)
})

test('Configurações: contexto no título único, sem badge colorido ao lado', () => {
  const cardapio = ler('src/views/TabCardapio.vue')
  assert.match(cardapio, /:title="cardapioAtivoObj \? `Configurações · \$\{cardapioAtivoObj\.label\}` : 'Configurações'"/)
  assert.doesNotMatch(cardapio, /cp-modal-titulo/)
})

test('Compras no Mais: badge na linha do rótulo, altura igual aos outros itens', () => {
  const nav = ler('src/components/AppNav.vue')
  assert.match(nav, /\.nav-overflow-label \{ flex: 1; min-width: min-content;/)
  assert.match(nav, /overflow-wrap: normal; word-break: normal; hyphens: none;/)
  // nowrap: o badge não desce pra segunda linha dobrando a altura;
  // ícone/gaps enxutos dão espaço em 360px sem partir "Compras"
  assert.match(nav, /\.nav-overflow-item \{[\s\S]*?flex-wrap: nowrap;/)
  assert.match(nav, /\.nav-overflow-item \{[\s\S]*?min-height: 52px;/)
  assert.match(nav, /\.nav-overflow-badge \{[^}]*white-space: nowrap;/)
})

test('sem eyebrow/contexto colorido em título de modal', () => {
  for (const [nome, texto] of fontesApp) {
    assert.doesNotMatch(texto, /eyebrow\s*=/, `${nome} ainda passa eyebrow`)
    assert.doesNotMatch(texto, /modal-eyebrow/, `${nome} ainda tem CSS de eyebrow`)
  }
  const baseModal = ler('src/components/BaseModal.vue')
  assert.doesNotMatch(baseModal, /eyebrow: String/)
  // nome longo quebra entre palavras sem espremer: min-content e
  // ponta direita só com ação (sem 44px vazios espremendo o título)
  assert.match(baseModal, /\.modal-title \{[\s\S]*?min-width: min-content;/)
  assert.match(baseModal, /v-if="\$slots\.acao" class="modal-hdr-end"/)
  // um nome só por tela/modal, título = nome da ficha (não muda ao editar)
  assert.match(ler('src/components/KitsMontaveisModal.vue'), /: 'Montar Kits'"/)
  assert.match(ler('src/components/clientes/ClientesMiolo.vue'),
    /:title="form\.novo \? 'Novo cliente' : \(form\.nome \|\| 'Cliente'\)"/)
  assert.doesNotMatch(ler('src/components/AparelhoSheet.vue'), /ap-rot/)
})
