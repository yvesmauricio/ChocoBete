// Prévia da importação de extrato: resume o arquivo e mostra os repetidos
// ANTES de gravar. Não classifica nem grava: quem decide duplicidade é o
// plano da store (mesmo banco + mesma conta; legado sem escopo compara
// com todos) e quem classifica é a importação. Repetido só entra se a
// pessoa marcar a exceção na tela.

function dataBr(iso) {
  const [ano, mes, dia] = String(iso || '').slice(0, 10).split('-')
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : ''
}

function resumirRepetido(detalhe) {
  const item = detalhe?.item || {}
  const existente = detalhe?.existente || null
  return {
    chave: String(detalhe?.chave ?? detalhe?.indice ?? ''),
    tipo: detalhe?.tipo === 'arquivo' ? 'arquivo' : 'sistema',
    data: String(item.data || '').slice(0, 10),
    dataLabel: dataBr(item.data),
    descricao: item.descricao_original || item.descricao || '',
    tipoLancamento: item.tipo || '',
    valor: Number(item.valor || 0),
    ocorrencia: detalhe?.ocorrencia || 1,
    legado: detalhe?.legado === true,
    motivo: detalhe?.tipo === 'arquivo'
      ? 'Mesma data, valor e descrição de outro lançamento deste arquivo.'
      : detalhe?.legado
        ? 'Registro antigo sem banco ou conta: comparado com todos para não duplicar.'
        : 'Já existe nesta conta com a mesma data, valor e descrição.',
    existenteConta: existente?.conta_nome || '',
    existenteCategoria: existente?.categoria || ''
  }
}

export function resumirPreviaImportacao(lancamentos = [], conta = null, bancoLabel = '', plano = null) {
  const validos = (Array.isArray(lancamentos) ? lancamentos : [])
    .filter(l => l && l.data && Number.isFinite(Number(l.valor)))
  const datas = validos.map(l => String(l.data).slice(0, 10)).sort()
  const entradas = validos.filter(l => Number(l.valor) > 0)
  const saidas = validos.filter(l => Number(l.valor) < 0)
  const natureza = conta?.natureza === 'empresarial' ? 'empresarial' : 'pessoal'
  const inicio = datas[0] || ''
  const fim = datas[datas.length - 1] || ''
  const repetidos = (plano?.repetidos || []).map(resumirRepetido)
  const jaNoSistema = repetidos.filter(r => r.tipo === 'sistema')
  const repetidosArquivo = repetidos.filter(r => r.tipo === 'arquivo')
  return {
    bancoLabel,
    contaNome: conta?.nome || 'Conta selecionada',
    titular: conta?.titular || '',
    natureza,
    naturezaLabel: natureza === 'empresarial' ? 'Empresarial (empresa)' : 'Pessoal',
    qtd: validos.length,
    qtdEntradas: entradas.length,
    qtdSaidas: saidas.length,
    qtdNovos: plano ? (plano.novos?.length || 0) : validos.length,
    qtdJaNoSistema: jaNoSistema.length,
    qtdRepetidosArquivo: repetidosArquivo.length,
    repetidos,
    jaNoSistema,
    repetidosArquivo,
    totalEntradas: entradas.reduce((acc, l) => acc + Number(l.valor), 0),
    totalSaidas: saidas.reduce((acc, l) => acc + Math.abs(Number(l.valor)), 0),
    periodoInicio: inicio,
    periodoFim: fim,
    periodoLabel: !inicio ? '' : inicio === fim ? dataBr(inicio) : `${dataBr(inicio)} a ${dataBr(fim)}`,
    avisoNatureza: natureza === 'empresarial'
      ? 'Conta da empresa: Pix recebido entra direto como Receita de Vendas.'
      : 'Conta pessoal: o que o app não reconhecer vai para "A classificar", para você revisar depois.'
  }
}
