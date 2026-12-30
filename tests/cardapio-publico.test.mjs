// Cardápio público novo: barra de progresso do mínimo desligada por
// padrão, asset v6 e a frase de ajuda quando a loja liga a barra.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('barra de progresso do mínimo nasce desligada e é configurável', () => {
  assert.match(ler('src/composables/useCardapio.js'), /barra_progresso_minimo: false/)
  assert.match(ler('src/views/TabCardapio.vue'), /Barra de progresso do mínimo/)
  assert.match(ler('src/composables/useCardapio.js'), /BARRA_PROGRESSO_MINIMO = \$\{JSON\.stringify\(config\?\.barra_progresso_minimo === true\)\}/)
})

test('asset público subiu pra v6 mantendo v1-v5 no _headers', () => {
  const headers = ler('public/_headers')
  for (const v of ['v1', 'v2', 'v3', 'v4', 'v5', 'v6']) {
    assert.match(headers, new RegExp(`/cardapio-publico-${v}\\.css`))
    assert.match(headers, new RegExp(`/cardapio-publico-${v}\\.js`))
  }
  assert.match(ler('scripts/gerar-assets-cardapio.mjs'), /cardapio-publico-v6\.css/)
  assert.equal(ler('public/cardapio-publico-v6.js'), ler('src/assets/cardapio-publico.js'))
  assert.equal(ler('public/cardapio-publico-v6.css'), ler('src/assets/cardapio-publico.css'))
})

test('progresso ligado: frase de ajuda com sugestão barata; desligado: some', () => {
  const js = ler('src/assets/cardapio-publico.js')
  const inicio = js.indexOf('function escTexto')
  const fim = js.indexOf('function atualizarResumo()')
  assert.ok(inicio > 0 && fim > inicio)
  const codigo = js.slice(inicio, fim)

  const elementos = {
    'ip-progresso-minimo': { style: {} },
    'ip-prog-fill': { style: {} },
    'ip-prog-texto': { innerHTML: '', textContent: '' },
  }
  const montar = (ligado) => new Function(
    'document', 'fmtBRL', 'subtotaisPorCategoria', 'ITENS', 'MINIMOS', 'BARRA_PROGRESSO_MINIMO',
    `${codigo}; return atualizarProgressoMinimo`,
  )(
    { getElementById: (id) => elementos[id] },
    (v) => 'R$ ' + v.toFixed(2).replace('.', ','),
    () => ({ Trufas: { valor: 21, unidades: 3 } }),
    [{ nome: 'Trufa de brigadeiro', preco: 7, categoria: 'Trufas', sob: false }],
    { Trufas: { valor: 30, unidades: 0 } },
    ligado,
  )
  const pendencia = [{ categoria: 'Trufas', faltaValor: 9, faltaUnidades: 0, atual: { valor: 21, unidades: 3 }, min: { valor: 30, unidades: 0 } }]

  assert.equal(montar(false)(pendencia), false)
  assert.equal(elementos['ip-progresso-minimo'].style.display, 'none')

  assert.equal(montar(true)(pendencia), true)
  assert.equal(elementos['ip-progresso-minimo'].style.display, 'block')
  assert.equal(elementos['ip-prog-fill'].style.width, '70%')
  assert.match(elementos['ip-prog-texto'].innerHTML, /Faltam R\$ 9,00 em <b>Trufas<\/b> pro pedido mínimo — que tal mais 2× Trufa de brigadeiro\?/)

  assert.equal(montar(true)([]), true)
  assert.match(elementos['ip-prog-texto'].textContent, /Pedido mínimo atingido/)
})

test('layout clássico de volta (grade/acordeão/kits) com pele do sistema', () => {
  const css = ler('src/assets/cardapio-publico.css')
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(ler('src/assets/cardapio-publico.js'), /function toggleKits\(\)/)
  assert.match(ler('src/composables/useCardapio.js'), /kit-linha/)
  assert.doesNotMatch(ler('src/composables/useCardapio.js'), /kit-formatos/)
  const tema = ler('public/tema-atelier.css')
  assert.match(tema, /#faf6f2/)
  assert.match(tema, /#9e3b55/)
  assert.match(tema, /'Young Serif'/)
  assert.doesNotMatch(tema, /Cormorant|#d46484|#f4a9bd/)
})

test('Monte seu kit na escala do resto do cardápio', () => {
  const tema = ler('public/tema-atelier.css')
  assert.match(tema, /\.kit-linha \.ip-item-nome \{[^}]*font-size: 15px/)
  assert.match(tema, /\.kit-op \{[^}]*font-size: 15px/)
  assert.match(tema, /\.categoria-titulo-texto \{[^}]*font-size: 26px/)
  assert.doesNotMatch(tema, /\.kit-rod strong \{[^}]*font-size: 26px/)
})
