// ─────────────────────────────────────────────────────────────────────────────
// Imagens das etiquetas para o PDF e para a impressão direta. Só roda no navegador.
// A versão PNG mantém transparência para SVG; o JPEG e sua máscara são usados no PDF.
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

function bytesLatin1(bytes) {
  let texto = ''
  for (let i = 0; i < bytes.length; i += 8192) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 8192))
  }
  return texto
}

async function comprimirAlpha(amostras) {
  if (typeof CompressionStream === 'undefined' || typeof Response === 'undefined') return null
  const stream = new Blob([amostras]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * @param {string} dataUrl imagem de origem (data URL)
 * @returns {Promise<{ w:number, h:number, jpeg:string, alphaData:string, alphaFilter:string, dataUrl:string } | null>}
 *   jpeg e alphaData = streams em latin1 para o escritor de PDF
 */
export function prepararImagem(dataUrl, maxPx = 600) {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return Promise.resolve(null)
  const chave = `${maxPx}|${dataUrl}`
  if (!cache.has(chave)) {
    cache.set(chave, carregar(dataUrl).then(async img => {
      const k = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.max(1, Math.round(img.naturalWidth * k))
      const h = Math.max(1, Math.round(img.naturalHeight * k))
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0, w, h)
      const pixels = ctx.getImageData(0, 0, w, h)
      const rgbCanvas = document.createElement('canvas')
      rgbCanvas.width = w
      rgbCanvas.height = h
      const rgbCtx = rgbCanvas.getContext('2d')
      const rgbPixels = rgbCtx.createImageData(w, h)
      const alphaSamples = new Uint8Array(w * h)
      let hasAlpha = false
      for (let i = 0; i < pixels.data.length; i += 4) {
        const alpha = pixels.data[i + 3]
        if (alpha < 255) hasAlpha = true
        rgbPixels.data[i] = pixels.data[i]
        rgbPixels.data[i + 1] = pixels.data[i + 1]
        rgbPixels.data[i + 2] = pixels.data[i + 2]
        rgbPixels.data[i + 3] = 255
        alphaSamples[i / 4] = alpha
      }
      rgbCtx.putImageData(rgbPixels, 0, 0)
      const jpegUrl = rgbCanvas.toDataURL('image/jpeg', 0.92)
      let alphaData = ''
      let alphaFilter = ''
      if (hasAlpha) {
        const compressed = await comprimirAlpha(alphaSamples)
        if (compressed) {
          alphaData = bytesLatin1(compressed)
          alphaFilter = 'FlateDecode'
        } else {
          const alphaCanvas = document.createElement('canvas')
          alphaCanvas.width = w
          alphaCanvas.height = h
          const alphaCtx = alphaCanvas.getContext('2d')
          const alphaPixels = alphaCtx.createImageData(w, h)
          for (let i = 0; i < alphaSamples.length; i++) {
            const j = i * 4
            alphaPixels.data[j] = alphaSamples[i]
            alphaPixels.data[j + 1] = alphaSamples[i]
            alphaPixels.data[j + 2] = alphaSamples[i]
            alphaPixels.data[j + 3] = 255
          }
          alphaCtx.putImageData(alphaPixels, 0, 0)
          const alphaUrl = alphaCanvas.toDataURL('image/jpeg', 0.98)
          alphaData = atob(alphaUrl.slice(alphaUrl.indexOf(',') + 1))
          alphaFilter = 'DCTDecode'
        }
      }
      return {
        w,
        h,
        jpeg: atob(jpegUrl.slice(jpegUrl.indexOf(',') + 1)),
        alphaData,
        alphaFilter,
        dataUrl: canvas.toDataURL('image/png')
      }
    }).catch(err => { cache.delete(chave); throw err }))
  }
  return cache.get(chave)
}

export async function prepararImagensTemplate(template, logo) {
  const imagens = {}
  for (const bloco of template?.blocos || []) {
    if (bloco.tipo !== 'imagem' || bloco.visivel === false) continue
    const fonte = bloco.fonte || 'logo'
    if (Object.hasOwn(imagens, fonte)) continue
    const origem = fonte === 'logo' ? logo : bloco.imagem
    if (!origem) continue
    const imagem = await prepararImagem(origem)
    if (imagem) imagens[fonte] = imagem
  }
  return imagens
}
