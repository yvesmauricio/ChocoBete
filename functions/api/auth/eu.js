// GET /api/auth/eu — quem é esta sessão? Identidade sai do banco (tenant,
// usuário, aparelho e papel da sessão), nunca de parâmetro do pedido.
import { json } from '../../_lib/util.js'
import { loginNovoAtivo, naoEncontrado, autenticarAcesso } from '../../_lib/auth.js'

export async function onRequestGet({ request, env }) {
  if (!loginNovoAtivo(env)) return naoEncontrado()
  const identidade = await autenticarAcesso(env, request)
  if (!identidade) return json({ erro: 'Sessão inválida' }, 401)
  return json({ ok: true, ...identidade })
}
