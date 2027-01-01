// GET/HEAD /api/foto-publica/:hash — rota antiga, sem tenant na URL.
// Serve a foto pública da loja nº 1 (tenants/1/publico/<hash>, com queda
// pra pasta legada cardapio-publico/), pra cardápio já publicado com a
// URL antiga continuar abrindo. Cardápio novo usa /api/foto-publica/
// <tenant>/<hash>. Só hash exato, sem listar o bucket nem alcançar
// foto interna; cache eterno porque a chave é o hash do conteúdo.
import { json } from '../../_lib/util.js'
import { CSP_API } from '../../_lib/csp.js'
import { TENANT_PADRAO } from '../../_lib/tenant.js'
import {
  buscarFotoPublica, existeFotoPublica, hashFotoOk,
  respostaFoto, respostaFotoHead,
} from '../../_lib/fotos.js'

export async function onRequestHead({ env, params }) {
  if (!hashFotoOk(params.hash)) {
    return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  }
  const obj = await existeFotoPublica(env, TENANT_PADRAO, params.hash)
  if (!obj) {
    return new Response(null, { status: 404, headers: { 'content-security-policy': CSP_API } })
  }
  return respostaFotoHead(obj, { publica: true })
}

export async function onRequestGet({ env, params }) {
  if (!hashFotoOk(params.hash)) return json({ erro: 'Identificador inválido' }, 400)
  const obj = await buscarFotoPublica(env, TENANT_PADRAO, params.hash)
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return respostaFoto(obj, { publica: true })
}
