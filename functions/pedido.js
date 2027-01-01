// Primeira tela (/pedido): o arquivo estático, com as fotos escolhidas no app (se houver).
import { limparFotos, aplicarFotos } from './_lib/capa.js'
import { CSP_CAPA } from './_lib/csp.js'
import { TENANT_PADRAO } from './_lib/tenant.js'

export async function onRequestGet({ request, env, next }) {
  let fotos = null
  try {
    const row = await env.DB.prepare("SELECT html FROM cardapios WHERE tenant_id = ? AND id = 'capa'").bind(TENANT_PADRAO).first()
    if (row?.html) fotos = limparFotos(JSON.parse(row.html))
  } catch { /* D1 fora do ar: usa a página como está */ }

  // Sem cabeçalhos condicionais, para o arquivo vir inteiro (e não um 304 antigo)
  const headers = new Headers(request.headers)
  headers.delete('if-none-match')
  headers.delete('if-modified-since')
  const resp = await next(new Request(request, { headers }))
  if (!resp.ok) return resp

  const html = await resp.text()
  return new Response(fotos ? aplicarFotos(html, fotos) : html, { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache, must-revalidate',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    // _headers não vale pra resposta de Function: a CSP vai aqui, na mão
    // (a regra /pedido do _headers cobre só o arquivo estático).
    'content-security-policy': CSP_CAPA,
  } })
}
