// CSP por rota: trava presença no _headers (arquivo estático) e nas
// Functions que servem HTML/API (onde o _headers não vale), e impede o
// _headers e functions/_lib/csp.js de divergirem em silêncio.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CSP_APP, CSP_SW, CSP_CARDAPIO, CSP_CAPA, CSP_PRIVACIDADE, CSP_OFFLINE, CSP_API } from '../functions/_lib/csp.js'
import { servirCardapio } from '../functions/_lib/servir.js'
import { onRequestGet as capaGet } from '../functions/pedido.js'
import { json } from '../functions/_lib/util.js'
import { onRequestGet as fotoGet, onRequestHead as fotoHead } from '../functions/api/foto-publica/[hash].js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// _headers → { rota: { 'content-security-policy': valor, ... } }
function regrasHeaders() {
  const regras = {}
  let rota = null
  for (const linha of ler('public/_headers').split('\n')) {
    if (!linha.trim() || linha.startsWith('#')) continue
    if (!linha.startsWith(' ')) { rota = linha.trim(); regras[rota] ??= {} }
    else if (rota) {
      const i = linha.indexOf(':')
      regras[rota][linha.slice(0, i).trim().toLowerCase()] = linha.slice(i + 1).trim()
    }
  }
  return regras
}

const diretivas = (csp) => Object.fromEntries(
  csp.split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const [nome, ...fontes] = s.split(/\s+/)
    return [nome, fontes]
  }))

test('_headers: cada rota HTML tem exatamente a CSP de functions/_lib/csp.js', () => {
  const r = regrasHeaders()
  const esperado = {
    '/': CSP_APP, '/index.html': CSP_APP, '/sw.js': CSP_SW,
    '/pedido': CSP_CAPA, '/pedido.html': CSP_CAPA,
    '/pedido-diaadia': CSP_CARDAPIO, '/pedido-diaadia.html': CSP_CARDAPIO,
    '/pedido-festa': CSP_CARDAPIO, '/pedido-festa.html': CSP_CARDAPIO,
    '/privacidade': CSP_PRIVACIDADE, '/privacidade.html': CSP_PRIVACIDADE,
    '/offline.html': CSP_OFFLINE,
  }
  for (const [rota, csp] of Object.entries(esperado)) {
    assert.equal(r[rota]?.['content-security-policy'], csp, `CSP divergente ou ausente em ${rota}`)
  }
  // Sem CSP na regra /*: ela valeria também pros assets e brigaria com
  // as CSPs específicas (duplicidade de cabeçalho em regra sobreposta).
  assert.equal(r['/*']?.['content-security-policy'], undefined)
})

test('toda CSP fecha o básico: default/object none, base, form e frame-ancestors', () => {
  for (const csp of [CSP_APP, CSP_SW, CSP_CARDAPIO, CSP_CAPA, CSP_PRIVACIDADE, CSP_OFFLINE, CSP_API]) {
    const d = diretivas(csp)
    assert.deepEqual(d['default-src'], ["'none'"], csp)
    assert.ok(d['base-uri']?.length, csp)
    assert.ok(d['form-action']?.length, csp)
    assert.ok(d['frame-ancestors']?.length, csp)
    if (csp !== CSP_API) assert.deepEqual(d['object-src'], ["'none'"], csp)
  }
})

test('app: origens reais liberadas (Drive/GIS, fontes, fotos; sem CDN)', () => {
  const d = diretivas(CSP_APP)
  assert.ok(d['script-src'].includes('https://accounts.google.com'), 'script-src sem GIS')
  // pdf.js/jsPDF/html2canvas empacotados: nenhum script/worker de CDN.
  assert.ok(!CSP_APP.includes('cdnjs.cloudflare.com'), 'CSP do app não libera mais cdnjs')
  // unsafe-eval/inline são dívida conhecida (QR via new Function, balcão
  // srcdoc) — se um dia saírem, este teste deve ser atualizado junto.
  assert.ok(d['script-src'].includes("'unsafe-eval'"))
  assert.ok(d['script-src'].includes("'unsafe-inline'"))
  for (const origem of ['https://www.googleapis.com', 'https://accounts.google.com',
    'https://chocobete.pages.dev', 'data:', 'blob:']) {
    assert.ok(d['connect-src'].includes(origem), `connect-src sem ${origem}`)
  }
  assert.ok(d['img-src'].includes('data:') && d['img-src'].includes('blob:'))
  assert.ok(d['style-src'].includes('https://fonts.googleapis.com'))
  assert.ok(d['font-src'].includes('https://fonts.gstatic.com'))
  assert.ok(d['worker-src'].includes("'self'"))
  assert.ok(d['frame-src'].includes('https://accounts.google.com'))
  assert.ok(!d['connect-src'].includes('https://api.github.com'), 'publicação pelo GitHub removida: CSP não libera mais')
  // Nada de curinga: origem nova entra nomeada, com dono no código.
  assert.ok(!CSP_APP.includes('*') && !CSP_APP.includes('https:;') && !CSP_APP.endsWith('https:'))
})

test('SW: connect-src cobre o runtime caching (fontes; sem cdnjs)', () => {
  const d = diretivas(CSP_SW)
  for (const origem of ["'self'", 'https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
    assert.ok(d['connect-src'].includes(origem), `connect-src do SW sem ${origem}`)
  }
  assert.ok(!CSP_SW.includes('cdnjs.cloudflare.com'), 'CSP do SW não libera mais cdnjs')
})

test('páginas públicas: sem eval, sem origem externa além das fontes', () => {
  for (const csp of [CSP_CARDAPIO, CSP_CAPA, CSP_PRIVACIDADE, CSP_OFFLINE]) {
    assert.ok(!csp.includes('unsafe-eval'), csp)
    const externas = [...csp.matchAll(/https:\/\/[a-z0-9.-]+/g)].map(m => m[0])
    assert.ok(externas.every(o => o === 'https://fonts.googleapis.com' || o === 'https://fonts.gstatic.com'),
      `origem externa inesperada: ${externas}`)
  }
  const cardapio = diretivas(CSP_CARDAPIO)
  assert.ok(cardapio['img-src'].includes('data:'))        // foto base64 de reserva
  assert.deepEqual(cardapio['connect-src'], ["'self'"])   // POST /api/pedido
  assert.ok(diretivas(CSP_CAPA)['img-src'].includes('data:')) // fotos da capa em base64
  // Privacidade não tem script nenhum: nem 'self', nem inline.
  assert.equal(diretivas(CSP_PRIVACIDADE)['script-src'], undefined)
})

const envComHtml = (html) => ({
  DB: { prepare: () => ({ bind: () => ({ first: async () => ({ html }) }), first: async () => ({ html }) }) },
})
const envSemHtml = { DB: { prepare: () => ({ bind: () => ({ first: async () => null }), first: async () => null }) } }

test('Function do cardápio (D1) manda a CSP na resposta', async () => {
  const resp = await servirCardapio('diaadia', {
    env: envComHtml('<html><head></head><body>x</body></html>'),
    next: async () => { throw new Error('não devia cair no estático') },
  })
  assert.equal(resp.headers.get('content-security-policy'), CSP_CARDAPIO)
})

test('Function do cardápio (fallback estático) garante a CSP mesmo sem _headers', async () => {
  const semCsp = await servirCardapio('festa', {
    env: envSemHtml,
    next: async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
  })
  assert.equal(semCsp.headers.get('content-security-policy'), CSP_CARDAPIO)
  assert.equal(await semCsp.text(), '<html></html>')

  const comCsp = await servirCardapio('festa', {
    env: envSemHtml,
    next: async () => new Response('<html></html>', { headers: { 'content-security-policy': CSP_CARDAPIO } }),
  })
  assert.equal(comCsp.headers.get('content-security-policy'), CSP_CARDAPIO)
})

test('Function da capa (/pedido) manda a CSP na resposta', async () => {
  const resp = await capaGet({
    request: new Request('https://chocobete.pages.dev/pedido'),
    env: envSemHtml,
    next: async () => new Response('<html><body>capa</body></html>', { headers: { 'content-type': 'text/html' } }),
  })
  assert.equal(resp.headers.get('content-security-policy'), CSP_CAPA)
  assert.match(await resp.text(), /capa/)
})

test('API: json() e foto pública levam a CSP de API (sandbox)', async () => {
  assert.equal(json({ ok: true }).headers.get('content-security-policy'), CSP_API)
  assert.ok(CSP_API.includes('sandbox'))

  const hash = 'a'.repeat(64)
  const env = { FOTOS: { get: async () => ({ body: 'x', httpMetadata: { contentType: 'image/webp' } }) } }
  const foto = await fotoGet({ env, params: { hash } })
  assert.equal(foto.headers.get('content-security-policy'), CSP_API)

  const head404 = await fotoHead({ env: {}, params: { hash } })
  assert.equal(head404.status, 404)
  assert.equal(head404.headers.get('content-security-policy'), CSP_API)
})
