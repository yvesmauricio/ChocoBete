import { saveAs } from 'file-saver'
import {
  planejarFolhas,
  montarPdfEtiquetas,
  montarPdfTeste,
  montarPdfGabarito,
  montarSvgsEtiquetas,
  montarSvgTeste,
  montarSvgGabarito
} from './etiquetasPdfCore.js'
import { ESTILO_PADRAO } from './etiquetasEstilo.js'
import { prepararImagem } from './etiquetasImagens.js'
import { gerarQrMatriz } from '../services/qrCodeService.js'

// Preferências de impressão (forma de gerar + calibração) ficam em etiquetasPrefs.js.
// São reexportadas aqui para os módulos que já importavam deste arquivo.
import { lerCalibracao, carregarPrefsEtiquetas } from './etiquetasPrefs.js'
export {
  METODOS, carregarPrefsEtiquetas, lerMetodo, salvarMetodo, lerCalibracao, lerMedidas, salvarCalibracao,
  limparCalibracao, calibracaoAtiva, descreverCalibracao, statusGravacaoPrefs, armazenamentoPersistente
} from './etiquetasPrefs.js'

// ── Impressão direta (diálogo do Android) ───────────────────────────────────
const ID_ESTILO = 'etq-print-style'
const ID_RAIZ = 'etq-print-root'

/**
 * Monta a folha (SVG em milímetros) numa área só visível na impressão e chama window.print().
 * O conteúdo FICA no documento depois de imprimir (escondido na tela): no Android o diálogo
 * monta a pré-visualização depois do print() retornar, e remover antes deixaria a folha em branco.
 * É trocado na próxima impressão.
 */
export function abrirImpressao(svgs, pagina = { w: 210, h: 297 }) {
  document.getElementById(ID_RAIZ)?.remove()
  document.getElementById(ID_ESTILO)?.remove()

  const estilo = document.createElement('style')
  estilo.id = ID_ESTILO
  estilo.textContent = `
    #${ID_RAIZ} { display: none; }
    @page { size: ${pagina.w}mm ${pagina.h}mm; margin: 0; }
    @media print {
      html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; background: #fff !important; }
      body > *:not(#${ID_RAIZ}) { display: none !important; }
      #${ID_RAIZ} { display: block !important; position: static !important; }
      #${ID_RAIZ} .etq-pg { width: ${pagina.w}mm; height: ${pagina.h}mm; overflow: hidden; break-after: page; page-break-after: always; }
      #${ID_RAIZ} .etq-pg:last-child { break-after: auto; page-break-after: auto; }
      #${ID_RAIZ} svg { display: block; width: ${pagina.w}mm; height: ${pagina.h}mm; }
    }`

  const raiz = document.createElement('div')
  raiz.id = ID_RAIZ
  raiz.setAttribute('aria-hidden', 'true')
  raiz.innerHTML = svgs.map(s => `<div class="etq-pg">${s}</div>`).join('')

  document.head.appendChild(estilo)
  document.body.appendChild(raiz)
  // dá um respiro para o navegador aplicar o estilo antes de capturar a folha
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => { window.print(); resolve() })))
}

/**
 * Prepara o que o motor de templates precisa do navegador: imagens (logo → JPEG) e QR code.
 * `opcoes` = { template, globais, logo (data URL) }; sem template devolve {} (etiqueta clássica).
 */
export async function prepararOpcoes(opcoes) {
  if (!opcoes || !opcoes.template) return {}
  const imagens = {}
  const usaLogo = opcoes.template.blocos.some(b => b.tipo === 'imagem' && b.visivel !== false && b.fonte === 'logo')
  if (usaLogo && opcoes.logo) {
    const img = await prepararImagem(opcoes.logo)
    if (img) imagens.logo = img
  }
  return { template: opcoes.template, globais: opcoes.globais || {}, imagens, qr: gerarQrMatriz }
}

function validar(etiquetas, mapaPosicoes) {
  if (!mapaPosicoes && !etiquetas.length) return { ok: false, erro: 'Não há etiquetas válidas para gerar.' }
  if (mapaPosicoes && mapaPosicoes.size === 0) return { ok: false, erro: 'Marque pelo menos uma posição na folha para gerar.' }
  return null
}

/**
 * Abre o diálogo de impressão do Android
 * já com a folha, aplicando a calibração salva para a impressão direta.
 * `estilo` = estilo visual da etiqueta (etiquetasEstilo.js); omitido = estilo padrão.
 * `modelo` = modelo de folha (etiquetasModelos.js); omitido = Pimaco A5Q-1226.
 * `opcoes` = { template, globais, logo } para etiquetas montadas por template (ver prepararOpcoes).
 */
export async function imprimirEtiquetas(etiquetas, contato, startPos, _nomeArquivoBase, mapaPosicoes = null, estilo = null, modelo = null, opcoes = null) {
  const invalida = validar(etiquetas, mapaPosicoes)
  if (invalida) return invalida
  try {
    await carregarPrefsEtiquetas()
    const plano = planejarFolhas(etiquetas, contato, startPos, mapaPosicoes, modelo)
    await abrirImpressao(montarSvgsEtiquetas(plano, lerCalibracao('direta'), estilo || ESTILO_PADRAO, await prepararOpcoes(opcoes)))
    return { ok: true, novaPosicao: plano.novaPosicao, totalFolhas: plano.totalFolhas }
  } catch (err) {
    console.error(err)
    return { ok: false, erro: err.message || 'Erro ao abrir a impressão.' }
  }
}

// ── PDF (compartilhar / baixar) ─────────────────────────────────────────────
/**
 * No celular abre o "Compartilhar" (dá para mandar para o HP Smart, Drive, ou qualquer app
 * que imprima); no computador, baixa o arquivo.
 * @returns {Promise<{ ok: boolean, cancelado?: boolean }>}
 */
export async function entregarPdf(bytes, nomeArquivo, titulo) {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '')
  if (mobile && typeof File === 'function' && navigator.canShare && navigator.share) {
    try {
      const arquivo = new File([blob], `${nomeArquivo}.pdf`, { type: 'application/pdf' })
      if (navigator.canShare({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], title: titulo })
        return { ok: true }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, cancelado: true }
      // qualquer outro erro: cai no download normal
    }
  }
  saveAs(blob, `${nomeArquivo}.pdf`)
  return { ok: true }
}

/** PDF das etiquetas, já com a calibração salva para o caminho "PDF". */
export async function gerarPdfEtiquetas(etiquetas, contato, startPos, nomeArquivoBase = 'etiquetas', mapaPosicoes = null, estilo = null, modelo = null, opcoes = null) {
  const invalida = validar(etiquetas, mapaPosicoes)
  if (invalida) return invalida
  try {
    await carregarPrefsEtiquetas()
    const plano = planejarFolhas(etiquetas, contato, startPos, mapaPosicoes, modelo)
    const bytes = montarPdfEtiquetas(plano, lerCalibracao('pdf'), estilo || ESTILO_PADRAO, await prepararOpcoes(opcoes))
    const r = await entregarPdf(bytes, nomeArquivoBase, 'Etiquetas')
    if (r.cancelado) return { ok: false, erro: 'Envio cancelado. Nenhuma etiqueta foi marcada como usada.' }
    return { ok: true, novaPosicao: plano.novaPosicao, totalFolhas: plano.totalFolhas }
  } catch (err) {
    console.error(err)
    return { ok: false, erro: err.message || 'Erro ao gerar o PDF das etiquetas.' }
  }
}

/**
 * Gabarito do modelo de folha: só os contornos e os números das etiquetas, para conferir as
 * medidas contra a folha física. Usa a calibração do caminho escolhido (se imprime direto ou PDF).
 */
export async function imprimirGabarito(modelo, metodo = 'direta') {
  try {
    await carregarPrefsEtiquetas()
    if (metodo === 'pdf') {
      const r = await entregarPdf(montarPdfGabarito(modelo, lerCalibracao('pdf')), 'gabarito-etiquetas', 'Gabarito')
      return r.cancelado ? { ok: false, erro: 'Envio cancelado.' } : { ok: true }
    }
    await abrirImpressao(montarSvgGabarito(modelo, lerCalibracao('direta')))
    return { ok: true }
  } catch (err) {
    console.error(err)
    return { ok: false, erro: err.message || 'Erro ao gerar o gabarito.' }
  }
}

/** Folha de teste para calibrar, pelo MESMO caminho que será usado (nunca aplica calibração). */
export async function imprimirFolhaTeste(metodo = 'direta') {
  try {
    if (metodo === 'pdf') {
      const r = await entregarPdf(montarPdfTeste(), 'folha-de-teste-etiquetas', 'Folha de teste')
      return r.cancelado ? { ok: false, erro: 'Envio cancelado.' } : { ok: true }
    }
    await abrirImpressao(montarSvgTeste())
    return { ok: true }
  } catch (err) {
    console.error(err)
    return { ok: false, erro: err.message || 'Erro ao gerar a folha de teste.' }
  }
}
