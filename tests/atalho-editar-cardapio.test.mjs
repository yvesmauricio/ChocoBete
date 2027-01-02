// Atalho "Editar cardápio" no Painel Admin (pedido de Yves): edição
// direta, sem tela cheia/balcão, voltar retorna ao Painel. Um caminho
// só — o "Editar" miúdo do cartão do link saiu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const painelDia = ler('src/components/painel/PainelDia.vue')
const link = ler('src/components/painel/PainelLinkCardapio.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const app = ler('src/App.vue')

test('Editar cardápio fica no bloco Cardápio, só com o módulo', () => {
  const painel = ler('src/views/TabPainel.vue')
  const bloco = painel.slice(painel.indexOf('class="pn-cardapio"'), painel.indexOf('<PainelLinkCardapio'))
  assert.match(painel, /v-if="props\.modulos\.includes\('cardapio'\)" class="pn-cardapio"/)
  assert.match(bloco, /titulo="Editar cardápio"[^>]*@abrir="abrirEdicaoCardapio"/)
  assert.doesNotMatch(painelDia, /Editar cardápio/)
  // um caminho só: sem o botão duplicado do estado sem publicação
  assert.doesNotMatch(link, /Montar meu cardápio|modo: 'edicao'/)
  assert.equal(painel.split('titulo="Editar cardápio"').length - 1, 1)
  const abrir = painel.slice(painel.indexOf('function abrirEdicaoCardapio()'))
  assert.match(abrir, /s\.navegar\('cardapio', \{ modo: 'edicao', origem: 'painel' \}\)/)
})

test('sem duplicar: cartão do link não tem mais Editar', () => {
  assert.doesNotMatch(link, /lk-editar|>Editar</)
  // Painel só existe no Admin: Bete não ganha o atalho
  assert.match(app, /perfilInfo\?\.tipo === 'admin'[\s\S]*<TabPainel/)
})

test('edição direta mesmo com tela cheia padrão e tela já montada', () => {
  // visita seguinte (componente montado): watch do pedido aplica a edição
  const aplicar = cardapio.slice(cardapio.indexOf('async function aplicarPedidoCardapio(pedido)'))
  const edicao = aplicar.slice(0, aplicar.indexOf("case 'hoje':"))
  assert.match(edicao, /case 'edicao':/)
  assert.match(edicao, /else \{ limparOrigemEdicao\(\); suprimirAberturaAutomatica = false \}/)
  assert.match(edicao, /telaCheiaAberta\.value = false/)
  // primeira montagem: edição direta vence origem de balcão velha
  assert.match(cardapio, /const edicaoDireta = pedidoInicial\?\.modo === 'edicao' && pedidoInicial\.origem !== 'balcao'/)
  assert.match(cardapio, /const edicaoDoBalcao = !edicaoDireta &&/)
  assert.match(cardapio, /if \(edicaoDireta\) limparOrigemEdicao\(\)/)
  // abertura automática pula quando há pedido de edição aguardando
  assert.match(cardapio, /abrirTelaCheiaPadrao\.value && !edicaoDoBalcao[\s\S]*?!intencaoBloqueiaBalcao\(\)/)
})

test('primeira montagem pelo atalho: edição direto, sem balcão por cima', () => {
  // Regressão: o onMounted consumia o pedido antes dos awaits de config
  // e a decisão de abrir a tela cheia relia o estado já zerado — primeira
  // vez caía no balcão e só editava depois de voltar. Agora o pedido é
  // consumido uma vez no setup (watch immediate), fica aguardando a tela
  // ficar pronta e é capturado de forma síncrona no onMounted, antes do
  // primeiro await; a decisão usa o modo capturado/aguardando.
  const montagem = cardapio.slice(cardapio.indexOf('onMounted(async () => {'))
  const corpo = montagem.slice(0, montagem.indexOf('if (aguardando) aplicarPedidoCardapio(aguardando)'))
  const captura = corpo.indexOf('const pedidoInicial = pedidoAguardandoPronto')
  assert.ok(captura >= 0, 'captura do pedido existe no onMounted')
  assert.ok(captura < corpo.indexOf('await carregarAbaPadraoCardapio()'),
    'captura é síncrona, antes do primeiro await')
  // decisão de abrir o balcão respeita o modo aguardando (edição barra)
  assert.match(corpo.slice(corpo.lastIndexOf('if (abrirTelaCheiaPadrao.value')),
    /!intencaoBloqueiaBalcao\(\)[\s\S]*telaCheiaAberta\.value = true/)
  // consumo uma vez só, no setup; aplicar é o mesmo das visitas seguintes
  assert.match(cardapio, /function receberPedidoCardapio\(\) \{\s+const pedido = s\.consumirPedidoNavegacao\('cardapio'\)/)
  assert.match(cardapio, /watch\(\(\) => s\.pedidoNavegacao, receberPedidoCardapio, \{ immediate: true \}\)/)
  // visita normal (sem atalho) continua abrindo o balcão
  assert.match(corpo, /if \(abrirTelaCheiaPadrao\.value/)
})

test('voltar da edição retorna ao Painel (sem origem de balcão)', () => {
  const voltar = cardapio.slice(cardapio.indexOf('function voltarDaEdicao()'))
  assert.match(voltar.slice(0, 300), /if \(origemEdicao\.value !== 'balcao'\) \{[\s\S]*return s\.voltar\(\)/)
})

test('regressão: balcão automático nunca vence a intenção do atalho', () => {
  // Bug relatado após as etapas 1–4: "Editar cardápio" chamava o
  // cardápio (balcão) e não a edição. Causa: a abertura automática
  // (watch da aba) ligava a tela cheia confiando que o watch do
  // pedido fecharia em seguida, e o pedido só era aplicado quando o
  // onMounted terminava de carregar — carga lenta/falha = balcão no
  // lugar da edição, em qualquer visita. Agora a intenção é
  // registrada no consumo e barra a abertura nos dois lugares.
  const receber = cardapio.slice(cardapio.indexOf('function receberPedidoCardapio()'))
  assert.match(receber, /intencaoEntrada = pedido\.modo/)
  assert.match(receber, /if \(pedido\.modo === 'edicao' \|\| pedido\.modo === 'hoje'\) telaCheiaAberta\.value = false/)
  // watch da aba (visita seguinte): intenção/pedido pendente barra
  const watchAba = cardapio.slice(cardapio.indexOf("watch(() => s.tab, (aba) => {\n  if (!props.standalone && aba === 'cardapio')"))
  assert.match(watchAba.slice(0, 900), /if \(intencaoBloqueiaBalcao\(\)\) return/)
  // helper cobre intenção registrada E pedido ainda pendente
  const helper = cardapio.slice(cardapio.indexOf('function intencaoBloqueiaBalcao()'))
  assert.match(helper.slice(0, 500), /MODOS_SEM_BALCAO_AUTOMATICO\.includes\(intencaoEntrada\)/)
  assert.match(helper.slice(0, 500), /pendente\?\.destino === 'cardapio'/)
  // onMounted: finally garante pronto + aplicar mesmo se a carga falhar
  const montagem = cardapio.slice(cardapio.indexOf('onMounted(async () => {'))
  assert.match(montagem.slice(0, 3400), /\} finally \{[\s\S]*?cardapioPronto = true[\s\S]*?if \(aguardando\) aplicarPedidoCardapio\(aguardando\)/)
  // intenção não vaza: sair da aba ou fechar o balcão limpa
  assert.match(cardapio, /aba !== 'cardapio'\) \{ limparOrigemEdicao\(\); intencaoEntrada = null \}/)
  const fechar = cardapio.slice(cardapio.indexOf('function fecharTelaCheia()'))
  assert.match(fechar.slice(0, 300), /intencaoEntrada = null/)
  // Hoje fecha o balcão antes de trocar de cardápio (sem balcão no caminho)
  const hoje = cardapio.slice(cardapio.indexOf('async function abrirModalHoje()'))
  assert.ok(hoje.indexOf('telaCheiaAberta.value = false') < hoje.indexOf('await trocarCardapio'))
})
