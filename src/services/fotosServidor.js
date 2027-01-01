// Fotos pelo servidor (R2 por tenant).
//
// No aparelho a foto continua dataURL local (a tela não muda). Na fila e
// no estado do servidor ela é só a referência `foto-r2:<sha256>`:
//  · antes de sincronizar, as fotos locais que faltam sobem pra
//    PUT /api/fotos/<hash> (sessão da loja; HEAD antes — foto que já
//    está no R2 não sobe de novo, plano free agradece);
//  · ao aplicar delta/snapshot, a referência baixa de GET /api/fotos/
//    <hash> e volta a ser dataURL neste aparelho — aparelho novo recebe
//    as fotos junto com os dados, sem base64 trafegar na fila.
// Quem chama injeta token/fetch (syncServidor), pra não criar ciclo de
// importação nem duplicar a renovação da sessão.
import {
  decodificarFotoDataUrl, ehReferenciaFoto, hashDaReferenciaFoto,
  referenciaDaFoto, IMAGEM_OMITIDA,
} from '../operacoes.js'

const MAX_SIMULTANEAS = 3

/** Todas as fotos dataURL de um valor (recursivo), por hash. */
export function coletarFotosDataUrl(valor, achadas = new Map()) {
  if (typeof valor === 'string') {
    if (valor.startsWith('data:image') && valor.length > 200) {
      const referencia = referenciaDaFoto(valor)
      const decodificada = referencia && decodificarFotoDataUrl(valor)
      if (decodificada) {
        achadas.set(hashDaReferenciaFoto(referencia), decodificada)
      }
    }
    return achadas
  }
  if (!valor || typeof valor !== 'object') return achadas
  for (const v of Array.isArray(valor) ? valor : Object.values(valor)) {
    coletarFotosDataUrl(v, achadas)
  }
  return achadas
}

async function emParalelo(itens, fn) {
  const fila = [...itens]
  const resultados = []
  async function trabalhador() {
    while (fila.length) resultados.push(await fn(fila.shift()))
  }
  await Promise.all(
    Array.from({ length: Math.min(MAX_SIMULTANEAS, fila.length) }, trabalhador))
  return resultados
}

/**
 * Sobe as fotos dos dados locais que ainda não estão no R2 da loja.
 * Devolve { enviadas, jaEstavam, indisponivel }.
 *  · R2 não configurado (501): indisponivel=true — quem chama manda a
 *    referência como marcador antigo e o sync não trava por foto.
 *  · Falha de rede/servidor: lança — o sync inteiro espera a próxima
 *    tentativa, com a fila intacta, em vez de distribuir referência
 *    pra foto que não existe.
 *  · Foto recusada de forma permanente (4xx): fica só neste aparelho e
 *    a referência dela é devolvida em `recusadas` pra virar marcador.
 */
export async function subirFotosLocais(
  dadosLocais, { token, fetchFn, jaConfirmadas = new Set() },
) {
  const fotos = coletarFotosDataUrl(dadosLocais)
  const resumo = {
    enviadas: 0, jaEstavam: 0, indisponivel: false,
    recusadas: new Set(), confirmadas: new Set(),
  }
  if (!fotos.size) return resumo
  if (!token) { resumo.indisponivel = true; return resumo }

  const pendentes = [...fotos.entries()].filter(([hash]) => {
    if (!jaConfirmadas.has(hash)) return true
    resumo.jaEstavam++
    resumo.confirmadas.add(hash)
    return false
  })
  await emParalelo(pendentes, async ([hash, { tipo, bytes }]) => {
    const cabecalho = { authorization: `Bearer ${token}` }
    const existe = await fetchFn(`/api/fotos/${hash}`, { method: 'HEAD', headers: cabecalho })
    if (existe.ok) { resumo.jaEstavam++; resumo.confirmadas.add(hash); return }
    if (existe.status === 501) { resumo.indisponivel = true; return }
    if (existe.status !== 404) {
      const erro = new Error(`Servidor respondeu ${existe.status} ao conferir foto`)
      erro.status = existe.status
      throw erro
    }
    const resp = await fetchFn(`/api/fotos/${hash}`, {
      method: 'PUT',
      headers: { ...cabecalho, 'content-type': tipo },
      body: bytes,
    })
    if (resp.ok) { resumo.enviadas++; resumo.confirmadas.add(hash); return }
    if (resp.status === 501) { resumo.indisponivel = true; return }
    if (resp.status >= 400 && resp.status < 500) {
      resumo.recusadas.add(hash) // formato/tamanho: não adianta repetir
      return
    }
    const erro = new Error(`Servidor respondeu ${resp.status} ao enviar foto`)
    erro.status = resp.status
    throw erro
  })
  return resumo
}

/** Referência → dataURL baixado do R2 da loja, ou null. */
export async function baixarFotoReferencia(referencia, { token, fetchFn }) {
  const hash = hashDaReferenciaFoto(referencia)
  if (!hash || !token) return null
  try {
    const resp = await fetchFn(`/api/fotos/${hash}`, {
      headers: { authorization: `Bearer ${token}` },
    })
    if (!resp.ok) return null
    const blob = await resp.blob()
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let binario = ''
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    }
    return `data:${blob.type || 'image/webp'};base64,${btoa(binario)}`
  } catch {
    return null
  }
}

/**
 * Troca, num valor vindo do servidor, cada referência de foto pelo
 * dataURL baixado. Referência que não baixa vira o marcador antigo:
 * aplicarEstado preserva a foto local em vez de apagar (aparelho novo
 * fica sem aquela foto até um próximo snapshot, nunca com imagem
 * quebrada). Baixa cada hash uma vez só, no máximo 3 ao mesmo tempo.
 */
export async function resolverReferenciasFoto(valor, { token, fetchFn }) {
  const referencias = new Set()
  const coletar = (v) => {
    if (ehReferenciaFoto(v)) referencias.add(v)
    else if (v && typeof v === 'object') {
      for (const filho of Array.isArray(v) ? v : Object.values(v)) coletar(filho)
    }
  }
  coletar(valor)
  if (!referencias.size) return valor

  const baixadas = new Map()
  await emParalelo([...referencias], async (referencia) => {
    baixadas.set(referencia, await baixarFotoReferencia(referencia, { token, fetchFn }))
  })
  const trocar = (v) => {
    if (ehReferenciaFoto(v)) return baixadas.get(v) || IMAGEM_OMITIDA
    if (Array.isArray(v)) return v.map(trocar)
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([k, filho]) => [k, trocar(filho)]))
    }
    return v
  }
  return trocar(valor)
}

/**
 * Referência sem foto no R2 (indisponível/recusada) volta a ser o
 * marcador antigo no que vai pro servidor: o estado preserva a foto
 * que o outro aparelho já tem, em vez de apontar pra nada.
 */
export function rebaixarReferenciasFoto(valor, hashesSemFoto) {
  if (ehReferenciaFoto(valor)) {
    return hashesSemFoto.has(hashDaReferenciaFoto(valor)) ? IMAGEM_OMITIDA : valor
  }
  if (Array.isArray(valor)) return valor.map(v => rebaixarReferenciasFoto(v, hashesSemFoto))
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([k, v]) => [k, rebaixarReferenciasFoto(v, hashesSemFoto)]))
  }
  return valor
}

/** Todos os hashes de referência presentes num valor. */
export function hashesReferenciados(valor, achados = new Set()) {
  if (ehReferenciaFoto(valor)) achados.add(hashDaReferenciaFoto(valor))
  else if (valor && typeof valor === 'object') {
    for (const v of Array.isArray(valor) ? valor : Object.values(valor)) {
      hashesReferenciados(v, achados)
    }
  }
  return achados
}
