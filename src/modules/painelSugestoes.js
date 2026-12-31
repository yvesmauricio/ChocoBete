// Regra única do Painel para "insumos para repor" (usada no Painel, no menu e no Estoque).
// Só conta quem tem mínimo definido e o estoque está nele ou abaixo.
export const precisaRepor = (p) => Number(p.estoque_minimo) > 0 && Number(p.estoque_atual || 0) <= Number(p.estoque_minimo)

export function insumosParaRepor(produtos) {
  return (produtos || []).filter(precisaRepor)
}

// "A, B, C e mais N" (até 3 nomes)
export function listaCurta(itens, f) {
  const t = itens.slice(0, 3).map(f).join(', ')
  return itens.length > 3 ? `${t} e mais ${itens.length - 3}` : t
}
