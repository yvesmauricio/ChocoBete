// /api/admin/fotos/:uuid — fotos dos insumos no Cloudflare R2. Só o app (Bearer ADMIN_TOKEN).
//   PUT    corpo = a imagem (webp/jpeg, até 400 KB)  → guarda
//   GET                                              → devolve a imagem
//   DELETE                                           → apaga
// Precisa do bucket R2 ligado ao projeto Pages com o nome de binding "FOTOS".
// Sem o binding responde 501 e o app segue funcionando só com a foto local.
import { json, tokenValido, uuidOk } from '../../../_lib/util.js'

const MAX_BYTES = 400_000
const TIPOS = ['image/webp', 'image/jpeg']
const chave = (uuid) => `insumos/${uuid}`

function validar(request, env, params) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  if (!env.FOTOS) return json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501)
  if (!uuidOk(params.uuid)) return json({ erro: 'Identificador inválido' }, 400)
  return null
}

export async function onRequestPut({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!TIPOS.includes(tipo)) return json({ erro: 'Formato não aceito (use webp ou jpeg)' }, 415)
  const corpo = await request.arrayBuffer() // não confia em Content-Length
  if (corpo.byteLength === 0 || corpo.byteLength > MAX_BYTES) return json({ erro: 'Foto vazia ou grande demais' }, 413)
  await env.FOTOS.put(chave(params.uuid), corpo, { httpMetadata: { contentType: tipo } })
  return json({ ok: true })
}

export async function onRequestGet({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  const obj = await env.FOTOS.get(chave(params.uuid))
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/webp',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

export async function onRequestDelete({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  await env.FOTOS.delete(chave(params.uuid))
  return json({ ok: true })
}
