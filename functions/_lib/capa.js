// Fotos dos cartões "Dia a dia" e "Festas" da página /pedido.
const RE_FOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

export function limparFotos(b) {
  const lista = (v) => (Array.isArray(v) ? v : [])
    .filter((f) => typeof f === 'string' && f.length <= 60_000 && RE_FOTO.test(f)).slice(0, 4)
  return { diaadia: lista(b?.diaadia), festa: lista(b?.festa) }
}

// 1 foto ocupa o quadro todo; 2 ficam lado a lado; com 3, a primeira fica alta.
function estilo(total, i) {
  if (total === 1) return ' style="grid-column:1/-1;grid-row:span 2"'
  if (total === 2 || (total === 3 && i === 0)) return ' style="grid-row:span 2"'
  return ''
}

/** Troca os quadrinhos de cada cartão pelas fotos escolhidas. Cartão sem foto escolhida não muda. */
export function aplicarFotos(html, fotos) {
  for (const id of ['diaadia', 'festa']) {
    const lista = fotos[id]
    if (!lista.length) continue
    const quadros = lista.map((f, i) => `<i${estilo(lista.length, i)}><img src="${f}" alt=""></i>`).join('')
    const re = new RegExp(`(href="/pedido-${id}">\\s*<span class="mosaico"[^>]*>)[\\s\\S]*?(</span>)`)
    html = html.replace(re, (_, abre, fecha) => abre + quadros + fecha)
  }
  return html
}
