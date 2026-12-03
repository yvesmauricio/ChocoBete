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

/**
 * @param {'produto'|'producao'|'armazenamento'|'marca'} tipo
 * @param {object} modelo  modelo de folha normalizado (etiqueta.w/h, forma)
 * @param {object} [estiloBruto] estilo da loja: fonte e cores acompanham
 * @returns {object} template livre normalizado (id vazio: o salvamento dá o id)
 */
export function presetTemplate(tipo, modelo, estiloBruto) {
  const info = TIPOS_ETIQUETA.find(t => t.id === tipo)
  if (!info) throw new Error(`Tipo de etiqueta desconhecido: ${tipo}`)
  const e = normalizarEstilo(estiloBruto)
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
