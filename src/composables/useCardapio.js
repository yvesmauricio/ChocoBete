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
import { normalizarInstagram } from '../services/contatoService.js'
// Gerador de QR Code (lib de terceiros, MIT — ver src/vendor/QRCODE_LICENSE.txt),
// importado como texto puro (?raw) pra ser injetado dentro do <script> do
// cardápio interativo: esse HTML precisa continuar autossuficiente (funciona
// aberto direto do celular, sem internet), então a lib vai embutida no
// arquivo em vez de carregada de um CDN.
import QRCODE_LIB_JS from '../vendor/qrcode-generator.min.js?raw'
// Estilo do cardápio público: arquivo ÚNICO e consolidado em
// src/assets/cardapio-publico.css (layout clássico + cores/fontes do sistema,
// sem camada de tema por cima). Publicado no servidor, a página
// referencia /cardapio-publico-v12.css|js (cache longo); balcão/arquivo embute
// o mesmo conteúdo (autossuficiente). public/tema-atelier.css é só
// compatibilidade de página antiga já publicada (gerado deste CSS +
// camada legada); ver functions/_lib/servir.js.
import CARDAPIO_PUBLICO_CSS from '../assets/cardapio-publico.css?raw'
import CARDAPIO_PUBLICO_JS from '../assets/cardapio-publico.js?raw'
// Logo padrão da ChocoBete como data URI (?inline), versão maior (600 px,
// sobre fundo branco) pro PDF impresso ficar nítido.
import LOGO_PDF_PADRAO from '../assets/logo-chocobete-pdf.jpg?inline'

// Sprite dos ícones do cardápio (antes máscaras url(data:) no CSS): SVG inline
// não depende de img-src — CSP restrita (default-src https:) bloqueia data: —
// e funciona no balcão offline. Uso: <svg class="ic ic-card"><use href="#ic-card"/></svg>.
const ICONES_SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="ic-calendar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x='3.5' y='5' width='17' height='15.5' rx='3'/><path d='M3.5 10h17M8 3v4M16 3v4'/></symbol><symbol id="ic-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x='5' y='10.5' width='14' height='10' rx='2.5'/><path d='M8 10.5V8a4 4 0 0 1 8 0v2.5'/></symbol><symbol id="ic-card" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x='3' y='5.5' width='18' height='13' rx='3'/><path d='M3 10h18M7 15h3'/></symbol><symbol id="ic-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx='12' cy='12' r='8.5'/><path d='M12 7.5V12l3 2'/></symbol><symbol id="ic-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x='8.5' y='8.5' width='11' height='11' rx='2.5'/><path d='M15.5 8.5V6.5A2.5 2.5 0 0 0 13 4H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2'/></symbol><symbol id="ic-bag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M5 8.5h14l-1 11H6z'/><path d='M9 8.5V7a3 3 0 0 1 6 0v1.5'/></symbol><symbol id="ic-home" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M4 11 12 4l8 7'/><path d='M6 9.5V20h12V9.5'/><path d='M10 20v-5h4v5'/></symbol><symbol id="ic-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z'/></symbol><symbol id="ic-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='m5 12.5 4.5 4.5L19 7.5' stroke-width='2.1'/></symbol><symbol id="ic-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M6 6l12 12M18 6 6 18'/></symbol><symbol id="ic-alert" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M12 4 2.8 19.5h18.4z'/><path d='M12 10v4.2M12 17v.1'/></symbol><symbol id="ic-send" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M20.5 4 3.5 11l6.5 2.5L12.5 20z'/><path d='M10 13.5 20.5 4'/></symbol><symbol id="ic-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d='M4 12h15M13 6l6 6-6 6' stroke-width='1.9'/></symbol><symbol id="ic-info" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx='12' cy='12' r='8.5'/><path d='M12 11v5M12 7.8v.1'/></symbol><symbol id="ic-diamond" viewBox="0 0 24 24" fill="currentColor"><path d='M12 3l9 9-9 9-9-9z'/></symbol><symbol id="ic-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d='m6 9 6 6 6-6'/></symbol><symbol id="ic-back" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d='m15 6-6 6 6 6'/></symbol></svg>`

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
  barra_progresso_minimo: false, // true = barra de progresso pro pedido mínimo no cardápio publicado (desligada por padrão)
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

// ── Herança entre cardápios ──────────────────────────────────────────────
// O mesmo produto (mesma receita) pode estar no Dia a dia e em Festas.
// Campo de EXIBIÇÃO vazio num cardápio herda o preenchido do outro —
// descrição, foto, nome exibido e emoji — pra não cadastrar duas vezes.
// Campo preenchido aqui é override consciente e vence. Preço NUNCA herda
// (preco_exibido/preco_cardapio ficam fora), nem ativo/ordem/categoria/
// sob_encomenda, que são de cada canal. Nada é gravado: a herança é só
// leitura, na montagem/publicação — os dados salvos não mudam.
const textoPreenchido = (v) => String(v || '').trim() !== ''

export function configItemComHeranca(config, configOutro, uuid) {
  const bruto = config?.itens?.[uuid] || {}
  const outro = configOutro?.itens?.[uuid] || {}
  const cfg = { ...ITEM_DEFAULT(), ...bruto }
  const herdados = []
  // Descrição: só herda se aqui está vazia e a origem não foi escolhida
  // conscientemente como "da receita" (nesse caso o texto da receita vale).
  const origemConscienteReceita = bruto.descricao_origem_digital === 'receita'
    || bruto.descricao_origem_pdf === 'receita'
  if (!textoPreenchido(bruto.descricao) && textoPreenchido(outro.descricao) && !origemConscienteReceita) {
    cfg.descricao = outro.descricao
    cfg.descricao_origem_digital = outro.descricao_origem_digital || 'cardapio'
    cfg.descricao_origem_pdf = outro.descricao_origem_pdf || 'cardapio'
    herdados.push('descricao')
  }
  if (!bruto.foto && outro.foto) { cfg.foto = outro.foto; herdados.push('foto') }
  if (!textoPreenchido(bruto.nome_exibicao) && textoPreenchido(outro.nome_exibicao)) {
    cfg.nome_exibicao = outro.nome_exibicao
    herdados.push('nome_exibicao')
  }
  const emojiLocal = String(bruto.emoji || '').trim()
  const emojiOutro = String(outro.emoji || '').trim()
  if ((!emojiLocal || emojiLocal === '🍫') && emojiOutro && emojiOutro !== '🍫') {
    cfg.emoji = emojiOutro
    herdados.push('emoji')
  }
  return { cfg, herdados }
}

/** Config de exibição efetiva: peso ligado num cardápio mostra nos dois
 *  (o peso é da receita, igual nos dois) e banner de categoria vazio
 *  herda o do outro cardápio. Só leitura — não grava nada. */
export function configExibicaoComHeranca(config, configOutro) {
  if (!configOutro) return config
  return {
    ...config,
    mostrar_peso: !!(config?.mostrar_peso || configOutro.mostrar_peso),
    categorias_img: { ...(configOutro.categorias_img || {}), ...(config?.categorias_img || {}) },
  }
}

/** Config do OUTRO cardápio (pra herança), ou null se só houver um. */
export async function carregarConfigOutroCardapio(id) {
  const outro = CARDAPIOS.find(c => c.id !== id)
  return outro ? carregarConfigCardapio(outro.id) : null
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

export function montarItensCardapio(receitas, config, { apenasAtivos = true, pesoDe = null, custoDe = null, cardapioId = '', configOutro = null } = {}) {
  const itens = (receitas || [])
    .filter(r => !r.eh_intermediaria && !r.exemplo) // exemplo (P3) nunca vai pro cliente
    .map(r => {
      const { cfg, herdados } = configItemComHeranca(config, configOutro, r.uuid)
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
      const preco = varejo19g
        ? precoVarejo
        : (cfg.preco_exibido != null ? Number(cfg.preco_exibido) : Number(r.preco_sugerido || 0))
      return {
        uuid: r.uuid,
        nome: nomeExibicao,
        nomeCardapio,
        categoria: categoriaFinal,
        preco,
        precoPropio: varejo19g,                          // true = o preço é deste cardápio, não o da receita
        precoFesta: Number(r.preco_sugerido || 0),       // referência: preço da Festa (só pra comparar)
        semPreco: !(preco > 0),                          // sem preço não publica nem vende (P10)
        descricao: descricaoDigital,
        descricaoPdf,
        descricaoTipo,
        emoji: cfg.emoji || '🍫',
        foto: cfg.foto || r.foto || null,
        destaque: !!cfg.destaque,
        sobEncomenda: !!cfg.sob_encomenda,
        peso, // g por unidade (0 = sem peso); só aparece se config.mostrar_peso
        herdados, // campos de exibição vindos do outro cardápio (só pro editor/aviso; não vai pra página pública)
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
const GOOGLE_FONTS_URL_CARDAPIO = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700&family=Gelasio:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Young+Serif&display=swap'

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
        <span class="cc-item-nome">${escHtml(nome)}${pesoTxt ? `<span class="cc-item-peso">${escHtml(pesoTxt)}</span>` : ''}${item.destaque ? '<span class="cc-item-selo">★ Mais pedido</span>' : ''}</span>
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
      <img class="cc-logo" src="${escHtml(empresa?.logo || LOGO_PDF_PADRAO)}" alt="${escHtml(nome)}">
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

/** Monta o texto do selo "Pedido mínimo" a partir de { valor, unidades } */
function labelMinimoCategoria(cfgMinimo) {
  if (!cfgMinimo) return ''
  const partes = []
  if (cfgMinimo.valor > 0) partes.push(R$(cfgMinimo.valor))
  if (cfgMinimo.unidades > 0) partes.push(`${cfgMinimo.unidades} un.`)
  return partes.join(' ou ')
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
    linhas.push(`<svg class="ic ic-calendar" aria-hidden="true"><use href="#ic-calendar"/></svg>Encomendas com&nbsp;<b>${dias} dia${dias === 1 ? '' : 's'} de antecedência</b>.`)
  }
  if (config?.sinal_ativo && config?.sinal_texto) {
    linhas.push(`<svg class="ic ic-lock" aria-hidden="true"><use href="#ic-lock"/></svg>${escHtml(config.sinal_texto)}`)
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
// Página de pedido usa só Young Serif + Plus Jakarta Sans (o resto da URL
// acima é do cardápio impresso/PDF, que tem identidade própria).
const GOOGLE_FONTS_URL = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Young+Serif&display=swap'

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
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// JSON dentro de <script>: JSON.stringify sozinho NÃO impede um texto da loja
// (nome, categoria, política…) com "</script>" de fechar a tag e virar código
// na página pública — e no balcão, que roda em iframe na origem do app.
// Escapar <, > e & como \uXXXX mantém o valor idêntico ao ser lido pelo JS.
function jsonParaScript(valor) {
  return JSON.stringify(valor)
    .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
}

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
export function gerarHtmlPedidoInterativo({ config, grupos, empresa, modoBalcao = false, cardapioId = '', apiPedido = '', kits = [], itensKits = null, capaKits = '', assetsExternos = false }) {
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
    ? `<div class="ip-modal-pix-conta">Conta em nome de:&nbsp;<b>${escHtml(razaoSocialPix)}</b></div>`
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
          <button type="button" id="ip-r-ch-retirada" class="ip-r-chip" aria-pressed="false" onclick="rapidoEscolher('retirada')"><svg class="ic ic-bag" aria-hidden="true"><use href="#ic-bag"/></svg>Vou retirar</button>
          <button type="button" id="ip-r-ch-entrega" class="ip-r-chip" aria-pressed="false" onclick="rapidoEscolher('entrega')"><svg class="ic ic-home" aria-hidden="true"><use href="#ic-home"/></svg>Quero entrega</button>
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
        <div class="ip-modal-sucesso-check"><svg class="ic ic-check" aria-hidden="true"><use href="#ic-check"/></svg></div>
        <div id="ip-r-ok-titulo" class="ip-modal-sucesso-texto">Pedido registrado!</div>
        <div id="ip-r-ok-sub" class="ip-modal-sucesso-sub"></div>
        <div id="ip-r-ok-itens" class="ip-recibo"></div>
        <div class="ip-ok-bloco">
          <p id="ip-r-ok-pg" class="ip-ok-nota" style="display:none;"></p>
          <div id="ip-r-pix" style="display:none;">
            <textarea id="ip-r-pix-codigo" class="ip-modal-pix-codigo" readonly style="display:none;"></textarea>
            <button type="button" id="ip-r-pix-btn" class="ip-btn-grande ip-btn-pix" onclick="copiarPixRapido()"><svg class="ic ic-copy" aria-hidden="true"><use href="#ic-copy"/></svg>Copiar código PIX</button>
            <div class="ip-modal-pix-dica" id="ip-r-pix-dica">Cole no app do seu banco, em Pix copia e cola.</div>
          </div>
          <a id="ip-r-whats" class="ip-btn-grande ip-btn-sec" href="#" target="_blank" rel="noopener" style="display:none;"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Avisar no WhatsApp</a>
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
      <div class="ip-aviso-whats"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Entrega, horário e pagamento serão combinados direto no WhatsApp.</div>
      <div id="ip-d-erro" class="ip-endereco-erro" style="display:none;" role="alert"></div>
      <button type="button" id="ip-d-enviar" class="ip-btn-grande ip-btn-whats" onclick="enviarPedidoDireto()">Enviar pedido no WhatsApp</button>
      <button type="button" class="ip-r-voltar" onclick="fecharPedidoDireto()">Voltar e ajustar os itens</button>
    </div>
  </div>` : ''


  const dadosJs = itensGlobais.map(i => ({ uuid: i.uuid, nome: i.nome, preco: apiPedido ? Math.round(Number(i.preco || 0) * 100) / 100 : Number(i.preco || 0), categoria: i.categoria, sob: !!i.sobEncomenda, dest: !!i.destaque, rk: i.rankLucro }))
  const dadosJsonSeguro = jsonParaScript(dadosJs)

  // Pedido mínimo por categoria (ex: "Festa" precisa de um mínimo em R$ pra
  // compensar o tempo/insumos — já os itens do dia a dia não têm mínimo).
  const minimosPorCategoria = {}
  for (const g of grupos) {
    const cfgMinimo = config?.categorias_min?.[g.categoria]
    const valor = Number(cfgMinimo?.valor || 0)
    const unidades = Number(cfgMinimo?.unidades || 0)
    if (valor > 0 || unidades > 0) minimosPorCategoria[g.categoria] = { valor, unidades }
  }
  const minimosJsonSeguro = jsonParaScript(minimosPorCategoria)

  // Prazo de antecedência: no cardápio de festas tudo é encomenda, então vale para o pedido inteiro.
  // No dia a dia só vale para os itens marcados "sob encomenda" — o aviso aparece na revisão, e só
  // quando o cliente escolheu um deles (assim não parece que tudo demora).
  const prazoPorItem = cardapioId === 'diaadia'
  const diasPrazo = Number(config?.antecedencia_dias) || 0
  const linhasPolitica = politicaLinhas(config, { incluirPrazo: !prazoPorItem })
  const politicaHtml = linhasPolitica.length ? `
    <div class="ip-politica">
      <div class="ip-politica-titulo">Como funciona a encomenda</div>
      ${linhasPolitica.map(l => `<div class="ip-politica-linha">${l}</div>`).join('')}
    </div>` : ''
  // Mesmo texto, sem as tags (<b> e os ícones) — vai dentro da mensagem de texto puro do WhatsApp
  const politicaTextoPlano = linhasPolitica.map(l => l.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ')).join('\n')

  const avisoSemNumero = !numero ? `
    <div class="ip-politica ip-politica--alerta">
      <div class="ip-politica-titulo"><svg class="ic ic-alert" aria-hidden="true"><use href="#ic-alert"/></svg>Número não configurado</div>
      <div class="ip-politica-linha">Este arquivo ainda não tem o WhatsApp da loja configurado — peça pra loja gerar de novo antes de enviar o pedido.</div>
    </div>` : ''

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
  const kitsJsonSeguro = jsonParaScript(kitsAtivos.map(({ foto, ...resto }) => resto))
  // Preço curto na linha do nome (igual aos itens); o "a partir de" vai na linha de baixo
  // Mesmo arredondamento da cobrança (precoInteiro/kitPreco: real inteiro
  // para cima) — vitrine e caixa mostram o mesmo valor (C12).
  const precoInteiroKit = (v) => Math.ceil(Math.round((Number(v) || 0) * 100) / 100)
  const kitPrecoTxt = (k) => {
    if (k.modo === 'fixo') return R$(precoInteiroKit(k.precoFixo))
    const minimo = k.opcoes.reduce((m, o) => Math.min(m, o.preco), Infinity)
    return R$(precoInteiroKit(k.adicional + k.capacidade * (isFinite(minimo) ? minimo : 0)))
  }
  const kitMeta = (k) => `${k.capacidade} unidades`
  const kitAPartir = (k) => k.modo === 'fixo' ? '' : '<small class="kit-apartir">a partir de</small>'
  // Imagem do banner: a escolhida nos Kits; senão a foto do 1º sabor permitido que tiver foto.
  const catsDosKits = new Set((kits || []).filter(k => k.ativo !== false).flatMap(k => k.categorias || []))
  const capaDosKits = capaKits || (itensKits || itensGlobais).find(i => i.foto && catsDosKits.has(i.categoria))?.foto || ''
  const kitsHtml = !kitsAtivos.length ? '' : `
  <!-- Mesmo visual e comportamento das categorias: banner com imagem de fundo que abre/fecha a lista -->
  <div class="categoria-bloco kit-bloco" id="kit-sec">
    <button type="button" class="categoria-titulo com-capa" onclick="toggleKits()">
      ${capaDosKits
        ? `<img class="categoria-capa-img" src="${escHtml(capaDosKits)}" alt="">`
        : `<span class="categoria-capa-fundo" aria-hidden="true"></span>`}
      <span class="categoria-capa-veu"></span>
      <span class="categoria-capa-info">
        <span class="categoria-titulo-texto">Monte seu kit</span>
        <span class="categoria-meta">
          <span class="categoria-contagem">${kitsAtivos.length} ${kitsAtivos.length === 1 ? 'formato' : 'formatos'}</span>
          <span class="categoria-selecionados" id="kit-selecionados"></span>
        </span>
      </span>
      <span class="categoria-chevron"><svg class="ic ic-chevron" aria-hidden="true"><use href="#ic-chevron"/></svg></span>
    </button>
    <div class="categoria-itens kit-itens">
      ${kitsAtivos.map((k, i) => `
      <div class="ip-item ip-item--compacto kit-linha">
        <div class="ip-item-topo">
          ${config?.mostrar_foto_itens !== false && k.foto ? `<div class="ip-item-avatar"><img src="${escHtml(k.foto)}" alt=""></div>` : ''}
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
          ? `<img class="categoria-capa-img" src="${escHtml(capaImg)}" alt="">`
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
        <span class="categoria-chevron"><svg class="ic ic-chevron" aria-hidden="true"><use href="#ic-chevron"/></svg></span>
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
              ? `<button type="button" class="ip-item-avatar ip-item-avatar--foto ip-item-semfoto" ${attrsAmpliar} aria-label="Ver detalhes de ${escHtml(nomeNaLista)}" onclick="abrirFotoItem(this)"><svg class="ic ic-diamond" aria-hidden="true"><use href="#ic-diamond"/></svg></button>`
              : `<div class="ip-item-avatar ip-item-semfoto" aria-hidden="true"><svg class="ic ic-diamond" aria-hidden="true"><use href="#ic-diamond"/></svg></div>`
        const temDetalhe = Boolean(item.foto || item.descricao)
        const pesoTxt = config?.mostrar_peso ? formatarPeso(item.peso) : ''
        const detalhes = [
          item.destaque ? '<span class="item-selo-destaque"><svg class="ic ic-diamond" aria-hidden="true"><use href="#ic-diamond"/></svg>Mais pedido</span>' : '',
          pesoTxt ? `<span class="ip-item-peso">${escHtml(pesoTxt)}</span>` : '',
          item.sobEncomenda ? '<span class="ip-item-encomenda"><svg class="ic ic-clock" aria-hidden="true"><use href="#ic-clock"/></svg>sob encomenda</span>' : ''
        ].filter(Boolean)
        return `
        <div class="ip-item ip-item--compacto">
          <div class="ip-item-topo">
            ${fotoHtml}
            <div class="ip-item-corpo">
              <div class="ip-item-info">
                <div class="ip-item-linha1">
                ${temDetalhe
                  ? `<button type="button" class="ip-item-abrir" ${attrsAmpliar} aria-label="Ver detalhes de ${escHtml(nomeNaLista)}" onclick="abrirFotoItem(this)"><span class="ip-item-nome">${escHtml(nomeNaLista)}</span>${item.descricao ? `<span class="ip-item-sub">${escHtml(item.descricao)}</span>` : ''}</button>`
                  : `<span class="ip-item-nome">${escHtml(nomeNaLista)}</span>`}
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
     (Plus Jakarta Sans/Young Serif têm fallback genérico no CSS abaixo). Se a
     rede falhar, o cardápio simplesmente fica com a fonte de reserva —
     nunca mais em branco esperando. -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${GOOGLE_FONTS_URL}" media="print" onload="this.media='all'">
${assetsExternos
  ? '<link rel="stylesheet" href="/cardapio-publico-v12.css">'
  : `<style>${CARDAPIO_PUBLICO_CSS}</style>`}
</head>
<body${modoBalcao ? '' : ' class="ip-online"'}>
  ${ICONES_SPRITE}
  ${!modoBalcao ? `
  <header class="ip-topo">
    <a class="ip-topo-voltar" href="/pedido" aria-label="Voltar para o início"><svg class="ic ic-arrow ic-voltar" aria-hidden="true"><use href="#ic-arrow"/></svg>Início</a>
    <div class="ip-topo-titulo"><span class="ip-topo-marca">${escHtml(nome)}</span>${config.subtitulo ? ` <span class="ip-topo-sub">• ${escHtml(config.subtitulo)}</span>` : ''}</div>
    <button type="button" class="ip-topo-share" aria-label="Compartilhar este cardápio" onclick="compartilharCardapio()">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg>
    </button>
  </header>
` : ''}

  ${!modoBalcao && cardapioId === 'diaadia' && config.aviso_pedidos?.trim() ? `<div class="ip-aviso-topo"><svg class="ic ic-clock" aria-hidden="true"><use href="#ic-clock"/></svg>${escHtml(config.aviso_pedidos.trim())}</div>` : ''}
  ${chipsNavHtml}
  ${avisoSemNumero}
  ${kitsHtml}
  ${gruposHtml}
  ${politicaHtml}
  ${!modoBalcao ? '<footer class="ip-rodape-priv"><a href="/privacidade.html">Privacidade</a></footer>' : ''}

  <div class="ip-barra"${modoBalcao ? ' style="display:none;"' : ''}>
    ${!modoBalcao ? `<div id="ip-meu" class="ip-meu">
      <button type="button" class="ip-meu-topo" id="ip-meu-topo" aria-expanded="false" onclick="alternarMeuPedido()"><span>Meu pedido</span><span id="ip-meu-acao">Alterar<svg class="ic ic-chevron ic-up ic-fim" aria-hidden="true"><use href="#ic-chevron"/></svg></span></button>
      <div id="ip-meu-chips" class="ip-meu-chips" onclick="alternarMeuPedido()"></div>
      <div class="ip-meu-tranq">Combinamos entrega e pagamento no WhatsApp</div>
      <div id="ip-meu-lista" class="ip-meu-lista" hidden></div>
    </div>` : ''}
    <div id="ip-aviso-minimo" class="ip-aviso-minimo" style="display:none;"></div>
    <div id="ip-progresso-minimo" class="ip-prog-min" style="display:none;">
      <div class="ip-prog-trilho" aria-hidden="true"><i id="ip-prog-fill"></i></div>
      <div id="ip-prog-texto" class="ip-prog-texto"></div>
    </div>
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
              <span class="ip-opcao-titulo"><svg class="ic ic-bag" aria-hidden="true"><use href="#ic-bag"/></svg>Retirar</span>
              <span class="ip-opcao-desc">Você busca o pedido com a gente</span>
            </button>
            <button type="button" class="ip-opcao" onclick="escolherRecebimento('entrega')">
              <span class="ip-opcao-titulo"><svg class="ic ic-home" aria-hidden="true"><use href="#ic-home"/></svg>Receber em casa</span>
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
              <span class="ip-opcao-titulo"><svg class="ic ic-card" aria-hidden="true"><use href="#ic-card"/></svg>Pix agora</span>
              <span class="ip-opcao-desc">Pague na hora e mande o comprovante</span>
            </button>
            <button type="button" class="ip-opcao" onclick="escolherPagamento('depois')">
              <span class="ip-opcao-titulo"><svg class="ic ic-clock" aria-hidden="true"><use href="#ic-clock"/></svg>Pagar depois</span>
              <span class="ip-opcao-desc">Combine o pagamento na retirada</span>
            </button>
          </div>
          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="${comEscolhaRecebimento ? 'fecharConfirmacao()' : "irParaEtapa('recebimento')"}"><svg class="ic ic-back" aria-hidden="true"><use href="#ic-back"/></svg>Voltar</button>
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
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarDoEndereco()"><svg class="ic ic-back" aria-hidden="true"><use href="#ic-back"/></svg>Voltar</button>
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
            <div class="ip-modal-pix-titulo"><svg class="ic ic-card" aria-hidden="true"><use href="#ic-card"/></svg> Pagar com Pix</div>
            <div class="ip-modal-pix-linha">
              <span id="ip-modal-pix-label">Valor a pagar agora</span>
              <strong id="ip-modal-pix-valor">R$ 0,00</strong>
            </div>
            <div id="ip-modal-pix-restante" class="ip-modal-pix-restante" style="display:none;"></div>
            ${htmlContaPix}
            <textarea id="ip-modal-pix-codigo" class="ip-modal-pix-codigo" readonly style="display:none;"></textarea>
            <button type="button" id="ip-modal-btn-pix" class="ip-modal-btn ip-modal-btn--pix" onclick="copiarCodigoPix()"><svg class="ic ic-copy" aria-hidden="true"><use href="#ic-copy"/></svg>Copiar código Pix</button>
            <div class="ip-modal-pix-dica">Cole em "Pix Copia e Cola" no app do seu banco. A chave é o WhatsApp da loja.</div>
          </div>
          <div id="ip-modal-pagamento-posterior" class="ip-modal-pagamento-posterior" style="display:none;">
            <div class="ip-modal-pix-titulo"><svg class="ic ic-clock" aria-hidden="true"><use href="#ic-clock"/></svg> Pagamento posterior</div>
            <div class="ip-modal-pagamento-posterior-sub">Sem Pix agora — combine o pagamento direto com a gente na retirada.</div>
          </div>
          <div id="ip-modal-politica" class="ip-modal-politica" style="display:none;"></div>

          <div class="ip-modal-acoes">
            <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="fecharConfirmacao()">Voltar e editar</button>
            <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="mostrarInstrucaoEnvio()"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Enviar pelo WhatsApp</button>
          </div>
        </div>
      </div>
      <div id="ip-modal-instrucao" class="ip-modal-instrucao">
        <div class="ip-modal-instrucao-seta"><svg class="ic ic-arrow" aria-hidden="true"><use href="#ic-arrow"/></svg></div>
        <div class="ip-modal-instrucao-titulo">Quase lá!</div>
        <div class="ip-modal-instrucao-texto">
          O WhatsApp vai abrir com sua mensagem já pronta.<br>
          Pra ela chegar até nós, você precisa tocar no botão <b>verde de ENVIAR</b> lá dentro do WhatsApp.
        </div>
        <div class="ip-modal-instrucao-destaque">Procure a seta verde <svg class="ic ic-send" aria-hidden="true"><use href="#ic-send"/></svg> e toque nela</div>
        <div class="ip-modal-instrucao-acoes">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarInstrucaoEnvio()">Voltar</button>
          <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="confirmarEnvio()"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Abrir WhatsApp agora</button>
        </div>
      </div>
      <div id="ip-modal-sucesso" class="ip-modal-sucesso" style="display:none;">
        <div class="ip-modal-sucesso-check"><svg class="ic ic-check" aria-hidden="true"><use href="#ic-check"/></svg></div>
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
            <span><svg class="ic ic-home" aria-hidden="true"><use href="#ic-home"/></svg>Esse pedido tem entrega${taxaEntrega > 0 ? ' (+' + taxaEntrega.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) + ')' : ''}?</span>
          </label>
        </div>` : ''}
        ${pagamentoAtivo ? `<div id="ip-modal-pix" class="ip-modal-pix" style="display:none;">
          <div class="ip-modal-pix-titulo"><svg class="ic ic-card" aria-hidden="true"><use href="#ic-card"/></svg> Pagar com Pix</div>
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
          <button type="button" id="ip-modal-btn-pix" class="ip-modal-btn ip-modal-btn--pix" onclick="copiarCodigoPix()"><svg class="ic ic-copy" aria-hidden="true"><use href="#ic-copy"/></svg>Copiar código Pix</button>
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
            : '<button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="mostrarInstrucaoEnvio()"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Enviar pelo WhatsApp</button>'}
        </div>
      </div>
      ${!modoBalcao ? `
      <div id="ip-modal-instrucao" class="ip-modal-instrucao">
        <div class="ip-modal-instrucao-seta"><svg class="ic ic-arrow" aria-hidden="true"><use href="#ic-arrow"/></svg></div>
        <div class="ip-modal-instrucao-titulo">Quase lá!</div>
        <div class="ip-modal-instrucao-texto">
          O WhatsApp vai abrir com sua mensagem já pronta.<br>
          Pra ela chegar até nós, você precisa tocar no botão <b>verde de ENVIAR</b> lá dentro do WhatsApp.
        </div>
        <div class="ip-modal-instrucao-destaque">Procure a seta verde <svg class="ic ic-send" aria-hidden="true"><use href="#ic-send"/></svg> e toque nela</div>
        <div class="ip-modal-instrucao-acoes">
          <button type="button" class="ip-modal-btn ip-modal-btn--voltar" onclick="voltarInstrucaoEnvio()">Voltar</button>
          <button type="button" class="ip-modal-btn ip-modal-btn--confirmar ip-modal-btn--whatsapp" onclick="confirmarEnvio()"><svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>Abrir WhatsApp agora</button>
        </div>
      </div>` : ''}
      <div id="ip-modal-sucesso" class="ip-modal-sucesso" style="display:none;">
        <div class="ip-modal-sucesso-check"><svg class="ic ic-check" aria-hidden="true"><use href="#ic-check"/></svg></div>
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
          <span id="ip-foto-destaque" class="ip-foto-tag ip-foto-tag--destaque"><svg class="ic ic-diamond" aria-hidden="true"><use href="#ic-diamond"/></svg>Mais pedido</span>
          <span id="ip-foto-encomenda" class="ip-foto-tag ip-foto-tag--encomenda"><svg class="ic ic-clock" aria-hidden="true"><use href="#ic-clock"/></svg>Sob encomenda</span>
        </div>
        <button type="button" class="ip-foto-fechar" onclick="fecharFotoItem()" aria-label="Fechar"><svg class="ic ic-x" aria-hidden="true"><use href="#ic-x"/></svg></button>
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
    var CATEGORIAS = ${jsonParaScript(grupos.map(g => g.categoria))};
    var MINIMOS = ${minimosJsonSeguro};
    var KITS = ${kitsJsonSeguro};
    var POLITICA_TEXTO = ${jsonParaScript(politicaTextoPlano)};
    var PRAZO_DIAS = ${diasPrazo};
    var PRAZO_POR_ITEM = ${jsonParaScript(prazoPorItem)};
    var NUMERO = ${jsonParaScript(numero)};
    var MODO_BALCAO = ${jsonParaScript(!!modoBalcao)};
    var NOVO_FLUXO = ${jsonParaScript(!!novoFluxoAtivo)};
    var CARDAPIO_ID = ${jsonParaScript(cardapioId)};
    var CHAVE_PIX = ${jsonParaScript(chavePix)};
    var NOME_PIX = ${jsonParaScript(nomeRecebedorPix)};
    var CIDADE_PIX = ${jsonParaScript(cidadeRecebedorPix)};
    var SINAL_ATIVO = ${jsonParaScript(sinalAtivo)};
    var SINAL_FRACAO = ${jsonParaScript(sinalFracao)};
    var PAGAMENTO_ATIVO = ${jsonParaScript(pagamentoAtivo)};
    var COM_ESCOLHA_RECEBIMENTO = ${jsonParaScript(comEscolhaRecebimento)};
    var TAXA_ENTREGA = ${jsonParaScript(taxaEntrega)};
    var API_PEDIDO = ${jsonParaScript(apiPedido && !modoBalcao && !pedidoDireto ? apiPedido : '')};
    var R_COM_ESCOLHA = ${jsonParaScript(!!comEscolhaRapido)};
    var BARRA_PROGRESSO_MINIMO = ${jsonParaScript(config?.barra_progresso_minimo === true)};
  </script>
${modoBalcao ? `<script>${QRCODE_LIB_JS}</script>` : ''}
${assetsExternos ? '<script src="/cardapio-publico-v12.js" defer></script>' : `<script>${CARDAPIO_PUBLICO_JS}</script>`}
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
