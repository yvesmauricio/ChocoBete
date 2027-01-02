// Etapa 3 (relatório telas dependentes, 2026-12-31): Pedidos e Kits
// viram telas de verdade na navegação do Admin (TabPedidos/TabKits).
// Saem de ABAS_PAINEL: some abaVisivel do App e as regras especiais de
// painel em setTab/voltar — voltar é pela pilha comum. Pedidos continua
// raiz (barra de baixo, zera histórico); Kits empilha a origem. A única
// regra nomeada que fica é a de animação (troca sem animação de tela,
// como antes). Sem mudança visual/comportamento no uso.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  ABAS_RAIZ, ABAS_SEM_ANIMACAO_TELA, NAV_BARRA_MOBILE, NAV_EXTRA, NAV_GRUPOS_MAIS,
} from '../src/modules/navegacao.js'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const store = ler('src/store.js')
const app = ler('src/App.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const tabPedidos = ler('src/views/TabPedidos.vue')
const tabKits = ler('src/views/TabKits.vue')
const pedidosCardapio = ler('src/components/cardapio/PedidosCardapio.vue')

function trecho(texto, inicio, fim) {
  const i = texto.indexOf(inicio)
  assert.ok(i >= 0, `não encontrado: ${inicio}`)
  const j = texto.indexOf(fim, i + inicio.length)
  assert.ok(j > i, `fim não encontrado depois de: ${inicio}`)
  return texto.slice(i, j)
}

test('sem ABAS_PAINEL/abaVisivel/abaAnterior no src', () => {
  const raiz = new URL('../src', import.meta.url).pathname
  const arquivos = []
  const andar = (dir) => {
    for (const nome of readdirSync(dir)) {
      const p = join(dir, nome)
      if (statSync(p).isDirectory()) andar(p)
      else if (/\.(vue|js)$/.test(nome) && nome !== 'cardapio-publico.js') arquivos.push(p)
    }
  }
  andar(raiz)
  for (const arquivo of arquivos) {
    const texto = readFileSync(arquivo, 'utf8')
    for (const nome of ['ABAS_PAINEL', 'abaVisivel', 'abaAnterior']) {
      assert.ok(!texto.includes(nome), `${nome} ainda existe em ${arquivo}`)
    }
  }
  // Pedidos é raiz (barra de baixo); Kits é secundária (empilha origem).
  // Os dois seguem sem animação de tela na troca, como antes.
  assert.ok(ABAS_RAIZ.includes('pedidos'))
  assert.ok(!ABAS_RAIZ.includes('kits'))
  assert.deepEqual([...ABAS_SEM_ANIMACAO_TELA].sort(), ['kits', 'pedidos'])
  // Menu Mais/barra preservados
  assert.ok(NAV_BARRA_MOBILE.includes('pedidos'))
  assert.ok(NAV_EXTRA.some(n => n.id === 'pedidos') && NAV_EXTRA.some(n => n.id === 'kits'))
  assert.ok(NAV_GRUPOS_MAIS.some(g => g.ids.includes('kits')))
})

test('App monta TabPedidos/TabKits como as outras abas', () => {
  assert.match(app, /<TabPedidos\s+v-if="abasVisitadas\.pedidos" v-show="s\.tab === 'pedidos'" \/>/)
  assert.match(app, /<TabKits\s+v-if="abasVisitadas\.kits" v-show="s\.tab === 'kits'" \/>/)
  // Cardápio não monta mais por Pedidos/Kits (abrir Pedidos não abre o editor)
  assert.match(app, /<TabCardapio\s+v-if="abasVisitadas\.cardapio" v-show="s\.tab === 'cardapio'" \/>/)
  assert.doesNotMatch(app, /abasVisitadas\.pedidos \|\||abasVisitadas\.kits \|\|/)
  // toda aba visível é s.tab; rolagem volta ao início na troca de aba
  assert.doesNotMatch(app, /v-show="(?!s\.tab ===)/)
  assert.match(app, /watch\(\(\) => s\.tab, voltarAoInicio\)/)
  const async = ler('src/views/abasAsync.js')
  assert.match(async, /pedidos: \(\) => import\('\.\/TabPedidos\.vue'\)/)
  assert.match(async, /export const TabPedidos\s+= aba\(loaders\.pedidos\)/)
  assert.match(async, /kits: \(\) => import\('\.\/TabKits\.vue'\)/)
  assert.match(async, /export const TabKits\s+= aba\(loaders\.kits\)/)
})

test('setTab/voltar: pilha comum pra Kits e Pedidos, sem regra de painel', () => {
  const setTab = trecho(store, 'function setTab(t) {', '/** Desfaz um passo')
  // Pedidos (raiz) zera o histórico, como as outras da barra
  assert.match(setTab, /if \(ABAS_RAIZ\.includes\(t\)\) \{\s+\/\/ Barra de baixo = recomeço: zera o histórico\. Pedidos é raiz\.\s+pilhaNav\.value = \[\]/)
  // Kits empilha a origem como qualquer secundária (inclusive vindo de
  // Pedidos, e Pedidos/Kits também entram na pilha ao sair deles)
  assert.match(setTab, /pilhaNav\.value = \[\.\.\.pilhaNav\.value, atual\]\.slice\(-20\)/)
  assert.doesNotMatch(setTab, /ABAS_PAINEL|const painel/)
  // animação preservada: troca envolvendo Pedidos/Kits é 'none'
  assert.match(setTab, /const semAnimacao = ABAS_SEM_ANIMACAO_TELA\.includes\(t\) \|\| ABAS_SEM_ANIMACAO_TELA\.includes\(atual\)/)
  assert.match(setTab, /navDir\.value = semAnimacao \? 'none' : 'raiz'/)
  assert.match(setTab, /if \(semAnimacao\) navDir\.value = 'none'/)
  const voltar = trecho(store, 'function voltar() {', '// Modos válidos por destino')
  // voltar desempilha um passo (Kits → origem); sem pilha, Painel
  assert.match(voltar, /destino = pilha\[pilha\.length - 1\]\s+pilhaNav\.value = pilha\.slice\(0, -1\)/)
  assert.match(voltar, /else if \(atual !== 'painel'\) \{\s+destino = 'painel'/)
  assert.match(voltar, /navDir\.value = ABAS_SEM_ANIMACAO_TELA\.includes\(atual\) \|\| ABAS_SEM_ANIMACAO_TELA\.includes\(destino\) \? 'none' : 'voltar'/)
  assert.doesNotMatch(voltar, /ABAS_PAINEL|const painel/)
})

test('TabPedidos: tela cheia, apoio próprio e emits com destino', () => {
  // Só existe com a aba ativa (teleporta pra body): sair desmonta,
  // reentrar remonta e recarrega a lista no onMounted do componente
  assert.match(tabPedidos, /<PedidosCardapio v-if="s\.tab === 'pedidos'" ref="pedidosRef" tela-cheia/)
  assert.match(pedidosCardapio, /onMounted\(recarregar\)/)
  // apoio que antes vinha do TabCardapio: kits + servidor (D1)
  assert.match(tabPedidos, /carregarKits\(\)/)
  assert.match(tabPedidos, /carregarConfigD1\(\)/)
  assert.match(tabPedidos, /const publicandoNoServidor = computed\(\(\) => d1Configurado\(configD1\.value\)\)/)
  assert.match(tabPedidos, /:publicando-no-servidor="publicandoNoServidor" :kits="kitsMontaveis"/)
  // relê o apoio ao reentrar na aba
  assert.match(tabPedidos, /watch\(\(\) => s\.tab, \(aba\) => \{ if \(aba === 'pedidos'\) carregarApoio\(\) \}\)/)
  // destinos: fechar = voltar comum; "+" = balcão com origem pedidos;
  // ver produção = Produção pendentes; sincronizar = agenda + envia
  assert.match(tabPedidos, /@fechar="s\.voltar\(\)"/)
  assert.match(tabPedidos, /s\.navegar\('cardapio', \{ modo: 'novo-pedido', origem: 'pedidos' \}\)/)
  assert.match(tabPedidos, /s\.producaoVisao = 'pendentes'\s+s\.setTab\('producao'\)/)
  assert.match(tabPedidos, /s\.agendarSync\?\.\(\)\s+s\.syncImediato\?\.\(\)/)
  // voltar do Android: sem guard próprio duplicado — o detalhe/edição
  // do pedido fecha primeiro (guard interno) e depois vale o guard
  // comum do App (pilha)
  assert.doesNotMatch(tabPedidos, /useVoltarAndroid/)
  assert.match(pedidosCardapio, /useVoltarAndroid\(computed\(\(\) => !!pedidoDetalhe\.value\), fecharPedidoDetalhe\)/)
  assert.match(pedidosCardapio, /useVoltarAndroid\(editandoPedido,/)
  assert.match(app, /useAndroidBackGuard\(\{[\s\S]*?voltar: \(\) => s\.voltar\(\),/)
})

test('TabKits: modal de sempre, itens sem depender do editor, fechar desempilha', () => {
  assert.match(tabKits, /<KitsCardapio v-if="s\.tab === 'kits'" :itens="itensParaKits" @fechar="s\.voltar\(\)" @cadastrar-receita="cadastrarReceita" \/>/)
  assert.doesNotMatch(tabKits, /import.*TabCardapio/)
  // configs dos dois cardápios + padrão do aparelho, relidas ao reentrar
  assert.match(tabKits, /carregarAbaPadraoCardapio\(\)/)
  assert.match(tabKits, /carregarConfigCardapio\('festa'\)/)
  assert.match(tabKits, /carregarConfigCardapio\('diaadia'\)/)
  assert.match(tabKits, /watch\(\(\) => s\.tab, \(aba\) => \{ if \(aba === 'kits'\) carregarConfigs\(\) \}\)/)
  // mesmo cálculo do editor: ativos do padrão fora Festa/19g/Presentes
  // + trufas de festa da config Festa com peso no nome
  const itens = trecho(tabKits, 'const itensParaKits = computed(() => {', '\n})')
  assert.match(itens, /montarItensCardapio\(s\.receitas, cfgAtivo, \{/)
  assert.match(itens, /i\.categoria !== CATEGORIA_FESTA && i\.categoria !== CATEGORIA_19G_DIAADIA && normalizar\(i\.categoria\) !== 'presentes'/)
  assert.match(itens, /montarItensCardapio\(s\.receitas, configFesta\.value, \{/)
  assert.match(itens, /\.filter\(i => i\.categoria === CATEGORIA_FESTA\)/)
  assert.match(itens, /nome: `\$\{i\.nome\} \(\$\{i\.peso\}g\)`/)
})

test('Cardápio não fica com kits velhos depois da TabKits', () => {
  // balcão relê kits/capa ao abrir (editados na tela TabKits)
  assert.match(cardapio, /watch\(telaCheiaAberta, \(aberta\) => \{\s+if \(!aberta\) return\s+carregarKits\(\)/)
  assert.match(cardapio, /carregarCapaKits\(\)\.then\(c => \{ capaKits\.value = c \}\)/)
  // snapshot de custo do pedido finalizado sempre relê os formatos
  assert.match(cardapio, /kitsMontaveis\.value = await carregarKits\(\)\.catch\(\(\) => kitsMontaveis\.value\)/)
})
