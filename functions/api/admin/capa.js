// GET/PUT /api/admin/capa — fotos dos cartões da primeira tela (/pedido).
// Só o app (Bearer do servidor). A lista fica na tabela `cardapios`,
// linha 'capa', mas a FOTO mora no R2 (tenants/1/publico/<hash>): no PUT,
// dataURL que chegar é externalizada e o que se guarda é a URL pública.
// Sem o binding FOTOS, guarda o dataURL como antes (reserva).
import { json, tokenValido, lerJson } from '../../_lib/util.js'
import { limparFotos } from '../../_lib/capa.js'
import { TENANT_PADRAO } from '../../_lib/tenant.js'
import {
  chaveFotoPublicaTenant, conteudoFotoConfere, sha256Hex,
} from '../../_lib/fotos.js'

const RE_DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

async function externalizar(env, foto) {
  const m = RE_DATA_URL.exec(foto)
  if (!m || !env.FOTOS) return foto
  try {
    const binario = atob(m[2])
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    if (!conteudoFotoConfere(bytes.buffer, m[1])) return foto
    const hash = await sha256Hex(bytes)
    const chave = chaveFotoPublicaTenant(TENANT_PADRAO, hash)
    if (!(await env.FOTOS.head(chave))) {
      await env.FOTOS.put(chave, bytes, { httpMetadata: { contentType: m[1] } })
    }
    return `/api/foto-publica/${TENANT_PADRAO}/${hash}`
  } catch {
    return foto // reserva: capa nunca quebra por causa do R2
  }
}

export async function onRequestGet({ request, env }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  const row = await env.DB.prepare("SELECT html FROM cardapios WHERE tenant_id = ? AND id = 'capa'").bind(TENANT_PADRAO).first()
  let fotos = {}
  try { fotos = JSON.parse(row?.html || '{}') } catch { /* volta ao padrão */ }
  return json(limparFotos(fotos))
}

export async function onRequestPut({ request, env }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  let b
  try { b = await lerJson(request, 600_000) } catch { return json({ erro: 'Fotos grandes demais' }, 400) }
  const limpas = limparFotos(b)
  const fotos = JSON.stringify({
    diaadia: await Promise.all(limpas.diaadia.map(f => externalizar(env, f))),
    festa: await Promise.all(limpas.festa.map(f => externalizar(env, f))),
  })
  await env.DB.prepare(
    `INSERT INTO cardapios (tenant_id, id, html, atualizado_em) VALUES (?, 'capa', ?, ?)
     ON CONFLICT(id) DO UPDATE SET html=excluded.html, atualizado_em=excluded.atualizado_em`)
    .bind(TENANT_PADRAO, fotos, Date.now()).run()
  return json({ ok: true })
}
