// Identificação de um lote: descrição (o que foi / pra quem) e valor da encomenda.
// Os dois ficam gravados em todos os itens do lote, para não sumir se um item for excluído.

export function infoDoLote(itens = []) {
  const achar = (campo) => itens.find(i => i[campo])?.[campo]
  // Zero digitado (cortesia/presente) é valor de verdade, diferente de "não
  // informado" (null): sem distinguir, o lote de cortesia voltava a exibir o
  // valor automático calculado pelos preços (C20).
  const comValor = itens.find(i => i.valor_encomenda !== null && i.valor_encomenda !== undefined && i.valor_encomenda !== '')
  return {
    descricao_lote: achar('descricao_lote') || '',
    valor_encomenda: comValor ? (Number(comValor.valor_encomenda) || 0) : null,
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
  const manualValor = atual.valor_encomenda !== null && atual.valor_encomenda !== antes?.valor
  return {
    descricao_lote: manualDesc ? atual.descricao_lote : auto.descricao,
    valor_encomenda: manualValor ? atual.valor_encomenda : auto.valor,
    info_pedidos: auto,
  }
}

// Lote sem descrição digitada: resume o que foi feito, ex. "24 Trufas, 5 Barrinhas".
export function descricaoAutomatica(itens = [], receitas = []) {
  const porCategoria = new Map()
  for (const i of itens) {
    const r = receitas.find(x => x.uuid === i.receita_id)
    const nome = String(r?.categoria || i.receita_nome || i.nome_receita || 'Produção').trim()
    const unidade = String(i.unidade_rendimento || r?.unidade_rendimento || 'un').toLowerCase()
    // receita que rende em peso ou volume: mostra só o nome, sem contar gramas como unidades
    const qtd = ['g', 'kg', 'ml', 'l'].includes(unidade) ? 0 : Number(i.quantidade_produzida || i.quantidade) || 0
    porCategoria.set(nome, (porCategoria.get(nome) || 0) + qtd)
  }
  return [...porCategoria]
    .map(([nome, qtd]) => qtd ? `${qtd} ${qtd > 1 && !/s$/i.test(nome) ? nome + 's' : nome}` : nome)
    .join(', ')
}
