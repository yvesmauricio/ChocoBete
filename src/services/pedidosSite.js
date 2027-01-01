// services/pedidosSite.js
// Traz para dentro do app os pedidos feitos no site (cardápio publicado no servidor).
//
// Eles entram na MESMA tabela dos pedidos do balcão (cardapio_pedidos), então:
//   • aparecem na tela de Pedidos e no aviso "pedidos do cardápio aguardando" da Caderneta;
//   • viajam junto com o resto pelo Drive para os outros aparelhos (a tabela já está no merge).
// Desligado enquanto não houver chave do servidor salva em Ajustes.

import { db, configGet, configSet, importarPedidosSite, removerPedidosApagadosNoServidor } from '../db.js'
import { carregarConfigD1, d1Configurado, buscarPedidosD1, apagarPedidoD1, atualizarPedidoD1 } from './d1Publish.js'
import { montarSnapshotCustoPedido } from '../modules/snapshotCustoPedido.js'
import { criarCustos } from '../store/custos.js'
import { carregarKits } from '../modules/kitsMontaveis.js'

export const CHAVE_CURSOR = 'd1_pedidos_cursor'
export const CHAVE_FILA_APAGAR = 'd1_pedidos_apagar'
export const CHAVE_FILA_STATUS = 'd1_pedidos_status'
// Relê um pouco antes do cursor: pedido gravado por último com carimbo um pouco mais antigo não se perde.
// Seguro: importarPedidosSite ignora o que já está igual aqui.
const FOLGA_CURSOR_MS = 60_000
const reais = (centavos) => Math.round(Number(centavos) || 0) / 100

// O site de produção pode estar protegido pelo Cloudflare Access. O sync local
// só deve sair para a rede quando o desenvolvedor ativar isso explicitamente
// (e configurar um Service Token no proxy do Vite).
const sincronizacaoRemotaDisponivel = () =>
  !import.meta.env.DEV || import.meta.env.VITE_D1_DEV_SYNC === 'true'

/** Converte um pedido do servidor (centavos) para o formato que a tela de pedidos já entende. */
export function pedidoSiteParaApp(p, itens) {
  let extra = {}
  try { extra = JSON.parse(p.dados || '{}') || {} } catch { /* dados corrompidos: segue sem extras */ }
  const pedeSinal = Number(p.sinal_centavos) < Number(p.total_centavos)
  const pedido = {
    uuid: p.uuid,
    origem: 'site',
    codigo: String(p.uuid).slice(-6).toUpperCase(), // o mesmo "Pedido nº" que o cliente manda no WhatsApp
    cardapioId: p.cardapio_id,
    clienteNome: p.cliente_nome || '',
    clienteTelefone: p.cliente_telefone || '',
    recebimento: p.recebimento || 'retirada',
    endereco: extra.endereco || '',
    obs: extra.obs || '',
    itens: itens.map(i => ({ uuid: i.item_uuid, categoria: i.categoria, nome: i.nome, qtd: i.qtd, preco: reais(i.preco_centavos) })),
    itensTotal: reais(p.subtotal_centavos),
    entregaValor: reais(p.taxa_centavos),
    total: reais(p.total_centavos),
    // O servidor não sabe se o cliente já pagou; só mostramos o sinal quando ele é parcial.
    cobrarSinal: pedeSinal,
    valorPix: pedeSinal ? reais(p.sinal_centavos) : 0,
    valorRestante: pedeSinal ? reais(Number(p.total_centavos) - Number(p.sinal_centavos)) : 0,
    temFesta: p.cardapio_id === 'festa',
    // Pré-pedido aguardando confirmação da loja; canal diz por onde entrou.
    status: p.status || 'pre_pedido',
    canal: extra.canal === 'whatsapp' ? 'whatsapp' : 'sistema',
    confirmadoEm: extra.confirmadoEm || null,
    motivoCancelamento: extra.motivoCancelamento || null,
    motivoCancelamentoTexto: extra.motivoCancelamentoTexto || null,
    agendadoPara: extra.agendadoPara || null,
    horaAgendada: extra.horaAgendada || null,
    entregueEm: extra.entregueEm || null,
    canceladoEm: extra.canceladoEm || null,
    producaoData: extra.producaoData || null,
    atualizadoServidorEm: Number(p.atualizado_em) || 0,
    criadoEm: new Date(Number(p.criado_em)).toISOString(),
  }
  // O que foi editado no app vale por cima do pedido original.
  return { ...pedido, ...(extra.edicao || {}) }
}

/**
 * Avisa o servidor que o pedido foi apagado aqui. Se estiver sem internet (ou o servidor falhar),
 * o aviso fica numa fila neste aparelho e é reenviado na próxima verificação. Nunca lança erro.
 */
export async function apagarPedidoNoServidor(uuid) {
  if (!sincronizacaoRemotaDisponivel()) return
  try {
    const cfg = await carregarConfigD1()
    if (!d1Configurado(cfg)) return
    const fila = (await configGet(CHAVE_FILA_APAGAR, [])) || []
    if (!fila.includes(uuid)) await configSet(CHAVE_FILA_APAGAR, [...fila, uuid])
    await descarregarFilaApagar(cfg)
  } catch { /* segue: o aviso fica na fila */ }
}

async function descarregarFilaApagar(cfg) {
  const fila = (await configGet(CHAVE_FILA_APAGAR, [])) || []
  if (!fila.length) return
  const restantes = []
  for (const uuid of fila) {
    try { await apagarPedidoD1(uuid, cfg) } catch { restantes.push(uuid) }
  }
  await configSet(CHAVE_FILA_APAGAR, restantes)
}

/** Propaga status e agendamento para D1; falhas ficam na fila para a próxima busca. */
const CHAVE_FILA_EDICAO = 'd1_pedidos_edicao'

/** Envia a edição de um pedido do site. Sem internet (ou servidor antigo), fica na fila e tenta depois. */
export async function editarPedidoNoServidor(uuid, edicao) {
  if (!sincronizacaoRemotaDisponivel()) return
  try {
    const fila = (await configGet(CHAVE_FILA_EDICAO, [])) || []
    const anterior = fila.find(x => x.uuid === uuid)?.edicao
    await configSet(CHAVE_FILA_EDICAO, [...fila.filter(x => x.uuid !== uuid), { uuid, edicao: { ...anterior, ...JSON.parse(JSON.stringify(edicao)) } }])
    const cfg = await carregarConfigD1()
    if (d1Configurado(cfg)) await descarregarFilaEdicao(cfg)
  } catch { /* a próxima verificação tentará novamente */ }
}

async function descarregarFilaEdicao(cfg) {
  const fila = (await configGet(CHAVE_FILA_EDICAO, [])) || []
  const restantes = []
  for (const item of fila) {
    try { await atualizarPedidoD1(item.uuid, { edicao: item.edicao }, cfg) } catch { restantes.push(item) }
  }
  await configSet(CHAVE_FILA_EDICAO, restantes)
}

export async function atualizarPedidoNoServidor(uuid, status, campos = {}) {
  if (!sincronizacaoRemotaDisponivel()) return
  try {
    const fila = (await configGet(CHAVE_FILA_STATUS, [])) || []
    const item = { uuid, status, agendadoPara: campos.agendadoPara || null, horaAgendada: campos.horaAgendada || null,
                  entregueEm: campos.entregueEm || null, canceladoEm: campos.canceladoEm || null }
    if (Object.prototype.hasOwnProperty.call(campos, 'producaoData')) item.producaoData = campos.producaoData || null
    // Confirmação do pré-pedido e motivo do cancelamento viajam junto.
    if (Object.prototype.hasOwnProperty.call(campos, 'confirmadoEm')) item.confirmadoEm = campos.confirmadoEm || null
    if (Object.prototype.hasOwnProperty.call(campos, 'motivoCancelamento')) item.motivoCancelamento = campos.motivoCancelamento || null
    if (Object.prototype.hasOwnProperty.call(campos, 'motivoCancelamentoTexto')) item.motivoCancelamentoTexto = campos.motivoCancelamentoTexto || null
    await configSet(CHAVE_FILA_STATUS, [...fila.filter(x => x.uuid !== uuid), item])
    const cfg = await carregarConfigD1()
    if (d1Configurado(cfg)) await descarregarFilaStatus(cfg)
  } catch { /* a próxima verificação tentará novamente */ }
}

async function descarregarFilaStatus(cfg) {
  const fila = (await configGet(CHAVE_FILA_STATUS, [])) || []
  const restantes = []
  for (const item of fila) {
    try { await atualizarPedidoD1(item.uuid, item, cfg) } catch { restantes.push(item) }
  }
  await configSet(CHAVE_FILA_STATUS, restantes)
}

/** Custo + quebra do kit gravados na importação, só em pedido NOVO neste
 *  aparelho (existente não é reescrito). Falha aqui nunca trava a importação. */
async function gravarSnapshotNosNovos(pedidos) {
  try {
    const novos = []
    for (const p of pedidos) {
      if (!p.custoSnapshot && !(await db.cardapio_pedidos.get(p.uuid))) novos.push(p)
    }
    if (!novos.length) return
    const [receitas, produtos, kits] = await Promise.all([
      db.receitas.toArray(), db.produtos.toArray(), carregarKits().catch(() => []),
    ])
    const custos = criarCustos({ produtos: { value: produtos }, receitas: { value: receitas } })
    for (const p of novos) {
      p.custoSnapshot = montarSnapshotCustoPedido(p, {
        receitas,
        custoReceita: (r, qtd) => custos.getCustoProducaoReceita(r, qtd),
        maoDeObraReceita: (r, qtd) => custos.getCustoMaoDeObra(r) * (qtd / (Number(r.rendimento) || 1)),
        formatosKit: kits,
        custoProduto: (uuid) => custos.getPrecoUnitarioInsumo(produtos.find(x => x.uuid === uuid)) || 0,
      })
    }
  } catch { /* snapshot é aditivo: sem ele, a tela usa o cálculo atual */ }
}

let emAndamento = null

/** Busca o que chegou desde a última vez. Seguro de chamar de vários lugares ao mesmo tempo. */
export function importarPedidosDoSite() {
  if (!sincronizacaoRemotaDisponivel()) return Promise.resolve({ ativo: false, novos: 0 })
  if (emAndamento) return emAndamento
  emAndamento = (async () => {
    const cfg = await carregarConfigD1().catch(() => null)
    if (!d1Configurado(cfg)) return { ativo: false, novos: 0 }

    await descarregarFilaApagar(cfg).catch(() => {})
    await descarregarFilaStatus(cfg).catch(() => {})
    await descarregarFilaEdicao(cfg).catch(() => {})
    let cursor = Number(await configGet(CHAVE_CURSOR, 0)) || 0
    let novos = 0
    let atualizados = 0
    let removidos = 0
    const datas = new Set()
    for (let volta = 0; volta < 10; volta++) {
      const { pedidos, itens } = await buscarPedidosD1(Math.max(0, cursor - FOLGA_CURSOR_MS), cfg)
      if (!pedidos.length) break
      const itensPorPedido = new Map()
      for (const i of itens) {
        if (!itensPorPedido.has(i.pedido_uuid)) itensPorPedido.set(i.pedido_uuid, [])
        itensPorPedido.get(i.pedido_uuid).push(i)
      }
      // Apagado em outro aparelho: o servidor avisa aqui (apagado_em) para tirarmos a cópia local.
      const apagados = pedidos.filter(p => p.apagado_em != null)
      const vivos = pedidos.filter(p => p.apagado_em == null)
      if (apagados.length) removidos += await removerPedidosApagadosNoServidor(apagados.map(p => p.uuid), datas)
      const convertidos = vivos.map(p => pedidoSiteParaApp(p, itensPorPedido.get(p.uuid) || []))
      await gravarSnapshotNosNovos(convertidos)
      const resultado = await importarPedidosSite(convertidos, datas)
      novos += resultado.novos
      atualizados += resultado.atualizados
      // O cursor só avança DEPOIS de gravar: se algo falhar no meio, busca de novo na próxima.
      cursor = Math.max(cursor, ...pedidos.map(p => Number(p.atualizado_em) || 0))
      await configSet(CHAVE_CURSOR, cursor)
      if (pedidos.length < 200) break
    }
    // Mudança em pedido que veio de outro aparelho: avisa o app para recalcular a produção dessas datas
    if (datas.size && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('pedidos-site:datas', { detail: { datas: [...datas] } }))
    return { ativo: true, novos, atualizados, removidos }
  })()
    .catch(err => ({ ativo: true, novos: 0, erro: err?.message || 'Falha ao buscar pedidos do site.' }))
    .finally(() => { emAndamento = null })
  return emAndamento
}

/**
 * Verifica o servidor de tempos em tempos enquanto o app está aberto e visível,
 * ao voltar para o app e ao voltar a internet. Retorna uma função que desliga tudo.
 */
export function iniciarMonitorPedidosSite({ aoChegar, intervaloMs = 60_000 } = {}) {
  const rodar = async () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    const r = await importarPedidosDoSite()
    if (r.novos > 0 || r.atualizados > 0 || r.removidos > 0) aoChegar?.(r.novos, r.atualizados, r.removidos)
  }
  const aoVoltar = () => { if (document.visibilityState === 'visible') rodar() }
  const timer = setInterval(rodar, intervaloMs)
  const inicio = setTimeout(rodar, 3000)
  document.addEventListener('visibilitychange', aoVoltar)
  window.addEventListener('online', rodar)
  return () => {
    clearInterval(timer)
    clearTimeout(inicio)
    document.removeEventListener('visibilitychange', aoVoltar)
    window.removeEventListener('online', rodar)
  }
}
