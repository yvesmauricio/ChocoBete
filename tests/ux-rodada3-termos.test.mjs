// Rodada 3 UX, item 20: um nome por conceito (terminologia unificada).
// - Lançar fiado: entrada, título da tela e manual (some "Nova Venda").
// - Registrar pagamento: conceito, título do modal e confirmação.
//   "Receber" é só a forma curta de entrada onde 360px manda (fileira da
//   cliente, detalhe, swipe); "Quitar dívida" é só a confirmação do total
//   — o antigo botão "Quitar" abria Total/Parcial, prometendo demais.
// - Financeiro e Produção: sem `curto` divergente ("Finanças"/"Produções").
// - Explicação que só vivia em `title` (invisível no toque) vira texto
//   visível: preço da lista de compras e selos de origem.
//   Cadeado do balcão (TabCardapio.vue): manual documenta segurar o
//   botão Editar com cadeado por 1 segundo (tests/cabecalho-balcao).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const caderneta = ler('src/views/TabCaderneta.vue')
const pagamento = ler('src/components/pedidos/PagamentoPedido.vue')
const navegacao = ler('src/modules/navegacao.js')
const producao = ler('src/views/TabProducao.vue')
const painel = ler('src/views/TabPainel.vue')
const manual = ler('docs/manual-usuario.md')

test('lançar fiado: título da tela e entradas com o mesmo nome', () => {
  assert.match(caderneta, /<h2 class="cad-hdr-titulo">Lançar fiado<\/h2>/)
  assert.match(caderneta, /<strong>Lançar fiado<\/strong>/)
  assert.match(caderneta, /aria-label="Lançar fiado" title="Lançar fiado"/)
  // nenhum rótulo visível "Nova venda/Venda" sobra (comentários internos podem ficar)
  assert.doesNotMatch(caderneta, />Nova Venda</)
  assert.doesNotMatch(caderneta, /"Nova venda"/)
  assert.doesNotMatch(caderneta, /na nova venda/)
  assert.doesNotMatch(manual, /Nova venda|Nova Venda/)
  assert.match(manual, /Toque em \*\*Lançar fiado\*\*/)
})

test('registrar pagamento: modal e confirmação; Receber é a entrada curta', () => {
  // título do modal (por compra e por cliente) e confirmações
  assert.equal(caderneta.split('> Registrar pagamento</div>').length - 1, 2)
  assert.match(caderneta, /@click="confirmarReceber"\n\s*><i class="fas fa-check"><\/i> Registrar pagamento<\/button>/)
  assert.match(caderneta, /@click="confirmarReceberParcial"\n\s*><i class="fas fa-check"><\/i> Registrar pagamento<\/button>/)
  // fileira da cliente (360px): entrada curta Receber, sem prometer o total
  assert.match(caderneta, /class="cad-btn-quitar" aria-label="Receber — registrar pagamento" @click="abrirQuitarTudo\(c\)">[\s\S]*?Receber\s*<\/button>/)
  assert.doesNotMatch(caderneta, /^\s+Quitar\s*$/m)
  // detalhe da compra: mesma entrada curta
  assert.match(caderneta, /aria-label="Receber — registrar pagamento"\n\s*@click="abrirReceber\(fiadoDetalhe\)/)
  // Quitar só como confirmação do total, dentro do modal
  assert.match(caderneta, /@click="quitarTudo"\n\s*><i class="fas fa-check"><\/i> Quitar dívida<\/button>/)
  assert.match(manual, /Toque em \*\*Receber\*\* — é a forma curta de \*\*Registrar pagamento\*\*/)
  assert.match(manual, /\*\*Quitar dívida\*\*/)
})

test('pedido: Registrar recebido (some Informar recebido)', () => {
  assert.match(pagamento, /'Registrar recebido' : 'Alterar recebido'/)
  assert.doesNotMatch(pagamento, /Informar recebido/)
  assert.match(manual, /\*\*Registrar recebido\*\*/)
})

test('Financeiro e Produção: um nome só, sem curto divergente', () => {
  assert.match(navegacao, /label: 'Financeiro' \}/)
  assert.match(navegacao, /label: 'Produção' \}/)
  assert.doesNotMatch(navegacao, /curto:/)
  assert.doesNotMatch(navegacao, /Finanças|Produções/)
  assert.match(producao, /<TelaHeader titulo="Produção">/)
  assert.doesNotMatch(producao, /Produções/)
  assert.doesNotMatch(manual, /Produções|Finanças/)
  assert.match(manual, /### Produção e Cozinha/)
  assert.match(manual, /\*\*Financeiro\*\*, por exemplo, fica em \*\*Mais › Gestão\*\*/)
})

test('lista de compras: segurar p/ preço e selos de origem sem depender de title', () => {
  // dica visível acima da lista; title do item some
  assert.match(painel, /<p class="lc-dica lc-dica--preco">Toque num item para marcar como comprado\. <strong>Segure o item<\/strong> para ajustar o preço\.<\/p>/)
  assert.doesNotMatch(painel, /title="Botão direito do mouse/)
  // selos: sem title, decorativos; a explicação já está visível no lc-sub
  assert.doesNotMatch(painel, /lc-tag-critico" title=|lc-tag-manual" title=/)
  assert.match(painel, /lc-tag-critico" aria-hidden="true"/)
  assert.match(painel, /lc-tag-manual" aria-hidden="true"/)
  assert.match(painel, /estoque baixo · atual/)
  assert.match(painel, />adicionado manualmente</)
  assert.match(manual, /\*\*segure o item\*\* para ajustar o preço/)
})

test('manual documenta o cadeado do balcão (segurar 1s)', () => {
  assert.match(manual, /\*\*segure o botão por\n1 segundo\*\* para destravar e abrir a edição/)
})
