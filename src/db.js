import Dexie from 'dexie'
import { TABELAS_COM_UID, uidLegado } from './uids.js'
import { ENTIDADE_POR_TABELA, entidadeUuidDe, proximoHlc, sanitizarPayload } from './operacoes.js'

export { verificarFilaContraBackup } from './operacoes.js'

export { TABELAS_COM_UID, uidLegado }

const DB_NAME = 'chocobeteDB_v2'
const LEGACY_DB_NAME = 'chocobeteDB'
const MIGRATION_FLAG = '__legacy_migrated__'

export const db = new Dexie(DB_NAME)

db.version(1).stores({
  produtos:  'uuid, nome',
  receitas:  'uuid, nome',
  producoes: 'uuid, data_producao',
  config:    'chave'
})

db.version(2).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, descricao, mes_ref, &hash_duplicidade',
  config:     'chave'
})

db.version(3).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, descricao, mes_ref, &hash_duplicidade',
  config:     'chave'
})

db.version(4).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  config:     'chave'
})

db.version(5).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_id, data',
  config:     'chave'
})

db.version(6).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  config:     'chave'
})

db.version(7).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  notas_fiscais: 'uuid, chave_acesso, data_compra, emitente_cnpj',
  config:     'chave'
})

// v8: remove tabela notas_fiscais (funcionalidade de NF removida)
db.version(8).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  notas_fiscais: null,
  config:     'chave'
})

// v9: adiciona tabelas da Caderneta (fiados da Bete) no mesmo banco
db.version(9).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  // ── Caderneta ──
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  config:     'chave'
})

// db.js - versão 10 com novos campos
db.version(10).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  config:     'chave'
})

// v11: adiciona tabela de pedidos do balcão (cardápio interativo usado em
// tela cheia, com o cliente na sua frente) — guarda cliente, itens, valores
// e status, pra consultar depois o que falta produzir.
db.version(11).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  config:     'chave'
})

// v12: adiciona histórico de preço de VENDA das receitas (preco_sugerido) —
// separado do historico_precos, que registra o custo de COMPRA dos
// ingredientes. Toda vez que o preço sugerido de uma receita muda (seja
// editado direto na tela de Receitas, seja pelo Cardápio) fica registrado
// aqui, com a data, pra dar pra acompanhar a evolução do preço de venda.
db.version(12).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  historico_precos_venda: '++id, receita_uuid, data',
  config:     'chave'
})

// v13: Fase 2 do backup — cada registro das tabelas de ID numérico automático
// (financeiro, caderneta, históricos de preço) ganha um `uid` estável, igual em
// todos os aparelhos. É o que permite juntar (merge) o trabalho de dois
// aparelhos sem que o "id 57" de um seja confundido com o "id 57" do outro.
// Os IDs numéricos continuam existindo e sendo usados pelo app como antes.
// Registros que já existiam ganham um uid DETERMINÍSTICO (derivado da tabela e
// do id): dois aparelhos que partiram do mesmo backup chegam ao mesmo uid.
db.version(13).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  historico_precos_venda: '++id, receita_uuid, data',
  config:     'chave'
}).upgrade(async tx => {
  for (const nome of TABELAS_COM_UID) {
    await tx.table(nome).toCollection().modify(row => {
      if (!row.uid) row.uid = uidLegado(nome, row)
    })
  }
})

// v14: clientes de pedidos (cadastro do Admin; a Caderneta não é tocada)
db.version(14).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  historico_precos_venda: '++id, receita_uuid, data',
  config:     'chave'
  ,clientes_pedidos: 'uuid, nome'
})

// v15: offline-first etapa 2 — fila de operações + meta de sincronização
// DESTE aparelho (ver src/operacoes.js). Tabelas internas: não entram em
// backup/sincronização (TABELAS_DO_APARELHO) e importar um backup não as
// apaga nem as substitui — a fila de um aparelho nunca duplica no outro.
db.version(15).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  historico_precos_venda: '++id, receita_uuid, data',
  config:     'chave',
  clientes_pedidos: 'uuid, nome',
  fila_operacoes: '++seq_local, &op_id, estado, entidade, entidade_uuid, relogio',
  meta_sync: 'chave',
  conflitos_pendentes: '++id, &op_id'
})

// v16: publicação pelo GitHub removida — apaga a config/token que possa ter
// ficado neste aparelho. A chave continua em CONFIG_CHAVES_DO_APARELHO como
// trava: backup antigo que a traga é filtrado e nunca volta a entrar.
db.version(16).stores({
  produtos:   'uuid, nome',
  receitas:   'uuid, nome',
  producoes:  'uuid, data_producao, origem, gerar_financeiro',
  financeiro: '++id, data, valor, tipo, categoria, natureza, escopo, tipo_contabil, descricao, mes_ref, &hash_duplicidade',
  historico_precos: '++id, produto_uuid, data',
  cad_lojas:    '++id, nome',
  cad_clientes: '++id, lojaId, nome',
  cad_fiados:   '++id, clienteId, lojaId, status, dataVenc',
  cardapio_pedidos: 'uuid, cardapioId, status, criadoEm',
  historico_precos_venda: '++id, receita_uuid, data',
  config:     'chave',
  clientes_pedidos: 'uuid, nome',
  fila_operacoes: '++seq_local, &op_id, estado, entidade, entidade_uuid, relogio',
  meta_sync: 'chave',
  conflitos_pendentes: '++id, &op_id'
}).upgrade(async tx => {
  await tx.table('config').delete('github_publish_config')
})

// Tabelas que descrevem ESTE aparelho (fila/meta de sync): fora do backup,
// preservadas ao importar — mesmo espírito de CONFIG_CHAVES_DO_APARELHO.
export const TABELAS_DO_APARELHO = ['fila_operacoes', 'meta_sync', 'conflitos_pendentes']

// Garante `uid` em todo registro novo e não o perde quando o app regrava o
// registro sem esse campo (muito código monta um objeto novo e faz put()).
for (const nome of TABELAS_COM_UID) {
  const tabela = db[nome]
  tabela.hook('creating', function (primKey, obj) {
    if (!obj.uid) obj.uid = (nome === 'financeiro' && obj.hash_duplicidade) ? `h:${obj.hash_duplicidade}` : randomId()
  })
  tabela.hook('updating', function (mods, primKey, obj) {
    if (obj.uid && (!('uid' in mods) || mods.uid === undefined)) return { uid: obj.uid }
  })
}

function randomId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}


// ─── Funil de operações (offline-first etapa 2) ─────────────────────────
// Toda escrita de negócio passa por aqui: a mudança e a operação dela são
// gravadas na MESMA transação Dexie — se o app fechar no meio, ou os dois
// aconteceram ou nenhum. O transporte continua o backup no Drive; a fila
// valida o modelo (verificarFilaContraBackup) até a etapa 3 subir as
// operações pro servidor. Escrita que vem DE FORA (importar backup/merge,
// pedidos do site) não gera operação: ela já é o fato de outro aparelho e
// gerar operação aqui duplicaria o fato quando a fila subir.

async function _metaSyncTx() {
  let meta = await db.meta_sync.get('estado')
  if (!meta) {
    meta = {
      chave: 'estado',
      tenant_id: '1',
      aparelho_id: randomId(),
      cursor_seq: 0,
      ultimo_sync_em: null,
      relogio_hlc: null,
    }
    await db.meta_sync.put(meta)
  }
  return meta
}

/**
 * Anexa uma operação à fila. Precisa ser chamada DENTRO de uma transação
 * que inclua fila_operacoes e meta_sync (registrarOperacao abre uma;
 * transações existentes somam as duas tabelas e chamam isto).
 * Idempotente por op_id: anexar o mesmo op_id de novo devolve a operação
 * já gravada, sem duplicar. config.alterar pendente da mesma chave é
 * coalescida (autosave não inunda a fila; ela ainda não saiu do aparelho).
 */
export async function anexarOperacao({ op_id, tipo, entidade, entidade_uuid, payload = {}, base_versao = null }) {
  if (op_id) {
    const existente = await db.fila_operacoes.where('op_id').equals(op_id).first()
    if (existente) return existente
  }
  const meta = await _metaSyncTx()
  const agora = Date.now()
  const relogio = proximoHlc(meta.relogio_hlc, agora, meta.aparelho_id)
  await db.meta_sync.put({ ...meta, relogio_hlc: relogio })
  const operacao = {
    op_id: op_id || randomId(),
    tipo,
    entidade,
    entidade_uuid: entidade_uuid == null ? null : String(entidade_uuid),
    payload: sanitizarPayload(payload),
    base_versao,
    relogio,
    criado_em: new Date(agora).toISOString(),
    estado: 'pendente',
    tentativas: 0,
    motivo_recusa: null,
  }
  if (tipo === 'config.alterar') {
    const pendente = await db.fila_operacoes
      .where('entidade_uuid').equals(operacao.entidade_uuid)
      .filter(op => op.tipo === 'config.alterar' && op.estado === 'pendente')
      .first()
    if (pendente) {
      const atualizada = { ...pendente, payload: operacao.payload, relogio, criado_em: operacao.criado_em }
      await db.fila_operacoes.put(atualizada)
      return atualizada
    }
  }
  operacao.seq_local = await db.fila_operacoes.add(operacao)
  return operacao
}

/**
 * Funil: abre a transação (tabelas da escrita + fila + meta), aplica a
 * escrita e anexa a(s) operação(ões). `op` pode ser um objeto, uma lista
 * ou função do resultado de `aplicar` (quando a identidade do registro só
 * existe depois de gravar, ex.: id/uid de tabela ++id). Com op_id já na
 * fila, não reaplica nada (idempotência local) e devolve null.
 * Devolve o resultado de `aplicar`, como a escrita devolvia antes.
 */
export async function registrarOperacao(op, aplicar, tabelas = []) {
  const nomes = [...new Set(tabelas.map(t => (typeof t === 'string' ? t : t.name)))]
  const escopo = [...nomes.filter(n => n !== 'fila_operacoes' && n !== 'meta_sync')
    .map(n => db[n]), db.fila_operacoes, db.meta_sync]
  return db.transaction('rw', escopo, async () => {
    if (op && !Array.isArray(op) && typeof op === 'object' && op.op_id) {
      const existente = await db.fila_operacoes.where('op_id').equals(op.op_id).first()
      if (existente) return null
    }
    const resultado = aplicar ? await aplicar() : null
    const ops = (typeof op === 'function' ? await op(resultado) : op) || []
    for (const o of Array.isArray(ops) ? ops : [ops]) {
      if (o) await anexarOperacao(o)
    }
    return resultado
  })
}

export const operacaoDeRegistro = (tabela, tipo, registro) => ({
  tipo,
  entidade: ENTIDADE_POR_TABELA[tabela] || tabela,
  entidade_uuid: entidadeUuidDe(tabela, registro),
  payload: { registro },
})

/** put + operação, mesma transação. Devolve a chave, como o put. */
export async function gravarRegistro(tabela, registro, tipo) {
  return registrarOperacao(
    async () => operacaoDeRegistro(tabela, tipo, await db[tabela].get(registro.uuid ?? registro.id ?? registro.chave) || registro),
    () => db[tabela].put(registro),
    [tabela]
  )
}

/** add + operação (lê de volta pra operação levar o uid gerado). */
export async function adicionarRegistro(tabela, registro, tipo) {
  return registrarOperacao(
    async (chave) => operacaoDeRegistro(tabela, tipo, await db[tabela].get(chave) || registro),
    () => db[tabela].add(registro),
    [tabela]
  )
}

/** bulkPut + uma operação por registro, mesma transação. */
export async function gravarRegistros(tabela, registros, tipo) {
  if (!registros?.length) return []
  return registrarOperacao(
    () => registros.map(r => operacaoDeRegistro(tabela, tipo, r)),
    () => db[tabela].bulkPut(registros),
    [tabela]
  )
}

/** update + operação com o patch, mesma transação. */
export async function atualizarRegistro(tabela, chave, patch, tipo) {
  return registrarOperacao(
    async () => {
      const atual = await db[tabela].get(chave)
      return {
        tipo,
        entidade: ENTIDADE_POR_TABELA[tabela] || tabela,
        entidade_uuid: entidadeUuidDe(tabela, atual) ?? String(chave),
        payload: { patch },
      }
    },
    () => db[tabela].update(chave, patch),
    [tabela]
  )
}

/** delete + operação de apagar (lê antes pra levar a identidade estável). */
export async function apagarRegistro(tabela, chave, tipo, payloadExtra = {}) {
  return registrarOperacao(null, async () => {
      const atual = await db[tabela].get(chave)
      await db[tabela].delete(chave)
      await anexarOperacao({
        tipo,
        entidade: ENTIDADE_POR_TABELA[tabela] || tabela,
        entidade_uuid: entidadeUuidDe(tabela, atual) ?? String(chave),
        payload: payloadExtra,
      })
    },
    [tabela]
  )
}

/** bulkDelete + uma operação de apagar por registro, mesma transação. */
export async function apagarRegistros(tabela, chaves, tipo) {
  if (!chaves?.length) return
  return registrarOperacao(null, async () => {
    const atuais = await db[tabela].bulkGet(chaves)
    await db[tabela].bulkDelete(chaves)
    for (let i = 0; i < chaves.length; i++) {
      await anexarOperacao({
        tipo,
        entidade: ENTIDADE_POR_TABELA[tabela] || tabela,
        entidade_uuid: entidadeUuidDe(tabela, atuais[i]) ?? String(chaves[i]),
        payload: {},
      })
    }
  }, [tabela])
}

/** clear + uma operação de limpar (com os uids que saíram), mesma transação. */
export async function limparTabela(tabela, tipo) {
  return registrarOperacao(null, async () => {
    const atuais = await db[tabela].toArray()
    await db[tabela].clear()
    await anexarOperacao({
      tipo,
      entidade: ENTIDADE_POR_TABELA[tabela] || tabela,
      entidade_uuid: 'todos',
      payload: { quantidade: atuais.length, uids: atuais.map(r => entidadeUuidDe(tabela, r)) },
    })
  }, [tabela])
}

/** Fila pendente em ordem de gravação (a ordem em que a etapa 3 vai subir). */
export async function listarOperacoesPendentes() {
  return db.fila_operacoes.where('estado').equals('pendente').sortBy('seq_local')
}

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function readAllFromStore(idb, storeName) {
  if (!idb.objectStoreNames.contains(storeName)) return []
  const tx = idb.transaction(storeName, 'readonly')
  const store = tx.objectStore(storeName)
  return promisifyRequest(store.getAll())
}

async function openLegacyDatabase() {
  const exists = await Dexie.exists(LEGACY_DB_NAME).catch(() => false)
  if (!exists) return null

  const request = indexedDB.open(LEGACY_DB_NAME)
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      request.transaction?.abort()
      resolve(null)
    }
  })
}

function normalizeProduto(produto) {
  return {
    ...produto,
    uuid: produto.uuid || randomId()
  }
}

function normalizeReceita(receita, produtoIdMap, receitaIdMap) {
  return {
    ...receita,
    uuid: receita.uuid || receitaIdMap.get(receita.id) || randomId(),
    ingredientes: (receita.ingredientes || []).map(ing => ({
      ...ing,
      id: ing.tipo === 'receita'
        ? (receitaIdMap.get(ing.id) || ing.id)
        : (produtoIdMap.get(ing.id) || ing.id)
    }))
  }
}

function normalizeProducao(producao, receitaIdMap) {
  return {
    ...producao,
    uuid: producao.uuid || randomId(),
    receita_id: receitaIdMap.get(producao.receita_id) || producao.receita_id,
    data_producao: producao.data_producao || new Date().toISOString()
  }
}

async function importLegacyData(legacyData) {
  const produtoIdMap = new Map()
  const receitaIdMap = new Map()

  const produtos = (legacyData.produtos || []).map(produto => {
    const normalized = normalizeProduto(produto)
    if (produto.id != null) produtoIdMap.set(produto.id, normalized.uuid)
    if (produto.uuid) produtoIdMap.set(produto.uuid, normalized.uuid)
    return normalized
  })

  const receitasBase = legacyData.receitas || []
  for (const receita of receitasBase) {
    const uuid = receita.uuid || randomId()
    if (receita.id != null) receitaIdMap.set(receita.id, uuid)
    if (receita.uuid) receitaIdMap.set(receita.uuid, uuid)
    else if (receita.id == null) receitaIdMap.set(uuid, uuid)
  }

  const receitas = receitasBase.map(receita => normalizeReceita(receita, produtoIdMap, receitaIdMap))
  const producoes = (legacyData.producoes || []).map(producao => normalizeProducao(producao, receitaIdMap))
  const config = (legacyData.config || []).filter(row => row?.chave)

  await db.transaction('rw', db.tables, async () => {
    await db.produtos.bulkPut(produtos)
    await db.receitas.bulkPut(receitas)
    await db.producoes.bulkPut(producoes)
    if (config.length) await db.config.bulkPut(config)
    await db.config.put({ chave: MIGRATION_FLAG, valor: true })
  })
}

export async function migrateLegacyDbIfNeeded() {
  await db.open()

  const alreadyMigrated = await db.config.get(MIGRATION_FLAG).catch(() => null)
  if (alreadyMigrated?.valor) return

  const currentCounts = await Promise.all([
    db.produtos.count(),
    db.receitas.count(),
    db.producoes.count(),
    db.financeiro.count(),
    db.config.count()
  ])

  const hasCurrentData = currentCounts.some(count => count > 0)
  if (hasCurrentData) {
    await db.config.put({ chave: MIGRATION_FLAG, valor: true })
    return
  }

  const legacyDb = await openLegacyDatabase()
  if (!legacyDb) {
    await db.config.put({ chave: MIGRATION_FLAG, valor: true })
    return
  }

  try {
    const legacyData = {
      produtos: await readAllFromStore(legacyDb, 'produtos'),
      receitas: await readAllFromStore(legacyDb, 'receitas'),
      producoes: await readAllFromStore(legacyDb, 'producoes'),
      config: await readAllFromStore(legacyDb, 'config')
    }
    await importLegacyData(legacyData)
  } finally {
    legacyDb.close()
  }
}

// ─── Config local ──────────────────────────────────────────────
export async function configGet(chave, fallback = null) {
  try {
    const row = await db.config.get(chave)
    return row?.valor ?? fallback
  } catch {
    return fallback
  }
}

/** Grava no banco do aparelho. Devolve true se gravou e false se falhou (quem precisa saber, confere). */
export async function configSet(chave, valor) {
  try {
    const valorSerializavel = valor == null ? valor : JSON.parse(JSON.stringify(valor))
    if (ehChaveDoAparelho(chave)) {
      // Estado/segredo deste aparelho: grava direto, sem operação — não é
      // fato do negócio e nunca pode viajar (nem na fila, nem no backup).
      await db.config.put({ chave, valor: valorSerializavel })
    } else {
      await registrarOperacao({
        tipo: 'config.alterar',
        entidade: 'config',
        entidade_uuid: chave,
        payload: { chave, valor: valorSerializavel },
      }, () => db.config.put({ chave, valor: valorSerializavel }), ['config'])
    }
    return true
  } catch (e) {
    console.warn(`[config] não foi possível gravar "${chave}":`, e)
    return false
  }
}

// ─── Pedidos do balcão (cardápio interativo em tela cheia) ────────────────
/** Salva um pedido fechado ao vivo, no balcão — cliente, itens, valores e
 *  status "pendente" (ainda sem data). "agendado" é o combinado de data/hora com
 *  o cliente; "pronto" diz que o produto já foi feito (lote de Produção, Cozinha
 *  ou marcado à mão) e é independente da data; "entregue" marca que foi
 *  retirado/entregue. Pedidos do mesmo cliente podem sair juntos (entregaJuntoCom). */
export async function salvarPedidoCardapio(pedido) {
  const registro = {
    status: 'pendente',
    agendadoPara: null,
    horaAgendada: null,
    ...pedido,
    uuid: pedido?.uuid || randomId(),
    criadoEm: pedido?.criadoEm || new Date().toISOString(),
  }
  const existente = await db.cardapio_pedidos.get(registro.uuid)
  await gravarRegistro('cardapio_pedidos', registro, existente ? 'pedido.corrigir' : 'pedido.criar')
  return registro
}

/** Lista todos os pedidos salvos, do mais recente pro mais antigo. */
export async function listarPedidosCardapio() {
  try {
    const todos = await db.cardapio_pedidos.toArray()
    return todos.sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))
  } catch {
    return []
  }
}

/** Atualiza o status do pedido ('pendente' | 'agendado' | 'pronto' | 'entregue' | 'cancelado').
 *  `campos` é opcional e só sobrescreve o que for passado (ex.: ao agendar,
 *  manda { agendadoPara, horaAgendada }; ao marcar entregue, não precisa
 *  passar nada — a data/hora combinada continua salva no pedido). */
const TIPO_POR_STATUS_PEDIDO = {
  pendente: 'pedido.corrigir', // confirmar pré-pedido (confirmadoEm vai nos campos)
  agendado: 'pedido.agendar',
  pronto: 'pedido.pronto',
  entregue: 'pedido.entregar',
  cancelado: 'pedido.cancelar',
}

export async function atualizarStatusPedidoCardapio(uuid, status, campos = {}) {
  // Editar itens/valores é correção; mudar só o status é a transição dele.
  const tipo = ('itens' in campos || 'pagoValor' in campos)
    ? 'pedido.corrigir'
    : (TIPO_POR_STATUS_PEDIDO[status] || 'pedido.corrigir')
  try { await atualizarRegistro('cardapio_pedidos', uuid, { status, ...campos }, tipo) } catch {}
}

export async function excluirPedidoCardapio(uuid) {
  try { await apagarRegistro('cardapio_pedidos', uuid, 'pedido.apagar') } catch {}
}

/** Remove daqui os pedidos do SITE que foram apagados no servidor (por outro aparelho). Devolve quantos saíram. */
export async function removerPedidosApagadosNoServidor(uuids, datas = null) {
  let removidos = 0
  await db.transaction('rw', db.cardapio_pedidos, async () => {
    for (const uuid of uuids) {
      const atual = await db.cardapio_pedidos.get(uuid)
      if (atual && atual.origem === 'site') { await db.cardapio_pedidos.delete(uuid); removidos++; if (datas && atual.agendadoPara) datas.add(atual.agendadoPara) }
    }
  })
  return removidos
}

const CAMPOS_EDITAVEIS = ['itens', 'itensTotal', 'entregaValor', 'total', 'valorRestante', 'recebimento', 'endereco', 'obs', 'editadoEm']

/** Importa pedidos do servidor e aplica alterações de status recebidas de outros aparelhos. */
export async function importarPedidosSite(pedidos, datas = null) {
  let novos = 0
  let atualizados = 0
  await db.transaction('rw', db.cardapio_pedidos, async () => {
    for (const p of pedidos) {
      if (!p?.uuid) continue
      const atual = await db.cardapio_pedidos.get(p.uuid)
      if (!atual) { await db.cardapio_pedidos.add(p); novos++; if (datas && p.agendadoPara) datas.add(p.agendadoPara); continue }
      if (atual.origem === 'site' && Number(p.atualizadoServidorEm) > Number(atual.atualizadoServidorEm || 0)) {
        await db.cardapio_pedidos.update(p.uuid, { status: p.status, agendadoPara: p.agendadoPara, horaAgendada: p.horaAgendada, entregueEm: p.status === 'entregue' ? (p.entregueEm || atual.entregueEm || null) : null,
          canceladoEm: p.status === 'cancelado' ? (p.canceladoEm || atual.canceladoEm || null) : null, producaoData: p.producaoData || null,
          canal: p.canal || atual.canal || null, confirmadoEm: p.confirmadoEm || atual.confirmadoEm || null,
          motivoCancelamento: p.status === 'cancelado' ? (p.motivoCancelamento ?? atual.motivoCancelamento ?? null) : null,
          motivoCancelamentoTexto: p.status === 'cancelado' ? (p.motivoCancelamentoTexto ?? atual.motivoCancelamentoTexto ?? null) : null,
          atualizadoServidorEm: p.atualizadoServidorEm })
        // Edição feita em outro aparelho: só vale se for mais nova que a daqui.
        if (p.editadoEm && p.editadoEm > String(atual.editadoEm || '')) {
          const editados = {}
          for (const k of CAMPOS_EDITAVEIS) if (p[k] !== undefined) editados[k] = p[k]
          await db.cardapio_pedidos.update(p.uuid, editados)
        }
        atualizados++
        // Datas de entrega afetadas (a antiga e a nova): o lote agendado delas precisa ser recalculado
        if (datas) for (const x of [atual.agendadoPara, p.agendadoPara]) if (x) datas.add(x)
      }
    }
  })
  return { novos, atualizados }
}

// ─── Rotina de Backup Forte ─────────────────────────────────────
// Chaves da tabela `config` que descrevem O ESTADO DESTE APARELHO (progresso
// de sincronização, cronômetro rodando) e não dados do negócio. Não entram
// no backup e, ao importar um backup, as do aparelho atual são preservadas.
// Antes, elas viajavam no backup: o `sync_ts` de uma versão antiga fazia o app
// achar que o Drive estava "mais novo" e desfazer uma restauração, e o
// cronômetro de um aparelho passava a ser o do outro.
export const CONFIG_CHAVES_DO_APARELHO = [
  'sync_ts',          // quando este aparelho sincronizou (relógio local)
  'sync_remote_ts',   // modifiedTime do arquivo no Drive na última sincronização
  'sync_pending',     // há alterações aqui ainda não enviadas
  'publicacao_pendente', // há edição que afeta o site ainda não publicada (deste aparelho)
  'active_timer',     // cronômetro de produção rodando neste aparelho
  'sync_last_change', // quando este aparelho fez a última alteração (desempate no merge)
  'aparelho_perfil',  // nome e tipo (Vendedor/Admin) DESTE aparelho — nunca viaja entre aparelhos
  'd1_pedidos_cursor', // até onde este aparelho já buscou pedidos do site (servidor D1)
  'd1_pedidos_apagar', // pedidos do site apagados aqui que o servidor ainda precisa saber
  'd1_pedidos_status', // mudanças de status deste aparelho que o servidor ainda não recebeu
  'd1_pedidos_edicao', // edições de pedidos do site que o servidor ainda não recebeu
  'etq_impressao_aparelho', // forma de imprimir etiquetas + ajuste de impressão (A/B/C/D) DESTE aparelho
  'd1_publish_config', // SEGREDO: chave de administrador do servidor — nunca vai para backup nem sincronização
  'github_publish_config', // LEGADO removido (v16 apaga): trava pra backup antigo não reintroduzir o token
  'sync_servidor_piloto', // piloto offline-first ligado NESTE aparelho (etapa 3)
  'sync_servidor_sessao', // SEGREDO: tokens do login novo deste aparelho — nunca viaja
  'admin_pin',        // PIN é trava LOCAL deste aparelho (etapa 4): hash nunca viaja
  'restauracao_manual_pendente', // importação manual ainda não restabelecida no servidor
]

const ehChaveDoAparelho = (chave) => CONFIG_CHAVES_DO_APARELHO.includes(chave)

export async function exportarDados() {
  const backup = {}
  await db.open()
  for (const table of db.tables) {
    if (TABELAS_DO_APARELHO.includes(table.name)) continue
    backup[table.name] = await table.toArray()
  }
  if (Array.isArray(backup.config)) {
    backup.config = backup.config.filter(row => !ehChaveDoAparelho(row?.chave))
  }
  return backup
}

/** Lê todas as tabelas (no mesmo formato de exportarDados) dentro da
 *  transação em curso. */
async function lerTudoAgora() {
  const dados = {}
  for (const table of db.tables) {
    if (TABELAS_DO_APARELHO.includes(table.name)) continue
    dados[table.name] = await table.toArray()
  }
  if (Array.isArray(dados.config)) {
    dados.config = dados.config.filter(row => !ehChaveDoAparelho(row?.chave))
  }
  return dados
}

function linhasComUid(tabela, rows) {
  if (!TABELAS_COM_UID.includes(tabela)) return rows
  return rows.map(r => (r && !r.uid) ? { ...r, uid: uidLegado(tabela, r) } : r)
}

/**
 * Substitui TODOS os dados pelo conteúdo de `backup`.
 *  • Chaves do aparelho (sync_*, timer) são preservadas.
 *  • Registros de backups antigos sem `uid` ganham o uid determinístico.
 *  • `guarda` (opcional): função que recebe o estado ATUAL (lido dentro da
 *    própria transação) e devolve false pra abortar — usada pelo merge pra
 *    garantir que nada foi gravado no banco entre ler e aplicar.
 *    Aborta lançando Error('LOCAL_MUDOU') sem alterar nada.
 */
// Tabelas e chaves de config da Caderneta (o vendedor é quem controla esses dados).
export const TABELAS_CADERNETA = ['cad_lojas', 'cad_clientes', 'cad_fiados']
const ehConfigDaCaderneta = (chave) => typeof chave === 'string' && chave.startsWith('cad_')

/** Um backup reconhecível: objeto com pelo menos uma tabela conhecida como array.
 *  Sem isso, um JSON qualquer (arquivo errado/corrompido) apagaria tudo em silêncio. */
export function backupValido(dados) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return false
  return db.tables.some(table => !TABELAS_DO_APARELHO.includes(table.name) && Array.isArray(dados[table.name]))
}

export async function importarDados(backup, { guarda, manterCaderneta = false } = {}) {
  // Trava na porta de entrada (antes, só as telas validavam): arquivo inválido
  // é recusado sem tocar em nenhum dado.
  if (!backupValido(backup)) throw new Error('BACKUP_INVALIDO')
  return db.transaction('rw', db.tables, async () => {
    if (guarda) {
      const atual = await lerTudoAgora()
      if (!guarda(atual)) throw new Error('LOCAL_MUDOU')
    }
    // Guarda o estado deste aparelho antes de limpar a tabela config.
    const doAparelho = (await db.config.toArray()).filter(row => ehChaveDoAparelho(row?.chave))
    // Backup anterior a esta tabela: mantém os clientes de pedidos que já estão aqui
    const clientesAtuais = Array.isArray(backup?.clientes_pedidos) ? null : await db.clientes_pedidos.toArray()
    // Restauração manual num aparelho Admin: vendas, clientes, lojas e preços
    // ficam como estão aqui (já são os do vendedor, trazidos pelo sync) — o
    // backup antigo não pode voltar por cima deles.
    const catAtual = {}
    if (manterCaderneta) {
      for (const t of TABELAS_CADERNETA) catAtual[t] = await db[t].toArray()
      catAtual.config = (await db.config.toArray()).filter(row => ehConfigDaCaderneta(row?.chave))
    }
    for (const tabela of db.tables.map(table => table.name)) {
      // Fila/meta deste aparelho ficam como estão; se o backup trouxer as
      // de outro aparelho (versão futura), são ignoradas — importar a fila
      // alheia duplicaria operações quando ela subir.
      if (TABELAS_DO_APARELHO.includes(tabela)) continue
      await db[tabela].clear()
      let rows = Array.isArray(backup?.[tabela]) ? backup[tabela] : []
      if (manterCaderneta && TABELAS_CADERNETA.includes(tabela)) rows = catAtual[tabela]
      if (tabela === 'clientes_pedidos' && clientesAtuais) rows = clientesAtuais
      if (tabela === 'config') {
        rows = rows.filter(row => !ehChaveDoAparelho(row?.chave))
        if (manterCaderneta) rows = [...rows.filter(row => !ehConfigDaCaderneta(row?.chave)), ...catAtual.config]
      }
      rows = linhasComUid(tabela, rows)
      if (rows.length) await db[tabela].bulkPut(rows)
    }
    if (doAparelho.length) await db.config.bulkPut(doAparelho)
    await db.config.put({ chave: MIGRATION_FLAG, valor: true })
  })
}

export async function garantirPersistencia() {
  if (navigator.storage && navigator.storage.persist) {
    const isPersisted = await navigator.storage.persisted()
    if (!isPersisted) {
      const granted = await navigator.storage.persist()
      return granted
    }
    return true
  }
  return false
}
