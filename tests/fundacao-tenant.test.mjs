// Fundação tenant/auth (ETAPA 1, parte B) com banco REAL: node:sqlite
// aplicando as migrations 0001+0002+0003, e um adaptador mínimo com a cara
// do D1 (prepare/bind/first/all/run/batch) pros endpoints rodarem de verdade.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequestPost as login } from '../functions/api/auth/login.js'
import { onRequestPost as refresh } from '../functions/api/auth/refresh.js'
import { onRequestGet as eu } from '../functions/api/auth/eu.js'
import { onRequestPost as criarUsuario } from '../functions/api/auth/usuarios.js'
import { hashSenha, conferirSenha, hashToken, ACESSO_MS } from '../functions/_lib/auth.js'

const TOKEN = 't'.repeat(40)
const SENHA = 'senha-do-yves-123'

function criarBanco() {
  const db = new DatabaseSync(':memory:')
  for (const nome of ['0001_cardapio.sql', '0002_remove_registros.sql', '0003_fundacao_tenant.sql']) {
    db.exec(readFileSync(new URL(`../migrations/${nome}`, import.meta.url), 'utf8'))
  }
  // Adaptador D1 mínimo: só o que as functions usam.
  function rodarFactory(sql, params) {
    return () => {
      const r = db.prepare(sql).run(...params)
      return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
    }
  }
  const DB = {
    prepare(sql) {
      const montar = (params) => ({
        bind: (...p) => montar(p),
        async first() { return db.prepare(sql).get(...params) ?? null },
        async all() { return { results: db.prepare(sql).all(...params) } },
        async run() { return rodarFactory(sql, params)() },
        _rodar: rodarFactory(sql, params),
      })
      return montar([])
    },
    async batch(stmts) {
      db.exec('BEGIN')
      try {
        const resultados = stmts.map(s => s._rodar())
        db.exec('COMMIT')
        return resultados
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
  return { db, DB }
}

const ambiente = (extra = {}) => {
  const { db, DB } = criarBanco()
  return { db, env: { DB, ADMIN_TOKEN: TOKEN, LOGIN_NOVO: '1', ...extra } }
}

const post = (caminho, corpo, headers = {}) => new Request(`https://loja.exemplo${caminho}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo', ...headers },
  body: JSON.stringify(corpo),
})
const get = (caminho, headers = {}) => new Request(`https://loja.exemplo${caminho}`, { headers })

async function cadastrarYves(env, extra = {}) {
  const r = await criarUsuario({
    request: post('/api/auth/usuarios',
      { email: 'Yves@Exemplo.com', nome: 'Yves', papel: 'admin', senha: SENHA, ...extra },
      { authorization: `Bearer ${TOKEN}` }),
    env,
  })
  return r
}

async function logar(env, extra = {}) {
  const r = await login({
    request: post('/api/auth/login', { email: 'yves@exemplo.com', senha: SENHA, ...extra }),
    env,
  })
  return { r, corpo: await r.json() }
}

test('migration 0003: tenant 1 existe e insert antigo em pedidos cai nele', () => {
  const { db } = criarBanco()
  const tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get('1')
  assert.equal(tenant.slug, 'chocobete')
  assert.equal(tenant.nome, 'ChocoBete')
  assert.equal(tenant.ativo, 1)
  // Cardápios semeados no 0001 ganharam o dono sem ninguém mexer neles.
  assert.deepEqual(
    db.prepare('SELECT tenant_id FROM cardapios ORDER BY id').all().map(l => l.tenant_id),
    ['1', '1'])
  // Insert do código atual, que ainda não conhece tenant_id:
  db.prepare(`INSERT INTO pedidos (uuid, cardapio_id, origem, subtotal_centavos, total_centavos, criado_em, atualizado_em)
              VALUES ('pedido-antigo-1', 'diaadia', 'site', 1400, 1400, 1, 1)`).run()
  assert.equal(db.prepare('SELECT tenant_id FROM pedidos WHERE uuid = ?').get('pedido-antigo-1').tenant_id, '1')
  for (const tabela of ['cardapios', 'itens', 'pedidos', 'pedido_itens']) {
    const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all().map(c => c.name)
    assert.ok(colunas.includes('tenant_id'), `${tabela} sem tenant_id`)
  }
})

test('operacoes: UNIQUE(tenant_id, op_id) barra duplicado no tenant, libera em outro', () => {
  const { db } = criarBanco()
  db.prepare(`INSERT INTO tenants (id, slug, nome, criado_em, atualizado_em) VALUES ('2', 'outra', 'Outra', 0, 0)`).run()
  const inserir = (tenant_id, seq, op_id) => db.prepare(
    `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo, entidade,
                            entidade_uuid, payload, relogio, criado_aparelho_em, recebido_em, resultado)
     VALUES (?, ?, ?, 'ap-1', 'us-1', 'admin', 'pedido.criar', 'pedidos', 'ped-1', '{}', '1.0.ap-1', 1, 2, 'aplicada')`)
    .run(tenant_id, seq, op_id)
  inserir('1', 1, 'op-aaa')
  assert.throws(() => inserir('1', 2, 'op-aaa'), /UNIQUE/) // reenvio não duplica
  inserir('2', 1, 'op-aaa') // mesmo op_id em outra confeitaria é outra operação
  assert.equal(db.prepare('SELECT COUNT(*) n FROM operacoes').get().n, 2)
})

test('flag desligada: login, refresh, eu e usuarios são 404 genérico', async () => {
  const { env } = ambiente({ LOGIN_NOVO: undefined })
  const respostas = [
    await login({ request: post('/api/auth/login', { email: 'yves@exemplo.com', senha: SENHA }), env }),
    await refresh({ request: post('/api/auth/refresh', { refresh_token: 'qualquer' }), env }),
    await eu({ request: get('/api/auth/eu', { authorization: 'Bearer qualquer' }), env }),
    // Nem com ADMIN_TOKEN certo o bootstrap aparece com a flag desligada.
    await criarUsuario({
      request: post('/api/auth/usuarios',
        { email: 'yves@exemplo.com', nome: 'Yves', papel: 'admin', senha: SENHA },
        { authorization: `Bearer ${TOKEN}` }),
      env,
    }),
  ]
  for (const r of respostas) {
    assert.equal(r.status, 404)
    assert.equal((await r.json()).erro, 'Não encontrado')
  }
})

test('usuarios: sem ADMIN_TOKEN é 401, com token cria no tenant 1, duplicado é 409', async () => {
  const { db, env } = ambiente()
  const corpo = { email: 'Yves@Exemplo.com', nome: 'Yves', papel: 'admin', senha: SENHA }

  const sem = await criarUsuario({ request: post('/api/auth/usuarios', corpo), env })
  assert.equal(sem.status, 401)
  const errado = await criarUsuario({
    request: post('/api/auth/usuarios', corpo, { authorization: `Bearer ${'x'.repeat(40)}` }), env,
  })
  assert.equal(errado.status, 401)

  const r = await cadastrarYves(env)
  assert.equal(r.status, 201)
  const texto = await r.text()
  const { usuario } = JSON.parse(texto)
  assert.equal(usuario.tenant_id, '1')
  assert.equal(usuario.email, 'yves@exemplo.com') // normalizado
  assert.equal(usuario.papel, 'admin')
  assert.ok(!texto.includes('senha'), 'resposta vazou senha/hash')

  const linha = db.prepare('SELECT senha_hash FROM usuarios WHERE id = ?').get(usuario.id)
  assert.match(linha.senha_hash, /^pbkdf2-sha256\$100000\$/)
  assert.ok(!linha.senha_hash.includes(SENHA), 'senha_hash contém a senha')
  assert.equal(await conferirSenha(SENHA, linha.senha_hash), true)
  assert.equal(await conferirSenha('outra-senha', linha.senha_hash), false)
  assert.equal(await conferirSenha(SENHA, 'formato-lixo'), false)
  assert.equal(await conferirSenha(SENHA, 'pbkdf2-sha256$abc$x$y'), false)

  const duplicado = await cadastrarYves(env)
  assert.equal(duplicado.status, 409)

  // Validações do bootstrap: papel fora da lista e senha curta não entram.
  for (const invalido of [
    { email: 'bete@exemplo.com', nome: 'Bete', papel: 'dono', senha: SENHA },
    { email: 'bete@exemplo.com', nome: 'Bete', papel: 'vendedor', senha: 'curta' },
    { email: 'não-é-email', nome: 'Bete', papel: 'vendedor', senha: SENHA },
  ]) {
    const ri = await criarUsuario({
      request: post('/api/auth/usuarios', invalido, { authorization: `Bearer ${TOKEN}` }), env,
    })
    assert.equal(ri.status, 422)
  }
})

test('login ok devolve tokens e papel; eu reconhece; adulterado e revogado são 401', async () => {
  const { db, env } = ambiente()
  await cadastrarYves(env)
  const antes = Date.now()
  const { r, corpo } = await logar(env, { aparelho_nome: 'Galaxy A22', plataforma: 'android' })
  assert.equal(r.status, 200)
  assert.equal(corpo.tenant.slug, 'chocobete')
  assert.equal(corpo.usuario.papel, 'admin')
  assert.ok(corpo.acesso_token && corpo.refresh_token && corpo.acesso_token !== corpo.refresh_token)
  assert.ok(corpo.acesso_expira_em >= antes + ACESSO_MS - 1000)
  assert.ok(corpo.acesso_expira_em <= Date.now() + ACESSO_MS + 1000)

  // No banco só hash: o token em si não está gravado em lugar nenhum.
  const sessao = db.prepare('SELECT * FROM sessoes').get()
  assert.equal(sessao.tenant_id, '1')
  assert.equal(sessao.acesso_hash, await hashToken(corpo.acesso_token))
  assert.equal(sessao.refresh_hash, await hashToken(corpo.refresh_token))
  assert.ok(!JSON.stringify(sessao).includes(corpo.acesso_token))

  const rEu = await eu({ request: get('/api/auth/eu', { authorization: `Bearer ${corpo.acesso_token}` }), env })
  assert.equal(rEu.status, 200)
  const identidade = await rEu.json()
  assert.equal(identidade.tenant_id, '1')
  assert.equal(identidade.papel, 'admin')
  assert.equal(identidade.email, 'yves@exemplo.com')
  assert.equal(identidade.aparelho_id, sessao.aparelho_id)

  const adulterado = corpo.acesso_token.slice(0, -1) + (corpo.acesso_token.endsWith('A') ? 'B' : 'A')
  const rAdulterado = await eu({ request: get('/api/auth/eu', { authorization: `Bearer ${adulterado}` }), env })
  assert.equal(rAdulterado.status, 401)
  const rSem = await eu({ request: get('/api/auth/eu'), env })
  assert.equal(rSem.status, 401)

  // Aparelho revogado mata a sessão na hora (acesso e refresh).
  db.prepare('UPDATE aparelhos SET revogado_em = ? WHERE id = ?').run(Date.now(), sessao.aparelho_id)
  const rRevogado = await eu({ request: get('/api/auth/eu', { authorization: `Bearer ${corpo.acesso_token}` }), env })
  assert.equal(rRevogado.status, 401)
  const rRefreshRevogado = await refresh({
    request: post('/api/auth/refresh', { refresh_token: corpo.refresh_token }), env,
  })
  assert.equal(rRefreshRevogado.status, 401)
})

test('isolamento: senha errada e e-mail de outro tenant são o mesmo 401 genérico', async () => {
  const { db, env } = ambiente()
  await cadastrarYves(env)
  // Outra confeitaria com o MESMO e-mail e outra senha.
  db.prepare(`INSERT INTO tenants (id, slug, nome, criado_em, atualizado_em) VALUES ('2', 'outra', 'Outra', 0, 0)`).run()
  db.prepare(`INSERT INTO usuarios (id, tenant_id, email, nome, papel, senha_hash, criado_em, atualizado_em)
              VALUES ('us-outra', '2', 'yves@exemplo.com', 'Yves da Outra', 'vendedor', ?, 0, 0)`)
    .run(await hashSenha('senha-da-outra-456'))

  const errada = await logar(env, { senha: 'senha-errada-789' })
  assert.equal(errada.r.status, 401)
  assert.equal(errada.corpo.erro, 'E-mail ou senha inválidos')

  // A senha da outra confeitaria não abre esta (e vice-versa).
  const cruzada = await logar(env, { senha: 'senha-da-outra-456' })
  assert.equal(cruzada.r.status, 401)
  assert.deepEqual(cruzada.corpo, errada.corpo)
  const cruzada2 = await logar(env, { tenant_slug: 'outra' }) // senha do tenant 1 no tenant 2
  assert.equal(cruzada2.r.status, 401)
  assert.deepEqual(cruzada2.corpo, errada.corpo)

  // E-mail inexistente e tenant inexistente: idêntico, sem enumerar.
  const inexistente = await logar(env, { email: 'ninguem@exemplo.com' })
  assert.equal(inexistente.r.status, 401)
  assert.deepEqual(inexistente.corpo, errada.corpo)
  const semTenant = await logar(env, { tenant_slug: 'nao-existe' })
  assert.equal(semTenant.r.status, 401)
  assert.deepEqual(semTenant.corpo, errada.corpo)

  // E cada um entra na sua: tenant 2 com a senha dele, papel dele.
  const daOutra = await logar(env, { tenant_slug: 'outra', senha: 'senha-da-outra-456' })
  assert.equal(daOutra.r.status, 200)
  assert.equal(daOutra.corpo.tenant.id, '2')
  assert.equal(daOutra.corpo.usuario.papel, 'vendedor')
  const rEu = await eu({
    request: get('/api/auth/eu', { authorization: `Bearer ${daOutra.corpo.acesso_token}` }), env,
  })
  assert.equal((await rEu.json()).tenant_id, '2')
})

test('refresh rotaciona o par e o antigo não vale mais', async () => {
  const { env } = ambiente()
  await cadastrarYves(env)
  const { corpo: par1 } = await logar(env)

  const r2 = await refresh({ request: post('/api/auth/refresh', { refresh_token: par1.refresh_token }), env })
  assert.equal(r2.status, 200)
  const par2 = await r2.json()
  assert.notEqual(par2.acesso_token, par1.acesso_token)
  assert.notEqual(par2.refresh_token, par1.refresh_token)

  // Par antigo morto dos dois lados; par novo vivo.
  const euAntigo = await eu({ request: get('/api/auth/eu', { authorization: `Bearer ${par1.acesso_token}` }), env })
  assert.equal(euAntigo.status, 401)
  const refreshAntigo = await refresh({
    request: post('/api/auth/refresh', { refresh_token: par1.refresh_token }), env,
  })
  assert.equal(refreshAntigo.status, 401)
  const euNovo = await eu({ request: get('/api/auth/eu', { authorization: `Bearer ${par2.acesso_token}` }), env })
  assert.equal(euNovo.status, 200)

  // E a rotação continua: o refresh novo também troca.
  const r3 = await refresh({ request: post('/api/auth/refresh', { refresh_token: par2.refresh_token }), env })
  assert.equal(r3.status, 200)
  const lixo = await refresh({ request: post('/api/auth/refresh', { refresh_token: 'lixo' }), env })
  assert.equal(lixo.status, 401)
})
