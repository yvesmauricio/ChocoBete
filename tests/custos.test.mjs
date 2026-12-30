import { test } from 'node:test'
import assert from 'node:assert/strict'
import { criarCustos } from '../src/store/custos.js'

const acucar = { uuid: 'p1', nome: 'Açúcar', custo_por_unidade: 3.95, fator_conversao: 1000, unidade_base: 'g' }
const receita = {
  uuid: 'r1', nome: 'Barrinha', rendimento: 10, preco_sugerido: 8, mao_de_obra_fixa: 5,
  ingredientes: [{ tipo: 'produto', id: 'p1', quantidade: 500 }],
}
const custos = criarCustos({ produtos: { value: [acucar] }, receitas: { value: [receita] } })

test('custo do lote = ingredientes + mão de obra', () => {
  // 500 g de açúcar a R$ 3,95/kg = R$ 1,975 + R$ 5,00 de mão de obra
  assert.ok(Math.abs(custos.getCustoTotal(receita) - 6.975) < 1e-9)
})

test('custo de produção escala com a quantidade', () => {
  assert.ok(Math.abs(custos.getCustoProducaoReceita(receita, 20) - 13.95) < 1e-9)
  assert.equal(custos.getCustoProducaoReceita(receita, 0), 0)
})

test('lucro por unidade', () => {
  const info = custos.getLucroInfo(receita)
  assert.ok(Math.abs(info.custoUnit - 0.6975) < 1e-9)
  assert.ok(Math.abs(info.valor - (8 - 0.6975)) < 1e-9)
})
