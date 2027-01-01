// Sync com o servidor (offline-first, ETAPA 4 — servidor é a verdade).
//
// Atrás de duas chaves: a flag do servidor (LOGIN_NOVO + SYNC_NOVO no Pages)
// e o login ligado NESTE aparelho (config do aparelho, fora do backup).
// O Drive não sincroniza mais: é só exportação/importação manual com travas.
// Restaurar um aparelho = baixar o snapshot do servidor (caminho principal);
// arquivo/Drive são recuperação manual, nunca transporte entre aparelhos.
//
// Fluxo: login novo uma vez -> Admin envia o snapshot inicial (baseline) ->
// cada aparelho envia a fila em ordem e aplica o delta (estado resultante
// que o servidor decidiu, sem recalcular regra aqui). Operação recusada ou
// em conflito sai da fila para `conflitos_pendentes`, visível, sem travar as
// seguintes. Custo já vem filtrado pelo papel do servidor.
import {
  db, configGet, configSet, exportarDados, listarOperacoesPendentes,
  CONFIG_CHAVES_DO_APARELHO,
} from '../db.js'
import { TABELA_POR_ENTIDADE, entidadeUuidDe, sanitizarPayload } from '../operacoes.js'
import {
  subirFotosLocais, resolverReferenciasFoto, rebaixarReferenciasFoto,
  hashesReferenciados,
} from './fotosServidor.js'

export const CHAVE_PILOTO = 'sync_servidor_piloto'
export const CHAVE_SESSAO = 'sync_servidor_sessao'
const LOTE_OPERACOES = 50
const LOTE_BASELINE = 100
const MAX_RODADAS = 40

let sincronizando = null

// Sem teto, um fetch iniciado offline (ou com a rede voltando "pela
// metade") podia ficar pendurado para sempre: a promessa do sync nunca
// assentava, todo sync seguinte devolvia a MESMA promessa travada e a
// fila só saía na mão, em Dados e backup. Com timeout, a tentativa
// falha, a fila fica guardada e o retry da store tenta de novo.
const TIMEOUT_FETCH_MS = 20_000
const fetchPadrao = (url, opcoes = {}) => {
  if (opcoes.signal || typeof AbortController === 'undefined') {
    return globalThis.fetch(url, opcoes)
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_FETCH_MS)
  return globalThis.fetch(url, { ...opcoes, signal: ctrl.signal })
    .catch((e) => {
      if (e?.name === 'AbortError') {
        const erro = new Error('O servidor demorou demais para responder. A fila continua guardada.')
        erro.timeout = true
        throw erro
      }
      throw e
    })
    .finally(() => clearTimeout(timer))
}

async function metaAtual() {
  let meta = await db.meta_sync.get('estado')
  if (!meta) {
    meta = {
      chave: 'estado', tenant_id: '1',
      aparelho_id: globalThis.crypto?.randomUUID?.() || `ap-${Date.now()}`,
      cursor_seq: 0, ultimo_sync_em: null, relogio_hlc: null,
    }
    await db.meta_sync.put(meta)
  }
  return meta
}

async function gravarMeta(patch) {
  const meta = await metaAtual()
  const nova = { ...meta, ...patch }
  await db.meta_sync.put(nova)
  return nova
}

export async function estadoPilotoSync() {
  const [piloto, sessao, meta, pendentes, conflitos] = await Promise.all([
    configGet(CHAVE_PILOTO, false),
    configGet(CHAVE_SESSAO, null),
    metaAtual(),
    db.fila_operacoes.where('estado').equals('pendente').count(),
    db.conflitos_pendentes.count(),
  ])
  return {
    piloto: !!piloto,
    logado: !!sessao?.refresh_token,
    papel: sessao?.usuario?.papel || null,
    email: sessao?.usuario?.email || null,
    aparelhoId: sessao?.aparelho_id || null,
    cursor: meta.cursor_seq || 0,
    ultimoSyncEm: meta.ultimo_sync_em || null,
    baselineFeita: !!meta.baseline_feita,
    pendentes,
    // Contagem do servidor (todos os aparelhos) quando já sincronizou;
    // antes disso, o que este aparelho guardou localmente.
    conflitos: Number.isInteger(meta.conflitos_servidor)
      ? meta.conflitos_servidor : conflitos,
  }
}

async function chamarApi(caminho, corpo, { sessao = null, adminToken = '', fetchFn = fetchPadrao, metodo = 'POST' } = {}) {
  const bearer = sessao?.acesso_token || adminToken
  const resposta = await fetchFn(caminho, {
    method: metodo,
    headers: {
      ...(metodo === 'GET' ? {} : { 'content-type': 'application/json' }),
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
    },
    ...(metodo === 'GET' ? {} : { body: JSON.stringify(corpo) }),
  })
  const dados = await resposta.json().catch(() => ({}))
  if (!resposta.ok) {
    const erro = new Error(dados.erro || `Servidor respondeu ${resposta.status}`)
    erro.status = resposta.status
    throw erro
  }
  return dados
}

/** Login do piloto neste aparelho. Tokens ficam só aqui (config do aparelho). */
export async function loginSyncServidor(email, senha, { fetchFn = fetchPadrao, aparelhoNome = '' } = {}) {
  // Nome do aparelho na lista do Admin: o nome que a pessoa deu a este
  // aparelho ("Celular da Bete"), sem ela precisar digitar de novo.
  const perfilAparelho = aparelhoNome ? null : await configGet('aparelho_perfil', null).catch(() => null)
  const dados = await chamarApi('/api/auth/login', {
    email, senha,
    aparelho_nome: aparelhoNome || perfilAparelho?.nome || '',
    plataforma: 'pwa',
  }, { fetchFn })
  const sessao = {
    acesso_token: dados.acesso_token,
    refresh_token: dados.refresh_token,
    acesso_expira_em: dados.acesso_expira_em,
    aparelho_id: dados.aparelho_id || null,
    tenant: dados.tenant,
    usuario: dados.usuario,
  }
  await configSet(CHAVE_SESSAO, sessao)
  await configSet(CHAVE_PILOTO, true)
  await gravarMeta({ tenant_id: String(dados.tenant?.id || '1'), papel: dados.usuario?.papel || null })
  return sessao
}

/**
 * Bootstrap do piloto: cria usuário Admin/Vendedor sem comando, pelo cartão
 * do piloto em Ajustes. O ADMIN_TOKEN é usado só nesta chamada, em memória:
 * nunca é gravado em config/backup/operação nem logado aqui. Quem chama
 * limpa o campo ao fechar o cartão.
 */
export async function criarUsuarioPiloto(
  { adminToken, nome, email, senha, papel },
  { fetchFn = fetchPadrao } = {},
) {
  const dados = await chamarApi('/api/auth/usuarios',
    { nome, email, senha, papel }, { adminToken, fetchFn })
  // Checklist de primeiros passos: vendedor criado conta como convidado
  // (não há endpoint de listar usuários para derivar isso depois).
  if (papel === 'vendedor') await configSet('vendedor_convidado', true).catch(() => {})
  return dados.usuario
}

export async function desligarPilotoSync() {
  await configSet(CHAVE_PILOTO, false)
  await configSet(CHAVE_SESSAO, null)
}

async function renovarSessao(sessao, fetchFn) {
  let dados
  try {
    dados = await chamarApi('/api/auth/refresh',
      { refresh_token: sessao.refresh_token }, { fetchFn })
  } catch (e) {
    if (e.status === 401) {
      const erro = new Error(
        'A sessão deste aparelho não vale mais (pode ter sido revogada pelo Admin). ' +
        'Entre de novo com e-mail e senha; a fila offline continua guardada aqui.')
      erro.status = 401
      erro.sessaoRevogada = true
      throw erro
    }
    throw e
  }
  const nova = { ...sessao, ...dados }
  await configSet(CHAVE_SESSAO, nova)
  return nova
}

async function chamarSync(corpo, fetchFn) {
  let sessao = await configGet(CHAVE_SESSAO, null)
  if (!sessao?.refresh_token) throw new Error('Faça login no servidor neste aparelho.')
  if (!sessao.acesso_token || Date.now() > Number(sessao.acesso_expira_em || 0) - 30_000) {
    sessao = await renovarSessao(sessao, fetchFn)
  }
  try {
    return await chamarApi('/api/sync', corpo, { sessao, fetchFn })
  } catch (e) {
    if (e.status !== 401) throw e
    sessao = await renovarSessao(sessao, fetchFn)
    return chamarApi('/api/sync', corpo, { sessao, fetchFn })
  }
}

async function chamarAutenticado(caminho, corpo, { fetchFn = fetchPadrao, metodo = 'POST' } = {}) {
  let sessao = await configGet(CHAVE_SESSAO, null)
  if (!sessao?.refresh_token) throw new Error('Faça login no servidor neste aparelho.')
  if (!sessao.acesso_token || Date.now() > Number(sessao.acesso_expira_em || 0) - 30_000) {
    sessao = await renovarSessao(sessao, fetchFn)
  }
  try {
    return await chamarApi(caminho, corpo, { sessao, fetchFn, metodo })
  } catch (e) {
    if (e.status !== 401) throw e
    sessao = await renovarSessao(sessao, fetchFn)
    return chamarApi(caminho, corpo, { sessao, fetchFn, metodo })
  }
}

/**
 * Token de acesso válido da sessão deste aparelho (renova se venceu),
 * para os serviços de foto chamarem /api/fotos com a identidade da loja.
 * Sem login do sync, devolve null e a foto segue pelo caminho antigo.
 */
export async function tokenAcessoServidor({ fetchFn = fetchPadrao } = {}) {
  let sessao = await configGet(CHAVE_SESSAO, null)
  if (!sessao?.refresh_token) return null
  if (!sessao.acesso_token || Date.now() > Number(sessao.acesso_expira_em || 0) - 30_000) {
    sessao = await renovarSessao(sessao, fetchFn)
  }
  return {
    token: sessao.acesso_token,
    tenant_id: String(sessao.tenant?.id || '1'),
    papel: sessao.usuario?.papel || null,
  }
}

// Fotos locais sobem pro R2 da loja ANTES de operação/baseline com a
// referência delas. Devolve os hashes que ficaram sem foto no servidor
// (R2 não configurado ou foto recusada): a referência deles é rebaixada
// pro marcador antigo no envio, e o sync não trava por causa de foto.
// Falha de rede/servidor lança: fila intacta, tenta no próximo sync.
async function prepararFotosParaSync(fetchFn, resumo) {
  const dados = await exportarDados()
  const acesso = await tokenAcessoServidor({ fetchFn })
  const meta = await metaAtual()
  const cache = meta.fotos_confirmadas?.tenant_id === acesso?.tenant_id
    ? new Set(meta.fotos_confirmadas.hashes || [])
    : new Set()
  const subida = await subirFotosLocais(dados, {
    token: acesso?.token, fetchFn, jaConfirmadas: cache,
  })
  if (resumo) {
    resumo.fotosEnviadas = subida.enviadas
    resumo.fotosIndisponiveis = subida.indisponivel
  }
  if (acesso && subida.confirmadas.size) {
    const hashes = [...new Set([...cache, ...subida.confirmadas])].slice(-500)
    await gravarMeta({
      fotos_confirmadas: { tenant_id: acesso.tenant_id, hashes },
    })
  }
  const semFoto = new Set(subida.recusadas)
  if (subida.indisponivel) {
    // Sem R2, nenhuma referência nova vale: rebaixa todas as que os
    // dados locais e a fila carregam.
    for (const hash of hashesReferenciados(sanitizarPayload(dados))) semFoto.add(hash)
    for (const op of await listarOperacoesPendentes()) {
      for (const hash of hashesReferenciados(op.payload)) semFoto.add(hash)
    }
  }
  return semFoto
}

/**
 * Conflitos esperando decisão (só Admin; o servidor recusa Vendedor).
 * Lista o que cada aparelho tentou e o estado atual do servidor.
 */
export async function listarConflitosServidor({ fetchFn = fetchPadrao } = {}) {
  const dados = await chamarAutenticado('/api/sync/conflitos', null, { fetchFn, metodo: 'GET' })
  if (Number.isInteger(dados.total_pendentes)) {
    await gravarMeta({ conflitos_servidor: dados.total_pendentes })
  }
  // Reconcilia o registro local: conflito já decidido (aqui ou em outro
  // aparelho do Admin) sai da contagem deste aparelho também.
  const pendentesIds = new Set((dados.conflitos || []).map(c => c.op_id))
  for (const c of await db.conflitos_pendentes.toArray()) {
    if (!pendentesIds.has(c.op_id)) await db.conflitos_pendentes.delete(c.id)
  }
  return dados
}

/**
 * Decide um conflito: 'manter_servidor' ou 'aplicar_operacao'. A decisão
 * vira operação no servidor; aqui só limpa o registro local deste
 * aparelho e atualiza a contagem. Quem chama sincroniza depois para
 * receber o estado resultante (quando aplicar muda algo).
 */
export async function decidirConflitoServidor(id, decisao, { fetchFn = fetchPadrao } = {}) {
  const dados = await chamarAutenticado('/api/sync/conflitos', { id, decisao }, { fetchFn })
  const local = await db.conflitos_pendentes.toArray()
  for (const c of local) {
    // O id do conflito no servidor não é o op_id local; a lista recém-
    // buscada é quem diz qual saiu. Sem correspondência segura, o sync
    // seguinte reconcilia pela contagem do servidor.
    if (c.conflito_id === id) await db.conflitos_pendentes.delete(c.id)
  }
  if (Number.isInteger(dados.total_pendentes)) {
    await gravarMeta({ conflitos_servidor: dados.total_pendentes })
  }
  return dados
}

/** Aparelhos da loja (só Admin; servidor recusa Vendedor com 403). */
export async function listarAparelhosServidor({ fetchFn = fetchPadrao } = {}) {
  return chamarAutenticado('/api/auth/aparelhos', null, { fetchFn, metodo: 'GET' })
}

/**
 * Revoga um aparelho (só Admin): sessões dele morrem na hora e a fila
 * offline que ainda estiver lá não sobe mais. Não apaga dado nenhum do
 * servidor nem do aparelho revogado — ele só perde o acesso.
 */
export async function revogarAparelhoServidor(id, { fetchFn = fetchPadrao } = {}) {
  return chamarAutenticado('/api/auth/aparelhos', { id }, { fetchFn })
}

// ── Aplicar estado que veio do servidor ───────────────────────────────────
// O servidor manda o estado resultante; aqui só grava no cache local, sem
// gerar operação nova (fato de outro aparelho não pode duplicar na fila).

const MARCADOR_IMAGEM = '[imagem omitida da operação]'

async function aplicarEstado(estado, cache) {
  const tabela = TABELA_POR_ENTIDADE[estado.entidade]
  if (!tabela || !db[tabela]) return
  const uuid = String(estado.entidade_uuid)
  if (estado.entidade === 'config') {
    if (estado.apagado) await db.config.delete(uuid)
    else if (estado.dados && 'valor' in estado.dados) {
      await db.config.put({ chave: uuid, valor: estado.dados.valor })
    }
    return
  }
  if (!cache.has(tabela)) {
    const mapa = new Map()
    for (const r of await db[tabela].toArray()) mapa.set(entidadeUuidDe(tabela, r), r)
    cache.set(tabela, mapa)
  }
  const mapa = cache.get(tabela)
  const atual = mapa.get(uuid)
  if (estado.apagado) {
    if (atual) await db[tabela].delete(atual.uuid ?? atual.id ?? atual.chave)
    mapa.delete(uuid)
    return
  }
  const dados = { ...(estado.dados || {}) }
  for (const [chave, v] of Object.entries(dados)) {
    if (v === MARCADOR_IMAGEM) delete dados[chave] // foto local fica como está
  }
  if (atual && 'id' in atual) dados.id = atual.id // id numérico é local, nunca do outro aparelho
  else if (!atual && tabela !== 'produtos' && tabela !== 'receitas' &&
           tabela !== 'producoes' && tabela !== 'cardapio_pedidos' &&
           tabela !== 'clientes_pedidos') {
    delete dados.id // tabela ++id: o banco daqui numera; o uid é a identidade
  }
  const gravado = atual ? { ...atual, ...dados } : dados
  const chave = await db[tabela].put(gravado)
  mapa.set(uuid, { ...gravado, ...(gravado.id == null && typeof chave === 'number' ? { id: chave } : {}) })
}

/** Aplica delta/snapshot sem gerar operação. Exportado para teste. */
export async function aplicarEstadosServidor(estados, { preservarPendentes = true } = {}) {
  const pendentes = preservarPendentes ? await listarOperacoesPendentes() : []
  const comPendenteLocal = new Set(pendentes.map(op => `${op.entidade}:${op.entidade_uuid}`))
  let aplicados = 0
  let pulados = 0
  const tabelas = [...new Set((estados || [])
    .map(e => TABELA_POR_ENTIDADE[e.entidade]).filter(t => t && db[t]))]
  if (!tabelas.length) return { aplicados, pulados }
  const cache = new Map()
  await db.transaction('rw', tabelas.map(t => db[t]), async () => {
    for (const estado of estados || []) {
      // Edição local mais nova ainda na fila: não reverte a tela agora; o
      // resultado da própria operação traz o estado final quando ela subir.
      if (comPendenteLocal.has(`${estado.entidade}:${estado.entidade_uuid}`)) {
        pulados++
        continue
      }
      await aplicarEstado(estado, cache)
      aplicados++
    }
  })
  return { aplicados, pulados }
}

async function aplicarRespostaSync(resposta, fetchFn = fetchPadrao) {
  const estadosBrutos = []
  for (const item of resposta.delta || []) estadosBrutos.push(...(item.estados || []))
  if (resposta.snapshot?.registros) estadosBrutos.push(...resposta.snapshot.registros)
  // Referência de foto baixa do R2 da loja e volta a ser dataURL local;
  // a que não baixar vira marcador e preserva a foto deste aparelho.
  const acesso = await tokenAcessoServidor({ fetchFn }).catch(() => null)
  const estados = await resolverReferenciasFoto(
    estadosBrutos, { token: acesso?.token, fetchFn })
  const { aplicados, pulados } = await aplicarEstadosServidor(estados)

  let confirmadas = 0
  let conflitos = 0
  for (const resultado of resposta.resultados || []) {
    const op = await db.fila_operacoes.where('op_id').equals(resultado.op_id).first()
    if (!op) continue
    if (resultado.resultado === 'aplicada') {
      await db.fila_operacoes.delete(op.seq_local)
      confirmadas++
    } else {
      // Recusada/conflito: sai da fila (não trava as seguintes) e fica visível.
      await db.transaction('rw', db.fila_operacoes, db.conflitos_pendentes, async () => {
        await db.fila_operacoes.delete(op.seq_local)
        await db.conflitos_pendentes.put({
          op_id: op.op_id, tipo: op.tipo, entidade: op.entidade,
          entidade_uuid: op.entidade_uuid, resultado: resultado.resultado,
          motivo: resultado.motivo || 'sem motivo informado',
          seq: resultado.seq || null, payload: op.payload,
          criado_em: new Date().toISOString(),
        })
      })
      conflitos++
    }
  }
  return { aplicados, pulados, confirmadas, conflitos }
}

function operacaoParaServidor(op, hashesSemFoto = new Set()) {
  return {
    op_id: op.op_id,
    tipo: op.tipo,
    entidade: op.entidade,
    entidade_uuid: op.entidade_uuid,
    payload: hashesSemFoto.size
      ? rebaixarReferenciasFoto(op.payload, hashesSemFoto) : op.payload,
    base_versao: op.base_versao ?? null,
    relogio: op.relogio,
    criado_em_ms: Date.parse(op.criado_em) || Date.now(),
  }
}

/** Registros locais para o snapshot inicial do Admin (sem foto/segredo). */
export async function prepararBaselineLocal() {
  const dados = await exportarDados()
  const registros = []
  for (const [tabela, linhas] of Object.entries(dados)) {
    const entidade = Object.entries(TABELA_POR_ENTIDADE)
      .find(([, t]) => t === tabela)?.[0]
    if (!entidade || !Array.isArray(linhas)) continue
    for (const linha of linhas) {
      const uuid = entidadeUuidDe(tabela, linha)
      if (!uuid) continue
      if (entidade === 'config' && uuid === 'admin_pin') continue
      registros.push({
        entidade, entidade_uuid: uuid,
        dados: sanitizarPayload(linha),
      })
    }
  }
  return registros
}

// Lote respeita contagem E tamanho: registro grande não estoura o corpo.
function agruparPorTamanho(itens, maxItens, maxBytes = 350_000) {
  const lotes = []
  let lote = []
  let bytes = 0
  for (const item of itens) {
    const tamanho = JSON.stringify(item).length
    if (lote.length && (lote.length >= maxItens || bytes + tamanho > maxBytes)) {
      lotes.push(lote)
      lote = []
      bytes = 0
    }
    lote.push(item)
    bytes += tamanho
  }
  if (lote.length) lotes.push(lote)
  return lotes
}

async function garantirBaseline(fetchFn, resumo, hashesSemFoto = new Set()) {
  const meta = await metaAtual()
  if (meta.baseline_feita) return
  const sessao = await configGet(CHAVE_SESSAO, null)
  // Primeiro pergunta o estado do servidor (snapshot paginado é aplicado no
  // laço principal). Se já há baseline, este aparelho só recebe.
  const sonda = await chamarSync(
    { sync_v: 1, cursor: meta.cursor_seq || 0, operacoes: [], snapshot: {} }, fetchFn)
  resumo.rodadas++
  if (sonda.snapshot?.baseline_feita || sonda.snapshot?.registros?.length) {
    // Snapshot paginado: a sonda é só a primeira página. Sem buscar as
    // seguintes aqui, o cursor avançava e o resto nunca descia (aparelho
    // novo entrando depois de já haver operações no servidor).
    let snapshot = sonda.snapshot
    let aplicado = await aplicarRespostaSync(sonda, fetchFn)
    resumo.recebidos += aplicado.aplicados
    while (snapshot?.tem_mais && resumo.rodadas < MAX_RODADAS) {
      const pagina = await chamarSync({
        sync_v: 1, cursor: sonda.cursor, operacoes: [],
        snapshot: { snapshot_seq: snapshot.snapshot_seq, depois: snapshot.depois },
      }, fetchFn)
      resumo.rodadas++
      aplicado = await aplicarRespostaSync(pagina, fetchFn)
      resumo.recebidos += aplicado.aplicados
      snapshot = pagina.snapshot
    }
    await gravarMeta({
      baseline_feita: true, snapshot_recebido: true,
      cursor_seq: sonda.snapshot.snapshot_seq,
    })
    return
  }
  if (sessao?.usuario?.papel !== 'admin') {
    // Bete não semeia o servidor: espera o Admin enviar o snapshot inicial.
    resumo.baselinePendente = true
    return
  }
  const registrosBrutos = await prepararBaselineLocal()
  const registros = hashesSemFoto.size
    ? rebaixarReferenciasFoto(registrosBrutos, hashesSemFoto) : registrosBrutos
  for (const lote of agruparPorTamanho(registros, LOTE_BASELINE)) {
    await chamarSync({
      sync_v: 1, cursor: meta.cursor_seq || 0, operacoes: [],
      snapshot_enviar: lote,
      // Total declarado: o servidor recusa baseline bem menor que o que
      // já tem (trava de regressão anti-sobrescrita silenciosa).
      snapshot_total: registros.length,
    }, fetchFn)
    resumo.rodadas++
    resumo.baselineEnviados += lote.length
  }
  await gravarMeta({ baseline_feita: true })
}

async function sincronizarAgora(fetchFn) {
  const resumo = {
    enviadas: 0, confirmadas: 0, conflitos: 0, recebidos: 0,
    baselineEnviados: 0, baselinePendente: false, rodadas: 0, cursor: 0,
  }
  const hashesSemFoto = await prepararFotosParaSync(fetchFn, resumo)
  await garantirBaseline(fetchFn, resumo, hashesSemFoto)

  for (let rodada = 0; rodada < MAX_RODADAS; rodada++) {
    const meta = await metaAtual()
    const pendentes = agruparPorTamanho(
      (await listarOperacoesPendentes())
        .map(op => operacaoParaServidor(op, hashesSemFoto)), LOTE_OPERACOES)[0] || []
    const precisaSnapshot = !meta.snapshot_recebido && (meta.cursor_seq || 0) === 0
    const resposta = await chamarSync({
      sync_v: 1,
      cursor: meta.cursor_seq || 0,
      operacoes: pendentes,
      ...(precisaSnapshot ? { snapshot: {} } : {}),
    }, fetchFn)
    resumo.rodadas++
    if (Number.isInteger(resposta.conflitos_pendentes)) {
      await gravarMeta({ conflitos_servidor: resposta.conflitos_pendentes })
    }
    resumo.enviadas += pendentes.length
    const aplicado = await aplicarRespostaSync(resposta, fetchFn)
    resumo.confirmadas += aplicado.confirmadas
    resumo.conflitos += aplicado.conflitos
    resumo.recebidos += aplicado.aplicados

    // Snapshot paginado: continua de onde parou antes de avançar o cursor.
    let snapshot = resposta.snapshot
    while (snapshot?.tem_mais && resumo.rodadas < MAX_RODADAS) {
      const pagina = await chamarSync({
        sync_v: 1, cursor: resposta.cursor, operacoes: [],
        snapshot: { snapshot_seq: snapshot.snapshot_seq, depois: snapshot.depois },
      }, fetchFn)
      resumo.rodadas++
      const ap = await aplicarRespostaSync(pagina, fetchFn)
      resumo.recebidos += ap.aplicados
      snapshot = pagina.snapshot
    }

    const novoCursor = Math.max(meta.cursor_seq || 0, Number(resposta.cursor) || 0)
    await gravarMeta({
      cursor_seq: novoCursor,
      ultimo_sync_em: new Date().toISOString(),
      ...(precisaSnapshot ? { snapshot_recebido: true, baseline_feita: true } : {}),
    })
    resumo.cursor = novoCursor

    const restantes = await db.fila_operacoes.where('estado').equals('pendente').count()
    if (!restantes && !resposta.tem_mais) break
  }
  return resumo
}

// Entidades que o vendedor não recebe (espelho do filtro do servidor):
// restaurar o snapshot dela não pode apagar financeiro/histórico local
// que simplesmente não desce para o papel dela.
const ENTIDADES_SEM_VENDEDOR = new Set(['financeiro', 'historico_preco', 'historico_preco_venda'])

/**
 * Aplica um snapshot COMPLETO como restauração: além de gravar o estado
 * do servidor, remove deste aparelho os registros das entidades visíveis
 * ao papel que não existem (ou estão apagados) no servidor. É o que faz
 * "restaurar pelo servidor" corrigir um aparelho que restaurou backup
 * velho — só aplicar por cima manteria os registros fantasmas.
 * Config do aparelho (sessão, perfil, PIN local) nunca é tocada; para o
 * vendedor, config ausente também fica (parte dela é filtrada por papel).
 */
export async function aplicarSnapshotCompleto(registros, { papel = 'admin' } = {}) {
  const visiveis = Object.keys(TABELA_POR_ENTIDADE)
    .filter(e => papel === 'admin' || !ENTIDADES_SEM_VENDEDOR.has(e))
  const noServidor = new Map(visiveis.map(e => [e, new Set()]))
  for (const r of registros || []) {
    if (!r.apagado && noServidor.has(r.entidade)) {
      noServidor.get(r.entidade).add(String(r.entidade_uuid))
    }
  }
  const { aplicados } = await aplicarEstadosServidor(registros || [], { preservarPendentes: false })
  let removidos = 0
  for (const entidade of visiveis) {
    const tabela = TABELA_POR_ENTIDADE[entidade]
    if (!db[tabela]) continue
    if (entidade === 'config') {
      if (papel !== 'admin') continue
      for (const row of await db.config.toArray()) {
        if (CONFIG_CHAVES_DO_APARELHO.includes(row.chave)) continue
        if (row.chave === 'admin_pin') continue // trava local deste aparelho
        if (!noServidor.get('config').has(String(row.chave))) {
          await db.config.delete(row.chave)
          removidos++
        }
      }
      continue
    }
    for (const row of await db[tabela].toArray()) {
      const uuid = entidadeUuidDe(tabela, row)
      if (uuid && !noServidor.get(entidade).has(uuid)) {
        await db[tabela].delete(row.uuid ?? row.id ?? row.chave)
        removidos++
      }
    }
  }
  return { aplicados, removidos }
}

/**
 * Restauração principal da etapa 4: baixa o snapshot inteiro do servidor
 * (paginado) e faz este aparelho valer exatamente o servidor, no que o
 * papel pode ver. Fila pendente bloqueia — primeiro sincroniza, senão a
 * restauração apagaria venda offline ainda não enviada.
 * `antesDeAplicar` guarda a cópia de segurança local; se devolver false,
 * nada é aplicado.
 */
export async function restaurarSnapshotServidor(
  { fetchFn = fetchPadrao, antesDeAplicar = null } = {},
) {
  if (sincronizando) throw new Error('Já há uma sincronização em andamento. Espere terminar.')
  const sessao = await configGet(CHAVE_SESSAO, null)
  if (!sessao?.refresh_token) throw new Error('Faça login no servidor neste aparelho.')
  const pendentes = await db.fila_operacoes.where('estado').equals('pendente').count()
  if (pendentes) {
    throw new Error(
      `Este aparelho ainda tem ${pendentes} operação(ões) na fila. ` +
      'Sincronize primeiro; restaurar agora apagaria o que ainda não subiu.')
  }
  const meta = await metaAtual()
  const registros = []
  let snapshot = null
  let rodadas = 0
  do {
    const resposta = await chamarSync({
      sync_v: 1,
      cursor: meta.cursor_seq || 0,
      operacoes: [],
      snapshot: snapshot
        ? { snapshot_seq: snapshot.snapshot_seq, depois: snapshot.depois }
        : {},
    }, fetchFn)
    snapshot = resposta.snapshot
    if (!snapshot) throw new Error('O servidor não devolveu o snapshot.')
    registros.push(...(snapshot.registros || []))
    rodadas++
  } while (snapshot.tem_mais && rodadas < MAX_RODADAS)
  if (snapshot.tem_mais) throw new Error('Snapshot grande demais para restaurar de uma vez.')
  if (!snapshot.baseline_feita && !registros.length) {
    throw new Error(sessao.usuario?.papel === 'admin'
      ? 'O servidor ainda não tem os dados iniciais. Sincronize como Admin para enviar.'
      : 'O servidor ainda não tem os dados iniciais. Peça ao Admin para sincronizar primeiro.')
  }
  if (antesDeAplicar && !(await antesDeAplicar())) {
    throw new Error('Não foi possível guardar a cópia de segurança — nada foi alterado.')
  }
  const acesso = await tokenAcessoServidor({ fetchFn }).catch(() => null)
  const registrosComFoto = await resolverReferenciasFoto(
    registros, { token: acesso?.token, fetchFn })
  const { aplicados, removidos } = await aplicarSnapshotCompleto(
    registrosComFoto, { papel: sessao.usuario?.papel || 'admin' })
  await gravarMeta({
    baseline_feita: true, snapshot_recebido: true,
    cursor_seq: snapshot.snapshot_seq,
    ultimo_sync_em: new Date().toISOString(),
  })
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sync-servidor:aplicado', {
      detail: { recebidos: aplicados, removidos },
    }))
  }
  return {
    registros: registros.filter(r => !r.apagado).length,
    aplicados, removidos, cursor: snapshot.snapshot_seq,
  }
}

/** Números deste aparelho para a confirmação do restabelecer. */
export async function resumoRestabelecerServidor() {
  const dados = await exportarDados()
  const contar = (t) => (Array.isArray(dados[t]) ? dados[t].length : 0)
  const registros = await prepararBaselineLocal()
  return {
    clientes: contar('cad_clientes'),
    fiados: contar('cad_fiados'),
    financeiro: contar('financeiro'),
    lojas: contar('cad_lojas'),
    registros: registros.length,
  }
}

/**
 * Restabelece o servidor a partir DESTE aparelho (re-baseline forçada,
 * só Admin): o estado local vira a verdade do servidor. Para quando uma
 * versão errada subiu — ex.: backup de outra conta restaurou a Caderneta
 * antiga num aparelho e ela sincronizou por cima.
 *
 * No servidor nada é apagado sem registro: cada parte vira operação
 * `servidor.rebaseline` no livro-caixa, o que não veio no snapshot é
 * marcado apagado (soft-delete) e os outros aparelhos convergem pelo
 * delta no próximo sync. Fila pendente bloqueia: primeiro sincroniza
 * (ou resolve) o que este aparelho ainda deve ao servidor.
 */
export async function restabelecerServidorAPartirDesteAparelho(
  { motivo = '', fetchFn = fetchPadrao } = {},
) {
  if (sincronizando) throw new Error('Já há uma sincronização em andamento. Espere terminar.')
  const sessao = await configGet(CHAVE_SESSAO, null)
  if (!sessao?.refresh_token) throw new Error('Faça login no servidor neste aparelho.')
  if (sessao.usuario?.papel !== 'admin') {
    throw new Error('Só o Admin restabelece o servidor a partir de um aparelho.')
  }
  const pendentes = await db.fila_operacoes.where('estado').equals('pendente').count()
  if (pendentes) {
    throw new Error(
      `Este aparelho ainda tem ${pendentes} operação(ões) na fila. ` +
      'Sincronize primeiro e só restabeleça com a fila zerada.')
  }
  const hashesSemFoto = await prepararFotosParaSync(fetchFn, null)
  const registrosBrutos = await prepararBaselineLocal()
  const registros = hashesSemFoto.size
    ? rebaixarReferenciasFoto(registrosBrutos, hashesSemFoto) : registrosBrutos
  const lotes = agruparPorTamanho(registros, LOTE_BASELINE)
  const id = globalThis.crypto?.randomUUID?.() || `rb-${Date.now()}`
  const meta = await metaAtual()
  let seqInicio = null
  let gravados = 0
  let apagados = 0
  let cursor = meta.cursor_seq || 0
  // Sem registro nenhum também precisa abrir e finalizar (servidor zera
  // por soft-delete registrado, nunca em silêncio).
  const partes = lotes.length ? lotes : [[]]
  for (let parte = 0; parte < partes.length; parte++) {
    const resposta = await chamarSync({
      sync_v: 1,
      cursor,
      operacoes: [],
      rebaseline: {
        id,
        parte,
        total_partes: partes.length,
        total_registros: registros.length,
        registros: partes[parte],
        finalizar: parte === partes.length - 1,
        ...(seqInicio ? { seq_inicio: seqInicio } : {}),
        ...(motivo ? { motivo } : {}),
      },
    }, fetchFn)
    seqInicio = resposta.rebaseline?.seq_inicio ?? seqInicio
    gravados += resposta.rebaseline?.gravados || 0
    apagados += resposta.rebaseline?.apagados || 0
    cursor = Math.max(cursor, Number(resposta.cursor) || 0)
  }
  await gravarMeta({
    baseline_feita: true, snapshot_recebido: true,
    cursor_seq: cursor, ultimo_sync_em: new Date().toISOString(),
  })
  return { registros: registros.length, gravados, apagados, cursor }
}

/** Sincroniza se o piloto estiver ligado neste aparelho; senão, não faz nada. */
export function sincronizarServidorSePiloto({ fetchFn = fetchPadrao } = {}) {
  if (sincronizando) return sincronizando
  sincronizando = (async () => {
    if (!(await configGet(CHAVE_PILOTO, false))) return { ignorado: true, motivo: 'piloto desligado' }
    if (!(await configGet(CHAVE_SESSAO, null))?.refresh_token) {
      return { ignorado: true, motivo: 'sem login' }
    }
    const resumo = await sincronizarAgora(fetchFn)
    // Snapshot/delta grava direto no Dexie: sem avisar, a tela continuava
    // mostrando o estado antigo (aparelho novo "sincronizado" mas vazio
    // até recarregar na mão). O App escuta e recarrega o estado reativo.
    if (resumo.recebidos > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sync-servidor:aplicado', { detail: resumo }))
    }
    return resumo
  })().finally(() => { sincronizando = null })
  return sincronizando
}
