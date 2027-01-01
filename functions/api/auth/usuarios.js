// POST /api/auth/usuarios — bootstrap: cria usuário SÓ no tenant '1' nesta
// etapa (é o primeiro login do Yves). Exige flag LOGIN_NOVO ligada E o
// ADMIN_TOKEN atual; sem os dois, nem existe (404) ou não entra (401).
// A resposta nunca leva senha nem senha_hash.
import { json, mesmaOrigem, lerJson, tokenValido } from '../../_lib/util.js'
import { loginNovoAtivo, naoEncontrado, normalizarEmail, hashSenha } from '../../_lib/auth.js'

const TENANT_BOOTSTRAP = '1'
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function onRequestPost({ request, env }) {
  if (!loginNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)

  let b
  try { b = await lerJson(request, 4_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }

  const email = normalizarEmail(b?.email)
  const nome = typeof b?.nome === 'string' ? b.nome.trim().slice(0, 80) : ''
  const papel = b?.papel
  const senha = typeof b?.senha === 'string' ? b.senha : ''

  if (!EMAIL_OK.test(email) || email.length > 254) return json({ erro: 'E-mail inválido' }, 422)
  if (!nome) return json({ erro: 'Informe o nome' }, 422)
  if (!['admin', 'vendedor'].includes(papel)) return json({ erro: 'Papel inválido' }, 422)
  if (senha.length < 8) return json({ erro: 'A senha precisa de pelo menos 8 caracteres' }, 422)

  const tenant = await env.DB.prepare(
    'SELECT id FROM tenants WHERE id = ? AND ativo = 1 AND apagado_em IS NULL')
    .bind(TENANT_BOOTSTRAP).first()
  if (!tenant) return json({ erro: 'Tenant não configurado' }, 503)

  const ja = await env.DB.prepare('SELECT id FROM usuarios WHERE tenant_id = ? AND email = ?')
    .bind(TENANT_BOOTSTRAP, email).first()
  if (ja) return json({ erro: 'Já existe usuário com este e-mail' }, 409)

  const agora = Date.now()
  const usuario = {
    id: crypto.randomUUID(),
    tenant_id: TENANT_BOOTSTRAP,
    email,
    nome,
    papel,
    ativo: 1,
    criado_em: agora,
    atualizado_em: agora,
  }
  try {
    await env.DB.prepare(
      `INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, ativo, criado_em, atualizado_em)
       VALUES (?,?,?,?,?,?,?,?,?)`)
      .bind(usuario.id, usuario.tenant_id, email, nome, papel, await hashSenha(senha), 1, agora, agora)
      .run()
  } catch (e) {
    // Corrida com outro cadastro do mesmo e-mail: o UNIQUE(tenant_id,email) decide.
    if (String(e?.message || e).includes('UNIQUE')) {
      return json({ erro: 'Já existe usuário com este e-mail' }, 409)
    }
    throw e
  }

  return json({ ok: true, usuario }, 201)
}
