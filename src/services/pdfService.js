/**
 * Serviço para gerenciamento e extração de texto de arquivos PDF usando pdf.js
 *
 * O pdf.js vem empacotado no build (pdfjs-dist do package.json), por
 * import dinâmico: vira chunk sob demanda e entra no precache do
 * Service Worker junto com o worker — importar extrato em PDF funciona
 * offline, sem baixar nada de CDN na hora.
 */

let pdfjsPromise = null

function getPdfJs() {
  pdfjsPromise ??= (async () => {
    const [pdfjsLib, { default: workerUrl }] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    ])
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl
    return pdfjsLib
  })()
  return pdfjsPromise
}

export async function extrairTextoPdf(arquivo) {
  const pdfjsLib = await getPdfJs()
  const arrayBuffer = await arquivo.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  try {
    let texto = ''
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      const pageText = content.items.map(item => item.str).join(' ')
      texto += pageText + '\n'
    }
    return texto
  } finally {
    await pdf.destroy()
  }
}
