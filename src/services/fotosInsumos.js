// services/fotosInsumos.js
// Foto do insumo/embalagem, guardada de forma LEVE:
//
//  1. Comprime no próprio celular (WebP, lado maior 640px ≈ 30–70 KB) antes de guardar.
//  2. Guarda como Blob binário num IndexedDB PRÓPRIO ("chocobete_fotos"), separado do
//     banco principal. Assim a foto NÃO entra no backup/sync em JSON do Google Drive
//     (que incharia) nem em arquivo estático do site (que dispararia deploy a cada foto).
//  3. Espelha no Cloudflare R2 (via /api/admin/fotos/:uuid), na pasta da
//     loja, para a foto aparecer nos outros aparelhos. Autentica com a
//     sessão do sync (Admin ou Bete, sem dado de custo) ou, no aparelho
//     sem login, com o token do servidor salvo em Ajustes. Sem R2
//     (binding "FOTOS") ou sem nenhum dos dois, fica só local.
//
// No cadastro do produto fica apenas `foto_v` (um número: quando a foto foi trocada).
// É esse número que faz os outros aparelhos saberem que há foto nova pra baixar.
// Na nuvem a versão faz parte do nome do arquivo (insumos/<uuid>/<v>): enquanto a foto nova ainda
// está subindo ela simplesmente não existe, e nenhum aparelho grava foto velha com o número novo.
//
// Registro local: { uuid, blob, v, pendente, versionada }
//   pendente   = ainda não chegou na nuvem        versionada = já está no formato novo da nuvem
//   excluir    = (sem blob) exclusão que ainda precisa ser confirmada na nuvem
//   legado     = cópia da foto no formato antigo da nuvem (v = 0, até achar a versionada)

import { carregarConfigD1, d1Configurado } from './d1Publish.js'
import { baseServidor } from './dominioPublico.js'
import { tokenAcessoServidor } from './syncServidor.js'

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

async function tokenServidor() {
  // Sessão da loja primeiro: é ela que diz o tenant (pasta no R2) e
  // funciona também no aparelho da Bete, que não tem token do servidor.
  const acesso = await tokenAcessoServidor().catch(() => null)
  if (acesso?.token) return acesso.token
  const c = await carregarConfigD1().catch(() => null)
  return d1Configurado(c) ? c.token : null
}

const urlNuvem = (uuid, consulta = '') => `${baseServidor()}/api/admin/fotos/${encodeURIComponent(uuid)}${consulta}`

async function enviarParaNuvem(uuid, blob, v) {
  const token = await tokenServidor()
  if (!token || !v) return false
  try {
    const r = await fetch(urlNuvem(uuid, `?v=${encodeURIComponent(v)}`), {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type || 'image/webp' },
      body: blob,
    })
    return r.ok
  } catch { return false }
}

// No máximo 3 downloads ao mesmo tempo: um aparelho novo abrindo a lista não dispara dezenas de pedidos
const MAX_SIMULTANEOS = 3
let emAndamento = 0
const fila = []
function vez() {
  if (emAndamento < MAX_SIMULTANEOS) { emAndamento++; return Promise.resolve() }
  return new Promise(resolve => fila.push(resolve))
}
function liberarVez() {
  const proximo = fila.shift()
  if (proximo) proximo(); else emAndamento--
}

async function baixarDaNuvem(uuid, consulta) {
  const token = await tokenServidor()
  if (!token) return null
  await vez()
  try {
    const r = await fetch(urlNuvem(uuid, consulta), { headers: { Authorization: `Bearer ${token}` } })
    return r.ok ? await r.blob() : null
  } catch { return null } finally { liberarVez() }
}

const baixarVersao = (uuid, v) => baixarDaNuvem(uuid, `?v=${encodeURIComponent(v)}`)
const baixarLegado = (uuid) => baixarDaNuvem(uuid, '?legado=1')

async function removerDaNuvem(uuid) {
  const token = await tokenServidor()
  if (!token) return false
  try {
    const r = await fetch(urlNuvem(uuid), { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
    return r.ok
  } catch { return false }
}

// ── API usada pelas telas ───────────────────────────────────────────────

/** Guarda a foto neste aparelho e tenta espelhar na nuvem em segundo plano. `v` = foto_v do produto. */
export async function salvarFoto(uuid, blob, v) {
  navigator.storage?.persist?.().catch(() => {}) // pede ao navegador pra não apagar a foto por falta de espaço
  await gravarRegistro({ uuid, blob, v, pendente: true, versionada: true })
  enviarParaNuvem(uuid, blob, v).then(async ok => {
    if (ok) await gravarRegistro({ uuid, blob, v, pendente: false, versionada: true }).catch(() => {})
  })
}

/**
 * Chamar ao abrir a tela de Estoque. Tenta de novo, o que ficou sem rede:
 *  • envios de fotos (e passa pro formato versionado as que foram enviadas antes dessa mudança);
 *  • exclusões que não chegaram na nuvem.
 */
export async function enviarFotosPendentes() {
  let todos = []
  try { todos = await lerTodos() } catch { return }
  for (const reg of todos) {
    if (reg.excluir) {
      if (await removerDaNuvem(reg.uuid)) await apagarRegistro(reg.uuid).catch(() => {})
      continue
    }
    if (reg.legado || !reg.blob) continue
    if (!reg.pendente && reg.versionada) continue
    if (await enviarParaNuvem(reg.uuid, reg.blob, reg.v)) {
      await gravarRegistro({ ...reg, pendente: false, versionada: true }).catch(() => {})
    }
  }
}

export async function removerFoto(uuid) {
  revogarUrl(uuid)
  // Marca a exclusão antes: se estiver sem rede, ela é refeita depois (não sobra arquivo na nuvem)
  try { await gravarRegistro({ uuid, excluir: true, v: Date.now() }) } catch { /* ignora */ }
  if (await removerDaNuvem(uuid)) { try { await apagarRegistro(uuid) } catch { /* ignora */ } }
}

/**
 * Apaga deste aparelho as fotos de produtos que já não têm foto (trocados ou excluídos em outro aparelho).
 * `comFoto` = Map(uuid → foto_v) dos produtos que TÊM foto. Não mexe em fotos ainda por enviar nem em exclusões.
 * Só roda quando a lista de produtos já carregou (lista vazia = ainda sincronizando).
 */
export async function limparFotosOrfas(comFoto) {
  if (!comFoto || comFoto.size === 0) return
  let todos = []
  try { todos = await lerTodos() } catch { return }
  for (const reg of todos) {
    if (reg.excluir || reg.pendente) continue
    if (!comFoto.has(reg.uuid)) {
      revogarUrl(reg.uuid)
      await apagarRegistro(reg.uuid).catch(() => {})
    }
  }
}

// Evita baixar a mesma foto duas vezes ao mesmo tempo (lista com várias linhas)
const baixando = new Map()
// Quem não achou a foto na nuvem não pergunta de novo por 45 segundos (ela pode ainda estar subindo)
const falhas = new Map() // `${uuid}:${v}` -> instante da última tentativa
const ESPERA_NOVA_TENTATIVA = 45_000

/**
 * Devolve { blob, definitivo }. `definitivo` = é a versão pedida (ou mais nova);
 * falso = foto provisória (versão antiga ou formato antigo) enquanto a nova não chega.
 */
async function garantirFotoLocal(uuid, v) {
  let local = null
  try { local = await lerRegistro(uuid) } catch { /* ignora */ }
  if (local?.excluir) local = null
  if (local?.blob && !local.legado && Number(local.v) >= Number(v)) return { blob: local.blob, definitivo: true }

  const chave = `${uuid}:${v}`
  const provisoria = local?.blob ? { blob: local.blob, definitivo: false } : { blob: null, definitivo: false }
  if (Date.now() - (falhas.get(chave) || 0) < ESPERA_NOVA_TENTATIVA) return provisoria

  if (!baixando.has(uuid + ':' + v)) {
    baixando.set(uuid + ':' + v, (async () => {
      let blob = await baixarVersao(uuid, v)
      if (blob) {
        await gravarRegistro({ uuid, blob, v, pendente: false, versionada: true }).catch(() => {})
        return { blob, definitivo: true }
      }
      falhas.set(chave, Date.now())
      // Sem a versão nova e sem nada local: tenta a foto do formato antigo, só pra não ficar sem imagem
      if (!local?.blob) {
        blob = await baixarLegado(uuid)
        if (blob) {
          await gravarRegistro({ uuid, blob, v: 0, pendente: false, legado: true }).catch(() => {})
          return { blob, definitivo: false }
        }
      }
      return provisoria
    })().finally(() => baixando.delete(uuid + ':' + v)))
  }
  return baixando.get(uuid + ':' + v)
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
  const { blob, definitivo } = await garantirFotoLocal(uuid, v)
  if (!blob) return ''
  // Outra linha pode ter criado a mesma URL enquanto esta esperava: reaproveita em vez de revogar a que já está na tela
  const jaCriada = urls.get(uuid)
  if (jaCriada && jaCriada.v === v) return jaCriada.url
  revogarUrl(uuid)
  const url = URL.createObjectURL(blob)
  // Foto provisória fica marcada com versão 0: na próxima chamada tenta de novo buscar a definitiva
  urls.set(uuid, { v: definitivo ? v : 0, url })
  return url
}
