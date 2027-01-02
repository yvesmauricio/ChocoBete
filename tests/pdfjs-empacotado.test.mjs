// pdf.js da importação de extrato empacotado (pdfjs-dist do
// package.json): ler PDF não depende de CDN nem de internet — lib e
// worker entram por import dinâmico (chunk sob demanda) e o worker
// .mjs está no precache do Service Worker (globPatterns do Vite).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('pdfService: pdf.js empacotado com worker local, sem CDN', () => {
  const src = ler('src/services/pdfService.js')
  assert.ok(!src.includes('cdnjs.cloudflare.com'), 'pdf.js não vem mais do CDN')
  assert.ok(!src.includes('navigator.onLine'), 'sem trava de conexão pra carregar o leitor')
  assert.ok(src.includes("import('pdfjs-dist')"), 'pdf.js é a versão instalada, sob demanda')
  assert.ok(src.includes("import('pdfjs-dist/build/pdf.worker.min.mjs?url')"),
    'worker do pdf.js empacotado como asset local')
  const pkg = JSON.parse(ler('package.json'))
  assert.ok(pkg.dependencies['pdfjs-dist'], 'pdfjs-dist declarado no package.json')
  // Sem mjs no glob, o worker ficaria fora do precache e o offline quebraria.
  assert.ok(ler('vite.config.js').includes('js,mjs,css'), 'precache inclui .mjs (worker do pdf.js)')
})

test('pdf.js instalado extrai texto de um PDF (API da versão do package.json)', async () => {
  const { jsPDF } = await import('jspdf')
  const gerado = new jsPDF()
  gerado.text('Extrato teste 123', 10, 10)
  const dados = new Uint8Array(gerado.output('arraybuffer'))

  const pdfjsLib = await import('pdfjs-dist')
  const pdf = await pdfjsLib.getDocument({ data: dados }).promise
  try {
    assert.equal(pdf.numPages, 1)
    const page = await pdf.getPage(1)
    const content = await page.getTextContent()
    assert.match(content.items.map(item => item.str).join(' '), /Extrato teste 123/)
  } finally {
    await pdf.destroy()
  }
})
