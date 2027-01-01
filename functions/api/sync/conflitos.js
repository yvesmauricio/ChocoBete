// GET/POST /api/sync/conflitos — área de decisão de conflitos (só Admin).
// GET lista os pendentes do tenant (com o que o aparelho tentou e o que
// está no servidor); POST registra a decisão (manter_servidor ou
// aplicar_operacao) como operação no livro-caixa. Vendedor recebe 403:
// custo/valores de conflito são assunto do Admin, nunca da Bete.
// Flags desligadas = 404 genérico, igual ao /api/sync.
import { json, mesmaOrigem, lerJson } from '../../_lib/util.js'
import { autenticarAcesso, naoEncontrado } from '../../_lib/auth.js'
import { syncNovoAtivo, listarConflitos, decidirConflito } from '../../_lib/sync.js'

async function identidadeAdmin(request, env) {
  const identidade = await autenticarAcesso(env, request)
  if (!identidade) return { resposta: json({ erro: 'Sessão inválida' }, 401) }
  if (identidade.papel !== 'admin') {
    return { resposta: json({ erro: 'só o Admin vê e decide conflitos de sincronização' }, 403) }
  }
  return { identidade }
}

export async function onRequestGet({ request, env }) {
  if (!syncNovoAtivo(env)) return naoEncontrado()
  const { identidade, resposta } = await identidadeAdmin(request, env)
  if (resposta) return resposta
  const lista = await listarConflitos(env, identidade)
  if (lista.erro) return json({ erro: lista.erro }, lista.status || 422)
  return json(lista)
}

export async function onRequestPost({ request, env }) {
  if (!syncNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)
  const { identidade, resposta } = await identidadeAdmin(request, env)
  if (resposta) return resposta

  let corpo
  try { corpo = await lerJson(request, 16_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }
  const decisao = await decidirConflito(env, identidade, corpo)
  if (decisao.erro) return json({ erro: decisao.erro }, decisao.status || 422)
  return json(decisao)
}
