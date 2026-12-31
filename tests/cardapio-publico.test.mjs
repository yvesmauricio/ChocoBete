// Cardápio público novo: barra de progresso do mínimo desligada por
// padrão, asset v9 consolidado e a frase de ajuda quando a loja liga a barra.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('barra de progresso do mínimo nasce desligada e é configurável', () => {
  assert.match(ler('src/composables/useCardapio.js'), /barra_progresso_minimo: false/)
  assert.match(ler('src/views/TabCardapio.vue'), /Barra de progresso do mínimo/)
  assert.match(ler('src/composables/useCardapio.js'), /BARRA_PROGRESSO_MINIMO = \$\{jsonParaScript\(config\?\.barra_progresso_minimo === true\)\}/)
})

test('asset público subiu pra v9 mantendo v1-v8 no _headers', () => {
  const headers = ler('public/_headers')
  for (const v of ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9']) {
    assert.match(headers, new RegExp(`/cardapio-publico-${v}\\.css`))
    assert.match(headers, new RegExp(`/cardapio-publico-${v}\\.js`))
  }
  assert.match(ler('scripts/gerar-assets-cardapio.mjs'), /cardapio-publico-v11\.css/)
  assert.equal(ler('public/cardapio-publico-v11.js'), ler('src/assets/cardapio-publico.js'))
  assert.equal(ler('public/cardapio-publico-v11.css'), ler('src/assets/cardapio-publico.css'))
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
  assert.match(css, /#faf6f2/)
  assert.match(css, /#9e3b55/)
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
  // seletores que o HTML/JS atual não gera moram só na camada legada
  assert.doesNotMatch(css, /\.ip-capa|\.ip-passos|\.vitrine|\.desc-aberta|\.ip-r-item/)
  assert.match(ler('src/assets/cardapio-legado.css'), /\.ip-capa/)
  // página nova referencia só o asset consolidado; kit sem <style> inline
  assert.match(gerador, /cardapio-publico-v11\.css/)
  assert.match(gerador, /cardapio-publico-v11\.js/)
  assert.doesNotMatch(gerador, /TEMA_ATELIER_CSS|tema-atelier\.css">/)
  assert.doesNotMatch(gerador, /\.kit-apartir \{/)
  // tema das páginas antigas é gerado da fonte única + legado
  const tema = ler('public/tema-atelier.css')
  assert.ok(tema.includes(css.trim()))
  assert.match(tema, /\.ip-capa/)
  // servidor não injeta tema em página nova
  assert.match(ler('functions/_lib/servir.js'), /cardapio-publico-v\d+\.css/)
  // !important só onde o conflito de especificidade é real
  assert.ok((css.match(/!important/g) || []).length <= 2)
})

test('capa /pedido: pele do sistema, sem legado, com Privacidade', () => {
  const capa = ler('public/pedido.html')
  assert.doesNotMatch(capa, /Cormorant|Gelasio|Caveat|#d46484|#f4a9bd|#fdf7f4|--ouro|--choc/)
  assert.match(capa, /--bg: #faf6f2/)
  assert.match(capa, /--accent: #9e3b55/)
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
