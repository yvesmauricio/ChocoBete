import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ehErroDeChunk } from '../src/services/erros.js'

test('ehErroDeChunk reconhece as mensagens dos navegadores', () => {
  assert.equal(ehErroDeChunk('Failed to fetch dynamically imported module: https://exemplo/assets/TabFinanceiro-abc.js'), true)
  assert.equal(ehErroDeChunk('error loading dynamically imported module'), true)
  assert.equal(ehErroDeChunk('Importing a module script failed.'), true)
  assert.equal(ehErroDeChunk(new Error('ChunkLoadError: Loading chunk 42 failed.')), true)
})

test('ehErroDeChunk não confunde com erro comum', () => {
  assert.equal(ehErroDeChunk('Cannot read properties of undefined'), false)
  assert.equal(ehErroDeChunk('Network request failed'), false)
  assert.equal(ehErroDeChunk(''), false)
  assert.equal(ehErroDeChunk(null), false)
  assert.equal(ehErroDeChunk(undefined), false)
})
