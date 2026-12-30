// Entrega conjunta: a taxa vale UMA vez (no pedido principal). Ao juntar,
// o complemento zera a taxa e guarda a original em `entregaTaxaOriginal`
// (campo aditivo) para desfazer restaurar exatamente o que era.
// Pedido juntado antes desta regra não tem o campo: desfazer não inventa
// taxa nem reescreve o histórico dele.

const cent = (v) => Math.round((Number(v) || 0) * 100) / 100

function comRestante(pedido, total) {
  return pedido?.cobrarSinal
    ? { valorRestante: cent(Math.max(0, total - (Number(pedido.valorPix) || 0))) }
    : {}
}

/** Campos do complemento ao juntar: taxa zerada, total reduzido. */
export function zerarTaxaComplemento(pedido) {
  const taxa = cent(pedido?.entregaValor)
  const total = cent(pedido?.total)
  if (!(taxa > 0)) return { entregaValor: 0, total, ...comRestante(pedido, total) }
  const novoTotal = cent(Math.max(0, total - taxa))
  return {
    entregaValor: 0,
    total: novoTotal,
    entregaTaxaOriginal: taxa,
    ...comRestante(pedido, novoTotal),
  }
}

/** Campos ao desfazer: restaura a taxa guardada; sem ela, não mexe em valor. */
export function restaurarTaxaComplemento(pedido) {
  const original = cent(pedido?.entregaTaxaOriginal)
  const total = cent(pedido?.total)
  if (!(original > 0)) return { entregaValor: cent(pedido?.entregaValor), total }
  const novoTotal = cent(total + original)
  return {
    entregaValor: original,
    total: novoTotal,
    entregaTaxaOriginal: null,
    ...comRestante(pedido, novoTotal),
  }
}
