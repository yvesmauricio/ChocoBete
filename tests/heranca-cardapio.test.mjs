// Herança entre cardápios: campo de exibição vazio num cardápio herda do
// outro (descrição, foto, nome, emoji); preenchido vence; preço nunca herda.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const fonte = readFileSync(new URL('../src/composables/useCardapio.js', import.meta.url), 'utf8')
const inicio = fonte.indexOf('export const ITEM_DEFAULT')
const fim = fonte.indexOf('export function destacarLucrativos')
assert.ok(inicio > 0 && fim > inicio)
const codigo = fonte.slice(inicio, fim).replace(/^export /gm, '')
const { montarItensCardapio, configItemComHeranca, configExibicaoComHeranca } =
  new Function(`${codigo}\nreturn { montarItensCardapio, configItemComHeranca, configExibicaoComHeranca }`)()

const trufa30g = {
  uuid: 't1', nome: 'Trufa Doce de Leite', categoria: 'Trufa',
  preco_sugerido: 7, peso_unitario: 30, rendimento: 10, unidade_rendimento: 'un',
}
const configDiaadia = {
  itens: {
    t1: {
      ativo: true,
      descricao: 'Casquinha de chocolate ao leite com recheio cremoso de doce de leite.',
      foto: 'data:image/jpeg;base64,FOTO',
      nome_exibicao: 'Doce de Leite',
      emoji: '🍮',
      preco_exibido: 9,
    },
  },
}
const configFestaVazia = { itens: { t1: { ativo: true } } }

test('vazio em Festas herda descrição, foto, nome e emoji do Dia a dia', () => {
  const [item] = montarItensCardapio([trufa30g], configFestaVazia,
    { cardapioId: 'festa', configOutro: configDiaadia })
  assert.match(item.descricao, /doce de leite/)
  assert.equal(item.foto, 'data:image/jpeg;base64,FOTO')
  assert.equal(item.nomeCardapio, 'Doce de Leite')
  assert.equal(item.emoji, '🍮')
  assert.deepEqual(item.herdados.sort(), ['descricao', 'emoji', 'foto', 'nome_exibicao'])
  // peso é da receita: igual nos dois cardápios
  assert.equal(item.peso, 30)
})

test('preço nunca herda: sem override vale o da receita, não o do outro cardápio', () => {
  const [item] = montarItensCardapio([trufa30g], configFestaVazia,
    { cardapioId: 'festa', configOutro: configDiaadia })
  assert.equal(item.preco, 7) // preco_sugerido, não os R$ 9 do Dia a dia
  const { cfg } = configItemComHeranca(configFestaVazia, configDiaadia, 't1')
  assert.equal(cfg.preco_exibido, null)
  assert.equal(cfg.preco_cardapio, null)
})

test('campo preenchido é override consciente e vence a herança', () => {
  const festa = {
    itens: {
      t1: {
        ativo: true, descricao: 'Texto só da Festa.', foto: 'data:image/jpeg;base64,OUTRA',
        nome_exibicao: 'Doce de Leite Festa', preco_exibido: 5,
      },
    },
  }
  const [item] = montarItensCardapio([trufa30g], festa,
    { cardapioId: 'festa', configOutro: configDiaadia })
  assert.equal(item.descricao, 'Texto só da Festa.')
  assert.equal(item.foto, 'data:image/jpeg;base64,OUTRA')
  assert.equal(item.nomeCardapio, 'Doce de Leite Festa')
  assert.equal(item.preco, 5)
  assert.deepEqual(item.herdados, ['emoji']) // só o emoji estava vazio/padrão
})

test('origem "da receita" escolhida não é atropelada pela descrição herdada', () => {
  const festa = { itens: { t1: { ativo: true, descricao_origem_digital: 'receita', descricao_origem_pdf: 'receita' } } }
  const receita = { ...trufa30g, descricao_comercial: 'Texto da receita.' }
  const [item] = montarItensCardapio([receita], festa,
    { cardapioId: 'festa', configOutro: configDiaadia })
  assert.equal(item.descricao, 'Texto da receita.')
  assert.ok(!item.herdados.includes('descricao'))
})

test('sem outro cardápio, nada muda (compatibilidade)', () => {
  const [item] = montarItensCardapio([trufa30g], configFestaVazia, { cardapioId: 'festa' })
  assert.equal(item.descricao, '')
  assert.equal(item.foto, null)
  assert.deepEqual(item.herdados, [])
})

test('mostrar peso ligado num cardápio vale nos dois; banner vazio herda', () => {
  const efetiva = configExibicaoComHeranca(
    { mostrar_peso: false, categorias_img: { Trufa: 'data:local' } },
    { mostrar_peso: true, categorias_img: { Trufa: 'data:outro', Cone: 'data:cone' } },
  )
  assert.equal(efetiva.mostrar_peso, true)
  assert.equal(efetiva.categorias_img.Trufa, 'data:local') // preenchido vence
  assert.equal(efetiva.categorias_img.Cone, 'data:cone')
})

test('publicação e editor ligam a herança (configOutro) e indicam herdado', () => {
  const tab = readFileSync(new URL('../src/views/TabCardapio.vue', import.meta.url), 'utf8')
  const publicar = readFileSync(new URL('../src/services/publicarCardapio.js', import.meta.url), 'utf8')
  assert.match(publicar, /configOutro: cfgOutro/)
  assert.match(tab, /Descrição herdada do cardápio/)
  assert.match(tab, /Foto herdada do cardápio/)
  // aviso de cadastro incompleto lê os itens já com herança
  assert.match(tab, /itensSemDescricao = computed\(\(\) => todosItensAtivos/)
})
