// Listas quebrando texto (captura Inteligência/Clientes 01/01/2027):
// selo à direita com flex-shrink:0 roubava a largura e a coluna de
// texto (min-width:0) partia a palavra no meio ("Dani/ele").
// Padrão do app inteiro: selo longo nunca rouba largura do nome —
// ou desce de linha (coluna de texto com flex-basis mínimo + linha
// que quebra), ou mora sob o nome na coluna do texto (Clientes da
// Inteligência, onde à direita vai só o valor curto). Nome quebra só
// entre palavras e nada corta com reticências.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const regra = (t, sel) => {
  const m = t.match(new RegExp(`\\.${sel}\\s*\\{[^}]*\\}`))
  assert.ok(m, `regra .${sel} não encontrada`)
  return m[0]
}

test('Inteligência/Clientes: selo sob o nome, valor ao lado, nome não espreme', () => {
  const gn = ler('src/components/GuiaNegocio.vue')
  // Lista migrada pra LinhaLista cartão sem-acoes: selo (longo) mora
  // no sub, sob o nome; à direita vai só o valor curto.
  assert.match(gn, /<LinhaLista variante="cartao" sem-acoes :id="'gn-cli-' \+ c\.id" @click="abrirCliente\(c\)">/)
  const linha = gn.slice(gn.indexOf("id=\"'gn-cli-'"), gn.indexOf('</LinhaLista>', gn.indexOf("id=\"'gn-cli-'")))
  assert.ok(linha.indexOf('gn-badge') < linha.indexOf('#right'), 'selo antes da direita (no sub)')
  assert.doesNotMatch(linha.slice(linha.indexOf('#right')), /gn-badge/)
  const badge = regra(gn, 'gn-badge')
  assert.match(badge, /align-self: flex-start/)
  assert.match(badge, /white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none/)
  assert.doesNotMatch(badge, /nowrap|ellipsis/)
  // irmãs que continuam próprias (matriz, o que mais leva)
  for (const [topo, nome, selo] of [
    ['gn-matriz-det-topo', null, null],
    ['gn-levou-linha', 'gn-levou-nome', 'gn-levou-qtd'],
  ]) {
    assert.match(regra(gn, topo), /flex-wrap: wrap/, topo)
    if (nome) assert.match(regra(gn, nome), /flex: 1 1 140px/, nome)
    if (selo) assert.match(regra(gn, selo), /margin-left: auto/, selo)
  }
  // produtos migrados: selo de grupo no sub, sem topo próprio
  assert.match(gn, /<LinhaLista v-for="p in produtosVisiveis"[^>]*variante="cartao" sem-acoes/)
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
    assert.match(regra(t, texto), /flex: 1 1 1[0-5][04]px/, `${arquivo} .${texto}`)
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
    // Movimentos migrados pra LinhaLista cartão sem-acoes nas duas;
    // valor continua descendo pelo flex-wrap do cartão.
    assert.match(t, /<LinhaLista[^>]*variante="cartao" sem-acoes/, arquivo)
    assert.match(regra(t, 'cad-cli-valor'), /margin-left: auto/, arquivo)
  }
  // Resumo da Caderneta: clientes por loja continuam próprios
  const cad = ler('src/views/TabCaderneta.vue')
  assert.match(regra(cad, 'cad-cli-info'), /flex: 1 1 120px/)
  // Consulta: clientes por loja também migraram
  const vc = ler('src/views/TabVendasConsulta.vue')
  assert.match(vc, /:id="`vc-cli-\$\{c\.clienteId\}`"/)
})

test('lista em cartão sem moldura dupla; LinhaLista mantém selo que desce', () => {
  const main = ler('src/assets/main.css')
  // Cada linha já é cartão (SwipeRow): a seção só dá a margem da tela.
  assert.match(main, /\.lista-cartao\{margin:var\(--margem-tela\)\}/)
  assert.match(main, /\.lista-cartao \.swipe-wrap\{margin:0 0 10px\}/)
  assert.doesNotMatch(main, /\.lista-cartao\{[^}]*border/)
  // O slot direito da LinhaLista é genérico (valor ou selo): não pode
  // virar nowrap/flex-shrink:0, senão selo longo volta a espremer.
  const ll = ler('src/components/ui/LinhaLista.vue')
  assert.doesNotMatch(ll, /flex-wrap: nowrap|\.row-info \{ flex: 1 1 0|\.row-right \{ flex-shrink: 0/)
})
