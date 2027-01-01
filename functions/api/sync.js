// POST /api/sync — sync offline-first (ETAPA 3, piloto atrás de flag).
// Desligada (LOGIN_NOVO ou SYNC_NOVO diferente de '1') = 404 genérico e o
// app segue exatamente como hoje, com o Drive de transporte/backup.
import { json, mesmaOrigem, lerJson } from '../_lib/util.js'
import { autenticarAcesso, naoEncontrado } from '../_lib/auth.js'
import { syncNovoAtivo, processarSync } from '../_lib/sync.js'

export async function onRequestPost({ request, env }) {
  if (!syncNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)

  const identidade = await autenticarAcesso(env, request)
  if (!identidade) return json({ erro: 'Sessão inválida' }, 401)

  let corpo
  try { corpo = await lerJson(request, 512_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }

  const resposta = await processarSync(env, identidade, corpo)
  if (resposta.erro) return json({ erro: resposta.erro }, resposta.status || 422)
  return json(resposta)
}
