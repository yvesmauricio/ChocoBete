import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodificarDataUrl, hashConteudo, substituirImagens } from '../src/services/fotosCardapioR2.js'

// PNG 1x1 transparente
const PNG_1X1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII='

test('decodifica data-URL de imagem e recusa o resto', () => {
  const d = decodificarDataUrl(PNG_1X1)
  assert.equal(d.tipo, 'image/png')
  assert.equal(d.bytes[0], 0x89) // magic bytes do PNG
  assert.equal(decodificarDataUrl('https://exemplo.com/foto.png'), null)
  assert.equal(decodificarDataUrl('data:text/html;base64,PHNjcmlwdD4='), null)
  assert.equal(decodificarDataUrl(''), null)
})

test('hash do conteúdo é SHA-256 hex de 64 caracteres e estável', async () => {
  const { bytes } = decodificarDataUrl(PNG_1X1)
  const h1 = await hashConteudo(bytes)
  const h2 = await hashConteudo(bytes)
  assert.match(h1, /^[0-9a-f]{64}$/)
  assert.equal(h1, h2)
})

test('substitui só as imagens com URL; sem URL fica em base64 (reserva)', () => {
  const outra = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  const html = `<img src="${PNG_1X1}"><img src="${outra}"><img src="${PNG_1X1}">`
  const saida = substituirImagens(html, new Map([[PNG_1X1, '/api/foto-publica/abc']]))
  assert.equal(saida, `<img src="/api/foto-publica/abc"><img src="${outra}"><img src="/api/foto-publica/abc">`)
})
