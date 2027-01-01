// modules/kitsMontaveis.js
// "Kits montáveis": o cliente escolhe os sabores na hora e o preço sai sozinho.
// Cada FORMATO descreve uma caixa (ex.: "Caixa 5 trufas") — capacidade, quais
// categorias do cardápio podem entrar, extras (fita, etiqueta) e como cobrar.
// Funções puras (sem banco/rede) pra poderem ser testadas. Guardado em config.

import { configGet, configSet } from '../db.js'

export const CHAVE_KITS = 'kits_montaveis'
export const CHAVE_CAPA_KITS = 'kits_capa' // imagem de fundo do bloco "Monte seu kit" no cardápio (dataURL)

export async function carregarCapaKits() {
  const v = await configGet(CHAVE_CAPA_KITS, '')
  return typeof v === 'string' ? v : ''
}
export async function salvarCapaKits(dataUrl) {
  await configSet(CHAVE_CAPA_KITS, dataUrl || '')
}

export const FORMATO_DEFAULT = () => ({
  id: 'kit-' + Math.random().toString(36).slice(2, 9),
  nome: '',
  foto: '',               // dataURL (já reduzida) mostrada no cardápio do balcão; vazio = sem foto
  ativo: true,
  capacidade: 5,          // quantas unidades cabem na caixa
  categorias: [],         // categorias do cardápio permitidas (ex.: ['Trufa'])
  caixa_uuid: '',         // produto tipo "embalagem" (a caixa) — entra no custo
  extras: [],             // [{ uuid, qtd }] — laço/fita (cm), etiqueta etc. — entram no custo
  preco_modo: 'soma',     // 'soma' = soma dos sabores + adicional | 'fixo' = preço fechado
  preco_fixo: 0,
  adicional: 0,           // R$/kit COBRADO do cliente no modo 'soma' (montagem/embalagem) — entra no PREÇO
  custo_embalagem: 0,     // R$/kit que a embalagem CUSTA (manual, opcional): entra no CUSTO, não no preço
  montagem: 0,            // R$/kit do tempo de montar (opcional): entra no CUSTO, não no preço
  margem: 40,             // % de lucro desejado sobre o preço de venda
})

export function normalizarFormato(f) {
  const base = FORMATO_DEFAULT()
  const x = { ...base, ...(f || {}) }
  x.nome = String(x.nome || '').trim()
  x.foto = typeof x.foto === 'string' && x.foto.startsWith('data:image/') ? x.foto : ''
  x.capacidade = Math.max(1, Math.min(60, Math.floor(Number(x.capacidade) || 1)))
  x.categorias = Array.isArray(x.categorias) ? x.categorias.filter(Boolean) : []
  x.extras = (Array.isArray(x.extras) ? x.extras : [])
    .map(e => ({ uuid: e?.uuid, qtd: Math.max(0, Number(e?.qtd) || 0) }))
    .filter(e => e.uuid && e.qtd > 0)
  x.preco_modo = x.preco_modo === 'fixo' ? 'fixo' : 'soma'
  x.preco_fixo = Math.max(0, Number(x.preco_fixo) || 0)
  x.adicional = Math.max(0, Number(x.adicional) || 0)
  x.custo_embalagem = Math.max(0, Number(x.custo_embalagem) || 0) // formato antigo sem o campo = 0
  x.montagem = Math.max(0, Number(x.montagem) || 0)
  x.ativo = x.ativo !== false
  x.margem = Math.max(0, Math.min(90, Number(x.margem ?? 40) || 0))
  return x
}

export async function carregarKits() {
  const salvo = await configGet(CHAVE_KITS, [])
  return (Array.isArray(salvo) ? salvo : []).map(normalizarFormato)
}

export async function salvarKits(lista) {
  await configSet(CHAVE_KITS, (lista || []).map(normalizarFormato))
}

/** Sabores que podem entrar no formato (itens já ativos no cardápio, filtrados por categoria). */
export function opcoesDoFormato(formato, itensCardapio) {
  const cats = new Set(formato.categorias)
  return (itensCardapio || []).filter(i => cats.has(i.categoria))
}

/**
 * Kit órfão: sem categoria escolhida (ou sem nenhum item ativo nas
 * categorias escolhidas) o kit nunca aparece no balcão — salvar assim
 * cria um cadastro morto sem avisar. Devolve o motivo, ou '' se pode
 * salvar. Sem itens conhecidos (lista não carregada), só a falta de
 * categoria bloqueia: categoria com item temporariamente inativo é
 * decisão de quem edita, mas continua avisada na tela.
 */
export function motivoKitOrfao(formato, itensCardapio) {
  const cats = (formato?.categorias || []).filter(Boolean)
  if (!cats.length) return 'Escolha pelo menos uma categoria no passo 1: sem categoria, o kit não aparece no balcão.'
  if (Array.isArray(itensCardapio) && itensCardapio.length && !opcoesDoFormato({ categorias: cats }, itensCardapio).length) {
    return 'Nenhum item ativo nas categorias escolhidas: ative uma receita dessas categorias no cardápio ou escolha outra categoria, senão o kit não aparece no balcão.'
  }
  return ''
}

/**
 * Preço do kit. escolhas = [{ preco, qtd }]  (preço de venda de cada sabor).
 * 'fixo' ignora os sabores; 'soma' = Σ preço×qtd + adicional.
 */
export function precoDoKit(formato, escolhas) {
  if (formato.preco_modo === 'fixo') return precoInteiro(formato.preco_fixo)
  const soma = (escolhas || []).reduce((t, e) => t + (Number(e.preco) || 0) * (Number(e.qtd) || 0), 0)
  return precoInteiro(soma + formato.adicional)
}

export const totalEscolhido = (escolhas) => (escolhas || []).reduce((t, e) => t + (Number(e.qtd) || 0), 0)

/** { ok, faltam, sobram } — o kit só entra no pedido com a caixa CHEIA. */

/**
 * Custo de produzir 1 kit (só pro dono ver margem — nunca vai pro cliente).
 * custoSabor(uuid) e custoProduto(uuid) vêm do store (custo unitário já calculado).
 * Sem sabores escolhidos, usa a média dos sabores permitidos (estimativa).
 */
export function custoDoKit(formato, { escolhas = null, opcoes = [], custoSabor, custoProduto }) {
  let custoSabores = 0
  if (escolhas && totalEscolhido(escolhas) > 0) {
    custoSabores = escolhas.reduce((t, e) => t + custoSabor(e.uuid) * (Number(e.qtd) || 0), 0)
  } else if (opcoes.length) {
    const media = opcoes.reduce((t, o) => t + custoSabor(o.uuid), 0) / opcoes.length
    custoSabores = media * formato.capacidade
  }
  return round2(custoSabores + custoFixoKit(formato, { custoProduto }).custo)
}

/**
 * Custo das embalagens de 1 kit, dos dois jeitos de lançar:
 * - itemizado: caixa + extras do cadastro (custo exato, baixa de estoque);
 * - manual (`custo_embalagem`): valor fechado digitado (ex.: "gasto uns R$ 2"),
 *   pra quem não quer detalhar item a item.
 * Os dois SOMAM: sem itens, o manual é o custo das embalagens; com itens, ele
 * é só o complemento ("outros custos") — nunca substitui nem some em silêncio.
 */
export function custoEmbalagemKit(formato, { custoProduto, existeProduto = null }) {
  const faltando = []
  let itemizado = 0
  const somar = (uuid, qtd) => {
    if (!uuid || !(qtd > 0)) return
    const unit = Number(custoProduto(uuid)) || 0
    if (!(unit > 0) || (existeProduto && !existeProduto(uuid))) faltando.push(uuid)
    itemizado += unit * qtd
  }
  somar(formato?.caixa_uuid, 1)
  for (const e of formato?.extras || []) somar(e.uuid, Number(e.qtd) || 0)
  const manual = Math.max(0, Number(formato?.custo_embalagem) || 0)
  const temItens = Boolean(formato?.caixa_uuid) || (formato?.extras || []).some(e => e?.uuid && Number(e.qtd) > 0)
  return { manual: round2(manual), itemizado: round2(itemizado), total: round2(manual + itemizado), temItens, faltando }
}

/**
 * Custo fixo de 1 kit, sem os sabores: embalagens (itemizadas + manual) +
 * tempo de montagem (se houver). `faltando` lista os uuids de caixa/extras
 * sem custo (removidos ou sem preço): quem exibe marca "custo parcial" em
 * vez de tratar como zero silencioso. O manual nunca entra em `faltando`:
 * quem digitou o valor declarou o custo.
 * existeProduto(uuid) é opcional; sem ele, custo zero conta como faltando.
 */
export function custoFixoKit(formato, { custoProduto, existeProduto = null }) {
  const emb = custoEmbalagemKit(formato, { custoProduto, existeProduto })
  const montagem = Math.max(0, Number(formato?.montagem) || 0)
  return { custo: round2(emb.total + montagem), faltando: emb.faltando, montagem, custoEmbalagem: emb.total }
}

/**
 * Quebra do preço cobrado num kit (C12/P24): quanto foi pelas trufas e quanto
 * é o adicional, por kit. componentes = [{ precoUnit, qtd }] POR KIT, com o
 * preço de venda de cada sabor (null = sabor não achado). Devolve null —
 * esconde a quebra — se faltar sabor ou se o adicional ficar negativo além
 * de arredondamento (preço atual dos sabores acima do que foi cobrado).
 */
export function quebraPrecoKit({ precoKit, componentes }) {
  const preco = Number(precoKit)
  if (!Number.isFinite(preco) || preco < 0 || !Array.isArray(componentes) || !componentes.length) return null
  let trufas = 0
  for (const c of componentes) {
    const unit = c?.precoUnit == null ? NaN : Number(c.precoUnit)
    const qtd = Number(c?.qtd) || 0
    if (!Number.isFinite(unit) || unit < 0 || !(qtd > 0)) return null
    trufas += unit * qtd
  }
  trufas = round2(trufas)
  const adicionalBruto = round2(preco - trufas)
  if (adicionalBruto < -0.01) return null
  return { trufasPorKit: trufas, adicionalPorKit: Math.max(0, adicionalBruto), precoKit: round2(preco) }
}

/** Texto curto pra nota/pedido: "Caixa 5 trufas: 2x Tradicional, 3x Maracujá" */

/** Preço de venda sempre em reais inteiros, arredondado pra cima (nunca come o lucro). */
export function precoInteiro(v) { return Math.ceil(round2(v)) }

/**
 * Valor inteiro que garante a margem em QUALQUER combinação de sabores.
 * sabores = [{ preco, custo }]. 'fixo' devolve o preço da caixa; 'soma' devolve o adicional.
 * A conta é linear, então o pior caso é sempre a caixa cheia de um único sabor.
 */
export function valorSugerido(formato, sabores, custoFixo) {
  if (!sabores.length) return 0
  const n = formato.capacidade, resto = 1 - formato.margem / 100
  const preciso = sabores.map(s => round2((s.custo * n + custoFixo) / resto) - (formato.preco_modo === 'soma' ? s.preco * n : 0))
  return Math.max(0, precoInteiro(Math.max(...preciso)))
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
