// LinhaLista variante cartão + RodapeAcoes (mockup do Yves,
// 2027-01-02): piloto Receitas e Estoque com a mesma anatomia —
// foto/ícone 52px, nome inteiro, sub, valor+margem à direita — e
// rodapé Publicar/Novo (Estoque: Compra/Publicar/Novo) no lugar dos
// FABs, publicando pelo mesmo caminho tipado de sempre.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const linhaLista = ler('src/components/ui/LinhaLista.vue')
const swipeRow = ler('src/components/SwipeRow.vue')
const rodape = ler('src/components/ui/RodapeAcoes.vue')
const main = ler('src/assets/main.css')
const receitas = ler('src/views/TabReceitas.vue')
const insumos = ler('src/views/TabInsumos.vue')
const app = ler('src/App.vue')

test('variante cartão existe na LinhaLista e no SwipeRow, padrão intacto', () => {
  assert.match(linhaLista, /variante: \{ type: String, default: 'padrao', validator: v => \['padrao', 'cartao'\]\.includes\(v\) \}/)
  assert.match(linhaLista, /:variante="variante"/)
  assert.match(linhaLista, /'list-row--cartao': variante === 'cartao'/)
  assert.match(swipeRow, /'swipe-wrap--cartao': variante === 'cartao'/)
  assert.match(swipeRow, /\.swipe-wrap--cartao \{[^}]*border-radius: var\(--r-lg\)/)
})

test('anatomia do mockup em main.css: 52px, respiro 14/12/10, sem espremer', () => {
  assert.match(main, /:root:root \.list-row--cartao \{ min-height: 80px; padding: 14px 2px 14px 14px; gap: 6px 12px; \}/)
  assert.match(main, /\.list-row--cartao \.ll-icone \{ width: 52px; height: 52px;/)
  assert.match(main, /\.tab-content\.lista-cartao \.swipe-wrap\{margin:0 0 10px\}/)
  // Basis curto: valor fica na linha em 360px; direita larga desce
  // (flex-wrap da .list-row) em vez de espremer o nome.
  assert.match(main, /\.list-row--cartao \.row-info \{ flex: 1 1 104px; \}/)
  assert.doesNotMatch(main, /\.list-row--cartao[^}]*text-overflow/)
  assert.doesNotMatch(main, /\.list-row--cartao[^}]*white-space: nowrap/)
})

test('piloto: Receitas e Estoque usam a variante, margem só no Admin', () => {
  assert.match(receitas, /<LinhaLista\n\s+v-for="r in listaFiltrada"\n\s+variante="cartao"/)
  assert.match(insumos, /<LinhaLista\n\s+v-for="p in listaFiltrada"\n\s+variante="cartao"/)
  assert.match(insumos, /:tamanho="52"/)
  // Receitas/Estoque são telas do Admin (App só monta no perfil
  // admin); custo/margem da linha nunca vão pra Bete/cliente.
  assert.match(app, /<template v-if="perfilInfo\?\.tipo === 'admin'">[\s\S]*?<TabReceitas/)
  assert.match(app, /<template v-if="perfilInfo\?\.tipo === 'admin'">[\s\S]*?<TabInsumos/)
  assert.match(receitas, /class="rec-margem"/)
})

test('rodapé Publicar/Novo substitui os FABs, mesmo caminho de publicação', () => {
  for (const tela of [receitas, insumos]) {
    assert.match(tela, /<RodapeAcoes/)
    assert.match(tela, /lista-com-rodape/)
    assert.doesNotMatch(tela, /registerFab|rec-fab-publicar/)
    assert.match(tela, /s\.navegar\('cardapio', \{ modo: 'publicar', origem: '(receitas|insumos)' \}\)/)
    assert.match(tela, /pendente: s\.publicacaoPendente && !s\.publicacaoCardapioEmAndamento/)
    assert.match(tela, /primario: true, ariaLabel: 'Nov[ao] /)
  }
  assert.match(insumos, /rotulo: 'Compra'.*s\.navegar\('painel', \{ modo: 'compras', origem: 'insumos' \}\)/)
  // FAB de outra aba não vaza pras telas de rodapé
  assert.match(app, /v-if="fabConfig && fabOwnerId === s\.tab"/)
})

test('RodapeAcoes: pílulas acima da nav, primária cheia e mais larga', () => {
  assert.match(rodape, /position: fixed;[\s\S]*?bottom: calc\(64px \+ env\(safe-area-inset-bottom\)\)/)
  assert.match(rodape, /max-width: 430px/)
  assert.match(rodape, /\.rodape-acoes-btn--primario \{[^}]*flex-grow: 1\.45;[^}]*background: var\(--accent\)/)
  assert.match(rodape, /min-height: 52px/)
  assert.match(main, /\.tab-content\.lista-cartao\.lista-com-rodape\{margin-bottom:-24px\}/)
})
