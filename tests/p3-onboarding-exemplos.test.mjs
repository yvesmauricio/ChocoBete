// P3 da auditoria de telas vazias (2027-01-01): onboarding de negócio
// no primeiro acesso do Admin zerado + dados de exemplo marcados,
// apagáveis num toque e fora de cardápio/checklist/MEI. Bete sem
// onboarding; quem já tem dados nunca vê.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  decidirOnboarding, validarLojaOnboarding, montarExemplos,
  ehExemplo, semExemplos, temExemplos, idsExemplos,
} from '../src/modules/onboarding.js'
import { montarPrimeirosPassos } from '../src/modules/primeirosPassos.js'
import { receitaAfetaSite } from '../src/modules/publicacaoPendente.js'
import { paraSalvar } from '../src/modules/clientesPedidos.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const app = ler('src/App.vue')
const wizard = ler('src/components/OnboardingNegocio.vue')
const servico = ler('src/services/onboarding.js')
const painel = ler('src/views/TabPainel.vue')
const cartao = ler('src/components/ExemplosCartao.vue')
const cardapio = ler('src/composables/useCardapio.js')
const primeiros = ler('src/components/PrimeirosPassos.vue')
const inteligencia = ler('src/views/TabInteligencia.vue')

const COMPLETO = {
  papel: 'admin',
  empresa: { nome: 'ChocoBete', whatsapp_pedidos: '(21) 99999-0000', chave_pix: '' },
  contas: 1, insumos: 46, receitas: 61, producoes: 276, financeiro: 1582,
  clientes: 53, pedidos: 6, lojas: 16, fiados: 257,
}

test('zerado: Admin vê o wizard no primeiro acesso', () => {
  assert.deepEqual(decidirOnboarding({ papel: 'admin' }), { visivel: true, motivo: 'primeiro-acesso' })
  assert.equal(decidirOnboarding({ papel: 'admin', empresa: {}, contas: 0 }).visivel, true)
})

test('pular/concluir: nunca volta', () => {
  assert.equal(decidirOnboarding({ papel: 'admin', onboarding: { status: 'pulado' } }).visivel, false)
  assert.equal(decidirOnboarding({ papel: 'admin', onboarding: { status: 'concluido' } }).visivel, false)
})

test('completo (quem já tem dados): nunca vê, mesmo sem flag', () => {
  assert.equal(decidirOnboarding(COMPLETO).visivel, false)
  // Qualquer dado real sozinho já esconde: empresa, conta ou um cadastro.
  assert.equal(decidirOnboarding({ papel: 'admin', empresa: { nome: 'Doces da Ana' } }).visivel, false)
  assert.equal(decidirOnboarding({ papel: 'admin', contas: 1 }).visivel, false)
  assert.equal(decidirOnboarding({ papel: 'admin', receitas: 1 }).visivel, false)
  assert.equal(decidirOnboarding({ papel: 'admin', financeiro: 1 }).visivel, false)
})

test('Bete: sem onboarding de negócio, mesmo zerada', () => {
  assert.deepEqual(decidirOnboarding({ papel: 'vendedor' }), { visivel: false, motivo: 'vendedor' })
  assert.match(app, /mostrarOnboarding = false/)
  assert.match(app, /perfilInfo\?\.tipo === 'admin'/)
})

test('validação da loja: nome mínimo, WhatsApp opcional mas completo', () => {
  assert.match(validarLojaOnboarding({ nome: '' }), /nome/)
  assert.equal(validarLojaOnboarding({ nome: 'Doces da Ana' }), '')
  assert.match(validarLojaOnboarding({ nome: 'Doces da Ana', whatsapp: '9999' }), /WhatsApp/)
  assert.equal(validarLojaOnboarding({ nome: 'Doces da Ana', whatsapp: '(21) 99999-0000' }), '')
})

test('exemplo: 2 insumos, 1 receita e 1 cliente, todos marcados', () => {
  const { insumos, receita, cliente } = montarExemplos({
    idInsumo1: 'i1', idInsumo2: 'i2', idReceita: 'r1', idCliente: 'c1',
  })
  assert.equal(insumos.length, 2)
  for (const r of [...insumos, receita, cliente]) {
    assert.equal(ehExemplo(r), true)
    assert.match(r.nome, /Exemplo/)
  }
  // Receita usa os dois insumos e tem preço (explorar custo/margem).
  assert.deepEqual(receita.ingredientes.map(i => i.id), ['i1', 'i2'])
  assert.ok(receita.ingredientes.every(i => i.tipo === 'produto' && i.quantidade > 0))
  assert.ok(receita.preco_sugerido > 0 && receita.rendimento > 0)
  assert.equal(receita.usar_em_etiquetas, false)
  // Nenhum lançamento financeiro nasce do exemplo: MEI intocado.
  assert.doesNotMatch(servico, /db\.financeiro\.(add|put|bulkPut)|importarLancamentos/)
})

test('exemplo não mistura: fora de checklist, cardápio e publicação', () => {
  const { insumos, receita, cliente } = montarExemplos({
    idInsumo1: 'i1', idInsumo2: 'i2', idReceita: 'r1', idCliente: 'c1',
  })
  assert.equal(semExemplos([...insumos, { uuid: 'real' }]).length, 1)
  assert.equal(temExemplos(insumos, [receita], [cliente]), true)
  assert.equal(temExemplos([{ uuid: 'real' }]), false)
  // Checklist com só exemplos continua zerado.
  const c = montarPrimeirosPassos({
    perfil: 'admin',
    estado: {
      insumos: semExemplos(insumos).length,
      receitasComPreco: semExemplos([receita]).length,
      clientes: semExemplos([cliente]).length,
    },
  })
  assert.equal(c.feitos, 0)
  // Criar/editar/apagar exemplo não marca publicação pendente.
  assert.equal(receitaAfetaSite(null, receita), false)
  assert.equal(receitaAfetaSite(receita, null), false)
  // Fiação dos filtros reais.
  assert.match(cardapio, /!r\.eh_intermediaria && !r\.exemplo/)
  assert.match(primeiros, /semExemplos\(s\.produtos\)/)
  assert.match(primeiros, /semExemplos\(s\.receitas\)/)
  assert.match(inteligencia, /!r\.eh_intermediaria && !r\.exemplo/)
})

test('apagar: ids só dos exemplos, real fica; marca sobrevive à edição do cliente', () => {
  const lista = [{ uuid: 'a', exemplo: true }, { uuid: 'b' }, { uuid: 'c', exemplo: true }]
  assert.deepEqual(idsExemplos(lista), ['a', 'c'])
  const salvo = paraSalvar({ uuid: 'c1', nome: 'Cliente Exemplo', exemplo: true })
  assert.equal(salvo.exemplo, true)
  assert.equal('exemplo' in paraSalvar({ uuid: 'x', nome: 'Ana' }), false)
  // Ordem segura: receita antes dos insumos que ela usa + históricos junto.
  assert.match(servico, /for \(const uuid of receitasEx\)/)
  assert.match(servico, /historico_precos_venda/)
  assert.match(servico, /historico_precos'/)
  assert.match(cartao, /Apagar exemplos/)
  assert.match(painel, /<ExemplosCartao \/>/)
})

test('wizard: loja, conta, receita guiada ou exemplos, pular sempre', () => {
  for (const trecho of [
    'Nome da loja', 'WhatsApp para pedidos', 'Chave Pix para receber',
    'Nome da conta', 'Banco', 'Criar minha primeira receita',
    'Explorar com exemplos', 'Cadastrar depois', 'Pular por agora',
    "marcarOnboarding('concluido')", "marcarOnboarding('pulado')",
    'criarExemplos(s)', 'saveCompany', 'saveContasFinanceiras',
    'salvarProduto', 'salvarReceita',
  ]) assert.ok(wizard.includes(trecho), trecho)
  assert.match(app, /<OnboardingNegocio/)
  assert.match(app, /deveMostrarOnboarding\(s, 'admin'\)/)
})
