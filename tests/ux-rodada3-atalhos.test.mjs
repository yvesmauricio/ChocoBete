// Rodada 3 UX, item 21 — atalhos:
// (a) receita → insumo sem preço: o custo incompleto nomeia o insumo e
//     tocar leva à ficha dele no Estoque (estado global mínimo
//     navegar modo 'abrir-insumo', consumido pelo TabInsumos);
// (b) "O que tenho hoje" também no cardápio Festa, mesmo botão/modal e
//     mesma lógica do Dia a dia (config do cardápio aberto);
// (c) busca ao classificar lançamento no Financeiro: filtra as categorias
//     sem acento/caixa, sem mexer na categoria escolhida nem no escopo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizar, labelNatureza } from '../src/utils.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  assert.ok(!fim || j > i, `não achei o fim: ${fim}`)
  return fonte.slice(i, j > i ? j : undefined)
}

const receitas = ler('src/views/TabReceitas.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const insumos = ler('src/views/TabInsumos.vue')
const store = ler('src/store.js')
const modalCategoria = ler('src/components/EditarCategoriaModal.vue')

// ── (a) lógica: quais insumos sem preço, com uuid ────────────────────
// Extrai a função real do SFC e roda com uma store falsa.
const fnInsumosSemPreco = trecho(receitas, 'function insumosSemPreco', '\n// Atalho receita')
const sFalsa = {
  produtos: [
    { uuid: 'p-choco', nome: 'Chocolate 50%', fator_conversao: 1000, custo_por_unidade: 0 },
    { uuid: 'p-leite', nome: 'Leite condensado', fator_conversao: 395, custo_por_unidade: 6.5 },
    { uuid: 'p-acucar', nome: 'Açúcar', fator_conversao: 0, custo_por_unidade: 4 },
  ],
  receitas: [
    {
      uuid: 'r-recheio', nome: 'Recheio', rendimento: 500,
      ingredientes: [
        { tipo: 'produto', id: 'p-choco', quantidade: 200 },
        { tipo: 'produto', id: 'p-leite', quantidade: 395 },
      ],
    },
    { // ciclo A → B → A não pode travar nem duplicar
      uuid: 'r-ciclo', nome: 'Ciclo', rendimento: 1,
      ingredientes: [{ tipo: 'receita', id: 'r-ciclo', quantidade: 1 }],
    },
  ],
}
const insumosSemPreco = new Function('s', `${fnInsumosSemPreco}; return insumosSemPreco`)(sFalsa)

test('(a) nomeia insumo sem preço direto, por fator zerado e dentro de sub-receita, sem duplicar', () => {
  const receita = {
    uuid: 'r-trufa',
    ingredientes: [
      { tipo: 'receita', id: 'r-recheio', quantidade: 300 },
      { tipo: 'produto', id: 'p-choco', quantidade: 100 }, // repetido via sub-receita
      { tipo: 'produto', id: 'p-acucar', quantidade: 50 },
      { tipo: 'produto', id: 'p-leite', quantidade: 0 }, // qtd 0 não conta
      { tipo: 'produto', id: 'p-removido', quantidade: 10 }, // sem ficha: fora do atalho
    ],
  }
  assert.deepEqual(insumosSemPreco(receita), [
    { uuid: 'p-choco', nome: 'Chocolate 50%' },
    { uuid: 'p-acucar', nome: 'Açúcar' },
  ])
})

test('(a) receita completa ou em ciclo não inventa insumo', () => {
  assert.deepEqual(insumosSemPreco({
    uuid: 'r-ok',
    ingredientes: [{ tipo: 'produto', id: 'p-leite', quantidade: 395 }],
  }), [])
  assert.deepEqual(insumosSemPreco(sFalsa.receitas[1]), [])
  assert.deepEqual(insumosSemPreco(null), [])
  assert.deepEqual(insumosSemPreco({ ingredientes: [] }), [])
})

test('(a) lista e aviso nomeiam o insumo tocável; tocar guarda o pendente e troca pra Estoque sem fechar a receita', () => {
  // Linha da lista: nome do insumo é botão e o toque não abre a receita
  const linha = trecho(receitas, 'class="rec-sub-num"', '</span>')
  assert.match(linha, /sem preço:/)
  assert.match(linha, /@click\.stop="abrirInsumoSemPreco\(ins\)"/)
  assert.match(linha, /\{\{ ins\.nome \}\}/)
  // Aviso da aba Preço: mesmo atalho, e aparece mesmo com custo total zero
  // (todos os insumos sem preço) — antes exigia getCustoTotal > 0.
  const aviso = trecho(receitas, 'Custo incompleto:</strong>', '</div>')
  assert.match(aviso, /@click="abrirInsumoSemPreco\(ins\)"/)
  assert.match(receitas, /v-if="!lucro\.custoCompleto && form\.ingredientes\?\.length" class="rec-aviso"/)
  assert.match(receitas, /v-else-if="!\(s\.getCustoTotal\(form\) > 0\)" class="rec-aviso"/)
  // O que falta sem ficha continua nomeado em texto puro
  assert.match(aviso, /faltandoSemAtalhoForm\.join/)
  // Atalho: pedido tipado com o uuid; modal da receita não fecha
  // (edição não salva continua lá ao voltar da ficha do insumo).
  const atalho = trecho(receitas, 'function abrirInsumoSemPreco', '\n}\n')
  assert.match(atalho, /s\.navegar\('insumos', \{ modo: 'abrir-insumo', origem: 'receitas', params: \{ uuid: insumo\.uuid \} \}\)/)
  assert.doesNotMatch(atalho, /fechar/)
})

test('(a) pedido tipado existe e o Estoque consome abrindo a ficha', () => {
  assert.match(store, /insumos: \['abrir-insumo', 'novo-insumo'\]/)
  const consumo = trecho(insumos, 'watch(() => s.pedidoNavegacao', '}, { immediate: true })')
  assert.match(consumo, /s\.consumirPedidoNavegacao\('insumos', \['abrir-insumo', 'novo-insumo'\]\)/) // consome uma vez
  assert.match(consumo, /s\.produtos\.find\(p => p\.uuid === uuid\)/)
  assert.match(consumo, /abrir\(produto\)/) // ficha abre editando, como todo cadastro
  assert.match(consumo, /modal\.value === 'detalhe' && form\.uuid === uuid/) // já na ficha: não reabre
  // immediate depois do useFormProtegido: na 1ª montagem abrir() já tem guarda
  assert.ok(insumos.indexOf('watch(() => s.pedidoNavegacao') > insumos.indexOf('useFormProtegido({'))
})

// ── (b) "O que tenho hoje" na Festa ──────────────────────────────────
test('(b) botão aparece nos dois cardápios, com um modal e uma lógica só', () => {
  const botao = trecho(cardapio, 'class="cp-hoje-btn"', '</button>')
  assert.match(cardapio, /<button v-if="todosGrupos\.length" type="button" class="cp-hoje-btn" @click="hojeAberto = true">/)
  assert.doesNotMatch(botao, /diaadia/)
  assert.match(botao, /O que tenho hoje \(\{\{ todosItensAtivos\.length \}\}\)/)
  // Sem duplicar: um botão, um modal, um alternar/desmarcar/publicar
  assert.equal(cardapio.split('cp-hoje-btn').length - 1, 2) // template + CSS
  assert.equal(cardapio.split('title="O que tenho hoje"').length - 1, 1)
  assert.equal(cardapio.split('function alternarHoje').length - 1, 1)
  assert.equal(cardapio.split('function desmarcarTudoHoje').length - 1, 1)
  assert.equal(cardapio.split('function publicarHoje').length - 1, 1)
  // A lógica já opera na config do cardápio aberto
  const alternar = trecho(cardapio, 'function alternarHoje', '\n}\n')
  assert.match(alternar, /itemCfg\(uuid\)/)
  assert.match(cardapio, /const todosGrupos = computed\(\(\) => .*cardapioId: cardapioAtivo\.value/)
})

test('(b) aviso no topo continua só do Dia a dia e custo não entra no modal do cliente', () => {
  // aviso_pedidos só é exibido no Dia a dia online: na Festa o campo some
  assert.match(cardapio, /<label v-if="cardapioAtivo === 'diaadia'" class="cp-hoje-aviso">/)
  const modalHoje = trecho(cardapio, '<BaseModal v-if="hojeAberto"', '</BaseModal>')
  assert.doesNotMatch(modalHoje, /custo/i)
  assert.match(modalHoje, /disponível para encomenda/) // dica da Festa
  assert.match(modalHoje, /tem para vender/) // dica do Dia a dia
})

// ── (c) busca ao classificar ─────────────────────────────────────────
// Extrai os computados reais do modal e roda com refs falsas.
const fnFiltro = trecho(modalCategoria, 'const gruposFiltrados', '\nconst descricaoMudou')
const computedFalso = (fn) => ({ get value() { return fn() } })
function montarFiltro(busca, escolhida = '') {
  const gruposOrdenados = {
    value: [
      {
        nome: 'Negócio', natureza: 'operacional',
        categorias: [
          { nome: 'Insumos e Matéria-Prima' },
          { nome: 'Embalagens e Materiais' },
        ],
      },
      {
        nome: 'Pessoal', natureza: 'pessoal',
        categorias: [{ nome: 'Alimentação' }, { nome: 'Transporte' }],
      },
    ],
  }
  return new Function(
    'computed', 'normalizar', 'labelNatureza', 'gruposOrdenados', 'buscaCategoria', 'novaCategoria',
    `${fnFiltro}; return { gruposFiltrados, categoriaForaDaBusca }`,
  )(computedFalso, normalizar, labelNatureza, gruposOrdenados, { value: busca }, { value: escolhida })
}
const nomes = (grupos) => grupos.flatMap(g => g.categorias.map(c => c.nome))

test('(c) busca filtra categoria sem acento e sem caixa', () => {
  assert.deepEqual(nomes(montarFiltro('materia-prima').gruposFiltrados.value), ['Insumos e Matéria-Prima'])
  assert.deepEqual(nomes(montarFiltro('EMBALAGENS').gruposFiltrados.value), ['Embalagens e Materiais'])
  assert.deepEqual(nomes(montarFiltro('embalagen').gruposFiltrados.value), ['Embalagens e Materiais'])
  assert.deepEqual(nomes(montarFiltro('alimentacao').gruposFiltrados.value), ['Alimentação'])
  assert.deepEqual(nomes(montarFiltro('  transporte ').gruposFiltrados.value), ['Transporte'])
})

test('(c) busca pelo grupo/natureza traz o grupo; sem resultado, lista vazia; busca vazia, tudo', () => {
  assert.deepEqual(nomes(montarFiltro('negocio').gruposFiltrados.value),
    ['Insumos e Matéria-Prima', 'Embalagens e Materiais'])
  assert.deepEqual(nomes(montarFiltro('pessoal').gruposFiltrados.value),
    ['Alimentação', 'Transporte'])
  assert.deepEqual(montarFiltro('xyz-nada').gruposFiltrados.value, [])
  assert.equal(nomes(montarFiltro('').gruposFiltrados.value).length, 4)
  assert.equal(nomes(montarFiltro('   ').gruposFiltrados.value).length, 4)
})

test('(c) categoria escolhida fora da busca continua valendo e é avisada', () => {
  const { categoriaForaDaBusca } = montarFiltro('transporte', 'Alimentação')
  assert.equal(categoriaForaDaBusca.value, true)
  assert.equal(montarFiltro('alimentacao', 'Alimentação').categoriaForaDaBusca.value, false)
  assert.equal(montarFiltro('', 'Alimentação').categoriaForaDaBusca.value, false)
  assert.match(modalCategoria, /v-if="categoriaForaDaBusca"/)
  assert.match(modalCategoria, /continua valendo ao salvar/)
})

test('(c) campo de busca no modal, lista filtrada e escopo intocado pela busca', () => {
  assert.match(modalCategoria, /v-model="buscaCategoria" type="search"/)
  assert.match(modalCategoria, /placeholder="Buscar categoria…"/)
  assert.match(modalCategoria, /v-for="grupo in gruposFiltrados"/)
  assert.match(modalCategoria, /Nenhuma categoria com/)
  // Escopo continua no modal, fora da lista filtrada
  const escopo = trecho(modalCategoria, 'class="escopo-box"', 'aprendizado-hint')
  assert.match(escopo, /escopoEdicao === 'apenas-este'/)
  assert.match(escopo, /escopoEdicao === 'mesma-descricao'/)
  assert.ok(modalCategoria.indexOf('class="escopo-box"') > modalCategoria.indexOf('v-for="grupo in gruposFiltrados"'))
  // Buscar não reseta escopo nem categoria: buscaCategoria não aparece no salvar
  const salvar = trecho(modalCategoria, 'async function salvar()', '\n}\n')
  assert.doesNotMatch(salvar, /buscaCategoria/)
  assert.match(salvar, /escopoEdicao\.value === 'mesma-descricao'/)
  assert.match(salvar, /categoria: novaCategoria\.value/)
})
