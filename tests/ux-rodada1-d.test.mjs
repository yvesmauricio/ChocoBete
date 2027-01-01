// Rodada 1 UX (auditoria 2026-12-31), itens 7-10:
// 7) Faixa fixa "Modo Admin temporário — Sair" em qualquer tela do Admin
//    temporário; sair volta ao perfil vendedor (sem duplicar no Painel).
// 8) Toast de erro dura mais e nunca é verde; sucesso de ação do pedido
//    (pronto/entregar/data/fiado/recebido/etc.) ganha toast curto.
// 9) FAB do Painel abre novo pedido direto; finalizar/voltar retorna a
//    Pedidos (tela cheia como cardápio continua voltando ao Painel).
// 10) Cadastrar loja/cliente no meio da venda avança ao próximo passo com
//     o recém-criado selecionado; editar não avança.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const app = ler('src/App.vue')
const store = ler('src/store.js')
const painelDia = ler('src/components/painel/PainelDia.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const pedidos = ler('src/components/cardapio/PedidosCardapio.vue') // Etapa 2: ações do pedido
const pagamento = ler('src/components/pedidos/PagamentoPedido.vue')
const caderneta = ler('src/views/TabCaderneta.vue')
const ajustes = ler('src/views/TabAjustes.vue')

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 7: faixa fixa do Admin temporário ────────────────────────────
test('faixa fixa no topo do Admin temporário, fora da área que rola', () => {
  const faixa = trecho(app, '<div v-if="modoAdminTemporario" class="admin-temp-faixa"', '<main ref="mainEl"')
  assert.match(faixa, /Modo Admin temporário/)
  assert.match(faixa, /class="admin-temp-sair" @click="voltarParaVendas">Sair<\/button>/)
  // dentro da casca Admin e antes do <main>: visível em qualquer tela,
  // sem cobrir cabeçalho nem sumir ao rolar
  assert.ok(app.indexOf("perfilInfo?.tipo === 'admin'") < app.indexOf('admin-temp-faixa'))
  assert.match(app, /\.admin-temp-faixa \{\s+flex-shrink: 0;/)
  assert.match(app, /\.admin-temp-sair \{\s+flex-shrink: 0; min-height: 44px;/)
  assert.match(app, /\.admin-temp-txt \{[^}]*white-space: nowrap;/)
})

test('sair da faixa volta ao perfil vendedor e some com o modo temporário', () => {
  const fn = trecho(app, 'function voltarParaVendas()', 'function abrirAdminTemporario()')
  assert.match(fn, /modoAdminTemporario\.value = false/)
  assert.match(fn, /perfil\.value = 'bete'/)
  // entrar continua liberando o modo (PIN no AparelhoSheet) e indo a Ajustes
  const entrar = trecho(app, 'function abrirAdminTemporario()', 'function editarAparelho()')
  assert.match(entrar, /modoAdminTemporario\.value = true/)
  // sem duplicar a saída no cartão do Painel; aparelho Admin mantém o atalho
  assert.match(app, /if \(aparelho\.value\.papel === 'vendedor'\) return null/)
  assert.doesNotMatch(app, /label: 'Sair do Admin'/)
})

// ── Item 8: toast de erro nunca verde e dura mais ─────────────────────
test('notify: tipo desconhecido vira warning; erro ≥6s e aviso ≥5s', () => {
  const fn = trecho(store, 'function notify(msg', 'function inferirCategoriaReceita')
  assert.match(fn, /\['success', 'error', 'warning'\]\.includes\(tipo\) \? tipo : 'warning'/)
  assert.match(fn, /tipoFinal === 'error' \? 6000 : tipoFinal === 'warning' \? 5000 : 0/)
  assert.match(fn, /const duracao = ms > 0 \? Math\.max\(ms, minimo\) : ms/)
  assert.match(fn, /toast\.value = \{ msg, tipo: tipoFinal,/)
  // erro é anunciado como alerta, sucesso como status
  assert.match(app, /:role="s\.toast\.tipo === 'error' \? 'alert' : 'status'"/)
})

test('nenhum erro conhecido sai verde (sem tipo) no app inteiro', () => {
  const arquivos = []
  const varrer = (dir) => {
    for (const e of readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
      if (e.isDirectory()) varrer(`${dir}/${e.name}`)
      else if (/\.(vue|js)$/.test(e.name)) arquivos.push(`${dir}/${e.name}`)
    }
  }
  varrer('src')
  // notify('Não …') / notify(err… ) fechando sem tipo = verde por padrão
  const verde = /notify\(\s*(?:'Não[^']*'|`Não[^`]*`|err\?\.message \|\| '[^']*'|err\.message \|\| '[^']*')\s*\)/
  for (const arq of arquivos) {
    assert.doesNotMatch(ler(arq), verde, `${arq}: erro sem tipo (verde)`)
  }
  // os que a auditoria apontou em Ajustes, agora tipados
  for (const msg of [
    "s.notify('Não consegui copiar neste aparelho.', 'error')",
    "s.notify(err?.message || 'Não consegui forçar a atualização agora.', 'error')",
    "s.notify('O token precisa ter pelo menos 32 caracteres.",
    "s.notify(err.message || 'Não foi possível processar a imagem.', 'error')",
  ]) assert.ok(ajustes.includes(msg), msg)
  assert.match(ajustes, /'warning'\)\n    return/)
  // salvar pedido do balcão falhando é erro, não sucesso
  assert.match(cardapio, /s\.notify\?\.\('Não deu pra salvar o pedido — tente de novo\.', 'error'\)/)
})

test('sucesso de ação do pedido ganha toast curto (2s)', () => {
  assert.match(pedidos, /function avisarPedido\(msg\) \{ s\.notify\?\.\(msg, 'success', 2000\) \}/)
  const casos = [
    ['async function confirmarAgendamento(pedido)', 'async function desmarcarAgendamento', /avisarPedido\(`Data combinada: /],
    ['async function desmarcarAgendamento(pedido)', 'async function marcarPronto', /avisarPedido\('Data removida do pedido\.'\)/],
    ['async function marcarPronto(pedido)', 'async function desfazerPronto', /avisarPedido\('Pedido marcado como pronto\.'\)/],
    ['async function desfazerPronto(pedido)', 'async function marcarEntregue', /avisarPedido\('Pronto desfeito\.'\)/],
    ['async function reabrirPedido(pedido)', 'const menuPedido', /avisarPedido\('Pedido reaberto\.'\)/],
    ['async function confirmarCancelamento(pedido)', 'async function removerPedido', /avisarPedido\('Pedido cancelado\.'\)/],
    ['async function removerPedido(pedido)', 'async function atualizarProducaoNaCozinha', /avisarPedido\('Pedido excluído\.'\)/],
    ['async function desfazerEntregaJunta(pedido)', 'const rotuloEntregar', /avisarPedido\('Entrega conjunta desfeita\.'\)/],
    ['async function confirmarEntrega(pedido)', 'const isEntrega', /avisarPedido\(isEntrega\(pedido\) \? 'Pedido entregue\.' : 'Pedido retirado\.'\)/],
  ]
  for (const [inicio, fim, esperado] of casos) {
    assert.match(trecho(pedidos, inicio, fim), esperado, inicio)
  }
  // entregue avisa uma vez só na confirmação (grupo junto não repete)
  assert.doesNotMatch(trecho(pedidos, 'async function marcarEntregue', 'async function confirmarPrePedido'), /avisarPedido/)
  // recebido pelo Pagamento avisa; o silencioso da entrega não dobra
  const recebido = trecho(pedidos, 'async function salvarRecebidoComAviso', 'async function confirmarEntrega')
  assert.match(recebido, /avisarPedido\(valor == null \? 'Recebido limpo\.' : `Recebido registrado: /)
  assert.match(pedidos, /@receber="v => salvarRecebidoComAviso\(pedidoDetalhe, v\)"/)
  // fiado: lançar e tirar/desvincular confirmam curto
  assert.match(pagamento, /s\.notify\(`Lançado no fiado: \$\{reais\(falta\)\}\.`, 'success', 2000\)/)
  assert.match(pagamento, /s\.notify\(fiadoQuitado\.value \? 'Fiado quitado desvinculado\.' : 'Pedido tirado do fiado\.', 'success', 2000\)/)
})

// ── Item 9: FAB do Painel abre novo pedido direto; finalizar cai em
// Pedidos, voltar sem finalizar retorna à origem (Painel/Pedidos) ─────
test('FAB Novo pedido pede abertura direta (não só a lista)', () => {
  // Etapa 1: pedido tipado modo 'novo-pedido' origem 'painel' (sem trocar
  // de aba — a tela cheia abre por cima do Painel)
  assert.match(painelDia, /label: 'Novo pedido', action: \(\) => s\.navegar\('cardapio', \{ modo: 'novo-pedido', origem: 'painel' \}\)/)
  assert.doesNotMatch(painelDia, /action: \(\) => s\.setTab\('pedidos'\)/)
  // App monta o Cardápio mesmo sem visita prévia; ele consome uma vez só
  assert.match(app, /watch\(\(\) => s\.pedidoNavegacao,[\s\S]*?pedido\.modo === 'novo-pedido'[\s\S]*?abasVisitadas\.cardapio = true/)
  const aplicar = trecho(cardapio, 'async function aplicarPedidoCardapio(pedido)', 'function receberPedidoCardapio()')
  assert.match(aplicar, /case 'novo-pedido':[\s\S]*?if \(!props\.standalone\) novoPedido\(pedido\.origem \|\| 'painel'\)/)
  assert.match(cardapio, /watch\(\(\) => s\.pedidoNavegacao, receberPedidoCardapio, \{ immediate: true \}\)/)
})

test('novo pedido guarda a origem; voltar retorna a ela, finalizar a Pedidos', () => {
  const novo = trecho(cardapio, "function novoPedido(origem = 'pedidos')", '// "Ver produção"')
  assert.match(novo, /novoPedidoEmAndamento\.value = true/)
  assert.match(novo, /origemNovoPedido\.value = origem/)
  assert.match(novo, /telaCheiaAberta\.value = true/)
  assert.match(pedidos, /@click="emit\('novo-pedido'\)"/, '"+" da lista emite novo-pedido')
  assert.match(cardapio, /@novo-pedido="novoPedido\('pedidos'\)"/, 'pai marca origem Pedidos')
  // voltar (seta e Android, mesma função): Painel → Painel, Pedidos → lista
  const fechar = trecho(cardapio, 'function fecharTelaCheia()', 'function editarDaTelaCheia')
  assert.match(fechar, /origemNovoPedido\.value === 'painel'[\s\S]*?s\.setTab\('painel'\)/)
  assert.match(fechar, /voltarParaPedidos\(\)/)
  assert.match(fechar, /sairDaTelaCheia\(\)/)
  assert.match(cardapio, /useVoltarAndroid\(telaCheiaAberta, fecharTelaCheia\)/)
  // finalizar: sucesso do balcão aparece e então volta pra lista
  const finalizar = trecho(cardapio, 'async function onMensagemJanela(event)', 'window.addEventListener(\'message\'')
  assert.match(finalizar, /timerRetornoPedidos = setTimeout\(\(\) => \{\s+if \(novoPedidoEmAndamento\.value\) voltarParaPedidos\(\)\s+\}, 1700\)/)
  assert.match(finalizar, /'success', 2500\)/)
  // destino: lista de Pedidos recarregada — Bete reabre a janela
  // local; Admin cai na tela TabPedidos (remonta/recarrega ao entrar)
  // ou, já estando nela ("+" da lista), avisa pra lista reler o banco
  const voltar = trecho(cardapio, 'function voltarParaPedidos()', '// Se chegou aqui direto')
  assert.match(voltar, /novoPedidoEmAndamento\.value = false/)
  assert.match(voltar, /telaCheiaAberta\.value = false/)
  assert.match(voltar, /if \(props\.standalone\) \{ abrirPainelPedidos\(\); return \}/)
  assert.match(voltar, /if \(s\.tab === 'pedidos'\) window\.dispatchEvent\(new Event\('pedidos:atualizados'\)\)/)
  assert.match(voltar, /else s\.setTab\('pedidos'\)/)
})

test('tela cheia como cardápio não vira novo pedido (abrir limpa; Editar preserva pra voltar)', () => {
  const abrir = trecho(cardapio, 'function abrirTelaCheiaCardapio()', '\n}\n')
  assert.match(abrir, /cancelarRetornoPedidos\(\)/)
  assert.match(abrir, /novoPedidoEmAndamento\.value = false/)
  // Editar guarda o novo pedido em curso: voltar da edição reabre a
  // tela cheia como estava (não cai no Painel)
  const editar = trecho(cardapio, 'function editarDaTelaCheia()', '\n}\n')
  assert.match(editar, /cancelarRetornoPedidos\(\)/)
  assert.match(editar, /s\.navegar\('cardapio', \{[\s\S]*?modo: 'edicao',[\s\S]*?origem: 'balcao',/)
  // Etapa 2: Editar do balcão emite do BalcaoCardapio pro pai
  assert.match(cardapio, /@editar="editarDaTelaCheia"/)
  assert.match(cardapio, /@click="abrirTelaCheiaCardapio"/)
})

// ── Item 10: cadastrar no meio da venda avança ─────────────────────────
test('loja recém-cadastrada é selecionada e avança pros clientes', () => {
  const gravar = trecho(caderneta, 'async function gravarLoja(obj)', 'async function reativarLoja')
  assert.match(gravar, /if \(!editou && tela\.value === 'lojas'\) \{/)
  assert.match(gravar, /const nova = lojas\.value\.find\(l => l\.id === r\.id\)/)
  assert.match(gravar, /buscaLojas\.value = ''; escolherLoja\(nova\)/)
  // escolherLoja é o próximo passo: clientes da loja
  const escolher = trecho(caderneta, 'function escolherLoja(l)', 'async function irParaNovaVenda')
  assert.match(escolher, /lojaAtual\.value = l/)
  assert.match(escolher, /irPara\('clientes'\)/)
  // reativada no meio da venda também avança
  const reativar = trecho(caderneta, 'async function reativarLoja', 'async function confirmarExcluirLoja')
  assert.match(reativar, /if \(tela\.value === 'lojas'\) \{[\s\S]*?escolherLoja\(reativada\)/)
})

test('cliente recém-cadastrada é selecionada e abre a Nova Venda', () => {
  const finalizar = trecho(caderneta, 'async function finalizarSalvarCliente', 'async function salvarCliente_')
  assert.match(finalizar, /if \(avancar && clienteId != null && tela\.value === 'clientes'\) \{/)
  assert.match(finalizar, /const nova = clientes\.value\.find\(c => c\.id === clienteId\)/)
  assert.match(finalizar, /buscaClientes\.value = ''; escolherCliente\(nova\)/)
  // só cadastro novo avança; edição fica onde estava
  const gravar = trecho(caderneta, 'async function gravarCliente(obj', 'async function reativarCliente')
  assert.match(gravar, /finalizarSalvarCliente\(msgOk, r\.id, !obj\.id\)/)
  // duplicada movida/reativada a partir do cadastro também avança com ela
  assert.match(gravar, /finalizarSalvarCliente\('Cliente movida para esta loja!', dup\.id, true\)/)
  // escolherCliente é o próximo passo: Nova Venda com ela
  const escolher = trecho(caderneta, 'function escolherCliente(c)', '// ── Nova Venda')
  assert.match(escolher, /clienteAtual\.value = c/)
  assert.match(escolher, /iniciarLancar\(\)/)
  assert.match(escolher, /irPara\('lancar'\)/)
  // reativada na tela de clientes da venda também avança
  const reativar = trecho(caderneta, 'async function reativarCliente(c)', 'async function confirmarExcluirCliente')
  assert.match(reativar, /if \(tela\.value === 'clientes'\) \{[\s\S]*?escolherCliente\(reativada\)/)
})
