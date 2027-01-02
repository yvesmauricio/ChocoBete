// Migração das outras listas pro padrão cartão (2027-01-02, Yves
// aprovou no aparelho Receitas/Estoque): LinhaLista variante cartão
// sem-acoes nas listas de cadastro/consulta, em densidade compacta
// (Yves preferiu as listas mais compactas, como Receitas/Estoque);
// vizinhos congelados (FABs/rodapés intactos). E navegação sem
// piscar o editor: Pedidos
// e "O que tenho hoje" nascem na tela certa na primeira pintura.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('sem-acoes: cartão sem folha ⋯ inventada, respiro direito simétrico', () => {
  const ll = ler('src/components/ui/LinhaLista.vue')
  const swipe = ler('src/components/SwipeRow.vue')
  const main = ler('src/assets/main.css')
  assert.match(ll, /semAcoes: \{ type: Boolean, default: false \}/)
  assert.match(ll, /'list-row--sem-acoes': semAcoes/)
  assert.match(swipe, /<button\n\s+v-if="!semAcoes"\n\s+type="button"\n\s+class="swipe-more"/)
  assert.match(main, /\.list-row--cartao\.list-row--sem-acoes \{ padding-right: 14px; \}/)
  assert.match(main, /\.lista-cartao--sem-margem\{margin:0\}/)
})

test('listas migradas usam LinhaLista cartão sem-acoes', () => {
  const casos = [
    ['src/components/clientes/ClientesMiolo.vue', /<LinhaLista v-for="c in g\.itens"[^>]*variante="cartao" sem-acoes/],
    ['src/components/CatalogoFormasModal.vue', /<LinhaLista v-for="f in filtrados"[^>]*variante="cartao" sem-acoes/],
    ['src/components/GuiaNegocio.vue', /<LinhaLista variante="cartao" sem-acoes :id="'gn-cli-' \+ c\.id"/],
    ['src/components/GuiaNegocio.vue', /<LinhaLista v-for="p in produtosVisiveis"[^>]*variante="cartao" sem-acoes/],
    ['src/components/GuiaNegocio.vue', /<LinhaLista v-for="l in lojasAnalise"[^>]*variante="cartao" sem-acoes/],
    ['src/views/TabVendasConsulta.vue', /:id="`vc-cli-\$\{c\.clienteId\}`"/],
    ['src/views/TabVendasConsulta.vue', /:id="`vc-mov-\$\{m\.chave\}`"/],
    ['src/views/TabCaderneta.vue', /:id="`resumo-mov-\$\{m\.chave\}`"/],
    ['src/components/AparelhosServidor.vue', /<LinhaLista\n\s+v-for="a in aparelhos"[^>]*variante="cartao" sem-acoes/],
    ['src/components/GerenciarCopiasDrive.vue', /<LinhaLista\n\s+v-for="copia in copias"[^>]*variante="cartao" sem-acoes/],
  ]
  for (const [arquivo, re] of casos) assert.match(ler(arquivo), re, arquivo)
  // Caderneta lojas/clientes: mesma anatomia via CadernetaSwipeItem
  assert.match(ler('src/components/CadernetaSwipeItem.vue'), /<SwipeRow :row-id="rowId" :titulo="titulo" variante="cartao">/)
  const main = ler('src/assets/main.css')
  assert.match(main, /\.swipe-front--cartao \{ min-height: 68px; padding: 10px 2px 10px 12px; gap: 10px; \}/)
  assert.match(main, /\.swipe-front--cartao \.cad-list-icon \{ width: 44px; height: 44px;/)
})

test('migradas compactas; Receitas/Estoque aprovadas intactas', () => {
  const main = ler('src/assets/main.css')
  // Densidade compacta: 44/68/8, nome com basis maior (ícone menor
  // devolve largura), sem truncamento nem nowrap novo.
  assert.match(main, /\.lista-cartao--compacta \.swipe-wrap\{margin-bottom:8px\}/)
  assert.match(main, /\.lista-cartao--compacta \.list-row--cartao \{ min-height: 68px; padding: 10px 2px 10px 12px; gap: 4px 10px; \}/)
  assert.match(main, /\.lista-cartao--compacta \.list-row--cartao\.list-row--sem-acoes \{ padding-right: 12px; \}/)
  assert.match(main, /\.lista-cartao--compacta \.list-row--cartao \.ll-avatar \{ width: 44px; height: 44px; \}/)
  assert.match(main, /\.lista-cartao--compacta \.list-row--cartao \.row-info \{ flex: 1 1 112px; min-width: 0; \}/)
  assert.doesNotMatch(main, /lista-cartao--compacta[^}]*text-overflow/)
  // Toda lista migrada usa a densidade; o piloto aprovado, não.
  for (const arquivo of [
    'src/components/clientes/ClientesMiolo.vue',
    'src/components/CatalogoFormasModal.vue',
    'src/components/GuiaNegocio.vue',
    'src/views/TabVendasConsulta.vue',
    'src/views/TabCaderneta.vue',
    'src/components/AparelhosServidor.vue',
    'src/components/GerenciarCopiasDrive.vue',
  ]) assert.match(ler(arquivo), /lista-cartao--compacta/, arquivo)
  assert.doesNotMatch(ler('src/views/TabReceitas.vue'), /lista-cartao--compacta/)
  assert.doesNotMatch(ler('src/views/TabInsumos.vue'), /lista-cartao--compacta/)
  // Financeiro acompanha a altura compacta, cor por natureza intacta.
  const fin = ler('src/components/FinanceListRow.vue')
  assert.match(fin, /padding: 10px 12px;\n  min-height: 68px;/)
  assert.match(ler('src/views/TabFinanceiro.vue'), /\.lancamento-row \{ margin: 0 16px 8px; min-height: 68px; \}/)
})

test('vizinhos congelados: FABs das telas migradas intactos', () => {
  const clientes = ler('src/views/TabClientes.vue')
  assert.match(clientes, /label: 'Novo cliente'/)
  const painelDia = ler('src/components/painel/PainelDia.vue')
  assert.match(painelDia, /label: 'Novo pedido'/)
})

test('Pedidos/Hoje nascem na tela certa, sem piscar o editor', () => {
  const cardapio = ler('src/views/TabCardapio.vue')
  // Intenção aguardando esconde o editor; modal/painel teleportam.
  assert.match(cardapio, /'cardapio-tab--aguardando-intencao': intencaoAguardando/)
  assert.match(cardapio, /\.cardapio-tab--aguardando-intencao \.cp-body,\n\.cardapio-tab--aguardando-intencao \.tab-hdr \{ visibility: hidden; \}/)
  // Primeira pintura (watch immediate no setup): hoje/pedidos/kits
  // já abertos, nos dois perfis, antes de cardapioPronto.
  const receber = cardapio.slice(cardapio.indexOf('function receberPedidoCardapio()'))
  assert.match(receber, /if \(\['hoje', 'pedidos', 'kits'\]\.includes\(pedido\.modo\)\) intencaoAguardando\.value = true/)
  assert.match(receber, /if \(pedido\.modo === 'hoje'\) \{\n\s+hojeVeioDoPainel = true\n\s+cardapioAtivo\.value = 'diaadia'\n\s+hojeAberto\.value = true/)
  assert.match(receber, /if \(props\.standalone\) \{ pedidosVeioDeAtalho = true; pedidosPainelAberto\.value = true \}\n\s+else s\.setTab\('pedidos'\)/)
  assert.match(receber, /else s\.setTab\('kits'\)/)
  // Repetida: Hoje abre antes de trocar de cardápio carregar.
  const abrirHoje = cardapio.slice(cardapio.indexOf('async function abrirModalHoje()'))
  assert.ok(abrirHoje.indexOf('hojeAberto.value = true') < abrirHoje.indexOf('await trocarCardapio'))
  // Lista de Pedidos: spinner na primeira carga, vazio não pisca.
  const pedidos = ler('src/components/cardapio/PedidosCardapio.vue')
  assert.match(pedidos, /const carregandoLista = ref\(true\)/)
  assert.match(pedidos, /<div v-if="carregandoLista" class="loading-box"/)
  assert.match(pedidos, /<EstadoVazio v-else-if="!pedidosSalvos\.length"/)
  // Chunk da aba pré-carrega no toque.
  const async = ler('src/views/abasAsync.js')
  assert.match(async, /export function preCarregarAba\(nome\) \{\n\s+loaders\[nome\]\?\.\(\)\.catch\(\(\) => \{\}\)/)
  assert.match(ler('src/components/AppNav.vue'), /@pointerdown="preCarregarAba\(n\.id\)"/)
})
