// PIN do Admin é trava LOCAL do aparelho (etapa 4): cada aparelho tem o
// seu, hash nunca viaja em backup/fila/snapshot e importar backup antigo
// não troca nem apaga o PIN daqui.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { db, exportarDados, importarDados, CONFIG_CHAVES_DO_APARELHO } from '../src/db.js'
import { definirPin, removerPin, verificarPin, temPin, salvarAparelho, carregarAparelho } from '../src/store/aparelho.js'

beforeEach(async () => {
  await db.open()
  for (const t of db.tables) await t.clear()
})

test('criar PIN, virar Vendedor e voltar: o PIN deste aparelho confere', async () => {
  await salvarAparelho({ nome: 'Celular do Yves', papel: 'admin' })
  await definirPin('1234')
  await salvarAparelho({ nome: 'Celular do Yves', papel: 'vendedor' })
  assert.equal((await carregarAparelho()).papel, 'vendedor')
  assert.equal(await temPin(), true)
  assert.equal(await verificarPin('1234'), true)
  assert.equal(await verificarPin('9999'), false)
})

test('PIN não entra em backup nem na fila de operações', async () => {
  await definirPin('1234')
  assert.ok(CONFIG_CHAVES_DO_APARELHO.includes('admin_pin'))
  const backup = await exportarDados()
  assert.ok(!backup.config.some(c => c.chave === 'admin_pin'), 'hash do PIN vazou pro backup')
  assert.equal(await db.fila_operacoes.count(), 0, 'PIN gerou operação para o servidor')
})

test('importar backup antigo com outro PIN não troca o PIN local', async () => {
  await definirPin('1234')
  await importarDados({
    produtos: [{ uuid: 'p1', nome: 'Cacau' }],
    config: [{ chave: 'admin_pin', valor: { v: 2, salt: 'x', iter: 150000, hash: 'outro' } }],
  })
  assert.equal(await verificarPin('1234'), true)
  assert.equal((await db.produtos.get('p1')).nome, 'Cacau')
})

test('remover PIN é local e destrava só este aparelho', async () => {
  await definirPin('1234')
  await removerPin()
  assert.equal(await temPin(), false)
  assert.equal(await verificarPin('1234'), true) // sem PIN, não trava
  assert.ok(!(await exportarDados()).config.some(c => c.chave === 'admin_pin'))
})
