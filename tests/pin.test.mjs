// PIN do Admin: criar no Admin, trocar o aparelho pra Vendedor e voltar
// digitando o mesmo PIN — e o sync nunca regredir o PIN recém-criado pra
// cópia antiga do Drive (causa do "PIN inválido" relatado em 2026-12-30).
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { db, exportarDados } from '../src/db.js'
import { definirPin, removerPin, verificarPin, temPin, salvarAparelho, carregarAparelho } from '../src/store/aparelho.js'
import { mesclar } from '../src/services/merge.js'

beforeEach(async () => {
  await db.open()
  for (const t of db.tables) await t.clear()
})

const snapComPin = (valor) => ({ config: valor === undefined ? [] : [{ chave: 'admin_pin', valor }] })
const pinDoMerge = (r) => r.dados.config.find(c => c.chave === 'admin_pin')?.valor

test('criar PIN, virar Vendedor e voltar: o mesmo PIN confere', async () => {
  await salvarAparelho({ nome: 'Celular do Yves', papel: 'admin' })
  await definirPin('1234')
  await salvarAparelho({ nome: 'Celular do Yves', papel: 'vendedor' })
  assert.equal((await carregarAparelho()).papel, 'vendedor')
  assert.equal(await temPin(), true)
  assert.equal(await verificarPin('1234'), true)
  assert.equal(await verificarPin('9999'), false)
})

test('sync sem base não regride o PIN novo pra cópia antiga do Drive', async () => {
  await definirPin('1234')
  const local = await exportarDados()
  const pinNovo = local.config.find(c => c.chave === 'admin_pin').valor
  assert.ok(pinNovo.atualizadoEm > 0, 'PIN gravado sem carimbo')
  // Drive com PIN antigo (sem carimbo) e desempate genérico preferindo o
  // remoto: era exatamente aqui que o PIN novo era substituído pelo velho.
  const remoto = snapComPin({ v: 2, salt: 'velho', iter: 150000, hash: 'hashvelho' })
  const r = mesclar({ base: null, local, remote: remoto, preferirLocal: false })
  assert.deepEqual(pinDoMerge(r), pinNovo)
})

test('PIN mais novo do outro aparelho vence o antigo daqui, inteiro', async () => {
  const antigo = { v: 2, salt: 'a', iter: 150000, hash: 'ha', atualizadoEm: 1000 }
  const novo = { v: 2, salt: 'b', iter: 150000, hash: 'hb', atualizadoEm: 2000 }
  const r = mesclar({ base: null, local: snapComPin(antigo), remote: snapComPin(novo), preferirLocal: true })
  assert.deepEqual(pinDoMerge(r), novo) // sal+hash do mesmo lado, nunca misturados
})

test('remoção com carimbo vence PIN antigo; PIN recriado depois vence a remoção', async () => {
  await definirPin('1234')
  await removerPin()
  assert.equal(await temPin(), false)
  assert.equal(await verificarPin('1234'), true) // sem PIN, não trava
  const lapide = (await exportarDados()).config.find(c => c.chave === 'admin_pin').valor
  const pinAntigo = { v: 2, salt: 'a', iter: 150000, hash: 'ha', atualizadoEm: lapide.atualizadoEm - 1000 }
  let r = mesclar({ base: null, local: snapComPin(lapide), remote: snapComPin(pinAntigo), preferirLocal: false })
  assert.deepEqual(pinDoMerge(r), lapide)
  const pinRecriado = { ...pinAntigo, atualizadoEm: lapide.atualizadoEm + 1000 }
  r = mesclar({ base: null, local: snapComPin(lapide), remote: snapComPin(pinRecriado), preferirLocal: true })
  assert.deepEqual(pinDoMerge(r), pinRecriado)
})

test('só um lado mudou em relação à base: vale esse lado', () => {
  const base = { v: 2, salt: 'a', iter: 150000, hash: 'ha' } // antigo, sem carimbo
  const novo = { v: 2, salt: 'b', iter: 150000, hash: 'hb', atualizadoEm: 2000 }
  const r = mesclar({ base: snapComPin(base), local: snapComPin(novo), remote: snapComPin(base), preferirLocal: false })
  assert.deepEqual(pinDoMerge(r), novo)
})
