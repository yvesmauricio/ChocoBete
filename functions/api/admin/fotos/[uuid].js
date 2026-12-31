// /api/admin/fotos/:uuid — fotos dos insumos no Cloudflare R2. Só o app (Bearer ADMIN_TOKEN).
//   PUT    ?v=<foto_v>  corpo = a imagem (webp/jpeg, até 400 KB) → guarda e apaga as versões antigas
//   GET    ?v=<foto_v>                                           → devolve exatamente essa versão
//   GET    ?legado=1                                             → foto no formato antigo (sem versão)
//   DELETE                                                       → apaga todas as versões
//
// A versão faz parte da chave (insumos/<uuid>/<v>). Assim, enquanto a foto nova ainda está subindo,
// o GET dela dá 404 — e o aparelho nunca grava uma foto velha com o número da nova.
// Precisa do bucket R2 ligado ao projeto Pages com o nome de binding "FOTOS".
// Sem o binding responde 501 e o app segue funcionando só com a foto local.
import { json, tokenValido, uuidOk } from '../../../_lib/util.js'
import { CSP_API } from '../../../_lib/csp.js'

const MAX_BYTES = 400_000
const TIPOS = ['image/webp', 'image/jpeg']
const chave = (uuid, v) => `insumos/${uuid}/${v}`
const chaveLegada = (uuid) => `insumos/${uuid}`
const versaoOk = (v) => typeof v === 'string' && /^\d{1,15}$/.test(v)

function validar(request, env, params) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  if (!env.FOTOS) return json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501)
  if (!uuidOk(params.uuid)) return json({ erro: 'Identificador inválido' }, 400)
  return null
}

// Confere os primeiros bytes: o tipo declarado no cabeçalho sozinho não prova nada.
function conteudoConfere(corpo, tipo) {
  const b = new Uint8Array(corpo.slice(0, 12))
  if (tipo === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  const txt = (i, n) => String.fromCharCode(...b.slice(i, i + n))
  return txt(0, 4) === 'RIFF' && txt(8, 4) === 'WEBP'
}

// Todas as chaves de fotos desse insumo (versionadas + a antiga, se existir)
async function chavesDoInsumo(env, uuid) {
  const achadas = []
  let cursor
  do {
    const r = await env.FOTOS.list({ prefix: `insumos/${uuid}/`, cursor })
    achadas.push(...r.objects.map(o => o.key))
    cursor = r.truncated ? r.cursor : undefined
  } while (cursor)
  if (await env.FOTOS.head(chaveLegada(uuid))) achadas.push(chaveLegada(uuid))
  return achadas
}

export async function onRequestPut({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  const v = new URL(request.url).searchParams.get('v')
  if (!versaoOk(v)) return json({ erro: 'Versão inválida' }, 400)
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!TIPOS.includes(tipo)) return json({ erro: 'Formato não aceito (use webp ou jpeg)' }, 415)
  const corpo = await request.arrayBuffer() // não confia em Content-Length
  if (corpo.byteLength === 0 || corpo.byteLength > MAX_BYTES) return json({ erro: 'Foto vazia ou grande demais' }, 413)
  if (!conteudoConfere(corpo, tipo)) return json({ erro: 'O arquivo não é uma imagem válida' }, 415)

  const nova = chave(params.uuid, v)
  await env.FOTOS.put(nova, corpo, { httpMetadata: { contentType: tipo } })
  // Só depois da nova estar guardada é que as antigas saem (nunca fica sem foto no meio)
  const antigas = (await chavesDoInsumo(env, params.uuid)).filter(k => k !== nova)
  if (antigas.length) await env.FOTOS.delete(antigas)
  return json({ ok: true })
}

export async function onRequestGet({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  const q = new URL(request.url).searchParams
  const legado = q.get('legado') === '1'
  if (!legado && !versaoOk(q.get('v'))) return json({ erro: 'Versão inválida' }, 400)
  const obj = await env.FOTOS.get(legado ? chaveLegada(params.uuid) : chave(params.uuid, q.get('v')))
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/webp',
      // versão nunca muda de conteúdo → pode ficar em cache; a antiga (sem versão) não
      'cache-control': legado ? 'private, no-store' : 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': CSP_API,
    },
  })
}

export async function onRequestDelete({ request, env, params }) {
  const erro = validar(request, env, params)
  if (erro) return erro
  const todas = await chavesDoInsumo(env, params.uuid)
  if (todas.length) await env.FOTOS.delete(todas)
  return json({ ok: true })
}
