// jsPDF unificado na versão instalada (package.json) e html2canvas
// empacotado: gerar PDF/imagem não depende de CDN nem de internet —
// os dois entram por import dinâmico (chunk sob demanda precacheado
// pelo Service Worker). Também trava os exports mortos removidos.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('useCardapio: jsPDF/html2canvas empacotados, sem CDN', () => {
  const src = ler('src/composables/useCardapio.js')
  assert.ok(!src.includes('cdnjs.cloudflare.com/ajax/libs/jspdf'), 'jsPDF não vem mais do CDN')
  assert.ok(!src.includes('cdnjs.cloudflare.com/ajax/libs/html2canvas'), 'html2canvas não vem mais do CDN')
  assert.ok(src.includes("await import('jspdf')"), 'jsPDF é a versão instalada, sob demanda')
  assert.ok(src.includes("await import('html2canvas')"), 'html2canvas empacotado, sob demanda')
  const pkg = JSON.parse(ler('package.json'))
  assert.ok(pkg.dependencies.jspdf, 'jspdf declarado no package.json')
  assert.ok(pkg.dependencies.html2canvas, 'html2canvas declarado no package.json')
})

test('jsPDF instalado gera PDF (API da versão do package.json)', async () => {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  pdf.setDrawColor(190, 170, 176)
  pdf.setLineWidth(0.2)
  pdf.line(148.5, 4, 148.5, 7.5)
  const buf = pdf.output('arraybuffer')
  assert.ok(buf.byteLength > 0)
  assert.equal(new TextDecoder().decode(buf.slice(0, 4)), '%PDF')
})

test('exports mortos removidos não voltam', () => {
  assert.ok(!ler('src/db.js').includes('adicionarRegistro'))
  assert.ok(!ler('src/modules/restauracao.js').includes('resumoCaderneta'))
  assert.ok(!ler('src/composables/useCardapio.js').includes('getItemConfig'))
  assert.ok(!ler('src/services/googleDriveBackup.js').includes('contaGerenciadorCopiasDrive'))
})
