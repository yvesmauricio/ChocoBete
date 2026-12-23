// Pagamento do pedido. Dois dados guardam tudo:
//   pedido.pagoValor          → quanto já foi recebido fora da Caderneta (null = não informado)
//   cad_fiados.pedidoUuid     → o fiado nascido deste pedido (o saldo e a baixa ficam na Caderneta)
// O estado é sempre calculado, então mudar na Caderneta já reflete no pedido.
import { db } from '../db.js'
import { centavos, getNomesLojas } from '../composables/useCaderneta.js'

export const totalDoPedido = (p) => centavos(p?.total)

export function estadoPagamento(p, fiado) {
  const total = totalDoPedido(p)
  if (fiado) {
    const saldo = centavos(fiado.saldo)
    return saldo > 0 ? { id: 'fiado', falta: saldo, recebido: centavos(total - saldo) } : { id: 'pago', falta: 0, recebido: total }
  }
  if (p?.pagoValor == null) return { id: 'indefinido', falta: total, recebido: 0 }
  const recebido = centavos(p.pagoValor)
  const falta = centavos(Math.max(0, total - recebido))
  return { id: falta > 0 ? 'receber' : 'pago', falta, recebido }
}

export const buscarFiadoDoPedido = (uuid) => db.cad_fiados.filter(f => f.pedidoUuid === uuid).first()

/** Cria o fiado do que falta receber. Se o pedido já tem um, devolve o mesmo (nunca duplica a dívida). */
export async function lancarNoFiado(pedido, clienteId, dataVenc) {
  const nomes = await getNomesLojas()
  return db.transaction('rw', db.cad_fiados, db.cad_clientes, async () => {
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
    return fiado
  })
}

/** Só apaga o fiado que ainda não teve nenhum recebimento; com histórico, o ajuste é na Caderneta. */
export async function tirarDoFiado(uuid) {
  return db.transaction('rw', db.cad_fiados, async () => {
    const f = await buscarFiadoDoPedido(uuid)
    if (!f) return
    if (f.pagamentos?.length || f.estornos?.length) {
      throw new Error('Este fiado já tem pagamento registrado. Ajuste pela Caderneta.')
    }
    await db.cad_fiados.delete(f.id)
  })
}
