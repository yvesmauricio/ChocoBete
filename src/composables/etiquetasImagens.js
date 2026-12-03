// ─────────────────────────────────────────────────────────────────────────────
// Imagens das etiquetas (logo) para o PDF e para a impressão direta. Só roda no navegador.
//
// O PDF escrito à mão guarda a imagem como JPEG (/DCTDecode): aqui a figura (PNG, JPG…) é
// redesenhada num canvas com fundo branco (JPEG não tem transparência) e reduzida a no máximo
// `maxPx` no maior lado — o bastante para imprimir um logo de poucos cm a ~300 dpi sem pesar o PDF.
// ─────────────────────────────────────────────────────────────────────────────

const cache = new Map() // dataUrl de origem → Promise do resultado

function carregar(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível ler a imagem do logo.'))
    img.src = dataUrl
  })
}

/**
 * @param {string} dataUrl imagem de origem (data URL)
 * @returns {Promise<{ w:number, h:number, jpeg:string, dataUrl:string } | null>}
 *   jpeg = bytes do arquivo como string latin1 (formato que o escritor de PDF espera)
 */
export function prepararImagem(dataUrl, maxPx = 600) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return Promise.resolve(null)
  const chave = `${maxPx}|${dataUrl}`
  if (!cache.has(chave)) {
    cache.set(chave, carregar(dataUrl).then(img => {
      const k = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.max(1, Math.round(img.naturalWidth * k))
      const h = Math.max(1, Math.round(img.naturalHeight * k))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      const jpegUrl = canvas.toDataURL('image/jpeg', 0.92)
      return { w, h, jpeg: atob(jpegUrl.slice(jpegUrl.indexOf(',') + 1)), dataUrl: jpegUrl }
    }).catch(err => { cache.delete(chave); throw err }))
  }
  return cache.get(chave)
}
