// GET/POST /api/auth/aparelhos — aparelhos da loja e revogação (só Admin).
// Etapa 4: o servidor é a verdade; aparelho perdido/velho é revogado aqui e
// suas sessões morrem na hora (acesso + refresh). A fila offline que ainda
// estiver nele NÃO sobe depois da revogação — por isso a tela avisa para
// sincronizar antes quando o aparelho ainda está na mão.
// Tenant sempre da sessão; Vendedor recebe 403. Nada é apagado: revogar é
// carimbo em aparelhos.revogado_em + sessoes.revogada_em.
import { json, mesmaOrigem, lerJson } from '../../_lib/util.js'
import { autenticarAcesso, naoEncontrado } from '../../_lib/auth.js'
import { syncNovoAtivo } from '../../_lib/sync.js'

async function identidadeAdmin(request, env) {
  const identidade = await autenticarAcesso(env, request)
  if (!identidade) return { resposta: json({ erro: 'Sessão inválida' }, 401) }
  if (identidade.papel !== 'admin') {
    return { resposta: json({ erro: 'só o Admin vê e revoga aparelhos' }, 403) }
  }
  return { identidade }
}

export async function listarAparelhos(env, identidade) {
  const { results } = await env.DB.prepare(
    `SELECT a.id, a.nome, a.plataforma, a.criado_em, a.ultimo_sync_em,
            a.revogado_em, u.nome AS usuario_nome, u.email AS usuario_email,
            u.papel AS usuario_papel,
            (SELECT COUNT(*) FROM sessoes s
              WHERE s.aparelho_id = a.id AND s.tenant_id = a.tenant_id
                AND s.revogada_em IS NULL AND s.refresh_expira_em > ?) AS sessoes_ativas
       FROM aparelhos a
       JOIN usuarios u ON u.id = a.usuario_id AND u.tenant_id = a.tenant_id
      WHERE a.tenant_id = ?
      ORDER BY (a.revogado_em IS NOT NULL) ASC,
               COALESCE(a.ultimo_sync_em, a.criado_em) DESC`)
    .bind(Date.now(), identidade.tenant_id).all()
  return {
    ok: true,
    aparelhos: results.map(a => ({
      id: a.id,
      nome: a.nome || '',
      plataforma: a.plataforma || '',
      usuario_nome: a.usuario_nome,
      usuario_email: a.usuario_email,
      usuario_papel: a.usuario_papel,
      criado_em: a.criado_em,
      ultimo_sync_em: a.ultimo_sync_em,
      revogado_em: a.revogado_em,
      sessoes_ativas: Number(a.sessoes_ativas || 0),
      atual: a.id === identidade.aparelho_id,
    })),
  }
}

export async function revogarAparelho(env, identidade, corpo) {
  const id = typeof corpo?.id === 'string' ? corpo.id.trim() : ''
  if (!id) return { erro: 'aparelho não informado', status: 422 }
  if (id === identidade.aparelho_id) {
    return {
      erro: 'este é o aparelho que você está usando agora; para sair dele use “Desligar servidor neste aparelho”',
      status: 409,
    }
  }
  const aparelho = await env.DB.prepare(
    'SELECT id, revogado_em FROM aparelhos WHERE id = ? AND tenant_id = ?')
    .bind(id, identidade.tenant_id).first()
  if (!aparelho) return { erro: 'aparelho não encontrado nesta loja', status: 404 }
  if (aparelho.revogado_em) {
    // Idempotente: revogar de novo não muda nada nem erra.
    return { ok: true, id, revogado_em: aparelho.revogado_em, ja_revogado: true }
  }
  const agora = Date.now()
  await env.DB.batch([
    env.DB.prepare(
      'UPDATE aparelhos SET revogado_em = ? WHERE id = ? AND tenant_id = ? AND revogado_em IS NULL')
      .bind(agora, id, identidade.tenant_id),
    env.DB.prepare(
      `UPDATE sessoes SET revogada_em = ?
        WHERE aparelho_id = ? AND tenant_id = ? AND revogada_em IS NULL`)
      .bind(agora, id, identidade.tenant_id),
  ])
  return { ok: true, id, revogado_em: agora }
}

export async function onRequestGet({ request, env }) {
  if (!syncNovoAtivo(env)) return naoEncontrado()
  const { identidade, resposta } = await identidadeAdmin(request, env)
  if (resposta) return resposta
  return json(await listarAparelhos(env, identidade))
}

export async function onRequestPost({ request, env }) {
  if (!syncNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)
  const { identidade, resposta } = await identidadeAdmin(request, env)
  if (resposta) return resposta
  let corpo
  try { corpo = await lerJson(request, 4_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }
  const resultado = await revogarAparelho(env, identidade, corpo)
  if (resultado.erro) return json({ erro: resultado.erro }, resultado.status || 422)
  return json(resultado)
}
