// Serve o cardápio publicado no D1 (único caminho de publicação). Se ainda
// não há versão no D1, cai no arquivo estático que acompanha o deploy.
//
// Página nova já referencia o CSS consolidado (/cardapio-publico-v11.css) e
// não precisa de tema. Página antiga já publicada (asset v7 ou anterior, ou
// HTML com <style> embutido) recebe o <link> de /tema-atelier.css — arquivo
// gerado do mesmo CSS consolidado + camada legada — pra ficar com a cara
// atual sem republicar. O <link> entra DEPOIS do <style> inline e prevalece.
import { CSP_CARDAPIO } from './csp.js'
import { TENANT_PADRAO } from './tenant.js'

const LINK_TEMA = '<link rel="stylesheet" href="/tema-atelier.css">'

export function injetarTema(html) {
  if (html.includes('/tema-atelier.css') || /\/cardapio-publico-v\d+\.css/.test(html)) return html
  const i = html.lastIndexOf('</head>')
  if (i === -1) return html
  return html.slice(0, i) + LINK_TEMA + '\n' + html.slice(i)
}

export async function servirCardapio(id, { env, next }) {
  let row = null
  try { row = await env.DB.prepare('SELECT html FROM cardapios WHERE tenant_id = ? AND id = ?').bind(TENANT_PADRAO, id).first() } catch { /* D1 fora do ar: usa o estático */ }
  // _headers não vale pra resposta de Function: a CSP vai aqui, na mão.
  // No fallback (next) o arquivo estático já traz a CSP do _headers, mas
  // garantimos mesmo assim — se um dia a regra sair de lá, a página do
  // cliente não fica sem proteção em silêncio.
  if (!row?.html) {
    const resp = await next()
    if (resp.headers.has('content-security-policy')) return resp
    const headers = new Headers(resp.headers)
    headers.set('content-security-policy', CSP_CARDAPIO)
    return new Response(resp.body, { status: resp.status, headers })
  }
  return new Response(injetarTema(row.html), { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache, must-revalidate',   // mesma regra do seu _headers atual
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': CSP_CARDAPIO,
  } })
}
