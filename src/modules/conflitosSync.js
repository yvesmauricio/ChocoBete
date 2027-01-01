// Conflito de sincronização em linguagem simples (área do Admin).
//
// O servidor manda o fato cru (tipo, entidade, payload da operação e o
// estado atual do registro); aqui vira frase que o Yves entende sem
// precisar abrir o D1: o que o aparelho tentou fazer, em qual registro,
// quem/quando, e os valores dos dois lados. Custo/margem nunca entra no
// resumo — mesmo sendo tela do Admin, conflito se decide pelo fato
// (venda, pagamento, cadastro), não pela formação de custo.

const ENTIDADE_ROTULO = {
  insumo: 'insumo',
  receita: 'receita',
  producao: 'produção',
  financeiro: 'lançamento financeiro',
  historico_preco: 'histórico de preço',
  historico_preco_venda: 'histórico de preço de venda',
  loja_fiado: 'loja da Caderneta',
  cliente_fiado: 'cliente da Caderneta',
  venda_fiado: 'venda no fiado',
  pedido: 'pedido/encomenda',
  cliente: 'cliente de pedidos',
  config: 'configuração',
}

const ACAO_ROTULO = {
  criar: 'criar',
  editar: 'editar',
  corrigir: 'corrigir',
  apagar: 'apagar',
  cancelar: 'cancelar',
  limpar: 'limpar vários registros',
  registrar: 'registrar',
  concluir: 'concluir',
  lancar: 'lançar',
  classificar: 'classificar',
  estornar: 'estornar',
  agendar: 'agendar',
  pronto: 'marcar como pronto',
  entregar: 'marcar como entregue',
  alterar: 'alterar',
  entrada: 'dar entrada no estoque',
  baixa: 'dar baixa no estoque',
  devolucao: 'devolver ao estoque',
  ajuste: 'ajustar o estoque',
}

const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const numero = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null)

export const formatarReais = (v) => {
  const n = numero(v)
  if (n === null) return null
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function nomeDoRegistro(dados) {
  if (!ehObjeto(dados)) return ''
  for (const chave of ['clienteNome', 'nome', 'descricao', 'titulo', 'lojaNome']) {
    const v = dados[chave]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

function registroDaTentativa(conflito) {
  const payload = ehObjeto(conflito?.payload) ? conflito.payload : {}
  if (ehObjeto(payload.registro)) return payload.registro
  if (ehObjeto(payload.patch)) return payload.patch
  return {}
}

function somaPagamentos(dados) {
  const pagamentos = Array.isArray(dados?.pagamentos) ? dados.pagamentos : []
  if (!pagamentos.length) return null
  return pagamentos.reduce((s, p) => s + (numero(p?.valor) || 0), 0)
}

/** Linhas curtas de valor/status de um lado (servidor ou tentativa). */
function linhasDeValores(dados, { apagado = false } = {}) {
  if (!ehObjeto(dados) || !Object.keys(dados).length) {
    return apagado ? ['Registro apagado'] : []
  }
  const linhas = []
  if (apagado) linhas.push('Registro apagado no servidor')
  const status = typeof dados.status === 'string' ? dados.status : ''
  const total = formatarReais(dados.total)
  const saldo = formatarReais(dados.saldo)
  const valor = formatarReais(dados.valor)
  const pago = formatarReais(somaPagamentos(dados))
  if (total) linhas.push(`Total ${total}`)
  if (saldo && saldo !== total) linhas.push(`Saldo em aberto ${saldo}`)
  if (pago) linhas.push(`Já recebido ${pago}`)
  if (!total && valor) linhas.push(`Valor ${valor}`)
  if (status) linhas.push(`Situação: ${status}`)
  const estoque = numero(dados.estoque_atual)
  if (estoque !== null) linhas.push(`Estoque ${estoque}`)
  return linhas
}

/**
 * Resumo pronto pra tela:
 * { titulo, oQueAconteceu, registro, quemQuando, servidor[], tentativa[],
 *   aplicarSignifica, manterSignifica }
 */
export function resumirConflito(conflito) {
  const entidade = ENTIDADE_ROTULO[conflito?.entidade] || conflito?.entidade || 'registro'
  const acaoBruta = String(conflito?.tipo || '').split('.').at(-1) || ''
  const acao = ACAO_ROTULO[acaoBruta] || acaoBruta || 'alterar'
  const tentativaDados = registroDaTentativa(conflito)
  const servidorDados = ehObjeto(conflito?.servidor?.dados) ? conflito.servidor.dados : null
  const nome = nomeDoRegistro(servidorDados) || nomeDoRegistro(tentativaDados)
  const registro = nome ? `${entidade} de ${nome}` : entidade

  const quem = conflito?.usuario?.nome || conflito?.usuario?.email ||
    (conflito?.papel === 'vendedor' ? 'Vendedor' : conflito?.papel === 'admin' ? 'Admin' : '')
  const aparelho = conflito?.aparelho?.nome || conflito?.aparelho?.plataforma || ''
  const quandoMs = Number(conflito?.criado_aparelho_em || conflito?.criado_em) || null
  const quando = quandoMs
    ? new Date(quandoMs).toLocaleString('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : ''

  const uidsLimpar = Array.isArray(conflito?.payload?.uids)
    ? conflito.payload.uids.length : 0
  const tentativa = linhasDeValores(tentativaDados)
  const valorTentativa = formatarReais(conflito?.payload?.valor)
  if (valorTentativa && !tentativa.some(l => l.includes(valorTentativa))) {
    tentativa.unshift(`Valor da operação ${valorTentativa}`)
  }
  if (uidsLimpar) tentativa.unshift(`${uidsLimpar} registro(s) seriam apagados`)

  return {
    titulo: `Tentativa de ${acao} — ${registro}`,
    oQueAconteceu: conflito?.motivo
      ? `O servidor segurou esta operação: ${conflito.motivo}. Nada foi apagado.`
      : 'O servidor segurou esta operação para você decidir. Nada foi apagado.',
    registro,
    quemQuando: [quem, aparelho && `aparelho ${aparelho}`, quando]
      .filter(Boolean).join(' · '),
    servidor: servidorDados
      ? linhasDeValores(servidorDados, { apagado: !!conflito.servidor.apagado })
      : ['Este registro não existe no servidor'],
    tentativa: tentativa.length ? tentativa : [`${acao[0].toUpperCase()}${acao.slice(1)} este registro`],
    aplicarSignifica:
      'A operação entra agora, do jeito que o aparelho tentou. ' +
      'Fica registrada no histórico e os outros aparelhos recebem no próximo sync.',
    manterSignifica:
      'O servidor continua como está e a operação fica só no histórico, sem efeito. ' +
      'Nada é apagado dos dois lados.',
  }
}
