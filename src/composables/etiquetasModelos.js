// ─────────────────────────────────────────────────────────────────────────────
// Modelos de folha de etiquetas (a GEOMETRIA da folha física).
//
// Módulo puro, sem dependências. Separa "onde cada etiqueta fica na folha" de
// "o que vai escrito nela": o motor de desenho (etiquetasPdfCore.js) lê a grade
// daqui, então um modelo novo é só um objeto novo — sem mexer em código de PDF.
//
// Unidades: milímetros, origem no canto superior esquerdo da folha.
//
// Campos de um modelo:
//   id, nome, marca
//   papel     { w, h }              tamanho da folha
//   forma     'retangular' | 'circulo'
//   colunas, linhas
//   etiqueta  { w, h }              tamanho de UMA etiqueta (círculo: w = h = diâmetro)
//   margem    { esq, topo }         da borda do papel até a 1ª etiqueta
//   espaco    { h, v }              vão entre etiquetas (horizontal / vertical)
//   padding                         recuo de cada lado dentro da etiqueta, onde não se escreve
//   larguras  [mm por coluna]       OPCIONAL — sobrepõe etiqueta.w quando as colunas medidas diferem
//   centrosX  [mm por coluna]       OPCIONAL — sobrepõe o centro calculado (valores medidos)
//   docx      'etiqueta.docx' | null  template Word (só existe para a A5Q-1226)
// ─────────────────────────────────────────────────────────────────────────────

export const PAPEL_A4 = Object.freeze({ w: 210, h: 297 })

/**
 * Pimaco A5Q-1226 — 7 × 11 = 77 etiquetas, A4.
 * Medidas tiradas do template etiqueta.docx renderizado pelo LibreOffice. Não "arredonde":
 * é a calibração que faz a folha física bater.
 */
export const PIMACO_A5Q_1226 = Object.freeze({
  id: 'pimaco-a5q-1226',
  nome: 'Pimaco A5Q-1226',
  marca: 'Pimaco',
  papel: PAPEL_A4,
  forma: 'retangular',
  colunas: 7,
  linhas: 11,
  etiqueta: Object.freeze({ w: 28, h: 11.994 }), // altura exata: 680 twips
  margem: Object.freeze({ esq: 7.18, topo: 8.608 }), // 488 twips no topo
  espaco: Object.freeze({ h: 0, v: 0 }),
  padding: 1.658, // POR LADO: (57 margem da célula + 37 recuo) twips = 94 twips
  larguras: Object.freeze([27.73, 28.10, 28.08, 27.71, 28.12, 27.99, 28.03]), // 1572…1589 twips
  centrosX: Object.freeze([21.04, 48.94, 77.04, 104.95, 132.85, 160.92, 188.93]),
  docx: 'etiqueta.docx'
})

export const MODELO_PADRAO_ID = PIMACO_A5Q_1226.id

/** Modelos que acompanham o app. Outros (os da loja) vêm de modelosPersonalizados(). */
export const MODELOS = Object.freeze({
  [PIMACO_A5Q_1226.id]: PIMACO_A5Q_1226
})

// ── Validação de um modelo digitado pelo usuário ────────────────────────────
const ehNum = (v, min = 0) => typeof v === 'number' && Number.isFinite(v) && v > min

/**
 * Valida e completa um modelo personalizado (vindo de formulário/backup).
 * @returns {{ modelo?: object, erro?: string }}
 */
export function normalizarModelo(bruto) {
  const m = bruto && typeof bruto === 'object' ? bruto : {}
  const n = (v) => Number(String(v ?? '').replace(',', '.'))
  const forma = m.forma === 'circulo' ? 'circulo' : 'retangular'
  const papel = { w: n(m.papel?.w ?? PAPEL_A4.w), h: n(m.papel?.h ?? PAPEL_A4.h) }
  const colunas = Math.trunc(n(m.colunas))
  const linhas = Math.trunc(n(m.linhas))
  const w = n(m.etiqueta?.w)
  const h = forma === 'circulo' ? w : n(m.etiqueta?.h)
  const margem = { esq: n(m.margem?.esq ?? 0), topo: n(m.margem?.topo ?? 0) }
  const espaco = { h: n(m.espaco?.h ?? 0), v: n(m.espaco?.v ?? 0) }
  const padding = m.padding === undefined || m.padding === '' ? Math.min(w, h) * 0.06 : n(m.padding)

  if (!ehNum(papel.w) || !ehNum(papel.h)) return { erro: 'Tamanho do papel inválido.' }
  if (!Number.isInteger(colunas) || colunas < 1 || colunas > 30) return { erro: 'Número de colunas inválido (1 a 30).' }
  if (!Number.isInteger(linhas) || linhas < 1 || linhas > 60) return { erro: 'Número de linhas inválido (1 a 60).' }
  if (!ehNum(w) || !ehNum(h)) return { erro: 'Informe a largura e a altura da etiqueta.' }
  if (![margem.esq, margem.topo, espaco.h, espaco.v, padding].every(v => Number.isFinite(v) && v >= 0)) {
    return { erro: 'Margens, espaços e recuo não podem ser negativos.' }
  }
  const usadoW = margem.esq + colunas * w + (colunas - 1) * espaco.h
  const usadoH = margem.topo + linhas * h + (linhas - 1) * espaco.v
  if (usadoW > papel.w + 0.5) return { erro: `As colunas não cabem na largura do papel (${usadoW.toFixed(1)} mm de ${papel.w} mm).` }
  if (usadoH > papel.h + 0.5) return { erro: `As linhas não cabem na altura do papel (${usadoH.toFixed(1)} mm de ${papel.h} mm).` }
  if (padding * 2 >= w) return { erro: 'O recuo lateral é maior que a etiqueta.' }

  const id = String(m.id || '').trim()
  if (!id) return { erro: 'O modelo precisa de um identificador.' }
  return {
    modelo: Object.freeze({
      id,
      nome: String(m.nome || id).trim(),
      marca: String(m.marca || '').trim(),
      papel: Object.freeze(papel),
      forma,
      colunas,
      linhas,
      etiqueta: Object.freeze({ w, h }),
      margem: Object.freeze(margem),
      espaco: Object.freeze(espaco),
      padding,
      docx: null
    })
  }
}

// ── Grade: do modelo para as células ────────────────────────────────────────
/**
 * Calcula a grade de um modelo.
 *   cols[c]   → { esq, w, cx }   posição, largura e centro de cada coluna
 *   celula(i) → { col, lin, esq, topo, w, h, cx, cy }  (i = posição 0-based na folha, linha a linha)
 */
export function criarGrade(modelo = PIMACO_A5Q_1226) {
  const { colunas, linhas, etiqueta, margem, espaco } = modelo
  const largDe = (c) => modelo.larguras?.[c] ?? etiqueta.w
  const cols = []
  for (let c = 0; c < colunas; c++) {
    let soma = 0
    for (let k = 0; k < c; k++) soma += largDe(k) + espaco.h
    const esq = margem.esq + soma
    const w = largDe(c)
    cols.push({ esq, w, cx: modelo.centrosX?.[c] ?? esq + w / 2 })
  }
  const passoV = etiqueta.h + espaco.v
  const porFolha = colunas * linhas
  return {
    modelo,
    id: modelo.id,
    papel: modelo.papel,
    forma: modelo.forma,
    colunas,
    linhas,
    porFolha,
    cols,
    topo: margem.topo,
    alturaLinha: etiqueta.h,
    passoV,
    padding: modelo.padding,
    celula(i) {
      const col = i % colunas
      const lin = Math.floor(i / colunas)
      const c = cols[col]
      const topo = margem.topo + lin * passoV
      return { col, lin, esq: c.esq, topo, w: c.w, h: etiqueta.h, cx: c.cx, cy: topo + etiqueta.h / 2 }
    }
  }
}

export const GRADE_PADRAO = criarGrade(PIMACO_A5Q_1226)

/** Acha um modelo pelo id (catálogo do app + os da loja); cai no padrão se não existir. */
export function modeloPorId(id, personalizados = []) {
  if (MODELOS[id]) return MODELOS[id]
  const achado = (personalizados || []).find(m => m && m.id === id)
  if (achado) {
    const r = normalizarModelo(achado)
    if (r.modelo) return r.modelo
  }
  return PIMACO_A5Q_1226
}
