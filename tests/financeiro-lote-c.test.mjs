// Lote C (financeiro/clientes/inteligência/sync) — módulos puros:
// F1 gêmeas, F2 Pix desconhecido, F3 nome inteiro, F4 pareamento 1-1,
// I1 lucro médio honesto, I3 limite desconta saldo, I5 DAS só DAS,
// R4 estaAberto único, e a agregação mensal (entrada "A classificar").
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarRegrasFinanceiras } from '../src/store/financeiroRegras.js'
import { criarAnalytics } from '../src/store/analytics.js'
import { analisarClientes, resumoDoMes, proximosPassos } from '../src/modules/guiaNegocio.js'
import { ehPagamentoDas, statusDas } from '../src/modules/saudeFinanceira.js'
import { estaAberto, somaSaldoAberto } from '../src/modules/fiadoAberto.js'

const regras = () => criarRegrasFinanceiras({ contasFinanceiras: { value: [] } })

// ── F2: Pix positivo desconhecido ─────────────────────────────
// Conta da empresa (natureza 'empresarial'): recebimento é de cliente,
// entra como receita. Conta pessoal: desconhecido vai p/ A classificar.
test('F2: Pix novo desconhecido na conta da empresa é receita; na pessoal, A classificar', () => {
  const r = regras()
  const empresa = { id: 'c1', nome: 'PagBank Empresa', banco: 'pagbank', natureza: 'empresarial' }
  const pessoal = { id: 'c2', nome: 'Itaú Pessoal', banco: 'itau', natureza: 'pessoal' }
  const naEmpresa = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO MARIA SOUZA', valor: 120, banco: 'pagbank', conta: empresa, novo: true })
  assert.equal(naEmpresa.categoria, 'Receita de Vendas')
  assert.equal(naEmpresa.natureza, 'entrada')
  const naPessoal = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO MARIA SOUZA', valor: 120, banco: 'itau', conta: pessoal, novo: true })
  assert.equal(naPessoal.categoria, 'A classificar')
  // Histórico (reclassificação) não muda: continua Receita de Vendas
  const historico = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO MARIA SOUZA', valor: 120, banco: 'itau', conta: pessoal, novo: false })
  assert.equal(historico.categoria, 'Receita de Vendas')
})

test('F2: marcação da conta manda sobre o banco; sem conta, PagBank é a PJ (convenção antiga)', () => {
  const r = regras()
  // Empresarial em outro banco também é conta da empresa
  const empresaItau = { id: 'c3', nome: 'Itaú Empresa', banco: 'itau', natureza: 'empresarial' }
  assert.equal(
    r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO JOANA LIMA', valor: 80, banco: 'itau', conta: empresaItau, novo: true }).categoria,
    'Receita de Vendas')
  // Pessoal no PagBank continua pessoal: desconhecido não vira receita
  const pessoalPagbank = { id: 'c4', nome: 'PagBank Pessoal', banco: 'pagbank', natureza: 'pessoal' }
  assert.equal(
    r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO JOANA LIMA', valor: 80, banco: 'pagbank', conta: pessoalPagbank, novo: true }).categoria,
    'A classificar')
  // Sem conta resolvida: convenção antiga (PagBank = PJ, Itaú/BB = PF)
  assert.equal(
    r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO JOANA LIMA', valor: 80, banco: 'pagbank', novo: true }).categoria,
    'Receita de Vendas')
  assert.equal(
    r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO JOANA LIMA', valor: 80, banco: 'bb', novo: true }).categoria,
    'A classificar')
})

test('F2: transferência própria na conta da empresa não vira receita', () => {
  const r = regras()
  const empresa = { id: 'c1', nome: 'PagBank Empresa', banco: 'pagbank', natureza: 'empresarial' }
  for (const descricao of ['PIX RECEBIDO YVES', 'TRANSF PROPRIA', 'PIX RECEBIDO ELISABETE BATISTA']) {
    const cl = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao, valor: 100, banco: 'pagbank', conta: empresa, novo: true })
    assert.equal(cl.categoria, 'Transferência Interna', descricao)
    assert.equal(cl.natureza, 'interna', descricao)
  }
})

test('F2: regra aprendida continua valendo para Pix novo (correspondência conhecida)', () => {
  const r = regras()
  r.regrasCategoriaFinanceiro.value = { 'pix recebido maria souza': 'Receita de Vendas' }
  const cl = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO MARIA SOUZA', valor: 120, banco: 'pagbank', novo: true })
  assert.equal(cl.categoria, 'Receita de Vendas')
})

test('F2: entrada nova sem correspondência (fallback) também não vira receita', () => {
  const r = regras()
  const cl = r.classificarLancamentoFinanceiro({ tipo: 'Crédito', descricao: 'CREDITO XYZ', valor: 500, banco: 'bb', novo: true })
  assert.equal(cl.categoria, 'A classificar')
})

test('F2/analytics: entrada A classificar fica fora de receita MEI e de despesa', () => {
  const financeiro = { value: [
    { data: '2026-12-05', mes_ref: '12/2026', valor: 500, categoria: 'A classificar', natureza: 'operacional' },
    { data: '2026-12-06', mes_ref: '12/2026', valor: -80, categoria: 'A classificar', natureza: 'operacional' },
    { data: '2026-12-07', mes_ref: '12/2026', valor: 200, categoria: 'Receita de Vendas', natureza: 'entrada' },
  ] }
  const a = criarAnalytics({ financeiro, producoes: { value: [] }, receitas: { value: [] }, company: { value: {} } })
  const mes = a.relatorioMensalMei.value[0]
  assert.equal(mes.receitas_mei, 200)
  assert.equal(mes.saidas_operacionais, 80) // só a saída; a entrada não vira despesa negativa
  assert.equal(mes.a_classificar_qtd, 2)
})

// ── F3: nome pessoal só inteiro ───────────────────────────────
test('F3: nome de proprietário/renda pessoal só casa como nome inteiro', () => {
  const r = regras()
  assert.equal(r.hasNomeProprietario('pix recebido betelgeuse silva'), false)
  assert.equal(r.hasNomeProprietario('pix recebido bete'), true)
  assert.equal(r.hasNomeProprietario('transferencia elisabete batista'), true)
  assert.equal(r.hasNomeProprietario('pix de yveson'), false)
  assert.equal(r.hasNomeProprietario('pix de yves mauricio'), true)
  assert.equal(r.hasNomeRendaPessoal('pix evelynne souza'), false)
  assert.equal(r.hasNomeRendaPessoal('pix evelyn ribeiro'), true)
})

test('F3: cliente com nome parecido não vira transferência interna', () => {
  const r = regras()
  const cl = r.classificarLancamentoFinanceiro({ tipo: 'Pix recebido', descricao: 'PIX RECEBIDO BETEL SOUZA', valor: 60, banco: 'pagbank', novo: true })
  assert.notEqual(cl.categoria, 'Transferência Interna')
  assert.equal(cl.categoria, 'Receita de Vendas') // cliente na conta da empresa
})

// ── F4: pareamento 1-para-1 ───────────────────────────────────
const saidaInterna = () => ({ data: '2026-12-10', valor: -100, tipo: 'Pix enviado', descricao: 'TRANSF PROPRIA', banco: 'pagbank', categoria: 'A classificar', natureza: 'operacional' })
const entradaInterna = () => ({ data: '2026-12-10', valor: 100, tipo: 'Pix recebido', descricao: 'PIX RECEBIDO YVES', banco: 'itau', categoria: 'A classificar', natureza: 'operacional' })

test('F4: uma entrada explica no máximo uma saída', () => {
  const r = regras()
  const out = r.reconciliarTransferenciasInternas([saidaInterna(), saidaInterna(), entradaInterna()])
  assert.equal(out.filter(i => i.categoria === 'Transferência Interna').length, 2) // 1 saída + a entrada
})

test('F4: ambiguidade (duas entradas iguais) não reconcilia sozinha', () => {
  const r = regras()
  const out = r.reconciliarTransferenciasInternas([saidaInterna(), entradaInterna(), entradaInterna()])
  assert.equal(out.filter(i => i.categoria === 'Transferência Interna').length, 0)
})

// ── F1: gêmeas ────────────────────────────────────────────────
test('F1: repetição no arquivo vira possível gêmea contada, não descarte silencioso', () => {
  const r = regras()
  const bruto = { data: '2026-12-10', valor: 50, tipo: 'Pix recebido', descricao: 'PIX RECEBIDO MARIA', banco: 'pagbank' }
  const outro = { data: '2026-12-10', valor: 70, tipo: 'Pix recebido', descricao: 'PIX RECEBIDO JOANA', banco: 'pagbank' }
  const preparados = [bruto, bruto, outro].map(r.normalizarLancamentoFinanceiro)

  const semExistentes = r.planejarImportacaoFinanceiro(preparados, [])
  assert.equal(semExistentes.novos.length, 2)
  assert.equal(semExistentes.gemeas.length, 1)
  assert.equal(semExistentes.duplicados, 0)
  assert.equal(semExistentes.gemeas[0].ocorrencia_gemea, 2)
  assert.notEqual(semExistentes.gemeas[0].hash_duplicidade, semExistentes.novos[0].hash_duplicidade)

  // Reimportar o mesmo arquivo depois de importar tudo (inclusive a gêmea): tudo duplicado
  const existentes = [...semExistentes.novos, ...semExistentes.gemeas]
  const reimport = r.planejarImportacaoFinanceiro(preparados, existentes)
  assert.equal(reimport.novos.length, 0)
  assert.equal(reimport.gemeas.length, 0)
  assert.equal(reimport.duplicados, 3)

  // Só a primeira existia: a segunda ocorrência continua sendo gêmea candidata
  const parcial = r.planejarImportacaoFinanceiro(preparados, [semExistentes.novos[0]])
  assert.equal(parcial.gemeas.length, 1)
  assert.equal(parcial.duplicados, 1)
})

// ── R4: estaAberto ────────────────────────────────────────────
test('R4: aberto é pelo saldo, não pelo status gravado', () => {
  assert.equal(estaAberto({ status: 'pago', saldo: 30 }), true)   // desencontrado não esconde dívida
  assert.equal(estaAberto({ status: 'aberto', saldo: 0 }), false)
  assert.equal(estaAberto({ status: 'aberto', saldo: 0.01 }), false) // centavo fantasma
  assert.equal(estaAberto({ status: 'aberto', saldo: 0.02 }), true)
  assert.equal(somaSaldoAberto([{ saldo: 10 }, { status: 'pago', saldo: 0 }, { saldo: 0.01 }]), 10)
})

// ── I1: lucro médio inclui meses ruins/zero ───────────────────
test('I1: lucro médio inclui mês negativo e mês sem venda', () => {
  const custoDoItem = (it) => ({ custo: it.nome === 'Caro' ? 150 : 100, tipo: 'receita' })
  const fiados = [
    // set/2026: lucro +300
    { clienteId: 1, lojaId: 1, dataVenda: '2026-09-10', total: 400, saldo: 0, status: 'pago', itens: [{ nome: 'Barato', qty: 1, subtotal: 400 }], pagamentos: [] },
    // out/2026: sem venda (zero)
    // nov/2026: lucro -50
    { clienteId: 1, lojaId: 1, dataVenda: '2026-11-10', total: 100, saldo: 0, status: 'pago', itens: [{ nome: 'Caro', qty: 1, subtotal: 100 }], pagamentos: [] },
    { clienteId: 1, lojaId: 1, dataVenda: '2026-12-05', total: 100, saldo: 0, status: 'pago', itens: [{ nome: 'Barato', qty: 1, subtotal: 100 }], pagamentos: [] },
  ]
  const resumo = resumoDoMes({ fiados, custoDoItem, hoje: '2026-12-15' })
  assert.equal(resumo.lucroMedioMeses, 3)
  assert.equal(resumo.lucroMedio, 83.33) // (300 + 0 - 50) / 3, não só os meses bons
})

test('I1: passo da meta aparece mesmo com lucro médio zerado/negativo havendo histórico', () => {
  const resumo = { lucroMedio: -20, lucroMedioMeses: 3, coberturaCusto: 100 }
  const passos = proximosPassos({ resumo, clientes: [], produtos: [], sumiram: [], metaRetirada: 1000 })
  assert.equal(passos[0]?.id, 'meta')
  assert.match(passos[0].texto, /não sobrou lucro/)
})

// ── I3: limite desconta saldo aberto ──────────────────────────
test('I3: limite sugerido desconta o saldo já aberto', () => {
  const quitada = (dataVenda, pagoEm) => ({
    clienteId: 1, lojaId: 1, dataVenda, dataVenc: dataVenda, total: 100, saldo: 0, status: 'pago',
    itens: [], pagamentos: [{ data: pagoEm, valor: 100 }],
  })
  const fiados = [
    quitada('2026-10-01', '2026-10-01'),
    quitada('2026-11-01', '2026-11-01'),
    { clienteId: 1, lojaId: 1, dataVenda: '2026-12-10', dataVenc: '2026-12-20', total: 80, saldo: 80, status: 'aberto', itens: [], pagamentos: [] },
  ]
  const [cli] = analisarClientes({ fiados, clientes: [{ id: 1, nome: 'Maria', lojaId: 1 }], lojas: [], hoje: '2026-12-15' })
  assert.equal(cli.status, 'bom')
  assert.equal(cli.saldoAberto, 80)
  assert.equal(cli.conselho.limiteDisponivel, cli.conselho.limite - 80)
  assert.match(cli.conselho.texto, /já deve/)
})

// ── I5: DAS só DAS ────────────────────────────────────────────
test('I5: outro imposto na categoria genérica não é pagamento de DAS', () => {
  assert.equal(ehPagamentoDas({ valor: -80, categoria: 'Impostos e Contribuições', descricao: 'ISSQN PREFEITURA' }), false)
  assert.equal(ehPagamentoDas({ valor: -80, categoria: 'Impostos e Contribuições', descricao: 'INSS' }), false)
  assert.equal(ehPagamentoDas({ valor: -70, categoria: 'Impostos e Contribuições', descricao: 'DAS MEI' }), true)
  assert.equal(ehPagamentoDas({ valor: -70, categoria: 'DAS-MEI', descricao: 'PAGAMENTO' }), true)
  assert.equal(ehPagamentoDas({ valor: 70, categoria: 'DAS-MEI', descricao: 'DAS MEI' }), false)
  // Ligação manual da pessoa é respeitada
  assert.equal(ehPagamentoDas(
    { valor: -80, categoria: 'Impostos e Contribuições', descricao: 'PREFEITURA', hash_duplicidade: 'h1' },
    { h1: '2026-11' },
  ), true)
})

test('I5: statusDas não quita competência com ISS', () => {
  const financeiro = [
    { data: '2026-12-10', valor: -80, categoria: 'Impostos e Contribuições', descricao: 'ISSQN PREFEITURA', hash_duplicidade: 'iss1' },
    { data: '2026-12-10', valor: -70, categoria: 'Impostos e Contribuições', descricao: 'DAS MEI', hash_duplicidade: 'das1' },
  ]
  const st = statusDas({ financeiro, hoje: '2026-12-15' })
  assert.equal(st.pagamentos.length, 1)
  assert.equal(st.pagamentos[0].chave, 'das1')
  const nov = st.competencias.find(c => c.ym === '2026-11')
  assert.equal(nov.estado, 'pago') // pago em 10/12, antes do vencimento
  assert.equal(nov.chavePagamento, 'das1')
})
