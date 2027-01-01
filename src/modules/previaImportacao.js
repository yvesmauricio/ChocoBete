// Prévia resumida da importação de extrato (auditoria UX rodada 2, item 14).
// Só resume o que foi lido do arquivo para a pessoa conferir ANTES de gravar:
// não classifica, não grava e não muda nenhuma regra (Pix recebido em conta
// empresarial continua Receita de Vendas; em conta pessoal, desconhecido vai
// para "A classificar" — quem decide isso é a importação na store).

function dataBr(iso) {
  const [ano, mes, dia] = String(iso || '').slice(0, 10).split('-')
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : ''
}

export function resumirPreviaImportacao(lancamentos = [], conta = null, bancoLabel = '') {
  const validos = (Array.isArray(lancamentos) ? lancamentos : [])
    .filter(l => l && l.data && Number.isFinite(Number(l.valor)))
  const datas = validos.map(l => String(l.data).slice(0, 10)).sort()
  const entradas = validos.filter(l => Number(l.valor) > 0)
  const saidas = validos.filter(l => Number(l.valor) < 0)
  const natureza = conta?.natureza === 'empresarial' ? 'empresarial' : 'pessoal'
  const inicio = datas[0] || ''
  const fim = datas[datas.length - 1] || ''
  return {
    bancoLabel,
    contaNome: conta?.nome || 'Conta selecionada',
    titular: conta?.titular || '',
    natureza,
    naturezaLabel: natureza === 'empresarial' ? 'Empresarial (empresa)' : 'Pessoal',
    qtd: validos.length,
    qtdEntradas: entradas.length,
    qtdSaidas: saidas.length,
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
