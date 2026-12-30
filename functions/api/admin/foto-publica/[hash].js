// PUT /api/admin/foto-publica/:hash — sobe uma imagem do cardápio público pro R2.
// Só o app (Bearer <redacted>). A chave é o SHA-256 do conteúdo
// (cardapio-publico/<hash>): imagem igual nunca sobe duas vezes e a URL pública
// pode ter cache eterno, porque o conteúdo daquela chave nunca muda.
// Precisa do bucket R2 ligado ao projeto Pages com o nome de binding "FOTOS".
// Sem o binding responde 501 e o app publica com a imagem embutida (base64).
import { json, tokenValido } from '../../../_lib/util.js'

const MAX_BYTES = 2_000_000
const TIPOS = ['image/webp', 'image/jpeg', 'image/png']
export const hashOk = (h) => typeof h === 'string' && /^[0-9a-f]{64}$/.test(h)
export const chaveFotoPublica = (hash) => `cardapio-publico/${hash}`

// Confere os primeiros bytes: o tipo declarado no cabeçalho sozinho não prova nada.
function conteudoConfere(corpo, tipo) {
  const b = new Uint8Array(corpo.slice(0, 12))
  if (tipo === 'image/jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  if (tipo === 'image/png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  const txt = (i, n) => String.fromCharCode(...b.slice(i, i + n))
  return txt(0, 4) === 'RIFF' && txt(8, 4) === 'WEBP'
}

async function sha256Hex(corpo) {
  const h = await crypto.subtle.digest('SHA-256', corpo)
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function onRequestPut({ request, env, params }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  if (!env.FOTOS) return json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501)
  if (!hashOk(params.hash)) return json({ erro: 'Identificador inválido' }, 400)
  const tipo = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
  if (!TIPOS.includes(tipo)) return json({ erro: 'Formato não aceito (use webp, jpeg ou png)' }, 415)
  const corpo = await request.arrayBuffer() // não confia em Content-Length
  if (corpo.byteLength === 0 || corpo.byteLength > MAX_BYTES) return json({ erro: 'Foto vazia ou grande demais' }, 413)
  if (!conteudoConfere(corpo, tipo)) return json({ erro: 'O arquivo não é uma imagem válida' }, 415)
  // A chave é o hash do conteúdo: confere pra ninguém envenenar uma URL com cache eterno.
  if (await sha256Hex(corpo) !== params.hash) return json({ erro: 'Hash não confere com o conteúdo' }, 400)

  const chave = chaveFotoPublica(params.hash)
  // Já existe = nada a fazer (evita escrita desnecessária no R2/plano free).
  if (await env.FOTOS.head(chave)) return json({ ok: true, existia: true })
  await env.FOTOS.put(chave, corpo, { httpMetadata: { contentType: tipo } })
  return json({ ok: true, existia: false })
}
