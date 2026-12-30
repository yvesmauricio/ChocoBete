import { test } from 'node:test'
import assert from 'node:assert/strict'
import { montarPayloadPix, pixCampo, mascararChavePix } from '../src/services/pixService.js'

test('payload Pix tem estrutura BR Code e CRC válido', () => {
  const p = montarPayloadPix({ chave: 'loja@exemplo.com', nome: 'ChocoBete', cidade: 'São Paulo', valor: 19.9 })
  assert.ok(p.startsWith('000201'))
  assert.ok(p.includes('BR.GOV.BCB.PIX'))
  assert.ok(p.includes('5303986')) // moeda BRL
  assert.ok(p.includes('540519.90')) // valor
  assert.ok(p.includes('5802BR'))
  assert.match(p.slice(-8), /^6304[0-9A-F]{4}$/)
})

test('sem valor, QR fica aberto; sem chave, vazio', () => {
  const p = montarPayloadPix({ chave: 'loja@exemplo.com', nome: 'Loja', cidade: 'BR' })
  assert.ok(!p.includes('5405'))
  assert.equal(montarPayloadPix({ chave: '' }), '')
})

test('campo TLV e máscara da chave', () => {
  assert.equal(pixCampo('59', 'LOJA'), '5904LOJA')
  assert.ok(!mascararChavePix('loja@exemplo.com').includes('loja@'))
})
