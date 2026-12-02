// ─────────────────────────────────────────────────────────────────────────────
// Núcleo do PDF de etiquetas (sem dependências, funciona no navegador e no Node).
//
// Por que existe: ao imprimir um PDF pelo celular (Android/HP Smart), o sistema de
// impressão costuma "ajustar à página" e encolhe a folha — e etiqueta adesiva não
// perdoa 1 mm. Aqui o PDF é desenhado em milímetros e aceita uma calibração
// (escala + deslocamento) que compensa o que o celular faz.
//
// A geometria da folha (colunas, linhas, tamanho da etiqueta, margens) NÃO fica aqui:
// vem de um "modelo de folha" (etiquetasModelos.js). Sem dizer qual, vale a
// Pimaco A5Q-1226 (7 x 11 = 77 etiquetas, A4).
// ─────────────────────────────────────────────────────────────────────────────

import {
  ESTILO_PADRAO, FONTES_PDF, fonteDe, normalizarEstilo, hexParaRgb01,
  larguraPt as larguraPtFonte
} from './etiquetasEstilo.js'
import { GRADE_PADRAO, PAPEL_A4, criarGrade } from './etiquetasModelos.js'

export { GRADE_PADRAO, criarGrade }

const PT = 72 / 25.4 // pontos por milímetro

export const PAGE = PAPEL_A4 // A4 — também o papel da folha de teste de calibração

// Estilo dos textos: vem de etiquetasEstilo.js (padrão = igual ao template:
// sabor 9pt negrito marrom; contato 7pt preto). O usuário pode mudar no editor.
const AJUSTE_Y = 0.057   // ajuste fino medido contra o LibreOffice (mm)
const ENTRELINHA = 0.085 // espaço extra entre o sabor e o contato (mm)

// Folha de teste para calibrar (moldura de 190 x 270 mm em (10, 10)).
export const TESTE = { x: 10, y: 10, w: 190, h: 270 }

export const CALIBRACAO_PADRAO = Object.freeze({ sx: 1, sy: 1, ox: 0, oy: 0 })

/** Largura do texto em pontos (Helvetica por padrão; passe a fonte do estilo para as outras). */
export function larguraPt(texto, bold, tamanho, fonteId = 'sans') {
  return larguraPtFonte(texto, fonteId, bold, tamanho)
}
const larguraMm = (t, bold, tam, fonteId = 'sans') => larguraPtFonte(t, fonteId, bold, tam) / PT

// ── Texto → bytes do PDF (WinAnsi / cp1252) ─────────────────────────────────
const CP1252 = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89,
  'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f
}
function codificar(texto) {
  let out = ''
  for (const ch of String(texto).normalize('NFC')) {
    const c = ch.codePointAt(0)
    let b
    if (c < 32) continue
    if (c < 256 && !(c >= 0x80 && c <= 0x9f)) b = c
    else if (CP1252[ch] !== undefined) b = CP1252[ch]
    else b = 63 // "?"
    const chr = String.fromCharCode(b)
    out += chr === '\\' || chr === '(' || chr === ')' ? '\\' + chr : chr
  }
  return out
}

const num = (v) => String(Math.round(v * 1000) / 1000)

// ── Página: desenha em mm (origem no canto superior esquerdo) com calibração ──
// texto(ax, yBase, str, opts): `ax` é o ponto de ancoragem horizontal e `ancora` diz
// se é o começo ('start'), o meio ('middle') ou o fim ('end') do texto.
function criarPagina(cal, papel = PAGE) {
  const ops = []
  const X = (x) => ((x - cal.ox) / cal.sx) * PT
  const Y = (y) => (papel.h - (y - cal.oy) / cal.sy) * PT
  return {
    ops,
    texto(ax, yBase, str, { bold = false, tamanho = 9, cor = [0, 0, 0], fonte = 'sans', ancora = 'start' } = {}) {
      if (!str) return
      const w = larguraMm(str, bold, tamanho, fonte)
      const x = ancora === 'middle' ? ax - w / 2 : ancora === 'end' ? ax - w : ax
      const f = fonteDe(fonte).pdf[bold ? 'bold' : 'reg']
      ops.push(
        `BT /${f} ${num(tamanho / cal.sx)} Tf ${cor.map(num).join(' ')} rg ${num(X(x))} ${num(Y(yBase))} Td (${codificar(str)}) Tj ET`
      )
    },
    retangulo(x, y, w, h, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      ops.push(`${cor.map(num).join(' ')} RG ${num((largura / cal.sx) * PT)} w ${num(X(x))} ${num(Y(y + h))} ${num((w / cal.sx) * PT)} ${num((h / cal.sy) * PT)} re S`)
    },
    linha(x1, y1, x2, y2, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      ops.push(`${cor.map(num).join(' ')} RG ${num((largura / cal.sx) * PT)} w ${num(X(x1))} ${num(Y(y1))} m ${num(X(x2))} ${num(Y(y2))} l S`)
    },
    // círculo (mm) por 4 curvas de Bézier; com a calibração vira elipse, como o resto da folha
    circulo(cx, cy, r, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      const k = 0.5522847498 * r
      const P = (x, y) => `${num(X(x))} ${num(Y(y))}`
      ops.push(
        `${cor.map(num).join(' ')} RG ${num((largura / cal.sx) * PT)} w ${P(cx + r, cy)} m ` +
        `${P(cx + r, cy + k)} ${P(cx + k, cy + r)} ${P(cx, cy + r)} c ` +
        `${P(cx - k, cy + r)} ${P(cx - r, cy + k)} ${P(cx - r, cy)} c ` +
        `${P(cx - r, cy - k)} ${P(cx - k, cy - r)} ${P(cx, cy - r)} c ` +
        `${P(cx + k, cy - r)} ${P(cx + r, cy - k)} ${P(cx + r, cy)} c h S`
      )
    },
    conteudo() { return ops.join('\n') }
  }
}

// ── Página SVG (impressão direta pelo diálogo do Android) ───────────────────
// Mesma interface de criarPagina(), mas gera SVG em milímetros (viewBox 210 x 297).
// A calibração vira uma transformação do grupo: q = (d - o) / s.
const n5 = (v) => String(Math.round(v * 100000) / 100000)
const escXml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const rgbCss = (c) => `rgb(${c.map(v => Math.round(v * 255)).join(',')})`

function criarPaginaSvg(cal, papel = PAGE) {
  const els = []
  return {
    texto(ax, yBase, str, { bold = false, tamanho = 9, cor = [0, 0, 0], fonte = 'sans', ancora = 'start' } = {}) {
      if (!str) return
      els.push(
        `<text x="${num(ax)}" y="${num(yBase)}" font-size="${num((tamanho * 25.4) / 72)}"${fonte !== 'sans' ? ` font-family="${fonteDe(fonte).css}"` : ''}` +
        `${bold ? ' font-weight="700"' : ''} fill="${rgbCss(cor)}"${ancora !== 'start' ? ` text-anchor="${ancora}"` : ''}>${escXml(str)}</text>`
      )
    },
    retangulo(x, y, w, h, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      els.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="none" stroke="${rgbCss(cor)}" stroke-width="${num(largura)}"/>`)
    },
    linha(x1, y1, x2, y2, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      els.push(`<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${rgbCss(cor)}" stroke-width="${num(largura)}"/>`)
    },
    circulo(cx, cy, r, { largura = 0.2, cor = [0, 0, 0] } = {}) {
      els.push(`<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="none" stroke="${rgbCss(cor)}" stroke-width="${num(largura)}"/>`)
    },
    corpo() { return els.join('') },
    svg() {
      const t = `scale(${n5(1 / cal.sx)} ${n5(1 / cal.sy)}) translate(${n5(-cal.ox)} ${n5(-cal.oy)})`
      return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${papel.w} ${papel.h}" width="${papel.w}mm" height="${papel.h}mm" ` +
        `font-family="${fonteDe('sans').css}"><g transform="${t}">${els.join('')}</g></svg>`
      )
    }
  }
}

// ── Quebra de linha e ajuste de fonte para caber na etiqueta ────────────────
// `fonteId` e `fator` (folga de largura da fonte, ver etiquetasEstilo.js) entram em todo
// cálculo de encaixe; a centralização no PDF usa a largura REAL (sem folga).
function quebrar(texto, bold, tamanho, larguraMax, fonteId, fator) {
  const palavras = String(texto).trim().split(/\s+/).filter(Boolean)
  const linhas = []
  let atual = ''
  for (const p of palavras) {
    const tentativa = atual ? `${atual} ${p}` : p
    if (!atual || larguraMm(tentativa, bold, tamanho, fonteId) * fator <= larguraMax) atual = tentativa
    else { linhas.push(atual); atual = p }
  }
  if (atual) linhas.push(atual)
  return linhas
}
const caber = (linhas, bold, tam, larg, fonteId, fator) => linhas.every(l => larguraMm(l, bold, tam, fonteId) * fator <= larg)
const altLinha = (tam, fonte) => (fonte.altLinha * tam) / PT // altura de linha (mm)

/**
 * Calcula as linhas e tamanhos de uma etiqueta (quebra em até 2 linhas por bloco).
 * Parte dos tamanhos do estilo e encolhe de 0,5 em 0,5 pt até caber na largura e na altura.
 * O texto do sabor já deve vir em maiúsculas, se o estilo pedir.
 *
 * `opts` (opcional):
 *   altura  — altura da etiqueta em mm (padrão: a da A5Q-1226)
 *   tamC    — tamanho inicial da 2ª linha
 *   boldC   — 2ª linha em negrito e sempre visível, mesmo com "mostrar contato" desligado
 *             (etiqueta de produção: a 2ª linha é a quantidade e precisa de destaque)
 */
export function layoutEtiqueta(sabor, contato, larguraMax, estiloBruto = ESTILO_PADRAO, opts = {}) {
  const estilo = normalizarEstilo(estiloBruto)
  const fonte = fonteDe(estilo.fonte)
  const bS = estilo.negrito
  const bC = !!opts.boldC
  const contatoVisivel = estilo.mostrarContato || bC ? contato : ''
  const fator = fonte.fator
  let tamS = estilo.tamSabor
  let tamC = opts.tamC || estilo.tamContato
  const alturaMax = (opts.altura ?? GRADE_PADRAO.alturaLinha) - 0.6
  let linhasS = quebrar(sabor, bS, tamS, larguraMax, estilo.fonte, fator)
  let linhasC = contatoVisivel ? quebrar(contatoVisivel, bC, tamC, larguraMax, estilo.fonte, fator) : []

  for (let i = 0; i < 40; i++) {
    const okS = linhasS.length <= 2 && caber(linhasS, bS, tamS, larguraMax, estilo.fonte, fator)
    const okC = linhasC.length <= 2 && caber(linhasC, bC, tamC, larguraMax, estilo.fonte, fator)
    const alt = linhasS.length * altLinha(tamS, fonte) + linhasC.length * altLinha(tamC, fonte) + (linhasC.length ? ENTRELINHA : 0)
    if (okS && okC && alt <= alturaMax) break
    if (!okS || alt > alturaMax) tamS = Math.max(5.5, tamS - 0.5)
    if (!okC || alt > alturaMax) tamC = Math.max(4.5, tamC - 0.5)
    linhasS = quebrar(sabor, bS, tamS, larguraMax, estilo.fonte, fator)
    linhasC = contatoVisivel ? quebrar(contatoVisivel, bC, tamC, larguraMax, estilo.fonte, fator) : []
    if (tamS <= 5.5 && tamC <= 4.5) break
  }
  return { linhasS, linhasC, tamS, tamC }
}

// ── Plano de folhas ─────────────────────────────────
/**
 * Uma etiqueta pode vir como texto (só o sabor; o contato padrão entra na 2ª linha) ou como objeto
 * { sabor, contato?, destaque? }. Com `contato` definido (mesmo vazio) ele vale no lugar do padrão:
 * é assim que a etiqueta de produção leva só o sabor (trufa) ou sabor + quantidade (barrinha).
 */
function celulaDe(e, contatoPadrao) {
  if (e && typeof e === 'object') {
    return {
      sabor: e.sabor,
      contato: e.contato !== undefined ? e.contato : contatoPadrao,
      destaque: !!e.destaque
    }
  }
  return { sabor: e, contato: contatoPadrao, destaque: false }
}

/**
 * @param {object} [modelo] modelo de folha (etiquetasModelos.js); omitido = Pimaco A5Q-1226
 * @returns {{ folhas: Array<Array<{sabor:string,contato:string,destaque:boolean}|null>>, novaPosicao:number, totalFolhas:number, grade:object }}
 */
export function planejarFolhas(etiquetas, contato, startPos = 0, mapaPosicoes = null, modelo = null) {
  const grade = modelo ? criarGrade(modelo) : GRADE_PADRAO
  const POR = grade.porFolha
  const folhas = []

  if (mapaPosicoes && mapaPosicoes.size > 0) {
    const maiorPos = Math.max(...mapaPosicoes.keys())
    const totalFolhas = Math.max(1, Math.ceil((maiorPos + 1) / POR))
    for (let f = 0; f < totalFolhas; f++) {
      const cel = []
      for (let i = 0; i < POR; i++) {
        const pos = f * POR + i
        cel.push(mapaPosicoes.has(pos) ? celulaDe(mapaPosicoes.get(pos), contato) : null)
      }
      folhas.push(cel)
    }
    const novaPosicao = (maiorPos % POR) + 2 > POR ? 1 : (maiorPos % POR) + 2
    return { folhas, novaPosicao, totalFolhas, grade }
  }

  const total = etiquetas.length
  const totalFolhas = Math.max(1, Math.ceil((startPos + total) / POR))
  for (let f = 0; f < totalFolhas; f++) {
    const inicio = f * POR - startPos
    const cel = []
    for (let i = 0; i < POR; i++) {
      const idx = inicio + i
      cel.push(idx >= 0 && idx < total ? celulaDe(etiquetas[idx], contato) : null)
    }
    folhas.push(cel)
  }
  return { folhas, novaPosicao: ((startPos + total) % POR) + 1, totalFolhas, grade }
}

// ── Desenho da folha de etiquetas ───────────────────────────────────────────
/**
 * Layout do texto de UMA etiqueta dentro da célula.
 * Retangular: a largura é a da célula menos o recuo dos dois lados.
 * Redonda: o texto não pode passar da borda do círculo, e a corda do círculo encurta quanto mais
 * longe do centro. Começa pelo diâmetro e vai estreitando até a largura caber na altura do bloco
 * (o bloco é centrado, então a corda no topo/rodapé dele é 2·√(r² − (altura/2)²)).
 */
function layoutNaCelula(sabor, contato, cel, grade, estilo, opcoes = {}) {
  if (grade.forma !== 'circulo') {
    const larguraMax = cel.w - 2 * grade.padding
    const r = layoutEtiqueta(sabor, contato, larguraMax, estilo, { altura: cel.h, ...opcoes })
    return { ...r, larguraMax }
  }
  const raio = cel.w / 2
  const fonte = fonteDe(normalizarEstilo(estilo).fonte)
  let larguraMax = cel.w - 2 * grade.padding
  let r = null
  for (let i = 0; i < 8; i++) {
    r = layoutEtiqueta(sabor, contato, larguraMax, estilo, { altura: cel.h * 0.8, ...opcoes })
    const altura = r.linhasS.length * altLinha(r.tamS, fonte) + r.linhasC.length * altLinha(r.tamC, fonte) + (r.linhasC.length ? ENTRELINHA : 0)
    const corda = 2 * Math.sqrt(Math.max(0, raio * raio - (altura / 2) * (altura / 2))) - 2 * grade.padding
    if (corda >= larguraMax - 0.01) break
    larguraMax = Math.max(2, corda)
  }
  return { ...r, larguraMax }
}

function desenharFolha(pg, celulas, estiloBruto = ESTILO_PADRAO, grade = GRADE_PADRAO) {
  const estilo = normalizarEstilo(estiloBruto)
  const fonte = fonteDe(estilo.fonte)
  const corS = hexParaRgb01(estilo.corSabor)
  const corC = hexParaRgb01(estilo.corContato)
  const ancora = estilo.alinhamento === 'left' ? 'start' : estilo.alinhamento === 'right' ? 'end' : 'middle'

  celulas.forEach((c, i) => {
    if (!c || !String(c.sabor || '').trim()) return
    const cel = grade.celula(i)
    const sabor = estilo.maiusculas ? String(c.sabor).toLocaleUpperCase('pt-BR') : String(c.sabor)
    const destaque = !!c.destaque
    const { linhasS, linhasC, tamS, tamC, larguraMax } = layoutNaCelula(
      sabor, c.contato, cel, grade, estilo, destaque ? { tamC: 8, boldC: true } : {}
    )

    // Ponto de ancoragem horizontal: meio da coluna, ou a borda do miolo (descontado o recuo).
    // Na redonda a "borda" do miolo é a da corda; na retangular, a da célula menos o recuo.
    const redonda = grade.forma === 'circulo'
    const esqMiolo = redonda ? cel.cx - larguraMax / 2 : cel.esq + grade.padding
    const dirMiolo = redonda ? cel.cx + larguraMax / 2 : cel.esq + cel.w - grade.padding
    const ax = (ancora === 'start' ? esqMiolo : ancora === 'end' ? dirMiolo : cel.cx) + estilo.dx

    const hS = altLinha(tamS, fonte)
    const hC = altLinha(tamC, fonte)
    const altura = linhasS.length * hS + linhasC.length * hC + (linhasC.length ? ENTRELINHA : 0)
    let y = cel.cy - altura / 2 + AJUSTE_Y + estilo.dy

    for (const l of linhasS) {
      pg.texto(ax, y + (fonte.ascent * tamS) / PT, l, { bold: estilo.negrito, tamanho: tamS, cor: corS, fonte: estilo.fonte, ancora })
      y += hS
    }
    y += linhasC.length ? ENTRELINHA : 0
    for (const l of linhasC) {
      pg.texto(ax, y + (fonte.ascent * tamC) / PT, l, { bold: destaque, tamanho: tamC, cor: corC, fonte: estilo.fonte, ancora })
      y += hC
    }
  })
}

// ── Pré-visualização (editor de estilo) ─────────────────────────────────────
/**
 * SVG de 3 etiquetas lado a lado (colunas 1–3 da folha), com o MESMO motor da impressão:
 * a quebra de linha e o encolhimento automático que aparecem aqui são os que saem no papel.
 * Medidas em mm (o SVG escala sozinho). Devolve também o que foi reduzido, para avisar.
 * @param {string[]} sabores  até 3 textos (o do meio é o "amostra")
 */
export function montarSvgPreview(sabores, contato, estiloBruto = ESTILO_PADRAO, modelo = null) {
  const estilo = normalizarEstilo(estiloBruto)
  const grade = modelo ? criarGrade(modelo) : GRADE_PADRAO
  const n = Math.min(3, sabores.length, grade.colunas)
  const celulas = sabores.slice(0, n).map(sabor => ({ sabor, contato }))
  const pg = criarPaginaSvg(CALIBRACAO_PADRAO, grade.papel)
  desenharFolha(pg, celulas, estilo, grade)

  const cols = grade.cols.slice(0, n)
  const x0 = cols.length ? cols[0].esq : 0
  const w = cols.reduce((a, c) => a + c.w, 0)
  const molduras = cols.map(c => {
    const r = `<rect x="${num(c.esq + 0.1)}" y="${num(grade.topo + 0.1)}" width="${num(c.w - 0.2)}" height="${num(grade.alturaLinha - 0.2)}" rx="0.8" fill="#fff" stroke="#bbb" stroke-width="0.15" stroke-dasharray="0.7 0.5"/>`
    return r
  }).join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(x0)} ${num(grade.topo)} ${num(w)} ${num(grade.alturaLinha)}" ` +
    `width="100%" preserveAspectRatio="xMidYMid meet" font-family="${fonteDe('sans').css}">${molduras}${pg.corpo()}</svg>`
  )
}

/** Quanto o sistema precisa reduzir um sabor para caber: { cabe, estoura, tamS, tamC } (cabe = sem redução). */
export function medirEncaixe(sabor, contato, estiloBruto = ESTILO_PADRAO, coluna = 1, modelo = null) {
  const estilo = normalizarEstilo(estiloBruto)
  const grade = modelo ? criarGrade(modelo) : GRADE_PADRAO
  const texto = estilo.maiusculas ? String(sabor).toLocaleUpperCase('pt-BR') : String(sabor)
  const cel = grade.celula(Math.min(coluna, grade.colunas - 1))
  const { tamS, tamC, linhasS, linhasC } = layoutNaCelula(texto, contato, cel, grade, estilo)
  const cabe = tamS === estilo.tamSabor && (!estilo.mostrarContato || !contato || tamC === estilo.tamContato)
  // estoura: mesmo no tamanho mínimo ainda passa de 2 linhas (o texto fica cortado na etiqueta)
  const estoura = linhasS.length > 2 || linhasC.length > 2
  return { cabe, estoura, tamS, tamC, linhasS: linhasS.length, linhasC: linhasC.length }
}

// ── Folha de teste (sempre SEM calibração) ──────────────────────────────────
function desenharTeste(pg) {
  // moldura de referência 190 x 270 mm, com marcas a cada 10 mm
  pg.retangulo(TESTE.x, TESTE.y, TESTE.w, TESTE.h, { largura: 0.4 })
  for (let d = 0; d <= TESTE.w; d += 10) {
    const t = d % 50 === 0 ? 4 : 2
    pg.linha(TESTE.x + d, TESTE.y, TESTE.x + d, TESTE.y + t, { largura: 0.2 })
    pg.linha(TESTE.x + d, TESTE.y + TESTE.h, TESTE.x + d, TESTE.y + TESTE.h - t, { largura: 0.2 })
  }
  for (let d = 0; d <= TESTE.h; d += 10) {
    const t = d % 50 === 0 ? 4 : 2
    pg.linha(TESTE.x, TESTE.y + d, TESTE.x + t, TESTE.y + d, { largura: 0.2 })
    pg.linha(TESTE.x + TESTE.w, TESTE.y + d, TESTE.x + TESTE.w - t, TESTE.y + d, { largura: 0.2 })
  }

  const linhas = [
    ['FOLHA DE TESTE DE IMPRESSAO', true, 15],
    ['Imprima em papel comum, tamanho A4. Se aparecer "100%" ou "tamanho real", escolha.', false, 9],
    ['', false, 8],
    ['Com uma regua, meca em milimetros (as linhas pretas da moldura):', true, 10.5],
    ['', false, 5],
    ['A)  Largura da moldura (da linha esquerda ate a direita):  ________ mm   (ideal 190)', false, 10],
    ['B)  Altura da moldura (da linha de cima ate a de baixo):    ________ mm   (ideal 270)', false, 10],
    ['C)  Da BORDA ESQUERDA do papel ate a moldura:               ________ mm   (ideal 10)', false, 10],
    ['D)  Da BORDA DE CIMA do papel ate a moldura:                 ________ mm   (ideal 10)', false, 10],
    ['', false, 8],
    ['Depois digite A, B, C e D no app:  Etiquetas > Gerar > Ajuste de impressao do PDF.', false, 9.5],
    ['Meca sempre a partir da borda do PAPEL, nao da margem da impressora.', false, 9.5]
  ]
  let y = 60
  for (const [t, bold, tam] of linhas) {
    if (t) pg.texto(TESTE.x + 10, y, t, { bold, tamanho: tam })
    y += tam * 0.62 + 4.5
  }
}

// ── Montagem do arquivo PDF ─────────────────────────────────────────────────
function montarPdf(conteudos, papel = PAGE) {
  const n = conteudos.length
  const nFontes = FONTES_PDF.length            // objetos 3 … 2+nFontes são as fontes
  const primeiraPagina = 3 + nFontes
  const objs = []
  objs[1] = '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'
  objs[2] = `<< /Type /Pages /Kids [${conteudos.map((_, i) => `${primeiraPagina + i * 2} 0 R`).join(' ')}] /Count ${n} >>`
  FONTES_PDF.forEach(([, base], i) => {
    objs[3 + i] = `<< /Type /Font /Subtype /Type1 /BaseFont /${base} /Encoding /WinAnsiEncoding >>`
  })
  const recursos = FONTES_PDF.map(([nome], i) => `/${nome} ${3 + i} 0 R`).join(' ')
  const wPt = num(papel.w * PT)
  const hPt = num(papel.h * PT)
  conteudos.forEach((c, i) => {
    const pageId = primeiraPagina + i * 2
    objs[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /Font << ${recursos} >> >> /Contents ${pageId + 1} 0 R >>`
    objs[pageId + 1] = `<< /Length ${c.length} >>\nstream\n${c}\nendstream`
  })

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'
  const offsets = []
  for (let id = 1; id < objs.length; id++) {
    offsets[id] = pdf.length
    pdf += `${id} 0 obj\n${objs[id]}\nendobj\n`
  }
  const xref = pdf.length
  pdf += `xref\n0 ${objs.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objs.length; id++) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff
  return bytes
}

/**
 * PDF das etiquetas. `cal` = { sx, sy, ox, oy } (calibração do celular/impressora); `estilo` = estilo da etiqueta.
 * A geometria vem do `plano` (planejarFolhas leva o modelo de folha junto).
 */
export function montarPdfEtiquetas(plano, cal = CALIBRACAO_PADRAO, estilo = ESTILO_PADRAO) {
  const grade = plano.grade || GRADE_PADRAO
  const conteudos = plano.folhas.map(celulas => {
    const pg = criarPagina(cal, grade.papel)
    desenharFolha(pg, celulas, estilo, grade)
    return pg.conteudo()
  })
  return montarPdf(conteudos, grade.papel)
}

/** Páginas SVG das etiquetas (uma string por folha) para a impressão direta. */
export function montarSvgsEtiquetas(plano, cal = CALIBRACAO_PADRAO, estilo = ESTILO_PADRAO) {
  const grade = plano.grade || GRADE_PADRAO
  return plano.folhas.map(celulas => {
    const pg = criarPaginaSvg(cal, grade.papel)
    desenharFolha(pg, celulas, estilo, grade)
    return pg.svg()
  })
}

// ── Gabarito: contorno de todas as etiquetas de um modelo ───────────────────
// Imprima em papel comum e ponha contra a luz sobre a folha de etiquetas: se os contornos não
// batem, as medidas do modelo estão erradas (ou a impressora precisa de calibração).
function desenharGabarito(pg, grade) {
  const cinza = [0.35, 0.35, 0.35]
  for (let i = 0; i < grade.porFolha; i++) {
    const c = grade.celula(i)
    if (grade.forma === 'circulo') pg.circulo(c.cx, c.cy, c.w / 2, { largura: 0.25, cor: cinza })
    else pg.retangulo(c.esq, c.topo, c.w, c.h, { largura: 0.25, cor: cinza })
    pg.texto(c.cx, c.cy + 1, String(i + 1), { tamanho: Math.min(9, Math.max(4.5, Math.min(c.w, c.h) * 0.3)), cor: cinza, ancora: 'middle' })
  }
  pg.texto(grade.papel.w / 2, Math.max(5, grade.topo / 2), `Gabarito: ${grade.modelo.nome}`, { tamanho: 8, cor: cinza, ancora: 'middle' })
}

/** PDF do gabarito do modelo (com a calibração do caminho PDF). */
export function montarPdfGabarito(modelo, cal = CALIBRACAO_PADRAO) {
  const grade = criarGrade(modelo)
  const pg = criarPagina(cal, grade.papel)
  desenharGabarito(pg, grade)
  return montarPdf([pg.conteudo()], grade.papel)
}

/** Gabarito em SVG (impressão direta). */
export function montarSvgGabarito(modelo, cal = CALIBRACAO_PADRAO) {
  const grade = criarGrade(modelo)
  const pg = criarPaginaSvg(cal, grade.papel)
  desenharGabarito(pg, grade)
  return [pg.svg()]
}

/** Folha de teste em SVG (nunca usa calibração). */
export function montarSvgTeste() {
  const pg = criarPaginaSvg(CALIBRACAO_PADRAO)
  desenharTeste(pg)
  return [pg.svg()]
}

/** PDF da folha de teste (nunca usa calibração). */
export function montarPdfTeste() {
  const pg = criarPagina(CALIBRACAO_PADRAO)
  desenharTeste(pg)
  return montarPdf([pg.conteudo()])
}

/**
 * Converte as 4 medidas feitas com régua na folha de teste em calibração.
 * O celular transforma cada ponto assim:  impresso = escala * pdf + deslocamento.
 * @param {{larguraMm:number, alturaMm:number, esquerdaMm:number, topoMm:number}} m
 */
export function calcularCalibracao(m) {
  const { larguraMm: W, alturaMm: H, esquerdaMm: L, topoMm: T } = m
  const ok = [W, H, L, T].every(v => Number.isFinite(v))
  if (!ok) return { erro: 'Preencha as quatro medidas (use ponto ou vírgula).' }
  if (W < 120 || W > 230 || H < 180 || H > 310) return { erro: 'Largura/altura fora do esperado (a moldura tem 190 × 270 mm). Confira a medida.' }
  if (L < -5 || L > 60 || T < -5 || T > 60) return { erro: 'Distância até a borda fora do esperado (ideal: perto de 10 mm).' }
  const sx = W / TESTE.w
  const sy = H / TESTE.h
  const ox = L - TESTE.x * sx
  const oy = T - TESTE.y * sy
  return { sx, sy, ox, oy }
}
