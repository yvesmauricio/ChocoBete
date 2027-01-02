// Editor de cardápio bonito/vendável (capturas 02/01/2027): cartões
// altos com vão morto embaixo da descrição, setas perdidas no vazio e
// Publicar flutuando sobre o cartão. Causa do vão: .cp-item-topo com
// flex-wrap — status (36) + foto (54) + corpo (basis 140) + setas
// (44×88 pelo alvo global) não cabiam em 360px e as setas quebravam
// pra segunda linha do cartão.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const cardapio = ler('src/views/TabCardapio.vue')
const regra = (sel) => cardapio.match(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}'))?.[1] || ''

test('cartão do item justo: sem wrap, sem coluna de status solta', () => {
  assert.match(regra('.cp-item-topo'), /flex-wrap: nowrap/)
  assert.match(regra('.cp-item-topo'), /align-items: stretch/)
  assert.doesNotMatch(cardapio, /cp-status-btn/, 'ponto de situação mora junto ao nome')
  assert.match(cardapio, /<span class="cp-item-nome"><span class="cp-status-dot"/)
  // foto no tamanho aprovado das listas cartão
  assert.match(cardapio, /\.cp-item-avatar \{ align-self: flex-start; width: 52px; height: 52px;/)
  // nome inteiro quebrando entre palavras; preço/margem à direita
  assert.match(regra('.cp-item-nome'), /flex: 1; min-width: 0;/)
  assert.match(regra('.cp-item-preco'), /flex-direction: column; align-items: flex-end;/)
  assert.doesNotMatch(regra('.cp-item-nome'), /ellipsis|line-clamp/)
})

test('setas de ordem integradas: trilho na borda, alvo de 44px', () => {
  const trilho = regra('.cp-item-mover')
  assert.match(trilho, /align-self: stretch/)
  assert.match(trilho, /border-left: 1px solid var\(--border\)/)
  assert.match(trilho, /margin: -12px -12px -12px 0/, 'trilho encosta na borda do cartão')
  const btn = regra('.cp-item-mover-btn')
  assert.match(btn, /flex: 1; width: 44px; min-height: 44px;/)
})

test('Publicar na barra inferior, sem flutuar sobre o conteúdo', () => {
  assert.doesNotMatch(cardapio, /cx-fab-grupo|cx-fab-publicar|position: fixed[^}]*cx-/)
  assert.match(regra('.cx-barra-acao'), /position: sticky;/)
  assert.match(cardapio, /class="cx-barra-publicar"/)
  assert.match(cardapio, /Alterações não publicadas/)
  // vizinhos congelados: FABs de outras telas não são tocados aqui
  assert.doesNotMatch(cardapio, /RodapeAcoes|lista-com-rodape/)
})

test('detalhe do item harmonioso: prévia não gruda sobre o conteúdo', () => {
  assert.doesNotMatch(cardapio, /cx-previa--fixa/)
  assert.match(cardapio, /<div class="cx-previa" :class="\{ 'cx-previa--oculto'/)
})

test('margem e custo no editor só no Admin', () => {
  assert.match(cardapio, /function infoMargem\(r\) \{\n  if \(props\.standalone\) return null/)
})
