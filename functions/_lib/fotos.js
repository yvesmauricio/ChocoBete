// Fotos no R2 (bucket chocobete-fotos, binding FOTOS), isoladas por tenant.
//
// Pastas (prefixos) dentro do bucket:
//   tenants/<tenant_id>/fotos/<sha256>        foto interna do sync
//                                             (receita, cardápio, kit,
//                                             banner, logo) — só com sessão
//                                             daquela loja
//   tenants/<tenant_id>/publico/<sha256>      foto do cardápio público —
//                                             leitura aberta por hash
//   tenants/<tenant_id>/insumos/<uuid>/<v>    foto de insumo (versionada)
// Legado (antes do tenant): cardapio-publico/<hash> e insumos/<uuid>[/<v>],
// que são da loja nº 1; leitura cai neles só para o tenant padrão.
//
// A chave é o SHA-256 do conteúdo: foto igual nunca sobe duas vezes
// (HEAD antes, PUT só do que falta — plano free agradece) e a URL pode
// ter cache eterno, porque o conteúdo daquela chave nunca muda.
import { json } from './util.js'
import { CSP_API } from './csp.js'
import { TENANT_PADRAO } from './tenant.js'

export const MAX_BYTES_FOTO = 2_000_000
export const TIPOS_FOTO = ['image/webp', 'image/jpeg', 'image/png']
export const hashFotoOk = (h) => typeof h === 'string' && /^[0-9a-f]{64}$/.test(h)
// Tenant na URL pública: só o formato que o sistema emite, sem caminho
// pra escapar da pasta publico/ (nada de ../ nem barra).
export const tenantUrlOk = (t) => typeof t === 'string' && /^[0-9a-zA-Z_-]{1,64}$/.test(t)

export const chaveFotoTenant = (tenantId, hash) => `tenants/${tenantId}/fotos/${hash}`
export const chaveFotoPublicaTenant = (tenantId, hash) => `tenants/${tenantId}/publico/${hash}`
export const chaveFotoPublicaLegada = (hash) => `cardapio-publico/${hash}`
export const chaveInsumoTenant = (tenantId, uuid, v) => `tenants/${tenantId}/insumos/${uuid}/${v}`
export const chaveInsumoLegada = (uuid, v) => (v ? `insumos/${uuid}/${v}` : `insumos/${uuid}`)

// Confere os primeiros bytes: o tipo declarado no cabeçalho sozinho não prova nada.
export function conteudoFotoConfere(corpo, tipo) {
  const b = new Uint8Array(corpo.slice(0, 12))
  if (tipo === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  if (tipo === 'image/png') {
    return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  }
  const txt = (i, n) => String.fromCharCode(...b.slice(i, i + n))
  return txt(0, 4) === 'RIFF' && txt(8, 4) === 'WEBP'
}

export async function sha256Hex(corpo) {
  const h = await crypto.subtle.digest('SHA-256', corpo)
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Valida e guarda uma foto endereçada por hash numa chave do R2.
 * Devolve { erro: Response } ou { existia: boolean } — já existir não
 * escreve de novo (zero escrita no plano free ao republicar/resincronizar).
 */
export async function guardarFotoPorHash(env, chave, hash, request) {
  if (!env.FOTOS) return { erro: json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501) }
  if (!hashFotoOk(hash)) return { erro: json({ erro: 'Identificador inválido' }, 400) }
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!TIPOS_FOTO.includes(tipo)) {
    return { erro: json({ erro: 'Formato não aceito (use webp, jpeg ou png)' }, 415) }
  }
  const corpo = await request.arrayBuffer() // não confia em Content-Length
  if (corpo.byteLength === 0 || corpo.byteLength > MAX_BYTES_FOTO) {
    return { erro: json({ erro: 'Foto vazia ou grande demais' }, 413) }
  }
  if (!conteudoFotoConfere(corpo, tipo)) {
    return { erro: json({ erro: 'O arquivo não é uma imagem válida' }, 415) }
  }
  // A chave é o hash do conteúdo: confere pra ninguém envenenar uma URL
  // com cache eterno nem a referência que o sync distribui.
  if (await sha256Hex(corpo) !== hash) {
    return { erro: json({ erro: 'Hash não confere com o conteúdo' }, 400) }
  }
  if (await env.FOTOS.head(chave)) return { existia: true }
  await env.FOTOS.put(chave, corpo, { httpMetadata: { contentType: tipo } })
  return { existia: false }
}

/** Resposta da foto com cache eterno (conteúdo da chave nunca muda). */
export function respostaFoto(obj, { publica = false } = {}) {
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/webp',
      'cache-control': `${publica ? 'public' : 'private'}, max-age=31536000, immutable`,
      'x-content-type-options': 'nosniff',
      'content-security-policy': CSP_API,
    },
  })
}

export function respostaFotoHead(obj, { publica = false } = {}) {
  return new Response(null, {
    headers: {
      'content-type': obj.httpMetadata?.contentType || 'image/webp',
      'cache-control': `${publica ? 'public' : 'private'}, max-age=31536000, immutable`,
      'x-content-type-options': 'nosniff',
      'content-security-policy': CSP_API,
    },
  })
}

/**
 * Busca a foto pública do tenant; para a loja nº 1 cai também na pasta
 * legada cardapio-publico/ (fotos publicadas antes do tenant).
 */
export async function buscarFotoPublica(env, tenantId, hash) {
  if (!env.FOTOS || !hashFotoOk(hash)) return null
  const obj = await env.FOTOS.get(chaveFotoPublicaTenant(tenantId, hash))
  if (obj) return obj
  if (String(tenantId) === TENANT_PADRAO) {
    return env.FOTOS.get(chaveFotoPublicaLegada(hash))
  }
  return null
}

export async function existeFotoPublica(env, tenantId, hash) {
  if (!env.FOTOS || !hashFotoOk(hash)) return null
  const obj = await env.FOTOS.head(chaveFotoPublicaTenant(tenantId, hash))
  if (obj) return obj
  if (String(tenantId) === TENANT_PADRAO) {
    return env.FOTOS.head(chaveFotoPublicaLegada(hash))
  }
  return null
}
