// Cliente inativa (saiu da loja/mudou) + prompt IA sem pressão.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analisarClientes, clientesQueSumiram } from '../src/modules/guiaNegocio.js'
import { montarAcoesSemana } from '../src/modules/acoesSemana.js'
import { camposInativo, motivoInativoValido } from '../src/modules/clienteInativo.js'
import { montarContexto, gerarPrompt } from '../src/modules/promptsIA.js'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const venda = (clienteId, dataVenda) => ({
  clienteId, lojaId: 1, dataVenda, total: 20, saldo: 0, status: 'pago',
  itens: [{ nome: 'Bolo', qty: 1, subtotal: 20 }],
  pagamentos: [{ valor: 20, data: dataVenda }],
})
const base = (extra = {}) => ({
  fiados: [1, 2].flatMap(id => ['2026-09-01', '2026-09-08', '2026-09-15'].map(d => venda(id, d))),
  clientes: [
    { id: 1, nome: 'Ana Ativa', lojaId: 1 },
    { id: 2, nome: 'Bia Saiu', lojaId: 1, inativo: true, motivoInativo: 'saiu-loja', inativoEm: '2026-12-01T00:00:00.000Z' },
  ],
  lojas: [{ id: 1, nome: 'Loja' }],
  hoje: '2027-01-01',
  ...extra,
})

test('inativa some de Sumiram e das ações de reativar, histórico preservado', () => {
  const analise = analisarClientes(base())
  const bia = analise.find(c => c.id === 2)
  assert.equal(bia.inativo, true)
  assert.equal(bia.motivoInativo, 'saiu-loja')
  assert.equal(bia.compras, 3, 'histórico continua na análise')
  assert.deepEqual(clientesQueSumiram(analise).map(c => c.id), [1])
  const acoes = montarAcoesSemana({ hoje: '2027-01-01', clientes: analise, sumiram: clientesQueSumiram(analise), temCadastro: true })
  const reativar = acoes.find(a => a.tipo === 'reativar')
  assert.ok(reativar)
  assert.doesNotMatch(reativar.texto, /Bia/)
  // defesa: mesmo se sumiram vier com inativa, ação filtra
  const acoes2 = montarAcoesSemana({ hoje: '2027-01-01', clientes: analise, sumiram: analise, temCadastro: true })
  assert.doesNotMatch(acoes2.find(a => a.tipo === 'reativar')?.texto || '', /Bia/)
})

test('marcar/desmarcar é reversível e motivo inválido vira outro', () => {
  assert.deepEqual(camposInativo({ inativo: true, motivoInativo: 'mudou' }, '2027-01-01T00:00:00.000Z'),
    { inativo: true, motivoInativo: 'mudou', inativoEm: '2027-01-01T00:00:00.000Z' })
  assert.deepEqual(camposInativo({ inativo: false, motivoInativo: 'mudou', inativoEm: 'x' }),
    { inativo: false, motivoInativo: null, inativoEm: null })
  assert.equal(motivoInativoValido('qualquer'), 'outro')
  // data original preservada ao trocar só o motivo
  assert.equal(camposInativo({ inativo: true, motivoInativo: 'outro', inativoEm: '2026-12-01' }).inativoEm, '2026-12-01')
})

test('prompt IA: sugestão sem pressão, impacto em R$, passo pequeno, sem reativar inativa', () => {
  const analise = analisarClientes(base())
  const contexto = montarContexto({
    empresa: 'Doces', hoje: '2027-01-01',
    mes: { vendido: 0, qtdVendas: 0, clientesAtivos: 0, variacao: null, recebido: 0, aReceber: 0, atrasado: 0, lucro: 0, lucroMedio: 0, coberturaCusto: null },
    base: { fonte: 'sem-historico' }, risco: { pct: 10, fonte: 'padrao', parado: 0 },
    precos: [], produtos: [], clientes: analise, sumiram: clientesQueSumiram(analise),
    combosJuntos: [], lojas: [], metaRetirada: 1000, tetoMei: 0, faturadoAno: 0,
  })
  assert.match(contexto, /bússola, não como obrigação/)
  assert.match(contexto, /marcado inativo.*não sugira reativar/s)
  assert.doesNotMatch(contexto, /Bia Saiu|B\.S\./, 'inativa fora da lista anonimizada')
  for (const id of ['precos', 'crescimento', 'carteira', 'diagnostico']) {
    const texto = gerarPrompt(id, contexto)
    assert.match(texto, /Tom de sugestão, sem pressão/)
    assert.match(texto, /impacto estimado em reais por mês/)
    assert.match(texto, /passo pequeno/)
    assert.match(texto, /Nunca sugira reativar cliente marcado inativo/)
  }
})

test('UI: marcar na lista de sumidos, na ficha e no cadastro', () => {
  const guia = ler('src/components/GuiaNegocio.vue')
  assert.match(guia, /Parou de trabalhar aqui\? Marcar inativa/)
  assert.match(guia, /Ela ainda compra aqui\?/)
  assert.match(guia, /id: 'inativos', nome: 'Inativas'/)
  const cad = ler('src/views/TabCaderneta.vue')
  assert.match(cad, /Ela ainda compra aqui\?/)
  assert.match(cad, /camposInativo\(formCliente\.value\)/)
})
