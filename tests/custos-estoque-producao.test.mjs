// Lote A da auditoria de lógica (2026-12-30): custos/estoque/produção.
// Só cálculos puros — nada aqui grava nem apaga dado.
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarCustos } from '../src/store/custos.js'
import { criarAnalytics } from '../src/store/analytics.js'
import { custoDoKit, custoFixoKit, custoEmbalagemKit, quebraPrecoKit, precoDoKit, precoInteiro, normalizarFormato } from '../src/modules/kitsMontaveis.js'
import { infoDoLote, infoDosPedidos } from '../src/modules/loteInfo.js'
import { proximaValidade } from '../src/modules/validade.js'
import { conferirEstoqueProducao, textoAvisoEstoque, aplicarMovimentoEstoque } from '../src/modules/estoqueProducao.js'
import { analisarProducao } from '../src/modules/producaoSemanal.js'
import { listaPrecoCerto } from '../src/modules/precoCerto.js'

// ── C2: custo incompleto é visível, sem mudar o valor calculado ──
const acucar = { uuid: 'p1', nome: 'Açúcar', custo_por_unidade: 4, fator_conversao: 1000, unidade_base: 'g' }
const leiteSemPreco = { uuid: 'p2', nome: 'Leite condensado', custo_por_unidade: 0, fator_conversao: 395, unidade_base: 'g' }
const base = { uuid: 'r-base', nome: 'Base', rendimento: 100, ingredientes: [{ tipo: 'produto', id: 'p2', quantidade: 50 }] }
const receita = {
  uuid: 'r1', nome: 'Trufa', rendimento: 10, preco_sugerido: 5, mao_de_obra_fixa: 0,
  ingredientes: [
    { tipo: 'produto', id: 'p1', quantidade: 500 },
    { tipo: 'receita', id: 'r-base', quantidade: 100 },
    { tipo: 'produto', id: 'sumiu', quantidade: 10, nome: 'Cacau antigo' },
  ],
}
const custos = criarCustos({ produtos: { value: [acucar, leiteSemPreco] }, receitas: { value: [receita, base] } })

test('C2: getCustoInfo lista o que falta (sem preço, removido, sub-receita)', () => {
  const info = custos.getCustoInfo(receita)
  assert.equal(info.completo, false)
  assert.deepEqual(info.faltando.sort(), ['Cacau antigo', 'Leite condensado'])
  assert.equal(info.custoTotal, custos.getCustoTotal(receita)) // valor não muda
  const lucro = custos.getLucroInfo(receita)
  assert.equal(lucro.custoCompleto, false)
  assert.ok(lucro.faltandoCusto.length > 0)
})

test('C2: receita completa não acusa falta; mão de obra zero não é falta', () => {
  const ok = { uuid: 'r2', nome: 'Barrinha', rendimento: 10, preco_sugerido: 8, mao_de_obra_fixa: 0, ingredientes: [{ tipo: 'produto', id: 'p1', quantidade: 500 }] }
  const c = criarCustos({ produtos: { value: [acucar] }, receitas: { value: [ok] } })
  assert.equal(c.getCustoInfo(ok).completo, true)
  assert.equal(c.getLucroInfo(ok).custoCompleto, true)
})

// ── C1/C8/C12: kit completo, montagem, quebra não negativa ──
const formato = normalizarFormato({
  id: 'kit1', nome: 'Caixa 5', capacidade: 5, caixa_uuid: 'caixa',
  extras: [{ uuid: 'laco', qtd: 30 }], montagem: 1.5, preco_modo: 'soma', adicional: 6,
})
const custoProduto = (uuid) => ({ caixa: 2, laco: 0.05 })[uuid] || 0

test('C1/C8: custo do kit inclui caixa, extras e montagem', () => {
  const custo = custoDoKit(formato, { escolhas: [{ uuid: 's1', qtd: 5 }], custoSabor: () => 1, custoProduto })
  assert.equal(custo, 5 + 2 + 1.5 + 1.5) // sabores + caixa + laço + montagem
  assert.equal(custoFixoKit(formato, { custoProduto }).custo, 5)
})

test('C1: caixa/extras sem custo marcam faltando (custo parcial)', () => {
  const fixo = custoFixoKit(formato, { custoProduto: () => 0, existeProduto: () => false })
  assert.deepEqual(fixo.faltando.sort(), ['caixa', 'laco'])
  assert.equal(fixo.custo, 1.5) // só a montagem; o resto é parcial, não zero silencioso
})

test('C12: preço do kit arredonda igual na exibição e na cobrança', () => {
  const f = normalizarFormato({ capacidade: 5, preco_modo: 'soma', adicional: 4.5 })
  const cobrado = precoDoKit(f, [{ preco: 3.1, qtd: 5 }])
  const exibido = precoInteiro(4.5 + 5 * 3.1) // fórmula do "a partir de" do balcão
  assert.equal(cobrado, 20)
  assert.equal(exibido, cobrado)
  const fixo = normalizarFormato({ preco_modo: 'fixo', preco_fixo: 24.9 })
  assert.equal(precoDoKit(fixo, []), precoInteiro(24.9))
})

test('C12/P24: quebra do kit esconde adicional negativo ou sabor faltando', () => {
  assert.deepEqual(
    quebraPrecoKit({ precoKit: 26, componentes: [{ precoUnit: 4, qtd: 5 }] }),
    { trufasPorKit: 20, adicionalPorKit: 6, precoKit: 26 },
  )
  // Preço atual dos sabores acima do cobrado: não mostra adicional negativo.
  assert.equal(quebraPrecoKit({ precoKit: 18, componentes: [{ precoUnit: 4, qtd: 5 }] }), null)
  // Sabor não achado não infla o adicional.
  assert.equal(quebraPrecoKit({ precoKit: 26, componentes: [{ precoUnit: null, qtd: 5 }] }), null)
  // Arredondamento de centavo não esconde a quebra.
  assert.equal(quebraPrecoKit({ precoKit: 19.99, componentes: [{ precoUnit: 4, qtd: 5 }] }).adicionalPorKit, 0)
})

// ── C20: cortesia zero é valor, não "sem valor" ──
test('C20: infoDoLote distingue zero digitado de não informado', () => {
  assert.equal(infoDoLote([{ valor_encomenda: 0 }]).valor_encomenda, 0)
  assert.equal(infoDoLote([{}]).valor_encomenda, null)
  assert.equal(infoDoLote([{ valor_encomenda: null }, { valor_encomenda: 50 }]).valor_encomenda, 50)
  const info = infoDosPedidos(
    [{ total: 100, entregaValor: 0 }],
    () => 'Maria',
    [{ descricao_lote: 'Maria', valor_encomenda: 0, info_pedidos: { descricao: 'Maria', valor: 100 } }],
  )
  assert.equal(info.valor_encomenda, 0) // cortesia manual continua valendo
})

// ── C14: validade vencida não some com compra nova ──
test('C14: proximaValidade mantém o vencido enquanto há saldo', () => {
  const hoje = '2026-12-30'
  assert.equal(proximaValidade({ atual: '2026-12-01', estoqueAntes: 500, nova: '2027-06-01', hoje }), '2026-12-01')
  assert.equal(proximaValidade({ atual: '2026-12-01', estoqueAntes: 0, nova: '2027-06-01', hoje }), '2027-06-01')
  assert.equal(proximaValidade({ atual: '2027-01-10', estoqueAntes: 500, nova: '2027-06-01', hoje }), '2027-01-10')
  assert.equal(proximaValidade({ atual: '2026-12-01', estoqueAntes: 0, nova: null, hoje }), null)
})

// ── C5: conferência falta/vencido avisa sem travar ──
test('C5: conferirEstoqueProducao lista falta e vencido', () => {
  const produtos = [
    { uuid: 'p1', nome: 'Chocolate', unidade_base: 'g', estoque_atual: 300, validade: '2026-12-01' },
    { uuid: 'p2', nome: 'Açúcar', unidade_base: 'g', estoque_atual: 5000, validade: '2027-06-01' },
  ]
  const conf = conferirEstoqueProducao(
    [{ id: 'p1', nome: 'Chocolate', total: 1000, unidade: 'g' }, { id: 'p2', nome: 'Açúcar', total: 500, unidade: 'g' }],
    produtos, '2026-12-30',
  )
  assert.equal(conf.temAviso, true)
  assert.deepEqual(conf.faltas.map(f => [f.nome, f.falta]), [['Chocolate', 700]])
  assert.deepEqual(conf.vencidos.map(v => v.nome), ['Chocolate'])
  const texto = textoAvisoEstoque(conf)
  assert.match(texto, /Faltam 700 g de Chocolate/)
  assert.match(texto, /vencido/)
  assert.match(texto, /pode concluir mesmo assim/)
  assert.equal(textoAvisoEstoque(conferirEstoqueProducao([], produtos, '2026-12-30')), '')
})

// ── C4/C5/C6: movimento de estoque com déficit por lote ──
test('baixa sem estoque trava em zero e lembra o déficit do lote', () => {
  const r = aplicarMovimentoEstoque({ saldo: 300, delta: -1000 })
  assert.deepEqual(r, { saldo: 0, deficitLote: 700 })
})

test('estorno devolve só o que de fato saiu', () => {
  // Saldo 0, déficit do lote 700, devolve o consumo de 1000 → volta 300.
  const r = aplicarMovimentoEstoque({ saldo: 0, deficitLoteAtual: 700, delta: 1000 })
  assert.deepEqual(r, { saldo: 300, deficitLote: 0 })
})

test('editar produção aplica só o delta (mais baixa, menos devolve)', () => {
  const mais = aplicarMovimentoEstoque({ saldo: 500, delta: -200 })
  assert.deepEqual(mais, { saldo: 300, deficitLote: 0 })
  const menos = aplicarMovimentoEstoque({ saldo: 300, delta: 200 })
  assert.deepEqual(menos, { saldo: 500, deficitLote: 0 })
  // Déficit de outro lote não é mexido pelo delta deste.
  const outro = aplicarMovimentoEstoque({ saldo: 0, deficitOutros: 100, delta: 50 })
  assert.deepEqual(outro, { saldo: 50, deficitLote: 0 })
})

// ── C16: agendado/presente/intermediária fora do lucro potencial ──
test('C16: resumoProducaoPorMes ignora agendado, presente e intermediária', () => {
  const item = (extra) => ({
    data_producao: '2026-12-10T10:00:00', quantidade_produzida: 10,
    preco_unitario_snapshot: 5, custo_unitario_snapshot: 2, ...extra,
  })
  const { resumoProducaoPorMes } = criarAnalytics({
    financeiro: { value: [] },
    producoes: { value: [item({}), item({ agendado: true }), item({ presente: true }), item({ eh_intermediaria: true })] },
    receitas: { value: [] },
    company: { value: {} },
  })
  const mes = resumoProducaoPorMes.value.find(m => m.mes_ref === '12/2026')
  assert.equal(mes.lucro_potencial_producao, 30) // só o item vendável feito: (5-2)×10
  assert.equal(mes.unidades_produzidas, 30) // agendado fora; presente/base foram produzidos
})

test('C16: analisarProducao não conta lote agendado nem presente', () => {
  const receitas = [{ uuid: 'r1', nome: 'Trufa', categoria: 'Trufa', unidade_rendimento: 'un' }]
  const prod = (extra) => ({ receita_id: 'r1', data_producao: '2026-12-21T10:00:00', quantidade_produzida: 24, unidade_rendimento: 'un', ...extra })
  const r = analisarProducao({
    producoes: [prod({}), prod({ agendado: true }), prod({ presente: true })],
    receitas, fiados: [], hoje: '2026-12-30',
  })
  assert.equal(r.melhorSemana.qtd, 24)
})

// ── C2 no Preço Certo: incompleto nunca é "saudável" silencioso ──
test('C2: listaPrecoCerto marca custo incompleto e põe antes dos ok', () => {
  const base = { fixosPct: 0.08, retiradaPct: 0.2 }
  const lista = listaPrecoCerto({
    receitas: [
      { uuid: 'ok', nome: 'Boa', custoUnit: 1, preco: 5, custoCompleto: true },
      { uuid: 'inc', nome: 'Parcial', custoUnit: 1, preco: 5, custoCompleto: false, faltandoCusto: ['Leite'] },
    ],
    base, risco: { pct: 0.02 }, hoje: '2026-12-30',
  })
  const parcial = lista.find(p => p.uuid === 'inc')
  assert.equal(parcial.custoIncompleto, true)
  assert.deepEqual(parcial.faltandoCusto, ['Leite'])
  assert.ok(lista.indexOf(parcial) < lista.findIndex(p => p.uuid === 'ok'))
})

// ── Kit: custo manual das embalagens (cobrado x custo) ──
test('kit: custo manual das embalagens entra no custo sem itemizar', () => {
  // Exemplo do Yves: 2 trufas de R$ 7 + R$ 5 cobrados de adicional, R$ 2 gastos de embalagem.
  const f = normalizarFormato({ capacidade: 2, preco_modo: 'soma', adicional: 5, custo_embalagem: 2 })
  assert.equal(precoDoKit(f, [{ preco: 7, qtd: 2 }]), 19) // preço não muda pelo custo
  const emb = custoEmbalagemKit(f, { custoProduto: () => 0 })
  assert.deepEqual([emb.manual, emb.itemizado, emb.total, emb.temItens], [2, 0, 2, false])
  assert.equal(custoFixoKit(f, { custoProduto: () => 0 }).custo, 2)
  assert.equal(custoDoKit(f, { escolhas: [{ uuid: 's1', qtd: 2 }], custoSabor: () => 1, custoProduto: () => 0 }), 4)
})

test('kit: manual soma como complemento quando há caixa/extras itemizados', () => {
  const f = normalizarFormato({ capacidade: 2, caixa_uuid: 'caixa', custo_embalagem: 0.5, montagem: 1 })
  const emb = custoEmbalagemKit(f, { custoProduto })
  assert.deepEqual([emb.manual, emb.itemizado, emb.total, emb.temItens], [0.5, 2, 2.5, true])
  assert.equal(custoFixoKit(f, { custoProduto }).custo, 3.5) // embalagens + tempo de montar
})

test('kit: formato antigo sem custo_embalagem continua valendo (0, sem faltando)', () => {
  const antigo = normalizarFormato({ id: 'velho', capacidade: 5, adicional: 5 })
  assert.equal(antigo.custo_embalagem, 0)
  const fixo = custoFixoKit(antigo, { custoProduto: () => 0 })
  assert.equal(fixo.custo, 0)
  assert.deepEqual(fixo.faltando, [])
  assert.equal(normalizarFormato({ custo_embalagem: -3 }).custo_embalagem, 0) // negativo vira 0
})
