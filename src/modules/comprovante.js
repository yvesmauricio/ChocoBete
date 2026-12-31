// Comprovante do pedido em imagem, no jeito de cupom de mercado.
// Só valores de venda (nada de custo ou lucro). Não é documento fiscal.
const L = 720, M = 40, FONTE = '"Courier New", Courier, monospace'
const fonte = (tam, forte) => `${forte ? '700 ' : ''}${tam}px ${FONTE}`

function quebrar(ctx, texto, largura) {
  const linhas = []
  let atual = ''
  for (const palavra of String(texto).split(/\s+/)) {
    const teste = atual ? `${atual} ${palavra}` : palavra
    if (ctx.measureText(teste).width <= largura) { atual = teste; continue }
    if (atual) linhas.push(atual)
    atual = palavra
    while (ctx.measureText(atual).width > largura && atual.length > 1) {
      let n = atual.length - 1
      while (n > 1 && ctx.measureText(atual.slice(0, n)).width > largura) n--
      linhas.push(atual.slice(0, n)); atual = atual.slice(n)
    }
  }
  if (atual) linhas.push(atual)
  return linhas
}

// dados: { loja, telefone, data, cliente, itens: [{ qtd, nome, unit, total, subitens? }],
//          totais: [[rotulo, valor]], total, extras: [[rotulo, valor]], obs }
export function desenharComprovante(canvas, d) {
  const ctx = canvas.getContext('2d')
  const passos = []
  let y = 44
  const texto = (t, { tam = 26, forte = false, centro = false, recuo = 0, cor = '#111' } = {}) => {
    ctx.font = fonte(tam, forte)
    for (const linha of quebrar(ctx, t, L - M * 2 - recuo)) {
      const py = y += tam * 1.35
      passos.push(() => { ctx.font = fonte(tam, forte); ctx.fillStyle = cor; ctx.textAlign = centro ? 'center' : 'left'; ctx.fillText(linha, centro ? L / 2 : M + recuo, py) })
    }
  }
  const par = (a, b, { tam = 26, forte = false } = {}) => {
    const py = y += tam * 1.45
    passos.push(() => { ctx.font = fonte(tam, forte); ctx.textAlign = 'left'; ctx.fillText(a, M, py); ctx.textAlign = 'right'; ctx.fillText(b, L - M, py) })
  }
  const traco = () => {
    const py = y += 28
    passos.push(() => { ctx.fillStyle = '#111'; ctx.fillRect(M, py, L - M * 2, 2) })
    y += 8
  }

  if (d.logo) {
    const escala = Math.min(320 / d.logo.width, 170 / d.logo.height)
    const w = d.logo.width * escala, h = d.logo.height * escala, py = y - 14
    passos.push(() => ctx.drawImage(d.logo, (L - w) / 2, py, w, h))
    y += h
  }
  if (d.mostrarNome !== false || !d.logo) texto(String(d.loja || 'Meu pedido').toUpperCase(), { tam: 36, forte: true, centro: true })
  if (d.cnpj) texto(`CNPJ: ${d.cnpj}`, { centro: true })
  if (d.telefone) texto(d.telefone, { centro: true })
  texto('COMPROVANTE DE PEDIDO', { centro: true, forte: true })
  traco()
  if (d.data) texto(`Data: ${d.data}`)
  if (d.cliente) texto(`Cliente: ${d.cliente}`)
  traco()
  for (const i of d.itens) {
    texto(i.nome, { forte: true })
    par(`  ${i.qtd} x ${i.unit}`, i.total)
    for (const sub of i.subitens || []) texto(`• ${sub.qtd}× ${sub.nome}`, { tam: 22, recuo: 20, cor: '#555' })
    y += 8
  }
  traco()
  for (const [a, b] of d.totais) par(a, b)
  par('TOTAL', d.total, { tam: 36, forte: true })
  for (const [a, b] of d.extras || []) par(a, b)
  if (d.obs) { traco(); texto(`Obs.: ${d.obs}`) }
  traco()
  if (d.pix) {
    texto('Pague com Pix', { centro: true, forte: true })
    texto(`Chave: ${d.pix}`, { tam: 30, centro: true })
    traco()
  }
  texto('Obrigada pela preferência!', { centro: true })
  texto('Sem valor fiscal', { tam: 22, centro: true })

  canvas.width = L
  canvas.height = Math.ceil(y + 44)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, L, canvas.height)
  ctx.fillStyle = '#111'
  passos.forEach(p => p())
  return canvas
}

// Logo que não carregar só fica de fora: o comprovante sai do mesmo jeito
const carregarImagem = (src) => new Promise(res => {
  if (!src) return res(null)
  const img = new Image()
  img.onload = () => res(img)
  img.onerror = () => res(null)
  img.src = src
})

export async function gerarImagemComprovante(dados) {
  const logo = await carregarImagem(dados.logo)
  const canvas = desenharComprovante(document.createElement('canvas'), { ...dados, logo })
  return new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('Não deu pra gerar a imagem.')), 'image/png'))
}
