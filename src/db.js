import Dexie from 'dexie'
import { TABELAS_COM_UID, uidLegado } from './uids.js'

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
    await db.config.put({ chave, valor: valorSerializavel })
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
  await db.cardapio_pedidos.put(registro)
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
export async function atualizarStatusPedidoCardapio(uuid, status, campos = {}) {
  try { await db.cardapio_pedidos.update(uuid, { status, ...campos }) } catch {}
}

export async function excluirPedidoCardapio(uuid) {
  try { await db.cardapio_pedidos.delete(uuid) } catch {}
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
          canceladoEm: p.status === 'cancelado' ? (p.canceladoEm || atual.canceladoEm || null) : null, producaoData: p.producaoData || null, atualizadoServidorEm: p.atualizadoServidorEm })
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
  'active_timer',     // cronômetro de produção rodando neste aparelho
  'sync_last_change', // quando este aparelho fez a última alteração (desempate no merge)
  'aparelho_perfil',  // nome e tipo (Vendedor/Admin) DESTE aparelho — nunca viaja entre aparelhos
  'd1_pedidos_cursor', // até onde este aparelho já buscou pedidos do site (servidor D1)
  'd1_pedidos_apagar', // pedidos do site apagados aqui que o servidor ainda precisa saber
  'd1_pedidos_status', // mudanças de status deste aparelho que o servidor ainda não recebeu
  'd1_pedidos_edicao', // edições de pedidos do site que o servidor ainda não recebeu
  'etq_impressao_aparelho', // forma de imprimir etiquetas + ajuste de impressão (A/B/C/D) DESTE aparelho
  'd1_publish_config', // SEGREDO: chave de administrador do servidor — nunca vai para backup nem sincronização
  'github_publish_config', // SEGREDO: token do GitHub — nunca vai para backup nem sincronização
]

const ehChaveDoAparelho = (chave) => CONFIG_CHAVES_DO_APARELHO.includes(chave)

export async function exportarDados() {
  const backup = {}
  await db.open()
  for (const table of db.tables) {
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
  for (const table of db.tables) dados[table.name] = await table.toArray()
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
  return db.tables.some(table => Array.isArray(dados[table.name]))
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
