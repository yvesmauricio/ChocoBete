import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// App somente mobile (decisão de Yves, 2026-12-31): sem layout desktop.
// O cardápio público continua responsivo e fica fora desta trava.
const RAIZ = new URL('../src/', import.meta.url).pathname

function arquivos(dir) {
  return readdirSync(dir).flatMap(nome => {
    const caminho = join(dir, nome)
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho]
  })
}

const doApp = arquivos(RAIZ).filter(f =>
  /\.(vue|css)$/.test(f) && !f.includes('cardapio-publico'))

test('app sem media query de largura desktop (acima da coluna de 430px)', () => {
  for (const arquivo of doApp) {
    const texto = readFileSync(arquivo, 'utf8')
    for (const m of texto.matchAll(/@media[^{]*min-width: ?(\d+)px/g)) {
      assert.ok(Number(m[1]) <= 431,
        `${arquivo}: @media min-width ${m[1]}px é ramo desktop`)
    }
  }
})

test('app sem marcação de colunas/resumo só-desktop', () => {
  for (const arquivo of doApp) {
    const texto = readFileSync(arquivo, 'utf8')
    assert.ok(!/tbl-head|row-cols|etq-sabores-resumo/.test(texto),
      `${arquivo}: marcação desktop morta`)
  }
})

test('coluna mobile única de 430px centralizada', () => {
  const main = readFileSync(join(RAIZ, 'assets/main.css'), 'utf8')
  assert.match(main, /\.shell\{[^}]*max-width: 430px[^}]*margin:0 auto/)
})

test('Repor visível na linha do estoque (não escondido em coluna desktop)', () => {
  const insumos = readFileSync(join(RAIZ, 'views/TabInsumos.vue'), 'utf8')
  assert.match(insumos, /class="est-repor"/)
  assert.ok(!insumos.includes('row-cols'))
})
