// modules/ofertaCliente.js
// Texto das sugestões de venda na ficha do cliente: rótulo curto em linguagem natural e a
// mensagem de WhatsApp pronta. Só apresentação: quem decide O QUE sugerir é fichaCliente.js.

// Artigo e plural por família de categoria (as famílias vêm de guiaNegocio.familia)
const GENERO = {
  trufa:   { art: 'nossas', plural: 'trufas' },
  bolo:    { art: 'nossos', plural: 'bolos' },
  barra:   { art: 'nossas', plural: 'barras' },
  cone:    { art: 'nossos', plural: 'cones' },
  brownie: { art: 'nossos', plural: 'brownies' },
  presente: { art: 'nossos', plural: 'presentes' },
}

const minusc = (t) => String(t || '').toLocaleLowerCase('pt-BR')
const primeiroNome = (nome) => String(nome || '').trim().split(/\s+/)[0] || ''

/** Linha de apoio sob o nome da categoria sugerida. */
export function subtituloSugestao(g) {
  if (g.tipo === 'par' && g.com) {
    const n = Number(g.junto) || 0
    return `Combina com ${g.com} (${n === 1 ? '1 compra levou' : n + ' compras levaram'} junto${n === 1 ? '' : 's'})`
  }
  return 'Cliente ainda não experimentou (popular no ateliê)'
}

/** "nossos bolos artesanais" ou, para categoria desconhecida, "nossas opções de X". */
function destaque(fam, nome) {
  const g = GENERO[fam]
  return g ? `${g.art} ${g.plural} artesanais` : `nossas opções de ${minusc(nome)}`
}

/** Mensagem pronta para o WhatsApp. */
export function mensagemOferta({ nomeCliente, loja = 'ChocoBete', sugestao }) {
  const nome = primeiroNome(nomeCliente)
  const abertura = `Oi${nome ? ' ' + nome : ''}, tudo bem? Lembrei de você por aqui na ${loja}!`
  const gostoDele = sugestao.tipo === 'par' && sugestao.comFam
    ? (GENERO[sugestao.comFam]
        ? `Como você adora ${GENERO[sugestao.comFam].art} ${GENERO[sugestao.comFam].plural}, `
        : `Como você gosta de ${minusc(sugestao.com)}, `)
    : ''
  const convite = `${gostoDele}${gostoDele ? 'queria' : 'Queria'} te mostrar ${destaque(sugestao.fam, sugestao.nome)} que fazem muito sucesso por aqui.`
  return `${abertura} ${convite} Quer que eu te mande as opções de hoje? 🍫`
}
