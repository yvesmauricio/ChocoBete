// ─────────────────────────────────────────────────────────────────────────────
// Templates de etiqueta: O QUE vai escrito/desenhado dentro de UMA etiqueta.
//
// Módulo puro (só depende de etiquetasEstilo.js). A geometria da folha fica em
// etiquetasModelos.js; o desenho em si, em etiquetasPdfCore.js. Um template é um
// objeto simples e serializável (vai no backup e na sincronização como JSON).
//
// Dois modos de layout:
//   'pilha'  os blocos de texto são empilhados e o grupo é centralizado na etiqueta; o texto
//            encolhe junto até caber. É o layout clássico do app (sabor + contato).
//   'livre'  cada bloco tem a sua própria caixa (x, y, w, h em mm, a partir do canto superior
//            esquerdo da etiqueta; na redonda, do quadrado que a contém). Aceita texto, imagem
//            (logo), QR code, linha, retângulo e círculo.
//
// Textos podem ter campos entre chaves: "Validade: {validade}". O valor de cada campo vem da
// etiqueta (sabor, lote…) ou da loja (nome, contato…). Se TODOS os campos de um bloco estão
// vazios, o bloco inteiro some — assim "Lote: {lote}" não sobra sozinho numa etiqueta sem lote.
// ─────────────────────────────────────────────────────────────────────────────

import { FONTES, normalizarEstilo } from './etiquetasEstilo.js'

export const VERSAO_TEMPLATE = 1
export const TIPOS_BLOCO = Object.freeze(['texto', 'imagem', 'qr', 'linha', 'retangulo', 'circulo'])
export const MAX_BLOCOS = 40

/**
 * Campos que um texto pode usar. `origem` diz de onde vem o valor.
 * 'etiqueta' = preenchido para cada etiqueta; 'loja' = vem dos dados da loja (Ajustes).
 */
export const CAMPOS = Object.freeze([
  { id: 'sabor', rotulo: 'Sabor / nome', exemplo: 'Brigadeiro', origem: 'etiqueta' },
  { id: 'nome', rotulo: 'Nome do produto', exemplo: 'Brigadeiro gourmet', origem: 'etiqueta' },
  { id: 'descricao', rotulo: 'Descrição', exemplo: 'Chocolate belga e castanha', origem: 'etiqueta' },
  { id: 'peso', rotulo: 'Peso', exemplo: '120 g', origem: 'etiqueta' },
  { id: 'preco', rotulo: 'Preço', exemplo: 'R$ 12,50', origem: 'etiqueta' },
  { id: 'fabricacao', rotulo: 'Data de fabricação', exemplo: '02/12/2026', origem: 'etiqueta' },
  { id: 'validade', rotulo: 'Validade', exemplo: '16/12/2026', origem: 'etiqueta' },
  { id: 'lote', rotulo: 'Lote', exemplo: '261202-01', origem: 'etiqueta' },
  { id: 'responsavel', rotulo: 'Responsável', exemplo: 'Ana', origem: 'etiqueta' },
  { id: 'conservacao', rotulo: 'Conservação', exemplo: 'Manter refrigerado', origem: 'etiqueta' },
  { id: 'abertura', rotulo: 'Data de abertura', exemplo: '02/12/2026', origem: 'etiqueta' },
  { id: 'codigo', rotulo: 'Identificação interna', exemplo: 'INS-014', origem: 'etiqueta' },
  { id: 'quantidade', rotulo: 'Quantidade', exemplo: '12 un', origem: 'etiqueta' },
  { id: 'contato', rotulo: 'Contato da loja', exemplo: '(21) 9 9999-0000', origem: 'loja' },
  { id: 'loja', rotulo: 'Nome da loja', exemplo: 'Choco Bete', origem: 'loja' },
  { id: 'instagram', rotulo: 'Instagram', exemplo: '@chocobete', origem: 'loja' },
  { id: 'whatsapp', rotulo: 'WhatsApp', exemplo: '(21) 99999-0000', origem: 'loja' }
])

const ALIAS = { nome: 'sabor', sabor: 'nome' } // quem preenche um, preenche o outro
const RE_CAMPO = /\{([a-z_][a-z0-9_]*)\}/gi

/** Valor de um campo, olhando primeiro a etiqueta e depois a loja. Sempre texto aparado. */
export function valorDoCampo(id, campos = {}, globais = {}) {
  const k = String(id).toLowerCase()
  for (const fonte of [campos, globais]) {
    for (const chave of [k, ALIAS[k]]) {
      if (chave && fonte && fonte[chave] != null && String(fonte[chave]).trim() !== '') return String(fonte[chave]).trim()
    }
  }
  return ''
}

/** Nomes dos campos usados em um texto: "{lote} {validade}" → ['lote', 'validade']. */
export const camposDoTexto = (texto) => [...String(texto ?? '').matchAll(RE_CAMPO)].map(m => m[1].toLowerCase())

/**
 * Troca {campos} pelos valores. Texto sem campo sai como está. Com campos, se TODOS estão
 * vazios o resultado é '' (o bloco some); campo desconhecido conta como vazio.
 */
export function resolverTexto(texto, campos = {}, globais = {}) {
  const t = String(texto ?? '')
  const usados = camposDoTexto(t)
  if (!usados.length) return t.trim()
  if (usados.every(id => valorDoCampo(id, campos, globais) === '')) return ''
  return t.replace(RE_CAMPO, (_, id) => valorDoCampo(id, campos, globais)).replace(/[ \t]+/g, ' ').trim()
}

// ── Validação ───────────────────────────────────────────────────────────────
const num = (v, def, min, max) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  if (!Number.isFinite(n)) return def
  return Math.min(max, Math.max(min, n))
}
const cor = (v, def) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : def)
const mm = (v, def = 0) => Math.round(num(v, def, -500, 500) * 1000) / 1000
const mmPos = (v, def) => Math.round(num(v, def, 0.1, 500) * 1000) / 1000

function normalizarBloco(b, i, layout) {
  if (!b || typeof b !== 'object' || !TIPOS_BLOCO.includes(b.tipo)) return null
  if (layout === 'pilha' && b.tipo !== 'texto') return null
  const id = String(b.id || `b${i + 1}`).slice(0, 40)
  const base = { id, tipo: b.tipo, visivel: b.visivel !== false }
  const caixa = layout === 'livre'
    ? { x: mm(b.x), y: mm(b.y), w: mmPos(b.w, 10), h: mmPos(b.h, b.tipo === 'linha' ? 0.1 : 5) }
    : {}
  if (b.tipo === 'linha') {
    // a linha vai de (x, y) até (x + w, y + h); h pode ser 0 (horizontal) e w pode ser 0 (vertical)
    return { ...base, x: mm(b.x), y: mm(b.y), w: mm(b.w, 10), h: mm(b.h, 0), espessura: num(b.espessura, 0.2, 0.05, 3), cor: cor(b.cor, '#000000') }
  }
  switch (b.tipo) {
    case 'texto': {
      const tam = num(b.tam, 9, 3, 60)
      return {
        ...base, ...caixa,
        texto: String(b.texto ?? '').slice(0, 300),
        fonte: FONTES[b.fonte] ? b.fonte : 'sans',
        tam: Math.round(tam * 2) / 2,
        tamMin: Math.min(tam, Math.round(num(b.tamMin, Math.min(5.5, tam), 3, 60) * 2) / 2),
        negrito: b.negrito === true,
        cor: cor(b.cor, '#000000'),
        maiusculas: b.maiusculas === true,
        maxLinhas: Math.trunc(num(b.maxLinhas, 2, 1, 8)),
        alinha: ['left', 'center', 'right'].includes(b.alinha) ? b.alinha : 'center',
        valign: ['top', 'middle', 'bottom'].includes(b.valign) ? b.valign : 'middle'
      }
    }
    case 'imagem': {
      const fonte = String(b.fonte || 'logo').slice(0, 64)
      const imagem = fonte !== 'logo' && typeof b.imagem === 'string' &&
        b.imagem.length <= 1_500_000 && /^data:image\/png;base64,/i.test(b.imagem)
        ? b.imagem
        : ''
      return { ...base, ...caixa, fonte, imagem, alinha: ['left', 'center', 'right'].includes(b.alinha) ? b.alinha : 'center', valign: ['top', 'middle', 'bottom'].includes(b.valign) ? b.valign : 'middle' }
    }
    case 'qr':
      return { ...base, ...caixa, texto: String(b.texto ?? '').slice(0, 300), cor: cor(b.cor, '#000000') }
    default: // retangulo | circulo
      return {
        ...base, ...caixa,
        borda: num(b.borda, 0.2, 0, 3),
        corBorda: cor(b.corBorda, '#000000'),
        preenchimento: typeof b.preenchimento === 'string' && /^#[0-9a-f]{6}$/i.test(b.preenchimento) ? b.preenchimento.toLowerCase() : null
      }
  }
}

/**
 * Aceita qualquer coisa (null, lixo, backup de versão futura) e devolve um template completo e válido,
 * ou { erro }. Blocos inválidos são descartados; ids repetidos ganham sufixo.
 * @returns {{ template?: object, erro?: string }}
 */
export function normalizarTemplate(bruto) {
  const t = bruto && typeof bruto === 'object' ? bruto : {}
  const id = String(t.id || '').trim()
  if (!id) return { erro: 'O template precisa de um identificador.' }
  const layout = t.layout === 'livre' ? 'livre' : 'pilha'
  const lista = Array.isArray(t.blocos) ? t.blocos.slice(0, MAX_BLOCOS) : []
  const vistos = new Set()
  const blocos = []
  lista.forEach((b, i) => {
    const nb = normalizarBloco(b, i, layout)
    if (!nb) return
    let uid = nb.id, k = 2
    while (vistos.has(uid)) uid = `${nb.id}-${k++}`
    vistos.add(uid)
    blocos.push({ ...nb, id: uid })
  })
  if (!blocos.length) return { erro: 'O template não tem nenhum bloco válido.' }
  if (layout === 'pilha' && !blocos.some(b => b.tipo === 'texto')) return { erro: 'O layout em pilha precisa de ao menos um texto.' }
  return {
    template: {
      id,
      nome: String(t.nome || id).trim().slice(0, 60),
      versao: VERSAO_TEMPLATE,
      layout,
      dx: layout === 'pilha' ? Math.round(num(t.dx, 0, -5, 5) * 100) / 100 : 0,
      dy: layout === 'pilha' ? Math.round(num(t.dy, 0, -5, 5) * 100) / 100 : 0,
      blocos
    }
  }
}

// ── Templates padrão (o que o app sempre fez) ───────────────────────────────
// São derivados do ESTILO da loja (etiqueta_estilo), então o editor de estilo continua valendo.

/** Sabor em cima, contato embaixo — o layout clássico. Tamanhos mínimos: 5,5 pt e 4,5 pt. */
export function templateDoEstilo(estiloBruto) {
  const e = normalizarEstilo(estiloBruto)
  return Object.freeze({
    id: 'padrao-sabor-contato',
    nome: 'Sabor e contato',
    versao: VERSAO_TEMPLATE,
    layout: 'pilha',
    dx: e.dx,
    dy: e.dy,
    blocos: Object.freeze([
      Object.freeze({
        id: 'principal', tipo: 'texto', visivel: true, texto: '{sabor}', fonte: e.fonte, tam: e.tamSabor, tamMin: 5.5,
        negrito: e.negrito, cor: e.corSabor, maiusculas: e.maiusculas, maxLinhas: 2, alinha: e.alinhamento, valign: 'middle'
      }),
      Object.freeze({
        id: 'secundario', tipo: 'texto', visivel: e.mostrarContato, texto: '{contato}', fonte: e.fonte, tam: e.tamContato, tamMin: 4.5,
        negrito: false, cor: e.corContato, maiusculas: false, maxLinhas: 2, alinha: e.alinhamento, valign: 'middle'
      })
    ])
  })
}

/** Etiqueta de controle da produção: igual à padrão, mas a 2ª linha (quantidade) é negrito 8 pt e nunca some. */
export function templateProducao(estiloBruto) {
  const base = templateDoEstilo(estiloBruto)
  const [principal, secundario] = base.blocos
  return Object.freeze({
    ...base,
    id: 'producao',
    nome: 'Produção',
    blocos: Object.freeze([principal, Object.freeze({ ...secundario, visivel: true, tam: 8, negrito: true })])
  })
}

// ── Templates da loja (company) ─────────────────────────────────────────────
// company.etiqueta_templates   lista de templates criados pela loja (vai no backup e no sync)
// company.etiqueta_template_id '' = etiqueta clássica (sabor + contato, do estilo); senão o id do template

export const MAX_TEMPLATES = 30

/** Templates válidos da loja (os inválidos são ignorados em vez de quebrar a tela). */
export function templatesPersonalizados(company) {
  const lista = Array.isArray(company?.etiqueta_templates) ? company.etiqueta_templates : []
  const vistos = new Set()
  const out = []
  for (const bruto of lista) {
    const r = normalizarTemplate(bruto)
    if (r.template && !vistos.has(r.template.id)) { vistos.add(r.template.id); out.push(r.template) }
  }
  return out
}

// Cada tipo de etiqueta ("uso") escolhe o seu template. 'produto' fica em etiqueta_template_id (como
// desde o editor visual); os outros em company.etiqueta_templates_uso = { producao, armazenamento, marca }.
export const USOS = Object.freeze(['produto', 'producao', 'armazenamento', 'marca'])

export function idDoUso(company, uso = 'produto') {
  if (uso === 'produto') return String(company?.etiqueta_template_id || '')
  return String(company?.etiqueta_templates_uso?.[uso] || '')
}

/** Template em uso para o tipo de etiqueta, ou null quando vale a etiqueta clássica. */
export function templateDoUso(company, uso = 'produto') {
  const id = idDoUso(company, uso)
  return id ? templatesPersonalizados(company).find(t => t.id === id) || null : null
}

/** Template em uso nas etiquetas de produto, ou null (clássica). */
export const templateAtual = (company) => templateDoUso(company, 'produto')

// ── Modelo inicial ──────────────────────────────────────────────────────────
// Na tela de Etiquetas não existe mais "etiqueta padrão" à parte: tudo é modelo. Enquanto a loja não
// tem nenhum modelo próprio, vale este, embutido (sabor + contato, no estilo que a loja já usava).
// Ao editar ou criar um modelo, ele vira da loja e este deixa de aparecer. O motor de impressão é o
// mesmo do caminho clássico (desenharFolha usa templateDoEstilo quando não recebe template).

/** Modelo embutido: sabor em cima, contato embaixo. */
export const modeloInicial = (company) => templateDoEstilo(company?.etiqueta_estilo)

/** Modelos que a loja pode escolher: os dela; se não tem nenhum, só o modelo inicial. */
export function modelosDaLoja(company) {
  const proprios = templatesPersonalizados(company)
  return proprios.length ? proprios : [modeloInicial(company)]
}

/** true enquanto `t` ainda é o modelo embutido (não foi salvo como modelo da loja). */
export const ehModeloInicial = (company, t) => !templatesPersonalizados(company).some(x => x.id === t?.id)

/** Modelo em uso num tipo de etiqueta: o escolhido; sem escolha (ou apagado), o primeiro disponível. Nunca nulo. */
export function modeloDoUso(company, uso = 'produto') {
  return templateDoUso(company, uso) || modelosDaLoja(company)[0]
}

export function novoIdTemplate(company) {
  const usados = new Set(templatesPersonalizados(company).map(t => t.id))
  let id
  do { id = `tpl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}` } while (usados.has(id))
  return id
}

/** Patch que escolhe o template de um tipo de etiqueta; id '' volta para a clássica. */
export function patchEscolherTemplate(id, uso = 'produto', company = null) {
  const v = String(id || '')
  if (uso === 'produto') return { etiqueta_template_id: v }
  return { etiqueta_templates_uso: { ...(company?.etiqueta_templates_uso || {}), [uso]: v } }
}

/** Salva (cria ou substitui pelo id) e passa a usar no `uso` indicado. @returns {{patch}|{erro}} */
export function patchSalvarTemplate(company, bruto, uso = 'produto') {
  const r = normalizarTemplate({ ...bruto, id: bruto?.id || novoIdTemplate(company) })
  if (r.erro) return { erro: r.erro }
  const lista = templatesPersonalizados(company)
  const i = lista.findIndex(t => t.id === r.template.id)
  if (i < 0 && lista.length >= MAX_TEMPLATES) return { erro: `Limite de ${MAX_TEMPLATES} templates. Apague algum para criar outro.` }
  if (i >= 0) lista[i] = r.template
  else lista.push(r.template)
  return { patch: { etiqueta_templates: lista, ...patchEscolherTemplate(r.template.id, uso, company) }, template: r.template }
}

/** Apaga o template e solta de todos os tipos de etiqueta que o usavam. */
export function patchRemoverTemplate(company, id) {
  const lista = templatesPersonalizados(company).filter(t => t.id !== id)
  const patch = { etiqueta_templates: lista }
  if (company?.etiqueta_template_id === id) patch.etiqueta_template_id = ''
  const mapa = company?.etiqueta_templates_uso
  if (mapa && Object.values(mapa).includes(id)) {
    patch.etiqueta_templates_uso = Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, v === id ? '' : v]))
  }
  return patch
}

/** Campos da loja que um template pode usar ({loja}, {instagram}, {whatsapp}). */
export function globaisDaLoja(company = {}) {
  const ig = String(company.instagram || '').trim().replace(/^@/, '')
  return {
    loja: String(company.nome || '').trim(),
    instagram: ig ? `@${ig}` : '',
    whatsapp: String(company.whatsapp_pedidos || '').trim()
  }
}

/** Resumo curto para listas: "Livre · 6 blocos". */
export function descreverTemplate(t) {
  const n = t.blocos.length
  return `${t.layout === 'livre' ? 'Livre' : 'Pilha'} · ${n} bloco${n > 1 ? 's' : ''}`
}
