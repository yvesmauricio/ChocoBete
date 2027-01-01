// /api/admin/fotos/:uuid — fotos dos insumos no R2, na pasta da loja.
//   PUT    ?v=<foto_v>  corpo = imagem (webp/jpeg/png, até 2 MB)
//   GET    ?v=<foto_v>  devolve exatamente essa versão
//   GET    ?legado=1    foto antiga sem versão (só loja nº 1)
//   DELETE              apaga todas as versões da loja
//
// Autenticação: sessão da loja (Admin ou vendedor — a Bete vê a foto do
// insumo sem nenhum dado de custo) ou, no aparelho sem login do sync, o
// token do servidor, que vale pela loja nº 1. O tenant vem da sessão,
// nunca da URL: chave tenants/<tenant>/insumos/<uuid>/<v>. Foto gravada
// antes do tenant (insumos/<uuid>/<v>) continua legível só pela loja nº 1.
// A versão na chave faz GET da foto nova dar 404 enquanto ela sobe —
// nenhum aparelho grava foto velha com o número da nova.
// Sem o binding FOTOS responde 501 e o app segue só com a foto local.
import { json, tokenValido, uuidOk } from '../../../_lib/util.js'
import { CSP_API } from '../../../_lib/csp.js'
import { autenticarAcesso } from '../../../_lib/auth.js'
import { TENANT_PADRAO } from '../../../_lib/tenant.js'
import {
  MAX_BYTES_FOTO, TIPOS_FOTO, conteudoFotoConfere,
  chaveInsumoTenant, chaveInsumoLegada,
} from '../../../_lib/fotos.js'

const versaoOk = (v) => typeof v === 'string' && /^\d{1,15}$/.test(v)

async function validar(request, env, params) {
  const sessao = await autenticarAcesso(env, request).catch(() => null)
  const tenantId = sessao?.tenant_id
    || (tokenValido(request, env) ? TENANT_PADRAO : null)
  if (!tenantId) return { erro: json({ erro: 'Não autorizado' }, 401) }
  if (!env.FOTOS) {
    return { erro: json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501) }
  }
  if (!uuidOk(params.uuid)) return { erro: json({ erro: 'Identificador inválido' }, 400) }
  return { tenantId: String(tenantId) }
}

// Chaves desse insumo NESTA loja (versionadas + legadas, se for a nº 1)
async function chavesDoInsumo(env, tenantId, uuid) {
  const achadas = []
  const prefixos = [`tenants/${tenantId}/insumos/${uuid}/`]
  if (tenantId === TENANT_PADRAO) prefixos.push(`insumos/${uuid}/`)
  for (const prefix of prefixos) {
    let cursor
    do {
      const r = await env.FOTOS.list({ prefix, cursor })
      achadas.push(...r.objects.map(o => o.key))
      cursor = r.truncated ? r.cursor : undefined
    } while (cursor)
  }
  if (tenantId === TENANT_PADRAO && await env.FOTOS.head(chaveInsumoLegada(uuid))) {
    achadas.push(chaveInsumoLegada(uuid))
  }
  return achadas
}

export async function onRequestPut({ request, env, params }) {
  const { tenantId, erro } = await validar(request, env, params)
  if (erro) return erro
  const v = new URL(request.url).searchParams.get('v')
  if (!versaoOk(v)) return json({ erro: 'Versão inválida' }, 400)
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!TIPOS_FOTO.includes(tipo)) {
    return json({ erro: 'Formato não aceito (use webp, jpeg ou png)' }, 415)
  }
  const corpo = await request.arrayBuffer() // não confia em Content-Length
  if (corpo.byteLength === 0 || corpo.byteLength > MAX_BYTES_FOTO) {
    return json({ erro: 'Foto vazia ou grande demais' }, 413)
  }
  if (!conteudoFotoConfere(corpo, tipo)) {
    return json({ erro: 'O arquivo não é uma imagem válida' }, 415)
  }
  const nova = chaveInsumoTenant(tenantId, params.uuid, v)
  await env.FOTOS.put(nova, corpo, { httpMetadata: { contentType: tipo } })
  // Só depois da nova estar guardada é que as antigas saem
  const antigas = (await chavesDoInsumo(env, tenantId, params.uuid)).filter(k => k !== nova)
  if (antigas.length) await env.FOTOS.delete(antigas)
  return json({ ok: true })
}

export async function onRequestGet({ request, env, params }) {
  const { tenantId, erro } = await validar(request, env, params)
  if (erro) return erro
  const q = new URL(request.url).searchParams
  const legado = q.get('legado') === '1'
  if (!legado && !versaoOk(q.get('v'))) return json({ erro: 'Versão inválida' }, 400)
  let obj = legado
    ? (tenantId === TENANT_PADRAO ? await env.FOTOS.get(chaveInsumoLegada(params.uuid)) : null)
    : await env.FOTOS.get(chaveInsumoTenant(tenantId, params.uuid, q.get('v')))
  if (!obj && !legado && tenantId === TENANT_PADRAO) {
    obj = await env.FOTOS.get(chaveInsumoLegada(params.uuid, q.get('v')))
  }
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/webp',
      'cache-control': legado ? 'private, no-store' : 'private, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': CSP_API,
    },
  })
}

export async function onRequestDelete({ request, env, params }) {
  const { tenantId, erro } = await validar(request, env, params)
  if (erro) return erro
  const todas = await chavesDoInsumo(env, tenantId, params.uuid)
  if (todas.length) await env.FOTOS.delete(todas)
  return json({ ok: true })
}
