// /api/fotos/:hash — foto do sync no R2, autenticada pela SESSÃO da loja.
//
//   PUT  sobe a foto (corpo = imagem; a chave é o SHA-256 do conteúdo)
//   PUT  ?publico=1  sobe a cópia do cardápio público (pasta publico/)
//   GET/HEAD  baixa/confere a foto interna da própria loja
//
// O tenant vem SEMPRE da sessão, nunca da URL/corpo: a foto mora em
// tenants/<tenant_id>/fotos/<hash> e outra loja, mesmo sabendo o hash,
// não alcança (a sessão dela aponta pra pasta dela). Admin e vendedor
// sobem/baixam — a Bete recebe as fotos do cardápio/receitas sem nenhum
// dado de custo (aqui só trafega imagem). Atrás das mesmas flags do sync.
import { json } from '../../_lib/util.js'
import { autenticarAcesso, naoEncontrado } from '../../_lib/auth.js'
import { syncNovoAtivo } from '../../_lib/sync.js'
import {
  chaveFotoTenant, chaveFotoPublicaTenant, guardarFotoPorHash,
  hashFotoOk, respostaFoto, respostaFotoHead,
} from '../../_lib/fotos.js'

async function identidade(request, env) {
  if (!syncNovoAtivo(env)) return { erro: naoEncontrado() }
  const id = await autenticarAcesso(env, request)
  if (!id) return { erro: json({ erro: 'Não autorizado' }, 401) }
  if (!env.FOTOS) {
    return { erro: json({ erro: 'Armazenamento de fotos (R2) não configurado' }, 501) }
  }
  return { id }
}

export async function onRequestPut({ request, env, params }) {
  const { id, erro } = await identidade(request, env)
  if (erro) return erro
  const publico = new URL(request.url).searchParams.get('publico') === '1'
  const chave = publico
    ? chaveFotoPublicaTenant(id.tenant_id, params.hash)
    : chaveFotoTenant(id.tenant_id, params.hash)
  const resultado = await guardarFotoPorHash(env, chave, params.hash, request)
  if (resultado.erro) return resultado.erro
  return json({ ok: true, existia: resultado.existia })
}

export async function onRequestGet({ request, env, params }) {
  const { id, erro } = await identidade(request, env)
  if (erro) return erro
  if (!hashFotoOk(params.hash)) return json({ erro: 'Identificador inválido' }, 400)
  const obj = await env.FOTOS.get(chaveFotoTenant(id.tenant_id, params.hash))
  if (!obj) return json({ erro: 'Sem foto' }, 404)
  return respostaFoto(obj)
}

export async function onRequestHead({ request, env, params }) {
  const { id, erro } = await identidade(request, env)
  if (erro) return erro
  if (!hashFotoOk(params.hash)) return new Response(null, { status: 404 })
  const obj = await env.FOTOS.head(chaveFotoTenant(id.tenant_id, params.hash))
  if (!obj) return new Response(null, { status: 404 })
  return respostaFotoHead(obj)
}
