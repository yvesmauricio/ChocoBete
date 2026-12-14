// Identificação de um lote: descrição (o que foi / pra quem) e valor da encomenda.
// Os dois ficam gravados em todos os itens do lote, para não sumir se um item for excluído.

export function infoDoLote(itens = []) {
  const achar = (campo) => itens.find(i => i[campo])?.[campo]
  return {
    descricao_lote: achar('descricao_lote') || '',
    valor_encomenda: Number(achar('valor_encomenda')) || 0,
  }
}

// Lote criado pelos pedidos: preenche sozinho, mas o que foi digitado à mão continua valendo.
export function infoDosPedidos(pedidos, nomeDe, anteriores = []) {
  const auto = {
    descricao: pedidos.map(p => nomeDe(p) || 'Balcão').join(', '),
    valor: Math.round(pedidos.reduce((t, p) => t + (Number(p.total) || 0) - (Number(p.entregaValor) || 0), 0) * 100) / 100,
  }
  const atual = infoDoLote(anteriores)
  const antes = anteriores.find(i => i.info_pedidos)?.info_pedidos
  const manualDesc = atual.descricao_lote && atual.descricao_lote !== antes?.descricao
  const manualValor = atual.valor_encomenda && atual.valor_encomenda !== antes?.valor
  return {
    descricao_lote: manualDesc ? atual.descricao_lote : auto.descricao,
    valor_encomenda: manualValor ? atual.valor_encomenda : auto.valor,
    info_pedidos: auto,
  }
}
