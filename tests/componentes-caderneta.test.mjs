// Etapa 6 (final) dos componentes únicos (2027-01-01): Caderneta só nas
// listas simples — busca de lojas/clientes, estados vazios, steppers de
// quantidade e descrição de "outro valor" nos ui/, sem mudança visual nem
// de comportamento. LinhaLista não coube (linha com ⋯/saldo/comprovante
// tem desenho próprio) e o fluxo da Bete segue intacto: Pix expandido
// sem valor, Cobranças com Receber/Cobrar/Pix no cartão recolhido,
// cadastrar loja/cliente avançando, quantidade digitável/segurar repete.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const cad = ler('src/views/TabCaderneta.vue')
const stepper = ler('src/components/ui/Stepper.vue')
const estadoVazio = ler('src/components/ui/EstadoVazio.vue')
const buscaChips = ler('src/components/ui/BuscaChips.vue')
const contar = (fonte, trecho) => fonte.split(trecho).length - 1

test('BuscaChips variante caderneta: respiro da antiga cad-search-bar, sem ✕ nativo', () => {
  assert.match(buscaChips, /variante: \{ type: String, default: '' \}/)
  assert.match(buscaChips, /:class="variante && `bc--\$\{variante\}`"/)
  assert.match(buscaChips, /\.bc--caderneta \{ padding: 10px 14px; flex-shrink: 0; \}/)
  assert.match(buscaChips, /\.bc--caderneta \.bc-input \{ padding: 0 14px 0 37px;/)
  assert.match(buscaChips, /\.bc--caderneta \.bc-input::-webkit-search-cancel-button/)
})

test('Lojas e clientes: busca única e vazio único, com ação primária (P1)', () => {
  // Busca só existe com pelo menos 1 item; vazio tem botão, não "toque em +".
  assert.match(cad, /<BuscaChips v-if="lojas\.length" v-model:busca="buscaLojas" variante="caderneta" placeholder="Buscar loja\.\.\." \/>/)
  assert.match(cad, /<BuscaChips v-if="clientes\.length" v-model:busca="buscaClientes" variante="caderneta" placeholder="Buscar cliente\.\.\." \/>/)
  assert.equal(contar(cad, '<EstadoVazio'), 5)
  assert.match(cad, /variante="caderneta" icone="fas fa-store"/)
  assert.match(cad, /'Nenhuma loja cadastrada ainda\./)
  assert.match(cad, /@click="abrirModalLoja\(\)">[\s\S]*?Adicionar loja/)
  assert.match(cad, /variante="caderneta" icone="fas fa-user"/)
  assert.match(cad, /'Nenhum cliente nesta loja ainda\./)
  assert.match(cad, /@click="abrirModalCliente\(\)">[\s\S]*?Adicionar cliente/)
  assert.doesNotMatch(cad, /Toque em \+ para adicionar/)
  // cobranças e histórico vazios com Lançar fiado
  assert.match(cad, /<EstadoVazio v-if="!gruposResumo\.length" variante="caderneta" icone="fas fa-inbox" :texto="textoVazioResumo">/)
  assert.match(cad, /<EstadoVazio v-else variante="consulta"/)
  assert.match(cad, /'Nenhum pagamento encontrado\.' : 'Nenhuma venda encontrada\.'/)
  // morto fora: busca/vazio escritos à mão
  assert.doesNotMatch(cad, /cad-search|cad-empty|vc-vazio/)
})

test('EstadoVazio variantes caderneta/consulta replicam cad-empty/vc-vazio', () => {
  assert.match(estadoVazio, /\.estado-vazio--caderneta \{ padding: 60px 20px; \}/)
  assert.match(estadoVazio, /\.estado-vazio--caderneta i \{ font-size: var\(--fs-8xl\); margin-bottom: 10px; \}/)
  assert.match(estadoVazio, /\.estado-vazio--consulta \{ padding: 36px 16px; \}/)
  assert.match(estadoVazio, /\.estado-vazio--consulta p \{ font-size: var\(--fs-md\); font-weight: 700; \}/)
})

test('Stepper variantes caderneta: desenho do antigo cad-stepper', () => {
  for (const v of ['caderneta', 'caderneta-mini', 'caderneta-linha']) {
    assert.match(stepper, new RegExp(`\\.stepper--${v}[ ,]`), v)
  }
  assert.match(stepper, /border-radius: var\(--r-full\); overflow: hidden;/)
  assert.match(stepper, /\.stepper--caderneta \.stepper-btn \{ width: 44px; height: 44px; font-size: var\(--fs-4xl\); \}/)
  assert.match(stepper, /\.stepper--caderneta-mini \.stepper-btn \{\n {2}width: 36px; height: 36px;/)
  assert.match(stepper, /\.stepper--caderneta-linha \.stepper-btn \{\n {2}width: 38px; height: 38px;/)
  assert.match(stepper, /width: calc\(3ch \+ 10px\)/)
  // rótulos acessíveis iguais aos de antes
  assert.match(stepper, /startsWith\('caderneta'\)\) return `Remover \$\{props\.rotulo\}`/)
  assert.match(stepper, /startsWith\('caderneta'\)\) return `Adicionar \$\{props\.rotulo\}`/)
  assert.match(stepper, /props\.variante\.startsWith\('caderneta'\)\n {4}\? `Quantidade de \$\{props\.rotulo\}`/)
})

test('Stepper caderneta: zero digitado mantém e emite invalido zero', () => {
  assert.match(stepper, /props\.variante\.startsWith\('caderneta'\) && r\.qtd === 0 && atual > 0/)
  assert.match(stepper, /emit\('invalido', \{ motivo: 'zero', texto, atual \}\)/)
  // avisos da tela, textos idênticos aos de antes
  assert.match(cad, /Quantidade zero não tira \$\{nome\} da venda — mantive \$\{atual\}\. Use o − para tirar\./)
  assert.match(cad, /Quantidade inválida para \$\{nome\} — mantive \$\{atual\}\. Digite um número inteiro de 1 a \$\{QTD_MAXIMA\}\./)
})

test('Lançar fiado: categoria, variante e produto no Stepper, regras na tela', () => {
  assert.equal(contar(cad, '<Stepper'), 4)
  assert.equal(contar(cad, 'editavel="inteiro" repetir'), 3)
  assert.match(cad, /<Stepper variante="caderneta" editavel="inteiro" repetir\n {18}:model-value="qtds\[c\.id\] \|\| 0" :min="0" :max="QTD_MAXIMA" :rotulo="c\.nome"\n {18}:disabled="!\(c\.preco > 0\)"/)
  assert.match(cad, /<Stepper variante="caderneta-mini" editavel="inteiro" repetir/)
  assert.match(cad, /:rotulo="`\$\{l\.descricao \|\| l\.nome\} a \$\{fmt\(l\.preco\)\}`"/)
  // produto sem preço: teto = atual (+ desabilita, − tira), campo travado
  assert.match(cad, /:max="p\.preco > 0 \? QTD_MAXIMA : \(qtdProdutos\[p\.id\] \|\| 0\)"/)
  // categoria sem preço: + abre Preços em vez de somar, sem reabrir atrás do modal
  assert.match(cad, /function definirQtdCategoria\(c, novo, delta\) \{\n {2}if \(delta > 0 && !\(c\.preco > 0\)\) \{\n {4}if \(!modalPrecos\.value\) abrirModalPrecos\(c\.id\)/)
  // variante avulsa zerar some com a linha; automática fica com zero
  assert.match(cad, /function definirQtdExtra\(l, novo\) \{\n {2}if \(novo === 0 && !l\.auto\) \{/)
  assert.match(cad, /linhasExtras\.value = linhasExtras\.value\.filter\(x => x\.id !== l\.id\)/)
  // morto fora: repetição/digitação próprias e o CSS do stepper antigo
  assert.doesNotMatch(cad, /repetirQtd|digitarQtd|aplicarQtdDigitada|criarRepeticaoSegurar|interpretarQuantidade|cad-stepper/)
})

test('Editar venda: stepper só leitura em compra de pedido, sem digitar/repetir', () => {
  assert.match(cad, /<Stepper variante="caderneta-linha"\n {22}:model-value="qtdsEditar\[p\.id\] \|\| 0"\n {22}:min="fiadoEditar\.pedidoUuid \? \(qtdsEditar\[p\.id\] \|\| 0\) : 0"\n {22}:max="fiadoEditar\.pedidoUuid \? \(qtdsEditar\[p\.id\] \|\| 0\) : undefined"/)
  assert.doesNotMatch(cad, /incEditar|decEditar/)
})

test('CampoTexto só na descrição de outro valor; resto dos campos fica', () => {
  assert.equal(contar(cad, '<CampoTexto'), 1)
  assert.match(cad, /<CampoTexto v-model="extraNomeDigitado" class="cad-outro-desc" style="min-width:0" placeholder="Descrição \(opcional\)" \/>/)
  assert.match(cad, /\.cad-outro-desc \{ margin-bottom: 0; \}/)
  assert.doesNotMatch(cad, /<CampoNumero|<CampoSelecao/)
  // LinhaLista cartão só nos movimentos do resumo (2027-01-02);
  // lojas/clientes/compras seguem no CadernetaSwipeItem com saldo/⋯.
  assert.equal(contar(cad, '<LinhaLista'), 1)
  assert.match(cad, /<LinhaLista[^>]*variante="cartao" sem-acoes/)
})

test('Não coube e ficou documentado: saldo/⋯, resumo, modais', () => {
  assert.match(cad, /cartão pelo CadernetaSwipeItem/)
  assert.match(cad, /Busca\/filtros do resumo ficam próprios/)
  assert.match(cad, /Modal Loja: campos próprios \(cad-form-\*\) de propósito/)
  // linhas continuam no componente próprio, com saldo e ações da folha
  assert.equal(contar(cad, '<CadernetaSwipeItem'), 3)
  assert.match(cad, /:saldo="saldoPorCliente\[c\.id\] \|\| 0"/)
  assert.match(cad, /:actions="compraSwipeActions\(f\)"/)
})

test('Fluxo da Bete intacto: Pix, Cobranças, cadastro avança, voltar', () => {
  // Pix expandido por padrão, sem valor (cliente digita no banco)
  assert.match(cad, /const pixAberto = ref\(true\)/)
  assert.match(cad, /const definindoValor = ref\(false\)/)
  assert.match(cad, /'Sem valor definido'/)
  // Receber/Cobrar/Pix visíveis no cartão recolhido, com rótulo
  assert.match(cad, /class="cad-btn-quitar" aria-label="Receber — registrar pagamento"/)
  assert.match(cad, /class="cad-btn-zap" aria-label="Cobrar pelo WhatsApp"/)
  assert.match(cad, /class="cad-btn-pix"/)
  // cadastrar loja/cliente avança direto no fluxo
  assert.match(cad, /if \(nova\) \{ buscaLojas\.value = ''; escolherLoja\(nova\) \}/)
  assert.match(cad, /if \(nova\) \{ buscaClientes\.value = ''; escolherCliente\(nova\) \}/)
  // voltar/dashboard
  assert.match(cad, /<BotaoVoltar @voltar="irPara\('dashboard'\)" \/>/)
})
