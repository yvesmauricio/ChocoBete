// services/fotosInsumos.js
// Foto do insumo/embalagem, guardada de forma LEVE:
//
//  1. Comprime no próprio celular (WebP, lado maior 640px ≈ 30–70 KB) antes de guardar.
//  2. Guarda como Blob binário num IndexedDB PRÓPRIO ("chocobete_fotos"), separado do
//     banco principal. Assim a foto NÃO entra no backup/sync em JSON do Google Drive
//     (que incharia) nem no repositório do GitHub (que dispararia deploy a cada foto).
//  3. Opcional: espelha no Cloudflare R2 (via /api/admin/fotos/:uuid) para a foto
//     aparecer nos outros aparelhos. Só funciona se o bucket R2 estiver ligado como
//     binding "FOTOS" no Pages e o token do servidor estiver salvo em Ajustes.
//     Sem isso, tudo continua funcionando — só fica local neste aparelho.
//
// No cadastro do produto fica apenas `foto_v` (um número: quando a foto foi trocada).
// É esse número que faz os outros aparelhos saberem que há foto nova pra baixar.

import { carregarConfigD1, d1Configurado } from './d1Publish.js'

const NOME_DB = 'chocobete_fotos'
const STORE = 'fotos'

// ── IndexedDB mínimo (sem Dexie, de propósito: fica fora do exportarDados) ──
let _dbPromessa = null
function abrirDb() {
  if (_dbPromessa) return _dbPromessa
  _dbPromessa = new Promise((resolve, reject) => {
    const rq = indexedDB.open(NOME_DB, 1)
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE, { keyPath: 'uuid' })
    rq.onsuccess = () => resolve(rq.result)
    rq.onerror = () => { _dbPromessa = null; reject(rq.error) }
  })
  return _dbPromessa
}

function transacao(modo, fn) {
  return abrirDb().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(STORE, modo)
    const rq = fn(t.objectStore(STORE))
    t.oncomplete = () => resolve(rq?.result)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  }))
}

const lerRegistro = (uuid) => transacao('readonly', st => st.get(uuid))
const gravarRegistro = (reg) => transacao('readwrite', st => st.put(reg))
const apagarRegistro = (uuid) => transacao('readwrite', st => st.delete(uuid))
const lerTodos = () => transacao('readonly', st => st.getAll())

// ── Compressão ──────────────────────────────────────────────────────────
function carregarImagem(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve(img) }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Arquivo de imagem inválido.')) }
    img.src = url
  })
}

const paraBlob = (canvas, tipo, qualidade) => new Promise(resolve => canvas.toBlob(resolve, tipo, qualidade))

/** Reduz a foto (câmera/galeria) e devolve um Blob WebP leve (JPEG se o navegador não gerar WebP). */
export async function comprimirFoto(arquivo, { maxLado = 640, qualidade = 0.72 } = {}) {
  if (!arquivo) throw new Error('Nenhuma foto escolhida.')
  let origem
  try {
    // 'from-image' respeita a rotação do celular (EXIF) — sem isso a foto sai deitada
    origem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    origem = await carregarImagem(arquivo)
  }
  const larg0 = origem.width
  const alt0 = origem.height
  const escala = Math.min(1, maxLado / Math.max(larg0, alt0))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(larg0 * escala))
  canvas.height = Math.max(1, Math.round(alt0 * escala))
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(origem, 0, 0, canvas.width, canvas.height)
  origem.close?.()

  let blob = await paraBlob(canvas, 'image/webp', qualidade)
  if (!blob || blob.type !== 'image/webp') blob = await paraBlob(canvas, 'image/jpeg', 0.78)
  canvas.width = canvas.height = 0 // libera a memória do canvas
  if (!blob) throw new Error('Não foi possível processar a foto.')
  return blob
}

// ── Nuvem (Cloudflare R2) — opcional ────────────────────────────────────
// No computador (npm run dev) a chamada vai pelo próprio localhost e o Vite repassa ao site publicado
// (ver `server.proxy` no vite.config.js). Chamar https://chocobete.pages.dev direto do localhost é
// bloqueado pelo navegador (CORS) e dava "net::ERR_FAILED". Mesmo padrão do d1Publish.js.
const baseServidor = () => import.meta.env.DEV ? '' : String(import.meta.env.VITE_GH_DOMINIO || '').trim().replace(/\/+$/, '')

async function tokenServidor() {
  const c = await carregarConfigD1().catch(() => null)
  return d1Configurado(c) ? c.token : null
}

const urlNuvem = (uuid) => `${baseServidor()}/api/admin/fotos/${encodeURIComponent(uuid)}`

async function enviarParaNuvem(uuid, blob) {
  const token = await tokenServidor()
  if (!token) return false
  try {
    const r = await fetch(urlNuvem(uuid), {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type || 'image/webp' },
      body: blob,
    })
    return r.ok
  } catch { return false }
}

async function baixarDaNuvem(uuid) {
  const token = await tokenServidor()
  if (!token) return null
  try {
    const r = await fetch(urlNuvem(uuid), { headers: { Authorization: `Bearer ${token}` } })
    return r.ok ? await r.blob() : null
  } catch { return null }
}

async function removerDaNuvem(uuid) {
  const token = await tokenServidor()
  if (!token) return
  try { await fetch(urlNuvem(uuid), { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }) } catch { /* sem rede: sobra órfã, sem prejuízo */ }
}

// ── API usada pelas telas ───────────────────────────────────────────────

/** Guarda a foto neste aparelho e tenta espelhar na nuvem em segundo plano. `v` = foto_v do produto. */
export async function salvarFoto(uuid, blob, v) {
  navigator.storage?.persist?.().catch(() => {}) // pede ao navegador pra não apagar a foto por falta de espaço
  await gravarRegistro({ uuid, blob, v, pendente: true })
  enviarParaNuvem(uuid, blob).then(async ok => {
    if (ok) await gravarRegistro({ uuid, blob, v, pendente: false }).catch(() => {})
  })
}

/** Tenta de novo o envio das fotos que ficaram sem rede. Chamar ao abrir a tela de Estoque. */
export async function enviarFotosPendentes() {
  let todos = []
  try { todos = await lerTodos() } catch { return }
  for (const reg of todos) {
    if (!reg.pendente) continue
    if (await enviarParaNuvem(reg.uuid, reg.blob)) {
      await gravarRegistro({ ...reg, pendente: false }).catch(() => {})
    }
  }
}

export async function removerFoto(uuid) {
  try { await apagarRegistro(uuid) } catch { /* ignora */ }
  revogarUrl(uuid)
  removerDaNuvem(uuid)
}

// Evita baixar a mesma foto duas vezes ao mesmo tempo (lista com várias linhas)
const baixando = new Map()

/** Devolve o Blob da foto. Se este aparelho não tem (ou tem uma versão antiga), tenta buscar na nuvem. */
async function garantirFotoLocal(uuid, v) {
  let local = null
  try { local = await lerRegistro(uuid) } catch { /* ignora */ }
  if (local && Number(local.v) >= Number(v)) return local.blob

  if (!baixando.has(uuid)) {
    baixando.set(uuid, (async () => {
      const blob = await baixarDaNuvem(uuid)
      if (blob) await gravarRegistro({ uuid, blob, v, pendente: false }).catch(() => {})
      return blob
    })().finally(() => baixando.delete(uuid)))
  }
  const novo = await baixando.get(uuid)
  return novo || local?.blob || null
}

// URLs de exibição (object URL é só uma referência ao Blob — não duplica a imagem na memória)
const urls = new Map() // uuid -> { v, url }

function revogarUrl(uuid) {
  const atual = urls.get(uuid)
  if (atual) { URL.revokeObjectURL(atual.url); urls.delete(uuid) }
}

/** URL pronta pra <img src>, ou '' se não houver foto disponível. */
export async function urlDaFoto(uuid, v) {
  const atual = urls.get(uuid)
  if (atual && atual.v === v) return atual.url
  const blob = await garantirFotoLocal(uuid, v)
  if (!blob) return ''
  // Outra linha pode ter criado a mesma URL enquanto esta esperava: reaproveita em vez de revogar a que já está na tela
  const jaCriada = urls.get(uuid)
  if (jaCriada && jaCriada.v === v) return jaCriada.url
  revogarUrl(uuid)
  const url = URL.createObjectURL(blob)
  urls.set(uuid, { v, url })
  return url
}