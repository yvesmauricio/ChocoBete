// Serve o cardápio publicado. Se ainda não há versão no D1, cai no arquivo estático de hoje
// (por isso dá para ligar/desligar sem risco).
//
// Página nova já referencia o CSS consolidado (/cardapio-publico-v8.css) e
// não precisa de tema. Página antiga já publicada (asset v7 ou anterior, ou
// HTML com <style> embutido) recebe o <link> de /tema-atelier.css — arquivo
// gerado do mesmo CSS consolidado + camada legada — pra ficar com a cara
// atual sem republicar. O <link> entra DEPOIS do <style> inline e prevalece.
const LINK_TEMA = '<link rel="stylesheet" href="/tema-atelier.css">'

export function injetarTema(html) {
  if (html.includes('/tema-atelier.css') || html.includes('/cardapio-publico-v8.css')) return html
  const i = html.lastIndexOf('</head>')
  if (i === -1) return html
  return html.slice(0, i) + LINK_TEMA + '\n' + html.slice(i)
}

export async function servirCardapio(id, { env, next }) {
  let row = null
  try { row = await env.DB.prepare('SELECT html FROM cardapios WHERE id = ?').bind(id).first() } catch { /* D1 fora do ar: usa o estático */ }
  if (!row?.html) return next()
  return new Response(injetarTema(row.html), { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache, must-revalidate',   // mesma regra do seu _headers atual
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
  } })
}
