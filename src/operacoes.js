// ─────────────────────────────────────────────────────────────────────────
// Operações (offline-first, etapa 2): modelo puro, sem banco nem rede.
//
// Cada escrita do app vira uma OPERAÇÃO nomeada pela intenção
// (venda_fiado.criar, pedido.entregar, config.alterar…) gravada na fila
// local `fila_operacoes` NA MESMA transação da escrita (funil em db.js).
// Nesta etapa o transporte continua o backup no Drive: a fila só valida o
// modelo — se ela divergir do backup, aparece em teste/conferência, não
// em produção. Na etapa 3 a mesma fila sobe pro servidor (POST /api/sync).
//
// A fila é INTERNA do aparelho: nunca entra em backup/sincronização
// (senão a fila de um aparelho duplicaria no outro) e nunca vai pro
// cliente. Payload pode carregar custo/margem internos (snapshot da
// venda, custo do insumo) porque ele não sai do aparelho nesta etapa e,
// no servidor, desce filtrado pelo papel. Segredo (token/senha) nunca
// entra no payload; foto entra só como referência (`foto-r2:<hash>`),
// a imagem sobe pro R2 do tenant fora da fila.
// ─────────────────────────────────────────────────────────────────────────
import { sha256HexSync } from './modules/sha256.js'

/** Tabela Dexie → nome da entidade na operação. */
export const ENTIDADE_POR_TABELA = {
  produtos: 'insumo',
  receitas: 'receita',
  producoes: 'producao',
  financeiro: 'financeiro',
  historico_precos: 'historico_preco',
  historico_precos_venda: 'historico_preco_venda',
  cad_lojas: 'loja_fiado',
  cad_clientes: 'cliente_fiado',
  cad_fiados: 'venda_fiado',
  cardapio_pedidos: 'pedido',
  clientes_pedidos: 'cliente',
  config: 'config',
}

export const TABELA_POR_ENTIDADE = Object.fromEntries(
  Object.entries(ENTIDADE_POR_TABELA).map(([tabela, entidade]) => [entidade, tabela])
)

/** Identidade estável do registro entre aparelhos: uuid, uid ou chave. */
export function entidadeUuidDe(tabela, registro) {
  if (!registro || typeof registro !== 'object') return null
  const id = registro.uuid ?? registro.uid ?? registro.chave ?? registro.id
  return id == null ? null : String(id)
}

// ── Relógio híbrido (HLC) ────────────────────────────────────────────────
// `fisico_ms.contador.aparelho_id`: ordena as operações DESTE aparelho sem
// depender do relógio do celular estar certo (atrasa, adianta, muda fuso).
// A ordem final entre aparelhos será o `seq` do servidor (etapa 3).

export function proximoHlc(anterior, agoraMs, aparelhoId) {
  const [fisicoAnt, contadorAnt] = String(anterior || '').split('.')
  const fisico = Number(fisicoAnt) || 0
  const contador = Number(contadorAnt) || 0
  const agora = Number(agoraMs) || 0
  const [ms, cont] = agora > fisico ? [agora, 0] : [fisico, contador + 1]
  return `${ms}.${String(cont).padStart(4, '0')}.${aparelhoId}`
}

export function compararHlc(a, b) {
  const pa = String(a || '').split('.')
  const pb = String(b || '').split('.')
  const dMs = (Number(pa[0]) || 0) - (Number(pb[0]) || 0)
  if (dMs) return dMs
  const dCont = (Number(pa[1]) || 0) - (Number(pb[1]) || 0)
  if (dCont) return dCont
  return String(pa[2] || '').localeCompare(String(pb[2] || ''))
}

// ── Payload ──────────────────────────────────────────────────────────────
const CHAVE_SECRETA = /token|senha|password|secret/i
export const IMAGEM_OMITIDA = '[imagem omitida da operação]'

// Foto sincroniza como REFERÊNCIA, nunca base64: `foto-r2:<sha256 do
// conteúdo>`. A imagem em si sobe pro R2 na pasta do tenant antes do sync
// (services/fotosServidor.js) e o aparelho que recebe baixa pela
// referência e volta a guardar o dataURL local — a tela não muda.
export const PREFIXO_REFERENCIA_FOTO = 'foto-r2:'
const RE_REFERENCIA_FOTO = /^foto-r2:([0-9a-f]{64})$/
const RE_DATA_URL_IMAGEM = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/

export const ehReferenciaFoto = (v) =>
  typeof v === 'string' && RE_REFERENCIA_FOTO.test(v)

export const hashDaReferenciaFoto = (v) => RE_REFERENCIA_FOTO.exec(v || '')?.[1] || null

/** dataURL de imagem → { tipo, bytes } ou null. */
export function decodificarFotoDataUrl(valor) {
  const m = RE_DATA_URL_IMAGEM.exec(String(valor || ''))
  if (!m) return null
  try {
    const binario = atob(m[2])
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    return { tipo: m[1], bytes }
  } catch { return null }
}

/** Referência da foto (`foto-r2:<hash>`) ou null se não for dataURL válido. */
// Cache por dataURL: o sync confere as fotos locais a cada rodada e
// hashear a mesma imagem de novo seria desperdício no celular.
const cacheReferencia = new Map()
export function referenciaDaFoto(valor) {
  if (cacheReferencia.has(valor)) return cacheReferencia.get(valor)
  const decodificada = decodificarFotoDataUrl(valor)
  const referencia = decodificada
    ? PREFIXO_REFERENCIA_FOTO + sha256HexSync(decodificada.bytes) : null
  if (cacheReferencia.size >= 200) cacheReferencia.clear()
  cacheReferencia.set(valor, referencia)
  return referencia
}

/** Cópia serializável do fato, sem segredo e sem foto em base64: foto
 *  vira referência ao R2; imagem que não decodifica vira o marcador
 *  antigo (o servidor preserva a foto que já tem). */
export function sanitizarPayload(valor) {
  if (valor == null || typeof valor !== 'object') {
    if (typeof valor === 'string' && valor.startsWith('data:image') && valor.length > 200) {
      return referenciaDaFoto(valor) || IMAGEM_OMITIDA
    }
    return valor
  }
  if (Array.isArray(valor)) return valor.map(sanitizarPayload)
  const out = {}
  for (const [chave, v] of Object.entries(valor)) {
    if (CHAVE_SECRETA.test(chave) || v === undefined) continue
    out[chave] = sanitizarPayload(v)
  }
  return out
}

// ── Conferência fila × backup (o objetivo da etapa 2) ────────────────────
function estavel(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x) ?? 'undefined'
  if (Array.isArray(x)) return `[${x.map(estavel).join(',')}]`
  const chaves = Object.keys(x).filter(k => x[k] !== undefined).sort()
  return `{${chaves.map(k => `${JSON.stringify(k)}:${estavel(x[k])}`).join(',')}}`
}

const igual = (a, b) => estavel(a) === estavel(b)

function registroConfere(payloadRegistro, linhaBackup) {
  // Compara campo a campo o que a operação gravou; foto omitida e id
  // numérico local não são comparáveis. Campo que o backup tem a mais
  // (derivado depois) não é divergência.
  for (const [chave, v] of Object.entries(payloadRegistro || {})) {
    if (chave === 'id' || chave === 'clienteNome' || chave === 'lojaNome' || v === IMAGEM_OMITIDA) continue
    if (!igual(sanitizarPayload(linhaBackup?.[chave]), v)) return false
  }
  return true
}

/**
 * Confere a fila pendente contra um backup (formato de exportarDados):
 * a última operação de cada entidade precisa estar refletida no backup —
 * registro presente e igual (ou ausente, se a operação apagou; valor da
 * config igual). Divergência aqui = escrita que escapou do funil ou
 * backup que não reflete a fila. Operações antigas da mesma entidade não
 * são conferidas (foram substituídas pelas seguintes).
 */
export function verificarFilaContraBackup(fila, dados) {
  const pendentes = (fila || []).filter(op => op?.estado === 'pendente')
  const ultimaPorEntidade = new Map()
  for (const op of pendentes) {
    ultimaPorEntidade.set(`${op.entidade}:${op.entidade_uuid}`, op)
  }
  const divergencias = []
  for (const op of ultimaPorEntidade.values()) {
    const tabela = TABELA_POR_ENTIDADE[op.entidade]
    const linhas = Array.isArray(dados?.[tabela]) ? dados[tabela] : []
    const divergir = (motivo) => divergencias.push({
      op_id: op.op_id, tipo: op.tipo, entidade: op.entidade,
      entidade_uuid: op.entidade_uuid, motivo,
    })
    if (op.tipo.endsWith('.limpar')) {
      if (linhas.length) divergir('operação limpou a tabela, mas o backup ainda tem registros')
      continue
    }
    const linha = linhas.find(r => entidadeUuidDe(tabela, r) === String(op.entidade_uuid))
    if (op.tipo.endsWith('.apagar')) {
      if (linha) divergir('operação apagou, mas o registro está no backup')
      continue
    }
    if (!linha) {
      divergir('registro da operação não está no backup')
      continue
    }
    if (op.entidade === 'config') {
      if (op.payload?.valor !== undefined && !igual(sanitizarPayload(linha.valor), op.payload.valor)) {
        divergir('valor da config no backup difere da última operação')
      }
    } else if (op.payload?.registro && !registroConfere(op.payload.registro, linha)) {
      divergir('registro no backup difere da última operação')
    }
  }
  return { ok: divergencias.length === 0, conferidas: ultimaPorEntidade.size, divergencias }
}
