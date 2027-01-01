// GET/PUT /api/admin/capa — fotos dos cartões da primeira tela (/pedido). Só o app (Bearer ADMIN_TOKEN).
// Guardadas na tabela `cardapios`, linha 'capa' (coluna html com JSON): não precisa de migração.
import { json, tokenValido, lerJson } from '../../_lib/util.js'
import { limparFotos } from '../../_lib/capa.js'
import { TENANT_PADRAO } from '../../_lib/tenant.js'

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
  const fotos = JSON.stringify(limparFotos(b))
  await env.DB.prepare(
    `INSERT INTO cardapios (tenant_id, id, html, atualizado_em) VALUES (?, 'capa', ?, ?)
     ON CONFLICT(id) DO UPDATE SET html=excluded.html, atualizado_em=excluded.atualizado_em`)
    .bind(TENANT_PADRAO, fotos, Date.now()).run()
  return json({ ok: true })
}
