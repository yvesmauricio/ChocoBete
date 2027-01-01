// PUT /api/admin/foto-publica/:hash — sobe imagem do cardápio público pro
// R2 com o token do servidor (caminho de aparelho sem login do sync).
// Grava na pasta da loja nº 1 (tenants/1/publico/<hash>); aparelho logado
// usa PUT /api/fotos/:hash?publico=1, que grava na pasta da própria loja.
// A chave é o SHA-256 do conteúdo: republicar sem trocar foto não escreve.
// Sem o binding FOTOS responde 501 e o app publica com base64 (reserva).
import { json, tokenValido } from '../../../_lib/util.js'
import { TENANT_PADRAO } from '../../../_lib/tenant.js'
import { chaveFotoPublicaTenant, guardarFotoPorHash } from '../../../_lib/fotos.js'

export async function onRequestPut({ request, env, params }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  const resultado = await guardarFotoPorHash(
    env, chaveFotoPublicaTenant(TENANT_PADRAO, params.hash), params.hash, request)
  if (resultado.erro) return resultado.erro
  return json({ ok: true, existia: resultado.existia })
}
