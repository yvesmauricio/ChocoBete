// Rodada 3 UX (auditoria 2026-12-31), item 19:
// alvos mínimos de 44px nas ações listadas (voltar/+/fechar da Caderneta,
// setas do cardápio, validade, steppers, chips, btn-sm, seg-btn, passos
// das Etiquetas) e fim das reticências em nomes (cliente, itens do
// pedido, título de modal, itens do Mais) — quebra em 2 linhas /
// overflow-wrap em 360px, sem truncar. URL pode truncar; selo não
// (2027-01-01: anywhere partia a palavra — nome usa break-word,
// título/rótulo usa normal; ver titulos-padronizados.test.mjs).
//
// As telas grandes têm estilo scoped próprio; a correção delas vive no
// bloco global do fim de main.css (min-width/min-height vencem o
// width/height menor do scoped; :root:root vence o min-height menor).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const main = ler('src/assets/main.css')
const lista = ler('src/assets/lista-padrao.css')

// Corpo da primeira regra cujo seletor começa com `seletor`.
function regra(css, seletor) {
  const i = css.indexOf(seletor)
  assert.ok(i >= 0, `seletor não encontrado: ${seletor}`)
  const abre = css.indexOf('{', i)
  const fecha = css.indexOf('}', abre)
  assert.ok(abre >= 0 && fecha > abre, `regra malformada: ${seletor}`)
  return css.slice(abre + 1, fecha)
}
const tem44 = (corpo, rotulo) =>
  assert.match(corpo, /(min-)?(width|height):\s*44px/, `${rotulo} sem alvo de 44px: ${corpo.trim()}`)
const semReticencias = (css, rotulo) =>
  assert.doesNotMatch(css, /text-overflow:\s*ellipsis/, `${rotulo} ainda trunca com reticências`)

test('globais: seg-btn, chip e btn-sm têm 44px (eram ~30/38/38)', () => {
  tem44(regra(main, '.seg-btn{'), 'seg-btn')
  tem44(regra(main, '.chip{'), 'chip')
  tem44(regra(main, ':root:root .chip'), 'chip (reforço)')
  tem44(regra(main, '.btn-sm{'), 'btn-sm')
  // btn-sm menor dentro de Ajustes (scoped) também sobe pra 44
  tem44(regra(main, ':root:root .aj-versao .btn-sm'), 'btn-sm de Ajustes')
})

test('Caderneta/Cardápio via CSS global: voltar/+/fechar e setas com 44px', () => {
  const hdr = regra(main, '.cad-hdr-icon-btn { min-width')
  tem44(hdr, 'voltar/+/início da Caderneta')
  assert.match(hdr, /min-width:\s*44px;\s*min-height:\s*44px/)
  tem44(regra(main, '.cad-btn-fechar { min-width'), 'fechar da Caderneta')
  const seta = regra(main, '.cp-item-mover-btn { min-width')
  assert.match(seta, /min-width:\s*44px;\s*min-height:\s*44px/, 'setas do cardápio eram 30×24')
})

test('validade: alvo 44×44 mantendo o círculo visual de 26px', () => {
  const v = regra(main, ':root:root:root .est-alerta-validade')
  assert.match(v, /min-width:\s*44px;\s*min-height:\s*44px/)
  assert.match(v, /padding: 9px/, '44 − 2×9 = círculo de 26px')
  assert.match(v, /background-clip: content-box/)
})

test('steppers −/+ abaixo de 44 sobem pra 44', () => {
  // grupo global (telas com scoped próprio)
  const grupo = regra(main, '.cad-stepper-btn,')
  assert.match(grupo, /min-width:\s*44px;\s*min-height:\s*44px/)
  for (const sel of ['.btn-q']) {
    assert.ok(main.includes(sel), `stepper fora do grupo de 44px: ${sel}`)
  }
  // Compras/Pedidos/ingrediente migraram pro Stepper único (etapa 5):
  // alvo 44px mora na base do componente
  tem44(regra(ler('src/components/ui/Stepper.vue'), '.stepper-btn {'), 'stepper único')
  tem44(regra(main, '.cad-stepper-input,'), 'campo do stepper da Caderneta')
  // globais de verdade
  tem44(regra(main, '.qtd-e-btn'), 'qtd-e-btn (compras/etiquetas)')
  tem44(regra(ler('src/components/ui/Stepper.vue'), '.stepper--ingrediente {'), 'stepper ingrediente')
  // componentes pequenos de Etiquetas
  tem44(regra(ler('src/components/etiquetas/EtqSaboresLista.vue'), '.sl-btn {'), 'sl-btn')
  tem44(regra(ler('src/components/etiquetas/EtqFolhaMapa.vue'), '.fm-mais-menos {'), 'fm-mais-menos')
  tem44(regra(ler('src/components/etiquetas/EtqFolhaMapa.vue'), '.fm-nav-btn {'), 'fm-nav-btn')
})

test('chips e segmentados das telas: 44px', () => {
  tem44(regra(ler('src/components/ui/BuscaChips.vue'), '.bc-chip {'), 'chip único (Estoque/Receitas)')
  tem44(regra(main, '.te-chip {'), 'chip do editor de etiqueta')
  const seg = regra(main, ':root:root .etq-seg-btn,')
  tem44(seg, 'variantes de seg-btn')
  for (const sel of ['.cx-link-seg-btn', '.cx-origem-btn', '.vc-seg-btn', '.vc-aba', '.rs-seg-btn']) {
    assert.ok(main.includes(`:root:root ${sel}`) || seg.includes(sel) || main.includes(sel),
      `segmentado fora da regra de 44px: ${sel}`)
  }
  tem44(regra(lista, '.vc-seg-btn'), 'vc-seg-btn da lista padrão')
  tem44(regra(lista, '.vc-aba {'), 'vc-aba da lista padrão')
  tem44(regra(lista, '.vc-folha-x'), 'fechar da folha de detalhes')
  tem44(regra(main, '.lc-modal-close'), 'fechar de modal (lc-modal)')
})

test('passos das Etiquetas: 44px e cabem em 360px sem cortar', () => {
  const topo = ler('src/components/etiquetas/EtqTopo.vue')
  const passo = regra(topo, '.et-passo {')
  tem44(passo, 'passo das Etiquetas (era 32px)')
  // 4 passos dividem os 328px úteis de 360px (82px cada) e podem quebrar
  assert.match(passo, /flex: 1 1 0/)
  assert.match(passo, /min-width: 0/)
  assert.match(passo, /overflow-wrap:\s*break-word/)
  assert.doesNotMatch(passo, /white-space: nowrap/)
  tem44(regra(topo, '.et-folha {'), 'pílula da folha em uso')
})

test('nome de cliente/item não trunca: quebra com overflow-wrap', () => {
  const nomes = regra(main, ':root:root .cl-nome,')
  assert.match(nomes, /white-space:\s*normal/)
  assert.match(nomes, /overflow-wrap:\s*break-word/)
  assert.match(nomes, /text-overflow:\s*clip/)
  for (const sel of ['.cad-cli-nome', '.vc-linha-nome', '.gn-cli-nome', '.cv-sug-pagador',
    '.pedido-nome', '.cp-item-nome', '.cad-loja-nome', '.row-name']) {
    assert.ok(main.includes(`:root:root ${sel}`), `nome fora da regra sem reticências: ${sel}`)
  }
  semReticencias(regra(main, '.row-name{'), 'row-name')
  semReticencias(regra(main, '.picker-row-nome'), 'picker-row-nome')
  semReticencias(lista, 'lista-padrao.css')
})

test('pedido: cliente, itens e detalhe inteiros, sem trava de linhas', () => {
  const card = ler('src/components/pedidos/PedidoCard.vue')
  semReticencias(card, 'PedidoCard')
  assert.doesNotMatch(card, /line-clamp/, 'itens do pedido não podem travar em 2 linhas')
  assert.match(regra(card, '.pc-nome'), /overflow-wrap:\s*break-word/)
  assert.match(regra(card, '.pc-itens'), /overflow-wrap:\s*break-word/)
  assert.match(regra(card, '.pc-detalhe'), /overflow-wrap:\s*break-word/)
})

test('título de modal e itens do Mais quebram em vez de truncar', () => {
  const modal = ler('src/components/BaseModal.vue')
  semReticencias(modal, 'BaseModal')
  assert.match(regra(modal, '.modal-title'), /overflow-wrap:\s*(normal|break-word)/)
  assert.match(regra(main, '.lc-modal-titulo'), /overflow-wrap:\s*(normal|break-word)/)
  assert.match(regra(main, ':root:root .cad-modal-titulo'), /overflow-wrap:\s*(normal|break-word)/)
  semReticencias(regra(main, '.acoes-sheet .lc-modal-titulo'), 'título da folha de ações')

  const nav = ler('src/components/AppNav.vue')
  semReticencias(nav, 'AppNav (Mais)')
  assert.match(regra(nav, '.nav-overflow-label'), /overflow-wrap:\s*(normal|break-word)/)
  assert.match(regra(nav, '.nav-overflow-item {'), /min-height:\s*52px/, 'item do Mais cresce com o rótulo')
  assert.match(regra(nav, '.nav-overflow-close'), /width:\s*44px;\s*height:\s*44px/)

  semReticencias(ler('src/components/TelaHeader.vue'), 'TelaHeader')
})

test('exceção que pode truncar continua: só a URL', () => {
  assert.match(ler('src/components/painel/PainelLinkCardapio.vue'),
    /\.lk-url \{[^}]*text-overflow:\s*ellipsis/, 'URL pode truncar')
  assert.doesNotMatch(regra(main, '.badge{'), /text-overflow:\s*ellipsis/, 'selo não trunca')
  // botão não: rótulo quebra
  assert.match(regra(main, '.btn{max-width'), /white-space:\s*normal/)
})
