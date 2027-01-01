// Autenticação nova (ETAPA 1 — fundação invisível): usuário/senha por tenant,
// aparelho e sessão com tokens opacos. Atrás da flag LOGIN_NOVO: desligada,
// os endpoints /api/auth/* respondem 404 genérico e o fluxo atual
// (Cloudflare Access + ADMIN_TOKEN) segue intacto.
//
// Regras que não se negociam aqui:
//  · tenant SEMPRE vem da sessão gravada no banco, nunca do corpo do pedido;
//  · senha só existe como PBKDF2-HMAC-SHA256; token só existe no aparelho —
//    no banco fica o SHA-256 hex dele;
//  · custo/margem nunca aparece em resposta nenhuma desta camada.
import { json } from './util.js'

export const ACESSO_MS = 15 * 60_000            // acesso curto: ~15 min
export const REFRESH_MS = 60 * 24 * 60 * 60_000 // refresh rotativo: ~60 dias

const PBKDF2_ITERACOES = 100_000
const SALT_BYTES = 16
const HASH_BYTES = 32
const TOKEN_BYTES = 32

export const loginNovoAtivo = (env) => env?.LOGIN_NOVO === '1'

// Flag desligada = endpoint "não existe" (não vaza que há login novo).
export const naoEncontrado = () => json({ erro: 'Não encontrado' }, 404)

export const normalizarEmail = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : '')

// --- base64 / base64url sem dependência (WebCrypto + btoa/atob) ---

function bytesParaBase64(bytes) {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function base64ParaBytes(s) {
  const bin = atob(s) // lança em formato inválido; quem chama trata
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

const bytesParaBase64url = (bytes) =>
  bytesParaBase64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')

// Comparação em tempo constante (não vaza onde os bytes divergem).
function iguaisEmTempoConstante(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

// --- senha: PBKDF2-HMAC-SHA256, formato 'pbkdf2-sha256$<iter>$<salt b64>$<hash b64>' ---

async function derivarSenha(senha, salt, iteracoes) {
  const chave = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iteracoes }, chave, HASH_BYTES * 8)
  return new Uint8Array(bits)
}

export async function hashSenha(senha) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derivarSenha(senha, salt, PBKDF2_ITERACOES)
  return `pbkdf2-sha256$${PBKDF2_ITERACOES}$${bytesParaBase64(salt)}$${bytesParaBase64(hash)}`
}

// Formato inválido (ou adulterado) = false, nunca exceção pra fora.
export async function conferirSenha(senha, guardado) {
  try {
    if (typeof senha !== 'string' || typeof guardado !== 'string') return false
    const partes = guardado.split('$')
    if (partes.length !== 4 || partes[0] !== 'pbkdf2-sha256') return false
    const iteracoes = Number(partes[1])
    // Teto de sanidade: hash gravado pedindo iteração absurda é adulteração/DoS.
    if (!Number.isInteger(iteracoes) || iteracoes < 1 || iteracoes > 2_000_000) return false
    const salt = base64ParaBytes(partes[2])
    const esperado = base64ParaBytes(partes[3])
    if (salt.length !== SALT_BYTES || esperado.length !== HASH_BYTES) return false
    const calculado = await derivarSenha(senha, salt, iteracoes)
    return iguaisEmTempoConstante(calculado, esperado)
  } catch {
    return false
  }
}

// Hash válido de senha nenhuma: conferir contra ele quando o usuário não
// existe gasta o mesmo PBKDF2 — o tempo de resposta não enumera e-mail.
export const HASH_SENHA_FALSO =
  `pbkdf2-sha256$${PBKDF2_ITERACOES}$${bytesParaBase64(new Uint8Array(SALT_BYTES))}` +
  `$${bytesParaBase64(new Uint8Array(HASH_BYTES))}`

// --- tokens opacos: 32 bytes aleatórios em base64url; no banco, só o hash ---

export const gerarToken = () => bytesParaBase64url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)))

export async function hashToken(token) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(token)))
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// Par novo de tokens + hashes/expirações prontos pra gravar na sessão.
async function novoParDeTokens(agora) {
  const acesso_token = gerarToken()
  const refresh_token = gerarToken()
  return {
    acesso_token,
    refresh_token,
    acesso_hash: await hashToken(acesso_token),
    refresh_hash: await hashToken(refresh_token),
    acesso_expira_em: agora + ACESSO_MS,
    refresh_expira_em: agora + REFRESH_MS,
  }
}

const respostaTokens = (par) => ({
  acesso_token: par.acesso_token,
  refresh_token: par.refresh_token,
  acesso_expira_em: par.acesso_expira_em,
})

// Login que deu certo: aparelho e sessão nascem juntos (uma transação).
export async function criarAparelhoESessao(env, { tenant_id, usuario_id, aparelho_nome, plataforma }) {
  const agora = Date.now()
  const aparelho_id = crypto.randomUUID()
  const sessao_id = crypto.randomUUID()
  const par = await novoParDeTokens(agora)
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO aparelhos (id, tenant_id, usuario_id, nome, plataforma, criado_em)
       VALUES (?,?,?,?,?,?)`)
      .bind(aparelho_id, tenant_id, usuario_id, aparelho_nome || '', plataforma || '', agora),
    env.DB.prepare(
      `INSERT INTO sessoes (id, tenant_id, usuario_id, aparelho_id, acesso_hash, acesso_expira_em,
                            refresh_hash, refresh_expira_em, criado_em, ultimo_uso_em)
       VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(sessao_id, tenant_id, usuario_id, aparelho_id, par.acesso_hash, par.acesso_expira_em,
            par.refresh_hash, par.refresh_expira_em, agora, agora),
  ])
  return { aparelho_id, ...respostaTokens(par) }
}

// Sessão válida = token confere, não expirou, não foi revogada, e usuário,
// aparelho e tenant seguem ativos. Uma consulta só, tudo amarrado por tenant.
async function buscarSessao(env, colunaHash, colunaExpira, hash) {
  return env.DB.prepare(
    `SELECT s.id AS sessao_id, s.tenant_id, s.usuario_id, s.aparelho_id, s.refresh_hash,
            u.nome, u.email, u.papel, t.slug AS tenant_slug, t.nome AS tenant_nome
       FROM sessoes s
       JOIN usuarios u  ON u.id = s.usuario_id AND u.tenant_id = s.tenant_id
       JOIN aparelhos a ON a.id = s.aparelho_id AND a.tenant_id = s.tenant_id
                        AND a.usuario_id = s.usuario_id
       JOIN tenants t   ON t.id = s.tenant_id
      WHERE s.${colunaHash} = ?
        AND s.${colunaExpira} > ?
        AND s.revogada_em IS NULL
        AND u.ativo = 1 AND u.apagado_em IS NULL
        AND a.revogado_em IS NULL
        AND t.ativo = 1 AND t.apagado_em IS NULL`)
    .bind(hash, Date.now()).first()
}

// Bearer do cabeçalho -> identidade da sessão, ou null. O tenant sai daqui,
// da linha gravada — corpo de pedido nenhum manda tenant.
export async function autenticarAcesso(env, request) {
  const m = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') || '')
  const token = m ? m[1].trim() : ''
  if (!token) return null
  const s = await buscarSessao(env, 'acesso_hash', 'acesso_expira_em', await hashToken(token))
  if (!s) return null
  return {
    tenant_id: s.tenant_id,
    usuario_id: s.usuario_id,
    aparelho_id: s.aparelho_id,
    papel: s.papel,
    nome: s.nome,
    email: s.email,
  }
}

// Refresh válido (mesmas conferências do acesso) -> linha da sessão, ou null.
export async function autenticarRefresh(env, refreshToken) {
  if (typeof refreshToken !== 'string' || !refreshToken) return null
  return buscarSessao(env, 'refresh_hash', 'refresh_expira_em', await hashToken(refreshToken))
}

// Rotação: os dois tokens trocam na MESMA sessão e o par antigo morre.
// O WHERE amarra no refresh_hash antigo: dois refreshes ao mesmo tempo com o
// mesmo token — só um grava, o outro recebe null (e 401 no endpoint).
export async function rotacionarSessao(env, sessao) {
  const agora = Date.now()
  const par = await novoParDeTokens(agora)
  const r = await env.DB.prepare(
    `UPDATE sessoes
        SET acesso_hash = ?, acesso_expira_em = ?, refresh_hash = ?, refresh_expira_em = ?,
            ultimo_uso_em = ?
      WHERE id = ? AND refresh_hash = ? AND revogada_em IS NULL`)
    .bind(par.acesso_hash, par.acesso_expira_em, par.refresh_hash, par.refresh_expira_em,
          agora, sessao.sessao_id, sessao.refresh_hash).run()
  if (!r?.meta?.changes) return null
  return respostaTokens(par)
}
