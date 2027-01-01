// Rodada 2 UX (auditoria 2026-12-31), itens 12 e 15:
// 12) Digitar quantidade na Nova Venda (Caderneta) e ao editar pedido, além
//     do stepper; stepper repete ao segurar. Quantidade inválida/zero avisa
//     e mantém o item — nunca remove em silêncio.
// 15) Ação principal do pedido fixa no rodapé da folha de detalhe (combinar
//     data / já está pronto / entregar conforme o estado; editor aberto vira
//     confirmar/cancelar no rodapé); fiado resolvido dentro do editor de
//     entrega, sem voltar ao topo; atalho pra cadastrar loja no fiado do
//     pedido quando não há nenhuma loja.
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { interpretarQuantidade, criarRepeticaoSegurar, QTD_MAXIMA } from '../src/modules/quantidadeStepper.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const caderneta = ler('src/views/TabCaderneta.vue')
const pedidos = ler('src/components/cardapio/PedidosCardapio.vue') // Etapa 2: folha de detalhes
const editar = ler('src/components/pedidos/EditarPedido.vue')
const pagamento = ler('src/components/pedidos/PagamentoPedido.vue')
const stepperUi = ler('src/components/ui/Stepper.vue') // Etapa 6: Nova Venda no Stepper único

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 12: interpretar quantidade digitada ──────────────────────────
test('quantidade digitada válida: inteiro, com espaços, zero quando min é 0', () => {
  assert.deepEqual(interpretarQuantidade('50'), { ok: true, qtd: 50 })
  assert.deepEqual(interpretarQuantidade(' 7 '), { ok: true, qtd: 7 })
  assert.deepEqual(interpretarQuantidade('0'), { ok: true, qtd: 0 })
  assert.deepEqual(interpretarQuantidade(String(QTD_MAXIMA)), { ok: true, qtd: QTD_MAXIMA })
})

test('quantidade inválida/zero abaixo do mínimo é erro nomeado, não remoção', () => {
  assert.deepEqual(interpretarQuantidade(''), { ok: false, motivo: 'vazia' })
  assert.deepEqual(interpretarQuantidade('   '), { ok: false, motivo: 'vazia' })
  assert.deepEqual(interpretarQuantidade('abc'), { ok: false, motivo: 'invalida' })
  assert.deepEqual(interpretarQuantidade('2,5'), { ok: false, motivo: 'invalida' })
  assert.deepEqual(interpretarQuantidade('-3'), { ok: false, motivo: 'invalida' })
  assert.deepEqual(interpretarQuantidade('0', { min: 1 }), { ok: false, motivo: 'abaixoMin' })
  assert.deepEqual(interpretarQuantidade(String(QTD_MAXIMA + 1)), { ok: false, motivo: 'acimaMax' })
})

// ── Item 12: stepper repete ao segurar ────────────────────────────────
test('toque rápido conta 1× (click depois do toque não dobra)', () => {
  let n = 0
  const r = criarRepeticaoSegurar()
  r.pressionar({ button: 0, pointerId: 1 }, () => { n++ })
  r.soltar({ pointerId: 1 })
  r.clicar({ detail: 1 }, () => { n++ })
  assert.equal(n, 1)
})

test('segurar repete após o atraso e para ao soltar; click final não dobra', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let n = 0
    const r = criarRepeticaoSegurar({ atraso: 450, intervalo: 90 })
    r.pressionar({ button: 0, pointerId: 1 }, () => { n++ })
    assert.equal(n, 1)
    mock.timers.tick(449)
    assert.equal(n, 1, 'antes do atraso não repete')
    mock.timers.tick(1)
    for (let i = 0; i < 4; i++) mock.timers.tick(90)
    assert.equal(n, 6, 'repete a cada intervalo')
    r.soltar({ pointerId: 1 })
    mock.timers.tick(1000)
    assert.equal(n, 6, 'soltar para a repetição')
    r.clicar({ detail: 1 }, () => { n++ })
    assert.equal(n, 6, 'click depois de segurar não soma outra')
  } finally { mock.timers.reset() }
})

test('repetição para quando a ação devolve false (limite/linha removida)', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let n = 0
    const r = criarRepeticaoSegurar({ atraso: 100, intervalo: 50 })
    r.pressionar({ button: 0, pointerId: 1 }, () => { n++; return n < 3 })
    for (let i = 0; i < 20; i++) mock.timers.tick(50)
    assert.equal(n, 3)
  } finally { mock.timers.reset() }
})

test('teclado/leitor de tela (click detail 0) continua funcionando', () => {
  let n = 0
  const r = criarRepeticaoSegurar()
  r.clicar({ detail: 0 }, () => { n++ })
  r.clicar({ detail: 0 }, () => { n++ })
  assert.equal(n, 2)
})

test('segundo dedo não rouba a repetição nem solta a do primeiro', () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    let n = 0
    const r = criarRepeticaoSegurar({ atraso: 100, intervalo: 50 })
    r.pressionar({ button: 0, pointerId: 1 }, () => { n++ })
    r.pressionar({ button: 0, pointerId: 2 }, () => { n += 100 })
    r.soltar({ pointerId: 2 })
    mock.timers.tick(100); mock.timers.tick(50)
    assert.equal(n, 3, 'só o primeiro dedo conta e continua repetindo')
    r.soltar({ pointerId: 1 })
  } finally { mock.timers.reset() }
})

// ── Item 12: Nova Venda (categorias, variantes e produtos) ────────────
test('Nova Venda: número do stepper é campo digitável nos três modos', () => {
  // Stepper único (etapa 6): inteiro digitável nas três linhas do lançar
  assert.equal(caderneta.split('editavel="inteiro" repetir').length - 1, 3)
  assert.match(stepperUi, /:pattern="editavel === 'inteiro' \? '\[0-9\]\*' : undefined"/)
  assert.match(stepperUi, /:inputmode="editavel === 'decimal' \? 'decimal' : 'numeric'"/)
  // sem preço não digita quantidade (categoria abre Definir preço; produto trava)
  assert.match(caderneta, /:model-value="qtds\[c\.id\] \|\| 0"[\s\S]*?:disabled="!\(c\.preco > 0\)"/)
  assert.match(caderneta, /:model-value="qtdProdutos\[p\.id\] \|\| 0"[\s\S]*?:disabled="!\(p\.preco > 0\)"/)
})

test('Nova Venda: −/+ segurando repetem nos três modos, sem menu de contexto', () => {
  // repetir mora no Stepper único: segurar repete, soltar para, sem menu
  assert.match(stepperUi, /@pointerdown="pressionar\(\$event, -1\)"/)
  assert.match(stepperUi, /@pointerdown="pressionar\(\$event, 1\)"/)
  assert.match(stepperUi, /@contextmenu\.prevent/)
  assert.match(stepperUi, /onBeforeUnmount\(\(\) => repeticao\.soltar\(\)\)/)
  // parar no limite: teto 999 nas três linhas; extra avulso some ao zerar
  assert.equal(caderneta.split(':max="QTD_MAXIMA"').length - 1, 2)
  assert.match(caderneta, /:max="p\.preco > 0 \? QTD_MAXIMA :/)
  assert.match(trecho(caderneta, 'function definirQtdExtra(l, novo)', '// Quantidade digitada'),
    /linhasExtras\.value = linhasExtras\.value\.filter/)
})

test('Nova Venda: zero/inválida avisa e mantém, nunca tira em silêncio', () => {
  // zero digitado com item lançado: Stepper caderneta mantém e avisa
  assert.match(stepperUi, /startsWith\('caderneta'\) && r\.qtd === 0 && atual > 0/)
  assert.match(stepperUi, /ev\.target\.value = atual/)
  const avisar = trecho(caderneta, 'function avisarQtd(nome, motivo, atual)', '// ── Outros valores')
  assert.match(avisar, /Quantidade zero não tira .* da venda — mantive/)
  assert.match(avisar, /Quantidade inválida para .* — mantive/)
  assert.match(avisar, /'warning'\)/)
  assert.doesNotMatch(avisar, /delete qtds/)
})

// ── Item 12: editar pedido ────────────────────────────────────────────
test('EditarPedido: digita quantidade, stepper repete, lixeira continua explícita', () => {
  // Stepper único (etapa 5): inteiro + repetir, segurar repete no componente
  assert.match(editar, /<Stepper :model-value="i\.qtd" :min="1" :max="QTD_MAXIMA" editavel="inteiro" repetir/)
  assert.match(editar, /@invalido="\(\{ motivo, atual \}\) => avisarQtd\(i, motivo, atual\)"/)
  assert.match(editar, /:disabled="itens\.length === 1" @click="itens\.splice\(idx, 1\)"/)
})

test('EditarPedido: zero/inválida avisa e mantém o item; válido recalcula como o stepper', () => {
  const digitar = trecho(editar, 'function avisarQtd(i, motivo, atual)', 'function adicionar()')
  assert.match(digitar, /Quantidade zero não remove .* — mantive .* lixeira/)
  assert.match(digitar, /Quantidade inválida para .* — mantive/)
  assert.doesNotMatch(digitar, /splice/)
  // mesmo caminho do stepper: subtotal, prontas e kit preservados
  const definir = trecho(editar, 'function definirQtd(i, nova)', 'function mudarQtd')
  assert.match(definir, /i\.subtotal = cent\(unit \* i\.qtd\)/)
  assert.match(definir, /if \(i\.qtdPronta > i\.qtd\) i\.qtdPronta = i\.qtd/)
  assert.match(definir, /delete i\.prontasKit/)
  assert.match(trecho(editar, 'function mudarQtd(i, delta)', '// Quantidade digitada'),
    /if \(nova < 1 \|\| nova > QTD_MAXIMA\) return false/)
})

// ── Item 15: rodapé fixo com a ação principal ─────────────────────────
test('rodapé fixo fica fora da área que rola, com principal + entregar + Mais', () => {
  const folha = trecho(pedidos, '<!-- Folha de detalhes do pedido', '<script setup>')
  const corpoFim = folha.indexOf('<div class="pd-rodape">')
  assert.ok(corpoFim > folha.indexOf('<MenuAcoes'), 'rodapé depois do corpo rolável')
  const rodape = folha.slice(corpoFim)
  assert.match(rodape, /@click="acaoDoPedido\(acaoPrincipal\(pedidoDetalhe\)\.id\)"/)
  assert.match(rodape, /acaoPrincipal\(pedidoDetalhe\)\.rotulo/)
  assert.match(rodape, /v-else-if="pedidoEmAberto\(pedidoDetalhe\) && acaoPrincipal\(pedidoDetalhe\)\.id !== 'entregar'"[^>]*@click="iniciarEntrega\(pedidoDetalhe\)"/)
  // pré-pedido: principal confirma, secundário cancela (com motivo opcional)
  assert.match(rodape, /v-if="ehPrePedido\(pedidoDetalhe\)"[^>]*@click="iniciarCancelamento\(pedidoDetalhe\)"/)
  assert.match(rodape, /aria-label="Mais ações" @click="menuPedido = true"/)
  // ações não moram mais no fim da rolagem
  assert.doesNotMatch(folha, /class="pd-acoes"/)
  assert.match(pedidos, /\.pd-rodape \{[^}]*flex: 0 0 auto/)
  assert.match(pedidos, /\.pd-rodape \.pd-rodape-btn \{[^}]*min-height: 50px/)
})

test('ação principal conforme o estado: combinar → pronto → entregar; Ver produção não some', () => {
  const principal = trecho(pedidos, 'function acaoPrincipal(p)', 'function acoesDoPedido')
  assert.match(principal, /status === 'entregue' \|\| p\.status === 'cancelado'.*'reabrir'/)
  assert.match(principal, /status === 'pronto'.*'entregar'.*rotuloEntregar/)
  assert.match(principal, /!p\.agendadoPara.*'agendar'.*'Combinar data'/)
  assert.match(principal, /'pronto'.*'Já está pronto'/)
  // rota antiga preservada no menu (e o cartão Produção segue na folha)
  assert.match(pedidos, /item\('producao', 'Ver produção', 'fas fa-industry'\)/)
  assert.match(pedidos, /producao: \(\) => \{/)
})

test('editor aberto: rodapé vira confirmar/cancelar e a folha rola até o editor', () => {
  const rodape = trecho(pedidos, '<div class="pd-rodape">', '</Teleport>')
  assert.match(rodape, /v-else-if="pedidoAgendando === pedidoDetalhe\.uuid"[\s\S]*?@click="confirmarAgendamento\(pedidoDetalhe\)"[\s\S]*?Confirmar data/)
  assert.match(rodape, /v-if="cancelandoPedido === pedidoDetalhe\.uuid"[\s\S]*?@click="confirmarCancelamento\(pedidoDetalhe\)"/)
  assert.match(rodape, /@click="cancelarEdicaoAgendamento">Cancelar/)
  assert.match(rodape, /v-else-if="entregaEditando === pedidoDetalhe\.uuid"[\s\S]*?@click="confirmarEntrega\(pedidoDetalhe\)"/)
  assert.match(rodape, /@click="cancelarEdicaoEntrega">Cancelar/)
  // mesma trava de sempre pra salvar a entrega (falta sem destino não fecha)
  assert.match(rodape, /\['', 'fiado'\]\.includes\(pagamentoNaEntrega\)/)
  // editor sem botões duplicados dentro do cartão
  const editores = trecho(pedidos, '<!-- Editores:', '<p v-else-if="pedidoDetalhe.status')
  assert.doesNotMatch(editores, /pd-editor-acoes|confirmarAgendamento|confirmarEntrega/)
  assert.match(pedidos, /function rolarAteEditorPedido\(\) \{[\s\S]*?getElementById\('pd-editor-pedido'\)\?\.scrollIntoView/)
  assert.equal(pedidos.split('rolarAteEditorPedido()').length - 1, 4, 'definição + abrir data + abrir entrega + abrir cancelamento')
})

// ── Item 15: fiado dentro do editor de entrega ────────────────────────
test('fiado se resolve no editor de entrega, sem voltar ao topo', () => {
  const editor = trecho(pedidos, '<!-- Editor: registrar data da entrega -->', '<p v-else-if="pedidoDetalhe.status')
  assert.match(editor, /v-if="pagamentoNaEntrega === 'fiado'"/)
  assert.match(editor, /<PagamentoPedido v-if="!fiadosPorPedido\[pedidoDetalhe\.uuid\]"[\s\S]*?somente-fiado/)
  assert.match(editor, /@voltar="pagamentoNaEntrega = ''"/)
  assert.doesNotMatch(editor, /no quadro Pagamento, no topo/)
  // entrega conjunta: fiado deste pedido lançado e falta do outro é explicada
  assert.match(editor, /Este pedido já está no fiado\. O que ainda falta é do outro pedido/)
  // custo nunca aparece no rodapé/editor (interno, nem pro cliente)
  assert.doesNotMatch(editor + trecho(pedidos, '<div class="pd-rodape">', '</Teleport>'), /custo/i)
})

test('PagamentoPedido somente-fiado: só o formulário, já aberto, Voltar avisa o pai', () => {
  assert.match(pagamento, /somenteFiado: \{ type: Boolean, default: false \}/)
  assert.match(pagamento, /onMounted\(\(\) => \{ if \(props\.somenteFiado\) \{ modo\.value = 'fiado'; abrirFiado\(\) \} \}\)/)
  assert.match(pagamento, /<div v-if="!somenteFiado" class="pg-topo">/)
  assert.match(pagamento, /<template v-if="!somenteFiado && modo === ''">/)
  assert.match(pagamento, /function voltarDoFiado\(\) \{\s*if \(props\.somenteFiado\) emit\('voltar'\)/)
  // quadro normal intacto: Pix da falta continua só fora do modo embutido
  assert.match(pagamento, /v-if="mostrarPix" class="pg-pix"/)
})

// ── Item 15: cadastrar loja no fiado do pedido ────────────────────────
test('sem nenhuma loja, cadastra ali mesmo e já seleciona (sem beco)', () => {
  assert.doesNotMatch(pagamento, /Cadastre uma loja na Caderneta/)
  const form = trecho(pagamento, `<div v-else-if="modo === 'fiado'"`, '<label><span>Pagar até</span>')
  assert.match(form, /v-if="lojas\.length"/)
  assert.match(form, /<div v-else class="pg-nova-loja">/)
  assert.match(form, /v-model="nomeNovaLoja"[^>]*placeholder="Nome da loja"/)
  assert.match(form, /:disabled="!nomeNovaLoja\.trim\(\) \|\| salvandoLoja" @click="cadastrarLoja">Cadastrar loja/)
  const cadastrar = trecho(pagamento, 'async function cadastrarLoja()', 'async function salvarNoFiado()')
  assert.match(cadastrar, /salvarLojaValidada\(\{ nome \}\)/)
  assert.match(cadastrar, /lojas\.value = await getLojas\(\)\s*\n\s*lojaId\.value = r\.id/)
  assert.match(cadastrar, /Loja cadastrada e selecionada/)
  // duplicada ativa: seleciona a existente, não cria outra
  assert.match(cadastrar, /já estava cadastrada — selecionei ela/)
  // arquivada: só reativa com confirmação
  assert.match(cadastrar, /confirmar\.ask\([\s\S]*?Reativar loja/)
  assert.match(cadastrar, /salvarLojaValidada\(\{ id: dup\.id, arquivado: false \}\)/)
})
