// Rodada 1 UX (auditoria 2026-12-31), itens 5-6:
// 5) Diálogos de escolha com saída neutra: tocar fora / voltar / "Agora não"
//    não grava nenhuma das opções (cancelar pedido com valor recebido,
//    Etiquetas folha nova, etiquetas da produção, gêmeas da importação e
//    conflito de sincronização).
// 6) Confirmação nomeando a ação em: limpar lote da Cozinha (+ descartar
//    correção), desligar categoria do cardápio (+ desmarcar tudo no Hoje),
//    preço em massa, menor preço, limpar recebido e tirar do fiado —
//    sem empilhar confirmação onde a ação já foi confirmada ou não muda nada.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const useConfirm = ler('src/composables/useConfirm.js')
const confirmDialog = ler('src/components/ConfirmDialog.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const pedidos = ler('src/components/cardapio/PedidosCardapio.vue') // Etapa 2: ações do pedido
const etiquetas = ler('src/views/TabEtiquetas.vue')
const etiquetasProducao = ler('src/composables/useEtiquetasProducao.js')
const cozinha = ler('src/views/TabCozinha.vue')
const pagamento = ler('src/components/pedidos/PagamentoPedido.vue')
const store = ler('src/store.js')
// Rodada 2: o aviso das gêmeas saiu dos 3 importadores para o composable
// compartilhado useImportacaoExtrato (prévia antes de gravar).
const importadores = [ler('src/composables/useImportacaoExtrato.js')]

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 5: mecanismo da terceira saída ───────────────────────────────
test('useConfirm: escolha resolve true/alternativa/false, false é neutro', () => {
  assert.match(useConfirm, /alternativaLabel: ''/)
  assert.match(useConfirm, /state\.alternativaLabel = opts\.alternativaLabel \|\| ''/)
  // voltar do Android responde false (neutro), nunca uma das opções
  assert.match(useConfirm, /respond\(false, \{ fromHistory: true \}\)/)
})

test('ConfirmDialog: tocar fora é neutro e a escolha empilha as 3 saídas', () => {
  assert.match(confirmDialog, /class="confirm-overlay" @click\.self="respond\(false\)"/)
  const escolha = trecho(confirmDialog, 'v-if="state.alternativaLabel"', '<div v-else')
  assert.match(escolha, /@click="respond\(true\)">\{\{ state\.confirmLabel \}\}/)
  assert.match(escolha, /@click="respond\('alternativa'\)">\{\{ state\.alternativaLabel \}\}/)
  assert.match(escolha, /btn-ghost" @click="respond\(false\)">\{\{ state\.cancelLabel \}\}/)
  // rótulos longos não cortam em 360px
  assert.match(confirmDialog, /\.confirm-actions--escolha \{ flex-direction: column; \}/)
  assert.match(confirmDialog, /\.confirm-actions--escolha \.btn \{ width: 100%; white-space: normal;/)
})

test('nenhum diálogo de escolha usa o cancelar como opção substantiva', () => {
  for (const fonte of [cardapio, etiquetas, etiquetasProducao, store]) {
    assert.doesNotMatch(fonte, /cancelLabel: '(Nova folha|Ficou retido \/ crédito|Só uma de cada|Ver outra opção)'/)
  }
})

test('cancelar pedido: destino do recebido neutro não cancela nem registra', () => {
  const fn = trecho(pedidos, 'async function cancelarPedido(pedido)', 'async function removerPedido')
  assert.match(fn, /alternativaLabel: 'Ficou retido \/ crédito', cancelLabel: 'Agora não'/)
  assert.match(fn, /if \(!destinoEscolhido\) return/)
  assert.match(fn, /destino = destinoEscolhido === true \? 'devolvido' : 'retido_credito'/)
  // a gravação do cancelamento só vem depois da escolha
  assert.ok(fn.indexOf('if (!destinoEscolhido) return') < fn.indexOf("pedido.status = 'cancelado'"))
})

test('Etiquetas: neutro não imprime folha nova nem limpa quantidades', () => {
  const fn = trecho(etiquetas, 'const escolhaFolha = await confirmar.ask(', 'const resultado = await executar(etiquetas')
  assert.match(fn, /alternativaLabel: 'Nova folha',\s+cancelLabel: 'Agora não'/)
  assert.match(fn, /if \(!escolhaFolha\) return/)
  assert.match(fn, /startPos = escolhaFolha === true \? startPos : 0/)
})

test('etiquetas da produção: neutro não imprime', () => {
  const fn = trecho(etiquetasProducao, 'const escolhaFolha = await confirm.ask(', 'let cells = etiquetas')
  assert.match(fn, /alternativaLabel: 'Nova folha', cancelLabel: 'Agora não'/)
  assert.match(fn, /if \(!escolhaFolha\) return \{ ok: false, cancelado: true \}/)
  assert.match(fn, /if \(escolhaFolha !== true\) startPos = 0/)
})

test('gêmeas: neutro cancela a importação inteira e os importadores avisam', () => {
  const fn = trecho(store, 'const escolhaGemeas = await confirmarAcao.ask(', 'let idsNovos = []')
  assert.match(fn, /alternativaLabel: 'Só uma de cada', cancelLabel: 'Agora não'/)
  assert.match(fn, /if \(!escolhaGemeas\) \{[\s\S]*?cancelado: true,[\s\S]*?importadosCount: 0,/)
  assert.match(fn, /if \(escolhaGemeas === true\) \{/)
  for (const imp of importadores) {
    assert.match(imp, /resultadoImportacao\.value = resumo\.cancelado \? null : resumo/)
    assert.match(imp, /if \(resumo\.cancelado\) \{[\s\S]*?s\.notify\('Importação cancelada — nada foi importado\.', 'warning'\)\s+return/)
  }
})

test('conflito de sync: um diálogo de escolha só, neutro mantém pendente', () => {
  const fn = trecho(store, 'async function resolverConflitoSync()', 'async function iniciarSync()')
  assert.equal(fn.split('.ask(').length - 1, 1)
  assert.match(fn, /confirmLabel: 'Usar a versão do Drive', alternativaLabel: 'Enviar a versão deste aparelho', cancelLabel: 'Decidir depois'/)
  assert.match(fn, /if \(!escolhaConflito\) \{\s+syncStatus\.value = 'conflict'/)
  assert.match(fn, /if \(escolhaConflito === true\) \{/)
})

// ── Item 6: confirmações nomeando a ação ──────────────────────────────
test('limpar lote da Cozinha confirma; pós-produzir não empilha', () => {
  assert.match(cozinha, /else if \(id === 'limpar'\) confirmarLimparLote\(\)/)
  const fn = trecho(cozinha, 'async function confirmarLimparLote()', 'function limparLote()')
  assert.match(fn, /confirmLabel: 'Limpar lote', cancelLabel: 'Manter lote'/)
  assert.match(fn, /if \(!ok\) return\s+limparLote\(\)/)
  // registrar produção já confirmou: limparLote interno segue direto
  assert.match(cozinha, /await s\.registrarLoteComBaixa[\s\S]*?\n  limparLote\(\)\n  s\.notify\(eraAgendado/)
  // descartar correção também confirma nomeando a ação
  const desc = trecho(cozinha, 'async function handleDescartar()', 'function toggleCheck')
  assert.match(desc, /confirmLabel: 'Descartar correção', cancelLabel: 'Continuar corrigindo'/)
  assert.match(desc, /if \(!ok\) return/)
})

test('desligar categoria confirma só ao ocultar; religar é direto', () => {
  const fn = trecho(cardapio, 'async function alternarGrupo(grupo)', '// Resolve o nome de um ingrediente')
  assert.match(fn, /if \(!estaOculta\) \{[\s\S]*?confirmLabel: 'Ocultar categoria', cancelLabel: 'Manter como está'/)
  assert.match(fn, /if \(!ok\) return/)
  assert.match(fn, /grupo\.itens\.forEach\(i => \{ itemCfg\(i\.uuid\)\.ativo = estaOculta \}\)/)
  // os dois caminhos (interruptor e Limpar do Hoje) passam pela mesma função
  assert.equal(cardapio.split('@click="alternarGrupo(grupo)"').length - 1, 2)
})

test('desmarcar tudo do Hoje confirma; sem nada marcado não pergunta', () => {
  const fn = trecho(cardapio, 'async function desmarcarTudoHoje()', 'async function publicarHoje()')
  assert.match(fn, /if \(!ativos\) return/)
  assert.match(fn, /confirmLabel: 'Desmarcar tudo', cancelLabel: 'Manter marcados'/)
  assert.ok(fn.indexOf('if (!ok) return') < fn.indexOf('ativo = false'))
})

test('preço em massa confirma valor e alcance; já igual não pergunta', () => {
  const fn = trecho(cardapio, 'async function aplicarPrecoCategoria(grupo)', '// ── Histórico de Preços')
  assert.match(fn, /if \(!mudam\.length\) \{[\s\S]*?já estão a/)
  assert.match(fn, /confirmLabel: `Aplicar a \$\{grupo\.itens\.length\}/)
  assert.ok(fn.indexOf('if (!ok) return') < fn.indexOf('sincronizarPrecoReceita'))
})

test('menor preço confirma substituir a ordem; já ordenado não pergunta', () => {
  const fn = trecho(cardapio, 'async function ordenarPorPreco(grupo)', 'function salvarOrdemGrupo')
  assert.match(fn, /já está do menor ao maior preço/)
  assert.match(fn, /confirmLabel: 'Ordenar por preço', cancelLabel: 'Manter ordem'/)
  assert.ok(fn.indexOf('if (!ok) return') < fn.indexOf('salvarOrdemGrupo(itens)'))
  // mover um item (setas) continua direto, sem confirmação
  const mover = trecho(cardapio, 'function mover(r, direcao)', 'function podeMover')
  assert.doesNotMatch(mover, /confirmar\.ask/)
})

test('limpar recebido confirma nomeando o valor antes de emitir', () => {
  assert.match(pagamento, /@click="confirmarLimparRecebido">Limpar<\/button>/)
  assert.doesNotMatch(pagamento, /@click="\$emit\('receber', null\)"/)
  const fn = trecho(pagamento, 'async function confirmarLimparRecebido()', 'async function removerFiado()')
  assert.match(fn, /Limpar o valor recebido de \$\{reais\(recebido\)\}/)
  assert.match(fn, /confirmLabel: 'Limpar recebido', cancelLabel: 'Manter'/)
  assert.ok(fn.indexOf('if (!ok) return') < fn.indexOf("emit('receber', null)"))
})

test('tirar do fiado confirma nomeando a ação; com pagamento avisa direto', () => {
  const fn = trecho(pagamento, 'async function removerFiado()', '</script>')
  assert.match(fn, /confirmLabel: fiadoQuitado\.value \? 'Desvincular fiado quitado' : 'Tirar do fiado'/)
  assert.match(fn, /A dívida de \$\{reais\(estado\.value\.falta\)\} é apagada da Caderneta/)
  assert.ok(fn.indexOf('if (!ok) return') < fn.indexOf('tirarDoFiado(props.pedido.uuid)'))
  // sem confirmação fadada a erro: pagamento registrado avisa antes
  assert.ok(fn.indexOf('pagamentos?.length') < fn.indexOf('confirmar.ask'))
})
