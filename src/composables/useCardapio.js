// composables/useCardapio.js
// Módulo "Cardápio Digital" — monta um cardápio visual (preto & dourado) a
// partir das receitas já cadastradas, sem duplicar dados: cada receita ganha
// só um "adereço" opcional (descrição de venda, emoji/foto, destaque, ordem)
// guardado à parte, igual ao padrão já usado no Kit Festa.
//
// Três saídas, a partir do mesmo HTML gerado:
//   1) PDF          → abre o HTML numa janela e usa o print nativo do navegador
//      (mesmo truque do useGerarDocumento.js — qualidade de impressão real,
//      com fontes vetoriais, sem libs extras).
//   2) Tela cheia    → o mesmo HTML, mostrado num overlay dentro do próprio app.
//   3) Imagem WhatsApp → o cardápio (ou 1 item) é desenhado num container
//      escondido e "fotografado" com html2canvas (carregado sob demanda, do
//      CDN — mesmo padrão do pdfService.js para o pdf.js).

import { configGet, configSet } from '../db.js'
import { resolverChavePix, limparTextoPix } from '../services/pixService.js'
import { normalizarInstagram, urlInstagram } from '../services/contatoService.js'
// Gerador de QR Code (lib de terceiros, MIT — ver src/vendor/QRCODE_LICENSE.txt),
// importado como texto puro (?raw) pra ser injetado dentro do <script> do
// cardápio interativo: esse HTML precisa continuar autossuficiente (funciona
// aberto direto do celular, sem internet), então a lib vai embutida no
// arquivo em vez de carregada de um CDN.
import QRCODE_LIB_JS from '../vendor/qrcode-generator.min.js?raw'
// Tema visual dos cardápios de pedido: arquivo ÚNICO em public/tema-atelier.css. Aqui ele é embutido
// (HTML autossuficiente p/ prévia/compartilhar); no ar, a Function também injeta um <link> pro
// arquivo vivo, então ajuste de visual só precisa de deploy — sem republicar no D1.
import TEMA_ATELIER_CSS from '../../public/tema-atelier.css?raw'
// Logo padrão da ChocoBete como data URI (?inline) — vai dentro do HTML do cardápio.
import LOGO_SELO_PADRAO from '../assets/logo-chocobete-selo.png?inline'
// Versão maior do logo (600 px, sobre fundo branco) pro PDF impresso ficar nítido.
import LOGO_PDF_PADRAO from '../assets/logo-chocobete-pdf.jpg?inline'

// R$() do utils.js não prefixa o símbolo (é usado com rótulos como "Venda:" já
// no contexto). Aqui o preço aparece sozinho pro cliente, então formatamos
// com o "R$" explícito.
const R$ = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ── Gerador de QR Code, reaproveitado fora do cardápio interativo ──
// A lib vem como texto puro (?raw) — o mesmo arquivo é injetado dentro do
// <script> do cardápio interativo (autossuficiente, sem internet) e também
// executado aqui, uma vez, pra ficar disponível como função normal do
// JavaScript (ex: pro QR do PDF compacto). `new Function` roda o texto da
// lib isolado, sem poluir o escopo global, e devolve só a função `qrcode`
// que ela define.
let qrcodeFnCache = null
function getQrcodeFn() {
  if (!qrcodeFnCache) {
    qrcodeFnCache = new Function(`${QRCODE_LIB_JS}\nreturn qrcode;`)()
  }
  return qrcodeFnCache
}

/** Gera o SVG de um QR Code a partir de um texto (ex: link do cardápio). */
function gerarQrSvg(texto, { cellSize = 4, margin = 4 } = {}) {
  const qrcode = getQrcodeFn()
  for (let tipo = 2; tipo <= 24; tipo++) {
    try {
      const qr = qrcode(tipo, 'M')
      qr.addData(texto)
      qr.make()
      return qr.createSvgTag({ cellSize, margin, scalable: true })
    } catch { /* tenta o próximo tipo (capacidade maior) */ }
  }
  return null
}

export const CHAVE_CONFIG_CARDAPIO = 'cardapio_config'

/** Os cardápios disponíveis — cada um é totalmente independente (itens, capa,
 *  regras de mínimo/sinal/antecedência, link publicado). "festa" é o cardápio
 *  original (chave antiga, preservada pra não perder dados de quem já usava). */
export const CARDAPIOS = [
  { id: 'festa', label: 'Festa', icone: 'fa-champagne-glasses' },
  { id: 'diaadia', label: 'Dia a dia', icone: 'fa-shop' },
]

function chaveConfigCardapio(id) {
  return id === 'festa' ? CHAVE_CONFIG_CARDAPIO : `cardapio_config_${id}`
}

const CONFIG_DEFAULT = (id = 'festa') => ({
  nome_cardapio: '',      // vazio = usa s.company.nome
  subtitulo: id === 'diaadia' ? 'Doces para o dia a dia' : 'Festas e encomendas',
  mensagem_rodape: 'Peça já e encomende o seu! 🍫',
  abrir_tela_cheia_padrao: false, // true = abre direto na tela cheia (modo "mostrar pro cliente")
  pedido_direto_whatsapp: false, // true = a página publicada monta o pedido e abre o WhatsApp da loja com tudo pronto
  pagamento_ativo: true, // false = pedido direto pelo WhatsApp, sem etapas de recebimento ou pagamento no cardápio
  antecedencia_dias: 2, // aviso de antecedência mínima pra encomendas — 0 = não mostrar
  sinal_ativo: true,    // exige sinal pra confirmar encomenda
  sinal_percentual: 50, // % do total cobrado como sinal via Pix (0 = sem sinal, cobra o total)
  sinal_texto: 'Encomendas confirmadas mediante pagamento de um sinal. Após a confirmação, o sinal não é reembolsável, pois é usado para a compra dos insumos da sua encomenda.',
  // Só usada no cardápio "Dia a dia": valor fixo cobrado quando o cliente
  // escolhe "Receber em casa". 0 = ainda não configurada (o cardápio avisa
  // "a combinar" em vez de inventar um número).
  taxa_entrega: 0,
  aviso_pedidos: '',   // linha no topo do cardápio online do Dia a dia (ex.: horário limite); vazio = não mostra
  mostrar_peso: false, // true = mostra o peso de cada unidade (ex.: "30 g") ao lado do sabor — online, balcão e PDF
  mostrar_foto_itens: true, // false = esconde a foto/emoji de cada sabor no cardápio digital (só o banner da categoria aparece)
  mostrar_descricao_itens: true, // false = oculta descrições nas listas; a descrição continua na ampliação da foto
  destacar_lucrativos: true, // true = os 3 de maior lucro (R$) abrem cada categoria e têm preferência no "Leve junto"
  categorias_img: {}, // { [categoria]: dataURL } — imagem do banner da categoria no cardápio digital (vazio = usa a foto do 1º item)
  categorias_min: {}, // { [categoria]: { valor, unidades } } — ex: { Festa: { valor: 80, unidades: 20 } } — 0/ausente = sem exigência nesse critério
  itens: {}, // { [receitaUuid]: { ativo, ordem, categoria, nome_exibicao, descricao, descricao_origem_digital, descricao_origem_pdf, emoji, foto, destaque, preco_exibido } }
})

export const ITEM_DEFAULT = () => ({
  ativo: true,
  ordem: 0,
  categoria: '',        // vazio = usa a categoria da própria receita
  nome_exibicao: '',    // vazio = nome da receita sem prefixo repetido da categoria
  descricao: '',
  descricao_origem_digital: '',
  descricao_origem_pdf: '',
  emoji: '🍫',
  foto: null,            // dataURL (base64) já redimensionada
  destaque: false,
  // true = o item continua visível e pedível no cardápio, só que sinaliza
  // pro cliente que não é entrega na hora — precisa do prazo configurado
  // em "Antecedência e sinal" (mesma política do cardápio inteiro, não
  // configurável item a item pra não virar uma segunda tela de config).
  // Pensado pro caso comum: um item que normalmente vende pronto (ex: uma
  // trufa do dia a dia) acabou no estoque, mas ainda dá pra encomendar
  // pra outro dia — sem precisar mudar ele de cardápio.
  sob_encomenda: false,
  preco_exibido: null,   // null = usa receita.preco_sugerido
  // Preço de VAREJO do 19g no cardápio Dia a dia (a trufa de festa tem o preço da Festa na receita,
  // que é o preço de quem compra em quantidade). null/0 = ainda sem preço: o item não é publicado.
  preco_cardapio: null,
})

// A trufa de festa (19g) vive na categoria 'Festa'. No Dia a dia ela aparece em outra categoria,
// com preço próprio (varejo), pra nunca se confundir com o preço da Festa.
export const CATEGORIA_FESTA = 'Festa'
export const CATEGORIA_19G_DIAADIA = 'Trufas 19g'

/** Aceita tanto o formato antigo ({ Festa: 80 }) quanto o novo ({ Festa: { valor: 80, unidades: 20 } }) */
function normalizarCategoriasMin(mapa) {
  const saida = {}
  for (const [categoria, v] of Object.entries(mapa || {})) {
    if (typeof v === 'number') saida[categoria] = { valor: v, unidades: 0 }
    else saida[categoria] = { valor: Number(v?.valor || 0), unidades: Number(v?.unidades || 0) }
  }
  return saida
}

export async function carregarConfigCardapio(id = 'festa') {
  const salvo = await configGet(chaveConfigCardapio(id), null)
  const base = CONFIG_DEFAULT(id)
  if (!salvo) return base
  return {
    ...base,
    ...salvo,
    itens: { ...(salvo.itens || {}) },
    categorias_min: normalizarCategoriasMin(salvo.categorias_min),
    categorias_img: { ...(salvo.categorias_img || {}) },
  }
}

export async function salvarConfigCardapio(id, config) {
  await configSet(chaveConfigCardapio(id), config)
  return config
}

// ── Aba padrão ao abrir o Cardápio ──────────────────────────────────────
// Preferência única (não é por cardápio): qual dos cardápios (Festa ou Dia
// a dia) já vem selecionado quando a pessoa entra na tela do Cardápio.
const CHAVE_ABA_PADRAO_CARDAPIO = 'cardapio_aba_padrao'

export async function carregarAbaPadraoCardapio() {
  const salvo = await configGet(CHAVE_ABA_PADRAO_CARDAPIO, 'festa')
  return CARDAPIOS.some(c => c.id === salvo) ? salvo : 'festa'
}

export async function salvarAbaPadraoCardapio(id) {
  await configSet(CHAVE_ABA_PADRAO_CARDAPIO, id)
}

export function getItemConfig(config, uuid) {
  return { ...ITEM_DEFAULT(), ...(config.itens?.[uuid] || {}) }
}

// ── Peso por unidade (exibição opcional no cardápio) ──
// Prioridade: "Peso por unidade" preenchido na receita; senão, peso total dos ingredientes ÷ rendimento
// (as receitas são pesadas com os recheios já prontos, então o total já é o peso real do lote).
// Receitas cujo rendimento é em g/kg (peso_unitario = 1 é só um artifício interno) ficam sem peso.
const UNIDADES_SEM_PESO = new Set(['g', 'kg', 'ml', 'l'])
export function pesoUnitarioDaReceita(r, getPesoTotal) {
  const un = String(r?.unidade_rendimento || 'un').trim().toLowerCase()
  if (UNIDADES_SEM_PESO.has(un)) return 0
  const manual = Number(r?.peso_unitario || 0)
  if (manual > 0) return manual
  const rendimento = Number(r?.rendimento || 0)
  const total = typeof getPesoTotal === 'function' ? Number(getPesoTotal(r) || 0) : 0
  return rendimento > 0 && total > 0 ? total / rendimento : 0
}

/** 30 -> "30 g" · 1250 -> "1,25 kg". Devolve '' quando não há peso utilizável. */
export function formatarPeso(g) {
  const n = Number(g || 0)
  if (!(n >= 0.5)) return ''
  if (n < 1000) return `${Math.round(n)} g`
  return `${(Math.round(n / 10) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`
}

/**
 * Lista as receitas elegíveis (exclui bases/intermediárias) já mescladas com os
 * adereços do cardápio. Por padrão só traz os itens ativos (uso na geração do
 * PDF/imagem/tela); passe apenasAtivos: false pra listar tudo (uso no editor,
 * onde itens desativados também precisam aparecer pra poderem ser reativados).
 */
// Conteúdo de um presente montado ("3x Tradicional, 2x Maracujá"), pra descrição do cardápio
function conteudoDoPresente(r, receitas) {
  if (!r.eh_kit) return ''
  return (r.ingredientes || []).filter(i => i.tipo === 'receita').map(i => {
    const sabor = receitas.find(x => x.uuid === i.id)
    if (!sabor) return ''
    const peso = sabor.unidade_rendimento === 'g' ? Number(sabor.peso_unitario) || 0 : 0
    return `${peso ? Math.round(i.quantidade / peso) : i.quantidade}x ${sabor.nome}`
  }).filter(Boolean).join(', ')
}

function removerPrefixoCategoria(nome, categoria) {
  const nomeOriginal = String(nome || '').trim()
  const categoriaOriginal = String(categoria || '').trim()
  if (!nomeOriginal || !categoriaOriginal) return nomeOriginal

  const partes = categoriaOriginal.split(/\s+/)
  const primeira = partes[0]
  const alternativas = [categoriaOriginal]
  if (primeira.length > 1 && primeira.endsWith('s')) {
    alternativas.push([primeira.slice(0, -1), ...partes.slice(1)].join(' '))
  } else {
    alternativas.push([`${primeira}s`, ...partes.slice(1)].join(' '))
  }

  for (const prefixo of alternativas.sort((a, b) => b.length - a.length)) {
    const prefixoComEspaco = `${prefixo} `
    if (nomeOriginal.toLocaleLowerCase('pt-BR').startsWith(prefixoComEspaco.toLocaleLowerCase('pt-BR'))) {
      return nomeOriginal.slice(prefixoComEspaco.length).trim().replace(/^[\s:–—-]+/, '')
    }
  }
  return nomeOriginal
}

export function montarItensCardapio(receitas, config, { apenasAtivos = true, pesoDe = null, custoDe = null, cardapioId = '' } = {}) {
  const itens = (receitas || [])
    .filter(r => !r.eh_intermediaria)
    .map(r => {
      const cfg = getItemConfig(config, r.uuid)
      const tamanho = String(r.tamanho || '').trim().toLowerCase()
      const categoriaBase = String(r.categoria || '').trim()
      const categoriaExibicao = cfg.categoria || (
        tamanho === 'festa' && /trufa/i.test(categoriaBase)
          ? 'Festa'
          : categoriaBase || 'Geral'
      )
      const nomeBase = String(r.nome || '').trim()
      const nomeExibicao = tamanho === 'festa' && /trufa/i.test(categoriaBase)
        ? nomeBase.replace(/\s*-\s*Festa\s*\d*g$/i, '').trim() || nomeBase
        : nomeBase
      const pesoUnitario = Number(r.peso_unitario || 0)
      const peso = pesoDe ? Number(pesoDe(r) || 0) : pesoUnitario
      const descricaoTipo = tamanho === 'festa' && /trufa/i.test(categoriaBase) && peso > 0
        ? `Trufa • ${formatarPeso(peso)}`
        : ''
      // 19g no Dia a dia: outra categoria, preço próprio (varejo), sem a etiqueta "Festa"
      const varejo19g = cardapioId === 'diaadia' && categoriaExibicao === CATEGORIA_FESTA
      const precoVarejo = Number(cfg.preco_cardapio) || 0
      const categoriaFinal = varejo19g ? CATEGORIA_19G_DIAADIA : categoriaExibicao
      const nomeSemCategoriaVisivel = removerPrefixoCategoria(nomeExibicao, categoriaFinal)
      const nomeSemCategoriaReceita = tamanho === 'festa'
        && categoriaExibicao === 'Festa'
        && /trufa/i.test(categoriaBase)
        ? removerPrefixoCategoria(nomeExibicao, categoriaBase)
        : nomeSemCategoriaVisivel
      const nomeCardapio = String(cfg.nome_exibicao || '').trim() || nomeSemCategoriaReceita
      const descricaoPersonalizada = String(cfg.descricao || '').trim()
      const origemPadrao = descricaoPersonalizada ? 'cardapio' : 'receita'
      const descricaoReceita = String(r.descricao_comercial || '').trim()
        || conteudoDoPresente(r, receitas)
        || descricaoTipo
        || (varejo19g && pesoUnitario > 0 ? `${pesoUnitario}g` : '')
      const descricaoDigital = (cfg.descricao_origem_digital || origemPadrao) === 'cardapio'
        ? descricaoPersonalizada
        : descricaoReceita
      const descricaoPdf = (cfg.descricao_origem_pdf || origemPadrao) === 'cardapio'
        ? descricaoPersonalizada
        : descricaoReceita
      return {
        uuid: r.uuid,
        nome: nomeExibicao,
        nomeCardapio,
        categoria: categoriaFinal,
        preco: varejo19g
          ? precoVarejo
          : (cfg.preco_exibido != null ? Number(cfg.preco_exibido) : Number(r.preco_sugerido || 0)),
        precoPropio: varejo19g,                          // true = o preço é deste cardápio, não o da receita
        precoFesta: Number(r.preco_sugerido || 0),       // referência: preço da Festa (só pra comparar)
        semPreco: varejo19g && precoVarejo <= 0,         // 19g do Dia a dia ainda sem preço de varejo
        descricao: descricaoDigital,
        descricaoPdf,
        descricaoTipo,
        emoji: cfg.emoji || '🍫',
        foto: cfg.foto || r.foto || null,
        destaque: !!cfg.destaque,
        sobEncomenda: !!cfg.sob_encomenda,
        peso, // g por unidade (0 = sem peso); só aparece se config.mostrar_peso
        ativo: cfg.ativo !== false,
        ordem: Number(cfg.ordem || 0),
      }
    })
    .filter(i => (apenasAtivos ? (i.ativo && !i.semPreco) : true))
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR'))
  if (!custoDe || config?.destacar_lucrativos === false) return itens
  return destacarLucrativos(itens, receitas, custoDe)
}

/**
 * Leva os 3 itens de maior lucro (preço do cardápio − custo) para o começo de cada categoria.
 * Os demais seguem na ordem manual, e a ordem das categorias não muda. O item recebe só a
 * posição (rankLucro): custo e lucro nunca vão para a página pública.
 */
export function destacarLucrativos(itens, receitas, custoDe, quantos = 3) {
  const porUuid = new Map((receitas || []).map(r => [r.uuid, r]))
  const lucros = itens
    .map(i => {
      const custo = Number(custoDe(porUuid.get(i.uuid))) || 0
      return { uuid: i.uuid, lucro: custo > 0 ? Math.round((i.preco - custo) * 100) / 100 : 0 }
    })
    .filter(x => x.lucro > 0)
    .sort((a, b) => b.lucro - a.lucro) // empate mantém a ordem manual
  const rank = new Map(lucros.map((x, posicao) => [x.uuid, posicao]))
  const filas = new Map()
  for (const { categoria, itens: daCategoria } of agruparPorCategoria(itens)) {
    const topo = daCategoria.filter(i => rank.has(i.uuid)).sort((a, b) => rank.get(a.uuid) - rank.get(b.uuid)).slice(0, quantos)
    filas.set(categoria, [...topo, ...daCategoria.filter(i => !topo.includes(i))])
  }
  // Devolve cada categoria nas mesmas posições que ela já ocupava na lista
  return itens.map(i => {
    const item = filas.get(i.categoria).shift()
    return rank.has(item.uuid) ? { ...item, rankLucro: rank.get(item.uuid) } : item
  })
}

export function agruparPorCategoria(itens) {
  const mapa = new Map()
  for (const item of itens) {
    if (!mapa.has(item.categoria)) mapa.set(item.categoria, [])
    mapa.get(item.categoria).push(item)
  }
  return Array.from(mapa.entries()).map(([categoria, itens]) => ({ categoria, itens }))
}

// ── Utilitário: redimensiona foto enviada pelo usuário para não pesar no banco ──
// quadrado: true recorta o centro em 1:1 (fotos de item ficam sempre enquadradas, sem deformar)
export function redimensionarImagem(arquivo, { maxLado = 640, qualidade = 0.82, quadrado = false } = {}) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    leitor.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Arquivo de imagem inválido.'))
      img.onload = () => {
        let { width, height } = img
        let sx = 0, sy = 0, sw = width, sh = height
        if (quadrado) {
          const lado = Math.min(width, height)
          sx = Math.round((width - lado) / 2); sy = Math.round((height - lado) / 2); sw = sh = lado
          width = height = lado
        }
        const escala = Math.min(1, maxLado / Math.max(width, height))
        width = Math.round(width * escala)
        height = Math.round(height * escala)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', qualidade))
      }
      img.src = leitor.result
    }
    leitor.readAsDataURL(arquivo)
  })
}

// ── CSS — tema "Boutique" preto & dourado, compartilhado entre PDF e tela cheia ──
// Unificado com a identidade visual do resto do app (main.css): mesma dupla
// de fontes usada em todas as outras telas — Plus Jakarta Sans pro corpo,
// Caveat (manuscrita) pros títulos/destaques — em vez das serifadas
// Playfair Display / Cormorant Garamond que o cardápio (tela, PDF e imagem
// de WhatsApp) usava antes.
const GOOGLE_FONTS_URL_CARDAPIO = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=Gelasio:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'

// ── Cardápio em PDF — 1 folha A4 paisagem (297×210 mm) pra dobrar ao meio: 2 painéis A5, pronto pra imprimir ──
// Mesma identidade dos cardápios publicados (tema leve): fundo creme, vinho e
// rosé, títulos em Gelasio (serifa), corpo em Plus Jakarta Sans, cabeçalho
// centralizado com o filete ornamental e categorias em faixa rosé. Tudo que é
// tamanho de letra usa "em" em cima de --u, pra a geração poder reduzir a
// escala sozinha e garantir 1 folha só quando o cardápio tem muitos itens. Cada metade da folha
// (painel A5) é montada separadamente e as duas são unidas lado a lado na folha A4.
const CSS_CARDAPIO_COMPACTO = `
  @import url('${GOOGLE_FONTS_URL_CARDAPIO}');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; }
  .cardapio-compacto {
    --vinho: #5f2d2f; --rose: #e39bad; --rose-claro: #fdeef2; --creme: #fdf7f4; --cinza: #4A4A4A; --desc: #6b6068; --borda: #f3dde1;
    --u: 1; --cols: 2;
    font-size: calc(10pt * var(--u));
    position: relative; overflow: hidden;
    width: 148.5mm; height: 210mm; padding: 12mm 13mm 13mm; background: #fff; color: var(--cinza);
    font-family: 'Plus Jakarta Sans', sans-serif; display: flex; flex-direction: column;
    -webkit-font-smoothing: antialiased;
  }
  @media print {
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    @page { size: 148mm 210mm; margin: 0; }
  }

  /* Cabeçalho centralizado: marca em serifa, filete, subtítulo espaçado */
  .cc-topo { text-align: center; margin-bottom: 5mm; }
  .cc-marca { font-family: 'Gelasio', Georgia, serif; font-weight: 700; font-size: 2.5em; line-height: 1.1; color: var(--vinho); }
  .cc-logo { display: block; width: 31mm; height: 31mm; margin: 0 auto 1.6mm; border-radius: 50%; object-fit: contain; }
  .cc-fio { display: block; width: 30mm; height: 2.6mm; margin: 2.2mm auto 1.6mm; }
  .cc-subtitulo { font-size: .85em; font-weight: 500; letter-spacing: .22em; text-transform: uppercase; color: var(--cinza); }

  /* Itens em 2 colunas que se ajustam sozinhas */
  .cc-area { flex: 1 1 0; min-height: 0; display: flex; align-items: center; justify-content: center; }
  .cc-itens { width: 100%; column-count: var(--cols); column-gap: 7mm; }
  .cardapio-compacto[data-estreito="1"] .cc-itens { width: 76%; }
  .cc-canto { position: absolute; width: 21mm; height: 21mm; }
  .cc-canto svg { width: 100%; height: 100%; display: block; }
  .cc-canto--tl { top: 3mm; left: 3mm; }
  .cc-canto--tr { top: 3mm; right: 3mm; transform: scaleX(-1); }
  .cc-canto--bl { bottom: 3mm; left: 3mm; transform: scaleY(-1); }
  .cc-canto--br { bottom: 3mm; right: 3mm; transform: scale(-1, -1); }
  .cc-categoria {
    break-after: avoid-column; break-inside: avoid; margin: calc(3.6mm * var(--u)) 0 calc(2mm * var(--u));
    padding: calc(1.6mm * var(--u)) 3mm; border-radius: 2.2mm; background: var(--rose-claro);
    font-family: 'Gelasio', Georgia, serif; font-weight: 700; font-size: 1.15em; color: var(--vinho);
  }
  .cc-categoria-desc { margin-top: .5mm; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 500; font-size: .66em; line-height: 1.35; color: var(--desc); }
  .cc-grupo { break-inside: avoid; }
  /* modos de encaixe quando o cardápio é longo: b = enche coluna por coluna; c = idem e deixa uma categoria grande se partir */
  .cardapio-compacto[data-modo="b"] .cc-itens, .cardapio-compacto[data-modo="c"] .cc-itens { column-fill: auto; height: 100%; }
  .cardapio-compacto[data-modo="c"] .cc-grupo { break-inside: auto; }
  .cc-grupo:first-child .cc-categoria { margin-top: 0; }
  .cc-item { break-inside: avoid; padding: calc(1.7mm * var(--u)) 0; border-bottom: .25mm solid #fbeaee; }
  .cc-item-linha1 { display: flex; align-items: baseline; justify-content: space-between; gap: 3mm; }
  .cc-item-nome { min-width: 0; flex: 1 1 auto; font-family: 'Gelasio', Georgia, serif; font-weight: 700; font-size: .98em; line-height: 1.25; color: var(--vinho); }
  .cc-item-peso { margin-left: 1.8mm; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 500; font-size: .72em; color: var(--desc); white-space: nowrap; }
  .cc-item-preco { flex-shrink: 0; font-weight: 600; font-size: .92em; color: var(--vinho); white-space: nowrap; }
  /* Descrições e composições de kits precisam aparecer por inteiro no impresso.
     O encaixe mede a altura real e reduz a escala quando as linhas quebram. */
  .cc-item-desc { font-size: .78em; color: var(--desc); line-height: 1.35; margin-top: .6mm; white-space: normal; overflow: visible; overflow-wrap: anywhere; }
  .cc-item-selo {
    display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box;
    margin-left: 1.5mm; height: 2em; padding: 0 1.8mm .1em; border-radius: 999px; vertical-align: middle;
    background: var(--rose-claro); border: .25mm solid var(--rose); color: var(--vinho);
    font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 600; font-size: .62em; line-height: 1; letter-spacing: .02em; white-space: nowrap;
  }
  .cc-item-selo--encomenda { margin: 1mm 0 0; background: #fdf0d5; border-color: #e8c179; color: #8a5a00; }

  /* Rodapé: QR do cardápio online (ou mensagem + contato) */
  .cc-rodape { margin: 5mm 8mm 0; padding: 3.2mm 4mm; border: .3mm solid var(--rose); border-radius: 3mm; background: #fff; display: flex; align-items: center; gap: 4mm; }
  .cc-rodape-qr { width: 21mm; height: 21mm; flex-shrink: 0; }
  .cc-rodape-qr svg { width: 100%; height: 100%; display: block; }
  .cc-rodape-texto { flex: 1; min-width: 0; }
  .cc-rodape-titulo { font-family: 'Gelasio', Georgia, serif; font-weight: 700; font-size: 1.1em; line-height: 1.2; color: var(--vinho); }
  .cc-rodape-link { font-size: .72em; color: var(--desc); word-break: break-all; margin-top: 1mm; }
  .cc-rodape-simples { margin: 5mm 8mm 0; text-align: center; }
  .cc-rodape-simples .msg { font-family: 'Gelasio', Georgia, serif; font-weight: 700; font-size: 1.1em; color: var(--vinho); }
  .cc-rodape-simples .contato { font-size: .8em; color: var(--desc); margin-top: 1mm; }
`

// Filete ornamental (o mesmo dos cardápios publicados): linha, losango, linha
const FIO_ORNAMENTO_SVG = `<svg class="cc-fio" viewBox="0 0 120 10" aria-hidden="true"><path d="M0 5H46M74 5H120" stroke="#e39bad" stroke-width="1" fill="none"/><path d="M60 .5L64.5 5 60 9.5 55.5 5z" fill="#e39bad"/></svg>`

// Arabesco de canto (desenhado só no canto superior esquerdo; os outros 3 são espelhados por CSS)
const CANTO_ARABESCO_SVG = `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#e39bad" stroke-linecap="round" stroke-linejoin="round">
  <path d="M4 4 H66 M4 4 V66" stroke-width="1.4"/>
  <path d="M10 10 H44 M10 10 V44" stroke-width=".7"/>
  <path d="M18 18 C18 38 42 38 42 22 C42 12 29 12 29 20 C29 26 36 26 36 21" stroke-width="1.3"/>
  <path d="M50 4 C55 14 66 15 74 9 M4 50 C14 55 15 66 9 74" stroke-width="1"/>
  <path d="M60 4 C63 10 70 12 78 8 M4 60 C10 63 12 70 8 78" stroke-width=".7"/>
  <path d="M22 50 C24 44 30 42 34 46 C30 48 28 52 22 50 Z M50 22 C44 24 42 30 46 34 C48 30 52 28 50 22 Z" stroke-width=".9"/>
  </g><g fill="#e39bad"><circle cx="4" cy="4" r="2.4"/><circle cx="82" cy="6" r="1.6"/><circle cx="6" cy="82" r="1.6"/><circle cx="50" cy="50" r="1.4"/></g></svg>`
const CANTOS_HTML = ['tl', 'tr', 'bl', 'br'].map(c => `<div class="cc-canto cc-canto--${c}">${CANTO_ARABESCO_SVG}</div>`).join('')

function renderItemCompacto(item, mostrarPeso = false, mostrarDescricao = true) {
  const pesoTxt = item.descricaoTipo || (mostrarPeso ? formatarPeso(item.peso) : '')
  const nome = item.nomeCardapio || item.nome
  const descricao = item.descricaoPdf === item.descricaoTipo ? '' : item.descricaoPdf
  return `
    <div class="cc-item">
      <div class="cc-item-linha1">
        <span class="cc-item-nome">${escHtml(nome)}${pesoTxt ? `<span class="cc-item-peso">${pesoTxt}</span>` : ''}${item.destaque ? '<span class="cc-item-selo">★ Mais pedido</span>' : ''}</span>
        <span class="cc-item-preco">${R$(item.preco)}</span>
      </div>
      ${mostrarDescricao && descricao ? `<div class="cc-item-desc">${escHtml(descricao)}</div>` : ''}
      ${item.sobEncomenda ? '<span class="cc-item-selo cc-item-selo--encomenda">Sob encomenda</span>' : ''}
    </div>`
}

// ── Descrição em comum da categoria ──
// Se todos os itens descritos de uma categoria começam com o mesmo trecho (ex.:
// "Casquinha de chocolate ao leite com recheio de …"), esse trecho vira a descrição
// da categoria e cada item mostra só o que é particular dele.
const CONECTORES_DESC = new Set(['com', 'de', 'do', 'da', 'dos', 'das', 'e', 'ao', 'a', 'o', 'em', 'no', 'na', 'recheada', 'recheado', 'recheio', 'recheios', 'coberta', 'coberto', 'cobertura', 'sabor', 'mais', 'por'])
const normPalavra = (w) => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,;:!?]+$/g, '')
const maiuscula1 = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s

export function separarDescricaoComum(itens, campoDescricao = 'descricao') {
  const textoDescricao = item => String(item[campoDescricao] || '').trim()
  const descritos = itens.filter(i => textoDescricao(i))
  if (descritos.length < 2 || descritos.length < itens.length / 2) return { descricaoCategoria: '', itens }
  const listas = descritos.map(i => textoDescricao(i).split(/\s+/))
  let comum = 0
  const minLen = Math.min(...listas.map(l => l.length))
  while (comum < minLen && listas.every(l => normPalavra(l[comum]) === normPalavra(listas[0][comum]))) comum++
  while (comum > 0 && CONECTORES_DESC.has(normPalavra(listas[0][comum - 1]))) comum--
  const prefixo = listas[0].slice(0, comum).join(' ').replace(/[,;:\-–]+$/, '').trim()
  if (comum < 2 || prefixo.length < 12) return { descricaoCategoria: '', itens }
  return {
    descricaoCategoria: maiuscula1(prefixo),
    itens: itens.map(i => {
      const palavras = textoDescricao(i).split(/\s+/).filter(Boolean)
      if (!palavras.length) return i
      const resto = palavras.slice(comum).join(' ').replace(/^[,;:\-–]+\s*/, '')
      return { ...i, [campoDescricao]: maiuscula1(resto) }
    }),
  }
}

const escMdCardapio = (valor) =>
  String(valor ?? '').replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>|#]/g, '\\$&')

export function montarMarkdownCardapio({ config = {}, grupos = [], empresa = {}, linkOnline = '' }) {
  const nome = config.nome_cardapio || empresa.nome || 'Cardápio'
  const mostrarDescricao = config.mostrar_descricao_itens !== false
  const blocos = grupos.map(grupo => {
    const { descricaoCategoria, itens } = separarDescricaoComum(grupo.itens || [], 'descricaoPdf')
    const linhas = [`## ${escMdCardapio(grupo.categoria)}`]
    if (mostrarDescricao && descricaoCategoria) linhas.push('', `_${escMdCardapio(descricaoCategoria)}_`)

    for (const item of itens) {
      const nomeItem = item.nomeCardapio || item.nome
      const peso = item.descricaoTipo || (config.mostrar_peso ? formatarPeso(item.peso) : '')
      const detalhes = [
        item.destaque ? '★ Mais pedido' : '',
        item.sobEncomenda ? 'Sob encomenda' : '',
      ].filter(Boolean)
      const complemento = [peso, ...detalhes].filter(Boolean).map(escMdCardapio).join(' · ')
      linhas.push('', `- **${escMdCardapio(nomeItem)}**${complemento ? ` _(${complemento})_` : ''} — ${R$(item.preco)}`)

      const descricao = item.descricaoPdf === item.descricaoTipo ? '' : item.descricaoPdf
      if (mostrarDescricao && descricao) linhas.push(`  ${escMdCardapio(descricao)}`)
    }

    return linhas.join('\n')
  })

  const instagram = normalizarInstagram(empresa.instagram)
  const contato = [empresa.contato_etiqueta || '', instagram ? `@${instagram}` : '']
    .filter(Boolean)
    .map(escMdCardapio)
  const rodape = linkOnline
    ? ['Peça também pelo cardápio online:', escMdCardapio(linkOnline), ...contato].filter(Boolean).join('\n\n')
    : [escMdCardapio(config.mensagem_rodape || ''), ...contato].filter(Boolean).join('\n\n')

  return [
    `# ${escMdCardapio(nome)}`,
    config.subtitulo ? `\n_${escMdCardapio(config.subtitulo)}_` : '',
    '',
    blocos.join('\n\n'),
    rodape ? `\n\n---\n\n${rodape}` : '',
    '',
  ].join('\n')
}

function renderCategoriaCompacta(grupo, mostrarPeso = false, mostrarDescricao = true) {
  const { descricaoCategoria, itens } = separarDescricaoComum(grupo.itens, 'descricaoPdf')
  // Cada categoria é um bloco que não se parte entre colunas (o título nunca fica sem os itens)
  return `
    <div class="cc-grupo">
      <div class="cc-categoria">${escHtml(grupo.categoria)}${mostrarDescricao && descricaoCategoria ? `<div class="cc-categoria-desc">${escHtml(descricaoCategoria)}</div>` : ''}</div>
      ${itens.map(i => renderItemCompacto(i, mostrarPeso, mostrarDescricao)).join('')}
    </div>`
}

/** Monta o documento HTML de UM painel (A5) do cardápio em PDF. */
function cardapioCompactoDocHtml({ config, grupos, empresa, linkOnline, comRodape = true, comTopo = true }) {
  const nome = config.nome_cardapio || empresa?.nome || 'Cardápio'
  const instaImpresso = normalizarInstagram(empresa?.instagram)
  const contato = [empresa?.contato_etiqueta || '', instaImpresso ? '@' + instaImpresso : ''].filter(Boolean).join(' · ')
  const svgQr = linkOnline ? gerarQrSvg(linkOnline, { cellSize: 4, margin: 1 }) : null
  // Mesma opção de Ajustes → Logotipo usada na capa dos cardápios: nome em texto junto do logo (ligado por padrão).
  const mostrarNomeLogo = empresa?.mostrar_nome_logo ?? true

  const rodape = svgQr
    ? `
    <div class="cc-rodape">
      <div class="cc-rodape-qr">${svgQr}</div>
      <div class="cc-rodape-texto">
        <div class="cc-rodape-titulo">Peça também pelo cardápio online</div>
        <div class="cc-rodape-link">${escHtml(String(linkOnline).replace(/^https?:\/\//, ''))}</div>
        ${contato ? `<div class="cc-rodape-link">${escHtml(contato)}</div>` : ''}
      </div>
    </div>`
    : `
    <div class="cc-rodape-simples">
      <div class="msg">${escHtml(config.mensagem_rodape || '')}</div>
      ${contato ? `<div class="contato">${escHtml(contato)}</div>` : ''}
    </div>`

  return `
  <div class="cardapio-compacto">
    ${CANTOS_HTML}
    ${comTopo ? `    <div class="cc-topo">
      <img class="cc-logo" src="${empresa?.logo || LOGO_PDF_PADRAO}" alt="${escHtml(nome)}">
      ${mostrarNomeLogo ? `<div class="cc-marca">${escHtml(nome)}</div>${FIO_ORNAMENTO_SVG}` : ''}
      ${config.subtitulo ? `<div class="cc-subtitulo">${escHtml(config.subtitulo)}</div>` : ''}
    </div>` : ''}
    <div class="cc-area">
      <div class="cc-itens">
        ${grupos.map(gr => renderCategoriaCompacta(gr, !!config?.mostrar_peso, config?.mostrar_descricao_itens !== false)).join('')}
      </div>
    </div>
    ${comRodape ? rodape : ''}
  </div>`
}

/** Corta a lista de categorias em duas metades: antes do item `ii` da categoria `gi`.
 * ii = 0 corta entre categorias; ii > 0 divide a categoria (a 2ª parte ganha "(cont.)"). */
function cortarGrupos(grupos, gi, ii) {
  const esq = grupos.slice(0, gi).map(g => ({ ...g }))
  const dir = []
  const g = grupos[gi]
  if (g) {
    if (ii > 0) {
      esq.push({ ...g, itens: g.itens.slice(0, ii) })
      dir.push({ ...g, itens: g.itens.slice(ii), categoria: `${g.categoria} (cont.)` })
    } else {
      dir.push({ ...g })
    }
  }
  for (let i = gi + 1; i < grupos.length; i++) dir.push({ ...grupos[i] })
  return [esq, dir]
}

/** Monta UMA metade da folha (painel A5, 148,5×210 mm) fora da tela, acha o melhor encaixe
 * (colunas/tamanho da letra) e, se pedido, captura a imagem. Devolve se coube inteira e com
 * que tamanho de letra (`u`, 1 = normal) — nada fica cortado sem a gente saber. */
async function montarPainelCompacto({ html2canvas, config, grupos, empresa, linkOnline, comRodape, comTopo, capturar }) {
  const wrapper = document.createElement('div')
  wrapper.style.position = 'fixed'
  wrapper.style.left = '-9999px'
  wrapper.style.top = '0'
  wrapper.innerHTML = `<style>${CSS_CARDAPIO_COMPACTO}</style>${cardapioCompactoDocHtml({ config, grupos, empresa, linkOnline, comRodape, comTopo })}`
  document.body.appendChild(wrapper)
  try {
    await garantirFontesCarregadas()
    await Promise.all([...wrapper.querySelectorAll('img')].map(img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())))

    const el = wrapper.querySelector('.cardapio-compacto')
    const itensEl = el.querySelector('.cc-itens')
    const areaEl = el.querySelector('.cc-area')
    // O painel tem altura fixa (210 mm). Estourou = passou da área útil (altura) ou o
    // navegador criou colunas extras à direita. O rodapé/QR nunca é cortado.
    const estourou = () => itensEl.scrollWidth > itensEl.clientWidth + 2
      || itensEl.offsetHeight > areaEl.clientHeight + 2
      || itensEl.scrollHeight > itensEl.clientHeight + 2
    const aplicar = (cols, u) => {
      el.style.setProperty('--cols', String(cols))
      el.style.setProperty('--u', String(u))
      el.dataset.estreito = cols === 1 ? '1' : ''
    }
    // Poucas categorias: ficam centralizadas no painel (1 só categoria = 1 coluna estreita no
    // meio). Mais itens: do mais bonito pro mais apertado — letras grandes e colunas equilibradas;
    // depois letras menores; depois enche coluna por coluna; por fim 3 colunas.
    const configs = grupos.length === 1
      ? [[1, 1, 0.7], [2, 1, 0.72], [3, 0.88, 0.5]]
      : [[2, 1, 0.72], [3, 0.88, 0.5]]
    let coube = false
    let uFinal = 0
    for (const [cols, uIni, uMin] of configs) {
      for (let u = uIni; u >= uMin - 1e-9 && !coube; u = Math.round((u - 0.03) * 100) / 100) {
        for (const modo of ['a', 'b', 'c']) {
          el.dataset.modo = modo
          aplicar(cols, u)
          if (!estourou()) { coube = true; uFinal = u; break }
        }
      }
      if (coube) break
    }

    let canvas = null
    if (capturar) {
      canvas = await html2canvas(el, {
        backgroundColor: '#ffffff',
        scale: 4, // 148,5 mm ≈ 561 px × 4 ≈ 2244 px de largura (~380 dpi)
        useCORS: true,
      })
    }
    return { coube, u: uFinal, canvas }
  } finally {
    document.body.removeChild(wrapper)
  }
}

// ── Geometria da folha na impressão ──────────────────────────────────────────
// A4 em paisagem. Impressoras não imprimem nos últimos ~3–5 mm da folha, e os ornamentos dos cantos
// ficam a 3 mm da borda — então o desenho é levemente reduzido (margem de segurança de 4 mm),
// centralizado: a dobra continua exatamente no meio da folha.
// A calibração de Ajustes (escala medida na folha de teste, que é em RETRATO) entra pela escala: no
// paisagem os eixos se trocam (o X do cardápio corresponde ao Y da folha de teste). O deslocamento
// (ox/oy) NÃO é aplicado: o sentido em que a impressora gira a folha em paisagem varia e não dá
// pra garantir. Mesma regra das etiquetas: posição desenhada = (posição desejada) / escala.
const A4_PAISAGEM = { w: 297, h: 210 }
const MARGEM_SEGURA_MM = 4
const n3 = (v) => Math.round(v * 1000) / 1000
function geometriaImpressaoCardapio(cal) {
  const escala = (v) => (Number.isFinite(v) && v > 0.5 && v < 2 ? v : 1)
  const sx = escala(cal?.sy) // eixo longo da folha de teste = X do cardápio em paisagem
  const sy = escala(cal?.sx)
  const fator = Math.min((A4_PAISAGEM.w - 2 * MARGEM_SEGURA_MM) / A4_PAISAGEM.w, (A4_PAISAGEM.h - 2 * MARGEM_SEGURA_MM) / A4_PAISAGEM.h)
  const w = (A4_PAISAGEM.w * fator) / sx
  const h = (A4_PAISAGEM.h * fator) / sy
  const x0 = ((A4_PAISAGEM.w - A4_PAISAGEM.w * fator) / 2) / sx
  const y0 = ((A4_PAISAGEM.h - A4_PAISAGEM.h * fator) / 2) / sy
  return { x0, y0, w, h, meio: x0 + w / 2 }
}

/**
 * Gera o PDF do cardápio: 1 folha A4 em paisagem (297×210 mm) pra dobrar ao meio. Cada metade é um
 * painel A5 — a esquerda leva o cabeçalho e as primeiras categorias; a direita, o resto e o QR code
 * do cardápio online. O ponto de corte é escolhido medindo as duas metades (a letra fica a maior
 * possível), preferindo cortar entre categorias; só divide uma categoria se for preciso.
 * Devolve { cabeu }: false só se nem na letra mínima coube tudo na folha.
 * `saida`: 'pdf' (Compartilhar/baixar) ou 'direta' (abre a impressão do Android). `cal` = calibração das etiquetas
 * pro mesmo caminho (só a escala entra; ver geometriaImpressaoCardapio).
 */
export async function gerarPdfCardapioCompacto({ config, grupos, empresa, linkOnline, saida = 'pdf', cal = null }) {
  const [html2canvas, jsPDF] = await Promise.all([getHtml2Canvas(), getJsPDF()])

  const medir = async (esq, dir) => {
    const [l, r] = [
      await montarPainelCompacto({ html2canvas, config, grupos: esq, empresa, linkOnline, comRodape: false, comTopo: true, capturar: false }),
      await montarPainelCompacto({ html2canvas, config, grupos: dir, empresa, linkOnline, comRodape: true, comTopo: false, capturar: false }),
    ]
    const sl = l.coube ? l.u : -1
    const sr = r.coube ? r.u : -1
    // "peso" aproximado de cada metade (categorias + itens; cabeçalho ≈ 4 itens, rodapé/QR ≈ 5)
    const peso = (gs) => gs.reduce((n, g) => n + 1.5 + g.itens.reduce((m, i) => m + 1 + (i.descricaoPdf ? 0.5 : 0), 0), 0)
    return { nota: Math.min(sl, sr), dif: Math.abs((peso(esq) + 4) - (peso(dir) + 5)) }
  }
  // Maior letra primeiro (em passos de 0,05, pra diferenças mínimas não decidirem); empate = metades equilibradas
  const melhor = (a, b) => {
    if (!a) return true
    const na = Math.round(a.nota * 20), nb = Math.round(b.nota * 20)
    return nb > na || (nb === na && b.dif < a.dif)
  }

  const total = grupos.reduce((n, g) => n + g.itens.length, 0)
  let escolhido = null
  if (total < 2) {
    escolhido = { esq: grupos, dir: [], nota: 1 }
  } else {
    // 1) cortes entre categorias (ou, com 1 só categoria, em cada item)
    const candidatos = []
    if (grupos.length === 1) {
      for (let ii = 1; ii < grupos[0].itens.length; ii++) candidatos.push([0, ii])
    } else {
      for (let gi = 1; gi < grupos.length; gi++) candidatos.push([gi, 0])
    }
    for (const [gi, ii] of candidatos) {
      const [esq, dir] = cortarGrupos(grupos, gi, ii)
      const m = await medir(esq, dir)
      if (melhor(escolhido, m)) escolhido = { ...m, esq, dir, gi, ii }
    }
    // 2) se a letra ficou pequena, tenta dividir uma das duas categorias vizinhas do melhor corte
    if (grupos.length > 1 && escolhido && escolhido.nota < 0.8) {
      for (const gj of [escolhido.gi - 1, escolhido.gi]) {
        const g = grupos[gj]
        if (!g) continue
        for (let ii = 1; ii < g.itens.length; ii++) {
          const [esq, dir] = cortarGrupos(grupos, gj, ii)
          const m = await medir(esq, dir)
          if (melhor(escolhido, m)) escolhido = { ...m, esq, dir, gi: gj, ii }
        }
      }
    }
  }

  const esq = await montarPainelCompacto({ html2canvas, config, grupos: escolhido.esq, empresa, linkOnline, comRodape: false, comTopo: true, capturar: true })
  const dir = await montarPainelCompacto({ html2canvas, config, grupos: escolhido.dir, empresa, linkOnline, comRodape: true, comTopo: false, capturar: true })

  const cabeu = !!(esq.coube && dir.coube)
  const geo = geometriaImpressaoCardapio(cal)
  const imgEsq = esq.canvas.toDataURL('image/jpeg', 0.97)
  const imgDir = dir.canvas.toDataURL('image/jpeg', 0.97)

  // Impressão direta: abre o diálogo de impressão do Android com a folha A4 em paisagem (mesmo
  // caminho das etiquetas). A folha é um SVG em milímetros: as duas metades + marquinhas da dobra.
  if (saida === 'direta') {
    const { abrirImpressao } = await import('./useEtiquetasPdf.js')
    const { x0, y0, w, h, meio } = geo
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${A4_PAISAGEM.w} ${A4_PAISAGEM.h}" width="${A4_PAISAGEM.w}mm" height="${A4_PAISAGEM.h}mm">`
      + `<rect width="${A4_PAISAGEM.w}" height="${A4_PAISAGEM.h}" fill="#fff"/>`
      + `<image href="${imgEsq}" xlink:href="${imgEsq}" x="${n3(x0)}" y="${n3(y0)}" width="${n3(w / 2)}" height="${n3(h)}" preserveAspectRatio="none"/>`
      + `<image href="${imgDir}" xlink:href="${imgDir}" x="${n3(meio)}" y="${n3(y0)}" width="${n3(w / 2)}" height="${n3(h)}" preserveAspectRatio="none"/>`
      + `<g stroke="#BEAAB0" stroke-width="0.2"><line x1="${n3(meio)}" y1="${n3(y0)}" x2="${n3(meio)}" y2="${n3(y0 + 3.5)}"/><line x1="${n3(meio)}" y1="${n3(y0 + h - 3.5)}" x2="${n3(meio)}" y2="${n3(y0 + h)}"/></g>`
      + `</svg>`
    await abrirImpressao([svg], A4_PAISAGEM)
    return { cabeu }
  }

  // PDF: no celular abre o Compartilhar (HP Smart, Drive, qualquer app que imprima); no computador, baixa.
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const { x0, y0, w, h, meio } = geo
  pdf.addImage(imgEsq, 'JPEG', x0, y0, w / 2, h)
  pdf.addImage(imgDir, 'JPEG', meio, y0, w / 2, h)
  // Marquinhas discretas da dobra (topo e base), pra dobrar certinho sem desenhar linha no cardápio
  pdf.setDrawColor(190, 170, 176)
  pdf.setLineWidth(0.2)
  pdf.line(meio, y0, meio, y0 + 3.5)
  pdf.line(meio, y0 + h - 3.5, meio, y0 + h)

  const nome = config.nome_cardapio || empresa?.nome || 'cardapio'
  const slug = nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  const { entregarPdf } = await import('./useEtiquetasPdf.js')
  const r = await entregarPdf(pdf.output('arraybuffer'), `${slug || 'cardapio'}-a4-dobrar`, 'Cardápio')
  return { cabeu, cancelado: !!r.cancelado }
}

function iconeOuFoto(item) {
  return item.foto
    ? `<img src="${item.foto}" alt="">`
    : (item.emoji || '🍫')
}

/** Selo/logotipo de marca no topo do cardápio: usa o logotipo personalizado
 * (enviado em Ajustes) quando existe, ou o logo padrão da ChocoBete (embutido no HTML,
 * assim o cardápio funciona sozinho, inclusive como arquivo anexado). */
function seloMarca(empresa) {
  const src = empresa?.logo || LOGO_SELO_PADRAO
  return `<img src="${src}" alt="${escHtml(empresa?.nome || 'ChocoBete')}" style="width:100%;height:100%;object-fit:contain;border-radius:50%;">`
}

/** Monta o texto do selo "Pedido mínimo" a partir de { valor, unidades } */
function labelMinimoCategoria(cfgMinimo) {
  if (!cfgMinimo) return ''
  const partes = []
  if (cfgMinimo.valor > 0) partes.push(R$(cfgMinimo.valor))
  if (cfgMinimo.unidades > 0) partes.push(`${cfgMinimo.unidades} un.`)
  return partes.join(' · ')
}

// ── Política de encomenda (antecedência / sinal) ───────────────────────────
// Vira uma caixa destacada no cardápio completo (PDF/tela cheia), uma linha
// curta no rodapé de cada foto do WhatsApp, e um "cartão" próprio no fim do
// álbum enviado — assim a regra chega ao cliente não importa qual formato
// ele acabe vendo ou reencaminhando.
function politicaLinhas(config, { incluirPrazo = true } = {}) {
  const linhas = []
  const dias = Number(config?.antecedencia_dias || 0)
  if (incluirPrazo && dias > 0) {
    linhas.push(`<i class="ic ic-calendar" aria-hidden="true"></i>Encomendas com <b>${dias} dia${dias === 1 ? '' : 's'} de antecedência</b>.`)
  }
  if (config?.sinal_ativo && config?.sinal_texto) {
    linhas.push(`<i class="ic ic-lock" aria-hidden="true"></i>${config.sinal_texto}`)
  }
  return linhas
}

async function getJsPDF() {
  if (window.jspdf?.jsPDF) return window.jspdf.jsPDF
  if (!navigator.onLine) throw new Error('Sem conexão para gerar o PDF.')
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
    script.onload = () => resolve(window.jspdf.jsPDF)
    script.onerror = () => reject(new Error('Não foi possível carregar o gerador de PDF.'))
    document.head.appendChild(script)
  })
}

// ── html2canvas sob demanda (mesmo padrão do pdfService.js) ──
async function getHtml2Canvas() {
  if (window.html2canvas) return window.html2canvas
  if (!navigator.onLine) throw new Error('Sem conexão para gerar a imagem.')
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
    script.onload = () => resolve(window.html2canvas)
    script.onerror = () => reject(new Error('Não foi possível carregar o gerador de imagem.'))
    document.head.appendChild(script)
  })
}

// Unificado com a identidade visual do resto do app (main.css): mesma dupla
// de fontes usada em todas as outras telas — Plus Jakarta Sans pro corpo,
// Caveat (manuscrita) pros títulos/destaques — em vez das serifadas
// Playfair Display / Cormorant Garamond que só o cardápio usava antes.
const GOOGLE_FONTS_URL = GOOGLE_FONTS_URL_CARDAPIO

// O CSS_CARDAPIO carrega essas fontes via @import — funciona bem na tela
// cheia/PDF (que tem tempo de sobra pra carregar antes da pessoa olhar), mas
// na captura de imagem (html2canvas) a fonte às vezes ainda não tinha
// terminado de carregar na hora da "foto", saindo com uma fonte substituta
// mal ajustada — o que deixava o texto espremido/ilegível. Injetando essas
// fontes como um <link> de verdade (não só @import dentro de um <style>
// criado na hora) e esperando o carregamento de cada uma explicitamente,
// garantimos que a captura sempre espera a fonte certa estar pronta. Como
// isso já é chamado assim que a aba Cardápio abre, na hora de compartilhar
// a fonte normalmente já está em cache — a espera fica quase instantânea.
let fontesPromise = null
export function garantirFontesCarregadas() {
  if (fontesPromise) return fontesPromise
  fontesPromise = new Promise((resolve) => {
    let link = document.querySelector(`link[href="${GOOGLE_FONTS_URL}"]`)
    if (!link) {
      link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = GOOGLE_FONTS_URL
      link.onload = () => resolve()
      link.onerror = () => resolve() // não trava a geração se a fonte falhar — usa fallback
      document.head.appendChild(link)
    } else {
      resolve()
    }
  }).then(async () => {
    try {
      await Promise.all([
        document.fonts.load('700 30pt "Gelasio"'),
        document.fonts.load('italic 700 30pt "Cormorant Garamond"'),
        document.fonts.load('700 30pt "Caveat"'),
        document.fonts.load('600 15pt "Caveat"'),
        document.fonts.load('700 12pt "Plus Jakarta Sans"'),
        document.fonts.load('800 12pt "Plus Jakarta Sans"'),
      ])
      await document.fonts.ready
    } catch { /* segue mesmo assim — melhor uma imagem com fonte de fallback do que travar */ }
  })
  return fontesPromise
}

// ── Cardápio interativo (cliente monta o próprio pedido) ──────────────────
// Gera um único arquivo .html autossuficiente (sem servidor, sem login, sem
// dependência de rede pra funcionar) com um "carrinho": o cliente ajusta as
// quantidades e, ao tocar em enviar, o próprio navegador dele monta a
// mensagem e abre o WhatsApp dele já endereçado pro número da loja — o
// pedido chega como uma mensagem normal, exatamente como se o cliente
// tivesse digitado na mão.

function apenasDigitos(v) {
  return String(v || '').replace(/\D/g, '')
}

/** Tenta extrair um telefone (a maior sequência de dígitos) de um texto livre —
 *  usado pra reaproveitar o contato que já existe (ex: nas etiquetas) sem
 *  pedir a mesma informação de novo. */
export function extrairTelefoneDeTexto(texto) {
  const digitos = String(texto || '').replace(/\D/g, '')
  return digitos.length >= 10 && digitos.length <= 13 ? digitos : ''
}

/** Normaliza o número pro formato exigido pelo link do WhatsApp (com DDI 55) */
export function numeroWhatsAppFormatado(bruto) {
  const digitos = apenasDigitos(bruto)
  if (!digitos) return ''
  return digitos.startsWith('55') && digitos.length >= 12 ? digitos : '55' + digitos
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

const CSS_PEDIDO = `
  :root {
    /* Unificado com as variáveis do design system do app (main.css) — mesmos
       tons de marrom/dourado usados em todas as outras telas. --terracota é
       o preenchimento sólido dos botões (mesmo marrom escuro do CTA
       principal do app, ex. "Enviar cardápio"); --terracota-escuro é o
       acento pra texto (preço, legendas) — mais marrom que dourado, pra não
       pesar a tela inteira pro amarelo. */
    --terracota: #5f2d2f;
    --terracota-escuro: #5f2d2f;
    --terracota-claro: #e39bad;
    --terracota-desc: #6b6068;
    --creme: #fdf7f4;
    --creme-fundo: #fdeef2;
    --marrom: #3a2a2e;
    --marrom-suave: #2a1c20;
    --marrom-medio: #5f2d2f;
    --borda: #f3dde1;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body { background: #fdf7f4; color: var(--marrom); font-family: 'Plus Jakarta Sans', sans-serif; -webkit-font-smoothing: antialiased; }
  body { padding-bottom: 140px; }
  /* ── Capa: faixa de chocolate com a marca centralizada, filete dourado embaixo ── */
  .ip-capa { 
    display: flex; flex-direction: row; align-items: center; justify-content: flex-start; gap: 14px; text-align: left;
    padding: max(20px, env(safe-area-inset-top)) 20px 22px;
    background: radial-gradient(120% 170% at 0% 0%, #7d3f42 0%, #5f2d2f 55%, #3f1c1e 100%);
    border-bottom: none; border-radius: 0 0 28px 28px; box-shadow: 0 10px 28px rgba(63,28,30,.20);
   }
  .ip-capa .selo { width: 60px; height: 60px; flex-shrink: 0; border-radius: 50%; border: 2px solid rgba(244,169,189,.85); display: flex; align-items: center; justify-content: center; font-size: 28px; background: rgba(255,255,255,.08); overflow: hidden; }
  .ip-capa-texto { min-width: 0; flex: 1; text-align: left; }
  /* Ornamento (linha com losango no meio). Com o nome visível ele vem do .marca::after (tema);
     com o nome oculto (logo que já traz o nome) o .marca some, então o ornamento é um elemento próprio. */
  .ip-capa-orn { width: 120px; height: 10px; margin: 6px auto 10px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='10' viewBox='0 0 120 10'%3E%3Cpath d='M0 5H46M74 5H120' stroke='%23f4a9bd' stroke-width='1'/%3E%3Cpath d='M60 .5L64.5 5 60 9.5 55.5 5z' fill='%23f4a9bd'/%3E%3C/svg%3E") center / 120px 10px no-repeat; }
  .ip-capa .marca { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 21px; line-height: 1.15; color: #fff; text-transform: uppercase; letter-spacing: .05em; overflow-wrap: anywhere; }
  .ip-capa-insta { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 5px 12px; border-radius: 999px; background: rgba(255,255,255,.14); color: #fff; font-size: 12.5px; font-weight: 700; text-decoration: none; letter-spacing: normal; }
  .ip-capa .subtitulo { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 11px; color: #f4a9bd; text-transform: uppercase; letter-spacing: .16em; margin-top: 5px; line-height: 1.4; }

  /* ── Seção da categoria: banner com a imagem + título por cima, e os itens
     logo abaixo no mesmo cartão (estrutura de cardápio digital). O banner é o
     botão que abre/fecha a lista. ── */
  .categoria-bloco { 
    margin: 0 14px 14px; background: #fff; border-radius: 22px; overflow: hidden;
    border: 1px solid var(--borda); box-shadow: 0 6px 20px rgba(95,45,47,.07);
   }
  .ip-cat-nav + .categoria-bloco, .ip-capa + .categoria-bloco { margin-top: 16px; }
  .categoria-titulo { 
    position: relative; display: flex; align-items: flex-end; width: 100%; min-height: 84px; padding: 0; border: none; cursor: pointer;
    text-align: left; background: #5f2d2f; overflow: hidden; color: #fff;
   }
  .categoria-capa-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
  .categoria-capa-fundo { 
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; padding-right: 64px;
    background: linear-gradient(135deg, #7d3f42 0%, #5f2d2f 60%, #3f1c1e 100%);
    font-size: 44px; opacity: .95;
   }
  .categoria-capa-fundo span { opacity: .28; filter: grayscale(.2); }
  .categoria-capa-veu { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(32,15,16,.88) 0%, rgba(32,15,16,.60) 55%, rgba(32,15,16,.28) 100%); }
  .categoria-capa-info { 
    position: relative; z-index: 1; padding: 14px 60px 14px 16px;
    display: flex; flex-direction: column; align-items: flex-start; gap: 8px;
   }
  .categoria-titulo-texto { 
    font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 19px; line-height: 1.1;
    text-transform: uppercase; letter-spacing: .05em; color: #fff; text-shadow: 0 2px 8px rgba(0,0,0,.45);
   }
  .categoria-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
  .categoria-contagem { 
    font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 12px; color: #fff;
    background: rgba(255,255,255,.18); border: 1px solid rgba(255,255,255,.32); border-radius: 999px; padding: 2px 10px; flex-shrink: 0;
   }
  .categoria-selecionados { 
    display: none; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 12px; color: #5f2d2f;
    background: #f4a9bd; border-radius: 999px; padding: 2px 10px; flex-shrink: 0;
   }
  .categoria-chevron { 
    position: absolute; right: 14px; top: 50%; margin-top: -16px; width: 32px; height: 32px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; font-size: 14px; color: #fff;
    background: rgba(255,255,255,.2); border: 1px solid rgba(255,255,255,.4); transition: transform .2s ease; flex-shrink: 0;
   }
  .categoria-bloco.aberta .categoria-chevron { transform: rotate(180deg); }
  .categoria-itens { display: none; padding: 2px 0 6px; }
  .categoria-bloco.aberta .categoria-itens { display: block; }

  .ip-cat-nav { 
    position: sticky; top: 0; z-index: 15; display: flex; gap: 8px; overflow-x: auto;
    padding: 12px 16px; background: rgba(253,247,244,.94); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
    border-bottom: 1px solid rgba(238,223,220,.9); -webkit-overflow-scrolling: touch; scrollbar-width: none;
   }
  .ip-cat-nav::-webkit-scrollbar { display: none; }
  /* Centraliza quando cabe; se não couber, continua rolando desde o primeiro */
  .ip-cat-nav > :first-child { margin-left: auto; }
  .ip-cat-nav > :last-child { margin-right: auto; }
  .ip-cat-chip { 
    flex-shrink: 0; display: inline-flex; align-items: center; min-height: 40px; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 14px;
    color: var(--marrom); background: #fff; border: 1.5px solid var(--borda); border-radius: 999px;
    padding: 0 16px; white-space: nowrap; transition: background .15s ease, color .15s ease;
   }
  .ip-cat-chip.ativo { background: var(--terracota); color: #fff; border-color: var(--terracota); }
  .categoria-selo-minimo {
    display: inline-block; font-family: 'Plus Jakarta Sans', sans-serif; text-transform: none;
    letter-spacing: normal; font-weight: 700; font-size: 10pt; color: #fff;
    background: var(--terracota); border-radius: 999px; padding: 2px 10px;
    width: fit-content; flex-shrink: 0;
  }
  /* Selos ao lado do nome do item — "Mais pedido" (destaque escolhido pela
     loja) e "Sob encomenda" (item sem entrega na hora, precisa de prazo).
     Cores diferentes de propósito: destaque é neutro/informativo, sob
     encomenda usa o dourado de alerta pra chamar atenção antes da pessoa
     adicionar ao pedido achando que é retirada imediata. */
  .item-selo-destaque, .item-selo-encomenda {
    display: inline-flex; align-items: center; gap: 3px; font-family: 'Plus Jakarta Sans', sans-serif; text-transform: none;
    letter-spacing: normal; font-weight: 700; font-size: 8.5pt; border-radius: 999px;
    padding: 1px 9px; vertical-align: middle; margin-left: 4px;
  }
  .item-selo-destaque {
    background: linear-gradient(135deg, #f4a9bd, #d46484); color: #fff; border: none;
    box-shadow: 0 1px 3px rgba(168,62,94,.35);
  }
  .item-selo-encomenda { background: #fdf0d5; color: #8a5a00; border: 1px solid #e8c179; }
  .categoria-titulo .categoria-selo-minimo { background: rgba(255,255,255,.18); border: 1px solid rgba(255,255,255,.35); color: #fff; font-size: 12px; padding: 2px 10px; }
  .categoria-titulo .categoria-preco-unico { background: #f4a9bd; border: none; color: #5f2d2f; font-size: 12px; font-weight: 800; padding: 2px 10px; }

  /* ── Item: card branco sobre o fundo creme. Avatar fica no topo, alinhado
     com a primeira linha do corpo. Dentro do corpo: nome sozinho (livre pra
     quebrar linha em nomes longos, sem disputar espaço com mais nada),
     descrição opcional embaixo, e por último preço + contador juntos na
     mesma linha — ficam próximos um do outro, sem vão vazio, mas sem
     espremer o nome. ── */
  .ip-item { background: transparent; border-radius: 0; padding: 14px 16px; margin: 0; border-bottom: 1px solid #f8eeec; }
  .ip-item:last-child { border-bottom: none; }
  .ip-item-topo { display: flex; align-items: flex-start; gap: 12px; }
  .ip-item-avatar { width: 52px; height: 52px; border-radius: 50%; flex-shrink: 0; background: var(--creme-fundo); display: flex; align-items: center; justify-content: center; font-size: 22px; }
  .ip-item-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; display: block; }
  .ip-item-avatar--foto { cursor: pointer; position: relative; border: 0; padding: 0; }
  .ip-item-avatar--foto::after {
    content: '⤢ Ver foto'; position: absolute; right: 4px; bottom: 4px; width: auto; height: 20px; padding: 0 6px;
    border-radius: 999px; background: var(--terracota); color: #fff; font-size: 9px; font-weight: 700; white-space: nowrap;
    display: flex; align-items: center; justify-content: center; border: 2px solid #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,.3); line-height: 1;
  }
  .ip-item-avatar--foto:active { opacity: .85; }
  .ip-item-avatar--foto:focus-visible { outline: 3px solid var(--terracota-claro); outline-offset: 3px; }
  .ip-item-corpo { flex: 1; min-width: 0; }
  .ip-item-linha1 { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px; }
  .ip-item-nome { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 13pt; color: var(--marrom); }
  .ip-item-desc {
    font-size: 10pt; color: var(--terracota-desc); font-style: normal; margin-top: 3px; line-height: 1.4;
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; overflow: hidden;
  }
  .ip-item-desc.expandido { -webkit-line-clamp: 1; overflow: hidden; }
  .ip-item-ler-mais { display: none; font-size: 10pt; font-weight: 600; color: var(--terracota); margin-top: 2px; cursor: pointer; }
  .ip-item-preco-linha { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; }
  .ip-item-preco { font-weight: 800; font-size: 12pt; color: var(--terracota-escuro); white-space: nowrap; }

  .ip-qtd { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .ip-qtd-btn { 
    width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--terracota-claro);
    background: transparent; color: var(--terracota); font-size: 19px; font-weight: 700; line-height: 1;
    flex-shrink: 0; touch-action: manipulation;
   }
  .ip-qtd-btn:active { background: var(--creme-fundo); }
  .ip-qtd-btn:last-child { background: var(--terracota); border-color: var(--terracota); color: #fff; }
  .ip-qtd-btn:last-child:active { background: #3f1c1e; }
  /* Campo de quantidade: input de verdade (não span) — toca e já pode
     digitar o número direto, sem precisar ficar batendo no + várias vezes.
     -moz-appearance/-webkit-appearance somem com as setinhas nativas de
     number, e o font-size 16px evita o zoom automático do Safari ao focar. */
  .ip-qtd-valor { 
    width: 36px; height: 36px; min-width: 36px; text-align: center; font-weight: 800; font-size: 16px;
    color: var(--marrom); border: 1.5px solid transparent; border-radius: 10px; background: transparent;
    font-family: 'Plus Jakarta Sans', sans-serif; padding: 0; -moz-appearance: textfield; appearance: textfield;
   }
  .ip-qtd-valor::-webkit-outer-spin-button, .ip-qtd-valor::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .ip-qtd-valor:focus { outline: none; border-color: var(--terracota); background: var(--creme-fundo); }
  /* Quantidade 0: só um botão "+ Adicionar". O contador − N + aparece depois
     da primeira adição (classe .tem-qtd, ver sincronizarQtdUI). */
  .ip-qtd-add-txt { display: none; font-size: 14px; font-weight: 700; margin-left: 4px; }
  .ip-qtd:not(.tem-qtd) .ip-qtd-btn:first-child,
  .ip-qtd:not(.tem-qtd) .ip-qtd-valor { display: none; }
  .ip-qtd:not(.tem-qtd) .ip-qtd-btn:last-child { width: auto; height: 40px; padding: 0 16px; border-radius: 999px; font-size: 16px; }
  .ip-qtd:not(.tem-qtd) .ip-qtd-add-txt { display: inline; }

  /* Categoria com preço único: preço no título + linhas compactas por sabor. */
  .categoria-preco-unico {
    font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 10pt; color: var(--terracota-escuro);
    background: var(--creme-fundo); border: 1px solid var(--terracota-claro); border-radius: 999px;
    padding: 2px 10px; flex-shrink: 0;
  }
  .ip-item--compacto { padding: 13px 16px; margin: 0; }
  .ip-item--compacto .ip-item-topo { align-items: flex-start; gap: 12px; }
  .ip-item--compacto .ip-item-avatar { width: 64px; height: 64px; border-radius: 15px; font-size: 23px; }
  .ip-item--compacto .ip-item-avatar img { border-radius: 12px; }
  .ip-item--compacto .ip-item-corpo { display: flex; flex: 1; min-width: 0; flex-direction: column; align-items: stretch; gap: 8px; }
  .ip-item--compacto .ip-item-info { flex: 1; min-width: 0; }
  .ip-item--compacto .ip-item-linha1 { align-items: flex-start; gap: 8px; }
  .ip-item--compacto .ip-item-nome { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; font-size: 12pt; font-weight: 700; line-height: 1.3; }
  .ip-item--compacto .ip-item-pontos { display: none; }
  .ip-item--compacto.tem-desc .ip-item-info { cursor: pointer; }
  .ip-item--compacto.tem-desc .ip-item-nome::before { content: '▾ '; font-size: 10px; color: var(--terracota-claro); }
  .ip-item--compacto.tem-desc.desc-aberta .ip-item-nome::before { content: '▴ '; }
  .ip-item--compacto .ip-item-meta { display: flex; flex-wrap: wrap; gap: 4px 8px; margin-top: 4px; font-size: 9.5pt; color: var(--terracota-desc); line-height: 1.4; }
  .ip-item--compacto .ip-item-preco { flex-shrink: 0; white-space: nowrap; font-weight: 800; color: var(--terracota-escuro); font-size: 11.5pt; }
  .ip-item--compacto .ip-qtd { align-self: flex-end; }
  .ip-item--compacto .ip-item-encomenda { font-weight: 500; }
  .ip-item--compacto .item-selo-destaque {
    background: none; box-shadow: none; border: none; padding: 0; margin-left: 5px;
    color: #d46484; font-size: 12pt; line-height: 1;
  }
  .ip-item--compacto .ip-item-desc {
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
    margin-top: 4px; color: var(--terracota-desc); font-size: 9.5pt; line-height: 1.4; white-space: normal; overflow-wrap: anywhere;
  }
  .ip-item--compacto.desc-aberta .ip-item-desc { display: block; overflow: visible; }

  .ip-politica { margin: 8px 14px 0; border: 1px solid var(--borda); border-radius: 20px; padding: 16px; background: #fff; box-shadow: 0 6px 20px rgba(95,45,47,.06); }
  .ip-politica--alerta { border-color: #c0463a; background: #fbe7e3; }
  .ip-politica-titulo { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 14px; color: var(--terracota-escuro); text-transform: none; letter-spacing: 0; margin-bottom: 8px; }
  .ip-politica--alerta .ip-politica-titulo { color: #a5372c; }
  .ip-politica-linha { font-size: 10.5pt; color: var(--marrom-medio); line-height: 1.55; margin-top: 6px; }
  .ip-politica-linha:first-of-type { margin-top: 0; }
  .ip-politica-linha b { color: var(--marrom); }

  .ip-barra { 
    position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); z-index: 20;
    background: #fff; border: 1px solid var(--borda); border-radius: 24px; box-shadow: 0 12px 32px rgba(63,28,30,.20);
    padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
   }
  .ip-barra-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .ip-aviso-minimo { font-size: 12.5px; line-height: 1.4; color: #a5372c; background: #fbe7e3; border: 1px solid #eab7ac; border-radius: 12px; padding: 8px 12px; }
  .ip-aviso-minimo b { color: #8f2c22; }
  .ip-barra-info { font-size: 13.5px; font-weight: 600; color: var(--marrom-medio); line-height: 1.25; }
  .ip-barra-info strong { display: block; font-size: 20px; color: var(--terracota-escuro); font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; }
  .ip-btn-enviar { flex-shrink: 0; background: var(--terracota); color: #fff; font-weight: 800; font-size: 16px; border: none; border-radius: 16px; padding: 14px 22px; }
  .ip-btn-enviar:disabled { opacity: .4; }

  .ip-modal-overlay {
    position: fixed; inset: 0; background: rgba(95,45,47,.45); z-index: 200;
    display: flex; align-items: flex-end; justify-content: center;
  }
  .ip-modal-card { 
    width: 100%; max-width: 480px; max-height: 86vh; overflow-y: auto;
    background: #fffbfa; border: 1px solid var(--borda); border-bottom: none;
    border-radius: 26px 26px 0 0; padding: 14px 18px calc(18px + env(safe-area-inset-bottom));
   }
  .ip-modal-card::before { content: ''; display: block; width: 44px; height: 4px; border-radius: 2px; background: #eedfdc; margin: 0 auto 16px; }
  .ip-modal-titulo { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 21px; line-height: 1.2; color: var(--marrom-suave); text-align: center; margin-bottom: 16px; }

  /* ── Lightbox da foto do item: toque no avatar (marcado com o selo ⤢)
       abre a foto ampliada, centralizada, com nome e preço embaixo — pra
       dar pra ver detalhe de verdade, sem depender do avatar minúsculo. ── */
  .ip-foto-overlay {
    position: fixed; inset: 0; background: rgba(32,15,16,.82); z-index: 300;
    display: flex; align-items: center; justify-content: center; padding: 22px;
  }
  .ip-foto-card {
    position: relative; width: 100%; max-width: 420px; max-height: calc(100vh - 44px); max-height: calc(100dvh - 44px); overflow-y: auto;
    background: var(--creme); border-radius: 16px; overflow-x: hidden;
  }
  .ip-foto-imagem { position: relative; }
  .ip-foto-emoji { align-items: center; justify-content: center; aspect-ratio: 16 / 10; font-size: 96px; line-height: 1; background: linear-gradient(145deg, #fdeef2 0%, #fbdbe3 100%); }
  .ip-foto-card img { width: 100%; aspect-ratio: 1 / 1; max-height: 58vh; max-height: 58dvh; object-fit: cover; display: block; }
  .ip-foto-fechar {
    position: absolute; top: 10px; right: 10px; z-index: 1; width: 32px; height: 32px;
    border-radius: 50%; border: none; background: rgba(0,0,0,.45); color: #fff; font-size: 15px;
    display: flex; align-items: center; justify-content: center;
  }
  .ip-foto-legenda { padding: 14px 18px calc(14px + env(safe-area-inset-bottom)); text-align: center; }
  .ip-foto-nome { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 14pt; line-height: 1.3; color: var(--marrom); overflow-wrap: anywhere; }
  .ip-foto-desc { margin-top: 6px; font-size: 11pt; line-height: 1.45; color: var(--marrom-medio); white-space: normal; overflow-wrap: anywhere; }
  .ip-foto-preco { font-weight: 800; font-size: 12pt; color: var(--terracota-escuro); margin-top: 4px; }
  .ip-foto-tags { position: absolute; left: 12px; right: 12px; bottom: 12px; display: flex; flex-wrap: wrap; gap: 6px; pointer-events: none; }
  .ip-foto-tag { display: none; border: 1px solid rgba(255,255,255,.82); border-radius: 999px; padding: 6px 10px; background: rgba(255,251,250,.94); box-shadow: 0 2px 8px rgba(48,22,23,.18); backdrop-filter: blur(6px); color: var(--marrom); font-size: 10.5pt; line-height: 1; font-weight: 700; }
  .ip-foto-tag--peso { color: var(--marrom); }
  .ip-foto-tag--destaque { background: rgba(251,219,227,.96); color: #8c2f4c; }
  .ip-foto-tag--encomenda { background: rgba(253,240,213,.96); color: #8a5a00; }
  .ip-modal-itens { border-top: 1px solid var(--borda); }
  .ip-modal-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 14.5px; color: var(--marrom); padding: 9px 0; border-bottom: 1px dashed var(--borda); }
  .ip-modal-total { display: flex; align-items: baseline; justify-content: space-between; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--borda); }
  .ip-modal-total span { font-size: 15px; font-weight: 700; color: var(--marrom-medio); text-transform: none; letter-spacing: 0; }
  .ip-modal-total strong { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 19pt; color: var(--terracota-escuro); }
  .ip-modal-politica { margin-top: 14px; font-size: 11.5pt; color: var(--marrom-medio); line-height: 1.55; white-space: pre-line; background: var(--creme-fundo); border: 1px solid var(--terracota-claro); border-radius: 14px; padding: 10px 12px; }
  .ip-modal-acoes { display: flex; gap: 10px; margin-top: 18px; }
  .ip-modal-btn { flex: 1; border-radius: 16px; padding: 15px 14px; font-weight: 800; font-size: 15px; }
  .ip-modal-btn--voltar { background: transparent; border: 1px solid var(--terracota-claro); color: var(--terracota); }
  .ip-modal-btn--confirmar { background: var(--terracota); border: none; color: #fff; }
  /* Botão que realmente abre o WhatsApp: verde, pra ficar óbvio o que acontece ao tocar. */
  .ip-modal-btn--whatsapp { background: #178a45; flex: 1.5; white-space: nowrap; }
  .ip-modal-btn--whatsapp:active { background: #0f6e36; }

  .ip-modal-pix { margin-top: 16px; background: #fff; border: 1.5px solid var(--borda); border-radius: 18px; padding: 16px; }
  .ip-modal-pix-titulo { font-size: 12.5px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; color: var(--terracota-escuro); display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
  .ip-modal-pix-linha { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  .ip-modal-pix-linha span { font-size: 13.5px; color: var(--marrom); }
  .ip-modal-pix-linha strong { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 16pt; color: var(--terracota-escuro); }
  .ip-modal-pix-restante { font-size: 13px; color: var(--marrom-medio); margin-top: 4px; }
  .ip-modal-pix-restante b { color: var(--marrom); }
  .ip-modal-pix-codigo {
    width: 100%; margin-top: 10px; resize: none; height: 62px; font-size: 11px; line-height: 1.4;
    font-family: monospace; color: var(--marrom-medio); background: #fff; border: 1px dashed var(--terracota-claro);
    border-radius: 8px; padding: 8px; word-break: break-all;
  }
  .ip-modal-btn--pix { width: 100%; margin-top: 8px; background: #fff; border: 1.5px solid var(--terracota); color: var(--terracota); }
  .ip-modal-btn--pix.copiado { background: var(--terracota); color: #fff; border-color: var(--terracota); }
  .ip-modal-pix-conta { font-size: 13px; color: var(--marrom); margin-top: 6px; }
  .ip-modal-pix-conta b { color: var(--terracota-escuro); }
  .ip-modal-pix-dica { font-size: 11px; color: var(--terracota-desc); margin-top: 8px; text-align: center; }
  .ip-modal-pix-qr {
    display: flex; justify-content: center; align-items: center; margin-top: 10px;
    background: #fff; border: 1px solid var(--terracota-claro); border-radius: 8px; padding: 12px;
  }
  .ip-modal-pix-qr svg { width: 180px; height: 180px; }
  .ip-modal-pix-qr-legenda { font-size: 11px; color: var(--terracota-desc); text-align: center; margin-top: 4px; }

  .ip-modal-cliente { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
  .ip-modal-cliente-hint { font-size: 12px; color: var(--marrom-medio); background: var(--creme-fundo); border-radius: 8px; padding: 8px 10px; }
  .ip-modal-cliente-hint--obrigatorio { color: var(--terracota-escuro); background: var(--creme-fundo); border: 1px solid var(--terracota-claro); font-weight: 600; }
  .ip-modal-cliente-campo { display: flex; flex-direction: column; gap: 4px; }
  .ip-modal-entrega { margin: 14px 0 4px; background: var(--creme-fundo); border: 1.5px dashed var(--terracota-claro); border-radius: 14px; padding: 12px 14px; }
  .ip-modal-entrega-check { display: flex; align-items: center; gap: 10px; font-size: 14.5px; font-weight: 700; color: var(--marrom); cursor: pointer; user-select: none; }
  .ip-modal-entrega-check input[type="checkbox"] { width: 21px; height: 21px; accent-color: var(--terracota); cursor: pointer; flex-shrink: 0; }
  .ip-modal-cliente-campo span { font-size: 12.5px; font-weight: 700; color: var(--marrom-medio); text-transform: none; letter-spacing: 0; }
  .ip-modal-cliente-campo input {
    background: #fff; border: 1.5px solid var(--borda); border-radius: 12px;
    padding: 13px 14px; font-size: 16px; color: var(--marrom); font-family: 'Plus Jakarta Sans', sans-serif;
  }
  .ip-modal-cliente-campo input::placeholder { color: #b89497; }

  .ip-modal-sucesso { display: none; flex-direction: column; align-items: center; text-align: center; padding: 36px 12px; }
  .ip-modal-sucesso-check { font-size: 42px; margin-bottom: 10px; }
  .ip-modal-sucesso-texto { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 22px; color: var(--marrom-suave); font-weight: 800; }
  .ip-modal-sucesso-sub { font-size: 14px; color: var(--marrom-medio); margin-top: 6px; line-height: 1.4; }
  .ip-modal-instrucao { display: none; flex-direction: column; align-items: center; text-align: center; padding: 20px 6px 4px; }
  .ip-modal-instrucao-seta { font-size: 58px; line-height: 1; animation: cbApontarSeta 1.1s ease-in-out infinite; }
  @keyframes cbApontarSeta { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(10px); } }
  .ip-modal-instrucao-titulo { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 22px; color: var(--marrom-suave); font-weight: 800; margin-top: 4px; line-height: 1.2; }
  .ip-modal-instrucao-texto { font-size: 14.5px; color: var(--marrom); margin-top: 8px; line-height: 1.55; }
  .ip-modal-instrucao-destaque { display: inline-block; background: #25D366; color: #fff; font-weight: 800; padding: 10px 18px; border-radius: 999px; margin-top: 14px; font-size: 14.5px; }
  .ip-modal-instrucao-acoes { display: flex; gap: 10px; margin-top: 22px; width: 100%; }
  .ip-checagem-banner { display: none; position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 9999; background: #fff; border: 1.5px solid var(--terracota); border-radius: 16px; padding: 16px; box-shadow: 0 8px 24px rgba(0,0,0,.2); }
  .ip-checagem-texto { font-size: 14.5px; color: var(--marrom); font-weight: 700; margin-bottom: 12px; text-align: center; }
  .ip-checagem-acoes { display: flex; gap: 10px; }
  .ip-checagem-btn { flex: 1; border-radius: 999px; padding: 12px; font-weight: 700; font-size: 14px; border: none; }
  .ip-checagem-btn--sim { background: var(--terracota); color: #fff; }
  .ip-checagem-btn--nao { background: #fff; border: 1.5px solid var(--terracota); color: var(--terracota); }

  /* ── Fluxo "Como você vai receber?" (retirada/entrega) — só existe no
       cardápio Dia a dia, cliente final. Cada etapa é um bloco dentro do
       mesmo modal; só uma fica visível por vez. ── */
  .ip-opcoes { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
  .ip-opcao { 
    display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left;
    width: 100%; background: #fff; border: 1.5px solid var(--borda); border-radius: 18px; padding: 16px 18px;
   }
  .ip-opcao:active { background: var(--creme-fundo); border-color: var(--terracota); }
  .ip-opcao-titulo { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 16px; color: var(--marrom); }
  .ip-opcao-desc { font-size: 13px; color: var(--terracota-desc); }

  .ip-endereco-form { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
  .ip-endereco-erro { font-size: 12.5px; color: #a5372c; background: #fbe7e3; border: 1px solid #eab7ac; border-radius: 8px; padding: 8px 10px; margin-top: 10px; }
  .ip-modal-cliente-campo input.ip-input-erro { border-color: #c0463a; background: #fbe7e3; }

  .ip-modal-total--sub { margin-top: 6px; padding-top: 0; border-top: none; }
  .ip-modal-total--sub span { font-size: 13px; }
  .ip-modal-total--sub strong { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 14pt; color: var(--marrom); }

  .ip-revisao-resumo { margin-top: 16px; display: flex; flex-direction: column; border-top: 1px solid var(--borda); }
  .ip-revisao-linha {
    display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%;
    background: none; border: none; border-bottom: 1px dashed var(--borda); padding: 11px 0; text-align: left;
  }
  .ip-revisao-linha--estatico { cursor: default; }
  .ip-revisao-linha-label { font-size: 11px; color: var(--terracota-desc); text-transform: uppercase; letter-spacing: .4px; flex-shrink: 0; }
  .ip-revisao-linha-valor { font-size: 13.5px; color: var(--marrom); font-weight: 600; flex: 1; text-align: right; margin: 0 8px; }
  .ip-revisao-linha-trocar { font-size: 11px; color: var(--terracota); font-weight: 700; flex-shrink: 0; }

  .ip-modal-pagamento-posterior {
    margin-top: 16px; background: var(--creme-fundo); border: 1.5px solid var(--terracota-claro);
    border-radius: 12px; padding: 14px; text-align: center;
  }
  .ip-modal-pagamento-posterior .ip-modal-pix-titulo { justify-content: center; margin-bottom: 4px; }
  .ip-modal-pagamento-posterior-sub { font-size: 12.5px; color: var(--terracota-desc); }


  ${TEMA_ATELIER_CSS}
`

/**
 * Dados do Pix (chave, nome do recebedor, cidade) exatamente como a página os usa. O app manda
 * isto para o servidor ao publicar, e é o servidor quem gera o código Pix com o valor certo.
 */
export function dadosPixDoCardapio({ config, empresa }) {
  const nome = config?.nome_cardapio || empresa?.nome || 'Cardápio'
  return {
    chave: resolverChavePix(empresa || {}),
    nome: limparTextoPix(nome, 25, 'LOJA'),
    cidade: limparTextoPix(empresa?.municipio, 15, 'BRASIL'),
  }
}

/**
 * Gera o HTML autossuficiente do cardápio interativo: o cliente ajusta as
 * quantidades e o botão "Enviar pedido" abre o WhatsApp dele com a mensagem
 * já pronta, endereçada pro número da loja (empresa.whatsapp_pedidos).
 * Nada disso depende de internet, servidor ou conta — só do WhatsApp já
 * instalado no celular de quem for pedir.
 */
// Grade de produtos — igual no cardápio online e no balcão. Vai DEPOIS do tema e do CSS do online,
// com seletores mais específicos, pra o layout não depender do que o tema define pra .ip-item.
const CSS_GRADE_PRODUTOS = `
  html body .categoria-bloco.aberta .categoria-itens.ip-grade { display: grid !important; }
  html body .categoria-bloco:not(.aberta) .categoria-itens.ip-grade { display: none !important; }
  html body .categoria-itens.ip-grade {
    grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding: 12px !important; align-items: stretch;
    background: #fffaf8;
  }
  @media (min-width: 640px) { html body .categoria-itens.ip-grade { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; padding: 16px !important; } }
  @media (min-width: 1000px) { html body .categoria-itens.ip-grade { grid-template-columns: repeat(4, minmax(0, 1fr)); } }

  /* Cartão do produto */
  html body .ip-grade .ip-item {
    position: relative; display: flex !important; flex-direction: column; min-width: 0; width: auto !important; max-width: none !important;
    margin: 0 !important; padding: 0 !important; overflow: hidden; background: #fff !important;
    border: 1px solid var(--borda) !important; border-radius: 18px !important;
    box-shadow: 0 2px 10px rgba(95,45,47,.06) !important; transition: border-color .15s ease, box-shadow .15s ease, background .15s ease;
  }
  html body .ip-grade .ip-item:last-child { border-bottom: 1px solid var(--borda) !important; }
  html body .ip-grade .ip-item:has(.ip-qtd.tem-qtd) {
    background: #fff7f9 !important; border-color: var(--terracota) !important;
    box-shadow: 0 0 0 2px rgba(212,100,132,.32), 0 6px 16px rgba(95,45,47,.10) !important;
  }
  html body .ip-grade .ip-item-topo { display: flex !important; flex-direction: column !important; align-items: stretch !important; gap: 0 !important; flex: 1; min-height: 0; }

  /* Foto quadrada em cima (ou o emoji, quando o produto não tem foto) */
  html body .ip-grade .ip-item-avatar {
    position: relative; display: flex !important; align-items: center; justify-content: center; flex-shrink: 0;
    width: 100% !important; height: auto !important; aspect-ratio: 1 / 1; margin: 0; padding: 0; border: 0;
    border-radius: 0 !important; overflow: hidden; font-size: 54px; line-height: 1;
    background: linear-gradient(145deg, #fdeef2 0%, #fbdbe3 100%);
  }
  html body .ip-grade .ip-item-avatar img { position: absolute; inset: 0; width: 100% !important; height: 100% !important; object-fit: cover; border-radius: 0 !important; display: block; }
  html body .ip-grade .ip-item-semfoto { opacity: .9; }
  html body .ip-grade .ip-item-avatar--foto::after {
    content: '⤢' !important; right: 8px !important; bottom: 8px !important; left: auto !important; top: auto !important;
    width: 28px !important; height: 28px !important; padding: 0 !important; border: 0 !important; border-radius: 50% !important;
    display: flex !important; align-items: center; justify-content: center; font-size: 15px !important; color: #fff;
    background: rgba(63,28,30,.62) !important; box-shadow: none !important;
  }
  /* Sem foto ligada em Exibição: só texto, sem o quadro */
  html body .ip-grade--sem-foto .ip-item-avatar { display: none !important; }

  /* Corpo: nome, preço, detalhes e o botão sempre na base do cartão */
  html body .ip-grade .ip-item-corpo { display: flex !important; flex-direction: column !important; flex: 1; gap: 10px !important; min-width: 0; padding: 10px 12px 12px !important; }
  html body .ip-grade .ip-item-info { display: block !important; flex: 1 1 auto !important; min-width: 0; }
  html body .ip-grade .ip-item-linha1 { display: block !important; }
  html body .ip-grade .ip-item-pontos { display: none !important; }
  html body .ip-grade .ip-item .ip-item-nome {
    display: -webkit-box !important; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere;
    min-height: 2.6em; margin: 0; font: 700 14.5px/1.3 'Plus Jakarta Sans', system-ui, sans-serif !important; color: var(--marrom) !important;
  }
  html body .ip-grade .ip-item-nome::before { content: none !important; }
  html body .ip-grade .ip-item .ip-item-preco { display: block; margin-top: 4px; font: 800 15px/1.2 'Plus Jakarta Sans', system-ui, sans-serif !important; color: var(--terracota-escuro) !important; }
  html body .ip-grade .ip-item-meta { display: flex !important; flex-wrap: wrap; align-items: center; gap: 4px 6px; margin: 6px 0 0 !important; font: 600 11.5px/1.3 'Plus Jakarta Sans', system-ui, sans-serif !important; color: var(--terracota-desc) !important; }
  html body .ip-grade .ip-item-meta .item-selo-destaque {
    position: absolute !important; top: 8px; left: 8px; z-index: 2; margin: 0 !important; padding: 3px 9px !important;
    border-radius: 999px; background: #d46484 !important; color: #fff !important; font: 800 11px/1.3 'Plus Jakarta Sans', system-ui, sans-serif !important; box-shadow: 0 1px 4px rgba(63,28,30,.3) !important;
  }
  html body .ip-grade--sem-foto .ip-item-meta .item-selo-destaque { position: static !important; box-shadow: none !important; }
  html body .ip-grade .ip-item-info-btn {
    display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; margin-left: 6px; padding: 0;
    vertical-align: middle; border-radius: 50%; border: 1px solid var(--terracota-claro); background: #fff; color: var(--terracota);
    font: 700 12px/1 system-ui, sans-serif; cursor: pointer;
  }

  /* Quantidade: "Adicionar" ocupa a largura toda; depois vira  −  N  + */
  html body .ip-grade .ip-qtd { display: flex !important; align-items: center; justify-content: space-between; gap: 6px; width: 100%; margin: 0 !important; align-self: stretch !important; }
  html body .ip-grade .ip-qtd:not(.tem-qtd) .ip-qtd-btn:last-child {
    display: flex; align-items: center; justify-content: center; width: 100% !important; height: 42px !important; padding: 0 12px;
    border-radius: 12px !important; font-size: 14px !important; font-weight: 800;
  }
  html body .ip-grade .ip-qtd.tem-qtd .ip-qtd-btn { width: 42px !important; height: 42px !important; border-radius: 12px !important; }
  html body .ip-grade .ip-qtd.tem-qtd .ip-qtd-valor { flex: 1; width: auto !important; min-width: 0; height: 42px !important; font-size: 16px; }
`


// Melhorias de conversão: valem para o balcão E para o cardápio online (subtítulo do produto, borda do
// selecionado, contador na aba, compra dentro do modal de detalhe, aviso rápido).
const CSS_CONVERSAO_COMUM = `
  html body .ip-item .ip-item-sub {
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere;
    flex-basis: 100%; margin: 3px 0 0; font: 500 12.5px/1.35 'Plus Jakarta Sans', system-ui, sans-serif; color: #7a5557;
  }
  html body .ip-grade .ip-item:has(.ip-qtd.tem-qtd) {
    background: #fff !important; border: 1.5px solid #3E1F1B !important; box-shadow: 0 4px 14px rgba(62,31,27,.14) !important;
  }
  html body .ip-cat-chip[data-n]::after {
    content: "• " attr(data-n); min-width: 0; margin-left: 6px; padding: 0; border-radius: 0; background: none; color: inherit; font-size: inherit; font-weight: 800;
  }
  .ip-foto-compra {
    position: sticky; bottom: 0; display: flex; align-items: center; gap: 10px;
    padding: 10px 14px calc(10px + env(safe-area-inset-bottom)); background: #fffbfa; border-top: 1px solid #eedfdc; box-shadow: 0 -6px 16px rgba(62,31,27,.08);
  }
  .ip-foto-qtd { display: flex; align-items: center; flex-shrink: 0; border: 1.5px solid #3E1F1B; border-radius: 999px; overflow: hidden; background: #fff; }
  .ip-foto-qtd button { width: 44px; height: 48px; border: 0; background: transparent; color: #3E1F1B; font: 700 24px/1 system-ui, sans-serif; cursor: pointer; }
  .ip-foto-qtd span { min-width: 26px; text-align: center; font: 800 17px 'Plus Jakarta Sans', system-ui, sans-serif; color: #3E1F1B; }
  .ip-foto-add { flex: 1; min-width: 0; min-height: 48px; padding: 0 12px; border: 0; border-radius: 999px; background: #3E1F1B; color: #fff; font: 800 16px 'Plus Jakarta Sans', system-ui, sans-serif; white-space: nowrap; cursor: pointer; }
  .ip-foto-add:active { transform: scale(.98); }
  .ip-toast {
    position: fixed; left: 50%; bottom: calc(120px + env(safe-area-inset-bottom)); z-index: 400; max-width: 88vw; padding: 11px 18px; border-radius: 999px;
    background: #3E1F1B; color: #fff; font: 700 15px 'Plus Jakarta Sans', system-ui, sans-serif; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,.3);
    opacity: 0; transform: translate(-50%, 12px); pointer-events: none; transition: opacity .2s ease, transform .2s ease;
  }
  .ip-toast.on { opacity: 1; transform: translate(-50%, 0); }
`

// Só no cardápio online: cabeçalho de 1 linha, aviso de tranquilidade, lista editável com alvos grandes,
// "Leve junto", gaveta de fechamento (WhatsApp direto e servidor) e recibo. Prefixos "html body" vencem o tema.
const CSS_CONVERSAO_ONLINE = `
  html body .ip-topo {
    display: flex; align-items: center; gap: 6px; min-height: 56px; padding: 6px 12px 6px 6px; padding-top: max(6px, env(safe-area-inset-top));
    background: #FAF7F5; border-bottom: 1px solid #f3c9d5;
  }
  html body .ip-topo-voltar { display: inline-flex; align-items: center; min-height: 44px; padding: 0 10px 0 8px; color: #3E1F1B; font: 700 14px 'Plus Jakarta Sans', system-ui, sans-serif; text-decoration: none; white-space: nowrap; flex-shrink: 0; }
  html body .ip-topo-titulo { flex: 1; min-width: 0; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  html body .ip-topo-marca { font: italic 700 20px 'Cormorant Garamond', Georgia, serif; color: #3E1F1B; }
  html body .ip-topo-sub { font: 600 12.5px 'Plus Jakarta Sans', system-ui, sans-serif; color: #9E3B55; }
  html body .ip-topo-share { display: grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid #f3c9d5; border-radius: 50%; background: #fff; color: #9E3B55; cursor: pointer; }
  html body .ip-topo + .ip-cat-nav, html body .ip-topo + .categoria-bloco { margin-top: 0; }

  html body .ip-meu-tranq { margin: 0 0 6px; text-align: center; font: 600 12.5px/1.35 'Plus Jakarta Sans', system-ui, sans-serif; color: #f3dcdf; opacity: .92; }
  html body .ip-meu-linha { padding: 9px 0; font-size: 15px; }
  html body .ip-meu-linha button { width: 44px; height: 44px; font-size: 24px; }
  html body .ip-meu-linha b { min-width: 28px; font-size: 16px; }

  .ip-leve { margin-top: 14px; --lv-tit: #9E3B55; --lv-txt: #3E1F1B; --lv-preco: #9E3B55; --lv-card: #fff; --lv-borda: #eedfdc; --lv-btn-bg: #F5E6EA; --lv-btn-txt: #9E3B55; }
  .ip-meu-lista .ip-leve { --lv-tit: #f4a9bd; --lv-txt: #fdeef2; --lv-preco: #f4a9bd; --lv-card: rgba(255,255,255,.08); --lv-borda: rgba(244,169,189,.4); --lv-btn-bg: #f4a9bd; --lv-btn-txt: #3f1c1e; }
  .ip-leve-tit { margin-bottom: 8px; font: 800 14px 'Plus Jakarta Sans', system-ui, sans-serif; color: var(--lv-tit); }
  .ip-leve-faixa { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; scroll-snap-type: x proximity; -webkit-overflow-scrolling: touch; }
  .ip-leve-card { flex: 0 0 150px; scroll-snap-align: start; display: flex; flex-direction: column; gap: 4px; padding: 10px; border: 1px solid var(--lv-borda); border-radius: 14px; background: var(--lv-card); }
  .ip-leve-nome { min-height: 2.5em; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font: 700 14px/1.25 'Plus Jakarta Sans', system-ui, sans-serif; color: var(--lv-txt); }
  .ip-leve-preco { font: 700 13.5px 'Plus Jakarta Sans', system-ui, sans-serif; color: var(--lv-preco); }
  .ip-leve-add { min-height: 44px; margin-top: 2px; border: 0; border-radius: 999px; background: var(--lv-btn-bg); color: var(--lv-btn-txt); font: 800 14px 'Plus Jakarta Sans', system-ui, sans-serif; cursor: pointer; }

  .ip-gaveta input[type="text"], .ip-gaveta input[type="tel"] { font-size: 16px !important; min-height: 50px; }
  .ip-gaveta .ip-modal-cliente-campo span { font-size: 14px; }
  .ip-ed-lista { border-top: 1px solid #eedfdc; }
  .ip-ed-linha { display: flex; align-items: center; gap: 8px; padding: 9px 0; border-bottom: 1px dashed #eedfdc; }
  .ip-ed-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .ip-ed-nome { font: 700 15.5px/1.3 'Plus Jakarta Sans', system-ui, sans-serif; color: #3E1F1B; overflow-wrap: anywhere; }
  .ip-ed-preco { font: 600 13.5px 'Plus Jakarta Sans', system-ui, sans-serif; color: #7a5557; }
  .ip-ed-linha button { flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; border: 1.5px solid #3E1F1B; background: #fff; color: #3E1F1B; font: 700 24px/1 system-ui, sans-serif; cursor: pointer; }
  .ip-ed-linha b { min-width: 26px; text-align: center; font: 800 17px 'Plus Jakarta Sans', system-ui, sans-serif; color: #3E1F1B; }
  .ip-aviso-whats { margin: 14px 0 12px; padding: 12px 14px; border-radius: 14px; background: #edf8f0; color: #1a5c36; font: 600 15px/1.45 'Plus Jakarta Sans', system-ui, sans-serif; }
  .ip-btn-grande { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 58px; padding: 10px 14px; border: 0; border-radius: 16px; box-sizing: border-box; font: 800 17px/1.2 'Plus Jakarta Sans', system-ui, sans-serif; text-align: center; text-decoration: none; cursor: pointer; }
  .ip-btn-grande:disabled { opacity: .6; }
  .ip-btn-whats { background: #178a45; color: #fff; }
  .ip-btn-pix { background: #3E1F1B; color: #fff; }
  .ip-btn-sec { background: #fff; color: #178a45; border: 2px solid #178a45; }
  .ip-r-rotulo { margin: 16px 0 6px; font: 800 14px 'Plus Jakarta Sans', system-ui, sans-serif; color: #5f2d2f; }
  html body .ip-r-chip { min-height: 56px; padding: 8px 6px; font-size: 15px; line-height: 1.2; cursor: pointer; }
  html body .ip-r-chip--ativo { border-color: #3E1F1B; background: #F5E6EA; color: #3E1F1B; box-shadow: 0 0 0 1px #3E1F1B; }
  .ip-r-chips--3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
  .ip-recibo { width: 100%; margin-top: 12px; padding: 12px 14px; border: 1px dashed #d9bfc4; border-radius: 14px; background: #fff; text-align: left; box-sizing: border-box; }
  .ip-recibo-linha { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; font: 600 15px/1.35 'Plus Jakarta Sans', system-ui, sans-serif; color: #3E1F1B; }
  .ip-recibo-linha b { white-space: nowrap; }
  .ip-recibo-total { margin-top: 6px; padding-top: 8px; border-top: 1px solid #eedfdc; font-weight: 800; }
  .ip-ok-bloco { width: 100%; margin-top: 14px; display: flex; flex-direction: column; gap: 10px; }
  .ip-ok-nota { margin: 0; padding: 10px 12px; border-radius: 12px; background: #fdf3e0; color: #7a4b00; font: 600 14.5px/1.4 'Plus Jakarta Sans', system-ui, sans-serif; text-align: left; }
`

// Só no cardápio online (o balcão não muda). O prefixo body.ip-online vence o tema-atelier.css.
const CSS_MEU_PEDIDO = `
  body.ip-online .ip-item--compacto .ip-item-desc { display: none; }
  body.ip-online .ip-item--compacto.desc-aberta .ip-item-desc { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  body.ip-online .ip-item.tem-desc .ip-item-info { cursor: pointer; }
  .ip-item-mais { margin-left: 6px; font-family: system-ui, sans-serif; font-size: 13px; font-weight: 400; opacity: .55; }
  body.ip-online .ip-item:has(.ip-qtd.tem-qtd) { background: rgba(244,169,189,.2); box-shadow: inset 4px 0 0 #d46484; }
  .ip-cat-chip[data-n]::after { content: attr(data-n); display: inline-block; min-width: 19px; margin-left: 6px; padding: 0 5px; border-radius: 999px; background: #f4a9bd; color: #3f1c1e; font-size: 11.5px; font-weight: 800; line-height: 19px; text-align: center; }
  body.ip-online .ip-barra { background: #3f1c1e; }
  body.ip-online .ip-item .ip-item-info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
  body.ip-online .ip-item-linha1 { display: contents; }
  body.ip-online .ip-item .ip-item-info .ip-item-nome, body.ip-online .ip-item-desc { flex-basis: 100%; }
  body.ip-online .ip-item-pontos { display: none; }
  body.ip-online .ip-item .ip-item-nome { font: 700 17.5px/1.3 'Plus Jakarta Sans', system-ui, sans-serif; color: #3f1c1e; }
  body.ip-online .ip-item .ip-item-preco { font: 700 16px 'Plus Jakarta Sans', system-ui, sans-serif; color: #8c2f4c; }
  body.ip-online .ip-item-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; font: 600 13.5px 'Plus Jakarta Sans', system-ui, sans-serif; color: #8a484c; }
  body.ip-online .ip-item-peso { color: #8a484c; font-weight: 600; letter-spacing: 0; }
  body.ip-online .ip-item-meta .item-selo-destaque { display: inline-block; margin: 0; padding: 3px 9px; border-radius: 999px; background: #fbdbe3; color: #8c2f4c; border: 0; font: 700 12px/1.4 'Plus Jakarta Sans', system-ui, sans-serif; letter-spacing: 0; text-transform: none; }
  body.ip-online .ip-item-desc { font: 500 14.5px/1.5 'Plus Jakarta Sans', system-ui, sans-serif; color: #6e4a4c; }
  .ip-meu-topo { display: flex; justify-content: space-between; width: 100%; min-height: 32px; align-items: center; background: none; border: 0; color: #f4a9bd; font: 800 13px 'Plus Jakarta Sans', system-ui, sans-serif; cursor: pointer; }
  .ip-meu-chips { flex-wrap: wrap; gap: 6px; max-height: 66px; overflow-y: auto; margin-bottom: 4px; }
  .ip-meu-chip { padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,.12); color: #fdeef2; font-size: 12.5px; font-weight: 600; }
  .ip-meu-lista { max-height: 45vh; overflow-y: auto; }
  .ip-meu-linha { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-bottom: 1px solid rgba(255,255,255,.12); color: #fdeef2; font-size: 14px; }
  .ip-meu-nome { flex: 1; min-width: 0; }
  .ip-meu-linha b { min-width: 22px; text-align: center; }
  .ip-meu-linha button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid rgba(244,169,189,.55); background: none; color: #f4a9bd; font-size: 19px; cursor: pointer; }
`

export function gerarHtmlPedidoInterativo({ config, grupos, empresa, modoBalcao = false, cardapioId = '', apiPedido = '', kits = [], itensKits = null, capaKits = '' }) {
  const nome = config.nome_cardapio || empresa?.nome || 'Cardápio'
  const numero = numeroWhatsAppFormatado(empresa?.whatsapp_pedidos)
  const itensGlobais = grupos.flatMap(g => g.itens)

  // Pix: a chave é sempre o mesmo número do WhatsApp de pedidos (tipo
  // telefone) — sem cadastro extra nenhum. Se o número não estiver
  // configurado, o bloco de Pix simplesmente não aparece pro cliente (mesma
  // condição do aviso de WhatsApp não configurado, logo abaixo).
  const chavePix = resolverChavePix(empresa || {})
  const nomeRecebedorPix = limparTextoPix(nome, 25, 'LOJA')
  // Nome do titular da conta Pix (Ajustes > Identidade > Razão Social). Aparece pro
  // cliente no bloco de Pix pra ele reconhecer o nome na hora de pagar.
  const razaoSocialPix = String(empresa?.razao_social || '').trim()
  const htmlContaPix = razaoSocialPix
    ? `<div class="ip-modal-pix-conta">Conta em nome de: <b>${escHtml(razaoSocialPix)}</b></div>`
    : ''
  const cidadeRecebedorPix = limparTextoPix(empresa?.municipio, 15, 'BRASIL')
  const sinalAtivo = !!config.sinal_ativo
  const sinalFracao = Math.min(1, Math.max(0, Number(config.sinal_percentual || 0) / 100))
  const pagamentoAtivo = modoBalcao || config.pagamento_ativo !== false

  // ── Fluxo novo de recebimento — cliente final (não modo balcão), nos dois
  // cardápios:
  //   • Dia a dia: cliente escolhe Retirar ou Receber em casa; taxa de
  //     entrega é o valor fixo configurado (0 = "a combinar").
  //   • Festa: toda encomenda é entrega (não existe retirada de festa), e a
  //     taxa depende do caso a caso — por isso NUNCA tem valor fixo aqui,
  //     sempre "a combinar" no WhatsApp.
  // Modo balcão continua 100% com o fluxo antigo, sem nenhuma dessas telas. ──
  const novoFluxoAtivo = (cardapioId === 'diaadia' || cardapioId === 'festa') && !modoBalcao && pagamentoAtivo
  const comEscolhaRecebimento = novoFluxoAtivo && cardapioId === 'diaadia'
  // Online o frete é sempre "a combinar" no WhatsApp; o valor fixo vale só no balcão.
  const taxaEntrega = modoBalcao && cardapioId === 'diaadia' ? Number(config.taxa_entrega || 0) : 0
  // Modo rápido: páginas publicadas no servidor (apiPedido) e que não são o balcão.
  // Pedido direto: sem servidor. Também é o fluxo quando o pagamento no cardápio está desligado.
  const pedidoDireto = !modoBalcao && (!!config?.pedido_direto_whatsapp || !pagamentoAtivo)
  const modoRapido = !!apiPedido && !modoBalcao && !pedidoDireto
  const comEscolhaRapido = cardapioId === 'diaadia'
  const textoBotaoRevisar = pedidoDireto ? 'Confirmar pedido' : modoRapido ? 'Finalizar pedido' : (novoFluxoAtivo ? 'Revisar pedido' : 'Confirmar pedido')
  const pixDisponivel = pagamentoAtivo && !!chavePix
  const blocoHtmlRapido = modoRapido ? `  <div id="ip-r-overlay" class="ip-modal-overlay" style="display:none;" onclick="if (event.target === this) fecharPedidoRapido()">
    <div class="ip-modal-card ip-gaveta">
      <div id="ip-r-form">
        <div class="ip-modal-titulo">Confira e finalize</div>
        <div id="ip-r-itens" class="ip-ed-lista"></div>
        <div id="ip-r-leve"></div>
        <div id="ip-r-linha-entrega" class="ip-modal-total ip-modal-total--sub" style="display:none;"><span>Entrega</span><strong id="ip-r-entrega">R$ 0,00</strong></div>
        <div class="ip-modal-total"><span>Total</span><strong id="ip-r-total">R$ 0,00</strong></div>
        ${comEscolhaRapido ? `<div class="ip-r-rotulo">Como você quer receber?</div>
        <div class="ip-r-chips">
          <button type="button" id="ip-r-ch-retirada" class="ip-r-chip" aria-pressed="false" onclick="rapidoEscolher('retirada')"><i class="ic ic-bag" aria-hidden="true"></i>Vou retirar</button>
          <button type="button" id="ip-r-ch-entrega" class="ip-r-chip" aria-pressed="false" onclick="rapidoEscolher('entrega')"><i class="ic ic-home" aria-hidden="true"></i>Quero entrega</button>
        </div>` : ''}
        <div class="ip-modal-cliente">
          <label class="ip-modal-cliente-campo"><span>Seu nome</span><input id="ip-r-nome" type="text" placeholder="Como posso te chamar?" autocomplete="name"></label>
          <label class="ip-modal-cliente-campo"><span>Seu WhatsApp${comEscolhaRapido ? ' (opcional)' : ''}</span><input id="ip-r-telefone" type="tel" inputmode="tel" placeholder="(21) 99999-9999" autocomplete="tel"></label>
          <div id="ip-r-end-box" class="ip-modal-cliente" style="margin-top:0;display:none;">
            <label class="ip-modal-cliente-campo"><span>Endereço de entrega</span><input id="ip-r-endereco" type="text" placeholder="Rua, número e bairro" autocomplete="street-address"></label>
            <label class="ip-modal-cliente-campo"><span>Complemento ou ponto de referência (opcional)</span><input id="ip-r-complemento" type="text" placeholder="Apto, bloco, perto de..." autocomplete="off"></label>
          </div>
        </div>
        ${comEscolhaRapido ? `<div class="ip-r-rotulo">Como vai pagar?</div>
        <div class="ip-r-chips ${pixDisponivel ? 'ip-r-chips--3' : ''}">
          ${pixDisponivel ? `<button type="button" id="ip-r-pg-pix" class="ip-r-chip" aria-pressed="false" onclick="rapidoPagamento('pix')">PIX</button>` : ''}
          <button type="button" id="ip-r-pg-cartao" class="ip-r-chip" aria-pressed="false" onclick="rapidoPagamento('cartao')">Cartão</button>
          <button type="button" id="ip-r-pg-dinheiro" class="ip-r-chip" aria-pressed="false" onclick="rapidoPagamento('dinheiro')">Dinheiro</button>
        </div>` : ''}
        <div id="ip-r-erro" class="ip-endereco-erro" style="display:none;" role="alert"></div>
        <div class="ip-modal-acoes" style="margin-top:16px;">
          <button type="button" id="ip-r-enviar" class="ip-btn-grande ip-btn-whats" onclick="enviarPedidoRapido()">Enviar pedido</button>
        </div>
        <div id="ip-r-alt" class="ip-r-alt" style="display:none;">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" style="width:100%;" onclick="rapidoWhatsAppAlternativo()">Enviar pelo WhatsApp</button>
        </div>
        <div id="ip-r-nota" class="ip-r-nota"></div>
        <details id="ip-r-politica" class="ip-r-politica" style="display:none;" open><summary>Prazo e política de pedidos</summary><div id="ip-r-politica-texto"></div></details>
        <button type="button" class="ip-r-voltar" onclick="fecharPedidoRapido()">Voltar e ajustar os itens</button>
        <div class="ip-r-priv">Usamos seu nome${comEscolhaRapido ? '' : ', WhatsApp e endereço'} só para entregar este pedido.</div>
      </div>
      <div id="ip-r-ok" class="ip-modal-sucesso">
        <div class="ip-modal-sucesso-check"><i class="ic ic-check" aria-hidden="true"></i></div>
        <div id="ip-r-ok-titulo" class="ip-modal-sucesso-texto">Pedido registrado!</div>
        <div id="ip-r-ok-sub" class="ip-modal-sucesso-sub"></div>
        <div id="ip-r-ok-itens" class="ip-recibo"></div>
        <div class="ip-ok-bloco">
          <p id="ip-r-ok-pg" class="ip-ok-nota" style="display:none;"></p>
          <div id="ip-r-pix" style="display:none;">
            <textarea id="ip-r-pix-codigo" class="ip-modal-pix-codigo" readonly style="display:none;"></textarea>
            <button type="button" id="ip-r-pix-btn" class="ip-btn-grande ip-btn-pix" onclick="copiarPixRapido()"><i class="ic ic-copy" aria-hidden="true"></i>Copiar código PIX</button>
            <div class="ip-modal-pix-dica" id="ip-r-pix-dica">Cole no app do seu banco, em Pix copia e cola.</div>
          </div>
          <a id="ip-r-whats" class="ip-btn-grande ip-btn-sec" href="#" target="_blank" rel="noopener" style="display:none;"><i class="ic ic-chat" aria-hidden="true"></i>Avisar no WhatsApp</a>
          <button type="button" class="ip-r-voltar" onclick="fecharPedidoRapido()">Fechar</button>
        </div>
      </div>
    </div>
  </div>` : ''
  // Fluxo 1 — WhatsApp direto: gaveta curta com a lista editável, "Leve junto", nome opcional e um botão grande.
  const blocoHtmlDireto = pedidoDireto ? `  <div id="ip-d-overlay" class="ip-modal-overlay" style="display:none;" onclick="if (event.target === this) fecharPedidoDireto()">
    <div class="ip-modal-card ip-gaveta">
      <div class="ip-modal-titulo">Confira seu pedido</div>
      <div id="ip-d-itens" class="ip-ed-lista"></div>
      <div id="ip-d-leve"></div>
      <div class="ip-modal-total"><span>Total</span><strong id="ip-d-total">R$ 0,00</strong></div>
      <label class="ip-modal-cliente-campo" style="margin-top:14px;"><span>Seu nome (opcional)</span><input id="ip-d-nome" type="text" placeholder="Como posso te chamar?" autocomplete="name"></label>
      <div class="ip-aviso-whats"><i class="ic ic-chat" aria-hidden="true"></i>Entrega, horário e pagamento serão combinados direto no WhatsApp.</div>
      <div id="ip-d-erro" class="ip-endereco-erro" style="display:none;" role="alert"></div>
      <button type="button" id="ip-d-enviar" class="ip-btn-grande ip-btn-whats" onclick="enviarPedidoDireto()">Enviar pedido no WhatsApp</button>
      <button type="button" class="ip-r-voltar" onclick="fecharPedidoDireto()">Voltar e ajustar os itens</button>
    </div>
  </div>` : ''
  const blocoCssRapido = modoRapido ? `  .ip-r-item { display: flex; justify-content: space-between; gap: 12px; padding: 9px 0; border-bottom: 1px solid var(--borda); font-size: 14px; color: var(--marrom); }
  .ip-r-item b { font-weight: 700; white-space: nowrap; }
  .ip-r-chips { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
  .ip-r-chip { border: 1.5px solid var(--borda); background: #fff; border-radius: 14px; padding: 13px 8px; font-weight: 700; font-size: 14px; color: var(--marrom); }
  .ip-r-chip--ativo { border-color: var(--terracota); background: var(--creme-fundo); color: var(--terracota-escuro); }
  .ip-r-nota { font-size: 13px; color: var(--marrom-medio); text-align: center; margin-top: 10px; line-height: 1.45; }
  .ip-r-priv { font-size: 11px; color: var(--terracota-desc); text-align: center; margin-top: 4px; }
  .ip-r-politica { margin-top: 12px; font-size: 12.5px; color: var(--marrom-medio); }
  .ip-r-politica summary { cursor: pointer; font-weight: 700; }
  .ip-r-politica div { margin-top: 6px; white-space: pre-line; line-height: 1.5; }
  .ip-r-alt { margin-top: 10px; }
  .ip-r-ok-codigo { margin-top: 8px; font-size: 13px; font-weight: 800; letter-spacing: .6px; color: var(--terracota-escuro); background: var(--creme-fundo); border-radius: 999px; padding: 5px 14px; }
  .ip-r-ok-total { margin-top: 10px; font-size: 15px; font-weight: 700; color: var(--marrom); }
  .ip-r-pixdet { width: 100%; margin-top: 16px; text-align: left; }
  .ip-r-pixdet > summary { cursor: pointer; font-weight: 800; color: var(--terracota); font-size: 14.5px; text-align: center; padding: 6px; }
  .ip-r-whats { display: block; width: 100%; margin-top: 14px; text-align: center; text-decoration: none; box-sizing: border-box; background: #178a45; color: #fff; }
  #ip-r-enviar:disabled { opacity: .6; }` : ''
  const cssBotaoVoltar = (modoRapido || pedidoDireto) ? '.ip-r-voltar { display: block; width: 100%; margin-top: 6px; background: none; border: none; padding: 12px; font-size: 13.5px; color: var(--terracota); font-weight: 700; }' : ''
  const blocoJsRapido = modoRapido ? `var R_COM_ESCOLHA = ${JSON.stringify(comEscolhaRapido)};
    // ═══════════════════════════════════════════════════════════════════
    // PEDIDO RÁPIDO — só nas páginas publicadas no servidor (API_PEDIDO).
    // Gaveta: confere/edita os itens → (Dia a dia) retirar ou entrega + pagamento →
    // nome → "Enviar pedido". O pedido vai direto para o servidor (e chega no app da
    // loja); depois aparece o recibo com o nº do pedido, o Pix (se escolhido) e o aviso no WhatsApp.
    // O servidor confere o total antes de gravar e devolve o Pix com o valor certo.
    // ═══════════════════════════════════════════════════════════════════
    var RAPIDO = { id: null, assinatura: '', recebimento: (CARDAPIO_ID === 'festa' ? 'entrega' : null), pagamento: null, enviando: false, concluido: false, dados: null, linhas: null };
    var NOME_PAGAMENTO = { pix: 'PIX', cartao: 'Cartão', dinheiro: 'Dinheiro' };
    function rEl(id) { return document.getElementById(id); }
    function rEsc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function rCent(v) { return Math.round(Number(v) * 100); }
    function rBRL(c) { return fmtBRL(c / 100); }
    function rDigitos(t) { return String(t || '').replace(/\\D/g, ''); }
    // 21999430023 → (21) 99943-0023 (aceita o 55 na frente)
    function rFormatarTel(t) {
      var d = rDigitos(t);
      if (d.length > 11 && d.slice(0, 2) === '55') d = d.slice(2);
      if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
      if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
      return String(t || '');
    }
    function rNovoId() {
      var alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789', id = 'p', i;
      try {
        var buf = new Uint8Array(14);
        crypto.getRandomValues(buf);
        for (i = 0; i < buf.length; i++) id += alfabeto.charAt(buf[i] % alfabeto.length);
      } catch (e) {
        for (i = 0; i < 14; i++) id += alfabeto.charAt(Math.floor(Math.random() * alfabeto.length));
      }
      return id;
    }
    function rLinhas() {
      var r = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) r.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, preco: ITENS[i].preco, qtd: qtds[i] });
      }
      return r;
    }
    function rTotais() {
      var ls = rLinhas(), sub = 0;
      for (var i = 0; i < ls.length; i++) sub += rCent(ls[i].preco) * ls[i].qtd;
      var taxa = (CARDAPIO_ID === 'diaadia' && RAPIDO.recebimento === 'entrega') ? rCent(TAXA_ENTREGA) : 0;
      return { sub: sub, taxa: taxa, total: sub + taxa };
    }
    function rMarcar(id, ligado) {
      var el = rEl(id);
      if (!el) return;
      el.classList.toggle('ip-r-chip--ativo', !!ligado);
      el.setAttribute('aria-pressed', ligado ? 'true' : 'false');
    }
    function rAtualizar() {
      var t = rTotais(), entrega = RAPIDO.recebimento === 'entrega';
      rEl('ip-r-linha-entrega').style.display = (CARDAPIO_ID === 'diaadia' && entrega) ? 'flex' : 'none';
      rEl('ip-r-entrega').textContent = t.taxa > 0 ? rBRL(t.taxa) : 'a combinar';
      rEl('ip-r-total').textContent = rBRL(t.total);
      rEl('ip-r-end-box').style.display = entrega ? 'flex' : 'none';
      rMarcar('ip-r-ch-retirada', RAPIDO.recebimento === 'retirada');
      rMarcar('ip-r-ch-entrega', entrega);
      rMarcar('ip-r-pg-pix', RAPIDO.pagamento === 'pix');
      rMarcar('ip-r-pg-cartao', RAPIDO.pagamento === 'cartao');
      rMarcar('ip-r-pg-dinheiro', RAPIDO.pagamento === 'dinheiro');
      if (!RAPIDO.enviando) rEl('ip-r-enviar').textContent = 'Enviar pedido · ' + rBRL(t.total);
      var nota;
      if (CARDAPIO_ID === 'festa') {
        nota = (SINAL_ATIVO && SINAL_FRACAO > 0 && SINAL_FRACAO < 1)
          ? 'Para reservar a data é preciso um sinal de ' + rBRL(Math.round(t.total * SINAL_FRACAO)) + '. Você recebe o Pix na próxima tela.'
          : 'Depois de enviar, entro em contato pelo WhatsApp para combinar os detalhes.';
      } else {
        nota = 'Seu pedido chega direto para a gente. Depois é só confirmar os detalhes pelo WhatsApp.';
      }
      rEl('ip-r-nota').textContent = nota;
    }
    function rapidoEscolher(valor) {
      RAPIDO.recebimento = valor === 'retirada' ? 'retirada' : 'entrega';
      rAtualizar();
      if (RAPIDO.recebimento === 'entrega') rEl('ip-r-endereco').focus();
    }
    function rapidoPagamento(valor) {
      RAPIDO.pagamento = valor;
      rAtualizar();
    }
    function abrirPedidoRapido() {
      var ls = rLinhas();
      if (!ls.length || pendenciasMinimo().length) return;
      RAPIDO.recebimento = CARDAPIO_ID === 'festa' ? 'entrega' : null;
      RAPIDO.pagamento = null;
      RAPIDO.concluido = false;
      try {
        var salvo = JSON.parse(localStorage.getItem('cb_cliente') || 'null');
        if (salvo) {
          if (!rEl('ip-r-nome').value) rEl('ip-r-nome').value = salvo.nome || '';
          if (!rEl('ip-r-telefone').value) rEl('ip-r-telefone').value = rFormatarTel(salvo.telefone);
          if (!rEl('ip-r-endereco').value) rEl('ip-r-endereco').value = salvo.endereco || '';
          if (!rEl('ip-r-complemento').value) rEl('ip-r-complemento').value = salvo.complemento || '';
        }
      } catch (e) {}
      var pol = rEl('ip-r-politica');
      var polTxt = politicaAtual();
      if (polTxt) { rEl('ip-r-politica-texto').textContent = polTxt; pol.style.display = 'block'; } else { pol.style.display = 'none'; }
      rEl('ip-r-erro').style.display = 'none';
      rEl('ip-r-alt').style.display = 'none';
      rEl('ip-r-form').style.display = 'block';
      rEl('ip-r-ok').style.display = 'none';
      EDITOR = { itens: rEl('ip-r-itens'), leve: rEl('ip-r-leve'), aoMudar: rAtualizar, aoEsvaziar: fecharPedidoRapido };
      editorDesenhar();
      rEl('ip-r-overlay').style.display = 'flex';
    }
    abrirConfirmacao = function () { abrirPedidoRapido(); };

    function rPost(corpo, cb) {
      var feito = false;
      var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (feito) return;
        feito = true;
        if (ctrl) ctrl.abort();
        cb(new Error('tempo'));
      }, 15000);
      fetch(API_PEDIDO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { return r.json().then(function (d) { return { status: r.status, dados: d }; }, function () { return { status: r.status, dados: {} }; }); })
        .then(function (res) { if (feito) return; feito = true; clearTimeout(timer); cb(null, res.status, res.dados || {}); })
        .catch(function (e) { if (feito) return; feito = true; clearTimeout(timer); cb(e); });
    }
    function rEnviando(sim) {
      RAPIDO.enviando = !!sim;
      rEl('ip-r-enviar').disabled = !!sim;
      if (sim) rEl('ip-r-enviar').textContent = 'Enviando…'; else rAtualizar();
    }
    function rErroCampo(msg, campo) {
      var erro = rEl('ip-r-erro');
      erro.textContent = msg;
      erro.style.display = 'block';
      if (campo && campo.focus) campo.focus();
      else erro.scrollIntoView({ block: 'center' });
    }
    function enviarPedidoRapido() {
      if (RAPIDO.enviando) return;
      var ls = rLinhas();
      if (!ls.length) return;
      var pend = pendenciasMinimo();
      if (pend.length) { rErroCampo('Faltam itens para atingir o pedido mínimo de ' + pend[0].categoria + '. Volte e ajuste a quantidade.'); return; }
      var nomeEl = rEl('ip-r-nome'), telEl = rEl('ip-r-telefone'), endEl = rEl('ip-r-endereco');
      var nome = nomeEl.value.trim(), tel = rDigitos(telEl.value), end = endEl.value.trim(), comp = rEl('ip-r-complemento').value.trim();
      var telObrigatorio = CARDAPIO_ID === 'festa';
      var telOk = telObrigatorio ? (tel.length >= 10 && tel.length <= 13) : (tel.length === 0 || (tel.length >= 10 && tel.length <= 13));
      var nomeOk = nome.length >= 2;
      var recebOk = !!RAPIDO.recebimento;
      var entrega = RAPIDO.recebimento === 'entrega';
      var endOk = !entrega || end.length >= 5;
      var pagOk = !R_COM_ESCOLHA || !!RAPIDO.pagamento;
      nomeEl.classList.toggle('ip-input-erro', !nomeOk);
      telEl.classList.toggle('ip-input-erro', !telOk);
      endEl.classList.toggle('ip-input-erro', !endOk);
      rEl('ip-r-erro').style.display = 'none';
      if (!recebOk) return rErroCampo('Escolha: vou retirar ou quero entrega.');
      if (!nomeOk) return rErroCampo('Informe seu nome.', nomeEl);
      if (!telOk) return rErroCampo('Confira o WhatsApp com DDD. Ex.: (21) 99999-9999', telEl);
      if (!endOk) return rErroCampo('Informe o endereço da entrega (rua, número e bairro).', endEl);
      if (!pagOk) return rErroCampo('Escolha como vai pagar: PIX, cartão ou dinheiro.');
      rEl('ip-r-alt').style.display = 'none';
      try { localStorage.setItem('cb_cliente', JSON.stringify({ nome: nome, telefone: tel, endereco: end, complemento: comp })); } catch (e) {}

      var itensApi = ls.map(function (l) { return { uuid: l.uuid, qtd: l.qtd }; });
      var assinatura = JSON.stringify([itensApi, RAPIDO.recebimento]);
      // Reenviar o MESMO pedido reaproveita o id (o servidor não duplica); pedido diferente ganha id novo.
      if (!RAPIDO.id || assinatura !== RAPIDO.assinatura) { RAPIDO.id = rNovoId(); RAPIDO.assinatura = assinatura; }
      var enderecoTxt = entrega ? (end + (comp ? ' — ' + comp : '')) : '';
      RAPIDO.dados = { nome: nome, tel: tel, end: enderecoTxt };
      RAPIDO.linhas = ls;
      var corpo = {
        cardapio_id: CARDAPIO_ID, pedido_id: RAPIDO.id, itens: itensApi, recebimento: RAPIDO.recebimento,
        cliente_nome: nome, cliente_telefone: tel, endereco: enderecoTxt, total_visto: rTotais().total
      };
      if (RAPIDO.pagamento) corpo.obs = 'Pagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
      rEnviando(true);
      rPost(corpo, function (err, status, d) {
        rEnviando(false);
        if (!err && status === 200 && d.ok) { rSucesso(d); return; }
        if (!err && status === 409) {
          alert('Os preços foram atualizados. A página vai recarregar para você conferir de novo.');
          location.reload();
          return;
        }
        if (!err && status === 422) {
          alert(d.erro || 'Não foi possível confirmar o pedido. A página vai recarregar.');
          location.reload();
          return;
        }
        rErroCampo('Não consegui enviar agora. Toque em "Enviar pedido" para tentar de novo' + (NUMERO ? ' ou envie pelo WhatsApp.' : '.'));
        if (NUMERO) rEl('ip-r-alt').style.display = 'block';
      });
    }
    function rSucesso(d) {
      RAPIDO.concluido = true;
      var entrega = RAPIDO.recebimento === 'entrega';
      var ehFesta = CARDAPIO_ID === 'festa';
      var parcial = d.sinal < d.total;
      var sinalObrigatorio = ehFesta && parcial && !!d.pix;
      var querPix = ehFesta ? !!d.pix : RAPIDO.pagamento === 'pix';
      rEl('ip-r-form').style.display = 'none';
      rEl('ip-r-ok').style.display = 'flex';
      EDITOR = null;
      rEl('ip-r-ok-titulo').textContent = 'Pedido #' + d.codigo + ' registrado!';
      var sub;
      if (ehFesta) {
        sub = parcial ? 'Recebi seu pedido! Para reservar a data, envie o sinal pelo Pix abaixo e depois me mande o comprovante.'
                      : 'Recebi seu pedido! Vou entrar em contato pelo WhatsApp para combinar os detalhes.';
      } else {
        sub = entrega ? 'Recebi seu pedido e já vou separar. Vamos combinar o horário da entrega pelo WhatsApp.'
                      : 'Recebi seu pedido! Te aviso pelo WhatsApp quando estiver pronto para retirar.';
      }
      rEl('ip-r-ok-sub').textContent = sub;
      var recibo = (RAPIDO.linhas || []).map(function (l) {
        return '<div class="ip-recibo-linha"><span>' + l.qtd + '× ' + rEsc(l.nome) + '</span><b>' + rBRL(rCent(l.preco) * l.qtd) + '</b></div>';
      }).join('');
      if (d.taxa > 0) recibo += '<div class="ip-recibo-linha"><span>Entrega</span><b>' + rBRL(d.taxa) + '</b></div>';
      recibo += '<div class="ip-recibo-linha ip-recibo-total"><span>Total</span><b>' + rBRL(d.total) + '</b></div>';
      if (parcial) recibo += '<div class="ip-recibo-linha"><span>Sinal para reservar</span><b>' + rBRL(d.sinal) + '</b></div>';
      rEl('ip-r-ok-itens').innerHTML = recibo;
      var pixBox = rEl('ip-r-pix'), notaPg = rEl('ip-r-ok-pg');
      if (PAGAMENTO_ATIVO && d.pix && d.pix.payload && querPix) {
        pixBox.style.display = 'block';
        rEl('ip-r-pix-codigo').value = d.pix.payload;
        rEl('ip-r-pix-btn').innerHTML = '<i class="ic ic-copy" aria-hidden="true"></i>Copiar código PIX · ' + rBRL(d.pix.valor);
        rEl('ip-r-pix-dica').textContent = sinalObrigatorio ? 'Pague o sinal no app do banco (Pix copia e cola) e mande o comprovante.' : 'Cole no app do seu banco, em Pix copia e cola.';
        notaPg.style.display = 'none';
      } else {
        pixBox.style.display = 'none';
        if (RAPIDO.pagamento === 'cartao' || RAPIDO.pagamento === 'dinheiro') {
          notaPg.textContent = 'Pagamento em ' + NOME_PAGAMENTO[RAPIDO.pagamento] + ': combinamos na ' + (entrega ? 'entrega' : 'retirada') + '.';
          notaPg.style.display = 'block';
        } else { notaPg.style.display = 'none'; }
      }
      var w = rEl('ip-r-whats');
      if (NUMERO) {
        var msg = sinalObrigatorio ? 'Oi! Segue o comprovante do sinal do pedido #' + d.codigo + '.' : 'Oi! Fiz o pedido #' + d.codigo + ' pelo site.';
        msg += '\\n\\n' + (RAPIDO.linhas || []).map(function (l) { return '• ' + l.qtd + 'x ' + l.nome; }).join('\\n') + '\\n\\nTotal: ' + rBRL(d.total);
        msg += entrega ? '\\nEntrega: ' + (RAPIDO.dados && RAPIDO.dados.end ? RAPIDO.dados.end : 'a combinar') : '\\nRetirada';
        if (RAPIDO.pagamento) msg += '\\nPagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
        msg += '\\n\\nPodemos combinar os detalhes?';
        w.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
        w.innerHTML = '<i class="ic ic-chat" aria-hidden="true"></i>' + (sinalObrigatorio ? 'Enviar comprovante no WhatsApp' : 'Avisar no WhatsApp');
        w.style.display = 'flex';
      } else {
        w.style.display = 'none';
      }
      var card = rEl('ip-r-overlay').querySelector('.ip-modal-card');
      if (card) card.scrollTop = 0;
    }
    function copiarPixRapido() {
      var campo = rEl('ip-r-pix-codigo'), btn = rEl('ip-r-pix-btn');
      var rotulo = btn.textContent;
      var marcar = function () {
        btn.innerHTML = '<i class="ic ic-check" aria-hidden="true"></i>Código copiado';
        setTimeout(function () { btn.textContent = rotulo; }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(marcar).catch(function () { campo.style.display = 'block'; campo.select(); document.execCommand('copy'); marcar(); });
      } else {
        campo.style.display = 'block'; campo.select(); document.execCommand('copy'); marcar();
      }
    }
    // Plano B se o servidor não responder: a mesma mensagem de sempre, direto pro WhatsApp da loja.
    function rapidoWhatsAppAlternativo() {
      var ls = rLinhas(), t = rTotais(), entrega = RAPIDO.recebimento === 'entrega';
      var linhas = ls.map(function (l) { return '• ' + l.qtd + 'x ' + l.nome + ' — ' + rBRL(rCent(l.preco) * l.qtd); });
      var msg = 'Olá! Quero fazer um pedido:\\n\\n' + linhas.join('\\n') + '\\n\\nTotal: ' + rBRL(t.total) + (entrega && CARDAPIO_ID === 'diaadia' ? ' + entrega a combinar' : '');
      msg += entrega ? '\\n\\nEntrega: ' + rEl('ip-r-endereco').value.trim() : '\\n\\nRetirada';
      if (RAPIDO.pagamento) msg += '\\nPagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
      msg += '\\nNome: ' + rEl('ip-r-nome').value.trim();
      if (rEl('ip-r-telefone').value.trim()) msg += '\\nWhatsApp: ' + rEl('ip-r-telefone').value.trim();
      window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
    }
    function fecharPedidoRapido() {
      if (RAPIDO.enviando) return;
      EDITOR = null;
      if (RAPIDO.concluido) {
        for (var i = 0; i < qtds.length; i++) qtds[i] = 0;
        sincronizarQtdUI();
        atualizarResumo();
        RAPIDO.concluido = false; RAPIDO.id = null; RAPIDO.assinatura = '';
      }
      rEl('ip-r-overlay').style.display = 'none';
    }` : ''


  const dadosJs = itensGlobais.map(i => ({ uuid: i.uuid, nome: i.nome, preco: apiPedido ? Math.round(Number(i.preco || 0) * 100) / 100 : Number(i.preco || 0), categoria: i.categoria, sob: !!i.sobEncomenda, dest: !!i.destaque, rk: i.rankLucro }))
  const dadosJsonSeguro = JSON.stringify(dadosJs).replace(/</g, '\\u003c')

  // Pedido mínimo por categoria (ex: "Festa" precisa de um mínimo em R$ pra
  // compensar o tempo/insumos — já os itens do dia a dia não têm mínimo).
  const minimosPorCategoria = {}
  for (const g of grupos) {
    const cfgMinimo = config?.categorias_min?.[g.categoria]
    const valor = Number(cfgMinimo?.valor || 0)
    const unidades = Number(cfgMinimo?.unidades || 0)
    if (valor > 0 || unidades > 0) minimosPorCategoria[g.categoria] = { valor, unidades }
  }
  const minimosJsonSeguro = JSON.stringify(minimosPorCategoria).replace(/</g, '\\u003c')

  // Prazo de antecedência: no cardápio de festas tudo é encomenda, então vale para o pedido inteiro.
  // No dia a dia só vale para os itens marcados "sob encomenda" — o aviso aparece na revisão, e só
  // quando o cliente escolheu um deles (assim não parece que tudo demora).
  const prazoPorItem = cardapioId === 'diaadia'
  const diasPrazo = Number(config?.antecedencia_dias || 0)
  const linhasPolitica = politicaLinhas(config, { incluirPrazo: !prazoPorItem })
  const politicaHtml = linhasPolitica.length ? `
    <div class="ip-politica">
      <div class="ip-politica-titulo">Como funciona a encomenda</div>
      ${linhasPolitica.map(l => `<div class="ip-politica-linha">${l}</div>`).join('')}
    </div>` : ''
  // Mesmo texto, sem as tags (<b> e os ícones) — vai dentro da mensagem de texto puro do WhatsApp
  const politicaTextoPlano = linhasPolitica.map(l => l.replace(/<[^>]*>/g, '')).join('\n')

  const avisoSemNumero = !numero ? `
    <div class="ip-politica ip-politica--alerta">
      <div class="ip-politica-titulo"><i class="ic ic-alert" aria-hidden="true"></i>Número não configurado</div>
      <div class="ip-politica-linha">Este arquivo ainda não tem o WhatsApp da loja configurado — peça pra loja gerar de novo antes de enviar o pedido.</div>
    </div>` : ''

  // Selos de confiança na capa + "como pedir" em 3 passos (só cliente final, nunca no balcão).
  // A antecedência NÃO fica na capa: o cliente é avisado na revisão do pedido
  // (politicaAtual, mais abaixo), que é onde ele realmente decide.
  const selosCapa = ['Feito à mão', 'Chocolate nobre']
  // Nome em texto na capa: opção da empresa (Ajustes → Logotipo). O logo padrão é só o emblema (B com bombom e coração, sem texto),
  // então o nome aparece por padrão; quem usa um logotipo que já traz o nome escrito desliga a opção.
  const mostrarNomeCapa = empresa?.mostrar_nome_logo ?? true
  const selosCapaHtml = selosCapa.map(t => `<li>${escHtml(t)}</li>`).join('')
  const passosHtml = `<div class="ip-passos" aria-label="Como pedir"><span><b>1</b>Escolha</span><i></i>${pedidoDireto ? '' : '<span><b>2</b>Revise</span><i></i>'}<span><b>${pedidoDireto ? '2' : '3'}</b>${modoRapido ? 'Envie o pedido' : 'Envie no WhatsApp'}</span></div>`

  const chipsNavHtml = grupos.length > 1 ? `
  <div class="ip-cat-nav" id="ip-cat-nav">
    ${grupos.map((g, i) => `<button type="button" class="ip-cat-chip" id="ip-chip-${i}" onclick="irParaCategoria(${i})">${escHtml(g.categoria)}</button>`).join('')}
  </div>` : ''

  // ── Kits montáveis (SÓ no balcão): o formato vem de modules/kitsMontaveis.js.
  // Cada formato leva a lista de sabores permitidos (itens ativos das categorias escolhidas).
  const kitsAtivos = !modoBalcao ? [] : (kits || []).filter(k => k.ativo !== false && k.nome).map(k => {
    const cats = new Set(k.categorias || [])
    const opcoes = (itensKits || itensGlobais).filter(i => cats.has(i.categoria)).map(i => ({ uuid: i.uuid, nome: i.nome, preco: Number(i.preco) || 0, peso: Number(i.peso) || 0 }))
    return { id: k.id, nome: k.nome, foto: typeof k.foto === 'string' ? k.foto : '', capacidade: k.capacidade, modo: k.preco_modo, precoFixo: Number(k.preco_fixo) || 0, adicional: Number(k.adicional) || 0, opcoes }
  }).filter(k => k.opcoes.length > 0)
  // a foto só vai no HTML do botão — fora do JSON, pra não duplicar a imagem no arquivo
  const kitsJsonSeguro = JSON.stringify(kitsAtivos.map(({ foto, ...resto }) => resto)).replace(/</g, '\\u003c')
  // Preço curto na linha do nome (igual aos itens); o "a partir de" vai na linha de baixo
  const kitPrecoTxt = (k) => {
    if (k.modo === 'fixo') return R$(k.precoFixo)
    const minimo = k.opcoes.reduce((m, o) => Math.min(m, o.preco), Infinity)
    return R$(k.adicional + k.capacidade * (isFinite(minimo) ? minimo : 0))
  }
  const kitMeta = (k) => `${k.capacidade} unidades`
  const kitAPartir = (k) => k.modo === 'fixo' ? '' : '<small class="kit-apartir">a partir de</small>'
  // Imagem do banner: a escolhida nos Kits; senão a foto do 1º sabor permitido que tiver foto.
  const catsDosKits = new Set((kits || []).filter(k => k.ativo !== false).flatMap(k => k.categorias || []))
  const capaDosKits = capaKits || (itensKits || itensGlobais).find(i => i.foto && catsDosKits.has(i.categoria))?.foto || ''
  const kitsHtml = !kitsAtivos.length ? '' : `
  <style>
    /* Cada formato de kit usa as MESMAS classes dos itens das categorias (.ip-item): mesma fonte, tamanhos e cores */
    .kit-itens { padding: 2px 0 6px; }
    .kit-linha .ip-item-avatar { width: 64px; height: 64px; font-size: 23px; }
    .kit-linha .ip-item-corpo { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
    .kit-linha .ip-item-info { flex: 1; min-width: 0; }
    .kit-linha .kit-acao { display: flex; flex-shrink: 0; align-items: center; gap: 10px; }
    .kit-linha .ip-item-preco { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; white-space: nowrap; text-align: right; }
    .kit-linha .kit-apartir { margin: 0; }
    .kit-linha .ip-qtd { align-self: auto; }
    .kit-apartir { display: block; width: fit-content; margin: 0 0 3px auto; padding: 2px 8px; border-radius: 999px; background: #f4a9bd; color: #5f2d2f; font-size: 10px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; line-height: 1.5; }
    .kit-montar { width: 40px; height: 40px; padding: 0; border-radius: 50%; border: 1.5px solid var(--terracota); background: var(--terracota); color: #fff; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 19px; font-weight: 700; line-height: 1; flex-shrink: 0; touch-action: manipulation; cursor: pointer; }
    .kit-montar:active { background: #3f1c1e; }
    .kit-add { margin: 8px 16px 10px; padding: 10px 12px; border-radius: 12px; background: var(--creme-fundo); border: 1px solid #f8eeec; font-family: 'Plus Jakarta Sans', sans-serif; }
    .kit-add-linha { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 700; font-size: 11.5pt; color: var(--marrom); }
    .kit-add-desc { font-size: 10pt; font-weight: 500; color: var(--terracota-desc); margin-top: 3px; line-height: 1.4; }
    .kit-add-nome { flex: 1; min-width: 0; }
    .kit-add-total { white-space: nowrap; }
    .kit-add-pe { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
    .kit-add-pe .kit-q { gap: 4px; }
    .kit-add-pe .kit-q button { width: 36px; height: 36px; }
    .kit-add-cada { font-size: 10pt; color: var(--terracota-desc); white-space: nowrap; }
    .kit-add-pe .kit-rm { margin-left: auto; min-height: 36px; padding: 0; }
    .kit-rm { border: none; background: none; color: #b3261e; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 10pt; cursor: pointer; }
    .kit-ov { position: fixed; inset: 0; z-index: 9999; display: none; align-items: flex-end; justify-content: center; background: rgba(0,0,0,.5); }
    .kit-card { width: 100%; max-width: 560px; max-height: 92vh; display: flex; flex-direction: column; background: #fff; border-radius: 22px 22px 0 0; padding: 16px; box-sizing: border-box; }
    .kit-card { font-family: 'Plus Jakarta Sans', sans-serif; }
    .kit-card h3 { margin: 0; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13pt; font-weight: 800; color: var(--marrom); }
    .kit-prog { margin: 4px 0 8px; font-weight: 800; font-size: 10.5pt; color: var(--terracota-escuro); }
    .kit-lista { overflow-y: auto; flex: 1; }
    .kit-op { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 0; border-bottom: 1px solid #f8eeec; color: var(--marrom); font-weight: 700; font-size: 11.5pt; }
    .kit-q { display: flex; align-items: center; gap: 10px; }
    .kit-q button { width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--terracota-claro); background: transparent; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 19px; font-weight: 700; line-height: 1; color: var(--terracota); cursor: pointer; touch-action: manipulation; }
    .kit-q button:active { background: var(--creme-fundo); }
    .kit-q span { min-width: 22px; text-align: center; font-weight: 800; font-size: 16px; }
    .kit-rod { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; }
    .kit-rod strong { font-size: 13pt; font-weight: 800; color: var(--terracota-escuro); }
    .kit-ok { flex: 1; padding: 13px; border: none; border-radius: 999px; background: var(--terracota); color: #fff; font-weight: 700; font-size: 11pt; font-family: 'Plus Jakarta Sans', sans-serif; cursor: pointer; }
    .kit-ok:disabled { opacity: .4; }
    .kit-cancel { padding: 13px 16px; border: 1.5px solid var(--borda); border-radius: 999px; background: #fff; color: var(--marrom); font-weight: 700; font-family: 'Plus Jakarta Sans', sans-serif; cursor: pointer; }
  </style>
  <!-- Mesmo visual e comportamento das categorias: banner com imagem de fundo que abre/fecha a lista -->
  <div class="categoria-bloco kit-bloco" id="kit-sec">
    <button type="button" class="categoria-titulo com-capa" onclick="toggleKits()">
      ${capaDosKits
        ? `<img class="categoria-capa-img" src="${capaDosKits}" alt="">`
        : `<span class="categoria-capa-fundo" aria-hidden="true"></span>`}
      <span class="categoria-capa-veu"></span>
      <span class="categoria-capa-info">
        <span class="categoria-titulo-texto">Monte seu kit</span>
        <span class="categoria-meta">
          <span class="categoria-contagem">${kitsAtivos.length} ${kitsAtivos.length === 1 ? 'formato' : 'formatos'}</span>
          <span class="categoria-selecionados" id="kit-selecionados"></span>
        </span>
      </span>
      <span class="categoria-chevron"><i class="ic ic-chevron" aria-hidden="true"></i></span>
    </button>
    <div class="categoria-itens kit-itens">
      ${kitsAtivos.map((k, i) => `
      <div class="ip-item ip-item--compacto kit-linha">
        <div class="ip-item-topo">
          ${config?.mostrar_foto_itens !== false && k.foto ? `<div class="ip-item-avatar"><img src="${k.foto}" alt=""></div>` : ''}
          <div class="ip-item-corpo">
            <div class="ip-item-info">
              <div class="ip-item-linha1">
                <span class="ip-item-nome">${escHtml(k.nome)}</span>
                <span class="ip-item-pontos" aria-hidden="true"></span>
              </div>
              <div class="ip-item-meta">${escHtml(kitMeta(k))}</div>
            </div>
            <div class="kit-acao">
              <span class="ip-item-preco">${kitAPartir(k)}${escHtml(kitPrecoTxt(k))}</span>
              <div class="ip-qtd"><button type="button" class="kit-montar" title="Montar este kit" aria-label="Montar ${escHtml(k.nome)}" onclick="abrirKit(${i})">+</button></div>
            </div>
          </div>
        </div>
      </div>`).join('')}
      <div id="kit-lista-pedido"></div>
    </div>
  </div>
  <div class="kit-ov" id="kit-ov" onclick="if (event.target === this) fecharKit()">
    <div class="kit-card">
      <h3 id="kit-tit"></h3>
      <div class="kit-prog" id="kit-prog"></div>
      <div class="kit-lista" id="kit-lista"></div>
      <div class="kit-rod"><strong id="kit-preco"></strong></div>
      <div class="kit-rod"><button type="button" class="kit-cancel" onclick="fecharKit()">Cancelar</button><button type="button" class="kit-ok" id="kit-ok" onclick="kitAdicionar()">Adicionar ao pedido</button></div>
    </div>
  </div>`

  // Grade (2 por linha, foto em cima): online e balcão, igual nos dois. Com "Mostrar foto" ligado
  // em Exibição todo produto ganha o quadro da foto (sem foto = emoji), pra grade ficar alinhada.
  const fotosLigadas = config?.mostrar_foto_itens !== false

  const gruposHtml = grupos.map((g, catIdx) => {
    const minimo = minimosPorCategoria[g.categoria]
    const selo = minimo ? `<span class="categoria-selo-minimo">Pedido mínimo: ${labelMinimoCategoria(minimo)}</span>` : ''
    // Preço único na categoria (3+ itens, todos com o mesmo valor): o preço vai
    // no título e cada sabor vira uma linha compacta (só nome + botão).
    // Preço-base da categoria = o preço mais comum, quando é maioria (3+ itens). Vai no título
    // ("R$ 7,00 cada") e só os itens com preço diferente mostram o próprio preço.
    const contagemPrecos = new Map()
    g.itens.forEach(it => contagemPrecos.set(Number(it.preco), (contagemPrecos.get(Number(it.preco)) || 0) + 1))
    let precoBase = null, maiorQtd = 0
    contagemPrecos.forEach((qtd, preco) => { if (qtd > maiorQtd) { precoBase = preco; maiorQtd = qtd } })
    if (g.itens.length < 3 || maiorQtd * 2 <= g.itens.length) precoBase = null
    const precoUnico = precoBase !== null ? `<span class="categoria-preco-unico">${R$(precoBase)} cada</span>` : ''
    // Imagem do banner: a escolhida pra categoria; senão a foto do primeiro item que tiver foto.
    const capaImg = config?.categorias_img?.[g.categoria] || g.itens.find(it => it.foto)?.foto || ''
    return `
    <div class="categoria-bloco${catIdx === 0 ? ' aberta' : ''}" id="ip-cat-${catIdx}">
      <button type="button" class="categoria-titulo${capaImg ? ' com-capa' : ''}" onclick="toggleCategoria(${catIdx})">
        ${capaImg
          ? `<img class="categoria-capa-img" src="${capaImg}" alt="">`
          : `<span class="categoria-capa-fundo" aria-hidden="true"></span>`}
        <span class="categoria-capa-veu"></span>
        <span class="categoria-capa-info">
          <span class="categoria-titulo-texto">${escHtml(g.categoria)}</span>
          <span class="categoria-meta">
            <span class="categoria-selecionados" id="ip-cat-selecionados-${catIdx}"></span>
            ${modoBalcao ? precoUnico : ''}
            ${selo}
          </span>
        </span>
        <span class="categoria-chevron"><i class="ic ic-chevron" aria-hidden="true"></i></span>
      </button>
      <div class="categoria-itens ip-grade${fotosLigadas ? '' : ' ip-grade--sem-foto'}" id="ip-cat-itens-${catIdx}">
      ${g.itens.map(item => {
        // Online, dentro de "Cone" o sabor aparece sem repetir "Cone" (o pedido leva o nome completo)
        const nomeAutomatico = removerPrefixoCategoria(item.nome, g.categoria)
        const nomeNaLista = item.nomeCardapio || nomeAutomatico
        const idx = itensGlobais.indexOf(item)
        const qtdHtml = `
                <div class="ip-qtd">
                  <button type="button" class="ip-qtd-btn" onclick="alterarQtd(${idx}, -1)">−</button>
                  <input type="tel" inputmode="numeric" pattern="[0-9]*" class="ip-qtd-valor" id="qtd-${idx}" value="0"
                    onfocus="this.select()" oninput="digitarQtd(this, ${idx})" onblur="finalizarQtd(this, ${idx})"
                    onkeydown="if(event.key==='Enter'){this.blur();}">
                  <button type="button" class="ip-qtd-btn" onclick="alterarQtd(${idx}, 1)">+<span class="ip-qtd-add-txt">Adicionar</span></button>
                </div>
        `
        // Descrição só aparece ao AMPLIAR (toque na foto, ou no quadro quando não há foto),
        // pra lista ficar enxuta. Sem fotos em Exibição, um ⓘ ao lado do nome abre a mesma janela.
        const attrsAmpliar = `data-nome="${escHtml(nomeNaLista)}" data-preco="${escHtml(R$(item.preco))}" data-descricao="${escHtml(item.descricao || '')}" data-peso="${escHtml(item.descricaoTipo || formatarPeso(item.peso))}" data-destaque="${item.destaque ? 'true' : 'false'}" data-sob-encomenda="${item.sobEncomenda ? 'true' : 'false'}" data-emoji="sim" data-idx="${idx}"`
        const fotoHtml = !fotosLigadas ? ''
          : item.foto
            ? `<button type="button" class="ip-item-avatar ip-item-avatar--foto" ${attrsAmpliar} aria-label="Ampliar foto de ${escHtml(nomeNaLista)}" onclick="abrirFotoItem(this)"><img src="${escHtml(item.foto)}" alt="" loading="lazy" decoding="async"></button>`
            : item.descricao
              ? `<button type="button" class="ip-item-avatar ip-item-avatar--foto ip-item-semfoto" ${attrsAmpliar} aria-label="Ver detalhes de ${escHtml(nomeNaLista)}" onclick="abrirFotoItem(this)"><i class="ic ic-diamond" aria-hidden="true"></i></button>`
              : `<div class="ip-item-avatar ip-item-semfoto" aria-hidden="true"><i class="ic ic-diamond" aria-hidden="true"></i></div>`
        const infoBtn = !fotosLigadas && item.descricao
          ? `<button type="button" class="ip-item-info-btn" ${attrsAmpliar} aria-label="Ver detalhes de ${escHtml(nomeNaLista)}" onclick="abrirFotoItem(this)"><i class="ic ic-info" aria-hidden="true"></i></button>`
          : ''
        const pesoTxt = config?.mostrar_peso ? formatarPeso(item.peso) : ''
        const detalhes = [
          item.destaque ? '<span class="item-selo-destaque"><i class="ic ic-diamond" aria-hidden="true"></i>Mais pedido</span>' : '',
          pesoTxt ? `<span class="ip-item-peso">${pesoTxt}</span>` : '',
          item.sobEncomenda ? '<span class="ip-item-encomenda"><i class="ic ic-clock" aria-hidden="true"></i>sob encomenda</span>' : ''
        ].filter(Boolean)
        return `
        <div class="ip-item ip-item--compacto">
          <div class="ip-item-topo">
            ${fotoHtml}
            <div class="ip-item-corpo">
              <div class="ip-item-info">
                <div class="ip-item-linha1">
                <span class="ip-item-nome">${escHtml(nomeNaLista)}${infoBtn}</span>
                ${item.descricao ? `<span class="ip-item-sub">${escHtml(item.descricao)}</span>` : ''}
                <span class="ip-item-pontos" aria-hidden="true"></span>
                <span class="ip-item-preco">${R$(item.preco)}</span>
                </div>
                ${detalhes.length ? `<div class="ip-item-meta">${detalhes.join('')}</div>` : ''}
              </div>
              ${qtdHtml}
            </div>
          </div>
        </div>`
      }).join('')}
      </div>
    </div>`
  }).join('')

  return `<!DOCTYPE html>
<html lang="pt-br">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escHtml(nome)} — Monte seu pedido</title>
<!-- Fonte carregada sem travar a 1ª renderização: o CSS_PEDIDO usava
     @import (que segura a tela em branco até a fonte terminar de baixar —
     ruim com rede lenta/instável, ex. wifi da loja). O truque
     media="print" faz o navegador não esperar por este <link> pra pintar
     a tela; assim que carrega, o onload troca pra media="all" e a fonte
     "encaixa" por cima do texto que já apareceu com a fonte de reserva
     (Plus Jakarta Sans/Caveat têm fallback genérico no CSS abaixo). Se a
     rede falhar, o cardápio simplesmente fica com a fonte de reserva —
     nunca mais em branco esperando. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${GOOGLE_FONTS_URL}" media="print" onload="this.media='all'">
<style>${CSS_PEDIDO}</style>
${!modoBalcao ? `<style>${CSS_MEU_PEDIDO}
</style>` : ''}
<style>${CSS_GRADE_PRODUTOS}</style>
<style>${CSS_CONVERSAO_COMUM}</style>
${!modoBalcao ? `<style>${CSS_CONVERSAO_ONLINE}</style>` : ''}
${modoRapido || pedidoDireto ? `<style>${blocoCssRapido}${cssBotaoVoltar}</style>` : ''}
</head>
<body${modoBalcao ? '' : ' class="ip-online"'}>
  ${!modoBalcao ? `
  <header class="ip-topo">
    <a class="ip-topo-voltar" href="/pedido" aria-label="Voltar para o início"><i class="ic ic-arrow ic-voltar" aria-hidden="true"></i>Início</a>
    <div class="ip-topo-titulo"><span class="ip-topo-marca">${escHtml(nome)}</span>${config.subtitulo ? ` <span class="ip-topo-sub">• ${escHtml(config.subtitulo)}</span>` : ''}</div>
    <button type="button" class="ip-topo-share" aria-label="Compartilhar este cardápio" onclick="compartilharCardapio()">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg>
    </button>
  </header>
` : ''}

  ${!modoBalcao && cardapioId === 'diaadia' && config.aviso_pedidos?.trim() ? `<div style="margin:12px 14px 0;padding:11px 14px;border-radius:14px;background:#fdeef2;color:#5f2d2f;font-weight:700;font-size:15px;text-align:center"><i class="ic ic-clock" aria-hidden="true"></i>${escHtml(config.aviso_pedidos.trim())}</div>` : ''}
  ${chipsNavHtml}
  ${avisoSemNumero}
  ${kitsHtml}
  ${gruposHtml}
  ${politicaHtml}

  <div class="ip-barra"${modoBalcao ? ' style="display:none;"' : ''}>
    ${!modoBalcao ? `<div id="ip-meu" class="ip-meu">
      <button type="button" class="ip-meu-topo" id="ip-meu-topo" aria-expanded="false" onclick="alternarMeuPedido()"><span>Meu pedido</span><span id="ip-meu-acao">Alterar<i class="ic ic-chevron ic-up ic-fim" aria-hidden="true"></i></span></button>
      <div id="ip-meu-chips" class="ip-meu-chips" onclick="alternarMeuPedido()"></div>
      <div class="ip-meu-tranq">Combinamos entrega e pagamento no WhatsApp</div>
      <div id="ip-meu-lista" class="ip-meu-lista" hidden></div>
    </div>` : ''}
    <div id="ip-aviso-minimo" class="ip-aviso-minimo" style="display:none;"></div>
    <div class="ip-barra-linha">
      <div class="ip-barra-info">
        <span id="ip-contador">0</span> <span id="ip-contador-rotulo">itens</span>
        <strong id="ip-total">R$ 0,00</strong>
      </div>
      <button type="button" class="ip-btn-enviar" id="ip-btn-enviar" disabled onclick="abrirConfirmacao()">${textoBotaoRevisar}</button>
    </div>
  </div>

  <div id="ip-modal-overlay" class="ip-modal-overlay" style="display:none;" onclick="if (event.target === this) fecharConfirmacao()">
    <div class="ip-modal-card">
      ${novoFluxoAtivo ? `
      <div id="ip-modal-conteudo">
        ${comEscolhaRecebimento ? `
        <div id="ip-etapa-recebimento" class="ip-etapa">
          <div class="ip-modal-titulo">Como você vai receber?</div>
          <div class="ip-opcoes">
            <button type="button" class="ip-opcao" onclick="escolherRecebimento('retirada')">
              <span class="ip-opcao-titulo"><i class="ic ic-bag" aria-hidden="true"></i>Retirar</span>
              <span class="ip-opcao-desc">Você busca o pedido com a gente</span>
            </button>
            <button type="button" class="ip-opcao" onclick="escolherRecebimento('entrega')">
              <span class="ip-opcao-titulo"><i class="ic ic-home" aria-hidden="true"></i>Receber em casa</span>
              <span class="ip-opcao-desc">A gente leva até você</span>
            </button>
          </div>
          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="fecharConfirmacao()">Voltar</button>
          </div>
        </div>

        <div id="ip-etapa-pagamento" class="ip-etapa" style="display:none;">
          <div class="ip-modal-titulo">Como deseja pagar?</div>
          <div class="ip-opcoes">
            <button type="button" class="ip-opcao" onclick="escolherPagamento('pix')">
              <span class="ip-opcao-titulo"><i class="ic ic-card" aria-hidden="true"></i>Pix agora</span>
              <span class="ip-opcao-desc">Pague na hora e mande o comprovante</span>
            </button>
            <button type="button" class="ip-opcao" onclick="escolherPagamento('depois')">
              <span class="ip-opcao-titulo"><i class="ic ic-clock" aria-hidden="true"></i>Pagar depois</span>
              <span class="ip-opcao-desc">Combine o pagamento na retirada</span>
            </button>
          </div>
          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="${comEscolhaRecebimento ? 'fecharConfirmacao()' : "irParaEtapa('recebimento')"}"><i class="ic ic-back" aria-hidden="true"></i>Voltar</button>
          </div>
        </div>` : ''}

        <div id="ip-etapa-endereco" class="ip-etapa" style="display:none;">
          <div class="ip-modal-titulo">Endereço de entrega</div>
          <div class="ip-endereco-form">
            <label class="ip-modal-cliente-campo"><span>Nome</span><input id="ip-end-nome" type="text" placeholder="Seu nome completo" autocomplete="name"></label>
            <label class="ip-modal-cliente-campo"><span>Endereço</span><input id="ip-end-rua" type="text" placeholder="Rua, avenida..." autocomplete="address-line1"></label>

            <label class="ip-modal-cliente-campo"><span>Número</span><input id="ip-end-numero" type="text" placeholder="Nº" autocomplete="off"></label>
            <label class="ip-modal-cliente-campo"><span>Complemento (se necessário)</span><input id="ip-end-complemento" type="text" placeholder="Apto, bloco... (opcional)" autocomplete="address-line2"></label>
            <label class="ip-modal-cliente-campo"><span>Bairro</span><input id="ip-end-bairro" type="text" placeholder="Bairro" autocomplete="off"></label>
            <label class="ip-modal-cliente-campo"><span>Ponto de referência (se necessário)</span><input id="ip-end-referencia" type="text" placeholder="Perto de... (opcional)" autocomplete="off"></label>
          </div>
          <div id="ip-endereco-erro" class="ip-endereco-erro" style="display:none;"></div>
          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarDoEndereco()"><i class="ic ic-back" aria-hidden="true"></i>Voltar</button>
            <button type="button" class="ip-modal-btn ip-modal-btn--confirmar" onclick="confirmarEndereco()">Continuar</button>
          </div>
        </div>

        <div id="ip-etapa-revisao" class="ip-etapa" style="display:none;">
          <div class="ip-modal-titulo">Seu pedido</div>
          <div id="ip-modal-itens" class="ip-modal-itens"></div>
          <div id="ip-revisao-produtos-linha" class="ip-modal-total ip-modal-total--sub" style="display:none;">
            <span>Produtos</span>
            <strong id="ip-revisao-produtos-valor">R$ 0,00</strong>
          </div>
          <div id="ip-revisao-entrega-linha" class="ip-modal-total ip-modal-total--sub" style="display:none;">
            <span>Entrega</span>
            <strong id="ip-revisao-entrega-valor">R$ 0,00</strong>
          </div>
          <div class="ip-modal-total">
            <span>Total</span>
            <strong id="ip-modal-total-valor">R$ 0,00</strong>
          </div>

          <div class="ip-revisao-resumo">
            <button type="button" class="ip-revisao-linha" id="ip-revisao-recebimento-btn" onclick="irParaEtapa('recebimento')">
              <span class="ip-revisao-linha-label">Recebimento</span>
              <span class="ip-revisao-linha-valor" id="ip-revisao-recebimento">—</span>
              <span class="ip-revisao-linha-trocar" id="ip-revisao-recebimento-trocar">trocar</span>
            </button>
            <button type="button" class="ip-revisao-linha" id="ip-revisao-endereco-linha" onclick="editarEndereco()" style="display:none;">
              <span class="ip-revisao-linha-label">Endereço</span>
              <span class="ip-revisao-linha-valor" id="ip-revisao-endereco">—</span>
              <span class="ip-revisao-linha-trocar">trocar</span>
            </button>
            <button type="button" class="ip-revisao-linha" id="ip-revisao-pagamento-btn" onclick="irParaEtapa('pagamento')">
              <span class="ip-revisao-linha-label">Pagamento</span>
              <span class="ip-revisao-linha-valor" id="ip-revisao-pagamento">—</span>
              <span class="ip-revisao-linha-trocar" id="ip-revisao-pagamento-trocar">trocar</span>
            </button>
          </div>

          <div id="ip-modal-pix" class="ip-modal-pix" style="display:none;">
            <div class="ip-modal-pix-titulo"><i class="ic ic-card" aria-hidden="true"></i> Pagar com Pix</div>
            <div class="ip-modal-pix-linha">
              <span id="ip-modal-pix-label">Valor a pagar agora</span>
              <strong id="ip-modal-pix-valor">R$ 0,00</strong>
            </div>
            <div id="ip-modal-pix-restante" class="ip-modal-pix-restante" style="display:none;"></div>
            ${htmlContaPix}
            <textarea id="ip-modal-pix-codigo" class="ip-modal-pix-codigo" readonly style="display:none;"></textarea>
            <button type="button" id="ip-modal-btn-pix" class="ip-modal-btn ip-modal-btn--pix" onclick="copiarCodigoPix()"><i class="ic ic-copy" aria-hidden="true"></i>Copiar código Pix</button>
            <div class="ip-modal-pix-dica">Cole em "Pix Copia e Cola" no app do seu banco. A chave é o WhatsApp da loja.</div>
          </div>
          <div id="ip-modal-pagamento-posterior" class="ip-modal-pagamento-posterior" style="display:none;">
            <div class="ip-modal-pix-titulo"><i class="ic ic-clock" aria-hidden="true"></i> Pagamento posterior</div>
            <div class="ip-modal-pagamento-posterior-sub">Sem Pix agora — combine o pagamento direto com a gente na retirada.</div>
          </div>
          <div id="ip-modal-politica" class="ip-modal-politica" style="display:none;"></div>

          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="fecharConfirmacao()">Voltar e editar</button>
            <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="mostrarInstrucaoEnvio()">Enviar pelo WhatsApp</button>
          </div>
        </div>
      </div>
      <div id="ip-modal-instrucao" class="ip-modal-instrucao">
        <div class="ip-modal-instrucao-seta"><i class="ic ic-arrow" aria-hidden="true"></i></div>
        <div class="ip-modal-instrucao-titulo">Quase lá!</div>
        <div class="ip-modal-instrucao-texto">
          O WhatsApp vai abrir com sua mensagem já pronta.<br>
          Pra ela chegar até nós, você precisa tocar no botão <b>verde de ENVIAR</b> lá dentro do WhatsApp.
        </div>
        <div class="ip-modal-instrucao-destaque">Procure a seta verde <i class="ic ic-send" aria-hidden="true"></i> e toque nela</div>
        <div class="ip-modal-instrucao-acoes">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarInstrucaoEnvio()">Voltar</button>
          <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="confirmarEnvio()">Abrir WhatsApp agora</button>
        </div>
      </div>
      <div id="ip-modal-sucesso" class="ip-modal-sucesso" style="display:none;">
        <div class="ip-modal-sucesso-check"><i class="ic ic-check" aria-hidden="true"></i></div>
        <div class="ip-modal-sucesso-texto">Pedido enviado!</div>
        <div class="ip-modal-sucesso-sub">Seu pedido foi encaminhado pelo WhatsApp.<br>Aguarde nossa confirmação.</div>
      </div>` : `
      <div id="ip-modal-conteudo">
        <div class="ip-modal-titulo">Confirme seu pedido</div>
        <div id="ip-modal-itens" class="ip-modal-itens"></div>
        <div class="ip-modal-total">
          <span>Total</span>
          <strong id="ip-modal-total-valor">R$ 0,00</strong>
        </div>
        ${modoBalcao ? `
        <div class="ip-modal-entrega">
          <label class="ip-modal-entrega-check">
            <input type="checkbox" id="ip-balcao-entrega-chk" onchange="recalcularTotalEPixBalcao()">
            <span><i class="ic ic-home" aria-hidden="true"></i>Esse pedido tem entrega${taxaEntrega > 0 ? ' (+' + taxaEntrega.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) + ')' : ''}?</span>
          </label>
        </div>` : ''}
        ${pagamentoAtivo ? `<div id="ip-modal-pix" class="ip-modal-pix" style="display:none;">
          <div class="ip-modal-pix-titulo"><i class="ic ic-card" aria-hidden="true"></i> Pagar com Pix</div>
          <div class="ip-modal-pix-linha">
            <span id="ip-modal-pix-label">Valor a pagar agora</span>
            <strong id="ip-modal-pix-valor">R$ 0,00</strong>
          </div>
          <div id="ip-modal-pix-restante" class="ip-modal-pix-restante" style="display:none;"></div>
          ${htmlContaPix}
          ${modoBalcao ? `
          <div id="ip-modal-pix-qr" class="ip-modal-pix-qr" style="display:none;"></div>
          <div class="ip-modal-pix-qr-legenda">Peça pro cliente apontar a câmera do banco pro QR acima</div>` : ''}
          <textarea id="ip-modal-pix-codigo" class="ip-modal-pix-codigo" readonly style="display:none;"></textarea>
          <button type="button" id="ip-modal-btn-pix" class="ip-modal-btn ip-modal-btn--pix" onclick="copiarCodigoPix()"><i class="ic ic-copy" aria-hidden="true"></i>Copiar código Pix</button>
          <div class="ip-modal-pix-dica">${modoBalcao ? 'Ou cole em "Pix Copia e Cola" no WhatsApp do cliente, se preferir.' : 'Cole em "Pix Copia e Cola" no app do seu banco. A chave é o WhatsApp da loja.'}</div>
        </div>` : ''}
        <div id="ip-modal-politica" class="ip-modal-politica" style="display:none;"></div>
        ${modoBalcao ? `
        <div class="ip-modal-cliente">
          <div id="ip-cliente-hint" class="ip-modal-cliente-hint">Nome e WhatsApp são opcionais — preencha só se for útil pra esse cliente.</div>
          <label class="ip-modal-cliente-campo">
            <span>Nome do cliente</span>
            <input id="ip-cliente-nome" type="text" placeholder="Nome completo (opcional)" autocomplete="off">
          </label>
          <label class="ip-modal-cliente-campo">
            <span>WhatsApp do cliente</span>
            <input id="ip-cliente-telefone" type="tel" placeholder="(21) 99999-9999 (opcional)" autocomplete="off">
          </label>
        </div>` : ''}
        <div class="ip-modal-acoes">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="fecharConfirmacao()">Voltar e editar</button>
          ${modoBalcao
            ? '<button type="button" class="ip-modal-btn ip-modal-btn--confirmar" onclick="finalizarPedidoBalcao()">Finalizar pedido</button>'
            : '<button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="mostrarInstrucaoEnvio()">Enviar pelo WhatsApp</button>'}
        </div>
      </div>
      ${!modoBalcao ? `
      <div id="ip-modal-instrucao" class="ip-modal-instrucao">
        <div class="ip-modal-instrucao-seta"><i class="ic ic-arrow" aria-hidden="true"></i></div>
        <div class="ip-modal-instrucao-titulo">Quase lá!</div>
        <div class="ip-modal-instrucao-texto">
          O WhatsApp vai abrir com sua mensagem já pronta.<br>
          Pra ela chegar até nós, você precisa tocar no botão <b>verde de ENVIAR</b> lá dentro do WhatsApp.
        </div>
        <div class="ip-modal-instrucao-destaque">Procure a seta verde <i class="ic ic-send" aria-hidden="true"></i> e toque nela</div>
        <div class="ip-modal-instrucao-acoes">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarInstrucaoEnvio()">Voltar</button>
          <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="confirmarEnvio()">Abrir WhatsApp agora</button>
        </div>
      </div>` : ''}
      <div id="ip-modal-sucesso" class="ip-modal-sucesso" style="display:none;">
        <div class="ip-modal-sucesso-check"><i class="ic ic-check" aria-hidden="true"></i></div>
        <div class="ip-modal-sucesso-texto">Pedido salvo!</div>
        <div class="ip-modal-sucesso-sub">Pode continuar com o próximo cliente.</div>
      </div>`}
    </div>
  </div>

  ${!modoBalcao ? `
  <div id="ip-checagem-banner" class="ip-checagem-banner">
    <div class="ip-checagem-texto">Você conseguiu enviar seu pedido no WhatsApp?</div>
    <div class="ip-checagem-acoes">
      <button type="button" class="ip-checagem-btn ip-checagem-btn--nao" onclick="reabrirWhatsApp()">Não, abrir de novo</button>
      <button type="button" class="ip-checagem-btn ip-checagem-btn--sim" onclick="confirmarEnvioConcluido()">Sim, enviei</button>
    </div>
  </div>` : ''}

  ${blocoHtmlRapido}
  ${blocoHtmlDireto}
  <div id="ip-foto-overlay" class="ip-foto-overlay" style="display:none;" onclick="if (event.target === this) fecharFotoItem()">
    <div class="ip-foto-card">
      <div class="ip-foto-imagem">
        <img id="ip-foto-img" src="" alt="">
        <div id="ip-foto-emoji" class="ip-foto-emoji" style="display:none;" aria-hidden="true"></div>
        <div class="ip-foto-tags">
          <span id="ip-foto-peso" class="ip-foto-tag ip-foto-tag--peso"></span>
          <span id="ip-foto-destaque" class="ip-foto-tag ip-foto-tag--destaque"><i class="ic ic-diamond" aria-hidden="true"></i>Mais pedido</span>
          <span id="ip-foto-encomenda" class="ip-foto-tag ip-foto-tag--encomenda"><i class="ic ic-clock" aria-hidden="true"></i>Sob encomenda</span>
        </div>
        <button type="button" class="ip-foto-fechar" onclick="fecharFotoItem()" aria-label="Fechar"><i class="ic ic-x" aria-hidden="true"></i></button>
      </div>
      <div class="ip-foto-legenda">
        <div id="ip-foto-nome" class="ip-foto-nome"></div>
        <div id="ip-foto-desc" class="ip-foto-desc"></div>
        <div id="ip-foto-preco" class="ip-foto-preco"></div>
      </div>
      <div id="ip-foto-compra" class="ip-foto-compra">
        <div class="ip-foto-qtd">
          <button type="button" aria-label="Diminuir quantidade" onclick="fotoQtd(-1)">−</button>
          <span id="ip-foto-qtd-val" aria-live="polite">1</span>
          <button type="button" aria-label="Aumentar quantidade" onclick="fotoQtd(1)">+</button>
        </div>
        <button type="button" id="ip-foto-add" class="ip-foto-add" onclick="fotoAdicionar()">Adicionar</button>
      </div>
    </div>
  </div>
  <div id="ip-toast" class="ip-toast" role="status" aria-live="polite"></div>

  <script>
    var ITENS = ${dadosJsonSeguro};
    var CATEGORIAS = ${JSON.stringify(grupos.map(g => g.categoria)).replace(/</g, '\\u003c')};
    var qtds = ITENS.map(function () { return 0 });
    var MINIMOS = ${minimosJsonSeguro};
    var KITS = ${kitsJsonSeguro};
    var kitsPedido = [];   // kits montados e já adicionados ao pedido (só balcão)
    var kitAtual = null;   // { fi: índice do formato, q: [qtd por sabor] }
    function kitTotal() { var n = 0; for (var i = 0; i < kitAtual.q.length; i++) n += kitAtual.q[i]; return n; }
    function kitPreco(f, q) {
      if (f.modo === 'fixo') return Math.ceil(f.precoFixo);
      var t = f.adicional;
      for (var i = 0; i < f.opcoes.length; i++) t += f.opcoes[i].preco * (q[i] || 0);
      return Math.ceil(Math.round(t * 100) / 100);
    }
    function abrirKit(fi) {
      kitAtual = { fi: fi, q: KITS[fi].opcoes.map(function () { return 0; }) };
      document.getElementById('kit-tit').textContent = KITS[fi].nome;
      kitRender();
      document.getElementById('kit-ov').style.display = 'flex';
      salvarCesta();
    }
    function fecharKit() { document.getElementById('kit-ov').style.display = 'none'; kitAtual = null; salvarCesta(); }
    function kitAlterar(oi, d) {
      var f = KITS[kitAtual.fi];
      var novo = kitAtual.q[oi] + d;
      if (novo < 0 || (d > 0 && kitTotal() >= f.capacidade)) return;
      kitAtual.q[oi] = novo;
      kitRender();
      salvarCesta();
    }
    function kitRender() {
      var f = KITS[kitAtual.fi], n = kitTotal(), lista = document.getElementById('kit-lista');
      lista.innerHTML = '';
      f.opcoes.forEach(function (o, oi) {
        var linha = document.createElement('div'); linha.className = 'kit-op';
        var nome = document.createElement('span');
        nome.textContent = o.nome;
        if (f.modo === 'soma') { var valorSabor = document.createElement('small'); valorSabor.textContent = fmtBRL(o.preco); nome.appendChild(valorSabor); }
        var q = document.createElement('div'); q.className = 'kit-q';
        var menos = document.createElement('button'); menos.type = 'button'; menos.textContent = '−'; menos.onclick = function () { kitAlterar(oi, -1); };
        var val = document.createElement('span'); val.textContent = kitAtual.q[oi];
        var mais = document.createElement('button'); mais.type = 'button'; mais.textContent = '+'; mais.onclick = function () { kitAlterar(oi, 1); };
        q.appendChild(menos); q.appendChild(val); q.appendChild(mais);
        linha.appendChild(nome); linha.appendChild(q); lista.appendChild(linha);
      });
      var falta = f.capacidade - n;
      document.getElementById('kit-prog').textContent = n + ' de ' + f.capacidade + (falta > 0 ? ' — faltam ' + falta : ' — caixa completa ✓');
      document.getElementById('kit-preco').textContent = fmtBRL(kitPreco(f, kitAtual.q));
      document.getElementById('kit-ok').disabled = falta !== 0;
    }
    function kitAdicionar() {
      var f = KITS[kitAtual.fi];
      if (kitTotal() !== f.capacidade) return;
      var comp = [], partes = [];
      for (var i = 0; i < f.opcoes.length; i++) {
        if (kitAtual.q[i] > 0) { comp.push({ uuid: f.opcoes[i].uuid, nome: f.opcoes[i].nome, qtd: kitAtual.q[i] }); partes.push(kitAtual.q[i] + 'x ' + f.opcoes[i].nome); }
      }
      kitsPedido.push({ formatoId: f.id, nome: f.nome, descricao: f.nome + ' (' + partes.join(', ') + ')', preco: kitPreco(f, kitAtual.q), componentes: comp, qtd: 1 });
      fecharKit(); renderKitsPedido(); atualizarResumo();
    }
    function removerKit(k) { kitsPedido.splice(k, 1); renderKitsPedido(); atualizarResumo(); }
    function qtdKit(k, d) { kitsPedido[k].qtd = Math.max(1, kitsPedido[k].qtd + d); renderKitsPedido(); atualizarResumo(); }
    function renderKitsPedido() {
      var sel = document.getElementById('kit-selecionados');
      if (sel) { sel.textContent = kitsPedido.reduce(function (n, k) { return n + k.qtd; }, 0) + ' no pedido'; sel.style.display = kitsPedido.length ? 'inline-block' : 'none'; }
      var el = document.getElementById('kit-lista-pedido'); if (!el) return;
      el.innerHTML = '';
      kitsPedido.forEach(function (k, ki) {
        var box = document.createElement('div'); box.className = 'kit-add';
        var novo = function (tag, classe, texto) { var x = document.createElement(tag); x.className = classe; if (texto !== undefined) x.textContent = texto; return x; };
        var linha = novo('div', 'kit-add-linha');
        linha.appendChild(novo('span', 'kit-add-nome', k.nome));
        linha.appendChild(novo('span', 'kit-add-total', fmtBRL(k.preco * k.qtd)));
        var itensCaixa = k.componentes.reduce(function (n, c) { return n + c.qtd; }, 0);
        var d = novo('div', 'kit-add-desc', itensCaixa + ' itens: ' + k.componentes.map(function (c) { return c.qtd + 'x ' + c.nome; }).join(', '));
        var pe = novo('div', 'kit-add-pe'), passo = novo('span', 'kit-q');
        var botao = function (sinal, delta) {
          var b = novo('button', '', sinal); b.type = 'button';
          b.setAttribute('aria-label', (delta > 0 ? 'Mais uma caixa: ' : 'Tirar uma caixa: ') + k.nome);
          b.onclick = function () { qtdKit(ki, delta); };
          return b;
        };
        passo.appendChild(botao('−', -1)); passo.appendChild(novo('span', '', k.qtd)); passo.appendChild(botao('+', 1));
        var rm = novo('button', 'kit-rm', 'Remover'); rm.type = 'button'; rm.onclick = function () { removerKit(ki); };
        pe.appendChild(passo); pe.appendChild(novo('span', 'kit-add-cada', fmtBRL(k.preco) + ' cada')); pe.appendChild(rm);
        box.appendChild(linha); box.appendChild(d); box.appendChild(pe); el.appendChild(box);
      });
    }
    var POLITICA_TEXTO = ${JSON.stringify(politicaTextoPlano)};
    var PRAZO_DIAS = ${diasPrazo};
    var PRAZO_POR_ITEM = ${JSON.stringify(prazoPorItem)};
    // Texto da política mostrado na revisão: se houver prazo por item (dia a dia), avisa quais itens
    // escolhidos pedem tempo de preparo; senão, só a política fixa (sinal etc.).
    function politicaAtual() {
      var partes = [];
      if (PRAZO_POR_ITEM && PRAZO_DIAS > 0) {
        var nomes = [];
        for (var pi = 0; pi < ITENS.length; pi++) { if (qtds[pi] > 0 && ITENS[pi].sob) nomes.push(ITENS[pi].nome); }
        if (nomes.length) {
          partes.push((nomes.length > 1 ? 'Itens sob encomenda no seu pedido' : 'Item sob encomenda no seu pedido') + ' (' + nomes.join(', ') + '): ' + (nomes.length > 1 ? 'pedem' : 'pede') + ' ' + PRAZO_DIAS + ' dia' + (PRAZO_DIAS === 1 ? '' : 's') + ' de antecedência para o preparo.');
        }
      }
      if (POLITICA_TEXTO) partes.push(POLITICA_TEXTO);
      return partes.join('\\n');
    }
    var NUMERO = ${JSON.stringify(numero)};
    var MODO_BALCAO = ${JSON.stringify(!!modoBalcao)};
    var CARDAPIO_ID = ${JSON.stringify(cardapioId)};
    var CHAVE_PIX = ${JSON.stringify(chavePix)};
    var NOME_PIX = ${JSON.stringify(nomeRecebedorPix)};
    var CIDADE_PIX = ${JSON.stringify(cidadeRecebedorPix)};
    var SINAL_ATIVO = ${JSON.stringify(sinalAtivo)};
    var SINAL_FRACAO = ${JSON.stringify(sinalFracao)};
    var PAGAMENTO_ATIVO = ${JSON.stringify(pagamentoAtivo)};
    var CATEGORIA_FESTA = 'FESTA';
    var COM_ESCOLHA_RECEBIMENTO = ${JSON.stringify(comEscolhaRecebimento)};
    var TAXA_ENTREGA = ${JSON.stringify(taxaEntrega)};
    setTimeout(function () { atualizarMeuPedido(); }, 0);
    var API_PEDIDO = ${JSON.stringify(apiPedido && !modoBalcao && !pedidoDireto ? apiPedido : '')};

    // ── "ler mais" só aparece quando a descrição realmente estoura uma linha. ──
    Array.prototype.forEach.call(document.querySelectorAll('.ip-item-desc'), function (desc) {
      if (desc.scrollHeight <= desc.clientHeight + 1) return;
      var link = desc.nextElementSibling;
      if (!link || !link.classList.contains('ip-item-ler-mais')) return;
      link.style.display = 'inline-block';
      link.addEventListener('click', function () {
        var aberto = desc.classList.toggle('expandido');
        link.textContent = aberto ? 'ler menos' : 'ler mais';
      });
    });

    // ── Lightbox da foto do item: toque no avatar abre a foto ampliada. ──
    function abrirFotoItem(el) {
      var img = el.querySelector('img');
      var emojiItem = el.getAttribute('data-emoji') || '';
      if (!img && !emojiItem) return;
      var nome = el.getAttribute('data-nome') || '';
      var fotoGrande = document.getElementById('ip-foto-img');
      var emojiBox = document.getElementById('ip-foto-emoji');
      if (img) {
        fotoGrande.src = img.src;
        fotoGrande.alt = nome ? nome + ' ampliada' : 'Foto do produto ampliada';
        fotoGrande.style.display = 'block';
        emojiBox.style.display = 'none';
      } else {
        fotoGrande.style.display = 'none';
        emojiBox.innerHTML = '<i class="ic ic-diamond" aria-hidden="true"></i>';
        emojiBox.style.display = 'flex';
      }
      document.getElementById('ip-foto-nome').textContent = nome;
      var descricao = el.getAttribute('data-descricao') || '';
      var descricaoEl = document.getElementById('ip-foto-desc');
      descricaoEl.textContent = descricao;
      descricaoEl.style.display = descricao ? 'block' : 'none';
      var peso = el.getAttribute('data-peso') || '';
      var pesoEl = document.getElementById('ip-foto-peso');
      pesoEl.textContent = peso;
      pesoEl.style.display = peso ? 'block' : 'none';
      document.getElementById('ip-foto-destaque').style.display = el.getAttribute('data-destaque') === 'true' ? 'inline-flex' : 'none';
      document.getElementById('ip-foto-encomenda').style.display = el.getAttribute('data-sob-encomenda') === 'true' ? 'inline-flex' : 'none';
      document.getElementById('ip-foto-preco').textContent = el.getAttribute('data-preco') || '';
      fotoIdx = parseInt(el.getAttribute('data-idx'), 10);
      if (isNaN(fotoIdx) || !ITENS[fotoIdx]) fotoIdx = -1;
      fotoQtdSel = 1;
      document.getElementById('ip-foto-compra').style.display = fotoIdx >= 0 ? 'flex' : 'none';
      fotoAtualizarRotulo();
      document.getElementById('ip-foto-overlay').style.display = 'flex';
    }
    function fecharFotoItem() {
      document.getElementById('ip-foto-overlay').style.display = 'none';
    }
    // ── Compra dentro do modal de detalhe: escolhe a quantidade e adiciona sem fechar a janela antes ──
    var fotoIdx = -1, fotoQtdSel = 1;
    function fotoAtualizarRotulo() {
      document.getElementById('ip-foto-qtd-val').textContent = fotoQtdSel;
      document.getElementById('ip-foto-add').textContent = fotoIdx >= 0 ? 'Adicionar • ' + fmtBRL(ITENS[fotoIdx].preco * fotoQtdSel) : 'Adicionar';
    }
    function fotoQtd(delta) {
      fotoQtdSel = Math.max(1, Math.min(99, fotoQtdSel + delta));
      fotoAtualizarRotulo();
    }
    function fotoAdicionar() {
      if (fotoIdx < 0) return;
      var nomeAdd = ITENS[fotoIdx].nome, qtdAdd = fotoQtdSel;
      alterarQtd(fotoIdx, qtdAdd);
      fecharFotoItem();
      mostrarToast('✓ ' + qtdAdd + '× ' + nomeAdd + ' adicionado');
    }
    var toastTimer = null;
    function mostrarToast(msg) {
      var el = document.getElementById('ip-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2200);
    }
    // Compartilhar o cardápio (ícone do cabeçalho): folha do celular ou, na falta dela, copia o link.
    function compartilharCardapio() {
      var url = location.href.split('#')[0];
      var dados = { title: document.title, text: 'Dá uma olhada no cardápio 🍫', url: url };
      if (navigator.share) { navigator.share(dados).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { mostrarToast('Link copiado!'); }).catch(function () { mostrarToast(url); });
      } else { mostrarToast(url); }
    }

    // ── "Leve junto para adoçar": 2–3 sugestões que ainda não estão no pedido (mais pedidos e categorias novas primeiro) ──
    function sugestoesLeveJunto(max) {
      var catsNoPedido = {}, i;
      for (i = 0; i < ITENS.length; i++) if (qtds[i] > 0) catsNoPedido[ITENS[i].categoria] = 1;
      var cand = [];
      for (i = 0; i < ITENS.length; i++) if (!(qtds[i] > 0) && !ITENS[i].sob) cand.push(i);
      var pontos = function (k) { return (catsNoPedido[ITENS[k].categoria] ? 0 : 2) + (ITENS[k].dest ? 1 : 0); };
      cand.sort(function (a, b) { var d = pontos(b) - pontos(a); if (d !== 0) return d;
        var ra = ITENS[a].rk >= 0 ? ITENS[a].rk : 1e9, rb = ITENS[b].rk >= 0 ? ITENS[b].rk : 1e9;
        return ra !== rb ? ra - rb : ITENS[a].preco - ITENS[b].preco; });
      return cand.slice(0, max);
    }
    function montarLeveJunto(aposAdicionar) {
      var ids = sugestoesLeveJunto(3);
      if (!ids.length) return null;
      var box = document.createElement('div'); box.className = 'ip-leve';
      var tit = document.createElement('div'); tit.className = 'ip-leve-tit'; tit.textContent = 'Leve junto para adoçar';
      var faixa = document.createElement('div'); faixa.className = 'ip-leve-faixa';
      ids.forEach(function (k) {
        var card = document.createElement('div'); card.className = 'ip-leve-card';
        var nm = document.createElement('div'); nm.className = 'ip-leve-nome'; nm.textContent = ITENS[k].nome;
        var pr = document.createElement('div'); pr.className = 'ip-leve-preco'; pr.textContent = fmtBRL(ITENS[k].preco);
        var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ip-leve-add'; bt.textContent = '+ Adicionar';
        bt.setAttribute('aria-label', 'Adicionar ' + ITENS[k].nome);
        bt.onclick = function () { alterarQtd(k, 1); if (aposAdicionar) aposAdicionar(); };
        card.appendChild(nm); card.appendChild(pr); card.appendChild(bt); faixa.appendChild(card);
      });
      box.appendChild(tit); box.appendChild(faixa);
      return box;
    }
    // ── Lista editável dentro das gavetas de fechamento (botões − e + de 44px) ──
    var EDITOR = null; // { itens, leve, aoMudar, aoEsvaziar }
    function editorDesenhar() {
      if (!EDITOR) return;
      var cont = EDITOR.itens, tem = false;
      cont.innerHTML = '';
      ITENS.forEach(function (item, i) {
        if (!(qtds[i] > 0)) return;
        tem = true;
        var linha = document.createElement('div'); linha.className = 'ip-ed-linha';
        var info = document.createElement('div'); info.className = 'ip-ed-info';
        var nm = document.createElement('span'); nm.className = 'ip-ed-nome'; nm.textContent = item.nome;
        var pr = document.createElement('span'); pr.className = 'ip-ed-preco'; pr.textContent = fmtBRL(item.preco * qtds[i]);
        info.appendChild(nm); info.appendChild(pr);
        var menos = document.createElement('button'); menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Tirar um: ' + item.nome);
        var mais = document.createElement('button'); mais.type = 'button'; mais.textContent = '+'; mais.setAttribute('aria-label', 'Mais um: ' + item.nome);
        var qt = document.createElement('b'); qt.textContent = qtds[i];
        menos.onclick = function () { alterarQtd(i, -1); editorDesenhar(); };
        mais.onclick = function () { alterarQtd(i, 1); editorDesenhar(); };
        linha.appendChild(info); linha.appendChild(menos); linha.appendChild(qt); linha.appendChild(mais);
        cont.appendChild(linha);
      });
      EDITOR.leve.innerHTML = '';
      if (!tem) { if (EDITOR.aoEsvaziar) EDITOR.aoEsvaziar(); return; }
      var lv = montarLeveJunto(editorDesenhar);
      if (lv) EDITOR.leve.appendChild(lv);
      if (EDITOR.aoMudar) EDITOR.aoMudar();
    }

    // ── Pix "copia e cola" (BR Code / EMV, padrão Banco Central) ──────────
    // Duplicado aqui (em vez de importado) porque este arquivo é um HTML
    // autossuficiente — precisa funcionar aberto direto do celular, sem
    // servidor, sem internet e sem módulos JS.
    function pixCampo(id, valor) {
      var tamanho = String(valor.length).padStart(2, '0');
      return id + tamanho + valor;
    }
    function pixCrc16(texto) {
      var crc = 0xffff;
      for (var i = 0; i < texto.length; i++) {
        crc ^= texto.charCodeAt(i) << 8;
        for (var j = 0; j < 8; j++) {
          crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
      }
      return crc.toString(16).toUpperCase().padStart(4, '0');
    }
    function montarPayloadPix(valor, identificador) {
      if (!CHAVE_PIX) return '';
      var conta = pixCampo('00', 'BR.GOV.BCB.PIX') + pixCampo('01', CHAVE_PIX);
      var payload = pixCampo('00', '01') + pixCampo('01', '11') + pixCampo('26', conta) + pixCampo('52', '0000') + pixCampo('53', '986');
      var valorNum = Number(valor || 0);
      if (valorNum > 0) payload += pixCampo('54', valorNum.toFixed(2));
      var idLimpo = String(identificador || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
      payload += pixCampo('58', 'BR') + pixCampo('59', NOME_PIX) + pixCampo('60', CIDADE_PIX) + pixCampo('62', pixCampo('05', idLimpo));
      var semCrc = payload + '6304';
      return semCrc + pixCrc16(semCrc);
    }
    function copiarCodigoPix() {
      var campo = document.getElementById('ip-modal-pix-codigo');
      var btn = document.getElementById('ip-modal-btn-pix');
      var marcarCopiado = function () {
        btn.innerHTML = '<i class="ic ic-check" aria-hidden="true"></i>Código copiado';
        btn.classList.add('copiado');
        setTimeout(function () { btn.innerHTML = '<i class="ic ic-copy" aria-hidden="true"></i>Copiar código Pix'; btn.classList.remove('copiado'); }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(marcarCopiado).catch(function () {
          campo.select();
          document.execCommand('copy');
          marcarCopiado();
        });
      } else {
        campo.select();
        document.execCommand('copy');
        marcarCopiado();
      }
    }

    // ── QR Code do Pix (só no modo balcão — o cliente aponta a câmera do
    // banco pra tela e paga na hora, sem precisar copiar nada). Lib de
    // terceiros embutida (ver comentário no topo do arquivo-fonte) pra
    // funcionar 100% offline, sem CDN.
    ${modoBalcao ? QRCODE_LIB_JS : ''}
    function renderizarQrPix(payload) {
      var box = document.getElementById('ip-modal-pix-qr');
      if (!box) return;
      if (!payload || typeof qrcode !== 'function') { box.style.display = 'none'; box.innerHTML = ''; return; }
      var svg = null;
      for (var tipo = 4; tipo <= 24 && !svg; tipo++) {
        try {
          var qr = qrcode(tipo, 'M');
          qr.addData(payload);
          qr.make();
          svg = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
        } catch (e) { svg = null; }
      }
      if (svg) { box.innerHTML = svg; box.style.display = 'flex'; }
      else { box.innerHTML = ''; box.style.display = 'none'; }
    }

    function fmtBRL(v) {
      return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function subtotaisPorCategoria() {
      var dados = {};
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var cat = ITENS[i].categoria;
          if (!dados[cat]) dados[cat] = { valor: 0, unidades: 0 };
          dados[cat].valor += ITENS[i].preco * qtds[i];
          dados[cat].unidades += qtds[i];
        }
      }
      return dados;
    }
    function pendenciasMinimo() {
      var atuais = subtotaisPorCategoria();
      var pendencias = [];
      for (var cat in MINIMOS) {
        var min = MINIMOS[cat];
        var atual = atuais[cat] || { valor: 0, unidades: 0 };
        if (atual.unidades === 0) continue; // categoria sem nenhum item selecionado ainda — nada a cobrar
        var faltaValor = min.valor > 0 && atual.valor < min.valor ? (min.valor - atual.valor) : 0;
        var faltaUnidades = min.unidades > 0 && atual.unidades < min.unidades ? (min.unidades - atual.unidades) : 0;
        if (faltaValor > 0 || faltaUnidades > 0) {
          pendencias.push({ categoria: cat, faltaValor: faltaValor, faltaUnidades: faltaUnidades });
        }
      }
      return pendencias;
    }
    function atualizarBadgesCategorias() {
      var porCategoria = {};
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var cat = ITENS[i].categoria;
          porCategoria[cat] = (porCategoria[cat] || 0) + qtds[i];
        }
      }
      for (var c = 0; c < CATEGORIAS.length; c++) {
        var el = document.getElementById('ip-cat-selecionados-' + c);
        if (!el) continue;
        var qtd = porCategoria[CATEGORIAS[c]] || 0;
        var chip = document.getElementById('ip-chip-' + c);
        if (chip) { if (qtd > 0) chip.setAttribute('data-n', qtd); else chip.removeAttribute('data-n'); }
        if (qtd > 0) {
          el.textContent = '✓ ' + qtd;
          el.style.display = 'inline-block';
        } else {
          el.style.display = 'none';
        }
      }
    }
    // Acordeão: abre só a categoria escolhida e recolhe as outras.
    function abrirSomenteCategoria(idx) {
      var blocos = document.querySelectorAll('.categoria-bloco[id^="ip-cat-"]');
      for (var i = 0; i < blocos.length; i++) blocos[i].classList.toggle('aberta', i === idx);
      var kitBloco = document.getElementById('kit-sec');
      if (kitBloco) kitBloco.classList.remove('aberta');
      var chips = document.querySelectorAll('.ip-cat-chip');
      chips.forEach(function (chip, i) { chip.classList.toggle('ativo', i === idx); });
    }
    function rolarAteCategoria(idx) {
      var bloco = document.getElementById('ip-cat-' + idx);
      if (!bloco) return;
      var navEl = document.getElementById('ip-cat-nav');
      var offset = navEl ? navEl.offsetHeight + 8 : 8;
      var y = bloco.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
    function toggleCategoria(idx) {
      var bloco = document.getElementById('ip-cat-' + idx);
      if (!bloco) return;
      if (bloco.classList.contains('aberta')) { bloco.classList.remove('aberta'); return; }
      abrirSomenteCategoria(idx);
      rolarAteCategoria(idx);   // as outras encolheram: leva a escolhida pro topo
    }
    // "Monte seu kit" abre/fecha como as categorias (e recolhe as outras ao abrir)
    function toggleKits() {
      var bloco = document.getElementById('kit-sec');
      if (!bloco) return;
      if (bloco.classList.contains('aberta')) { bloco.classList.remove('aberta'); return; }
      abrirSomenteCategoria(-1);
      bloco.classList.add('aberta');
      var navEl = document.getElementById('ip-cat-nav');
      var offset = navEl ? navEl.offsetHeight + 8 : 8;
      window.scrollTo({ top: bloco.getBoundingClientRect().top + window.pageYOffset - offset, behavior: 'smooth' });
    }
    function irParaCategoria(idx) {
      abrirSomenteCategoria(idx);
      rolarAteCategoria(idx);
    }
    function alterarQtd(idx, delta) {
      qtds[idx] = Math.max(0, qtds[idx] + delta);
      document.getElementById('qtd-' + idx).value = qtds[idx];
      atualizarResumo();
    }
    // ── Digitar a quantidade direto no campo (em vez de só usar +/-) ──
    // A cada tecla já soma no total (não precisa confirmar/sair do campo).
    // Só aceita dígitos — qualquer outra tecla é limpa na hora.
    function digitarQtd(el, idx) {
      var digitos = el.value.replace(/[^0-9]/g, '');
      if (digitos.length > 1) digitos = digitos.replace(/^0+/, '') || '0';
      el.value = digitos;
      qtds[idx] = digitos === '' ? 0 : parseInt(digitos, 10);
      atualizarResumo();
    }
    // Ao sair do campo (ou apertar Enter), se ficou vazio volta pra "0".
    function finalizarQtd(el, idx) {
      if (el.value === '') { el.value = '0'; qtds[idx] = 0; }
      atualizarResumo();
    }
    // Item com quantidade 0 mostra só "+ Adicionar"; com 1+ (ou com o campo em
    // edição, pra não sumir enquanto a pessoa digita) mostra o contador − N +.
    function sincronizarQtdUI() {
      for (var i = 0; i < ITENS.length; i++) {
        var inp = document.getElementById('qtd-' + i);
        if (!inp || !inp.parentNode) continue;
        inp.parentNode.classList.toggle('tem-qtd', qtds[i] > 0 || document.activeElement === inp);
      }
    }
    function atualizarResumo() {
      var total = 0, totalItens = 0;
      for (var i = 0; i < ITENS.length; i++) { total += ITENS[i].preco * qtds[i]; totalItens += qtds[i]; }
      for (var kt = 0; kt < kitsPedido.length; kt++) { total += kitsPedido[kt].preco * kitsPedido[kt].qtd; totalItens += kitsPedido[kt].qtd; }
      document.getElementById('ip-total').textContent = fmtBRL(total);
      document.getElementById('ip-contador').textContent = totalItens;
      document.getElementById('ip-contador-rotulo').textContent = totalItens === 1 ? 'item' : 'itens';
      atualizarBadgesCategorias();
      sincronizarQtdUI();

      var pendencias = pendenciasMinimo();
      var avisoEl = document.getElementById('ip-aviso-minimo');
      if (pendencias.length) {
        avisoEl.innerHTML = pendencias.map(function (p) {
          var partes = [];
          if (p.faltaValor > 0) partes.push(fmtBRL(p.faltaValor));
          if (p.faltaUnidades > 0) partes.push(p.faltaUnidades + ' un.');
          return '<i class="ic ic-alert" aria-hidden="true"></i>Faltam ' + partes.join(' e ') + ' em <b>' + p.categoria + '</b> pra atingir o pedido mínimo dessa categoria.';
        }).join('<br>');
        avisoEl.style.display = 'block';
      } else {
        avisoEl.style.display = 'none';
      }
      document.getElementById('ip-btn-enviar').disabled = totalItens === 0 || pendencias.length > 0;
      ${modoBalcao ? `var barraBalcao = document.querySelector('.ip-barra');
      if (barraBalcao) barraBalcao.style.display = totalItens > 0 ? '' : 'none';
      document.body.style.paddingBottom = totalItens > 0 ? '' : '24px';` : ''}
      atualizarMeuPedido();
      salvarCesta();
    }
    // ── "Meu pedido": o que foi marcado fica sempre à vista, mesmo rolando a tela. ──
    function alternarMeuPedido() {
      var lista = document.getElementById('ip-meu-lista');
      lista.hidden = !lista.hidden;
      atualizarMeuPedido();
    }
    function atualizarMeuPedido() {
      var caixa = document.getElementById('ip-meu');
      if (!caixa) return; // balcão
      var chips = document.getElementById('ip-meu-chips'), lista = document.getElementById('ip-meu-lista');
      var barra = caixa.parentNode, tem = false;
      chips.innerHTML = ''; lista.innerHTML = '';
      var criar = function (tag, classe, texto) {
        var el = document.createElement(tag);
        if (classe) el.className = classe;
        if (texto !== undefined) el.textContent = texto;
        return el;
      };
      ITENS.forEach(function (item, i) {
        if (!(qtds[i] > 0)) return;
        tem = true;
        chips.appendChild(criar('span', 'ip-meu-chip', qtds[i] + '× ' + item.nome));
        var linha = criar('div', 'ip-meu-linha');
        linha.appendChild(criar('span', 'ip-meu-nome', item.nome));
        var menos = criar('button', '', '−'), mais = criar('button', '', '+');
        menos.type = mais.type = 'button';
        menos.setAttribute('aria-label', 'Tirar um: ' + item.nome);
        mais.setAttribute('aria-label', 'Mais um: ' + item.nome);
        menos.onclick = function () { alterarQtd(i, -1); };
        mais.onclick = function () { alterarQtd(i, 1); };
        linha.appendChild(menos);
        linha.appendChild(criar('b', '', String(qtds[i])));
        linha.appendChild(mais);
        lista.appendChild(linha);
      });
      if (!tem) lista.hidden = true;
      if (tem && !lista.hidden) { var leveBox = montarLeveJunto(null); if (leveBox) lista.appendChild(leveBox); }
      chips.style.display = lista.hidden ? 'flex' : 'none';
      document.getElementById('ip-meu-acao').innerHTML = lista.hidden ? 'Alterar<i class="ic ic-chevron ic-up ic-fim" aria-hidden="true"></i>' : 'Fechar<i class="ic ic-chevron ic-fim" aria-hidden="true"></i>';
      document.getElementById('ip-meu-topo').setAttribute('aria-expanded', String(!lista.hidden));
      barra.style.display = tem ? 'flex' : 'none';
      document.body.style.paddingBottom = tem ? (barra.offsetHeight + 28) + 'px' : '24px';
    }
    var ultimoResumo = null;
    ${novoFluxoAtivo ? `
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo NOVO — só no cardápio Dia a dia, cliente final: produtos →
    // como receber → (endereço, se entrega) → forma de pagamento →
    // revisão → WhatsApp. Cada etapa é um bloco dentro do mesmo modal.
    // ═══════════════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo NOVO — cliente final, Dia a dia e Festa: produtos → (como
    // receber, só no Dia a dia) → endereço (sempre que houver entrega) →
    // forma de pagamento (só no Dia a dia) → revisão → WhatsApp.
    // No Festa não existe escolha de recebimento — é sempre entrega — e a
    // taxa nunca tem valor fixo (TAXA_ENTREGA vem 0 do gerador), sempre
    // "a combinar" no WhatsApp, porque depende do caso.
    // ═══════════════════════════════════════════════════════════════════
    var pedidoRecebimento = null; // 'retirada' | 'entrega'
    var pedidoPagamento = null;   // 'pix' | 'depois'
    var pedidoEndereco = null;
    var etapaAtual = COM_ESCOLHA_RECEBIMENTO ? 'recebimento' : 'endereco';
    var enderecoOrigem = null; // 'recebimento' | 'revisao' | null (veio direto do carrinho)

    function mostrarEtapa(nomeEtapa) {
      ['recebimento', 'pagamento', 'endereco', 'revisao'].forEach(function (e) {
        var el = document.getElementById('ip-etapa-' + e);
        if (el) el.style.display = (e === nomeEtapa) ? 'block' : 'none';
      });
      etapaAtual = nomeEtapa;
    }
    function irParaEtapa(nomeEtapa) { mostrarEtapa(nomeEtapa); }

    function abrirConfirmacao() {
      var linhas = [], total = 0, itensSelecionados = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var subtotal = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(subtotal));
          total += subtotal;
          itensSelecionados.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, categoria: ITENS[i].categoria, qtd: qtds[i], subtotal: subtotal });
        }
      }
      if (!itensSelecionados.length) return;
      if (pendenciasMinimo().length) return;
      if (!NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }

      ultimoResumo = { linhas: linhas, total: total, itens: itensSelecionados };
      pedidoPagamento = null;
      pedidoEndereco = null;
      enderecoOrigem = null;

      if (COM_ESCOLHA_RECEBIMENTO) {
        // Dia a dia: nada de Retirar/Receber; combina no WhatsApp
        pedidoRecebimento = 'retirada';
        mostrarEtapa('pagamento');
      } else {
        // Festa: não existe retirada, já entra direto no endereço.
        pedidoRecebimento = 'entrega';
        mostrarEtapa('endereco');
      }
      document.getElementById('ip-modal-conteudo').style.display = 'block';
      document.getElementById('ip-modal-sucesso').style.display = 'none';
      var elInstrucaoAbrir = document.getElementById('ip-modal-instrucao');
      if (elInstrucaoAbrir) elInstrucaoAbrir.style.display = 'none';
      document.getElementById('ip-modal-overlay').style.display = 'flex';
    }
    function fecharConfirmacao() {
      document.getElementById('ip-modal-overlay').style.display = 'none';
    }
    function voltarInstrucaoEnvio() {
      document.getElementById('ip-modal-instrucao').style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'block';
    }
    function voltarDoEndereco() {
      if (enderecoOrigem === 'revisao') {
        montarRevisao();
        mostrarEtapa('revisao');
      } else if (COM_ESCOLHA_RECEBIMENTO) {
        mostrarEtapa('recebimento');
      } else {
        fecharConfirmacao();
      }
    }
    function editarEndereco() {
      enderecoOrigem = 'revisao';
      mostrarEtapa('endereco');
    }

    function escolherRecebimento(valor) {
      pedidoRecebimento = valor;
      if (valor === 'retirada') {
        mostrarEtapa('pagamento');
      } else {
        enderecoOrigem = 'recebimento';
        mostrarEtapa('endereco');
      }
    }
    function escolherPagamento(valor) {
      pedidoPagamento = valor;
      montarRevisao();
      mostrarEtapa('revisao');
    }
    function confirmarEndereco() {
      var campos = {
        nome: document.getElementById('ip-end-nome').value.trim(),
        rua: document.getElementById('ip-end-rua').value.trim(),
        numero: document.getElementById('ip-end-numero').value.trim(),
        complemento: document.getElementById('ip-end-complemento').value.trim(),
        bairro: document.getElementById('ip-end-bairro').value.trim(),
        referencia: document.getElementById('ip-end-referencia').value.trim()
      };
      var obrigatorios = [
        ['ip-end-nome', campos.nome], ['ip-end-rua', campos.rua],
        ['ip-end-numero', campos.numero], ['ip-end-bairro', campos.bairro]
      ];
      var faltando = false;
      obrigatorios.forEach(function (par) {
        var el = document.getElementById(par[0]);
        var vazio = !par[1];
        el.classList.toggle('ip-input-erro', vazio);
        if (vazio) faltando = true;
      });
      var erroEl = document.getElementById('ip-endereco-erro');
      if (faltando) {
        erroEl.textContent = 'Preencha nome, endereço, número e bairro pra continuar.';
        erroEl.style.display = 'block';
        return;
      }
      erroEl.style.display = 'none';
      pedidoEndereco = campos;
      pedidoPagamento = 'pix'; // entrega sempre paga por Pix — não existe "entrega + pagar depois"
      montarRevisao();
      mostrarEtapa('revisao');
    }
    function enderecoResumoTexto() {
      if (!pedidoEndereco) return '';
      var p = pedidoEndereco;
      var partes = [p.rua + ', ' + p.numero];
      if (p.complemento) partes.push(p.complemento);
      partes.push(p.bairro);
      if (p.referencia) partes.push('Ref.: ' + p.referencia);
      return partes.join(' — ');
    }

    function montarRevisao() {
      var produtos = ultimoResumo.total;
      var temEntrega = pedidoRecebimento === 'entrega';
      var taxa = temEntrega ? TAXA_ENTREGA : 0;
      var totalGeral = produtos + taxa;

      var itensEl = document.getElementById('ip-modal-itens');
      itensEl.innerHTML = '';
      ultimoResumo.itens.forEach(function (it) {
        var linha = document.createElement('div');
        linha.className = 'ip-modal-item';
        var nomeSpan = document.createElement('span');
        nomeSpan.textContent = it.qtd + 'x ' + it.nome;
        var precoSpan = document.createElement('span');
        precoSpan.textContent = fmtBRL(it.subtotal);
        linha.appendChild(nomeSpan);
        linha.appendChild(precoSpan);
        itensEl.appendChild(linha);
      });

      var produtosLinha = document.getElementById('ip-revisao-produtos-linha');
      var entregaLinha = document.getElementById('ip-revisao-entrega-linha');
      if (temEntrega) {
        document.getElementById('ip-revisao-produtos-valor').textContent = fmtBRL(produtos);
        document.getElementById('ip-revisao-entrega-valor').textContent = taxa > 0 ? fmtBRL(taxa) : 'A combinar';
        produtosLinha.style.display = 'flex';
        entregaLinha.style.display = 'flex';
      } else {
        produtosLinha.style.display = 'none';
        entregaLinha.style.display = 'none';
      }
      document.getElementById('ip-modal-total-valor').textContent = fmtBRL(totalGeral);

      document.getElementById('ip-revisao-recebimento').textContent = temEntrega ? 'Entrega' : 'Retirada';
      var recebimentoTrocar = document.getElementById('ip-revisao-recebimento-trocar');
      var recebimentoBtn = document.getElementById('ip-revisao-recebimento-btn');
      if (COM_ESCOLHA_RECEBIMENTO && recebimentoBtn) recebimentoBtn.style.display = 'none';
      if (COM_ESCOLHA_RECEBIMENTO) {
        if (recebimentoTrocar) recebimentoTrocar.style.display = 'inline';
        if (recebimentoBtn) recebimentoBtn.style.pointerEvents = 'auto';
      } else {
        if (recebimentoTrocar) recebimentoTrocar.style.display = 'none';
        if (recebimentoBtn) recebimentoBtn.style.pointerEvents = 'none';
      }

      var enderecoLinha = document.getElementById('ip-revisao-endereco-linha');
      if (temEntrega) {
        document.getElementById('ip-revisao-endereco').textContent = enderecoResumoTexto();
        enderecoLinha.style.display = 'flex';
      } else {
        enderecoLinha.style.display = 'none';
      }

      var pagamentoTrocar = document.getElementById('ip-revisao-pagamento-trocar');
      var pagamentoBtn = document.getElementById('ip-revisao-pagamento-btn');
      if (temEntrega) {
        document.getElementById('ip-revisao-pagamento').textContent = 'Pix';
        if (pagamentoTrocar) pagamentoTrocar.style.display = 'none';
        if (pagamentoBtn) pagamentoBtn.style.pointerEvents = 'none';
      } else {
        document.getElementById('ip-revisao-pagamento').textContent = pedidoPagamento === 'pix' ? 'Pix agora' : 'Pagar depois';
        if (pagamentoTrocar) pagamentoTrocar.style.display = 'inline';
        if (pagamentoBtn) pagamentoBtn.style.pointerEvents = 'auto';
      }

      var pixEl = document.getElementById('ip-modal-pix');
      var posteriorEl = document.getElementById('ip-modal-pagamento-posterior');
      ultimoResumo.valorPix = 0;
      ultimoResumo.valorRestante = 0;
      ultimoResumo.cobrarSinal = false;

      if (pedidoPagamento === 'pix' && CHAVE_PIX && totalGeral > 0) {
        var cobrarSinal = SINAL_ATIVO && SINAL_FRACAO > 0;
        var valorPix = cobrarSinal ? totalGeral * SINAL_FRACAO : totalGeral;
        var valorRestante = cobrarSinal ? totalGeral - valorPix : 0;
        var percentualExibido = Math.round(SINAL_FRACAO * 100);

        document.getElementById('ip-modal-pix-label').textContent = cobrarSinal
          ? 'Sinal a pagar agora (' + percentualExibido + '%)'
          : 'Valor a pagar agora';
        document.getElementById('ip-modal-pix-valor').textContent = fmtBRL(valorPix);

        var restanteEl = document.getElementById('ip-modal-pix-restante');
        if (cobrarSinal) {
          restanteEl.innerHTML = 'Falta pagar n' + (temEntrega ? 'a entrega' : 'a retirada') + ': <b>' + fmtBRL(valorRestante) + '</b>';
          restanteEl.style.display = 'block';
        } else {
          restanteEl.style.display = 'none';
        }

        ultimoResumo.valorPix = valorPix;
        ultimoResumo.valorRestante = valorRestante;
        ultimoResumo.cobrarSinal = cobrarSinal;

        var payloadPix = montarPayloadPix(valorPix, 'PEDIDO');
        document.getElementById('ip-modal-pix-codigo').value = payloadPix;
        ultimoResumo.codigoPix = payloadPix;
        pixEl.style.display = 'block';
        posteriorEl.style.display = 'none';
      } else if (pedidoPagamento === 'depois') {
        pixEl.style.display = 'none';
        posteriorEl.style.display = 'block';
      } else {
        pixEl.style.display = 'none';
        posteriorEl.style.display = 'none';
      }

      var politicaEl = document.getElementById('ip-modal-politica');
      var polAtual = politicaAtual();
      if (polAtual) {
        politicaEl.textContent = polAtual;
        politicaEl.style.display = 'block';
      } else {
        politicaEl.style.display = 'none';
      }

      ultimoResumo.recebimento = pedidoRecebimento;
      ultimoResumo.pagamento = pedidoPagamento;
      ultimoResumo.endereco = pedidoEndereco;
      ultimoResumo.taxaEntrega = taxa;
      ultimoResumo.totalGeral = totalGeral;
    }

    function confirmarEnvio() {
      if (!ultimoResumo) return;
      var temEntrega = ultimoResumo.recebimento === 'entrega';
      var msg = 'Olá! Gostaria de fazer o seguinte pedido:\\n\\n' + ultimoResumo.linhas.join('\\n');
      if (temEntrega) {
        msg += '\\n\\nProdutos: ' + fmtBRL(ultimoResumo.total);
        msg += '\\nEntrega: ' + (ultimoResumo.taxaEntrega > 0 ? fmtBRL(ultimoResumo.taxaEntrega) : 'a combinar');
      }
      msg += '\\nTotal: ' + fmtBRL(ultimoResumo.totalGeral);
      msg += COM_ESCOLHA_RECEBIMENTO ? '\\n\\nEntrega: a combinar' : '\\n\\nRecebimento: ' + (temEntrega ? 'Entrega' : 'Retirada');
      if (temEntrega && ultimoResumo.endereco) {
        var e = ultimoResumo.endereco;
        msg += '\\nNome: ' + e.nome;
        msg += '\\nEndereço: ' + e.rua + ', ' + e.numero + (e.complemento ? ' - ' + e.complemento : '');
        msg += '\\nBairro: ' + e.bairro;
        if (e.referencia) msg += '\\nReferência: ' + e.referencia;
      }
      msg += '\\nPagamento: ' + (ultimoResumo.pagamento === 'pix' ? 'Pix' : 'Pagamento posterior');
      if (ultimoResumo.valorPix) {
        msg += ultimoResumo.cobrarSinal
          ? '\\n\\n💳 Sinal via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (já vou pagar e mando o comprovante aqui)\\nRestante n' + (temEntrega ? 'a entrega' : 'a retirada') + ': ' + fmtBRL(ultimoResumo.valorRestante)
          : '\\n\\n💳 Vou pagar via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (mando o comprovante aqui)';
        if (ultimoResumo.codigoPix) {
          msg += '\\n\\n📋 Código Pix Copia e Cola (caso eu não tenha copiado ainda):\\n' + ultimoResumo.codigoPix;
        }
      }
      var polMsg = politicaAtual(); if (polMsg) msg += '\\n\\n' + polMsg;

      var linkWhats = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
      document.getElementById('ip-modal-instrucao').style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'none';
      document.getElementById('ip-modal-sucesso').style.display = 'flex';
      // Marca que um pedido ficou "pendente de confirmação" — se a pessoa
      // voltar pro navegador (por não ter conseguido enviar, ou por engano),
      // a gente pergunta e oferece reabrir o WhatsApp. Ver checarRetornoPedido().
      try { sessionStorage.setItem('cb_pedido_pendente', '1'); } catch (e) {}
      setTimeout(function () { window.location.href = linkWhats; }, 900);
    }
    ` : `
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo ORIGINAL — cardápio Festa e/ou modo balcão, sem alterações.
    // ═══════════════════════════════════════════════════════════════════
    function abrirConfirmacao() {
      var linhas = [], itensTotal = 0, itensSelecionados = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var subtotal = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(subtotal));
          itensTotal += subtotal;
          itensSelecionados.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, categoria: ITENS[i].categoria, qtd: qtds[i], subtotal: subtotal });
        }
      }
      for (var kk = 0; kk < kitsPedido.length; kk++) {
        linhas.push('• ' + kitsPedido[kk].qtd + 'x ' + kitsPedido[kk].descricao + ' — ' + fmtBRL(kitsPedido[kk].preco * kitsPedido[kk].qtd));
        itensTotal += kitsPedido[kk].preco * kitsPedido[kk].qtd;
        itensSelecionados.push({ nome: kitsPedido[kk].descricao, categoria: 'Kits', qtd: kitsPedido[kk].qtd, subtotal: kitsPedido[kk].preco * kitsPedido[kk].qtd, kit: { formatoId: kitsPedido[kk].formatoId, componentes: kitsPedido[kk].componentes } });
      }
      if (!itensSelecionados.length) return;
      if (pendenciasMinimo().length) return;
      if (!MODO_BALCAO && !NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }

      // Só exige nome/WhatsApp do cliente quando o pedido tem item de
      // categoria "Festa" (encomenda que precisa de combinação/entrega) —
      // venda avulsa de balcão pode ficar sem identificação.
      var temFesta = itensSelecionados.some(function (it) {
        return String(it.categoria || '').trim().toUpperCase() === CATEGORIA_FESTA;
      });

      ultimoResumo = { linhas: linhas, total: itensTotal, itensTotal: itensTotal, entregaValor: 0, itens: itensSelecionados, exigeCliente: temFesta };

      if (MODO_BALCAO) {
        var hintEl = document.getElementById('ip-cliente-hint');
        var nomeInput = document.getElementById('ip-cliente-nome');
        var telInput = document.getElementById('ip-cliente-telefone');
        if (hintEl) {
          hintEl.textContent = temFesta
            ? 'Esse pedido tem item de Festa — nome e WhatsApp do cliente são obrigatórios pra combinar a entrega.'
            : 'Nome e WhatsApp são opcionais — preencha só se for útil pra esse cliente.';
          hintEl.classList.toggle('ip-modal-cliente-hint--obrigatorio', temFesta);
        }
        if (nomeInput) nomeInput.placeholder = temFesta ? 'Nome completo' : 'Nome completo (opcional)';
        if (telInput) telInput.placeholder = temFesta ? '(21) 99999-9999' : '(21) 99999-9999 (opcional)';
        // Checkbox de entrega começa sempre desmarcado a cada novo pedido.
        var entregaChkAbrir = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChkAbrir) entregaChkAbrir.checked = false;
      }

      // Monta a lista de itens do modal via DOM (não innerHTML) pra não correr
      // risco nenhum de interpretar caracteres do nome do item como HTML.
      var itensEl = document.getElementById('ip-modal-itens');
      itensEl.innerHTML = '';
      itensSelecionados.forEach(function (it) {
        var linha = document.createElement('div');
        linha.className = 'ip-modal-item';
        var nomeSpan = document.createElement('span');
        nomeSpan.textContent = it.qtd + 'x ' + it.nome;
        var precoSpan = document.createElement('span');
        precoSpan.textContent = fmtBRL(it.subtotal);
        linha.appendChild(nomeSpan);
        linha.appendChild(precoSpan);
        itensEl.appendChild(linha);
      });

      recalcularTotalEPixBalcao();

      var politicaEl = document.getElementById('ip-modal-politica');
      var polAtual = politicaAtual();
      if (polAtual) {
        politicaEl.textContent = polAtual;
        politicaEl.style.display = 'block';
      } else {
        politicaEl.style.display = 'none';
      }

      var elInstrucaoAbrir = document.getElementById('ip-modal-instrucao');
      if (elInstrucaoAbrir) elInstrucaoAbrir.style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'block';
      document.getElementById('ip-modal-overlay').style.display = 'flex';
    }
    // ── Taxa de entrega no balcão: valor fixo, definido em Configurações
    // (TAXA_ENTREGA). Aqui é só um checkbox — marcou, soma o valor já
    // configurado; desmarcou, tira. Nada pra digitar na hora do pedido.
    function recalcularTotalEPixBalcao() {
      if (!ultimoResumo) return;
      var entregaValor = 0;
      if (MODO_BALCAO) {
        var entregaChk = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChk && entregaChk.checked) {
          entregaValor = TAXA_ENTREGA > 0 ? TAXA_ENTREGA : 0;
        }
      }
      ultimoResumo.entregaValor = entregaValor;
      var total = (ultimoResumo.itensTotal || 0) + entregaValor;
      ultimoResumo.total = total;
      document.getElementById('ip-modal-total-valor').textContent = fmtBRL(total);

      if (!PAGAMENTO_ATIVO) {
        ultimoResumo.valorPix = 0;
        ultimoResumo.valorRestante = 0;
        ultimoResumo.cobrarSinal = false;
        return;
      }

      var pixEl = document.getElementById('ip-modal-pix');
      if (CHAVE_PIX && total > 0) {
        var cobrarSinal = SINAL_ATIVO && SINAL_FRACAO > 0;
        var valorPix = cobrarSinal ? total * SINAL_FRACAO : total;
        var valorRestante = cobrarSinal ? total - valorPix : 0;
        var percentualExibido = Math.round(SINAL_FRACAO * 100);

        document.getElementById('ip-modal-pix-label').textContent = cobrarSinal
          ? 'Sinal a pagar agora (' + percentualExibido + '%)'
          : 'Valor a pagar agora';
        document.getElementById('ip-modal-pix-valor').textContent = fmtBRL(valorPix);

        var restanteEl = document.getElementById('ip-modal-pix-restante');
        if (cobrarSinal) {
          restanteEl.innerHTML = 'Falta pagar na entrega: <b>' + fmtBRL(valorRestante) + '</b>';
          restanteEl.style.display = 'block';
        } else {
          restanteEl.style.display = 'none';
        }

        ultimoResumo.valorPix = valorPix;
        ultimoResumo.valorRestante = valorRestante;
        ultimoResumo.cobrarSinal = cobrarSinal;

        var payloadPix = montarPayloadPix(valorPix, 'PEDIDO');
        document.getElementById('ip-modal-pix-codigo').value = payloadPix;
        if (MODO_BALCAO) renderizarQrPix(payloadPix);
        pixEl.style.display = 'block';
      } else {
        pixEl.style.display = 'none';
        ultimoResumo.valorPix = 0;
        ultimoResumo.valorRestante = 0;
        ultimoResumo.cobrarSinal = false;
        if (MODO_BALCAO) renderizarQrPix('');
      }
    }
    function fecharConfirmacao() {
      document.getElementById('ip-modal-overlay').style.display = 'none';
      var elInstrucao = document.getElementById('ip-modal-instrucao');
      if (elInstrucao) elInstrucao.style.display = 'none';
      var elConteudo = document.getElementById('ip-modal-conteudo');
      if (elConteudo) elConteudo.style.display = 'block';
    }
    function confirmarEnvio() {
      if (!ultimoResumo) return;
      var msg = 'Olá! Gostaria de fazer o seguinte pedido:\\n\\n' + ultimoResumo.linhas.join('\\n') + '\\n\\nTotal: ' + fmtBRL(ultimoResumo.total);
      if (ultimoResumo.valorPix) {
        msg += ultimoResumo.cobrarSinal
          ? '\\n\\n💳 Sinal via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (já vou pagar e mando o comprovante aqui)\\nRestante na entrega: ' + fmtBRL(ultimoResumo.valorRestante)
          : '\\n\\n💳 Vou pagar via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (mando o comprovante aqui)';
      }
      var polMsg = politicaAtual(); if (polMsg) msg += '\\n\\n' + polMsg;
      // Marca que um pedido ficou "pendente de confirmação" — se a pessoa
      // voltar pro navegador (por não ter conseguido enviar, ou por engano),
      // a gente pergunta e oferece reabrir o WhatsApp. Ver checarRetornoPedido().
      try { sessionStorage.setItem('cb_pedido_pendente', '1'); } catch (e) {}
      window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
    }
    `}

    ${blocoJsRapido}

    ${pedidoDireto ? `
    // ═══════════════════════════════════════════════════════════════════
    // PEDIDO DIRETO — sem servidor. "Confirmar pedido" abre uma gaveta curta
    // (itens editáveis, "Leve junto", nome opcional); o botão grande abre o
    // WhatsApp da loja com o pedido já escrito. Entrega/retirada e pagamento
    // se combinam na própria conversa.
    // ═══════════════════════════════════════════════════════════════════
    function dTotal() {
      var total = 0, i;
      for (i = 0; i < ITENS.length; i++) total += ITENS[i].preco * qtds[i];
      for (i = 0; i < kitsPedido.length; i++) total += kitsPedido[i].preco * kitsPedido[i].qtd;
      return total;
    }
    function dAtualizar() {
      document.getElementById('ip-d-total').textContent = fmtBRL(dTotal());
      document.getElementById('ip-d-enviar').textContent = 'Enviar pedido no WhatsApp • ' + fmtBRL(dTotal());
    }
    abrirConfirmacao = function () {
      var tem = false, i;
      for (i = 0; i < ITENS.length; i++) if (qtds[i] > 0) tem = true;
      if (!tem || pendenciasMinimo().length) return;
      if (!NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }
      try {
        var salvo = JSON.parse(localStorage.getItem('cb_cliente') || 'null');
        var campoNome = document.getElementById('ip-d-nome');
        if (salvo && salvo.nome && !campoNome.value) campoNome.value = salvo.nome;
      } catch (e) {}
      document.getElementById('ip-d-erro').style.display = 'none';
      EDITOR = { itens: document.getElementById('ip-d-itens'), leve: document.getElementById('ip-d-leve'), aoMudar: dAtualizar, aoEsvaziar: fecharPedidoDireto };
      editorDesenhar();
      document.getElementById('ip-d-overlay').style.display = 'flex';
    };
    function fecharPedidoDireto() {
      EDITOR = null;
      document.getElementById('ip-d-overlay').style.display = 'none';
    }
    function enviarPedidoDireto() {
      var linhas = [], total = 0, i;
      for (i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var sub = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(sub));
          total += sub;
        }
      }
      for (i = 0; i < kitsPedido.length; i++) {
        linhas.push('• ' + kitsPedido[i].qtd + 'x ' + kitsPedido[i].descricao + ' — ' + fmtBRL(kitsPedido[i].preco * kitsPedido[i].qtd));
        total += kitsPedido[i].preco * kitsPedido[i].qtd;
      }
      if (!linhas.length) return;
      var pend = pendenciasMinimo();
      if (pend.length) {
        var er = document.getElementById('ip-d-erro');
        er.textContent = 'Faltam itens para atingir o pedido mínimo de ' + pend[0].categoria + '. Volte e ajuste a quantidade.';
        er.style.display = 'block';
        return;
      }
      var nome = document.getElementById('ip-d-nome').value.trim();
      if (nome) { try { localStorage.setItem('cb_cliente', JSON.stringify({ nome: nome })); } catch (e) {} }
      var msg = 'Olá! ' + (nome ? 'Meu nome é ' + nome + '. ' : '') + 'Gostaria de fazer o seguinte pedido:\\n\\n' + linhas.join('\\n') + '\\n\\nTotal: ' + fmtBRL(total);
      msg += '\\n\\nPodemos combinar a entrega ou retirada e o pagamento por aqui? 😊';
      var pol = politicaAtual();
      if (pol) msg += '\\n\\n' + pol;
      window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
    }
    ` : ''}
    // ── Modo balcão: em vez de abrir o WhatsApp (não faz sentido quando é
    // você segurando o celular na frente do cliente), salva o pedido — com
    // nome e telefone do cliente pra contato depois — e manda pro app
    // principal guardar (window.parent, já que esta tela roda num iframe
    // dentro do app). Depois reseta o carrinho pro próximo cliente.
    function finalizarPedidoBalcao() {
      if (!ultimoResumo || !ultimoResumo.itens.length) return;
      var nomeEl = document.getElementById('ip-cliente-nome');
      var telEl = document.getElementById('ip-cliente-telefone');
      var nome = (nomeEl.value || '').trim();
      var telefone = (telEl.value || '').trim();
      if (ultimoResumo.exigeCliente && (!nome || !telefone)) {
        alert('Esse pedido tem item de Festa — preencha o nome e o WhatsApp do cliente pra combinar a entrega.');
        return;
      }
      var pedido = {
        cardapioId: CARDAPIO_ID,
        clienteNome: nome,
        clienteTelefone: telefone,
        itens: ultimoResumo.itens,
        itensTotal: ultimoResumo.itensTotal || ultimoResumo.total,
        entregaValor: ultimoResumo.entregaValor || 0,
        total: ultimoResumo.total,
        cobrarSinal: !!ultimoResumo.cobrarSinal,
        valorPix: ultimoResumo.valorPix || 0,
        valorRestante: ultimoResumo.valorRestante || 0,
        temFesta: !!ultimoResumo.exigeCliente,
      };
      if (window.parent) {
        window.parent.postMessage({ tipo: 'cardapio:pedido-balcao', pedido: pedido }, '*');
      }
      apagarCesta(); // pedido entregue ao app: não pode voltar se a tela recarregar
      document.getElementById('ip-modal-conteudo').style.display = 'none';
      document.getElementById('ip-modal-sucesso').style.display = 'flex';
      setTimeout(function () {
        qtds = ITENS.map(function () { return 0 });
        kitsPedido = []; if (typeof renderKitsPedido === 'function') renderKitsPedido();
        for (var i = 0; i < ITENS.length; i++) {
          var elQ = document.getElementById('qtd-' + i);
          if (elQ) elQ.value = '0';
        }
        atualizarResumo();
        nomeEl.value = '';
        telEl.value = '';
        var entregaChkReset = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChkReset) entregaChkReset.checked = false;
        document.getElementById('ip-modal-overlay').style.display = 'none';
        document.getElementById('ip-modal-conteudo').style.display = 'block';
        document.getElementById('ip-modal-sucesso').style.display = 'none';
      }, 1700);
    }

    // ── Tela de instrução: aparece ANTES de abrir o WhatsApp, deixando bem
    // claro (com seta animada e destaque verde) que ainda falta tocar no
    // botão de enviar dentro do próprio WhatsApp. Isso não garante o envio
    // — nenhum site consegue apertar esse botão pelo cliente, é uma trava
    // anti-spam do próprio WhatsApp — mas reduz muito quem esquece.
    function mostrarInstrucaoEnvio() {
      var elConteudo = document.getElementById('ip-modal-conteudo');
      var elInstrucao = document.getElementById('ip-modal-instrucao');
      if (elConteudo) elConteudo.style.display = 'none';
      if (elInstrucao) elInstrucao.style.display = 'flex';
    }
    // ── Checagem de retorno: se o app do WhatsApp abriu por cima do
    // navegador (o mais comum no celular), a aba fica pausada em segundo
    // plano e volta a ficar visível quando a pessoa aperta "voltar". Nesse
    // momento perguntamos se deu tudo certo. Não roda no modo balcão (lá
    // quem finaliza o pedido é o botão "Finalizar pedido", sem WhatsApp).
    function checarRetornoPedido() {
      if (MODO_BALCAO) return;
      var pendente;
      try { pendente = sessionStorage.getItem('cb_pedido_pendente'); } catch (e) { pendente = null; }
      var banner = document.getElementById('ip-checagem-banner');
      if (pendente === '1' && banner) banner.style.display = 'block';
    }
    function confirmarEnvioConcluido() {
      try { sessionStorage.removeItem('cb_pedido_pendente'); } catch (e) {}
      var banner = document.getElementById('ip-checagem-banner');
      if (banner) banner.style.display = 'none';
      fecharConfirmacao();
    }
    function reabrirWhatsApp() {
      var banner = document.getElementById('ip-checagem-banner');
      if (banner) banner.style.display = 'none';
      if (ultimoResumo) confirmarEnvio();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checarRetornoPedido();
    });
    window.addEventListener('pageshow', function () { checarRetornoPedido(); });

    // ── Balcão: o pedido em montagem fica guardado no aparelho, pra não se
    // perder quando a tela recarrega (sincronização, app fechado em 2º plano). ──
    var CHAVE_CESTA = 'cb_cesta_balcao_' + CARDAPIO_ID;
    var cestaPronta = false; // só grava depois de restaurar
    function apagarCesta() { try { localStorage.removeItem(CHAVE_CESTA); } catch (e) {} }
    function salvarCesta() {
      if (!MODO_BALCAO || !cestaPronta) return;
      var itens = {}, aberto = null;
      ITENS.forEach(function (it, i) { if (qtds[i] > 0) itens[it.uuid || it.nome] = qtds[i]; });
      if (kitAtual) {
        var q = {};
        KITS[kitAtual.fi].opcoes.forEach(function (o, i) { q[o.uuid] = kitAtual.q[i]; });
        aberto = { id: KITS[kitAtual.fi].id, q: q };
      }
      if (!aberto && !kitsPedido.length && !Object.keys(itens).length) return apagarCesta();
      var nome = document.getElementById('ip-cliente-nome'), tel = document.getElementById('ip-cliente-telefone');
      try {
        localStorage.setItem(CHAVE_CESTA, JSON.stringify({ em: Date.now(), itens: itens, kits: kitsPedido, aberto: aberto,
          nome: nome ? nome.value : '', tel: tel ? tel.value : '' }));
      } catch (e) {}
    }
    function restaurarCesta() {
      if (!MODO_BALCAO) return;
      var c = null;
      try { c = JSON.parse(localStorage.getItem(CHAVE_CESTA)); } catch (e) {}
      if (c && Date.now() - c.em < 86400000) { // vale por 24h
        ITENS.forEach(function (it, i) {
          qtds[i] = c.itens[it.uuid || it.nome] || 0;
          var el = document.getElementById('qtd-' + i);
          if (el) el.value = qtds[i];
        });
        // Kits da cesta seguem o cadastro atual (nome, preço, sabores). O que
        // deixou de ser possível montar sai, com aviso.
        var fora = [];
        kitsPedido = [];
        (c.kits || []).forEach(function (k) {
          var f = KITS.filter(function (x) { return x.id === k.formatoId; })[0];
          var q = f && f.opcoes.map(function (o) {
            var comp = k.componentes.filter(function (x) { return x.uuid === o.uuid; })[0];
            return comp ? comp.qtd : 0;
          });
          if (!q || q.reduce(function (a, b) { return a + b; }, 0) !== f.capacidade) { fora.push(k.nome); return; }
          var comps = [];
          f.opcoes.forEach(function (o, i) { if (q[i] > 0) comps.push({ uuid: o.uuid, nome: o.nome, qtd: q[i] }); });
          kitsPedido.push({ formatoId: f.id, nome: f.nome, preco: kitPreco(f, q), componentes: comps, qtd: k.qtd,
            descricao: f.nome + ' (' + comps.map(function (x) { return x.qtd + 'x ' + x.nome; }).join(', ') + ')' });
        });
        if (fora.length) setTimeout(function () { alert('O cadastro mudou. Monte de novo: ' + fora.join(', ')); }, 300);
        ['ip-cliente-nome', 'ip-cliente-telefone'].forEach(function (id, n) {
          var el = document.getElementById(id);
          if (el) el.value = (n ? c.tel : c.nome) || '';
        });
        KITS.forEach(function (f, fi) {
          if (!c.aberto || f.id !== c.aberto.id) return;
          abrirKit(fi);
          kitAtual.q = f.opcoes.map(function (o) { return c.aberto.q[o.uuid] || 0; });
          kitRender();
        });
        renderKitsPedido(); atualizarResumo();
      }
      cestaPronta = true;
      salvarCesta();
    }
    ['ip-cliente-nome', 'ip-cliente-telefone'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', salvarCesta);
    });
    restaurarCesta();

    // ── Balcão: lembra a categoria aberta (inclusive "Monte seu kit") e a
    // rolagem, pra voltar no mesmo lugar depois de recarregar. ──
    var CHAVE_VISTA = 'cb_vista_balcao_' + CARDAPIO_ID;
    function salvarVista() {
      var abertas = [].map.call(document.querySelectorAll('.categoria-bloco.aberta'), function (b) { return b.id; });
      try { localStorage.setItem(CHAVE_VISTA, JSON.stringify({ em: Date.now(), abertas: abertas, y: window.pageYOffset })); } catch (e) {}
    }
    function acompanharVista() {
      var espera;
      var agendar = function () { clearTimeout(espera); espera = setTimeout(salvarVista, 250); };
      window.addEventListener('scroll', agendar, { passive: true });
      document.addEventListener('click', agendar, true);
      document.addEventListener('visibilitychange', salvarVista);
    }
    (function () {
      if (!MODO_BALCAO) return;
      var v = null;
      try { v = JSON.parse(localStorage.getItem(CHAVE_VISTA)); } catch (e) {}
      if (!v || Date.now() - v.em > 7200000) return acompanharVista(); // vale por 2h
      [].forEach.call(document.querySelectorAll('.categoria-bloco'), function (b) {
        b.classList.toggle('aberta', v.abertas.indexOf(b.id) >= 0);
      });
      setTimeout(function () { window.scrollTo(0, v.y); acompanharVista(); }, 150);
    })();
  </script>
<script>
  // Telefone formatado enquanto digita: (21) 99999-9999 — vale pro site e pro balcão
  (function () {
    var IDS = ['ip-r-telefone', 'ip-cliente-telefone'];
    function formatar(v) {
      var d = v.replace(/[^0-9]/g, '');
      if ((d.length === 12 || d.length === 13) && d.slice(0, 2) === '55') d = d.slice(2);
      d = d.slice(0, 11);
      if (!d) return '';
      if (d.length <= 2) return '(' + d;
      var corte = d.charAt(2) === '9' ? 7 : 6; // celular 5+4, fixo 4+4
      return '(' + d.slice(0, 2) + ') ' + d.slice(2, corte) + (d.length > corte ? '-' + d.slice(corte) : '');
    }
    // fase de captura: formata antes de o pedido ser guardado
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || IDS.indexOf(el.id) < 0) return;
      var antes = el.value.slice(0, el.selectionStart).replace(/[^0-9]/g, '').length;
      var noFim = el.selectionStart === el.value.length;
      el.value = formatar(el.value);
      if (noFim) return;
      var pos = 0;
      while (pos < el.value.length && antes > 0) { if (/[0-9]/.test(el.value.charAt(pos))) antes--; pos++; }
      el.setSelectionRange(pos, pos);
    }, true);
  })();
</script>
</body>
</html>`
}

/** Compartilha (ou baixa, como fallback) um único arquivo qualquer — usado pro cardápio interativo (.html) */
export async function compartilharArquivo(blob, { nomeArquivo, tipo = 'text/html', titulo = '', texto = '' } = {}) {
  const arquivo = new File([blob], nomeArquivo, { type: tipo })
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: titulo, text: texto })
      return 'compartilhado'
    } catch {
      return 'cancelado'
    }
  }
  const url = URL.createObjectURL(arquivo)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'baixado'
}
