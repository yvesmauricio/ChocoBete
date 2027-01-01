// Etapa 4 (telas dependentes): Clientes sem modo. O miolo comum não
// conhece perfil/aba/navegação; Admin e Caderneta são invólucros finos
// que decidem permissões (ações globais, "+ Pedido"), FAB, consumo do
// pedido "fiado", recarregamento e pra onde o voltar vai.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const miolo = ler('src/components/clientes/ClientesMiolo.vue')
const admin = ler('src/views/TabClientes.vue')
const caderneta = ler('src/components/clientes/ClientesCaderneta.vue')
const tabCaderneta = ler('src/views/TabCaderneta.vue')

test('miolo sem props de modo e sem dependência de navegação', () => {
  assert.doesNotMatch(miolo, /embutido|somenteLeitura/)
  assert.doesNotMatch(miolo, /s\.tab|pedidoNavegacao|registerFab|consumirPedidoNavegacao/)
  // permissões explícitas, não modo
  assert.match(miolo, /acoesGlobais: \{ type: Boolean, default: false \}/)
  assert.match(miolo, /novoPedido: \{ type: Boolean, default: false \}/)
  assert.match(miolo, /defineEmits\(\['voltar', 'novo-pedido'\]\)/)
  assert.match(miolo, /defineExpose\(\{ carregar, aplicarFiltroFiado, abrirNovo:/)
  // título único e voltar sempre emitido pra quem montou
  assert.match(miolo, /<TelaHeader voltar titulo="Clientes" :ao-voltar="\(\) => emit\('voltar'\)" :sem-acoes-globais="!acoesGlobais" \/>/)
  assert.match(miolo, /v-if="novoPedido" type="button" class="cl-btn cl-btn--ped"/)
})

test('invólucro Admin: permissões, FAB, fiado e voltar pela pilha', () => {
  assert.match(admin, /<ClientesMiolo ref="miolo" acoes-globais novo-pedido @voltar="s\.voltar\(\)" @novo-pedido="novoPedido" \/>/)
  assert.match(admin, /s\.navegar\('cardapio', \{ origem: 'clientes' \}\)/)
  assert.match(admin, /registerFab\?\.\(_fabConfig, 'clientes'\)/)
  assert.match(admin, /action: \(\) => miolo\.value\?\.abrirNovo\(\)/)
  // 1ª montagem e visita seguinte consomem/carregam pelo mesmo caminho
  assert.match(admin, /onMounted\(\(\) => \{ consumirPedidoFiado\(\); sincronizarFab\(\); if \(s\.tab === 'clientes'\) miolo\.value\?\.carregar\(\) \}\)/)
  assert.match(admin, /watch\(\(\) => s\.pedidoNavegacao, consumirPedidoFiado\)/)
  assert.match(admin, /if \(s\.tab === 'clientes'\) miolo\.value\?\.carregar\(\)/)
})

test('invólucro Caderneta: sem permissões do Admin, voltar pro dashboard', () => {
  assert.match(caderneta, /<ClientesMiolo ref="miolo" @voltar="emit\('voltar'\)" \/>/)
  assert.doesNotMatch(caderneta, /acoes-globais|novo-pedido|registerFab|consumirPedidoNavegacao/)
  assert.match(caderneta, /onMounted\(\(\) => miolo\.value\?\.carregar\(\)\)/)
  assert.match(caderneta, /watch\(\(\) => s\.dadosVersao, \(\) => miolo\.value\?\.carregar\(\)\)/)
  assert.match(tabCaderneta, /<ClientesCaderneta v-else-if="tela === 'cadastroClientes'" @voltar="irPara\('dashboard'\)" \/>/)
  assert.doesNotMatch(tabCaderneta, /TabClientes/)
})
