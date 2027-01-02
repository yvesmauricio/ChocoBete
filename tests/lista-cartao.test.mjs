// LinhaLista variante cartão (mockup do Yves, 2027-01-02): piloto
// Receitas e Estoque com a mesma anatomia — foto/ícone 52px, nome
// inteiro, sub, valor+margem à direita. Rodapés/FABs como antes
// (decisão do Yves na mesma noite) e sem + Repor na linha do
// Estoque (repor segue na folha ⋯ e no toque longo).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const linhaLista = ler('src/components/ui/LinhaLista.vue')
const swipeRow = ler('src/components/SwipeRow.vue')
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

test('FABs como antes, sem rodapé de ações nas duas telas', () => {
  for (const [tela, dono] of [[receitas, 'receitas'], [insumos, 'insumos']]) {
    assert.doesNotMatch(tela, /RodapeAcoes|lista-com-rodape|acoesRodape/)
    assert.match(tela, new RegExp(`registerFab\\?\\.\\(_fabConfig, '${dono}'\\)`))
    assert.match(tela, new RegExp(`unregisterFab\\?\\.\\('${dono}'\\)`))
  }
  assert.match(receitas, /label: 'Nova Receita'/)
  assert.match(insumos, /label: 'Novo Insumo'/)
  assert.doesNotMatch(main, /lista-com-rodape/)
})

test('FAB Publicar de Receitas como antes, mesmo caminho tipado', () => {
  assert.match(receitas, /class="rec-fab-publicar"/)
  assert.match(receitas, /'rec-fab-publicar--pendente': s\.publicacaoPendente && !s\.publicacaoCardapioEmAndamento/)
  assert.match(receitas, /s\.navegar\('cardapio', \{ modo: 'publicar', origem: 'receitas' \}\)/)
  assert.match(receitas, /\.rec-fab-publicar \{[^}]*position: fixed; right: 16px; bottom: 142px;/)
})

test('Estoque sem + Repor na linha; repor segue na folha ⋯', () => {
  assert.doesNotMatch(insumos, /est-repor/)
  assert.match(insumos, /\{ rotulo: 'Repor', icone: 'fas fa-plus', cor: 'share', aoTocar: \(\) => repor\(p\) \}/)
  assert.match(insumos, /function repor\(p\) \{[\s\S]*?abrirModalPreco\(p\)/)
})

test('Estoque: exclamação não aumenta o cartão (altura reservada)', () => {
  // Sub reserva os 26px do botão de alerta e não quebra de linha:
  // com ou sem exclamação, todos os cartões têm o mesmo tamanho.
  assert.match(insumos, /:deep\(\.row-sub\) \{ display: flex; align-items: center; flex-wrap: nowrap; gap: 4px 10px; min-height: 26px; \}/)
  assert.match(insumos, /\.est-alerta-validade \{ width: 26px; height: 26px;/)
  // Sem a densidade compacta da migração revertida.
  assert.doesNotMatch(main, /lista-cartao--compacta|list-row--sem-acoes/)
})
