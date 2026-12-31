// GET/HEAD /api/foto-publica/:hash — imagem do cardápio público guardada no R2.
// Leitura pública de propósito (é a foto que o cliente vê no cardápio), mas SÓ
// do prefixo cardapio-publico/ e só por hash exato: sem listar o bucket e sem
// alcançar as fotos internas de insumos (prefixo insumos/, rota com token).
// A chave é o SHA-256 do conteúdo, então o cache pode ser eterno/immutable.
import { json } from '../../_lib/util.js'
import { CSP_API } from '../../_lib/csp.js'
import { hashOk, chaveFotoPublica } from '../admin/foto-publica/[hash].js'

const CABECALHOS = (tipo) => ({
  'content-type': tipo || 'image/webp',
  'cache-control': 'public, max-age=31536000, immutable',
  'x-content-type-options': 'nosniff',
  'content-security-policy': CSP_API,
})

export async function onRequestHead({ env, params }) {
  if (!env.FOTOS || !hashOk(params.hash)) return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  const obj = await env.FOTOS.head(chaveFotoPublica(params.hash))
  if (!obj) return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  return new Response(null, { headers: CABECALHOS(obj.httpMetadata?.contentType) })
}

export async function onRequestGet({ env, params }) {
  if (!env.FOTOS) return json({ erro: 'Sem foto' }, 404)
  if (!hashOk(params.hash)) return json({ erro: 'Identificador inválido' }, 400)
  const obj = await env.FOTOS.get(chaveFotoPublica(params.hash))
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return new Response(obj.body, { headers: CABECALHOS(obj.httpMetadata?.contentType) })
}
