// Cardápio público novo: barra de progresso do mínimo desligada por
// padrão, asset v12 consolidado (único; versões antigas removidas) e a
// frase de ajuda quando a loja liga a barra.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { injetarTema } from '../functions/_lib/servir.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('barra de progresso do mínimo nasce desligada e é configurável', () => {
  assert.match(ler('src/composables/useCardapio.js'), /barra_progresso_minimo: false/)
  assert.match(ler('src/views/TabCardapio.vue'), /Barra de progresso do mínimo/)
  assert.match(ler('src/composables/useCardapio.js'), /BARRA_PROGRESSO_MINIMO = \$\{jsonParaScript\(config\?\.barra_progresso_minimo === true\)\}/)
})

test('só o asset atual v12 existe; versões antigas fora do _headers', () => {
  const headers = ler('public/_headers')
  assert.match(headers, /\/cardapio-publico-v12\.css/)
  assert.match(headers, /\/cardapio-publico-v12\.js/)
  assert.doesNotMatch(headers, /\/cardapio-publico-v(?:[1-9]|10)\./)
  assert.match(ler('scripts/gerar-assets-cardapio.mjs'), /cardapio-publico-v12\.css/)
  assert.equal(ler('public/cardapio-publico-v12.js'), ler('src/assets/cardapio-publico.js'))
  assert.equal(ler('public/cardapio-publico-v12.css'), ler('src/assets/cardapio-publico.css'))
})

test('progresso ligado: frase de ajuda com sugestão barata; desligado: some', () => {
  const js = ler('src/assets/cardapio-publico.js')
  const inicio = js.indexOf('function escTexto')
  const fim = js.indexOf('function atualizarResumo()')
  assert.ok(inicio > 0 && fim > inicio)
  const codigo = js.slice(inicio, fim)

  const elementos = {
    'ip-progresso-minimo': { style: {} },
    'ip-prog-fill': { style: {} },
    'ip-prog-texto': { innerHTML: '', textContent: '' },
  }
  const montar = (ligado) => new Function(
    'document', 'fmtBRL', 'subtotaisPorCategoria', 'ITENS', 'MINIMOS', 'BARRA_PROGRESSO_MINIMO',
    `${codigo}; return atualizarProgressoMinimo`,
  )(
    { getElementById: (id) => elementos[id] },
    (v) => 'R$ ' + v.toFixed(2).replace('.', ','),
    () => ({ Trufas: { valor: 21, unidades: 3 } }),
    [{ nome: 'Trufa de brigadeiro', preco: 7, categoria: 'Trufas', sob: false }],
    { Trufas: { valor: 30, unidades: 0 } },
    ligado,
  )
  const pendencia = [{ categoria: 'Trufas', faltaValor: 9, faltaUnidades: 0, atual: { valor: 21, unidades: 3 }, min: { valor: 30, unidades: 0 } }]

  assert.equal(montar(false)(pendencia), false)
  assert.equal(elementos['ip-progresso-minimo'].style.display, 'none')

  assert.equal(montar(true)(pendencia), true)
  assert.equal(elementos['ip-progresso-minimo'].style.display, 'block')
  assert.equal(elementos['ip-prog-fill'].style.width, '70%')
  assert.match(elementos['ip-prog-texto'].innerHTML, /Faltam R\$ 9,00 em <b>Trufas<\/b> pro pedido mínimo — que tal mais 2× Trufa de brigadeiro\?/)

  assert.equal(montar(true)([]), true)
  assert.match(elementos['ip-prog-texto'].textContent, /Pedido mínimo atingido/)
})

test('layout clássico de volta (grade/acordeão/kits) com pele do sistema', () => {
  const css = ler('src/assets/cardapio-publico.css')
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/)
  assert.match(ler('src/assets/cardapio-publico.js'), /function toggleKits\(\)/)
  assert.match(ler('src/composables/useCardapio.js'), /kit-linha/)
  assert.doesNotMatch(ler('src/composables/useCardapio.js'), /kit-formatos/)
  assert.match(css, /#f7efe4/)
  assert.match(css, /#a13d5c/)
  assert.match(css, /'Young Serif'/)
})

test('Monte seu kit na escala do resto do cardápio', () => {
  const css = ler('src/assets/cardapio-publico.css')
  assert.match(css, /\.kit-linha \.ip-item-nome \{[^}]*font-size: 15px/)
  assert.match(css, /\.categoria-titulo-texto \{[^}]*font-size: 26px/)
  assert.doesNotMatch(css, /\.kit-rod strong \{[^}]*font-size: 26px/)
})

test('estilo consolidado: fonte única, sem legado nem seletor morto', () => {
  const css = ler('src/assets/cardapio-publico.css')
  const gerador = ler('src/composables/useCardapio.js')
  // sem cores/fontes/variáveis das camadas antigas
  assert.doesNotMatch(css, /Cormorant|Caveat|Gelasio|#d46484|#e39bad|#5f2d2f|--terracota|--creme|--marrom|--borda|--ouro|--serif/)
  assert.doesNotMatch(css, /\$\{TEMA_ATELIER_CSS\}/)
  // seletores legados não existem mais em lugar nenhum
  assert.doesNotMatch(css, /\.ip-capa|\.ip-passos|\.vitrine|\.desc-aberta|\.ip-r-item/)
  // página nova referencia só o asset consolidado; kit sem <style> inline
  assert.match(gerador, /cardapio-publico-v12\.css/)
  assert.match(gerador, /cardapio-publico-v12\.js/)
  assert.doesNotMatch(gerador, /TEMA_ATELIER_CSS|tema-atelier\.css">/)
  assert.doesNotMatch(gerador, /\.kit-apartir \{/)
  // sem camada de compatibilidade: tema antigo e legado fora do repo
  const publicos = readdirSync(new URL('../public/', import.meta.url))
  assert.ok(!publicos.includes('tema-atelier.css'))
  const assets = readdirSync(new URL('../src/assets/', import.meta.url))
  assert.ok(!assets.includes('cardapio-legado.css'))
  // estáticos de reserva regenerados no gerador atual
  for (const pagina of ['public/pedido-diaadia.html', 'public/pedido-festa.html']) {
    const html = ler(pagina)
    assert.match(html, /cardapio-publico-v12\.css/)
    assert.match(html, /cardapio-publico-v12\.js/)
    assert.doesNotMatch(html, /tema-atelier|ip-capa|ip-passos|Cormorant|Caveat|Gelasio/)
  }
  // cardápio impresso também Morning Fold, sem cor/fonte antiga
  assert.doesNotMatch(gerador, /Gelasio|Cormorant|--vinho|--rose|#e39bad|#5f2d2f/)
  // servidor não injeta tema em página nova
  assert.match(ler('functions/_lib/servir.js'), /cardapio-publico-v\d+\.css/)
  // !important só onde o conflito de especificidade é real
  assert.ok((css.match(/!important/g) || []).length <= 2)
})

test('capa /pedido: pele do sistema, sem legado, com Privacidade', () => {
  const capa = ler('public/pedido.html')
  assert.doesNotMatch(capa, /Cormorant|Gelasio|Caveat|#d46484|#f4a9bd|#fdf7f4|--ouro|--choc/)
  assert.match(capa, /--bg: #f7efe4/)
  assert.match(capa, /--accent: #a13d5c/)
  assert.match(capa, /Young\+Serif/)
  assert.match(capa, /href="\/privacidade\.html">Privacidade</)
  // logotipo e miniaturas são arquivos (cacheáveis), não base64 embutido
  assert.match(capa, /src="\/logo-chocobete\.png"/)
  assert.match(capa, /src="\/capa\/diaadia-1\.jpg"/)
  assert.doesNotMatch(capa, /data:image/)
  assert.match(capa, /class="divisoria"/)
  assert.match(capa, /class="opcao-seta"/)
  // ganchos que functions/pedido.js usa pra injetar as fotos do app
  assert.match(capa, /href="\/pedido-diaadia">\s*<span class="mosaico"/)
  assert.match(capa, /href="\/pedido-festa">\s*<span class="mosaico"/)
})

test('sem imagem data URI onde CSP restrita quebraria (ícones e select)', () => {
  // CSP com default-src https: (sem img-src data:) bloqueia máscara/fundo
  // data: — ícones do cardápio são sprite SVG inline e a seta do select do
  // app é gradiente CSS.
  const css = ler('src/assets/cardapio-publico.css')
  assert.doesNotMatch(css, /data:image/)
  const gerador = ler('src/composables/useCardapio.js')
  assert.match(gerador, /ICONES_SPRITE/)
  assert.match(gerador, /<symbol id="ic-card"/)
  assert.doesNotMatch(gerador, /<i class="ic /)
  assert.doesNotMatch(ler('src/assets/cardapio-publico.js'), /<i class="ic /)
  assert.doesNotMatch(ler('src/assets/main.css'), /data:image/)
})

test('rodapé: espaço antes do prazo em negrito não some', () => {
  const gerador = ler('src/composables/useCardapio.js')
  assert.match(gerador, /Encomendas com&nbsp;<b>/)
  assert.doesNotMatch(gerador, /Encomendas com<b>/)
})

test('card: título e descrição abrem o detalhe; placeholder discreto', () => {
  const gerador = ler('src/composables/useCardapio.js')
  const css = ler('src/assets/cardapio-publico.css')
  assert.match(gerador, /class="ip-item-abrir"[^>]*onclick="abrirFotoItem\(this\)"/)
  assert.match(css, /\.ip-item-abrir \{/)
  assert.match(css, /\.ip-grade \.ip-item-semfoto \{ background: linear-gradient\(145deg, var\(--cream\)/)
  assert.doesNotMatch(css, /\.ip-item-semfoto \.ic-diamond \{[^}]*var\(--accent\)/)
  // Detalhe aberto pelo texto reusa a foto do card (botão de texto não tem img)
  const js = ler('src/assets/cardapio-publico.js')
  assert.match(js, /el\.closest\('\.ip-item'\)/)
  assert.match(js, /card\.querySelector\('\.ip-item-avatar img'\)/)
})

test('compatibilidade: página antiga não quebra sem as versões removidas', () => {
  // nenhum asset versionado antigo sobrou em public/
  const assets = readdirSync(new URL('../public/', import.meta.url))
    .filter((n) => /^cardapio-publico-v\d+\./.test(n)).sort()
  assert.deepEqual(assets, ['cardapio-publico-v12.css', 'cardapio-publico-v12.js'])
  // página guardada no D1 citando asset antigo é reescrita pro v12
  const antiga = '<head><link rel="stylesheet" href="/cardapio-publico-v8.css"></head>'
    + '<body><script src="/cardapio-publico-v10.js" defer></script></body>'
  const servida = injetarTema(antiga)
  assert.match(servida, /\/cardapio-publico-v12\.css/)
  assert.match(servida, /\/cardapio-publico-v12\.js/)
  assert.doesNotMatch(servida, /cardapio-publico-v(?:8|10)\./)
  // página atual passa intacta; página citando o tema antigo ou sem
  // asset nenhum é apontada pro v12 (depois do <style> inline)
  const atual = '<head><link rel="stylesheet" href="/cardapio-publico-v12.css"></head><body></body>'
  assert.equal(injetarTema(atual), atual)
  const temaAntigo = '<head><link rel="stylesheet" href="/tema-atelier.css"></head><body></body>'
  assert.match(injetarTema(temaAntigo), /\/cardapio-publico-v12\.css/)
  assert.doesNotMatch(injetarTema(temaAntigo), /tema-atelier/)
  const semAsset = '<head><style>.ip-capa{}</style></head><body></body>'
  assert.match(injetarTema(semAsset), /<\/style><link rel="stylesheet" href="\/cardapio-publico-v12\.css">\n<\/head>/)
})
