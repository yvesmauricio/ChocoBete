// Sync offline-first (ETAPA 3 — piloto Admin + Bete, atrás de flag).
//
// O aparelho manda a fila de operações (etapa 2) e recebe delta/snapshot.
// O servidor é quem valida e decide o estado final:
//  · tenant/papel/aparelho vêm da sessão, nunca do corpo;
//  · op_id é idempotente por tenant (reenvio devolve o resultado gravado);
//  · fato soma (pagamento), cadastro vale o último com histórico em
//    `operacoes`, dinheiro já confirmado vira conflito humano;
//  · produção/estoque nunca trava por saldo negativo;
//  · custo só desce conforme o papel (vendedor: só na encomenda/pedido);
//    cliente/cardápio público não lê esta camada.
// CPU do free é enxuta: lote e delta têm teto, delta é indexado por seq e
// snapshot é paginado por chave. Drive é só cópia manual (etapa 4).
import { loginNovoAtivo } from './auth.js'

export const SYNC_V = 1
export const MAX_OPERACOES_LOTE = 50
export const MAX_DELTA = 100
export const MAX_SNAPSHOT = 100
export const MAX_BASELINE_LOTE = 100

export const syncNovoAtivo = (env) => loginNovoAtivo(env) && env?.SYNC_NOVO === '1'

const ENTIDADES = new Set([
  'insumo', 'receita', 'producao', 'financeiro', 'historico_preco',
  'historico_preco_venda', 'loja_fiado', 'cliente_fiado', 'venda_fiado',
  'pedido', 'cliente', 'config',
])

// Tipo -> entidade esperada. Allowlist: tipo fora daqui é recusado (não entra
// estado inventado por cliente adulterado).
const ENTIDADE_DO_TIPO = {
  'insumo.criar': 'insumo', 'insumo.editar': 'insumo', 'insumo.corrigir': 'insumo',
  'insumo.apagar': 'insumo',
  'estoque.entrada': 'insumo', 'estoque.baixa': 'insumo',
  'estoque.devolucao': 'insumo', 'estoque.ajuste': 'insumo',
  'receita.criar': 'receita', 'receita.editar': 'receita',
  'receita.corrigir': 'receita', 'receita.apagar': 'receita',
  'producao.registrar': 'producao', 'producao.concluir': 'producao',
  'producao.corrigir': 'producao', 'producao.cancelar': 'producao',
  'financeiro.lancar': 'financeiro', 'financeiro.classificar': 'financeiro',
  'financeiro.editar': 'financeiro', 'financeiro.estornar': 'financeiro',
  'financeiro.apagar': 'financeiro', 'financeiro.limpar': 'financeiro',
  'historico_preco.registrar': 'historico_preco',
  'historico_preco.apagar': 'historico_preco',
  'historico_preco_venda.registrar': 'historico_preco_venda',
  'historico_preco_venda.apagar': 'historico_preco_venda',
  'loja_fiado.criar': 'loja_fiado', 'loja_fiado.editar': 'loja_fiado',
  'loja_fiado.apagar': 'loja_fiado',
  'cliente_fiado.criar': 'cliente_fiado', 'cliente_fiado.editar': 'cliente_fiado',
  'cliente_fiado.apagar': 'cliente_fiado',
  'venda_fiado.criar': 'venda_fiado', 'venda_fiado.corrigir': 'venda_fiado',
  'venda_fiado.cancelar': 'venda_fiado', 'venda_fiado.apagar': 'venda_fiado',
  'pagamento_fiado.registrar': 'venda_fiado',
  'pagamento_fiado.estornar': 'venda_fiado',
  'pedido.criar': 'pedido', 'pedido.corrigir': 'pedido',
  'pedido.agendar': 'pedido', 'pedido.pronto': 'pedido',
  'pedido.entregar': 'pedido', 'pedido.cancelar': 'pedido',
  'pedido.apagar': 'pedido',
  'cliente.criar': 'cliente', 'cliente.editar': 'cliente',
  'cliente.apagar': 'cliente',
  'config.alterar': 'config',
}

// O que o vendedor (Bete) pode escrever. Financeiro/custo/produção são do
// Admin; Caderneta, encomenda e cliente são o trabalho dela. Config só as
// chaves da Caderneta/cardápio que ela já altera no aparelho.
const TIPOS_VENDEDOR = new Set([
  'loja_fiado.criar', 'loja_fiado.editar', 'loja_fiado.apagar',
  'cliente_fiado.criar', 'cliente_fiado.editar', 'cliente_fiado.apagar',
  'venda_fiado.criar', 'venda_fiado.corrigir', 'venda_fiado.cancelar',
  'venda_fiado.apagar', 'pagamento_fiado.registrar', 'pagamento_fiado.estornar',
  'pedido.criar', 'pedido.corrigir', 'pedido.agendar', 'pedido.pronto',
  'pedido.entregar', 'pedido.cancelar', 'pedido.apagar',
  'cliente.criar', 'cliente.editar', 'cliente.apagar',
  'config.alterar',
])
const CONFIG_VENDEDOR = /^(cad_|cardapio|kits|formas|etiquetas|lista_compras)/

const CHAVE_SECRETA = /token|senha|password|secret/i
const CHAVE_CUSTO = /custo|margem|lucro|quebra|valor_pago|preco_compra/i
const CONFIG_SEM_VENDEDOR = new Set([
  'contas_financeiras', 'categorias_financeiro', 'regras_categoria_financeiro',
  'regras_descricao_financeiro', 'admin_pin', 'company',
])
const ENTIDADES_SEM_VENDEDOR = new Set([
  'financeiro', 'historico_preco', 'historico_preco_venda',
])

const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const textoOk = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max
const centavos = (v) => Math.round((Number(v) || 0) * 100) / 100

function contemSegredoOuFoto(valor, profundidade = 0) {
  if (profundidade > 12) return true
  if (typeof valor === 'string') {
    return valor.startsWith('data:image') && valor.length > 200
  }
  if (!valor || typeof valor !== 'object') return false
  if (Array.isArray(valor)) return valor.some(v => contemSegredoOuFoto(v, profundidade + 1))
  return Object.entries(valor).some(([chave, v]) =>
    CHAVE_SECRETA.test(chave) || contemSegredoOuFoto(v, profundidade + 1))
}

const MARCADOR_IMAGEM = '[imagem omitida da operação]'
// Foto viaja como referência `foto-r2:<hash>` (a imagem mora no R2 da
// loja); base64 continua recusado acima. O marcador antigo, de quando a
// foto não subia, não pode virar estado: apagaria a foto que o outro
// aparelho já tem.
function semMarcadorImagem(valor) {
  if (Array.isArray(valor)) return valor.map(semMarcadorImagem)
  if (!ehObjeto(valor)) return valor
  const out = {}
  for (const [chave, v] of Object.entries(valor)) {
    if (v === MARCADOR_IMAGEM) continue
    out[chave] = semMarcadorImagem(v)
  }
  return out
}

function limparCusto(valor) {
  if (Array.isArray(valor)) return valor.map(limparCusto)
  if (!ehObjeto(valor)) return valor
  const out = {}
  for (const [chave, v] of Object.entries(valor)) {
    if (CHAVE_CUSTO.test(chave)) continue
    out[chave] = limparCusto(v)
  }
  return out
}

/** Estado/payload como este papel pode ver. Cliente nunca chega aqui. */
export function filtrarPorPapel(papel, entidade, entidadeUuid, valor) {
  // PIN é trava local do aparelho (etapa 4): nem Admin recebe pelo servidor.
  if (entidade === 'config' && String(entidadeUuid) === 'admin_pin') return null
  if (papel === 'admin') return valor
  if (ENTIDADES_SEM_VENDEDOR.has(entidade)) return null
  if (entidade === 'config' && CONFIG_SEM_VENDEDOR.has(String(entidadeUuid))) return null
  // Encomenda: a Bete pode ver a formação de custos do pedido.
  if (entidade === 'pedido') return valor
  return limparCusto(valor)
}

function validarOperacao(op) {
  if (!ehObjeto(op)) return 'operação inválida'
  if (!textoOk(op.op_id, 128) || !/^[0-9a-zA-Z._:-]+$/.test(op.op_id)) return 'op_id inválido'
  if (!ENTIDADE_DO_TIPO[op.tipo]) return 'tipo de operação desconhecido'
  if (op.entidade !== ENTIDADE_DO_TIPO[op.tipo]) return 'entidade não confere com o tipo'
  if (!textoOk(String(op.entidade_uuid ?? ''), 200)) return 'entidade_uuid inválido'
  if (!ehObjeto(op.payload)) return 'payload inválido'
  if (JSON.stringify(op.payload).length > 65_536) return 'payload grande demais'
  if (contemSegredoOuFoto(op.payload)) return 'payload com segredo ou foto embutida'
  if (op.base_versao != null && (!Number.isInteger(op.base_versao) || op.base_versao < 0)) {
    return 'base_versao inválida'
  }
  if (!textoOk(String(op.relogio || ''), 120)) return 'relógio inválido'
  return null
}

function podeEscrever(identidade, op) {
  if (op.entidade === 'config' && String(op.entidade_uuid) === 'admin_pin') return false
  if (identidade.papel === 'admin') return true
  if (!TIPOS_VENDEDOR.has(op.tipo)) return false
  if (op.tipo === 'config.alterar') return CONFIG_VENDEDOR.test(String(op.entidade_uuid))
  return true
}

const parseJson = (texto, padrao = {}) => {
  try { return JSON.parse(texto) } catch { return padrao }
}

async function garantirEstado(env, tenantId) {
  await env.DB.prepare(
    `INSERT INTO sync_estado (tenant_id, ultimo_seq, atualizado_em)
     VALUES (?, 0, ?) ON CONFLICT(tenant_id) DO NOTHING`)
    .bind(tenantId, Date.now()).run()
}

async function proximoSeq(env, tenantId) {
  // UPDATE ... RETURNING: um passo só, sem corrida entre dois aparelhos.
  const linha = await env.DB.prepare(
    `UPDATE sync_estado SET ultimo_seq = ultimo_seq + 1, atualizado_em = ?
      WHERE tenant_id = ? RETURNING ultimo_seq`)
    .bind(Date.now(), tenantId).first()
  return Number(linha.ultimo_seq)
}

async function lerRegistro(env, tenantId, entidade, uuid) {
  const linha = await env.DB.prepare(
    `SELECT * FROM registros_sync
      WHERE tenant_id = ? AND entidade = ? AND entidade_uuid = ?`)
    .bind(tenantId, entidade, String(uuid)).first()
  if (!linha) return null
  return { ...linha, dados: parseJson(linha.dados, {}) }
}

const pagamentoChave = (p) => [
  p?.criadoEm || '', p?.data || '', p?.hora || '',
  centavos(p?.valor), p?.financeiroHash || '',
].join('|')

function recalcularFiado(registro) {
  const total = centavos(registro.total)
  const pagamentos = Array.isArray(registro.pagamentos) ? registro.pagamentos : []
  const pago = centavos(pagamentos.reduce((s, p) => s + centavos(p?.valor), 0))
  let saldo = centavos(Math.max(0, total - pago))
  if (saldo <= 0.01) saldo = 0
  return {
    ...registro,
    pagamentos,
    saldo,
    status: saldo <= 0.01 && total > 0 ? 'pago' : (registro.status === 'pago' && saldo > 0.01 ? 'aberto' : registro.status || 'aberto'),
    pagoEm: saldo <= 0.01 ? (registro.pagoEm || pagamentos.at(-1)?.criadoEm || null) : null,
  }
}

function vendaRecebida(registro) {
  if (!registro) return false
  const pagamentos = Array.isArray(registro.pagamentos) ? registro.pagamentos : []
  return pagamentos.some(p => centavos(p?.valor) > 0) ||
    (centavos(registro.total) > 0 && centavos(registro.saldo) < centavos(registro.total) - 0.01)
}

/**
 * Decide o novo estado de uma operação contra o estado atual.
 * Devolve { resultado, motivo?, dados?, apagado?, estados? } — `estados`
 * só no limpar (vários registros). Não grava nada: quem chama persiste
 * operação + estado na mesma transação (batch).
 */
function decidirEstado(op, atual, agora) {
  const payload = op.payload || {}
  const registro = ehObjeto(payload.registro) ? semMarcadorImagem(payload.registro) : null
  const patch = ehObjeto(payload.patch) ? semMarcadorImagem(payload.patch) : null
  const dadosAtuais = atual && !atual.apagado_em ? atual.dados : null

  // Apagar/limpar: lixeira lógica. Dinheiro confirmado não some sozinho.
  if (op.tipo.endsWith('.limpar')) {
    if (op.entidade !== 'financeiro') return { resultado: 'recusada', motivo: 'limpar não permitido nesta entidade' }
    const uids = Array.isArray(payload.uids) ? payload.uids.slice(0, 500) : []
    return {
      resultado: 'aplicada',
      estados: uids.map(uuid => ({ entidade_uuid: String(uuid), dados: {}, apagado: true })),
    }
  }
  if (op.tipo.endsWith('.apagar') || op.tipo === 'financeiro.estornar') {
    if (op.entidade === 'venda_fiado' && vendaRecebida(dadosAtuais)) {
      return { resultado: 'conflito', motivo: 'cancelar/apagar venda que já recebeu pagamento' }
    }
    if (op.entidade === 'pedido' && dadosAtuais?.status === 'entregue') {
      return { resultado: 'conflito', motivo: 'apagar/cancelar pedido já entregue' }
    }
    return { resultado: 'aplicada', dados: dadosAtuais || registro || {}, apagado: true }
  }

  // Config: valor inteiro da chave (admin_pin nunca carrega valor/hash).
  if (op.entidade === 'config') {
    if (String(op.entidade_uuid) === 'admin_pin') {
      return { resultado: 'recusada', motivo: 'PIN não sincroniza pelo servidor nesta etapa' }
    }
    if (!('valor' in payload)) return { resultado: 'recusada', motivo: 'config sem valor' }
    if (payload.valor === MARCADOR_IMAGEM) {
      // Valor inteiro era uma foto sem R2 pra subir: operação registrada,
      // estado intocado (preserva a foto que já está no servidor).
      return { resultado: 'aplicada', semEstado: true }
    }
    return { resultado: 'aplicada', dados: { chave: String(op.entidade_uuid), valor: semMarcadorImagem(payload.valor) } }
  }

  // Estoque: movimento soma; saldo negativo nunca trava produção.
  if (op.tipo.startsWith('estoque.')) {
    if (!dadosAtuais) return { resultado: 'recusada', motivo: 'insumo ainda não existe no servidor' }
    const delta = op.tipo === 'estoque.entrada'
      ? Number(payload.quantidade)
      : Number(payload.delta)
    if (!Number.isFinite(delta)) return { resultado: 'recusada', motivo: 'movimento de estoque sem quantidade' }
    // A entrada que acompanha o insumo.editar do mesmo aparelho já está no
    // estoque_apos gravado por aquela operação: somar de novo dobraria.
    const jaAplicado = op.tipo === 'estoque.entrada' &&
      Number.isFinite(Number(payload.estoque_apos)) &&
      Number(dadosAtuais.estoque_atual) === Number(payload.estoque_apos)
    const estoque = jaAplicado
      ? Number(dadosAtuais.estoque_atual) || 0
      : (Number(dadosAtuais.estoque_atual) || 0) + delta
    return { resultado: 'aplicada', dados: { ...dadosAtuais, estoque_atual: estoque } }
  }

  // Pagamento é fato que soma sobre o estado do servidor — nunca sobrescreve
  // pagamento que outro aparelho registrou no meio do caminho.
  if (op.tipo === 'pagamento_fiado.registrar') {
    if (!dadosAtuais) return { resultado: 'conflito', motivo: 'pagamento para venda que o servidor não conhece' }
    const valor = centavos(payload.valor)
    if (!(valor > 0)) return { resultado: 'recusada', motivo: 'pagamento sem valor positivo' }
    const novos = (Array.isArray(registro?.pagamentos) ? registro.pagamentos : [])
      .filter(p => !(dadosAtuais.pagamentos || []).some(q => pagamentoChave(q) === pagamentoChave(p)))
    if (!novos.length) {
      // Mesmo pagamento já estava lá (outro op_id): fato já somado, não dobra.
      return { resultado: 'aplicada', dados: recalcularFiado(dadosAtuais) }
    }
    const somaNovos = centavos(novos.reduce((s, p) => s + centavos(p?.valor), 0))
    if (somaNovos > centavos(dadosAtuais.saldo) + 0.01) {
      return { resultado: 'conflito', motivo: 'pagamento maior que o saldo atual (recebido em outro aparelho?)' }
    }
    return {
      resultado: 'aplicada',
      dados: recalcularFiado({ ...dadosAtuais, pagamentos: [...(dadosAtuais.pagamentos || []), ...novos] }),
    }
  }
  if (op.tipo === 'pagamento_fiado.estornar') {
    if (!dadosAtuais) return { resultado: 'conflito', motivo: 'estorno para venda que o servidor não conhece' }
    const restantes = Array.isArray(registro?.pagamentos) ? registro.pagamentos : []
    const chavesRestantes = new Set(restantes.map(pagamentoChave))
    const pagamentos = (dadosAtuais.pagamentos || []).filter(p => chavesRestantes.has(pagamentoChave(p)))
    const estornos = [...(dadosAtuais.estornos || [])]
    for (const e of registro?.estornos || []) {
      if (!estornos.some(x => JSON.stringify(x) === JSON.stringify(e))) estornos.push(e)
    }
    return { resultado: 'aplicada', dados: recalcularFiado({ ...dadosAtuais, pagamentos, estornos }) }
  }

  // Cancelar/corrigir venda e transições de pedido contra fato confirmado.
  if (op.entidade === 'venda_fiado' &&
      (op.tipo === 'venda_fiado.cancelar' || registro?.status === 'cancelado') &&
      vendaRecebida(dadosAtuais)) {
    return { resultado: 'conflito', motivo: 'cancelar venda que já recebeu pagamento' }
  }
  if (op.tipo === 'pedido.cancelar' && dadosAtuais?.status === 'entregue') {
    return { resultado: 'conflito', motivo: 'cancelar pedido já entregue' }
  }
  if (op.tipo === 'pedido.entregar' && dadosAtuais?.status === 'cancelado') {
    return { resultado: 'conflito', motivo: 'entregar pedido cancelado em outro aparelho' }
  }
  if (op.tipo === 'producao.concluir' && dadosAtuais?.status === 'concluida' &&
      registro && JSON.stringify(dadosAtuais) !== JSON.stringify(registro)) {
    // Mesmo lote concluído nos dois aparelhos: não dobra consumo; o segundo
    // vira conflito visível em vez de sobrescrever em silêncio.
    return { resultado: 'conflito', motivo: 'lote já concluído em outro aparelho' }
  }

  // Editar registro apagado não ressuscita sozinho (apagar vence; a edição
  // fica como conflito recuperável para o Admin).
  if (atual?.apagado_em && !op.tipo.endsWith('.criar') && op.tipo !== 'producao.registrar') {
    return { resultado: 'conflito', motivo: 'editar registro apagado em outro aparelho' }
  }

  // Cadastro/movimento com registro inteiro ou patch: último a gravar vence,
  // preservando fato de dinheiro que o payload velho não conhecia.
  let dados
  if (registro) dados = { ...registro }
  else if (patch) dados = { ...(dadosAtuais || {}), ...patch }
  else if (op.tipo === 'pedido.cancelar') dados = { ...(dadosAtuais || {}), status: 'cancelado', canceladoEm: new Date(agora).toISOString() }
  else if (op.tipo === 'venda_fiado.cancelar') dados = { ...(dadosAtuais || {}), status: 'cancelado' }
  else return { resultado: 'recusada', motivo: 'operação sem registro nem patch' }

  if (op.entidade === 'venda_fiado' && dadosAtuais && op.tipo === 'venda_fiado.corrigir') {
    // Correção de itens/total não apaga pagamento recebido depois da base.
    const pagamentos = dadosAtuais.pagamentos || []
    if (pagamentos.length) dados = recalcularFiado({ ...dados, pagamentos, estornos: dadosAtuais.estornos || [] })
  }
  if (op.entidade === 'pedido' && dadosAtuais?.status === 'entregue' &&
      dados.status && dados.status !== 'entregue' && op.tipo === 'pedido.corrigir') {
    dados = { ...dados, status: 'entregue', entregueEm: dadosAtuais.entregueEm || dados.entregueEm || null }
  }
  return { resultado: 'aplicada', dados }
}

function estadoParaResposta(papel, entidade, uuid, estado) {
  if (!estado) return null
  const dados = filtrarPorPapel(papel, entidade, uuid, estado.dados || {})
  if (dados === null) return null
  return {
    entidade,
    entidade_uuid: String(uuid),
    versao: estado.versao ?? null,
    apagado: !!estado.apagado,
    dados,
  }
}

async function gravarOperacao(env, identidade, op, seq, decisao, agora) {
  const estados = decisao.semEstado ? [] : (decisao.estados ||
    [{ entidade_uuid: String(op.entidade_uuid), dados: decisao.dados || {}, apagado: !!decisao.apagado }])
  const estadoResultante = decisao.resultado === 'aplicada'
    ? JSON.stringify(estados.map(e => ({
        entidade: op.entidade, entidade_uuid: e.entidade_uuid,
        dados: e.dados || {}, apagado: !!e.apagado,
      })))
    : null
  const stmts = [
    env.DB.prepare(
      `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo,
                              entidade, entidade_uuid, base_versao, payload, relogio,
                              criado_aparelho_em, recebido_em, resultado, motivo, estado_resultante)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(identidade.tenant_id, seq, op.op_id, identidade.aparelho_id, identidade.usuario_id,
            identidade.papel, op.tipo, op.entidade, String(op.entidade_uuid),
            op.base_versao ?? null, JSON.stringify(op.payload), String(op.relogio),
            Number(op.criado_em_ms) || agora, agora, decisao.resultado,
            decisao.motivo || null, estadoResultante),
  ]
  if (decisao.resultado === 'aplicada') {
    for (const e of estados) {
      stmts.push(env.DB.prepare(
        `INSERT INTO registros_sync (tenant_id, entidade, entidade_uuid, versao, dados,
                                     apagado_em, atualizado_seq, atualizado_em, ultimo_op_id)
         VALUES (?,?,?,1,?,?,?,?,?)
         ON CONFLICT(tenant_id, entidade, entidade_uuid) DO UPDATE SET
           versao = registros_sync.versao + 1,
           dados = excluded.dados,
           apagado_em = excluded.apagado_em,
           atualizado_seq = excluded.atualizado_seq,
           atualizado_em = excluded.atualizado_em,
           ultimo_op_id = excluded.ultimo_op_id`)
        .bind(identidade.tenant_id, op.entidade, e.entidade_uuid,
              JSON.stringify(e.dados || {}), e.apagado ? agora : null,
              seq, agora, op.op_id))
    }
  }
  if (decisao.resultado === 'conflito') {
    stmts.push(env.DB.prepare(
      `INSERT INTO conflitos_sync (id, tenant_id, op_id, seq, entidade, entidade_uuid, tipo,
                                   motivo, payload, aparelho_id, usuario_id, papel, criado_em)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(crypto.randomUUID(), identidade.tenant_id, op.op_id, seq, op.entidade,
            String(op.entidade_uuid), op.tipo, decisao.motivo || 'conflito',
            JSON.stringify(op.payload), identidade.aparelho_id, identidade.usuario_id,
            identidade.papel, agora))
  }
  await env.DB.batch(stmts)
  return estados
}

// ── Trava de regressão ──────────────────────────────────────────────────
// Sync/baseline que apaga muitos registros de uma vez NÃO sobe em
// silêncio: vira conflito humano registrado. É o caso do aparelho que
// restaurou backup velho (outra conta Google) e a fila gerou exclusões
// em massa contra o servidor certo. Limiar: 10+ alvos destrutivos num
// lote E pelo menos 10% dos registros ativos do tenant (limpar conta
// cada uid). A re-baseline explícita do Admin (botão com confirmação e
// números) é o caminho legítimo e não passa por aqui.
export const REGRESSAO_MIN_ALVOS = 10
export const REGRESSAO_FRACAO = 0.1

const ehDestrutiva = (op) =>
  typeof op?.tipo === 'string' &&
  (op.tipo.endsWith('.apagar') || op.tipo.endsWith('.limpar') || op.tipo.endsWith('.cancelar'))

function alvosDestrutivos(op) {
  if (op.tipo.endsWith('.limpar')) {
    const uids = Array.isArray(op.payload?.uids) ? op.payload.uids : []
    return Math.min(uids.length, 500)
  }
  return 1
}

async function detectarRegressaoLote(env, identidade, operacoes) {
  const destrutivas = (operacoes || []).filter(ehDestrutiva)
  const alvos = destrutivas.reduce((soma, op) => soma + alvosDestrutivos(op), 0)
  if (alvos < REGRESSAO_MIN_ALVOS) return null
  const linha = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM registros_sync
      WHERE tenant_id = ? AND apagado_em IS NULL`)
    .bind(identidade.tenant_id).first()
  const ativos = Number(linha?.n || 0)
  if (!ativos || alvos < ativos * REGRESSAO_FRACAO) return null
  return {
    alvos,
    ativos,
    motivo:
      `trava de regressão: este lote apagaria/cancelaria ${alvos} de ${ativos} ` +
      'registros do servidor de uma vez — virou conflito para o Admin decidir, ' +
      'nada foi apagado em silêncio',
  }
}

async function aplicarOperacao(env, identidade, op, regressao = null) {
  const erro = validarOperacao(op)
  if (erro) {
    // Sem op_id confiável não dá para gravar idempotência; devolve recusada.
    return { op_id: typeof op?.op_id === 'string' ? op.op_id : null, resultado: 'recusada', motivo: erro }
  }
  const ja = await env.DB.prepare(
    `SELECT seq, resultado, motivo FROM operacoes WHERE tenant_id = ? AND op_id = ?`)
    .bind(identidade.tenant_id, op.op_id).first()
  if (ja) {
    return { op_id: op.op_id, resultado: ja.resultado, seq: ja.seq, motivo: ja.motivo || undefined, repetida: true }
  }

  const agora = Date.now()
  let decisao
  if (regressao && ehDestrutiva(op)) {
    decisao = { resultado: 'conflito', motivo: regressao.motivo }
  } else if (!podeEscrever(identidade, op)) {
    decisao = { resultado: 'recusada', motivo: 'papel sem permissão para esta operação' }
  } else if (op.tipo.endsWith('.limpar')) {
    decisao = decidirEstado(op, null, agora)
  } else {
    const atual = await lerRegistro(env, identidade.tenant_id, op.entidade, op.entidade_uuid)
    decisao = decidirEstado(op, atual, agora)
  }
  const seq = await proximoSeq(env, identidade.tenant_id)
  try {
    await gravarOperacao(env, identidade, op, seq, decisao, agora)
    return {
      op_id: op.op_id, resultado: decisao.resultado, seq,
      motivo: decisao.motivo || undefined,
    }
  } catch (e) {
    // Corrida de reenvio: o UNIQUE(tenant_id, op_id) decidiu; devolve o gravado.
    if (String(e?.message || e).includes('UNIQUE')) {
      const gravada = await env.DB.prepare(
        `SELECT seq, resultado, motivo FROM operacoes WHERE tenant_id = ? AND op_id = ?`)
        .bind(identidade.tenant_id, op.op_id).first()
      if (gravada) {
        return { op_id: op.op_id, resultado: gravada.resultado, seq: gravada.seq, motivo: gravada.motivo || undefined, repetida: true }
      }
    }
    throw e
  }
}

async function lerDelta(env, identidade, cursor) {
  const { results } = await env.DB.prepare(
    `SELECT seq, op_id, aparelho_id, usuario_id, papel, tipo, entidade, entidade_uuid,
            relogio, criado_aparelho_em, recebido_em, estado_resultante
       FROM operacoes
      WHERE tenant_id = ? AND resultado = 'aplicada' AND seq > ?
      ORDER BY seq ASC LIMIT ?`)
    .bind(identidade.tenant_id, cursor, MAX_DELTA + 1).all()
  const temMais = results.length > MAX_DELTA
  const linhas = temMais ? results.slice(0, MAX_DELTA) : results
  const delta = []
  for (const linha of linhas) {
    const estados = parseJson(linha.estado_resultante, [])
      .map(e => estadoParaResposta(identidade.papel, e.entidade, e.entidade_uuid, e))
      .filter(Boolean)
    if (!estados.length) continue // entidade que este papel não vê
    delta.push({
      seq: linha.seq, op_id: linha.op_id, aparelho_id: linha.aparelho_id,
      papel: linha.papel, tipo: linha.tipo, entidade: linha.entidade,
      entidade_uuid: linha.entidade_uuid,
      relogio: linha.relogio, criado_aparelho_em: linha.criado_aparelho_em,
      recebido_em: linha.recebido_em, estados,
    })
  }
  return {
    delta,
    tem_mais: temMais,
    cursor_delta: linhas.length ? linhas.at(-1).seq : cursor,
  }
}

async function lerSnapshot(env, identidade, pedido) {
  const estado = await env.DB.prepare(
    'SELECT ultimo_seq, baseline_em FROM sync_estado WHERE tenant_id = ?')
    .bind(identidade.tenant_id).first()
  const snapshotSeq = Number.isInteger(pedido?.snapshot_seq)
    ? pedido.snapshot_seq
    : Number(estado?.ultimo_seq || 0)
  const depois = pedido?.depois || null
  const params = [identidade.tenant_id, snapshotSeq]
  let filtroChave = ''
  if (depois?.entidade && depois?.entidade_uuid) {
    filtroChave = 'AND (entidade > ? OR (entidade = ? AND entidade_uuid > ?))'
    params.push(String(depois.entidade), String(depois.entidade), String(depois.entidade_uuid))
  }
  const { results } = await env.DB.prepare(
    `SELECT entidade, entidade_uuid, versao, dados, apagado_em, atualizado_seq
       FROM registros_sync
      WHERE tenant_id = ? AND atualizado_seq <= ? ${filtroChave}
      ORDER BY entidade ASC, entidade_uuid ASC LIMIT ?`)
    .bind(...params, MAX_SNAPSHOT + 1).all()
  const temMais = results.length > MAX_SNAPSHOT
  const linhas = temMais ? results.slice(0, MAX_SNAPSHOT) : results
  const registros = linhas
    .map(l => estadoParaResposta(identidade.papel, l.entidade, l.entidade_uuid, {
      dados: parseJson(l.dados, {}), apagado: !!l.apagado_em, versao: l.versao,
    }))
    .filter(Boolean)
  const ultima = linhas.at(-1)
  return {
    snapshot_seq: snapshotSeq,
    baseline_feita: !!estado?.baseline_em,
    registros,
    tem_mais: temMais,
    depois: ultima ? { entidade: ultima.entidade, entidade_uuid: ultima.entidade_uuid } : depois,
  }
}

const MAX_REBASELINE_LOTE = 100

function validarRegistrosSnapshot(registros) {
  if (!Array.isArray(registros) || registros.length > MAX_BASELINE_LOTE) {
    return 'lote de snapshot inválido'
  }
  for (const r of registros) {
    if (!ENTIDADES.has(r?.entidade) || !textoOk(String(r?.entidade_uuid ?? ''), 200) ||
        (r.entidade === 'config' && String(r.entidade_uuid) === 'admin_pin') ||
        !ehObjeto(r?.dados) || JSON.stringify(r.dados).length > 65_536 ||
        contemSegredoOuFoto(r.dados)) {
      return 'registro de snapshot inválido'
    }
  }
  return null
}

/**
 * Re-baseline forçada (só Admin): "o servidor passa a valer o estado
 * DESTE aparelho". Para quando uma versão errada subiu (ex.: backup de
 * outra conta restaurou a Caderneta antiga e sincronizou).
 *
 * Nada é apagado sem registro: cada parte vira uma operação
 * `servidor.rebaseline` em `operacoes` (o livro-caixa fica intacto), os
 * registros do aparelho sobrescrevem o estado com versão nova, e o que
 * existe no servidor e NÃO veio no snapshot é marcado apagado
 * (soft-delete) na parte final — nunca DELETE. Os estados resultantes
 * vão no delta, então os outros aparelhos convergem sozinhos no próximo
 * sync (inclusive recebendo os apagados).
 *
 * Protocolo em partes (lote tem teto): a primeira parte abre a
 * re-baseline e devolve `seq_inicio`; as seguintes mandam os registros;
 * a parte com `finalizar` apaga (soft) tudo que não foi tocado desde o
 * início — registro criado por operação durante a re-baseline tem seq
 * maior e fica protegido.
 */
async function processarRebaseline(env, identidade, pedido) {
  if (identidade.papel !== 'admin') {
    return { erro: 'só o Admin restabelece o servidor a partir de um aparelho', status: 403 }
  }
  if (!ehObjeto(pedido) || !textoOk(String(pedido.id ?? ''), 128) ||
      !/^[0-9a-zA-Z._:-]+$/.test(String(pedido.id))) {
    return { erro: 're-baseline sem identificador válido', status: 422 }
  }
  const registros = pedido.registros ?? []
  const erroRegistros = validarRegistrosSnapshot(registros)
  if (erroRegistros) return { erro: erroRegistros, status: 422 }
  const parte = pedido.parte ?? 0
  const totalPartes = pedido.total_partes ?? 1
  if (!Number.isInteger(parte) || parte < 0 ||
      !Number.isInteger(totalPartes) || totalPartes < 1 || parte >= totalPartes) {
    return { erro: 'parte de re-baseline inválida', status: 422 }
  }
  const agora = Date.now()

  // Abertura: registra a intenção antes de tocar em qualquer estado.
  let seqInicio = Number(pedido.seq_inicio) || null
  if (parte === 0) {
    seqInicio = await proximoSeq(env, identidade.tenant_id)
    await env.DB.prepare(
      `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo,
                              entidade, entidade_uuid, base_versao, payload, relogio,
                              criado_aparelho_em, recebido_em, resultado, motivo, estado_resultante)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(identidade.tenant_id, seqInicio, `rebaseline:${pedido.id}:abertura`,
            identidade.aparelho_id, identidade.usuario_id, identidade.papel,
            'servidor.rebaseline', 'config', String(pedido.id), null,
            JSON.stringify({
              total_partes: totalPartes,
              total_registros: Number(pedido.total_registros) || null,
              motivo: String(pedido.motivo || 'restabelecer servidor a partir deste aparelho').slice(0, 200),
            }),
            `rebaseline.${seqInicio}`, agora, agora, 'aplicada', null, '[]')
      .run()
  } else {
    if (!seqInicio) return { erro: 're-baseline sem seq_inicio', status: 422 }
    const abertura = await env.DB.prepare(
      `SELECT seq FROM operacoes
        WHERE tenant_id = ? AND op_id = ? AND tipo = 'servidor.rebaseline'`)
      .bind(identidade.tenant_id, `rebaseline:${pedido.id}:abertura`).first()
    if (!abertura || Number(abertura.seq) !== seqInicio) {
      return { erro: 're-baseline não foi aberta neste servidor', status: 409 }
    }
  }

  // Registros desta parte: sobrescrevem o estado (versão nova) e o estado
  // resultante entra no delta desta operação.
  let gravados = 0
  if (registros.length) {
    const seq = await proximoSeq(env, identidade.tenant_id)
    const estados = []
    const stmts = []
    for (const r of registros) {
      if (r.entidade === 'config' && String(r.entidade_uuid) === 'admin_pin') continue
      const dados = semMarcadorImagem(r.dados)
      estados.push({ entidade: r.entidade, entidade_uuid: String(r.entidade_uuid), dados, apagado: false })
      stmts.push(env.DB.prepare(
        `INSERT INTO registros_sync (tenant_id, entidade, entidade_uuid, versao, dados,
                                     apagado_em, atualizado_seq, atualizado_em, ultimo_op_id)
         VALUES (?,?,?,1,?,NULL,?,?,?)
         ON CONFLICT(tenant_id, entidade, entidade_uuid) DO UPDATE SET
           versao = registros_sync.versao + 1,
           dados = excluded.dados,
           apagado_em = NULL,
           atualizado_seq = excluded.atualizado_seq,
           atualizado_em = excluded.atualizado_em,
           ultimo_op_id = excluded.ultimo_op_id`)
        .bind(identidade.tenant_id, r.entidade, String(r.entidade_uuid),
              JSON.stringify(dados), seq, agora, `rebaseline:${pedido.id}`))
      gravados++
    }
    stmts.unshift(env.DB.prepare(
      `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo,
                              entidade, entidade_uuid, base_versao, payload, relogio,
                              criado_aparelho_em, recebido_em, resultado, motivo, estado_resultante)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(identidade.tenant_id, seq, `rebaseline:${pedido.id}:parte:${parte}`,
            identidade.aparelho_id, identidade.usuario_id, identidade.papel,
            'servidor.rebaseline', 'config', String(pedido.id), null,
            JSON.stringify({ parte, total_partes: totalPartes, registros: gravados }),
            `rebaseline.${seq}`, agora, agora, 'aplicada', null,
            JSON.stringify(estados)))
    await env.DB.batch(stmts)
  }

  // Final: o que o servidor tinha e não veio no snapshot é marcado
  // apagado (soft-delete registrado), em lotes que viram delta.
  let apagados = 0
  if (pedido.finalizar) {
    for (;;) {
      const { results } = await env.DB.prepare(
        `SELECT entidade, entidade_uuid, dados FROM registros_sync
          WHERE tenant_id = ? AND apagado_em IS NULL AND atualizado_seq < ?
          ORDER BY entidade ASC, entidade_uuid ASC LIMIT ?`)
        .bind(identidade.tenant_id, seqInicio, MAX_REBASELINE_LOTE).all()
      if (!results.length) break
      const seq = await proximoSeq(env, identidade.tenant_id)
      const estados = results.map(l => ({
        entidade: l.entidade, entidade_uuid: l.entidade_uuid,
        dados: parseJson(l.dados, {}), apagado: true,
      }))
      const stmts = [env.DB.prepare(
        `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo,
                                entidade, entidade_uuid, base_versao, payload, relogio,
                                criado_aparelho_em, recebido_em, resultado, motivo, estado_resultante)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .bind(identidade.tenant_id, seq,
              `rebaseline:${pedido.id}:apagados:${seq}`,
              identidade.aparelho_id, identidade.usuario_id, identidade.papel,
              'servidor.rebaseline', 'config', String(pedido.id), null,
              JSON.stringify({ apagados: results.length }),
              `rebaseline.${seq}`, agora, agora, 'aplicada', null,
              JSON.stringify(estados))]
      for (const l of results) {
        stmts.push(env.DB.prepare(
          `UPDATE registros_sync
              SET apagado_em = ?, versao = versao + 1, atualizado_seq = ?,
                  atualizado_em = ?, ultimo_op_id = ?
            WHERE tenant_id = ? AND entidade = ? AND entidade_uuid = ?`)
          .bind(agora, seq, agora, `rebaseline:${pedido.id}`,
                identidade.tenant_id, l.entidade, l.entidade_uuid))
      }
      await env.DB.batch(stmts)
      apagados += results.length
    }
    await env.DB.prepare(
      `UPDATE sync_estado SET baseline_em = ?, baseline_aparelho_id = ?,
              atualizado_em = ? WHERE tenant_id = ?`)
      .bind(agora, identidade.aparelho_id, agora, identidade.tenant_id).run()
  }

  return { id: String(pedido.id), parte, seq_inicio: seqInicio, gravados, apagados }
}

async function gravarBaseline(env, identidade, registros, totalDeclarado = null) {
  if (identidade.papel !== 'admin') {
    return { erro: 'só o Admin envia o snapshot inicial', status: 403 }
  }
  const erroRegistros = validarRegistrosSnapshot(registros)
  if (erroRegistros) return { erro: erroRegistros, status: 422 }
  const estado = await env.DB.prepare(
    'SELECT ultimo_seq, baseline_em, baseline_aparelho_id FROM sync_estado WHERE tenant_id = ?')
    .bind(identidade.tenant_id).first()
  if (estado?.baseline_em && estado.baseline_aparelho_id !== identidade.aparelho_id) {
    return { erro: 'snapshot inicial já foi enviado por outro aparelho', status: 409 }
  }
  // Trava de regressão da baseline: servidor já tem muitos registros e o
  // snapshot declarado é bem menor — não marca baseline nem aceita em
  // silêncio (aparelho com backup velho tentando semear por cima).
  if (Number.isInteger(totalDeclarado) && totalDeclarado >= 0) {
    const linha = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM registros_sync
        WHERE tenant_id = ? AND apagado_em IS NULL`)
      .bind(identidade.tenant_id).first()
    const ativos = Number(linha?.n || 0)
    if (ativos >= 20 && totalDeclarado < ativos / 2) {
      return {
        erro:
          `trava de regressão: snapshot com ${totalDeclarado} registros contra ` +
          `${ativos} já no servidor — baseline recusada para não sobrescrever ` +
          'em silêncio; sincronize para receber o estado do servidor ou use ' +
          '"Restabelecer servidor a partir deste aparelho" se este aparelho é o certo',
        status: 409,
      }
    }
  }
  const agora = Date.now()
  const stmts = []
  let gravados = 0
  for (const r of registros) {
    if (r.entidade === 'config' && String(r.entidade_uuid) === 'admin_pin') continue
    stmts.push(env.DB.prepare(
      `INSERT INTO registros_sync (tenant_id, entidade, entidade_uuid, versao, dados,
                                   apagado_em, atualizado_seq, atualizado_em, ultimo_op_id)
       VALUES (?,?,?,1,?,NULL,0,?,NULL)
       ON CONFLICT(tenant_id, entidade, entidade_uuid) DO NOTHING`)
      .bind(identidade.tenant_id, r.entidade, String(r.entidade_uuid),
            JSON.stringify(semMarcadorImagem(r.dados)), agora))
    gravados++
  }
  stmts.push(env.DB.prepare(
    `UPDATE sync_estado SET baseline_em = COALESCE(baseline_em, ?),
            baseline_aparelho_id = ?, atualizado_em = ? WHERE tenant_id = ?`)
    .bind(agora, identidade.aparelho_id, agora, identidade.tenant_id))
  await env.DB.batch(stmts)
  return { gravados }
}


// ── Decisão de conflitos (só Admin) ─────────────────────────────────────
// Conflito não some sozinho nem é resolvido em silêncio: o Admin vê o que
// o aparelho tentou fazer e o que está no servidor, e decide manter o
// servidor ou aplicar a operação. A decisão vira uma operação nova no
// livro-caixa (`conflito.decisao`), o conflito sai de pendente com
// carimbo, e o estado resultante (quando aplicar muda algo) desce no
// delta pros outros aparelhos convergirem. Nada é DELETE: apagar é
// sempre soft-delete registrado, como no resto do sync.

function limparSegredo(valor) {
  if (Array.isArray(valor)) return valor.map(limparSegredo)
  if (!ehObjeto(valor)) return valor
  const out = {}
  for (const [chave, v] of Object.entries(valor)) {
    if (CHAVE_SECRETA.test(chave)) continue
    out[chave] = limparSegredo(v)
  }
  return out
}

const MAX_CONFLITOS_LISTA = 100

async function contarConflitosPendentes(env, tenantId) {
  const linha = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM conflitos_sync
      WHERE tenant_id = ? AND estado = 'pendente'`)
    .bind(tenantId).first()
  return Number(linha?.n || 0)
}

function conflitoParaResposta(linha) {
  return {
    id: linha.id,
    op_id: linha.op_id,
    seq: linha.seq,
    entidade: linha.entidade,
    entidade_uuid: linha.entidade_uuid,
    tipo: linha.tipo,
    motivo: linha.motivo,
    estado: linha.estado,
    criado_em: linha.criado_em,
    resolvido_em: linha.resolvido_em || null,
    criado_aparelho_em: linha.criado_aparelho_em || null,
    papel: linha.papel,
    usuario: { nome: linha.usuario_nome || '', email: linha.usuario_email || '' },
    aparelho: {
      id: linha.aparelho_id,
      nome: linha.aparelho_nome || '',
      plataforma: linha.aparelho_plataforma || '',
    },
    // Só Admin lê esta lista: valores podem aparecer. Segredo, nunca.
    payload: limparSegredo(parseJson(linha.payload, {})),
    servidor: linha.registro_dados == null ? null : {
      dados: limparSegredo(parseJson(linha.registro_dados, {})),
      apagado: !!linha.registro_apagado_em,
      versao: linha.registro_versao,
      atualizado_em: linha.registro_atualizado_em,
    },
  }
}

const SQL_CONFLITOS = `
  SELECT c.*, u.nome AS usuario_nome, u.email AS usuario_email,
         a.nome AS aparelho_nome, a.plataforma AS aparelho_plataforma,
         o.criado_aparelho_em AS criado_aparelho_em,
         r.dados AS registro_dados, r.apagado_em AS registro_apagado_em,
         r.versao AS registro_versao, r.atualizado_em AS registro_atualizado_em
    FROM conflitos_sync c
    LEFT JOIN usuarios u ON u.id = c.usuario_id AND u.tenant_id = c.tenant_id
    LEFT JOIN aparelhos a ON a.id = c.aparelho_id AND a.tenant_id = c.tenant_id
    LEFT JOIN operacoes o ON o.tenant_id = c.tenant_id AND o.op_id = c.op_id
    LEFT JOIN registros_sync r ON r.tenant_id = c.tenant_id
                              AND r.entidade = c.entidade
                              AND r.entidade_uuid = c.entidade_uuid
   WHERE c.tenant_id = ? AND c.estado = ?`

/** Lista pendentes (+ resolvidos recentes) do tenant da sessão. Só Admin. */
export async function listarConflitos(env, identidade) {
  if (identidade.papel !== 'admin') {
    return { erro: 'só o Admin vê e decide conflitos de sincronização', status: 403 }
  }
  await garantirEstado(env, identidade.tenant_id)
  const pendentes = await env.DB.prepare(
    `${SQL_CONFLITOS} ORDER BY c.criado_em ASC, c.seq ASC LIMIT ?`)
    .bind(identidade.tenant_id, 'pendente', MAX_CONFLITOS_LISTA).all()
  const resolvidos = await env.DB.prepare(
    `${SQL_CONFLITOS} ORDER BY c.resolvido_em DESC, c.seq DESC LIMIT 20`)
    .bind(identidade.tenant_id, 'resolvido').all()
  return {
    ok: true,
    conflitos: (pendentes.results || []).map(conflitoParaResposta),
    resolvidos: (resolvidos.results || []).map(conflitoParaResposta),
    total_pendentes: await contarConflitosPendentes(env, identidade.tenant_id),
    servidor_em: Date.now(),
  }
}

/**
 * Força o efeito da operação em conflito contra o estado ATUAL, porque o
 * Admin decidiu aplicar mesmo assim. Preserva fato de dinheiro já
 * confirmado quando a operação é só cancelar/apagar (o registro sai da
 * lista, mas pagamentos continuam gravados nele e no histórico).
 * Devolve a mesma forma de decidirEstado ou { erro } quando não há o
 * que aplicar (ex.: pagamento de venda que não existe em lugar nenhum).
 */
function decidirAplicacaoForcada(op, atual, agora) {
  const normal = decidirEstado(op, atual, agora)
  if (normal.resultado === 'aplicada') return normal
  const payload = op.payload || {}
  const registro = ehObjeto(payload.registro) ? semMarcadorImagem(payload.registro) : null
  const patch = ehObjeto(payload.patch) ? semMarcadorImagem(payload.patch) : null
  const dadosAtuais = atual && !atual.apagado_em ? atual.dados : null
  const base = dadosAtuais || (atual ? atual.dados : null) || registro || {}

  if (op.tipo.endsWith('.apagar') || op.tipo === 'financeiro.estornar') {
    return { resultado: 'aplicada', dados: base, apagado: true }
  }
  if (op.tipo === 'venda_fiado.cancelar' ||
      (op.entidade === 'venda_fiado' && registro?.status === 'cancelado')) {
    return {
      resultado: 'aplicada',
      dados: { ...base, status: 'cancelado', canceladoEm: new Date(agora).toISOString() },
    }
  }
  if (op.tipo === 'pedido.cancelar') {
    return {
      resultado: 'aplicada',
      dados: { ...base, status: 'cancelado', canceladoEm: new Date(agora).toISOString() },
    }
  }
  if (op.tipo === 'pagamento_fiado.registrar') {
    if (!dadosAtuais && !registro) {
      return { erro: 'não dá para aplicar: a venda não existe no servidor nem na operação' }
    }
    if (!dadosAtuais) return { resultado: 'aplicada', dados: recalcularFiado(registro) }
    const novos = (Array.isArray(registro?.pagamentos) ? registro.pagamentos : [])
      .filter(p => !(dadosAtuais.pagamentos || []).some(q => pagamentoChave(q) === pagamentoChave(p)))
    // Admin confirmou o recebimento mesmo acima do saldo: soma e o saldo
    // trava em zero (recalcularFiado), sem inventar troco.
    return {
      resultado: 'aplicada',
      dados: recalcularFiado({
        ...dadosAtuais,
        pagamentos: [...(dadosAtuais.pagamentos || []), ...novos],
      }),
    }
  }
  if (op.tipo === 'pagamento_fiado.estornar') {
    if (!dadosAtuais && !registro) {
      return { erro: 'não dá para aplicar: a venda não existe no servidor nem na operação' }
    }
    if (!dadosAtuais) return { resultado: 'aplicada', dados: recalcularFiado(registro) }
    return normal.resultado === 'conflito'
      ? { resultado: 'aplicada', dados: recalcularFiado({ ...dadosAtuais, ...(registro || {}) }) }
      : normal
  }
  // Editar apagado, lote já concluído, entregar cancelado e demais
  // cadastros: vale o registro/patch que o aparelho mandou (ressuscita
  // se estava apagado — decisão explícita do Admin, registrada).
  if (registro) return { resultado: 'aplicada', dados: { ...registro } }
  if (patch) return { resultado: 'aplicada', dados: { ...base, ...patch } }
  if (op.tipo === 'pedido.entregar') {
    return {
      resultado: 'aplicada',
      dados: { ...base, status: 'entregue', entregueEm: new Date(agora).toISOString() },
    }
  }
  return { erro: 'não dá para aplicar esta operação automaticamente; mantenha o servidor ou corrija o registro na tela dele' }
}

/**
 * Decide um conflito pendente: 'manter_servidor' (nada muda no estado)
 * ou 'aplicar_operacao' (o efeito da operação entra agora, contra o
 * estado atual). Idempotente pelo op_id da decisão: repetir a mesma
 * decisão devolve o que já foi gravado; decisão diferente depois de
 * resolvido é recusada (409), nunca reescreve a anterior.
 */
export async function decidirConflito(env, identidade, corpo) {
  if (identidade.papel !== 'admin') {
    return { erro: 'só o Admin vê e decide conflitos de sincronização', status: 403 }
  }
  const id = String(corpo?.id || '')
  const decisao = corpo?.decisao
  if (!textoOk(id, 128) || !['manter_servidor', 'aplicar_operacao'].includes(decisao)) {
    return { erro: 'decisão inválida: informe o conflito e manter_servidor ou aplicar_operacao', status: 422 }
  }
  await garantirEstado(env, identidade.tenant_id)
  const conflito = await env.DB.prepare(
    `SELECT * FROM conflitos_sync WHERE tenant_id = ? AND id = ?`)
    .bind(identidade.tenant_id, id).first()
  if (!conflito) return { erro: 'conflito não encontrado neste servidor', status: 404 }

  const decisaoOpId = `decisao:${conflito.id}`
  const jaDecidido = await env.DB.prepare(
    `SELECT seq, payload FROM operacoes WHERE tenant_id = ? AND op_id = ?`)
    .bind(identidade.tenant_id, decisaoOpId).first()
  if (conflito.estado !== 'pendente' || jaDecidido) {
    const anterior = jaDecidido ? parseJson(jaDecidido.payload, {}).decisao : null
    if (anterior === decisao) {
      return {
        ok: true, repetida: true, id: conflito.id, decisao,
        seq: jaDecidido.seq,
        total_pendentes: await contarConflitosPendentes(env, identidade.tenant_id),
      }
    }
    return { erro: 'este conflito já foi decidido; a decisão anterior fica valendo', status: 409 }
  }

  const agora = Date.now()
  let estados = []
  if (decisao === 'aplicar_operacao') {
    const op = {
      op_id: conflito.op_id,
      tipo: conflito.tipo,
      entidade: conflito.entidade,
      entidade_uuid: conflito.entidade_uuid,
      payload: parseJson(conflito.payload, {}),
    }
    const atual = op.tipo.endsWith('.limpar')
      ? null
      : await lerRegistro(env, identidade.tenant_id, op.entidade, op.entidade_uuid)
    const forcada = decidirAplicacaoForcada(op, atual, agora)
    if (forcada.erro) return { erro: forcada.erro, status: 409 }
    estados = forcada.semEstado ? [] : (forcada.estados ||
      [{ entidade_uuid: String(op.entidade_uuid), dados: forcada.dados || {}, apagado: !!forcada.apagado }])
      .map(e => ({
        entidade: op.entidade, entidade_uuid: e.entidade_uuid,
        dados: e.dados || {}, apagado: !!e.apagado,
      }))
  }

  const seq = await proximoSeq(env, identidade.tenant_id)
  const stmts = [
    env.DB.prepare(
      `INSERT INTO operacoes (tenant_id, seq, op_id, aparelho_id, usuario_id, papel, tipo,
                              entidade, entidade_uuid, base_versao, payload, relogio,
                              criado_aparelho_em, recebido_em, resultado, motivo, estado_resultante)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .bind(identidade.tenant_id, seq, decisaoOpId, identidade.aparelho_id,
            identidade.usuario_id, identidade.papel, 'conflito.decisao',
            conflito.entidade, conflito.entidade_uuid, null,
            JSON.stringify({
              conflito_id: conflito.id,
              op_id_original: conflito.op_id,
              tipo_original: conflito.tipo,
              motivo_original: conflito.motivo,
              decisao,
            }),
            `decisao.${seq}`, agora, agora, 'aplicada',
            decisao === 'manter_servidor'
              ? 'Admin decidiu manter o servidor'
              : 'Admin decidiu aplicar a operação em conflito',
            JSON.stringify(estados)),
    env.DB.prepare(
      `UPDATE conflitos_sync SET estado = 'resolvido', resolvido_em = ?
        WHERE tenant_id = ? AND id = ? AND estado = 'pendente'`)
      .bind(agora, identidade.tenant_id, conflito.id),
  ]
  for (const e of estados) {
    stmts.push(env.DB.prepare(
      `INSERT INTO registros_sync (tenant_id, entidade, entidade_uuid, versao, dados,
                                   apagado_em, atualizado_seq, atualizado_em, ultimo_op_id)
       VALUES (?,?,?,1,?,?,?,?,?)
       ON CONFLICT(tenant_id, entidade, entidade_uuid) DO UPDATE SET
         versao = registros_sync.versao + 1,
         dados = excluded.dados,
         apagado_em = excluded.apagado_em,
         atualizado_seq = excluded.atualizado_seq,
         atualizado_em = excluded.atualizado_em,
         ultimo_op_id = excluded.ultimo_op_id`)
      .bind(identidade.tenant_id, e.entidade, e.entidade_uuid,
            JSON.stringify(e.dados || {}), e.apagado ? agora : null,
            seq, agora, decisaoOpId))
  }
  try {
    await env.DB.batch(stmts)
  } catch (e) {
    // Dois Admins decidindo ao mesmo tempo: o UNIQUE da decisão escolhe
    // um; o outro recebe 409 em vez de sobrescrever.
    if (String(e?.message || e).includes('UNIQUE')) {
      return { erro: 'este conflito acabou de ser decidido em outro aparelho', status: 409 }
    }
    throw e
  }
  return {
    ok: true, id: conflito.id, decisao, seq,
    total_pendentes: await contarConflitosPendentes(env, identidade.tenant_id),
    servidor_em: Date.now(),
  }
}

/**
 * POST /api/sync — uma ida: envia lote da fila (em ordem) e recebe delta
 * paginado a partir do cursor. Snapshot/baseline são pedidos explícitos no
 * mesmo endpoint, para o piloto não multiplicar rotas.
 */
export async function processarSync(env, identidade, corpo) {
  if (!ehObjeto(corpo) || corpo.sync_v !== SYNC_V) {
    return { erro: 'versão de sync não suportada', status: 422 }
  }
  const cursor = corpo.cursor ?? 0
  if (!Number.isInteger(cursor) || cursor < 0) return { erro: 'cursor inválido', status: 422 }
  const operacoes = corpo.operacoes ?? []
  if (!Array.isArray(operacoes) || operacoes.length > MAX_OPERACOES_LOTE) {
    return { erro: 'lote de operações inválido', status: 422 }
  }

  await garantirEstado(env, identidade.tenant_id)

  let baseline = null
  if (corpo.snapshot_enviar) {
    baseline = await gravarBaseline(env, identidade, corpo.snapshot_enviar, corpo.snapshot_total ?? null)
    if (baseline.erro) return baseline
  }

  let rebaseline = null
  if (corpo.rebaseline) {
    rebaseline = await processarRebaseline(env, identidade, corpo.rebaseline)
    if (rebaseline.erro) return rebaseline
  }

  const regressao = await detectarRegressaoLote(env, identidade, operacoes)
  const resultados = []
  for (const op of operacoes) {
    // Ordem da fila é sagrada: venda antes do cancelamento dela, sempre.
    resultados.push(await aplicarOperacao(env, identidade, op, regressao))
  }

  const snapshot = corpo.snapshot ? await lerSnapshot(env, identidade, corpo.snapshot) : null
  const { delta, tem_mais, cursor_delta } = await lerDelta(env, identidade, cursor)
  const estado = await env.DB.prepare(
    'SELECT ultimo_seq FROM sync_estado WHERE tenant_id = ?')
    .bind(identidade.tenant_id).first()

  await env.DB.prepare(
    'UPDATE aparelhos SET ultimo_sync_em = ? WHERE id = ? AND tenant_id = ?')
    .bind(Date.now(), identidade.aparelho_id, identidade.tenant_id).run()

  return {
    ok: true,
    sync_v: SYNC_V,
    papel: identidade.papel,
    resultados,
    delta,
    tem_mais,
    // Cursor só avança até onde o delta foi entregue; recusada/conflito têm
    // seq mas não entram no delta, então o teto é o ultimo_seq quando não
    // há página seguinte.
    cursor: tem_mais ? cursor_delta : Math.max(cursor, Number(estado?.ultimo_seq || 0)),
    snapshot,
    baseline,
    rebaseline,
    conflitos_pendentes: await contarConflitosPendentes(env, identidade.tenant_id),
    ...(regressao ? { regressao: { alvos: regressao.alvos, ativos: regressao.ativos } } : {}),
    servidor_em: Date.now(),
  }
}
