// Editar cardápio no perfil vendedor (relato 01/01/2027): a tela não
// rolava e não aparecia Publicar nem o FAB de tela cheia.
// Causas: (1) FABs exigiam s.tab === 'cardapio' (aba do Admin) e ainda
// eram desligados no standalone da Bete; (2) o .main--bete é
// overflow:hidden e a tela não se continha em altura cheia, então o
// corpo crescia além da tela e era cortado, sem rolagem própria.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const cardapio = ler('src/views/TabCardapio.vue')
const caderneta = ler('src/views/TabCaderneta.vue')
const main = ler('src/assets/main.css')

test('barra Publicar e tela cheia aparecem nos dois perfis', () => {
  // Bete: standalone basta (a tela só existe aberta). Admin: continua
  // exigindo a aba ativa, porque a tela fica montada escondida (v-show).
  // Publicar não flutua mais sobre os cartões: barra grudada na base
  // da rolagem, no fluxo da tela, com tela cheia como ícone ao lado.
  assert.match(cardapio, /<div v-if="props\.standalone \|\| s\.tab === 'cardapio'" class="cx-barra-acao">/)
  assert.doesNotMatch(cardapio, /!props\.standalone && s\.tab === 'cardapio'/)
  assert.doesNotMatch(cardapio, /cx-fab-grupo|cx-fab-publicar|cx-fab-tela/)
  const barra = cardapio.slice(cardapio.indexOf('cx-barra-acao'), cardapio.indexOf('CONFIGURAÇÕES DO CARDÁPIO'))
  assert.match(barra, /cx-barra-publicar/, 'Publicar dentro da barra')
  assert.match(barra, /cx-barra-tela/, 'tela cheia dentro da barra')
  assert.match(cardapio, /\.cx-barra-acao \{ position: sticky;/)
})

test('standalone se contém em altura cheia e o corpo rola', () => {
  assert.match(main, /\.main--bete\{[^}]*overflow:hidden/,
    'premissa: perfil da Bete não rola no .main')
  assert.match(cardapio, /:class="\{ 'cardapio-tab--standalone': props\.standalone, 'cardapio-tab--aguardando-intencao': intencaoAguardando \}"/)
  const regra = cardapio.match(/\.cardapio-tab--standalone \{([^}]*)\}/)[1]
  assert.match(regra, /display: flex; flex-direction: column; height: 100%; min-height: 0;/)
  assert.match(cardapio, /\.cardapio-tab--standalone \.cad-body \{ min-height: 0;/,
    'corpo pode encolher e rolar em vez de empurrar a tela')
  assert.match(cardapio, /\.cad-body \{ flex: 1; overflow-y: auto;/,
    'rolagem é do corpo, cabeçalho fica fora dela')
})

test('abas grudam no topo do corpo da Bete e abaixo do cabeçalho no Admin', () => {
  assert.match(cardapio, /\.cp-tabs--sticky \{ position: sticky; top: var\(--altura-cabecalho/,
    'Admin: tudo rola junto no .main, aba abaixo do cabeçalho fixo')
  assert.match(cardapio, /\.cardapio-tab--standalone \.cp-tabs--sticky \{ top: 0; \}/,
    'Bete: cabeçalho fora da rolagem, aba no topo do corpo')
})

test('barra sem cobrir o fim da lista nos dois perfis', () => {
  // A barra está no fluxo: reserva a própria altura no fim da lista,
  // sem respiro morto de 150px no corpo.
  assert.doesNotMatch(cardapio, /padding-bottom: calc\(150px/)
  // Admin: para acima da navegação fixa; Bete (sem nav): na borda.
  assert.match(cardapio, /\.cx-barra-acao \{ position: sticky; bottom: calc\(76px \+ env\(safe-area-inset-bottom\)\);/)
  assert.match(cardapio, /\.cardapio-tab--standalone \.cx-barra-acao \{ bottom: 0; \}/)
})

test('publicar sem chave na Bete aponta pro Admin, não pra Ajustes', () => {
  assert.match(cardapio, /Publicar precisa da chave do servidor neste aparelho\. Peça ao Admin/)
  assert.match(caderneta, /<TabCardapio v-else-if="tela === 'cardapio'" standalone/,
    'montagem standalone continua a mesma (primeira e repetida)')
})
