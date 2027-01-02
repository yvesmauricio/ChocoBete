// Inteligência acionável: correções da auditoria de 01/01/2027 +
// "Ações da semana" como primeira seção.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analisarClientes, resumoDoMes } from '../src/modules/guiaNegocio.js'
import { baseFinanceira, efeitoDosReajustes } from '../src/modules/precoCerto.js'
import { faturadoParaProposta, resumoParaProposta } from '../src/modules/propostaInvestimento.js'
import {
  domingoDePascoa, montarAcoesSemana, filtrarAcoesSemana, marcarAcaoSemana,
} from '../src/modules/acoesSemana.js'

const custo = () => ({ custo: 4, tipo: 'receita' })
const venda = (dataVenda, total, extra = {}) => ({
  clienteId: 1, lojaId: 1, dataVenda, total, saldo: 0, status: 'pago',
  itens: [{ nome: 'Bolo', qty: 1, subtotal: total }], pagamentos: [], ...extra,
})

// ── Resumo na virada de mês/ano ──────────────────────────────
test('Resumo em 01/01 abre pelo último mês fechado, não zerado', () => {
  const fiados = [venda('2026-11-10', 500), venda('2026-12-10', 1083)]
  const r = resumoDoMes({ fiados, custoDoItem: custo, hoje: '2027-01-01' })
  assert.equal(r.destaque.fechado, true)
  assert.equal(r.destaque.mes, '2026-12')
  assert.equal(r.destaque.vendido, 1083)
  assert.equal(r.atual.vendido, 0)
  assert.equal(r.destaque.variacao, 117) // dez × nov
})

test('Resumo depois da primeira semana volta ao mês em andamento', () => {
  const fiados = [venda('2026-12-10', 1083), venda('2027-01-09', 200)]
  const r = resumoDoMes({ fiados, custoDoItem: custo, hoje: '2027-01-10' })
  assert.equal(r.destaque.fechado, false)
  assert.equal(r.destaque.vendido, 200)
})

// ── Investir na virada do ano ────────────────────────────────
test('Investir em janeiro mostra o ano fechado anterior nomeado', () => {
  const relatorio = [
    { mes_ref: '12/2026', receitas_mei: 1898 },
    { mes_ref: '11/2026', receitas_mei: 2045 },
    { mes_ref: '01/2027', receitas_mei: 0 },
  ]
  const f = faturadoParaProposta({ relatorio, hoje: '2027-01-01' })
  assert.deepEqual(f, { valor: 3943, ano: 2026, anoFechado: true })
  const resumo = resumoParaProposta({
    base: { fonte: 'financeiro', meses: 3, faturamentoMedio: 2000 },
    mes: { lucroMedio: 900 }, produtos: [], tetoMei: 81000,
    faturadoAno: f.valor, faturadoAnoRef: f.ano, faturadoAnoFechado: f.anoFechado,
  })
  assert.equal(resumo.faturadoAnoRef, 2026)
  assert.equal(resumo.faturadoAnoFechado, true)
})

test('Investir no meio do ano usa o ano corrente', () => {
  const relatorio = [
    { mes_ref: '06/2027', receitas_mei: 1500 },
    { mes_ref: '12/2026', receitas_mei: 1898 },
  ]
  assert.deepEqual(
    faturadoParaProposta({ relatorio, hoje: '2027-06-15' }),
    { valor: 1500, ano: 2027, anoFechado: false },
  )
})

// ── Efeito de reajuste fantasma ──────────────────────────────
test('reajuste anterior ao início da Caderneta não gera efeito', () => {
  const efeitos = efeitoDosReajustes({
    receitaUuid: 'r1',
    historicoPrecos: [
      { receita_uuid: 'r1', preco: 10, data: '2026-07-01' },
      { receita_uuid: 'r1', preco: 12, data: '2026-08-01' },
    ],
    // Caderneta só começa em setembro: não existe "antes" de agosto
    fiados: [1, 2, 3, 4, 5, 6].map(i => ({
      dataVenda: `2026-09-0${i}`, itens: [{ id: 'r1', qty: 1 }],
    })),
    hoje: '2027-01-01',
  })
  assert.deepEqual(efeitos, [])
})

test('reajuste com venda registrada antes continua medindo', () => {
  const fiados = []
  for (const d of ['2026-09-05', '2026-09-19', '2026-10-03', '2026-10-17']) {
    fiados.push({ dataVenda: d, itens: [{ id: 'r1', qty: 2 }] })
  }
  for (const d of ['2026-11-07', '2026-11-21', '2026-12-05', '2026-12-19']) {
    fiados.push({ dataVenda: d, itens: [{ id: 'r1', qty: 2 }] })
  }
  const efeitos = efeitoDosReajustes({
    receitaUuid: 'r1',
    historicoPrecos: [
      { receita_uuid: 'r1', preco: 10, data: '2026-09-01' },
      { receita_uuid: 'r1', preco: 12, data: '2026-11-01' },
    ],
    fiados, hoje: '2027-01-15',
  })
  assert.equal(efeitos.length, 1)
  assert.ok(efeitos[0].porSemanaAntes > 0)
})

// ── Meta de retirada limitada vira aviso, não silêncio ───────
test('meta acima do teto da fórmula é sinalizada com a falta em R$', () => {
  const base = baseFinanceira({
    relatorio: [{ mes_ref: '12/2026', receitas_mei: 2032, saidas_operacionais: 650, saidas_insumos: 411 }],
    hoje: '2027-01-01', metaRetirada: 1000,
  })
  assert.equal(base.metaPct, 49)
  assert.equal(base.alvoDesejadoPct, 54)
  assert.equal(base.alvoAplicadoPct, 40)
  assert.equal(base.metaLimitada, true)
  assert.ok(base.faltaMetaMes > 0)
})

test('meta dentro do teto não gera aviso', () => {
  const base = baseFinanceira({
    relatorio: [{ mes_ref: '12/2026', receitas_mei: 3000, saidas_operacionais: 600, saidas_insumos: 400 }],
    hoje: '2027-01-01', metaRetirada: 600,
  })
  assert.equal(base.metaLimitada, false)
  assert.equal(base.faltaMetaMes, 0)
})

// ── Bom pagador com histórico curto ──────────────────────────
test('bom pagador com poucas compras é rotulado como histórico curto', () => {
  const quitada = (dataVenda) => ({
    clienteId: 1, lojaId: 1, dataVenda, dataVenc: dataVenda, total: 50, saldo: 0,
    status: 'pago', itens: [], pagamentos: [{ data: dataVenda, valor: 50 }],
  })
  const [cli] = analisarClientes({
    fiados: [quitada('2026-11-01'), quitada('2026-12-01')],
    clientes: [{ id: 1, nome: 'Maria', lojaId: 1 }], lojas: [], hoje: '2027-01-01',
  })
  assert.equal(cli.status, 'bom')
  assert.equal(cli.historicoCurto, true)
  assert.equal(cli.rotuloStatus, 'Bom pagador · histórico curto')
  assert.match(cli.conselho.texto, /histórico ainda é curto/)
  assert.ok(cli.fatos.some(f => /Histórico ainda curto/.test(f)))
})

// ── Ações da semana ──────────────────────────────────────────
const HOJE = '2027-01-01'
function cenario() {
  const clientes = [
    { id: 1, nome: 'Ana Souza', telefone: '21999990001', saldoAtrasado: 79, saldoAberto: 79, arquivado: false },
  ]
  const sumiram = Array.from({ length: 6 }, (_, i) => ({
    id: 10 + i, nome: `Cliente ${i + 1}`, telefone: '21999990002',
    diasSemComprar: 60, ticket: 30, freqDias: 10, totalComprado: 300,
  }))
  return {
    hoje: HOJE,
    fiados: [
      { clienteId: 1, dataVenda: '2026-12-01', dataVenc: '2026-12-20', total: 79, saldo: 79, itens: [] },
      { clienteId: 2, dataVenda: '2026-12-20', dataVenc: '2027-01-07', total: 485, saldo: 485, itens: [] },
    ],
    clientes, sumiram,
    financeiro: [
      { data: '2026-04-10', categoria: 'Receita de Vendas', valor: 3452 },
      { data: '2026-03-10', categoria: 'Receita de Vendas', valor: 1800 },
      { data: '2026-05-10', categoria: 'Receita de Vendas', valor: 1900 },
    ],
    produtos: [{ nome: 'Bolo', qtd: 65, faturamento: 1300, precoMedio: 20, sobra: 15.12 }],
    producao: { categorias: [{ fam: 'trufa', mediaSemana: 30 }] },
    das: {
      temHistorico: true, valor: 92.07,
      atrasadas: [{ ym: '2026-08', diasAtraso: 102 }, { ym: '2026-10', diasAtraso: 41 }, { ym: '2026-11', diasAtraso: 11 }],
      proxima: null, diasParaVencer: 99,
    },
  }
}

test('Páscoa 2027 cai em 28/03 e vira ação em janeiro', () => {
  assert.equal(domingoDePascoa(2027), '2027-03-28')
  const acoes = montarAcoesSemana(cenario())
  const pascoa = acoes.find(a => a.tipo === 'pascoa')
  assert.ok(pascoa)
  assert.match(pascoa.titulo, /28\/03\/2027/)
  assert.ok(pascoa.impacto > 1000) // abril/2026 acima da média dos outros meses
})

test('ações da semana: cobrar, DAS, reativar, bolo — com impacto e botão', () => {
  const acoes = montarAcoesSemana(cenario())
  assert.ok(acoes.length >= 3 && acoes.length <= 5)
  const porTipo = Object.fromEntries(acoes.map(a => [a.tipo, a]))
  assert.equal(porTipo.cobrar.impacto, 79)
  assert.match(porTipo.cobrar.texto, /485/)
  assert.equal(porTipo.cobrar.acao.tipo, 'cobrancas')
  assert.equal(porTipo.das.impacto, 276.21)
  assert.ok(porTipo.reativar.impacto > 0)
  assert.equal(porTipo.reativar.acao.tipo, 'lista-sumidos')
  assert.equal(porTipo.reativar.acao.rotulo, 'Ver lista')
  assert.equal(porTipo.reativar.acaoSecundaria, undefined)
  assert.equal(porTipo.bolo.acao.tipo, 'producao')
  // Bolo convida a registrar a produção da Bete, sem culpar ninguém
  assert.match(porTipo.bolo.texto, /Bete/)
  assert.match(porTipo.bolo.texto, /lançar a produção/i)
  assert.ok(!/culpa|esqueceu|não lançou|falta de registro dela/i.test(porTipo.bolo.texto))
  for (const a of acoes) {
    assert.ok(a.acao.rotulo, a.tipo)
    assert.ok(a.acao.rotulo.length <= 10, `${a.tipo}: rótulo curto pra caber numa linha`)
    assert.ok(a.texto.length <= 110, `${a.tipo}: texto direto (${a.texto.length})`)
    assert.ok(a.impactoRotulo, a.tipo)
  }
})

test('bolo com produção registrada não vira ação', () => {
  const c = cenario()
  c.producao = { categorias: [{ fam: 'bolo', mediaSemana: 6 }] }
  assert.ok(!montarAcoesSemana(c).some(a => a.tipo === 'bolo'))
})

test('adiar esconde 7 dias, dispensar 30, e depois volta', () => {
  const acoes = montarAcoesSemana(cenario())
  const cobrar = acoes.find(a => a.tipo === 'cobrar')
  let estado = marcarAcaoSemana({}, cobrar.id, 'adiada', HOJE)
  assert.ok(!filtrarAcoesSemana(acoes, estado, '2027-01-05').visiveis.some(a => a.id === cobrar.id))
  assert.ok(filtrarAcoesSemana(acoes, estado, '2027-01-09').visiveis.some(a => a.id === cobrar.id))
  estado = marcarAcaoSemana({}, cobrar.id, 'dispensada', HOJE)
  assert.ok(!filtrarAcoesSemana(acoes, estado, '2027-01-20').visiveis.some(a => a.id === cobrar.id))
  assert.ok(filtrarAcoesSemana(acoes, estado, '2027-02-15').visiveis.some(a => a.id === cobrar.id))
})

test('Ações é a primeira seção e a abertura da Inteligência', () => {
  const tela = readFileSync(new URL('../src/views/TabInteligencia.vue', import.meta.url), 'utf8')
  assert.match(tela, /ABAS = \[\s*\{\s*id: 'acoes'/)
  assert.match(tela, /const secao = ref\('acoes'\)/)
  const guia = readFileSync(new URL('../src/components/GuiaNegocio.vue', import.meta.url), 'utf8')
  assert.match(guia, /Ações da semana/)
  assert.match(guia, /Adiar/)
  assert.match(guia, /Dispensar/)
  assert.doesNotMatch(guia, /acaoSecundaria|Chamar .* no WhatsApp/)
  assert.match(guia, /\.gn-acao-botoes \{ display: grid; grid-template-columns: minmax\(0, 1\.3fr\) minmax\(0, \.72fr\) minmax\(0, \.98fr\);/)
  assert.doesNotMatch(guia, /\.gn-acao-botoes \{[^}]*flex-wrap: wrap/)
  assert.doesNotMatch(guia, /\.gn-acao-(principal|sec)[^}]*text-overflow: ellipsis/)
})
