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
// ─────────────────────────────────────────────────────────────────────────────

export const PAPEL_A4 = Object.freeze({ w: 210, h: 297 })

/**
 * Pimaco A5Q-1226 — 7 × 11 = 77 etiquetas, A4.
 * Medidas tiradas do antigo template Word renderizado pelo LibreOffice. Não "arredonde":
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
  centrosX: Object.freeze([21.04, 48.94, 77.04, 104.95, 132.85, 160.92, 188.93])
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
      padding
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

// ─────────────────────────────────────────────────────────────────────────────
// Modelos da loja, modelo em uso e "próxima posição livre" de cada folha.
//
// Tudo mora em company (viaja no backup e na sincronização):
//   etiqueta_modelos    [modelo personalizado, …]
//   etiqueta_modelo_id  id do modelo em uso ('' = Pimaco A5Q-1226)
//   posicoes_folha      { [idDoModelo]: próxima posição livre, 1-based }
//   posicao_etiqueta    legado: é a posição da A5Q-1226; continua sendo gravada junto para
//                       um aparelho com a versão antiga do app não se perder.
// As funções abaixo são puras: recebem o company e devolvem o "patch" para s.saveCompany().
// ─────────────────────────────────────────────────────────────────────────────

/** Texto curto: "7 × 11 · 77 por folha · 28 × 12 mm". */
export function descreverModelo(m) {
  const f = (v) => String(Math.round(v * 100) / 100).replace('.', ',')
  const tam = m.forma === 'circulo' ? `Ø ${f(m.etiqueta.w)} mm` : `${f(m.etiqueta.w)} × ${f(m.etiqueta.h)} mm`
  return `${m.colunas} × ${m.linhas} · ${m.colunas * m.linhas} por folha · ${tam}`
}

/** Modelos da loja já validados (descarta o que veio estragado de um backup). */
export function modelosPersonalizados(company) {
  const lista = Array.isArray(company?.etiqueta_modelos) ? company.etiqueta_modelos : []
  const vistos = new Set()
  const out = []
  for (const bruto of lista) {
    const r = normalizarModelo(bruto)
    if (!r.modelo || vistos.has(r.modelo.id) || MODELOS[r.modelo.id]) continue
    vistos.add(r.modelo.id)
    out.push(r.modelo)
  }
  return out
}

/** Todos os modelos para escolher: os do app primeiro, depois os da loja. */
export function modelosDisponiveis(company) {
  return [
    ...Object.values(MODELOS).map(m => ({ modelo: m, personalizado: false })),
    ...modelosPersonalizados(company).map(m => ({ modelo: m, personalizado: true }))
  ]
}

/** Modelo em uso (cai na A5Q-1226 se o escolhido não existe mais). */
export function modeloAtual(company) {
  return modeloPorId(company?.etiqueta_modelo_id || MODELO_PADRAO_ID, modelosPersonalizados(company))
}

export function novoIdModelo() {
  return `loja-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/** Próxima posição livre (1…porFolha) desta folha. */
export function lerPosicao(company, modelo) {
  const por = modelo.colunas * modelo.linhas
  const guardada = company?.posicoes_folha?.[modelo.id]
  const legado = modelo.id === MODELO_PADRAO_ID ? company?.posicao_etiqueta : undefined
  const n = Math.trunc(Number(guardada ?? legado ?? 1))
  return Number.isFinite(n) && n >= 1 ? Math.min(n, por) : 1
}

/** Patch que grava a próxima posição livre desta folha. */
export function patchPosicao(company, modelo, posicao) {
  const por = modelo.colunas * modelo.linhas
  const n = Math.min(por, Math.max(1, Math.trunc(Number(posicao)) || 1))
  const patch = { posicoes_folha: { ...(company?.posicoes_folha || {}), [modelo.id]: n } }
  if (modelo.id === MODELO_PADRAO_ID) patch.posicao_etiqueta = n
  return patch
}

/** Patch que escolhe o modelo em uso. */
export const patchEscolherModelo = (id) => ({ etiqueta_modelo_id: id === MODELO_PADRAO_ID ? '' : id })

/**
 * Cria ou edita um modelo da loja. `bruto.id` ausente = novo.
 * @returns {{ erro?: string, modelo?: object, patch?: object }}
 */
export function patchSalvarModelo(company, bruto) {
  const id = bruto?.id || novoIdModelo()
  const r = normalizarModelo({ ...bruto, id })
  if (r.erro) return { erro: r.erro }
  if (MODELOS[id]) return { erro: 'Esse identificador é reservado.' }
  const m = r.modelo
  const salvo = {
    id: m.id, nome: m.nome, marca: m.marca, forma: m.forma, colunas: m.colunas, linhas: m.linhas,
    papel: { ...m.papel }, etiqueta: { ...m.etiqueta }, margem: { ...m.margem }, espaco: { ...m.espaco }, padding: m.padding
  }
  const lista = modelosPersonalizados(company).filter(x => x.id !== id).map(x => ({
    id: x.id, nome: x.nome, marca: x.marca, forma: x.forma, colunas: x.colunas, linhas: x.linhas,
    papel: { ...x.papel }, etiqueta: { ...x.etiqueta }, margem: { ...x.margem }, espaco: { ...x.espaco }, padding: x.padding
  }))
  // mantém a ordem de criação ao editar
  const antes = modelosPersonalizados(company).findIndex(x => x.id === id)
  if (antes >= 0) lista.splice(antes, 0, salvo); else lista.push(salvo)
  const patch = { etiqueta_modelos: lista, etiqueta_modelo_id: id }
  // se o novo tamanho tem menos etiquetas, a posição guardada não pode passar do fim da folha
  Object.assign(patch, patchPosicao(company, m, lerPosicao(company, m)))
  return { modelo: m, patch }
}

/** Patch que apaga um modelo da loja (e a posição dele). Se estava em uso, volta para a A5Q-1226. */
export function patchRemoverModelo(company, id) {
  const lista = (Array.isArray(company?.etiqueta_modelos) ? company.etiqueta_modelos : []).filter(m => m && m.id !== id)
  const posicoes = { ...(company?.posicoes_folha || {}) }
  delete posicoes[id]
  const patch = { etiqueta_modelos: lista, posicoes_folha: posicoes }
  if (company?.etiqueta_modelo_id === id) patch.etiqueta_modelo_id = ''
  return patch
}

/**
 * Área da folha que as etiquetas realmente ocupam (para desenhar miniatura e preview sem uma página
 * inteira meio vazia — a A5Q-1226, por exemplo, é uma folha A5 deitada no topo da página A4).
 * A margem de baixo é suposta igual à de cima.
 *   w, h        tamanho da área em mm      esq, dir, topo   margens em mm
 */
export function areaUtil(modelo) {
  const g = criarGrade(modelo)
  const ult = g.cols[g.colunas - 1]
  const usadoH = (g.linhas - 1) * g.passoV + g.alturaLinha
  return {
    w: modelo.papel.w,
    h: Math.min(modelo.papel.h, 2 * g.topo + usadoH),
    esq: g.cols[0].esq,
    dir: modelo.papel.w - (ult.esq + ult.w),
    topo: g.topo,
    usadoH,
    usadoW: ult.esq + ult.w - g.cols[0].esq
  }
}

// ── Miniatura da folha (para conferir as medidas digitadas) ─────────────────
/** SVG da área útil da folha com todas as etiquetas na posição calculada. Sem texto, sem fontes. */
export function montarSvgModelo(modelo) {
  const g = criarGrade(modelo)
  const n = (v) => String(Math.round(v * 100) / 100)
  let cel = ''
  for (let i = 0; i < g.porFolha; i++) {
    const c = g.celula(i)
    cel += modelo.forma === 'circulo'
      ? `<circle cx="${n(c.cx)}" cy="${n(c.cy)}" r="${n(c.w / 2)}" fill="#f6efe6" stroke="#8a6a4f" stroke-width="0.35"/>`
      : `<rect x="${n(c.esq)}" y="${n(c.topo)}" width="${n(c.w)}" height="${n(c.h)}" rx="1" fill="#f6efe6" stroke="#8a6a4f" stroke-width="0.35"/>`
  }
  const { w, h } = areaUtil(modelo)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" width="100%" role="img" aria-label="Desenho da folha"><rect x="0" y="0" width="${n(w)}" height="${n(h)}" fill="#fff" stroke="#c9bba9" stroke-width="0.6"/>${cel}</svg>`
}
