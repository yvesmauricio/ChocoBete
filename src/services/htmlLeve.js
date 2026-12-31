// services/htmlLeve.js
// O servidor recusa cardápio com HTML acima de 1.500.000 caracteres, e as fotos vão
// embutidas nele. Aqui as fotos são reduzidas SÓ na cópia publicada, e só quando
// precisa: o que está salvo no app não muda.

export const LIMITE_HTML = 1_450_000 // folga em relação ao limite do servidor

// Do mais leve ao mais forte: [maior lado em px, qualidade]
const PASSOS = [[640, 0.8], [480, 0.74], [360, 0.68], [280, 0.62], [200, 0.55]]

const RE_FOTO = /data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+/g

function reduzirFoto(dataUrl, lado, qualidade) {
  return new Promise((resolve) => {
    const img = new Image()
    img.onerror = () => resolve(dataUrl)
    img.onload = () => {
      try {
        const escala = Math.min(1, lado / Math.max(img.width, img.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.width * escala))
        canvas.height = Math.max(1, Math.round(img.height * escala))
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        let nova = canvas.toDataURL('image/webp', qualidade)
        // Aparelho sem WebP devolve PNG: foto JPEG continua JPEG (PNG mantém a transparência)
        if (!nova.startsWith('data:image/webp') && dataUrl.startsWith('data:image/jpeg')) {
          nova = canvas.toDataURL('image/jpeg', qualidade)
        }
        resolve(nova.length < dataUrl.length ? nova : dataUrl)
      } catch { resolve(dataUrl) }
    }
    img.src = dataUrl
  })
}

/** Devolve o HTML dentro do limite. Lança erro legível se nem reduzindo couber. */
export async function caberNoServidor(html, { limite = LIMITE_HTML, reduzir = reduzirFoto } = {}) {
  if (html.length <= limite) return html
  const fotos = [...new Set(html.match(RE_FOTO) || [])]
  let menor = html
  for (const [lado, qualidade] of PASSOS) {
    const trocas = new Map()
    // uma de cada vez, para não estourar a memória do celular
    for (const foto of fotos) trocas.set(foto, await reduzir(foto, lado, qualidade))
    menor = html.replace(RE_FOTO, (foto) => trocas.get(foto) ?? foto)
    if (menor.length <= limite) return menor
  }
  const mb = (menor.length / 1_000_000).toFixed(1).replace('.', ',')
  throw new Error(`o cardápio ficou grande demais (${mb} MB) mesmo com as fotos reduzidas. Desative alguns itens ou remova algumas fotos`)
}
