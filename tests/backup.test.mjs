// Backup/restauração de verdade: Dexie real sobre IndexedDB falso (fake-indexeddb,
// já é devDependency). Testa exportarDados/importarDados de src/db.js, não cópias.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { db, exportarDados, importarDados, backupValido, CONFIG_CHAVES_DO_APARELHO } from '../src/db.js'

async function limparTudo() {
  await db.open()
  for (const t of db.tables) await t.clear()
}

async function semear() {
  await limparTudo()
  await db.produtos.bulkPut([
    { uuid: 'prod-1', nome: 'Cacau 70%', estoque: 12.5 },
    { uuid: 'prod-2', nome: 'Leite condensado', estoque: 30 },
  ])
  await db.receitas.put({ uuid: 'rec-1', nome: 'Trufa de café', preco_sugerido: 7 })
  await db.cad_clientes.put({ nome: 'Cliente Fiado', lojaId: 1 })
  await db.config.bulkPut([
    { chave: 'pix_chave', valor: 'loja@exemplo.com' },
    // Segredos e estado do aparelho: nunca podem viajar no backup
    { chave: 'd1_publish_config', valor: { token: 'SEGREDO-D1' } },
    { chave: 'github_publish_config', valor: { token: 'SEGREDO-GH' } }, // legado removido: trava anti-reintrodução
    { chave: 'aparelho_perfil', valor: { nome: 'Celular da Bete', papel: 'vendedor' } },
    { chave: 'sync_ts', valor: '2026-12-30T00:00:00.000Z' },
    { chave: 'active_timer', valor: { rodando: true } },
    // PIN: por desenho (store/aparelho.js) é dado do negócio e viaja — mas só o hash
    { chave: 'admin_pin', valor: { v: 2, salt: 'abc', iter: 150000, hash: 'deadbeef' } },
  ])
}

beforeEach(semear)

test('backup ida-e-volta preserva os dados do negócio', async () => {
  const backup = await exportarDados()
  const copia = JSON.parse(JSON.stringify(backup)) // como arquivo/Drive: só JSON

  await limparTudo()
  await db.produtos.put({ uuid: 'outro', nome: 'Não deve sobrar' })

  await importarDados(copia)
  const produtos = await db.produtos.toArray()
  assert.deepEqual(produtos.map(p => p.uuid).sort(), ['prod-1', 'prod-2'])
  assert.equal((await db.receitas.get('rec-1')).preco_sugerido, 7)
  assert.equal((await db.config.get('pix_chave')).valor, 'loja@exemplo.com')
  assert.equal((await db.cad_clientes.toArray())[0].nome, 'Cliente Fiado')
})

test('segredos e estado do aparelho NÃO entram no backup', async () => {
  const backup = await exportarDados()
  const chaves = backup.config.map(r => r.chave)
  for (const proibida of ['d1_publish_config', 'github_publish_config', 'aparelho_perfil', 'sync_ts', 'active_timer']) {
    assert.ok(!chaves.includes(proibida), `${proibida} vazou pro backup`)
    assert.ok(CONFIG_CHAVES_DO_APARELHO.includes(proibida))
  }
  assert.ok(!JSON.stringify(backup).includes('SEGREDO'), 'valor de segredo vazou pro backup')
  // O PIN viaja só como hash PBKDF2 (desenho documentado em store/aparelho.js)
  const pin = backup.config.find(r => r.chave === 'admin_pin')
  assert.deepEqual(Object.keys(pin.valor).sort(), ['hash', 'iter', 'salt', 'v'])
})

test('restaurar preserva segredos/perfil DESTE aparelho, mesmo se o arquivo trouxer outros', async () => {
  const backup = await exportarDados()
  // Arquivo adulterado/antigo tentando injetar segredo e trocar o perfil do aparelho
  backup.config.push(
    { chave: 'github_publish_config', valor: { token: 'TOKEN-LEGADO' } },
    { chave: 'd1_publish_config', valor: { token: 'TOKEN-DO-OUTRO' } },
    { chave: 'aparelho_perfil', valor: { nome: 'Invasor', papel: 'admin' } },
  )
  await importarDados(backup)
  assert.equal((await db.config.get('d1_publish_config')).valor.token, 'SEGREDO-D1')
  assert.equal((await db.config.get('aparelho_perfil')).valor.nome, 'Celular da Bete')
  // Token legado do backup não volta (publicação pelo GitHub removida)
  assert.ok(!(await exportarDados()).config.some(r => r.chave === 'github_publish_config'))
})

test('arquivo inválido é recusado sem apagar nada', async () => {
  for (const lixo of [null, undefined, 42, 'texto', [], {}, { outra_coisa: [] }, { produtos: 'não-array' }]) {
    assert.equal(backupValido(lixo), false, `aceitou ${JSON.stringify(lixo)}`)
    await assert.rejects(() => importarDados(lixo), /BACKUP_INVALIDO/)
  }
  assert.equal(await db.produtos.count(), 2, 'dado sumiu após recusa')
  assert.equal((await db.config.get('d1_publish_config')).valor.token, 'SEGREDO-D1')
})

test('backup parcial/antigo (só algumas tabelas) restaura sem quebrar', async () => {
  await importarDados({ produtos: [{ uuid: 'velho-1', nome: 'Do backup antigo' }] })
  assert.deepEqual((await db.produtos.toArray()).map(p => p.uuid), ['velho-1'])
  assert.equal(await db.receitas.count(), 0)
  // Segredo do aparelho sobrevive mesmo a backup que nem tem tabela config
  assert.equal((await db.config.get('d1_publish_config')).valor.token, 'SEGREDO-D1')
})

test('manterCaderneta: restauração no Admin não volta vendas/clientes no tempo', async () => {
  const backup = await exportarDados()
  backup.cad_clientes = [{ nome: 'Cliente antigo do arquivo', lojaId: 1 }]
  backup.produtos = [{ uuid: 'prod-9', nome: 'Produto do arquivo' }]
  await importarDados(backup, { manterCaderneta: true })
  assert.equal((await db.cad_clientes.toArray())[0].nome, 'Cliente Fiado')
  assert.deepEqual((await db.produtos.toArray()).map(p => p.uuid), ['prod-9'])
})

test('registro antigo sem uid ganha uid determinístico na restauração', async () => {
  const backup = { financeiro: [{ id: 7, data: '2026-12-01', valor: 10, descricao: 'Venda' }] }
  await importarDados(backup)
  const [linha] = await db.financeiro.toArray()
  assert.ok(linha.uid, 'ficou sem uid')
  const uid1 = linha.uid
  await importarDados(backup) // restaurar de novo: mesmo uid (merge não duplica)
  assert.equal((await db.financeiro.toArray())[0].uid, uid1)
})

test('guarda do merge aborta sem alterar nada se o local mudou', async () => {
  const backup = await exportarDados()
  backup.produtos = [{ uuid: 'prod-x', nome: 'Não deve entrar' }]
  await assert.rejects(() => importarDados(backup, { guarda: () => false }), /LOCAL_MUDOU/)
  assert.equal(await db.produtos.count(), 2)
})
