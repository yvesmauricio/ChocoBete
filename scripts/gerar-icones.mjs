// Gera versões enxutas das fontes "brands" e "regular" do Font Awesome, só com os ícones citados em src/.
// Roda sozinho antes de `npm run dev` e `npm run build`.
// A fonte sólida fica inteira, porque em Ajustes dá pra digitar o ícone de uma categoria.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs'
import subsetFont from 'subset-font'

const raiz = new URL('../', import.meta.url)
const FA = new URL('node_modules/@fortawesome/fontawesome-free/', raiz)
const SAIDA = new URL('src/assets/icones/', raiz)
const ler = (url) => readFileSync(url, 'utf8')

const codigo = readdirSync(new URL('src/', raiz), { recursive: true })
  .filter((f) => /\.(vue|js)$/.test(f))
  .map((f) => ler(new URL('src/' + f.replaceAll('\\', '/'), raiz)))
  .join('\n')
const usados = new Set(codigo.match(/\bfa-[a-z0-9-]+/g))

// Regra de um ícone: ".fa-a, .fa-b { --fa: "\f123"; }"
const REGRA = /((?:\.fa-[a-z0-9-]+\s*,?\s*)+)\{\s*--fa:\s*"((?:\\.|[^"\\])*)";?\s*\}\s*/g
const caractere = (v) => {
  const hex = v.match(/^\\([0-9a-f]+)\s?$/i)
  return hex ? String.fromCodePoint(parseInt(hex[1], 16)) : v.replace(/^\\/, '')
}
const emUso = (seletores) => seletores.match(/fa-[a-z0-9-]+/g).some((n) => usados.has(n))

const caracteres = (css) =>
  [...css.matchAll(REGRA)].filter((m) => emUso(m[1])).map((m) => caractere(m[2])).join('')

mkdirSync(SAIDA, { recursive: true })
for (const [estilo, fonte] of [['brands', 'fa-brands-400'], ['regular', 'fa-regular-400']]) {
  const original = ler(new URL(`css/${estilo}.css`, FA))
  // "regular" usa os mesmos nomes da sólida, que estão em fontawesome.css
  const nomes = estilo === 'brands' ? original : ler(new URL('css/fontawesome.css', FA))
  const enxuta = await subsetFont(readFileSync(new URL(`webfonts/${fonte}.woff2`, FA)), caracteres(nomes), { targetFormat: 'woff2' })
  const css = original
    .replace(REGRA, (regra, seletores) => (emUso(seletores) ? regra : ''))
    .replace(`../webfonts/${fonte}.woff2`, `./${fonte}.woff2`)
  writeFileSync(new URL(`${fonte}.woff2`, SAIDA), enxuta)
  writeFileSync(new URL(`${estilo}.css`, SAIDA), css)
  console.log(`ícones ${estilo}: ${(enxuta.length / 1024).toFixed(1)} KB`)
}
