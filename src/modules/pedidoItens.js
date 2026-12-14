export function componentesOriginaisKitPedido(item) {
  const componentes = item?.kit?.componentes
  if (Array.isArray(componentes) && componentes.length) return componentes

  const nome = String(item?.nome || '')
  const abertura = nome.lastIndexOf(' (')
  if (abertura < 0 || !nome.endsWith(')')) return []
  const partes = nome.slice(abertura + 2, -1).split(/, (?=\d+(?:[.,]\d+)?x )/)
  const analisadas = partes.map(parte => {
    const match = parte.match(/^(\d+(?:[.,]\d+)?)x (.+)$/)
    return match ? { qtd: Number(match[1].replace(',', '.')), nome: match[2] } : null
  })
  return analisadas.length && analisadas.every(Boolean) ? analisadas : []
}

export function nomeExibicaoItemPedido(item) {
  const nome = String(item?.nome || '')
  const componentes = componentesOriginaisKitPedido(item)
  if (!componentes.length) return nome
  if (!Array.isArray(item?.kit?.componentes) || !item.kit.componentes.length) {
    return nome.slice(0, nome.lastIndexOf(' ('))
  }
  const descricao = ` (${componentes.map(c => `${c.qtd}x ${c.nome}`).join(', ')})`
  return nome.endsWith(descricao) ? nome.slice(0, -descricao.length) : nome
}

export function componentesKitPedido(item) {
  const quantidade = Number(item?.qtd) || 0
  return componentesOriginaisKitPedido(item)
    .map(c => ({ ...c, qtd: quantidade * (Number(c.qtd) || 0) }))
}
