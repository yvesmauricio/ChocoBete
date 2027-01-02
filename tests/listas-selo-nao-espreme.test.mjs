// Listas quebrando texto (captura Inteligência/Clientes 01/01/2027):
// selo à direita com flex-shrink:0 roubava a largura e a coluna de
// texto (min-width:0) partia a palavra no meio ("Dani/ele").
// Padrão do app inteiro: coluna de texto com largura mínima garantida
// (flex-basis) + linha que quebra (flex-wrap) — selo/valor desce de
// linha quando não cabe ao lado em 360px, nome quebra só entre
// palavras e nada corta com reticências.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const regra = (t, sel) => {
  const m = t.match(new RegExp(`\\.${sel}\\s*\\{[^}]*\\}`))
  assert.ok(m, `regra .${sel} não encontrada`)
  return m[0]
}

test('Inteligência/Clientes: selo desce, nome não espreme', () => {
  const gn = ler('src/components/GuiaNegocio.vue')
  assert.match(regra(gn, 'gn-cli'), /flex-wrap: wrap/)
  assert.match(regra(gn, 'gn-cli-info'), /flex: 1 1 130px/)
  assert.match(regra(gn, 'gn-cli-dir'), /flex: 0 1 auto; margin-left: auto/)
  assert.doesNotMatch(regra(gn, 'gn-cli-dir'), /flex-shrink: 0/)
  const badge = regra(gn, 'gn-badge')
  assert.match(badge, /white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none/)
  assert.doesNotMatch(badge, /nowrap|ellipsis/)
  // irmãs da mesma tela
  for (const [topo, nome, selo] of [
    ['gn-prod-topo', 'gn-prod-nome', 'gn-grupo'],
    ['gn-matriz-det-topo', null, 'gn-grupo'],
    ['gn-levou-linha', 'gn-levou-nome', 'gn-levou-qtd'],
  ]) {
    assert.match(regra(gn, topo), /flex-wrap: wrap/, topo)
    if (nome) assert.match(regra(gn, nome), /flex: 1 1 140px/, nome)
    assert.match(regra(gn, selo), /margin-left: auto/, selo)
  }
})

test('padrão compartilhado: list-row e vc-linha com mínimo garantido', () => {
  const main = ler('src/assets/main.css')
  assert.match(main, /\.list-row\{display:flex;flex-wrap:wrap/)
  assert.match(main, /\.row-info\{flex:1 1 140px/)
  assert.match(main, /\.row-right\{text-align:right;flex:0 1 auto;margin-left:auto/)
  assert.doesNotMatch(main, /\.row-right\{white-space:nowrap\}/)
  const lista = ler('src/assets/lista-padrao.css')
  assert.match(regra(lista, 'vc-linha-txt'), /flex: 1 1 140px/)
  assert.match(regra(lista, 'vc-linha-val'), /margin-left: auto/)
})

test('listas irmãs: texto com basis, direita desce, sem reticências no nome', () => {
  const casos = [
    // [arquivo, container, texto, direita]
    ['src/components/FinanceListRow.vue', 'finance-list-row', 'finance-row-main', 'finance-row-right'],
    ['src/components/pedidos/PedidoCard.vue', null, 'pc-quem', 'pc-status'],
    ['src/components/PrecoCerto.vue', 'pc-item-l1', 'pc-item-nome', 'pc-selo'],
    ['src/components/KitsMontaveisModal.vue', 'km-cab', 'km-cab-txt', 'km-cab-dir'],
    ['src/components/SaudeFinanceira.vue', 'sf-fixo', 'sf-fixo-info', 'sf-fixo-dir'],
    ['src/components/ConciliacaoVendas.vue', 'cv-pag', 'cv-pag-info', 'cv-pag-total'],
    ['src/components/DiaProducao.vue', null, 'dp-nome', 'dp-qtd'],
    ['src/components/cardapio/PedidosCardapio.vue', 'pd-item', 'pd-item-nome', 'pd-item-val'],
    ['src/views/TabAjustes.vue', 'aj-row', 'aj-row-txt', 'aj-pill'],
  ]
  for (const [arquivo, container, texto, direita] of casos) {
    const t = ler(arquivo)
    if (container) assert.match(regra(t, container), /flex-wrap: wrap/, `${arquivo} .${container}`)
    assert.match(regra(t, texto), /flex: 1 1 1[2-5]0px/, `${arquivo} .${texto}`)
    assert.match(regra(t, direita), /margin-left: auto/, `${arquivo} .${direita}`)
    assert.doesNotMatch(regra(t, direita), /flex-shrink: 0/, `${arquivo} .${direita} ainda rouba largura`)
  }
})

test('Caderneta/consulta: nome inteiro, sem ellipsis, valor desce', () => {
  for (const arquivo of ['src/views/TabCaderneta.vue', 'src/views/TabVendasConsulta.vue']) {
    const t = ler(arquivo)
    for (const sel of ['cad-cli-nome', 'cad-loja-nome', 'vc-linha-nome']) {
      for (const r of t.match(new RegExp(`\\.${sel}\\s*\\{[^}]*\\}`, 'g')) || []) {
        assert.doesNotMatch(r, /ellipsis|nowrap/, `${arquivo}: ${r}`)
      }
    }
    assert.match(regra(t, 'cad-cli-info'), /flex: 1 1 120px/, arquivo)
    assert.match(regra(t, 'cad-cli-valor'), /margin-left: auto/, arquivo)
    assert.match(regra(t, 'vc-linha-txt'), /flex: 1 1 140px/, arquivo)
  }
})
