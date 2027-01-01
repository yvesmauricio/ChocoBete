// POST /api/auth/login — login novo (flag LOGIN_NOVO; desligada = 404).
// Erro de credencial é sempre o mesmo 401 genérico: não enumera e-mail,
// tenant nem papel. Sucesso cria aparelho + sessão e devolve o par de tokens.
import { json, mesmaOrigem, lerJson } from '../../_lib/util.js'
import {
  loginNovoAtivo, naoEncontrado, normalizarEmail, conferirSenha,
  HASH_SENHA_FALSO, criarAparelhoESessao,
} from '../../_lib/auth.js'

const erroGenerico = () => json({ erro: 'E-mail ou senha inválidos' }, 401)
const texto = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')

export async function onRequestPost({ request, env }) {
  if (!loginNovoAtivo(env)) return naoEncontrado()
  if (!mesmaOrigem(request)) return json({ erro: 'Origem não permitida' }, 403)

  let b
  try { b = await lerJson(request, 4_000) } catch (e) {
    return json({ erro: e.message === 'grande' ? 'Pedido grande demais' : 'JSON inválido' },
                e.message === 'grande' ? 413 : 400)
  }

  const email = normalizarEmail(b?.email)
  const senha = typeof b?.senha === 'string' ? b.senha : ''
  const slug = texto(b?.tenant_slug, 80).toLowerCase() || 'chocobete'

  const tenant = await env.DB.prepare(
    'SELECT id, slug, nome FROM tenants WHERE slug = ? AND ativo = 1 AND apagado_em IS NULL')
    .bind(slug).first()
  // Usuário é buscado DENTRO do tenant: mesmo e-mail em outra confeitaria
  // é outra conta, e a senha de uma não abre a outra.
  const usuario = tenant
    ? await env.DB.prepare(
        `SELECT id, nome, email, papel, senha_hash FROM usuarios
          WHERE tenant_id = ? AND email = ? AND ativo = 1 AND apagado_em IS NULL`)
        .bind(tenant.id, email).first()
    : null

  // Sem usuário, confere contra hash falso: mesmo custo de PBKDF2, mesmo 401.
  const senhaOk = await conferirSenha(senha, usuario?.senha_hash ?? HASH_SENHA_FALSO)
  if (!tenant || !usuario || !senhaOk) return erroGenerico()

  const sessao = await criarAparelhoESessao(env, {
    tenant_id: tenant.id,
    usuario_id: usuario.id,
    aparelho_nome: texto(b?.aparelho_nome, 80),
    plataforma: texto(b?.plataforma, 40),
  })

  return json({
    ok: true,
    acesso_token: sessao.acesso_token,
    refresh_token: sessao.refresh_token,
    acesso_expira_em: sessao.acesso_expira_em,
    aparelho_id: sessao.aparelho_id,
    tenant: { id: tenant.id, slug: tenant.slug, nome: tenant.nome },
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel },
  })
}
