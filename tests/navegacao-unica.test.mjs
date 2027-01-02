// Etapa 1 (relatório telas dependentes, 2026-12-31): navegação com
// intenção num lugar só — navegar(destino, { modo, origem, params }) na
// store, um pedido pendente tipado consumido uma vez pelo destino.
// Substitui as 6 flags da store, as 5 chaves de sessão de navegação e
// as props booleanas de abertura do Cardápio, sem mudar comportamento.
// Cada destino é coberto nos dois caminhos que geravam bug: primeira
// montagem (pedido já pendente quando a tela nasce) e visita seguinte
// (aba montada escondida, watch dispara).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const store = ler('src/store.js')
const app = ler('src/App.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const caderneta = ler('src/views/TabCaderneta.vue')
const kitsCardapio = ler('src/components/cardapio/KitsCardapio.vue') // Etapa 2: invólucro dos kits
const pedidosCardapio = ler('src/components/cardapio/PedidosCardapio.vue') // Etapa 2: lista/detalhe de Pedidos

function trecho(texto, inicio, fim) {
  const i = texto.indexOf(inicio)
  assert.ok(i >= 0, `não encontrado: ${inicio}`)
  const j = texto.indexOf(fim, i + inicio.length)
  assert.ok(j > i, `fim não encontrado depois de: ${inicio}`)
  return texto.slice(i, j)
}

test('API: um pedido pendente tipado, consumido uma vez', () => {
  assert.match(store, /const pedidoNavegacao = ref\(null\)/)
  assert.match(store, /const origemRetorno = ref\(null\)/)
  // modos válidos por destino (o "tipado"): todos os fluxos migrados
  const modos = trecho(store, 'const MODOS_NAVEGACAO = {', '}')
  for (const linha of [
    "painel: ['compras']",
    "ajustes: ['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor']",
    "clientes: ['fiado', 'novo-cliente']",
    "caderneta: ['cobrancas']",
    "receitas: ['nova-receita']",
    "financeiro: ['importar']",
    "insumos: ['abrir-insumo', 'novo-insumo']",
    "etiquetas: ['pre-selecao']",
    "cardapio: ['edicao', 'hoje', 'pedidos', 'kits', 'novo-pedido', 'publicar']",
  ]) assert.ok(modos.includes(linha), linha)
  const navegar = trecho(store, 'function navegar(destino,', 'function consumirPedidoNavegacao')
  assert.match(navegar, /\{ modo = null, origem = null, params = null \} = \{\}/)
  // modo inválido falha fechado, sem navegar nem deixar pedido pendurado
  assert.match(navegar, /if \(modo && !\(MODOS_NAVEGACAO\[destino\] \|\| \[\]\)\.includes\(modo\)\) return null/)
  // pedido registrado ANTES de trocar de aba (1ª montagem já nasce com ele)
  assert.ok(navegar.indexOf('pedidoNavegacao.value = pedido') < navegar.indexOf('setTab(destino)'))
  // sem modo = só aba, e cancela intenção velha daquele destino
  assert.match(navegar, /else if \(pedidoNavegacao\.value\?\.destino === destino\) pedidoNavegacao\.value = null/)
  // não troca de aba: standalone (Bete) e novo-pedido/publicar (por cima)
  assert.match(navegar, /const semTrocarAba = !!params\?\.standalone/)
  assert.match(navegar, /modo === 'novo-pedido' \|\| modo === 'publicar'/)
  // publicar: uma por vez, guard na própria navegação
  assert.match(navegar, /if \(publicacaoCardapioEmAndamento\.value\) return null\s+publicacaoCardapioEmAndamento\.value = true/)
  // origem de retorno retida só pra edição do balcão; outra origem limpa
  assert.match(navegar, /origemRetorno\.value = origem === 'balcao' \? \{ destino, origem, params \} : null/)
  // consumir: só o destino certo, uma vez só; pedido alheio fica intacto
  const consumir = trecho(store, 'function consumirPedidoNavegacao(destino', 'function cancelarPedidoNavegacao')
  assert.match(consumir, /if \(!pedido \|\| pedido\.destino !== destino\) return null/)
  assert.match(consumir, /if \(modos && !modos\.includes\(pedido\.modo\)\) return null/)
  assert.match(consumir, /pedidoNavegacao\.value = null\s+return pedido/)
  assert.match(store, /pedidoNavegacao, origemRetorno, navegar, consumirPedidoNavegacao,/)
  assert.match(store, /cancelarPedidoNavegacao, limparOrigemRetorno,/)
})

test('mecanismos antigos zerados no src (flags, chaves de sessão, props)', () => {
  const antigos = [
    'atalhoAba', 'insumoParaAbrir', 'etiquetasPreSelecao', 'novoPedidoPendente',
    'forcarEdicaoCardapio', 'solicitacaoPublicacaoCardapio',
    'voltarParaAba', 'cb_admin_abrir_hoje', 'cb_admin_abrir_pedidos',
    'cb_edicao_origem_balcao', 'cb_pedido_cliente',
    'forcarEdicao', 'abrirPedidos', 'abrirHoje', 'abrirKits',
    'solicitarNovoPedido', 'solicitarPublicacaoCardapio', 'admin:abrir-pedidos',
    'sessionStorage',
  ]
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
    for (const nome of antigos) {
      assert.ok(!texto.includes(nome), `${nome} ainda existe em ${arquivo}`)
    }
  }
  // Cardápio sem props de abertura; App e Caderneta não passam nenhuma
  assert.match(cardapio, /const props = defineProps\(\{\s+standalone: \{ type: Boolean, default: false \},\s+\}\)/)
  assert.doesNotMatch(app, /:forcar-edicao|:abrir-pedidos|:abrir-hoje|:abrir-kits/)
  assert.doesNotMatch(caderneta, /:forcar-edicao|:abrir-pedidos|:abrir-hoje|:abrir-kits/)
  assert.match(caderneta, /<TabCardapio v-else-if="tela === 'cardapio'" standalone @fechar="irPara\('dashboard'\)" \/>/)
})

test('destinos simples: chamador tipado + consumo na 1ª montagem e nas seguintes', () => {
  const casos = [
    // [arquivo chamador, chamada, arquivo destino, consumo 1ª montagem, consumo visita seguinte]
    ['src/components/AppNav.vue', "s.navegar(n.destino, { modo: n.aba, origem: 'mais' })",
      'src/views/TabPainel.vue', 'onMounted(consumirPedidoCompras)', 'watch(() => s.pedidoNavegacao, consumirPedidoCompras)'],
    ['src/components/painel/PainelAtencao.vue', "s.navegar(p.aba, { modo: p.atalho || null, origem: 'painel' })",
      'src/views/TabPainel.vue', "s.consumirPedidoNavegacao('painel', ['compras'])", 'abrirLista()'],
    ['src/components/AppNav.vue', "s.navegar(n.destino, { modo: n.aba, origem: 'mais' })",
      'src/views/TabAjustes.vue', "watch(() => s.pedidoNavegacao", "{ immediate: true })"],
    ['src/components/painel/PainelDia.vue', "s.navegar('caderneta', { modo: 'cobrancas', origem: 'painel' })",
      'src/views/TabVendasConsulta.vue', "s.consumirPedidoNavegacao('caderneta', ['cobrancas'])",
      'watch(() => s.pedidoNavegacao, aplicarPedidoCobrancas)'],
    ['src/views/TabReceitas.vue', "s.navegar('insumos', { modo: 'abrir-insumo', origem: 'receitas', params: { uuid: insumo.uuid } })",
      'src/views/TabInsumos.vue', "s.consumirPedidoNavegacao('insumos', ['abrir-insumo', 'novo-insumo'])", '{ immediate: true })'],
    ['src/views/TabProducao.vue', "s.navegar('etiquetas', { modo: 'pre-selecao', origem: 'producao', params: { itens: lista } })",
      'src/views/TabEtiquetas.vue', 'onMounted(() => {', 'watch(() => s.pedidoNavegacao, consumirPreSelecao)'],
    ['src/components/DiaProducao.vue', "s.navegar('etiquetas', { modo: 'pre-selecao', origem: 'producao', params: { itens:",
      'src/views/TabEtiquetas.vue', "s.consumirPedidoNavegacao('etiquetas', ['pre-selecao'])", 'pedido.params.itens'],
  ]
  for (const [chamador, chamada, destino, primeira, seguinte] of casos) {
    assert.ok(ler(chamador).includes(chamada), `${chamador}: ${chamada}`)
    const tela = ler(destino)
    assert.ok(tela.includes(primeira), `${destino} 1ª montagem: ${primeira}`)
    assert.ok(tela.includes(seguinte), `${destino} visita seguinte: ${seguinte}`)
  }
  // backup abre a aba interna; fiado só é consumido pelo invólucro Admin
  assert.match(ler('src/views/TabAjustes.vue'),
    /consumirPedidoNavegacao\('ajustes', \['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor'\]\)/)
  const clientes = ler('src/views/TabClientes.vue')
  assert.match(trecho(clientes, 'function consumirPedidoFiado()', '// "+ Pedido"'),
    /s\.consumirPedidoNavegacao\('clientes', \['fiado', 'novo-cliente'\]\)/)
  assert.doesNotMatch(ler('src/components/clientes/ClientesCaderneta.vue'), /consumirPedidoNavegacao/)
  assert.doesNotMatch(ler('src/components/clientes/ClientesMiolo.vue'), /pedidoNavegacao/)
  // "+ Pedido" de Clientes: navegação simples com origem, sem resíduo
  assert.match(clientes, /s\.navegar\('cardapio', \{ origem: 'clientes' \}\)/)
})

test('Cardápio: chamadores por modo, nos dois perfis', () => {
  // Admin/Painel: editar, hoje, FAB novo pedido; Receitas: publicar
  assert.ok(ler('src/components/painel/PainelDia.vue')
    .includes("s.navegar('cardapio', { modo: 'edicao', origem: 'painel' })"))
  assert.ok(ler('src/components/painel/PainelDia.vue')
    .includes("s.navegar('cardapio', { modo: 'novo-pedido', origem: 'painel' })"))
  assert.ok(ler('src/views/TabPainel.vue')
    .includes("s.navegar('cardapio', { modo: 'hoje', origem: 'painel' })"))
  assert.ok(ler('src/views/TabReceitas.vue')
    .includes("s.navegar('cardapio', { modo: 'publicar', origem: 'receitas' })"))
  // Bete/dashboard: pedidos e hoje por modo; kits/edição pela mesma porta
  assert.match(caderneta, /irPara\('cardapio', \{ modo: 'pedidos' \}\)/)
  assert.match(caderneta, /irPara\('cardapio', \{ modo: 'hoje' \}\)/)
  const irPara = trecho(caderneta, 'function irPara(dest, opts = {})', '// Garante o carregamento')
  assert.match(irPara, /s\.navegar\('cardapio', \{ modo: opts\.modo \|\| null, origem: 'dashboard', params: \{ standalone: true \} \}\)/)
  assert.match(irPara, /s\.cancelarPedidoNavegacao\('cardapio'\)/, 'ir pra outra tela não vaza pedido')
  assert.ok(irPara.indexOf('s.navegar') < irPara.indexOf('tela.value = dest'),
    'pedido registrado antes de montar a tela (1ª montagem consome)')
  // App monta o Cardápio escondido pros modos sem troca de aba
  assert.match(app, /pedido\.modo === 'novo-pedido' \|\| pedido\.modo === 'publicar'/)
  assert.match(app, /abasVisitadas\.cardapio = true/)
})

test('Cardápio: consumo único cobre 1ª montagem e visita seguinte por modo', () => {
  // receber: immediate (nasce com o pedido) + watch (já montada)
  const receber = trecho(cardapio, 'function receberPedidoCardapio()', 'watch(() => s.pedidoNavegacao')
  assert.match(receber, /const pedido = s\.consumirPedidoNavegacao\('cardapio'\)/)
  assert.match(receber, /if \(!cardapioPronto\) \{\s+pedidoAguardandoPronto = pedido/)
  assert.match(receber, /aplicarPedidoCardapio\(pedido\)/)
  // publicar não aguarda pronto: outro pedido na carga não o substitui
  assert.match(receber, /if \(pedido\.modo === 'publicar'\) \{ aplicarPedidoCardapio\(pedido\); return \}/)
  assert.match(cardapio, /watch\(\(\) => s\.pedidoNavegacao, receberPedidoCardapio, \{ immediate: true \}\)/)
  // onMounted: captura síncrona, decisão sem balcão por cima, aplica no fim
  const montagem = trecho(cardapio, 'onMounted(async () => {', '// ── Pedidos do balcão')
  assert.ok(montagem.indexOf('const pedidoInicial = pedidoAguardandoPronto')
    < montagem.indexOf('await carregarAbaPadraoCardapio()'))
  assert.match(montagem, /const irHoje = pedidoInicial\?\.modo === 'hoje'/)
  assert.match(montagem, /cardapioAtivo\.value = irHoje \? 'diaadia' : abaPadrao\.value/)
  assert.match(montagem, /!intencaoBloqueiaBalcao\(\)/)
  assert.match(montagem, /cardapioPronto = true[\s\S]*?if \(aguardando\) aplicarPedidoCardapio\(aguardando\)/)
  // aplicar: um caso por modo, origem vindo do pedido
  const aplicar = trecho(cardapio, 'async function aplicarPedidoCardapio(pedido)', 'function receberPedidoCardapio()')
  for (const modo of ['edicao', 'hoje', 'pedidos', 'kits', 'novo-pedido', 'publicar']) {
    assert.ok(aplicar.includes(`case '${modo}':`), modo)
  }
  assert.match(aplicar, /case 'hoje':\s+abrirModalHoje\(\)/)
  // pedidos/kits: janela/modal só no standalone da Bete; no Admin o
  // modo redireciona pras telas próprias (Etapa 3)
  assert.match(aplicar, /case 'pedidos':[\s\S]*?if \(props\.standalone\) \{ pedidosVeioDeAtalho = true; abrirPainelPedidos\(\) \}\s+else s\.setTab\('pedidos'\)/)
  assert.match(aplicar, /case 'kits':\s+if \(props\.standalone\) \{ kitsVeioDeAtalho = true; kitsModalAberto\.value = true \}\s+else s\.setTab\('kits'\)/)
  assert.match(aplicar, /novoPedido\(pedido\.origem \|\| 'painel'\)/)
  assert.match(aplicar, /await publicarAlteracoes\(\)[\s\S]*?s\.concluirPublicacaoCardapio\(\)/)
})

test('Pedidos/Kits/Hoje: fechar volta pra origem; abertura local volta ao editor', () => {
  // Etapa 3: no Admin, Pedidos/Kits NÃO abrem mais de dentro do
  // Cardápio por s.tab (nem watch, nem onMounted) — são telas próprias
  // (TabPedidos/TabKits, cobertas em pedidos-kits-telas.test.mjs).
  assert.doesNotMatch(cardapio, /aba === 'pedidos'|aba === 'kits'|s\.tab === 'kits'/)
  assert.doesNotMatch(cardapio, /telaPedidos/)
  // Bete standalone: janela de Pedidos fecha pra Caderneta quando veio
  // do atalho; sem atalho, só fecha a janela
  const fecharPedidos = trecho(cardapio, 'function fecharPainelPedidos()', 'useVoltarAndroid(pedidosPainelAberto')
  assert.match(fecharPedidos, /if \(!pedidosVeioDeAtalho\) return/)
  assert.match(fecharPedidos, /if \(props\.standalone\) emit\('fechar'\)/)
  assert.doesNotMatch(fecharPedidos, /s\.voltar\(\)/, 'Admin não fecha painel local: TabPedidos usa a pilha comum')
  // Etapa 2: PedidosCardapio emite fechar/novo-pedido/ver-producao;
  // não lê aba ativa nem standalone (aqui, janela da Bete, sem tela-cheia)
  assert.match(cardapio, /<PedidosCardapio v-if="pedidosPainelAberto"[\s\S]*?@fechar="fecharPainelPedidos" @novo-pedido="novoPedido\('pedidos'\)"[\s\S]*?@ver-producao="verProducao"/)
  assert.doesNotMatch(pedidosCardapio, /s\.tab|standalone/)
  assert.match(pedidosCardapio, /defineEmits\(\['fechar', 'novo-pedido', 'ver-producao', 'sincronizar', 'cadastrar-receita', 'pedir-admin'\]\)/)
  assert.match(pedidosCardapio, /<component :is="telaCheia \? TelaPedidos : BaseModal" title="Pedidos" @close="emit\('fechar'\)">/)
  // Kits: botão do editor abre o modal local e fechar só fecha a
  // janela; atalho da Bete volta pra Caderneta. Sem s.voltar daqui.
  assert.match(cardapio, /@click="kitsModalAberto = true"/, 'botão Kits do editor é modal local')
  assert.match(cardapio, /<KitsCardapio v-if="kitsModalAberto" :itens="itensParaKits" @fechar="fecharKits" @salvo=/)
  assert.doesNotMatch(kitsCardapio, /s\.tab|standalone/)
  assert.match(kitsCardapio, /defineEmits\(\['fechar', 'salvo', 'cadastrar-receita'\]\)/)
  const fecharKits = trecho(cardapio, 'function fecharKits()', 'const kitsMontaveis')
  assert.doesNotMatch(fecharKits, /s\.voltar\(\)/, 'TabKits fecha com o voltar comum, não o editor')
  assert.match(fecharKits, /if \(props\.standalone && kitsVeioDeAtalho\)/)
  // Hoje: fechar/publicar volta pro Painel (Admin) ou dashboard (Bete);
  // aberto pelo botão local do editor, só fecha o modal
  const fecharHoje = trecho(cardapio, 'async function fecharHoje()', 'useVoltarAndroid(hojeAberto')
  assert.match(fecharHoje, /if \(!hojeVeioDoPainel\) return/)
  assert.match(fecharHoje, /if \(props\.standalone\) emit\('fechar'\)\s+else s\.setTab\('painel'\)/)
  assert.match(cardapio, /@click="hojeAberto = true"/, 'botão local não marca origem de atalho')
})

test('Editar do balcão volta ao balcão nos dois perfis, mesmo remontando', () => {
  const editar = trecho(cardapio, 'function editarDaTelaCheia()', 'function voltarDaEdicao()')
  assert.match(editar, /origemEdicao\.value = 'balcao'/)
  assert.match(editar, /s\.navegar\('cardapio', \{[\s\S]*?modo: 'edicao',[\s\S]*?origem: 'balcao',/)
  assert.match(editar, /cardapio: cardapioAtivo\.value,/)
  assert.match(editar, /novoPedido: novoPedidoEmAndamento\.value,/)
  assert.match(editar, /origemNovoPedido: origemNovoPedido\.value,/)
  assert.match(editar, /standalone: props\.standalone,/, 'Bete não troca aba do Admin; Admin troca')
  // remontagem: restaura da origem retida na store, sem reabrir balcão
  const restaurar = trecho(cardapio, 'function restaurarOrigemEdicao()', 'let timerRetornoPedidos')
  assert.match(restaurar, /s\.origemRetorno/)
  assert.match(restaurar, /origemEdicao\.value = 'balcao'/)
  // voltar da edição: balcão reabre tela cheia; sem origem, histórico/dashboard
  const voltar = trecho(cardapio, 'function voltarDaEdicao()', '// O voltar do Android na edição')
  assert.match(voltar, /if \(props\.standalone\) return emit\('fechar'\)/)
  assert.match(voltar, /return s\.voltar\(\)/)
  assert.match(voltar, /limparOrigemEdicao\(\)[\s\S]*?telaCheiaAberta\.value = true/)
})

test('voltar do Android e pilha de abas preservados', () => {
  // camadas do Cardápio continuam as mesmas funções do botão voltar
  assert.match(cardapio, /useVoltarAndroid\(telaCheiaAberta, fecharTelaCheia\)/)
  assert.match(cardapio, /useVoltarAndroid\(pedidosPainelAberto, fecharPainelPedidos\)/)
  assert.match(cardapio, /useVoltarAndroid\(hojeAberto, fecharHoje\)/)
  assert.match(cardapio, /origemEdicao\.value === 'balcao' && !telaCheiaAberta\.value/)
  // App: voltar Android desfaz um passo da pilha; Painel sai do app
  assert.match(app, /useAndroidBackGuard\(\{[\s\S]*?voltar: \(\) => s\.voltar\(\),/)
  assert.match(store, /function voltar\(\) \{/)
  assert.match(store, /function setTab\(t\) \{/)
  // FAB de Pedidos (lista) continua local, origem 'pedidos': emite do
  // PedidosCardapio e o pai abre o balcão com essa origem
  assert.match(pedidosCardapio, /class="ped-fab"[^>]*@click="emit\('novo-pedido'\)"/)
  assert.match(cardapio, /@novo-pedido="novoPedido\('pedidos'\)"/)
})
