// Fotos pelo servidor: referência na fila (nunca base64), upload
// autenticado por tenant pro R2, aparelho novo baixa, Bete recebe a foto
// sem custo, outra loja não alcança, cardápio público usa a pasta
// pública do tenant e R2 fora do ar não trava o sync.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as sync } from '../functions/api/sync.js'
import {
  onRequestPut as putFoto, onRequestGet as getFoto, onRequestHead as headFoto,
} from '../functions/api/fotos/[hash].js'
import { onRequestGet as getFotoPublica } from '../functions/api/foto-publica/[tenant]/[hash].js'
import { onRequestGet as getFotoPublicaLegada } from '../functions/api/foto-publica/[hash].js'
import {
  onRequestPut as putInsumo, onRequestGet as getInsumo,
} from '../functions/api/admin/fotos/[uuid].js'
import { hashSenha } from '../functions/_lib/auth.js'
import { db, gravarRegistro, listarOperacoesPendentes } from '../src/db.js'
import { sanitizarPayload, referenciaDaFoto } from '../src/operacoes.js'
import { sha256HexSync } from '../src/modules/sha256.js'
import {
  loginSyncServidor, sincronizarServidorSePiloto,
} from '../src/services/syncServidor.js'

const SENHA = 'senha-piloto-123'

// JPEG mínimo (magic bytes) grande o bastante pra virar referência.
const BYTES = new Uint8Array(300).fill(7)
BYTES[0] = 0xff; BYTES[1] = 0xd8; BYTES[2] = 0xff
const FOTO = `data:image/jpeg;base64,${Buffer.from(BYTES).toString('base64')}`
const HASH = referenciaDaFoto(FOTO).slice('foto-r2:'.length)

function criarR2() {
  const objetos = new Map()
  return {
    objetos,
    async head(chave) {
      const o = objetos.get(chave)
      return o ? { key: chave, httpMetadata: o.httpMetadata } : null
    },
    async get(chave) {
      const o = objetos.get(chave)
      return o ? { body: o.corpo, httpMetadata: o.httpMetadata } : null
    },
    async put(chave, corpo, opcoes = {}) {
      objetos.set(chave, {
        corpo: corpo instanceof Uint8Array ? corpo : new Uint8Array(corpo),
        httpMetadata: opcoes.httpMetadata || {},
      })
    },
    async delete(chaves) {
      for (const c of Array.isArray(chaves) ? chaves : [chaves]) objetos.delete(c)
    },
    async list({ prefix }) {
      return {
        objects: [...objetos.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })),
        truncated: false,
      }
    },
  }
}

function criarBanco() {
  const banco = new DatabaseSync(':memory:')
  for (const nome of [
    '0001_cardapio.sql', '0002_remove_registros.sql',
    '0003_fundacao_tenant.sql', '0004_sync_servidor.sql',
  ]) {
    banco.exec(readFileSync(new URL(`../migrations/${nome}`, import.meta.url), 'utf8'))
  }
  const DB = {
    prepare(sql) {
      const montar = (params) => ({
        bind: (...p) => montar(p),
        async first() { return banco.prepare(sql).get(...params) ?? null },
        async all() { return { results: banco.prepare(sql).all(...params) } },
        async run() {
          const r = banco.prepare(sql).run(...params)
          return { success: true, meta: { changes: Number(r.changes) } }
        },
        _rodar() {
          const r = banco.prepare(sql).run(...params)
          return { success: true, meta: { changes: Number(r.changes) } }
        },
      })
      return montar([])
    },
    async batch(stmts) {
      banco.exec('BEGIN')
      try {
        const resultados = stmts.map(s => s._rodar())
        banco.exec('COMMIT')
        return resultados
      } catch (e) {
        banco.exec('ROLLBACK')
        throw e
      }
    },
  }
  return { banco, DB }
}

async function ambiente({ comR2 = true } = {}) {
  const { banco, DB } = criarBanco()
  const FOTOS = criarR2()
  const env = {
    DB, LOGIN_NOVO: '1', SYNC_NOVO: '1', ADMIN_TOKEN: 't'.repeat(40),
    ...(comR2 ? { FOTOS } : {}),
  }
  const hash = await hashSenha(SENHA)
  banco.prepare(`INSERT INTO tenants (id, slug, nome, criado_em, atualizado_em)
                 VALUES ('2', 'outra', 'Outra', 0, 0)`).run()
  for (const [id, tenant, email, nome, papel] of [
    ['us-admin', '1', 'yves@exemplo.com', 'Yves', 'admin'],
    ['us-bete', '1', 'bete@exemplo.com', 'Bete', 'vendedor'],
    ['us-outra', '2', 'yves@exemplo.com', 'Outra', 'admin'],
  ]) {
    banco.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
                   VALUES (?, ?, ?, ?, ?, ?, 0, 0)`)
      .run(id, tenant, email, nome, papel, hash)
  }

  // Roteador fetch do cliente pros handlers reais do servidor.
  async function fetchFn(caminho, opcoes = {}) {
    const url = new URL(caminho, 'https://loja.exemplo')
    const request = new Request(url, {
      method: opcoes.method || 'GET',
      headers: { origin: 'https://loja.exemplo', ...(opcoes.headers || {}) },
      body: opcoes.body,
    })
    const rota = url.pathname
    if (rota === '/api/auth/login') return login({ request, env })
    if (rota === '/api/sync') return sync({ request, env })
    const mFoto = /^\/api\/fotos\/([0-9a-f]{64})$/.exec(rota)
    if (mFoto) {
      const ctx = { request, env, params: { hash: mFoto[1] } }
      if (request.method === 'PUT') return putFoto(ctx)
      if (request.method === 'HEAD') return headFoto(ctx)
      return getFoto(ctx)
    }
    throw new Error(`rota sem handler no teste: ${rota}`)
  }
  return { banco, env, FOTOS, fetchFn }
}

async function limparLocal() {
  await db.open()
  for (const t of db.tables) await t.clear()
}
beforeEach(limparLocal)

test('sha256 síncrono confere com o do servidor; payload leva referência, não base64', async () => {
  const esperado = [...new Uint8Array(await crypto.subtle.digest('SHA-256', BYTES))]
    .map(b => b.toString(16).padStart(2, '0')).join('')
  assert.equal(sha256HexSync(BYTES), esperado)
  assert.equal(HASH, esperado)
  const limpo = sanitizarPayload({ nome: 'Trufa', foto: FOTO })
  assert.equal(limpo.foto, `foto-r2:${esperado}`)
  assert.ok(!JSON.stringify(limpo).includes('base64'))
})

test('upload autenticado por tenant: Bete baixa, outra loja não alcança, público só da pasta pública', async () => {
  const { env, FOTOS, fetchFn } = await ambiente()
  const admin = await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn })
  const req = (metodo, token, caminho = `/api/fotos/${HASH}`) => new Request(
    `https://loja.exemplo${caminho}`,
    {
      method: metodo,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        'content-type': 'image/jpeg',
      },
      ...(metodo === 'PUT' ? { body: BYTES } : {}),
    })

  // Sem sessão e com hash que não confere: recusado.
  assert.equal((await putFoto({ request: req('PUT', null), env, params: { hash: HASH } })).status, 401)
  const hashErrado = '0'.repeat(64)
  assert.equal((await putFoto({
    request: req('PUT', admin.acesso_token, `/api/fotos/${hashErrado}`),
    env, params: { hash: hashErrado },
  })).status, 400)

  const subida = await putFoto({
    request: req('PUT', admin.acesso_token), env, params: { hash: HASH },
  })
  assert.equal(subida.status, 200)
  assert.ok(FOTOS.objetos.has(`tenants/1/fotos/${HASH}`), 'pasta do tenant')
  // De novo: já existia, zero escrita nova.
  const deNovo = await (await putFoto({
    request: req('PUT', admin.acesso_token), env, params: { hash: HASH },
  })).json()
  assert.equal(deNovo.existia, true)

  // Bete (mesma loja) baixa; outra loja, mesmo sabendo o hash, não.
  await limparLocal()
  const bete = await loginSyncServidor('bete@exemplo.com', SENHA, { fetchFn })
  assert.equal((await getFoto({
    request: req('GET', bete.acesso_token), env, params: { hash: HASH },
  })).status, 200)
  await limparLocal()
  const outra = await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn })
  // login sem slug cai na loja 1; força a sessão da outra pelo handler direto
  const loginOutra = await login({
    request: new Request('https://loja.exemplo/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo' },
      body: JSON.stringify({ email: 'yves@exemplo.com', senha: SENHA, tenant_slug: 'outra' }),
    }),
    env,
  })
  const sessaoOutra = await loginOutra.json()
  assert.ok(outra.acesso_token)
  assert.equal((await getFoto({
    request: req('GET', sessaoOutra.acesso_token), env, params: { hash: HASH },
  })).status, 404)

  // Foto interna NÃO é pública; só depois de subir como pública.
  assert.equal((await getFotoPublica({
    env, params: { tenant: '1', hash: HASH },
  })).status, 404)
  await putFoto({
    request: req('PUT', admin.acesso_token, `/api/fotos/${HASH}?publico=1`),
    env, params: { hash: HASH },
  })
  assert.ok(FOTOS.objetos.has(`tenants/1/publico/${HASH}`))
  assert.equal((await getFotoPublica({
    env, params: { tenant: '1', hash: HASH },
  })).status, 200)
  assert.equal((await getFotoPublica({
    env, params: { tenant: '2', hash: HASH },
  })).status, 404)
  // Rota antiga sem tenant serve a loja nº 1 (cardápio já publicado).
  assert.equal((await getFotoPublicaLegada({ env, params: { hash: HASH } })).status, 200)
})

test('fluxo completo: Admin sobe a foto, aparelho novo da Bete baixa sem custo', async () => {
  const { FOTOS, fetchFn } = await ambiente()
  await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn })
  await gravarRegistro('receitas', {
    uuid: 'rec-1', nome: 'Trufa Tradicional', foto: FOTO, custo_unitario: 1.8,
  }, 'receita.criar')

  const fila = await listarOperacoesPendentes()
  assert.ok(JSON.stringify(fila).includes(`foto-r2:${HASH}`), 'fila leva referência')
  assert.ok(!JSON.stringify(fila).includes('base64'), 'fila sem base64')

  const resumo = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumo.fotosEnviadas, 1)
  assert.ok(FOTOS.objetos.has(`tenants/1/fotos/${HASH}`))

  // Aparelho novo: banco local zerado, entra a Bete e sincroniza.
  await limparLocal()
  await loginSyncServidor('bete@exemplo.com', SENHA, { fetchFn })
  await sincronizarServidorSePiloto({ fetchFn })
  const receita = await db.receitas.get('rec-1')
  assert.equal(receita.nome, 'Trufa Tradicional')
  assert.equal(receita.foto, FOTO, 'foto baixou e voltou a ser dataURL local')
  assert.equal(receita.custo_unitario, undefined, 'custo não desce pra Bete')
})

test('R2 não configurado não trava o sync: referência vira marcador e dado sobe', async () => {
  const { banco, fetchFn } = await ambiente({ comR2: false })
  await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn })
  await gravarRegistro('receitas', {
    uuid: 'rec-1', nome: 'Trufa Tradicional', foto: FOTO,
  }, 'receita.criar')
  const resumo = await sincronizarServidorSePiloto({ fetchFn })
  assert.equal(resumo.fotosIndisponiveis, true)
  assert.equal(resumo.conflitos, 0)
  const linha = banco.prepare(
    "SELECT dados FROM registros_sync WHERE entidade = 'receita'").get()
  assert.ok(linha.dados.includes('Trufa Tradicional'))
  assert.ok(!linha.dados.includes('foto-r2:'), 'sem referência pra foto inexistente')
})

test('foto de insumo: sessão grava na pasta da loja e outra loja não lê', async () => {
  const { env, FOTOS, fetchFn } = await ambiente()
  const admin = await loginSyncServidor('yves@exemplo.com', SENHA, { fetchFn })
  const uuid = 'insumo-1234'
  const req = (metodo, token) => new Request(
    `https://loja.exemplo/api/admin/fotos/${uuid}?v=123`,
    {
      method: metodo,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'image/jpeg' },
      ...(metodo === 'PUT' ? { body: BYTES } : {}),
    })
  assert.equal((await putInsumo({
    request: req('PUT', admin.acesso_token), env, params: { uuid },
  })).status, 200)
  assert.ok(FOTOS.objetos.has(`tenants/1/insumos/${uuid}/123`))

  const loginOutra = await login({
    request: new Request('https://loja.exemplo/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo' },
      body: JSON.stringify({ email: 'yves@exemplo.com', senha: SENHA, tenant_slug: 'outra' }),
    }),
    env,
  })
  const sessaoOutra = await loginOutra.json()
  assert.equal((await getInsumo({
    request: req('GET', sessaoOutra.acesso_token), env, params: { uuid },
  })).status, 404)
  // Legado da loja nº 1 continua legível por ela.
  await FOTOS.put(`insumos/${uuid}/99`, BYTES, { httpMetadata: { contentType: 'image/jpeg' } })
  const reqLegado = new Request(`https://loja.exemplo/api/admin/fotos/${uuid}?v=99`, {
    headers: { authorization: `Bearer ${admin.acesso_token}` },
  })
  assert.equal((await getInsumo({ request: reqLegado, env, params: { uuid } })).status, 200)
})
