// Trava de uniformidade visual: impede o CSS de voltar a se espalhar.
// Roda com `npm run check:estilo`. Falha se encontrar, fora de
// src/assets/tokens.css:
//   1. hex igual ao valor de um token (use var(--token));
//   2. font-size literal em px/rem (use a escala --fs-*);
//   3. border-radius literal em px (use --r-*);
//   4. var(--token, fallback) para token global (fallback é código morto).
// Cores realmente únicas (gráfico, categoria, impressão) podem ficar,
// mas prefira criar um token em tokens.css com nome e motivo.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const RAIZ = new URL('..', import.meta.url).pathname
const tokensCss = readFileSync(join(RAIZ, 'src/assets/tokens.css'), 'utf8')
const tokens = new Map()
for (const m of tokensCss.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
  tokens.set(m[2].toLowerCase(), m[1])
}
const nomesTokens = new Set([...tokensCss.matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]))

function arquivos(dir) {
  const out = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...arquivos(p))
    else if (/\.(vue|css)$/.test(nome)) out.push(p)
  }
  return out
}

const problemas = []
for (const file of arquivos(join(RAIZ, 'src'))) {
  if (file.endsWith('tokens.css') || file.includes('/icones/') || file.endsWith('cardapio-publico.css') || file.endsWith('cardapio-legado.css')) continue // página pública tem escala própria (não usa tokens do app)
  let text = readFileSync(file, 'utf8')
  if (file.endsWith('.vue')) {
    text = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n')
  }
  const rel = relative(RAIZ, file)
  for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const token = tokens.get(m[0].toLowerCase())
    if (token) problemas.push(`${rel}: ${m[0]} é o valor de var(${token}) — use o token`)
  }
  for (const m of text.matchAll(/font-size:\s*([\d.]+)(px|rem)\b/g)) {
    const px = m[2] === 'rem' ? parseFloat(m[1]) * 16 : parseFloat(m[1])
    if (px < 8) continue // miniatura de mapa de etiquetas, não é texto de leitura
    problemas.push(`${rel}: "${m[0]}" fora da escala — use var(--fs-*)`)
  }
  for (const m of text.matchAll(/border-radius:\s*[^;}\n]*\dpx/g)) {
    problemas.push(`${rel}: "${m[0].trim()}" fora da escala — use var(--r-*)`)
  }
  for (const m of text.matchAll(/var\((--[a-z0-9-]+),/g)) {
    if (nomesTokens.has(m[1])) problemas.push(`${rel}: var(${m[1]}, ...) com fallback desnecessário`)
  }
}

if (problemas.length) {
  console.error(`check:estilo — ${problemas.length} problema(s):\n` + problemas.join('\n'))
  process.exit(1)
}
console.log('check:estilo — ok, nenhum valor fora dos tokens')
