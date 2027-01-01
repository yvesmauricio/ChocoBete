// GET/HEAD /api/foto-publica/:tenant/:hash — foto do cardápio público
// daquela loja no R2 (tenants/<tenant>/publico/<hash>).
//
// Leitura pública de propósito (é a foto que o cliente vê), mas SÓ da
// pasta publico/ da loja nomeada e só por hash exato: sem listar o
// bucket e sem alcançar foto interna (fotos/, insumos/) de loja nenhuma.
// A chave é o SHA-256 do conteúdo, então o cache pode ser eterno.
import { json } from '../../../_lib/util.js'
import { CSP_API } from '../../../_lib/csp.js'
import {
  buscarFotoPublica, existeFotoPublica, hashFotoOk, tenantUrlOk,
  respostaFoto, respostaFotoHead,
} from '../../../_lib/fotos.js'

export async function onRequestHead({ env, params }) {
  if (!tenantUrlOk(params.tenant) || !hashFotoOk(params.hash)) {
    return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  }
  const obj = await existeFotoPublica(env, params.tenant, params.hash)
  if (!obj) {
    return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  }
  return respostaFotoHead(obj, { publica: true })
}

export async function onRequestGet({ env, params }) {
  if (!tenantUrlOk(params.tenant)) return json({ erro: 'Identificador inválido' }, 400)
  if (!hashFotoOk(params.hash)) return json({ erro: 'Identificador inválido' }, 400)
  const obj = await buscarFotoPublica(env, params.tenant, params.hash)
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return respostaFoto(obj, { publica: true })
}
