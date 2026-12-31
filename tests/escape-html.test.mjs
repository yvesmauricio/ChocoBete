// Escape de HTML/SVG/JSON nos geradores: dado da loja (nome, categoria,
// descrição, observação, foto…) e do cliente nunca pode virar marcação nem
// código — nem na página pública, nem no balcão (iframe na origem do app),
// nem nos documentos/etiquetas abertos dentro do app.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarSvgPreview, montarSvgEtiqueta } from '../src/composables/etiquetasPdfCore.js'
import { desenharComprovante } from '../src/modules/comprovante.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const IMG = '<img src=x onerror=alert(1)>'
const SCRIPT = '</script><script>alert(1)</script>'
const ASPAS = '"><svg onload=alert(1)>'

// ── Cardápio público: gerador (useCardapio.js não importa no Node por causa
// dos ?raw/?inline do Vite — extrai as funções puras da fonte, como o teste
// do asset já faz com escTexto) ────────────────────────────────────────────
function funcoesDoGerador() {
  const src = ler('src/composables/useCardapio.js')
  const politica = src.slice(src.indexOf('function politicaLinhas'), src.indexOf('async function getJsPDF'))
  const esc = src.slice(src.indexOf('function escHtml'), src.indexOf('/**\n * Dados do Pix'))
  assert.ok(politica.includes('sinal_texto') && esc.includes('jsonParaScript'))
  return new Function(`${esc}\n${politica}\nreturn { escHtml, jsonParaScript, politicaLinhas }`)()
}

test('cardápio: escHtml escapa texto e atributo (aspas simples e duplas)', () => {
  const { escHtml } = funcoesDoGerador()
  assert.equal(escHtml(IMG), '&lt;img src=x onerror=alert(1)&gt;')
  assert.equal(escHtml(ASPAS), '&quot;&gt;&lt;svg onload=alert(1)&gt;')
  assert.equal(escHtml("a'b&c"), 'a&#39;b&amp;c')
  assert.equal(escHtml(0), '0')
})

test('cardápio: texto do sinal (loja) não vira HTML na política', () => {
  const { politicaLinhas } = funcoesDoGerador()
  const linhas = politicaLinhas({ antecedencia_dias: 2, sinal_ativo: true, sinal_texto: `Sinal ${IMG} ${ASPAS}` })
  const html = linhas.join('')
  assert.ok(!html.includes('<img'), html)
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'))
  assert.ok(html.includes('<b>2 dias de antecedência</b>')) // marcação do sistema continua
})

test('cardápio: JSON em <script> não fecha a tag e volta idêntico', () => {
  const { jsonParaScript } = funcoesDoGerador()
  const valor = { nome: SCRIPT, categoria: `Trufas ${IMG}`, obs: 'a&b\u2028c' }
  const json = jsonParaScript(valor)
  assert.ok(!json.includes('</script>'), json)
  assert.ok(!json.includes('<'), json)
  assert.deepEqual(JSON.parse(json), valor)
  // nenhuma variável do bloco de dados usa JSON.stringify cru
  const gerador = ler('src/composables/useCardapio.js')
  const bloco = gerador.slice(gerador.indexOf('var ITENS'), gerador.indexOf('</script>', gerador.indexOf('var ITENS')))
  assert.ok(!bloco.includes('JSON.stringify('), bloco)
})

test('cardápio: src de foto/capa/logo passa por escHtml (sem quebra de atributo)', () => {
  const gerador = ler('src/composables/useCardapio.js')
  for (const trecho of [
    'src="${escHtml(empresa?.logo || LOGO_PDF_PADRAO)}"',
    'src="${escHtml(capaDosKits)}"',
    'src="${escHtml(k.foto)}"',
    'src="${escHtml(capaImg)}"',
    'src="${escHtml(item.foto)}"',
  ]) assert.ok(gerador.includes(trecho), trecho)
  // onclick inline só recebe índice numérico, nunca texto da loja/cliente
  for (const m of gerador.matchAll(/onclick="[^"]*\$\{([^}]*)\}[^"]*"/g)) {
    assert.match(m[1], /^(i|idx|catIdx|comEscolhaRecebimento \?)/, m[0])
  }
})

// ── Asset público: aviso de pedido mínimo com categoria maliciosa ──────────
test('asset: categoria maliciosa no aviso de mínimo entra escapada no innerHTML', () => {
  const js = ler('src/assets/cardapio-publico.js')
  const codigo = js.slice(js.indexOf('function escTexto'), js.indexOf('// ── "Meu pedido"'))
  assert.ok(codigo.includes('function atualizarResumo'))
  const elementos = {
    'ip-total': {}, 'ip-contador': {}, 'ip-contador-rotulo': {},
    'ip-aviso-minimo': { innerHTML: '', style: {} },
    'ip-btn-enviar': {},
    'ip-progresso-minimo': { style: {} },
  }
  const atualizarResumo = new Function(
    'document', 'fmtBRL', 'subtotaisPorCategoria', 'ITENS', 'MINIMOS', 'BARRA_PROGRESSO_MINIMO',
    'pendenciasMinimo', 'atualizarBadgesCategorias', 'sincronizarQtdUI', 'atualizarMeuPedido',
    'salvarCesta', 'MODO_BALCAO', 'qtds', 'kitsPedido',
    `${codigo}; return atualizarResumo`,
  )(
    { getElementById: (id) => elementos[id], querySelector: () => null, body: { style: {} } },
    (v) => 'R$ ' + Number(v).toFixed(2),
    () => ({}),
    [{ nome: 'Trufa', preco: 7, categoria: IMG, sob: false }],
    {},
    false, // barra desligada: vale o aviso clássico (o que faltava escapar)
    () => [{ categoria: IMG, faltaValor: 9, faltaUnidades: 0, atual: { valor: 21, unidades: 3 }, min: { valor: 30, unidades: 0 } }],
    () => {}, () => {}, () => {}, () => {},
    false, [1], [],
  )
  atualizarResumo()
  const html = elementos['ip-aviso-minimo'].innerHTML
  assert.ok(!html.includes('<img'), html)
  assert.ok(html.includes('<b>&lt;img src=x onerror=alert(1)&gt;</b>'), html)
})

test('asset: fmtBRL não devolve texto cru pro innerHTML', () => {
  const js = ler('src/assets/cardapio-publico.js')
  const codigo = js.slice(js.indexOf('function fmtBRL'), js.indexOf('function subtotaisPorCategoria'))
  const fmtBRL = new Function(`${codigo}; return fmtBRL`)()
  assert.equal(fmtBRL(IMG), 'R$ 0,00')
  assert.match(fmtBRL(12.5), /^R\$ 12,50$/)
})

// ── Documentos (useGerarDocumento): extrai da fonte sem os imports do Vite ─
function documentos() {
  const src = ler('src/composables/useGerarDocumento.js')
    .replace(/^import .*$/gm, '')
    .replace(/^export (async )?function/gm, '$1function')
  let html = ''
  const janela = { document: { write: (h) => { html = h }, close() {} }, focus() {} }
  const api = new Function(
    'saveAs', 'rotuloTipo', 'window', 'alert',
    `${src}\nreturn { gerarLivroCaixa, gerarDASNSIMEI, gerarRelatorioReceitas, gerarPropostaInvestimento, montarMarkdownReceitas }`,
  )(() => {}, (t) => String(t || ''), { open: () => janela }, () => {})
  return { api, html: () => html }
}

test('documentos: Livro Caixa escapa descrição do extrato, categoria, empresa e mês', () => {
  const { api, html } = documentos()
  api.gerarLivroCaixa({
    mes_ref: `01/2026${SCRIPT}`,
    empresa: { nome: `Loja ${IMG}`, cnpj: ASPAS, municipio: IMG, uf: 'RJ', cnae: '1' },
    entradas: [{ data: `2026-01-02${IMG}`, descricao: `Pix ${IMG}`, categoria: ASPAS, valor: 10, natureza: 'entrada' }],
    naoMei: [], saidas: [],
    totais: {}, acumulado: { receitas_mei: 0, saidas_operacionais: 0, saldo_operacional: 0, pct_teto: 0 },
    tetoAnual: 0,
  })
  const h = html()
  assert.ok(!h.includes('<img') && !h.includes('<script>alert'), h.slice(0, 400))
  assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'))
})

test('documentos: DASN escapa nome da empresa e ano no título e no corpo', () => {
  const { api, html } = documentos()
  api.gerarDASNSIMEI({
    ano: `2026${SCRIPT}`, empresa: { nome: `Loja ${IMG}` }, meses: [],
    totais: {}, tetoAnual: 0, pctTeto: 0,
  })
  const h = html()
  assert.ok(!h.includes('<img') && !h.includes('<script>alert'))
  assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'))
})

test('documentos: receitas e proposta escapam nome, rendimento e observação com aspas', () => {
  const { api, html } = documentos()
  api.gerarRelatorioReceitas({
    empresa: { nome: IMG },
    receitas: [{ nome: IMG, categoria: ASPAS, rendimento: IMG, unidade_rendimento: 'un', peso_unitario: IMG, preco_sugerido: 7, ingredientes: [] }],
    produtos: [], todasReceitas: [],
  })
  assert.ok(!html().includes('<img'), html().slice(0, 300))

  api.gerarPropostaInvestimento({
    empresa: { nome: IMG, mei_data_abertura: `2020-01-01${IMG}` },
    proposta: {
      oQueFaz: `Faço ${IMG}`, problema: ASPAS, resultado: SCRIPT, aumentoUnidSemana: IMG,
      itens: [{ descricao: IMG, tipo: 'x', motivo: `obs "com aspas" ${IMG}`, valor: 100 }],
    },
    resumo: { produtos: [{ nome: IMG, qtd: IMG, faturamento: 10, margem: IMG }] },
    retorno: { aumentoUnidMes: IMG, ganhoMes: 10, paybackMeses: IMG },
    total: 100, limite: 1000,
  })
  const h = html()
  assert.ok(!h.includes('<img') && !h.includes('<script>alert'), h.slice(0, 400))
  assert.ok(h.includes('&quot;com aspas&quot;'))
})

// ── Etiquetas SVG (v-html no app e innerHTML na impressão) ─────────────────
test('etiquetas: sabor/contato maliciosos viram texto no SVG', () => {
  const svg = montarSvgPreview([IMG], `contato ${ASPAS}`)
  assert.ok(!svg.includes('<img') && !svg.includes('<svg onload'), svg)
  assert.ok(svg.includes('&lt;img'))
})

test('etiquetas: template livre escapa texto do bloco e href da imagem', () => {
  const template = {
    id: 't', layout: 'livre', dx: 0, dy: 0,
    blocos: [
      { tipo: 'texto', visivel: true, x: 1, y: 1, w: 20, h: 5, texto: '{sabor}', fonte: 'sans', tam: 9, tamMin: 5, negrito: false, cor: '#000000', maiusculas: false, maxLinhas: 2, alinha: 'center', valign: 'middle' },
      { tipo: 'imagem', visivel: true, x: 1, y: 7, w: 8, h: 8, fonte: 'logo', alinha: 'center', valign: 'middle' },
    ],
  }
  const { svg } = montarSvgEtiqueta(template, { sabor: IMG }, undefined, null, {
    imagens: { logo: { w: 10, h: 10, dataUrl: `x" onerror="alert(1)` } },
  })
  assert.ok(!svg.includes('<img') && !svg.includes('onerror="alert'), svg)
  assert.ok(svg.includes('href="x&quot; onerror=&quot;alert(1)"'), svg)
})

// ── Comprovante: canvas, texto nunca é interpretado como HTML ──────────────
test('comprovante: nome/observação maliciosos vão como texto pro canvas', () => {
  const textos = []
  const ctx = {
    measureText: (t) => ({ width: String(t).length * 10 }),
    fillText: (t) => textos.push(String(t)),
    fillRect() {}, drawImage() {},
  }
  const canvas = { width: 0, height: 0, getContext: () => ctx }
  desenharComprovante(canvas, {
    loja: IMG, cliente: IMG, itens: [{ qtd: 1, nome: IMG, unit: 'R$ 7,00', total: 'R$ 7,00' }],
    totais: [], total: 'R$ 7,00', obs: `obs ${ASPAS} ${SCRIPT}`,
  })
  assert.ok(textos.some((t) => t.includes('<img src=x')), textos.join(' | '))
  assert.ok(textos.some((t) => t.includes('</script>')), textos.join(' | '))
})
