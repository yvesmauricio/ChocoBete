// Pagamento do pedido. Dois dados guardam tudo:
//   pedido.pagoValor          → quanto já foi recebido fora da Caderneta (null = não informado)
//   cad_fiados.pedidoUuid     → o fiado nascido deste pedido (o saldo e a baixa ficam na Caderneta)
// O estado é sempre calculado, então mudar na Caderneta já reflete no pedido.
import { db, anexarOperacao, operacaoDeRegistro } from '../db.js'
import { centavos, getNomesLojas } from '../composables/useCaderneta.js'
import { fiadoQuitado, validarVencimento } from './fiadoRegras.js'

export { fiadoQuitado, fiadoAberto } from './fiadoRegras.js'

export const totalDoPedido = (p) => centavos(p?.total)

export function estadoPagamento(p, fiado) {
  const total = totalDoPedido(p)
  if (fiado) {
    const saldo = centavos(fiado.saldo)
    // Saldo de até R$ 0,01 é quitado (mesma tolerância da Caderneta).
    return saldo > 0.01
      ? { id: 'fiado', falta: saldo, recebido: centavos(Math.min(total, Math.max(0, total - saldo))) }
      : { id: 'pago', falta: 0, recebido: total }
  }
  if (p?.pagoValor == null) return { id: 'indefinido', falta: total, recebido: 0 }
  const recebido = centavos(p.pagoValor)
  const falta = centavos(Math.max(0, total - recebido))
  return { id: falta > 0 ? 'receber' : 'pago', falta, recebido }
}

/** Quanto falta receber DESTE pedido fora da Caderneta (P15): pedido com
 *  fiado não entra (o saldo já conta no fiado, seria dobrar); pagamento
 *  não informado também não (não se sabe se deve). Cancelado não deve. */
export function recebivelDoPedido(pedido, fiado) {
  if (!pedido || pedido.status === 'cancelado' || pedido.status === 'pre_pedido' || fiado) return 0
  const e = estadoPagamento(pedido)
  return e.id === 'receber' ? e.falta : 0
}

export function totalRecebivelPedidos(pedidos, fiados) {
  const porPedido = new Map()
  for (const f of fiados || []) if (f?.pedidoUuid && !porPedido.has(f.pedidoUuid)) porPedido.set(f.pedidoUuid, f)
  return centavos((pedidos || []).reduce((t, p) => t + recebivelDoPedido(p, porPedido.get(p?.uuid)), 0))
}

/** Registro aditivo do destino do valor já recebido ao cancelar (P3).
 *  Não mexe em fiado nem em histórico: só anota no pedido o que foi feito. */
export function registroDestinoRecebido(pedido, fiado, destino, em = new Date().toISOString()) {
  const recebido = estadoPagamento(pedido, fiado).recebido
  return { destino, valorRecebido: recebido, em }
}

export const buscarFiadoDoPedido = (uuid) => db.cad_fiados.filter(f => f.pedidoUuid === uuid).first()

/** Cria o fiado do que falta receber. Se o pedido já tem um, devolve o mesmo (nunca duplica a dívida). */
export async function lancarNoFiado(pedido, clienteId, dataVenc) {
  const { erro } = validarVencimento(dataVenc, { hojeISO: new Date().toLocaleDateString('sv') })
  if (erro) throw new Error(erro)
  const nomes = await getNomesLojas()
  return db.transaction('rw', db.cad_fiados, db.cad_clientes, db.fila_operacoes, db.meta_sync, async () => {
    const existente = await buscarFiadoDoPedido(pedido.uuid)
    if (existente) return existente
    const cliente = await db.cad_clientes.get(clienteId)
    if (!cliente) throw new Error('Cliente não encontrado na Caderneta.')
    const valor = estadoPagamento(pedido).falta
    if (!(valor > 0)) throw new Error('Não há valor em aberto neste pedido.')
    const agora = new Date()
    const fiado = {
      pedidoUuid: pedido.uuid,
      clienteId, clienteNome: cliente.nome,
      lojaId: cliente.lojaId, lojaNome: nomes[cliente.lojaId] || '',
      itens: [],
      descricaoLivre: `Pedido${pedido.codigo ? ` nº ${pedido.codigo}` : ''}: ${(pedido.itens || []).map(i => `${i.qtd}x ${i.nome}`).join(', ')}`,
      total: valor, saldo: valor, status: 'aberto',
      dataVenda: agora.toLocaleDateString('sv'), horaVenda: agora.toTimeString().slice(0, 5),
      dataVenc, criadoEm: agora.toISOString(),
    }
    fiado.id = await db.cad_fiados.add(fiado)
    const gravado = await db.cad_fiados.get(fiado.id)
    await anexarOperacao(operacaoDeRegistro('cad_fiados', 'venda_fiado.criar', gravado))
    return fiado
  })
}

/** Desvincula o fiado QUITADO do pedido sem apagar histórico (P3): o fiado
 *  continua na Caderneta com `pedidoUuidAnterior`, e o pedido passa a guardar
 *  em `pagoValor` o que já foi recebido (senão voltaria a "faltar" tudo). */
export async function desvincularFiadoQuitado(uuid, { pagoValor = null } = {}) {
  return db.transaction('rw', db.cad_fiados, db.cardapio_pedidos, db.fila_operacoes, db.meta_sync, async () => {
    const f = await buscarFiadoDoPedido(uuid)
    if (!f) return null
    if (!fiadoQuitado(f)) throw new Error('Este fiado ainda está em aberto. Receba ou ajuste pela Caderneta.')
    const patchFiado = {
      pedidoUuid: null,
      pedidoUuidAnterior: uuid,
      desvinculadoEm: new Date().toISOString(),
    }
    await db.cad_fiados.update(f.id, patchFiado)
    await anexarOperacao({
      tipo: 'venda_fiado.corrigir', entidade: 'venda_fiado',
      entidade_uuid: f.uid ?? String(f.id), payload: { patch: patchFiado },
    })
    if (pagoValor != null) {
      await db.cardapio_pedidos.update(uuid, { pagoValor: centavos(pagoValor) })
      await anexarOperacao({
        tipo: 'pedido.corrigir', entidade: 'pedido', entidade_uuid: uuid,
        payload: { patch: { pagoValor: centavos(pagoValor) } },
      })
    }
    return f
  })
}

/** Fiado aberto sem recebimento: apaga. Quitado: desvincula mantendo o
 *  histórico. Aberto com pagamento parcial: ajuste é na Caderneta. */
export async function tirarDoFiado(uuid) {
  const f = await buscarFiadoDoPedido(uuid)
  if (!f) return
  if (fiadoQuitado(f)) {
    const pedido = await db.cardapio_pedidos.get(uuid)
    await desvincularFiadoQuitado(uuid, { pagoValor: pedido ? totalDoPedido(pedido) : null })
    return
  }
  return db.transaction('rw', db.cad_fiados, db.fila_operacoes, db.meta_sync, async () => {
    const atual = await buscarFiadoDoPedido(uuid)
    if (!atual) return
    if (atual.pagamentos?.length || atual.estornos?.length) {
      throw new Error('Este fiado já tem pagamento registrado. Ajuste pela Caderneta.')
    }
    await db.cad_fiados.delete(atual.id)
    await anexarOperacao({ tipo: 'venda_fiado.apagar', entidade: 'venda_fiado', entidade_uuid: atual.uid ?? String(atual.id), payload: {} })
  })
}
