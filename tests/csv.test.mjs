import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectarDelimitadorCsv, dividirLinhaCsv, processarCsv, normalizar, getMesRef } from '../src/utils.js'

test('detecta delimitador do extrato', () => {
  assert.equal(detectarDelimitadorCsv('Data;Valor;Descricao'), ';')
  assert.equal(detectarDelimitadorCsv('Data,Valor,Descricao'), ',')
})

test('divide linha respeitando aspas', () => {
  assert.deepEqual(dividirLinhaCsv('01/12;"Pix; recebido";7,00', ';'), ['01/12', 'Pix; recebido', '7,00'])
})

test('processa CSV com cabeçalho', () => {
  const linhas = processarCsv('Data;Valor\n01/12/2026;7,00\n02/12/2026;14,00')
  assert.equal(linhas.length, 2)
  assert.equal(linhas[0].Valor, '7,00')
})

test('normalizar e mês de referência', () => {
  assert.equal(normalizar('Açúcar Mascavo'), 'acucar mascavo')
  assert.equal(getMesRef('2026-12-30'), '12/2026')
})
