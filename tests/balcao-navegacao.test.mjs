// Regressão (2026-12-31, relato no aparelho): trocar Padrão → Festa na
// tela cheia destravava o Editar; Editar caía no Painel; FAB do Painel
// abria o balcão e voltar caía em Pedidos, cujo "+" reabria o balcão.
// Depois: entrou em Editar a partir do cardápio (balcão) e voltar da
// edição caía no Painel, em vez de retornar ao cardápio em tela cheia.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const vue = readFileSync(new URL('../src/views/TabCardapio.vue', import.meta.url), 'utf8')
const balcao = readFileSync(new URL('../src/components/cardapio/BalcaoCardapio.vue', import.meta.url), 'utf8')
const pedidos = readFileSync(new URL('../src/components/cardapio/PedidosCardapio.vue', import.meta.url), 'utf8')

function trecho(inicio, fim) {
  const i = vue.indexOf(inicio)
  assert.ok(i >= 0, `não encontrado: ${inicio}`)
  const j = vue.indexOf(fim, i + inicio.length)
  assert.ok(j > i, `fim não encontrado depois de: ${inicio}`)
  return vue.slice(i, j)
}

test('trava do balcão vale pros dois cardápios (trocar não destrava)', () => {
  // efetiva = ligada em qualquer um dos dois, não só no ativo
  assert.match(vue, /const abrirTelaCheiaPadrao = computed\(\(\) =>\s+!!\(config\.abrir_tela_cheia_padrao \|\| configOutro\.value\?\.\abrir_tela_cheia_padrao\)\)/)
  // Etapa 2: a trava é só a preferência (prop travado do BalcaoCardapio);
  // segurar 1s emite "editar" e voltar da edição reabre travado
  assert.match(vue, /const modoBalcaoTravado = computed\(\(\) => abrirTelaCheiaPadrao\.value\)/)
  assert.match(vue, /:travado="modoBalcaoTravado"/)
  assert.doesNotMatch(vue, /editarLiberado|timerRetrava/)
  // trocar de cardápio não mexe na trava
  const trocar = trecho('async function trocarCardapio(id)', '// ── Swipe')
  assert.doesNotMatch(trocar, /modoBalcaoTravado|abrir_tela_cheia_padrao/)
  // ligar/desligar grava nos dois cardápios
  const alternar = trecho('async function alternarTelaCheiaPadrao()', 'async function definirAbaPadrao')
  assert.match(alternar, /config\.abrir_tela_cheia_padrao = novo/)
  assert.match(alternar, /salvarConfigCardapio\(outroId/)
  assert.match(vue, /:aria-checked="abrirTelaCheiaPadrao" @click="alternarTelaCheiaPadrao"/)
  // abertura automática também usa a preferência efetiva
  assert.doesNotMatch(vue, /else if \(config\.abrir_tela_cheia_padrao\) telaCheiaAberta/)
  assert.match(vue, /if \(abrirTelaCheiaPadrao\.value\) telaCheiaAberta\.value = true/)
})

test('Editar abre a edição do cardápio ativo, mesmo vindo do Painel/Pedidos', () => {
  const editar = trecho('function editarDaTelaCheia()', 'function abrirTelaCheiaCardapio()')
  assert.match(editar, /telaCheiaAberta\.value = false/)
  // aba por baixo pode ser Painel/Pedidos: força a aba Cardápio (o
  // cardápioAtivo — ex. Festa — não muda, então edita o ativo)
  assert.match(editar, /if \(!props\.standalone && s\.tab !== 'cardapio'\) suprimirAberturaAutomatica = true/)
  assert.match(editar, /standalone: props\.standalone/, 'Bete não mexe nas abas do Admin')
  assert.doesNotMatch(editar, /cardapioAtivo\.value =/)
  assert.match(editar, /pedidosPainelAberto\.value = false/, 'painel de Pedidos não cobre o editor')
  assert.match(editar, /s\.navegar\('cardapio', \{[\s\S]*?modo: 'edicao',[\s\S]*?origem: 'balcao',/, 'origem registrada no pedido, fora do componente')
  // trocar a aba pro Cardápio não reabre a tela cheia automática
  assert.match(editar, /suprimirAberturaAutomatica = true/)
  assert.match(vue, /if \(suprimirAberturaAutomatica\) \{ suprimirAberturaAutomatica = false; return \}/)
})

test('novo pedido: voltar retorna à origem, sem loop Painel ⇄ Pedidos', () => {
  // FAB do Painel marca origem Painel (no pedido); "+" da lista, origem Pedidos
  assert.match(vue, /novoPedido\(pedido\.origem \|\| 'painel'\)/)
  // Etapa 2: o "+" da lista (PedidosCardapio) emite novo-pedido; o pai
  // abre o balcão marcando a origem Pedidos
  assert.match(pedidos, /@click="emit\('novo-pedido'\)"/)
  assert.match(vue, /@novo-pedido="novoPedido\('pedidos'\)"/)
  const novo = trecho("function novoPedido(origem = 'pedidos')", '// "Ver produção"')
  assert.match(novo, /origemNovoPedido\.value = origem/)
  // voltar: origem Painel → Painel (nunca Pedidos); senão → lista
  const fechar = trecho('function fecharTelaCheia()', 'function editarDaTelaCheia')
  const ramoPainel = fechar.slice(fechar.indexOf("origemNovoPedido.value === 'painel'"))
  assert.match(ramoPainel, /s\.setTab\('painel'\)\s+return/)
  assert.doesNotMatch(ramoPainel.slice(0, ramoPainel.indexOf('return')), /voltarParaPedidos/)
  assert.match(fechar, /voltarParaPedidos\(\)\s+return/)
  // tela cheia normal (não é novo pedido): Painel no Admin, dashboard na Bete
  assert.match(fechar, /sairDaTelaCheia\(\)/)
  const sair = trecho('function sairDaTelaCheia()', 'function fecharTelaCheia()')
  assert.match(sair, /if \(props\.standalone\) emit\('fechar'\)\s+else s\.setTab\('painel'\)/)
  // finalizar continua caindo na lista de Pedidos (rodada 1, item 9)
  const finalizar = trecho('async function onMensagemJanela(event)', "window.addEventListener('message'")
  assert.match(finalizar, /if \(novoPedidoEmAndamento\.value\) voltarParaPedidos\(\)/)
  // toda saída limpa a origem
  for (const fn of ['function voltarParaPedidos()', 'function abrirTelaCheiaCardapio()']) {
    assert.match(trecho(fn, '\n}\n'), /origemNovoPedido\.value = null/, fn)
  }
})

test('voltar da edição vinda do balcão reabre a tela cheia, não o Painel', () => {
  // Editar a partir da tela cheia registra a origem nos DOIS perfis
  // (Admin e Bete standalone); só novo pedido (FAB/"+") não registra.
  const editar = trecho('function editarDaTelaCheia()', 'function voltarDaEdicao()')
  // registra SEMPRE que veio da tela cheia — inclusive novo pedido do
  // FAB do Painel (Admin), caminho em que o voltar caía no Painel
  assert.match(editar, /origemEdicao\.value = 'balcao'/)
  assert.doesNotMatch(editar, /!novoPedidoEmAndamento/, 'novo pedido também registra origem')
  assert.match(editar, /origem: 'balcao',/)
  assert.match(editar, /novoPedido: novoPedidoEmAndamento\.value,/)
  assert.match(editar, /origemNovoPedido: origemNovoPedido\.value,/)
  // seta do cabeçalho da edição usa voltarDaEdicao (não o s.voltar direto)
  // cabeçalho único nos dois perfis — nunca emit('fechar') direto
  assert.match(vue, /<TelaHeader titulo="Cardápio" voltar :ao-voltar="voltarDaEdicao" \/>/)
  // voltar do Android na edição faz o mesmo, só com origem do balcão
  assert.match(vue, /useVoltarAndroid\(\s+computed\(\(\) => origemEdicao\.value === 'balcao' && !telaCheiaAberta\.value && \(props\.standalone \|\| s\.tab === 'cardapio'\)\),\s+voltarDaEdicao\s+\)/)
  const voltar = trecho('function voltarDaEdicao()', '// O voltar do Android na edição')
  // sem origem registrada: retorno de sempre (histórico/Painel)
  assert.match(voltar, /if \(origemEdicao\.value !== 'balcao'\) \{[\s\S]*?if \(props\.standalone\) return emit\('fechar'\)[\s\S]*?return s\.voltar\(\)/)
  // com origem: reabre a tela cheia, mesmo cardápio ativo, trava de volta
  assert.match(voltar, /limparOrigemEdicao\(\)/)
  // trava de volta: a preferência não mudou, o balcão reabre travado
  assert.doesNotMatch(voltar, /abrir_tela_cheia_padrao/)
  assert.match(voltar, /telaCheiaAberta\.value = true/)
  assert.doesNotMatch(voltar, /cardapioAtivo\.value =/, 'não troca Padrão/Festa ao retornar')
  assert.doesNotMatch(voltar, /setTab\('painel'\)/)
  // origem não vaza: sair da aba ou entrar em outro fluxo limpa
  assert.match(vue, /if \(!props\.standalone && aba !== 'cardapio'\) \{ limparOrigemEdicao\(\); intencaoEntrada = null \}/)
  for (const fn of ['function fecharTelaCheia()', 'function abrirTelaCheiaCardapio()', 'function voltarParaPedidos()', "function novoPedido(origem = 'pedidos')"]) {
    assert.match(trecho(fn, '\n}\n'), /limparOrigemEdicao\(\)/, fn)
  }
})

test('Admin remontando: origem da edição persiste fora do componente', () => {
  // Etapa 1: origem de retorno retida na store (s.origemRetorno, via
  // navegar modo 'edicao' origem 'balcao') com cardápio ativo + novo
  // pedido em curso; restaura ao remontar sem reabrir a tela cheia por
  // cima da edição. Sem sessionStorage de navegação.
  assert.doesNotMatch(vue, /sessionStorage/)
  const restaurar = trecho('function restaurarOrigemEdicao()', 'let timerRetornoPedidos')
  assert.match(restaurar, /const retorno = s\.origemRetorno/)
  assert.match(restaurar, /retorno\.origem !== 'balcao'/)
  assert.match(restaurar, /origemEdicao\.value = 'balcao'/)
  assert.match(restaurar, /cardapioAtivo\.value = dados\.cardapio/)
  assert.match(restaurar, /novoPedidoEmAndamento\.value = !!dados\.novoPedido/)
  // atalho "Editar cardápio" do Painel (edição direta) vence a origem
  assert.match(vue, /const edicaoDoBalcao = !edicaoDireta && \(props\.standalone \|\| s\.tab === 'cardapio'\) && restaurarOrigemEdicao\(\)/)
  assert.match(vue, /abrirTelaCheiaPadrao\.value && !edicaoDoBalcao/)
  const limpar = trecho('function limparOrigemEdicao()', 'function restaurarOrigemEdicao()')
  assert.match(limpar, /s\.limparOrigemRetorno\(\)/)
})

test('botão voltar único nos dois perfis e na tela cheia', () => {
  const botao = readFileSync(new URL('../src/components/BotaoVoltar.vue', import.meta.url), 'utf8')
  assert.match(botao, /width: 44px; height: 44px/)
  assert.match(botao, /fa-arrow-left/)
  assert.match(botao, /\.botao-voltar:active \{ background: var\(--accent-soft\)/)
  const header = readFileSync(new URL('../src/components/TelaHeader.vue', import.meta.url), 'utf8')
  assert.match(header, /<BotaoVoltar v-if="voltar" @voltar="aoClicarVoltar" \/>/)
  assert.doesNotMatch(header, /tela-voltar/)
  // edição (via TelaHeader) e tela cheia (BalcaoCardapio) usam o mesmo
  assert.equal((balcao.match(/<BotaoVoltar /g) || []).length, 1)
  assert.equal((vue.match(/<BotaoVoltar /g) || []).length, 0)
  assert.doesNotMatch(vue + balcao, /cp-fs-voltar/)
})
