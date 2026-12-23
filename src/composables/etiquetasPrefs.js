import { configGet, configSet } from '../db.js'
import { CALIBRACAO_PADRAO } from './etiquetasPdfCore.js'

// ─────────────────────────────────────────────────────────────────────────────
// Formas de gerar as etiquetas (a escolhida fica salva POR APARELHO):
//   'direta' → abre na hora o diálogo de impressão do Android (padrão)
//   'pdf'    → gera um PDF e abre o "Compartilhar" (ou baixa, no computador)
//   (o Word foi retirado: quem tinha 'docx' salvo passa para 'direta' sozinho.)
//
// A calibração também é por aparelho E por forma de imprimir: cada caminho
// (diálogo direto, PDF → app de impressão) pode escalar de um jeito.
// ─────────────────────────────────────────────────────────────────────────────
export const METODOS = ['direta', 'pdf']

// ── Onde ficam salvos ───────────────────────────────────────────────────────
// O dado principal fica no IndexedDB (o mesmo banco do resto do app) e o localStorage
// é cópia de segurança. A chave está em CONFIG_CHAVES_DO_APARELHO (db.js): não entra
// no backup nem no sync, porque cada celular/impressora tem o seu ajuste.
//
// Qual cópia vale quando as duas existem? A MAIS NOVA. Todo dado leva um carimbo (`ts`).
// Antes o IndexedDB sempre vencia: se uma gravação nele falhasse (banco ocupado, versão
// antiga do app aberta em outra aba…) mas a do localStorage desse certo, na próxima abertura
// o valor antigo do banco apagava a mudança — e parecia que "não salvou".
//
// A API é síncrona (lê de um cache em memória); a gravação é assíncrona e devolve
// uma promessa com true (gravou no banco do aparelho) ou false (falhou).
const CHAVE_DB = 'etq_impressao_aparelho'
const CHAVE_METODO = 'choco_etq_metodo_v1'
const CHAVE_TS = 'choco_etq_ts_v1'
const chaveCalibracao = (metodo) => (metodo === 'pdf' ? 'choco_etq_calibracao_pdf_v1' : 'choco_etq_calibracao_direta_v1')
const chaveMedidas = (metodo) => (metodo === 'pdf' ? 'choco_etq_medidas_pdf_v1' : 'choco_etq_medidas_direta_v1')

const numOk = (v) => typeof v === 'number' && Number.isFinite(v)
const calValida = (j) => !!j && [j.sx, j.sy, j.ox, j.oy].every(numOk)
const medValida = (j) => !!j && ['larguraMm', 'alturaMm', 'esquerdaMm', 'topoMm'].every(k => numOk(j[k]))

function lsGet(chave) {
  try { return JSON.parse(localStorage.getItem(chave) || 'null') } catch { return null }
}
function lsSet(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)) } catch { /* sem storage */ }
}
function lsDel(chave) {
  try { localStorage.removeItem(chave) } catch { /* ignora */ }
}

// Cache em memória: { ts, metodo, direta: {cal, med}, pdf: {cal, med} }
function vazio() { return { ts: 0, metodo: null, direta: { cal: null, med: null }, pdf: { cal: null, med: null } } }

/** Normaliza um objeto salvo (do banco ou da cópia) descartando o que for inválido. */
function normalizar(bruto) {
  const c = vazio()
  if (!bruto || typeof bruto !== 'object') return c
  if (METODOS.includes(bruto.metodo)) c.metodo = bruto.metodo
  if (numOk(bruto.ts)) c.ts = bruto.ts
  for (const k of ['direta', 'pdf']) {
    if (calValida(bruto[k]?.cal)) c[k].cal = { sx: bruto[k].cal.sx, sy: bruto[k].cal.sy, ox: bruto[k].cal.ox, oy: bruto[k].cal.oy }
    if (medValida(bruto[k]?.med)) c[k].med = { ...bruto[k].med }
  }
  return c
}

function doLocalStorage() {
  const c = vazio()
  try { const bruto = localStorage.getItem(CHAVE_METODO); if (METODOS.includes(bruto)) c.metodo = bruto } catch { /* ignora */ }
  try { const ts = Number(localStorage.getItem(CHAVE_TS)); if (numOk(ts)) c.ts = ts } catch { /* ignora */ }
  for (const k of ['direta', 'pdf']) {
    const cal = lsGet(chaveCalibracao(k)); if (calValida(cal)) c[k].cal = { sx: cal.sx, sy: cal.sy, ox: cal.ox, oy: cal.oy }
    const med = lsGet(chaveMedidas(k)); if (medValida(med)) c[k].med = { ...med }
  }
  return c
}
let cache = doLocalStorage() // já serve na hora, mesmo antes do IndexedDB responder

function espelharNoLocalStorage() {
  try { if (cache.metodo) localStorage.setItem(CHAVE_METODO, cache.metodo) } catch { /* ignora */ }
  try { localStorage.setItem(CHAVE_TS, String(cache.ts || 0)) } catch { /* ignora */ }
  for (const k of ['direta', 'pdf']) {
    if (cache[k].cal) lsSet(chaveCalibracao(k), cache[k].cal); else lsDel(chaveCalibracao(k))
    if (cache[k].med) lsSet(chaveMedidas(k), cache[k].med); else lsDel(chaveMedidas(k))
  }
}

// Resultado da última gravação no banco do aparelho (para a tela poder avisar quando falhar)
let gravacao = { ok: null, quando: 0 }

/** { ok: true|false|null, quando } — null = ainda não gravou nada nesta sessão. */
export function statusGravacaoPrefs() { return { ...gravacao } }

/**
 * Grava tudo (cópia local + banco do aparelho). `carimbar` renova o carimbo de tempo:
 * só fica false quando a gravação apenas repete um dado que já existia (migração/reparo).
 * @returns {Promise<boolean>} true se gravou no banco do aparelho
 */
function gravarTudo(carimbar = true) {
  // Sempre estritamente maior que o anterior: duas gravações no mesmo milissegundo não podem empatar
  if (carimbar) cache.ts = Math.max(Date.now(), (cache.ts || 0) + 1)
  espelharNoLocalStorage()
  return Promise.resolve(configSet(CHAVE_DB, JSON.parse(JSON.stringify(cache))))
    .then((ok) => { gravacao = { ok: ok === true, quando: Date.now() }; return ok === true })
    .catch(() => { gravacao = { ok: false, quando: Date.now() }; return false })
}

let carregamento = null
/** Lê o que está salvo no IndexedDB (uma vez). Chame e espere antes de ler os valores na tela. */
export function carregarPrefsEtiquetas() {
  if (!carregamento) {
    carregamento = (async () => {
      const salvo = await configGet(CHAVE_DB, null)
      if (salvo && typeof salvo === 'object') {
        const doBanco = normalizar(salvo)
        if ((cache.ts || 0) > (doBanco.ts || 0)) {
          // A cópia local é mais nova (inclui o que a pessoa mudou enquanto o banco respondia, ou
          // uma gravação anterior que não chegou ao banco): ela vale, e o banco é corrigido.
          await gravarTudo(false)
        } else {
          cache = doBanco
          espelharNoLocalStorage()
        }
      } else if (cache.metodo || cache.direta.cal || cache.pdf.cal) {
        await gravarTudo(false) // migração: tinha só no localStorage, passa para o IndexedDB
      }
    })().catch(() => { /* fica com o que veio do localStorage */ })
  }
  return carregamento
}
carregarPrefsEtiquetas()

export function lerMetodo() {
  return METODOS.includes(cache.metodo) ? cache.metodo : 'direta'
}

/** @returns {Promise<boolean>} true se ficou gravado no banco do aparelho */
export function salvarMetodo(m) {
  if (!METODOS.includes(m)) return Promise.resolve(false)
  cache.metodo = m
  return gravarTudo()
}

export function lerCalibracao(metodo = 'direta') {
  const c = cache[metodo === 'pdf' ? 'pdf' : 'direta'].cal
  return c ? { ...c } : { ...CALIBRACAO_PADRAO }
}

/** As quatro medidas (A, B, C, D) digitadas na última calibração — para reaparecerem nos campos. */
export function lerMedidas(metodo = 'direta') {
  const m = cache[metodo === 'pdf' ? 'pdf' : 'direta'].med
  return m ? { ...m } : null
}

/** Guarda a calibração (e as medidas que a geraram). @returns {Promise<boolean>} true se gravou no banco */
export function salvarCalibracao(c, metodo = 'direta', medidas = null) {
  const k = metodo === 'pdf' ? 'pdf' : 'direta'
  cache[k].cal = { sx: c.sx, sy: c.sy, ox: c.ox, oy: c.oy }
  cache[k].med = medValida(medidas) ? { larguraMm: medidas.larguraMm, alturaMm: medidas.alturaMm, esquerdaMm: medidas.esquerdaMm, topoMm: medidas.topoMm } : null
  return gravarTudo()
}

export function limparCalibracao(metodo = 'direta') {
  const k = metodo === 'pdf' ? 'pdf' : 'direta'
  cache[k] = { cal: null, med: null }
  return gravarTudo()
}

export function calibracaoAtiva(c) {
  return Math.abs(c.sx - 1) > 1e-6 || Math.abs(c.sy - 1) > 1e-6 || Math.abs(c.ox) > 1e-6 || Math.abs(c.oy) > 1e-6
}

const fmt = (v, casas = 1) => v.toFixed(casas).replace('.', ',')
export function descreverCalibracao(c) {
  const sinal = (v) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v))
  return `escala ${fmt(c.sx * 100)}% × ${fmt(c.sy * 100)}% · deslocamento X ${sinal(c.ox)} mm, Y ${sinal(c.oy)} mm`
}

/**
 * O navegador prometeu não apagar os dados do app? true/false, ou null se não dá para saber.
 * Quando é false, o Android pode limpar o banco E o localStorage ao faltar espaço.
 */
export async function armazenamentoPersistente() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) return await navigator.storage.persisted()
  } catch { /* ignora */ }
  return null
}

// Só para testes: reinicia o cache e o carregamento (simula abrir o app de novo).
export function _reiniciarParaTeste() {
  cache = doLocalStorage()
  carregamento = null
  gravacao = { ok: null, quando: 0 }
}
