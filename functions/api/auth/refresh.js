// POST /api/auth/refresh — troca o refresh por um par novo (rotação).
// O par antigo morre na hora: refresh reaproveitado é 401 genérico.
import { json, mesmaOrigem, lerJson } from '../../_lib/util.js'
import { loginNovoAtivo, naoEncontrado, autenticarRefresh, rotacionarSessao } from '../../_lib/auth.js'

export async function onRequestPost({ request, env }) {
  if (!loginNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)

  let b
  try { b = await lerJson(request, 2_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }

  const sessao = await autenticarRefresh(env, b?.refresh_token)
  if (!sessao) return json({ erro: 'Sessão inválida' }, 401)

  const par = await rotacionarSessao(env, sessao)
  if (!par) return json({ erro: 'Sessão inválida' }, 401)

  return json({ ok: true, ...par })
}
