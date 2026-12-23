// ─────────────────────────────────────────────────────────────────────────────
// Templates prontos (produto, produção, armazenamento, marca) — desenhados para o TAMANHO da
// etiqueta da folha em uso: as linhas se repartem pela altura disponível e as fontes seguem a
// altura de cada linha. Servem de ponto de partida: viram um template comum no editor.
// Módulo puro.
// ─────────────────────────────────────────────────────────────────────────────

import { normalizarTemplate } from './etiquetasTemplate.js'
import { normalizarEstilo } from './etiquetasEstilo.js'

export const TIPOS_ETIQUETA = Object.freeze([
  { id: 'produto', nome: 'Produto', icone: 'fas fa-cookie-bite', descricao: 'Nome, descrição, peso, preço, validade e conservação' },
  { id: 'producao', nome: 'Produção', icone: 'fas fa-industry', descricao: 'Fabricação, validade, lote, quantidade e responsável' },
  { id: 'armazenamento', nome: 'Armazenamento', icone: 'fas fa-box-archive', descricao: 'Insumo ou produto, data de abertura, validade e código interno' },
  { id: 'marca', nome: 'Marca', icone: 'fas fa-store', descricao: 'Logo, nome da loja, contato e redes sociais' }
])

export const TIPOS_PRESET = Object.freeze([
  ...TIPOS_ETIQUETA,
  { id: 'cacau-premium', nome: 'Cacau Premium', icone: 'fas fa-gem', descricao: 'Logo, nome elegante, detalhe dourado, peso e validade' }
])

const PT_POR_MM = 2.2 // pt de fonte que cabem por mm de altura de linha (já com folga de entrelinha)
const meio = (v) => Math.round(v * 2) / 2

// Linhas de cada tipo: { fr: peso na altura, max: tamanho máximo em pt, minH: só entra se a área tiver essa altura (mm),
// cols: [{ texto, w, alinha, negrito }], texto, negrito, sec: cor secundária, maxLinhas }
const LINHAS = {
  produto: [
    { texto: '{sabor}', fr: 3, max: 14, negrito: true, maxLinhas: 2 },
    { texto: '{descricao}', fr: 2.2, max: 7, minH: 15, sec: true, maxLinhas: 2, valign: 'top' },
    { cols: [{ texto: '{peso}', w: 0.5, alinha: 'left' }, { texto: '{preco}', w: 0.5, alinha: 'right', negrito: true }], fr: 2.2, max: 10 },
    { cols: [{ texto: 'Fab: {fabricacao}', w: 0.5, alinha: 'left' }, { texto: 'Val: {validade}', w: 0.5, alinha: 'right' }], fr: 1.6, max: 6.5, sec: true },
    { texto: '{conservacao}', fr: 1.6, max: 6, minH: 21, sec: true },
    { texto: '{loja} {contato}', fr: 1.4, max: 5, minH: 25, sec: true }
  ],
  producao: [
    { texto: '{sabor}', fr: 3, max: 14, negrito: true, maxLinhas: 2 },
    { cols: [{ texto: 'Fab: {fabricacao}', w: 0.5, alinha: 'left' }, { texto: 'Val: {validade}', w: 0.5, alinha: 'right' }], fr: 2, max: 8 },
    { cols: [{ texto: 'Lote: {lote}', w: 0.55, alinha: 'left', negrito: true }, { texto: '{quantidade}', w: 0.45, alinha: 'right', negrito: true }], fr: 2, max: 8 },
    { texto: 'Resp.: {responsavel}', fr: 1.6, max: 6.5, minH: 13, sec: true }
  ],
  armazenamento: [
    { texto: '{sabor}', fr: 3, max: 14, negrito: true, maxLinhas: 2 },
    { texto: 'Aberto em: {abertura}', fr: 2, max: 8 },
    { texto: 'Validade: {validade}', fr: 2.2, max: 9, negrito: true },
    { cols: [{ texto: 'ID: {codigo}', w: 0.5, alinha: 'left' }, { texto: '{responsavel}', w: 0.5, alinha: 'right' }], fr: 1.6, max: 6.5, minH: 15, sec: true },
    { texto: '{conservacao}', fr: 1.6, max: 6, minH: 22, sec: true }
  ],
  marca: [
    { texto: '{loja}', fr: 3, max: 13, negrito: true, maxLinhas: 2 },
    { texto: '{contato}', fr: 1.8, max: 8, sec: true },
    { texto: '{instagram}', fr: 1.8, max: 8, sec: true, minH: 11 },
    { texto: '{whatsapp}', fr: 1.8, max: 8, sec: true, minH: 17 }
  ]
}

function presetCacauPremium(modelo, estilo) {
  const { w: W } = modelo.etiqueta
  const redonda = modelo.forma === 'circulo'
  const H = redonda ? W : modelo.etiqueta.h
  const m = redonda ? W * 0.15 : Math.max(1, Math.min(W, H) * 0.08)
  const area = { x: m, y: m, w: W - 2 * m, h: H - 2 * m }
  const ouro = '#b78a45'
  const secundaria = '#725e50'
  const blocos = []

  if (!redonda && W / H >= 1.6) {
    const logoW = Math.min(area.h * 0.68, area.w * 0.25)
    const gap = Math.max(0.6, Math.min(1.1, area.w * 0.05))
    const tx = area.x + logoW + gap
    const tw = area.w - logoW - gap
    const tituloH = area.h * 0.52
    const linhaY = area.y + area.h * 0.58
    const metaY = linhaY + Math.max(0.5, area.h * 0.08)
    const metaH = area.y + area.h - metaY
    const detalhe = {
      tipo: 'texto', fonte: 'sans', tam: Math.min(5.2, area.h * 0.52), tamMin: 3.8,
      cor: secundaria, maxLinhas: 1, valign: 'middle', maiusculas: false, negrito: false
    }
    blocos.push(
      { id: 'logo-premium', tipo: 'imagem', fonte: 'logo', x: area.x, y: area.y, w: logoW, h: area.h, alinha: 'center', valign: 'middle' },
      {
        id: 'nome-premium', tipo: 'texto', texto: '{sabor}', x: tx, y: area.y, w: tw, h: tituloH,
        fonte: 'serif', tam: Math.min(12, area.h * 1.1), tamMin: 5, negrito: true,
        cor: estilo.corSabor, maxLinhas: 2, alinha: 'center', valign: 'middle'
      },
      { id: 'filete-premium', tipo: 'linha', x: tx + tw * 0.12, y: linhaY, w: tw * 0.76, h: 0, espessura: 0.25, cor: ouro },
      { ...detalhe, id: 'peso-premium', texto: 'Peso: {peso}', x: tx, y: metaY, w: tw, h: metaH / 2, alinha: 'center' },
      { ...detalhe, id: 'validade-premium', texto: 'Validade: {validade}', x: tx, y: metaY + metaH / 2, w: tw, h: metaH / 2, alinha: 'center' }
    )
  } else {
    const mostrarAssinatura = Math.min(W, H) >= 32
    const logoH = Math.min(area.h * 0.24, area.w * 0.55)
    const tituloH = area.h * 0.31
    const assinaturaH = mostrarAssinatura ? area.h * 0.09 : 0
    const metaH = area.h * 0.2
    const gap = Math.max(0.5, Math.min(1.1, area.h * 0.035))
    const linhaH = 0.3
    const total = logoH + gap + tituloH + (mostrarAssinatura ? gap + assinaturaH : 0) + gap + linhaH + gap + metaH
    let y = area.y + (area.h - total) / 2
    const logoW = Math.min(area.w * 0.48, logoH * 1.15)
    const detalhe = {
      tipo: 'texto', fonte: 'sans', tam: Math.min(5.5, metaH * 1.1), tamMin: 4,
      cor: secundaria, maxLinhas: 1, valign: 'middle', maiusculas: false, negrito: false
    }
    blocos.push({
      id: 'logo-premium', tipo: 'imagem', fonte: 'logo',
      x: area.x + (area.w - logoW) / 2, y, w: logoW, h: logoH, alinha: 'center', valign: 'middle'
    })
    y += logoH + gap
    blocos.push({
      id: 'nome-premium', tipo: 'texto', texto: '{sabor}', x: area.x, y, w: area.w, h: tituloH,
      fonte: 'serif', tam: Math.min(13, tituloH * PT_POR_MM), tamMin: 5.5, negrito: true,
      cor: estilo.corSabor, maxLinhas: 2, alinha: 'center', valign: 'middle'
    })
    y += tituloH
    if (mostrarAssinatura) {
      y += gap
      blocos.push({
        id: 'assinatura-premium', tipo: 'texto', texto: 'FEITO ARTESANALMENTE',
        x: area.x, y, w: area.w, h: assinaturaH, fonte: 'sans',
        tam: Math.min(6.5, assinaturaH * PT_POR_MM), tamMin: 3.5,
        negrito: true, cor: ouro, maxLinhas: 1, alinha: 'center', valign: 'middle'
      })
      y += assinaturaH
    }
    y += gap
    blocos.push(
      { id: 'filete-premium', tipo: 'linha', x: area.x + area.w * 0.28, y: y + linhaH / 2, w: area.w * 0.44, h: 0, espessura: 0.25, cor: ouro }
    )
    y += linhaH + gap
    const detalheH = metaH / 2
    blocos.push(
      { ...detalhe, id: 'peso-premium', texto: 'Peso: {peso}', x: area.x, y, w: area.w, h: detalheH, alinha: 'center' },
      { ...detalhe, id: 'validade-premium', texto: 'Validade: {validade}', x: area.x, y: y + detalheH, w: area.w, h: detalheH, alinha: 'center' }
    )
  }

  const r = normalizarTemplate({ id: 'preset', nome: 'Cacau Premium', layout: 'livre', blocos })
  if (r.erro) throw new Error(r.erro)
  return { ...r.template, id: '' }
}

/**
 * @param {'produto'|'producao'|'armazenamento'|'marca'|'cacau-premium'} tipo
 * @param {object} modelo  modelo de folha normalizado (etiqueta.w/h, forma)
 * @param {object} [estiloBruto] estilo da loja: fonte e cores acompanham
 * @returns {object} template livre normalizado (id vazio: o salvamento dá o id)
 */
export function presetTemplate(tipo, modelo, estiloBruto) {
  const info = TIPOS_PRESET.find(t => t.id === tipo)
  if (!info) throw new Error(`Tipo de etiqueta desconhecido: ${tipo}`)
  const e = normalizarEstilo(estiloBruto)
  if (tipo === 'cacau-premium') return presetCacauPremium(modelo, e)
  const redonda = modelo.forma === 'circulo'
  const W = modelo.etiqueta.w
  const H = redonda ? W : modelo.etiqueta.h
  // margem: na redonda, o quadrado inscrito no círculo; na retangular, ~7% do lado menor
  const m = redonda ? W * 0.15 : Math.max(1.2, Math.min(W, H) * 0.07)
  const area = { x: m, y: m, w: W - 2 * m, h: H - 2 * m }
  const blocos = []
  const borda = tipo === 'armazenamento' && !redonda
  if (borda) blocos.push({ id: 'moldura', tipo: 'retangulo', x: 0.4, y: 0.4, w: W - 0.8, h: H - 0.8, borda: 0.3, corBorda: e.corSabor, preenchimento: null })

  // Marca: o logo ocupa uma coluna (etiqueta larga) ou o topo (etiqueta alta/redonda)
  let texto = area
  if (tipo === 'marca') {
    const larga = !redonda && W / H >= 1.6
    if (larga) {
      const lado = Math.min(area.h, area.w * 0.38)
      blocos.push({ id: 'logo', tipo: 'imagem', fonte: 'logo', x: area.x, y: area.y, w: lado, h: area.h, alinha: 'center', valign: 'middle' })
      texto = { x: area.x + lado + m * 0.6, y: area.y, w: area.w - lado - m * 0.6, h: area.h }
    } else {
      const altLogo = area.h * 0.38
      blocos.push({ id: 'logo', tipo: 'imagem', fonte: 'logo', x: area.x, y: area.y, w: area.w, h: altLogo, alinha: 'center', valign: 'middle' })
      texto = { x: area.x, y: area.y + altLogo + m * 0.3, w: area.w, h: area.h - altLogo - m * 0.3 }
    }
  }

  const linhas = LINHAS[tipo].filter(l => !l.minH || texto.h >= l.minH)
  const total = linhas.reduce((a, l) => a + l.fr, 0)
  let y = texto.y
  let n = 0
  const centro = redonda || (tipo === 'marca' && texto !== area && texto.x === area.x)
  for (const l of linhas) {
    const h = (texto.h * l.fr) / total
    const tam = Math.max(3.5, meio(Math.min(l.max, h * PT_POR_MM)))
    const base = {
      tipo: 'texto', fonte: e.fonte, tam, tamMin: Math.max(3, Math.min(tam, meio(tam * 0.6))),
      cor: l.sec ? e.corContato : e.corSabor, maiusculas: false, maxLinhas: l.maxLinhas || 1, valign: l.valign || 'middle'
    }
    const cols = l.cols || [{ texto: l.texto, w: 1, alinha: centro || (tipo !== 'marca' && !l.cols && l === linhas[0]) ? 'center' : 'left', negrito: l.negrito }]
    let x = texto.x
    for (const c of cols) {
      const w = texto.w * c.w
      blocos.push({
        ...base, id: `t${++n}`, texto: c.texto, x, y, w, h,
        negrito: c.negrito === true || l.negrito === true,
        alinha: redonda ? 'center' : c.alinha
      })
      x += w
    }
    y += h
  }
  const r = normalizarTemplate({ id: 'preset', nome: info.nome, layout: 'livre', blocos })
  if (r.erro) throw new Error(r.erro)
  return { ...r.template, id: '' }
}
