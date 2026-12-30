import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseValorBr, parseMoney, arredondar, arredondarCima, R$, casasEstoque, casasReceita } from '../src/utils.js'

test('parseValorBr lê formato brasileiro', () => {
  assert.equal(parseValorBr('R$ 1.234,56'), 1234.56)
  assert.equal(parseValorBr('-1.234,56'), -1234.56)
  assert.equal(parseValorBr('7,00'), 7)
  assert.equal(parseValorBr(''), 0)
  assert.equal(parseValorBr(42.5), 42.5)
})

test('parseMoney é modo bancário (centavos)', () => {
  assert.equal(parseMoney('123456'), 1234.56)
  assert.equal(parseMoney(''), 0)
})

test('arredondamentos de custo', () => {
  assert.equal(arredondar(2.675, 2), 2.68)
  assert.equal(arredondarCima(0.3333), 0.34)
  assert.equal(arredondarCima(0.34), 0.34)
})

test('R$ formata pt-BR', () => {
  assert.equal(R$(7), '7,00')
  assert.equal(R$(1234.5), '1.234,50')
})

test('casas decimais por unidade', () => {
  assert.equal(casasEstoque('kg'), 2)
  assert.equal(casasEstoque('g'), 0)
  assert.equal(casasReceita('g'), 0)
  assert.equal(casasReceita('un'), 2)
})
