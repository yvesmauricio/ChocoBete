// Escolha de restauração (arquivo, Drive ou cópia local).
//
// Antes, restaurar num aparelho Admin mantinha a Caderneta atual em
// silêncio — proteção contra backup antigo voltar por cima das vendas
// da Bete. Mas quando a Caderneta DESTE aparelho é a errada (ex.: restaurou
// o backup de outra conta Google), a trava impedia justamente a correção.
// Agora quem restaura escolhe, com as contagens dos dois lados na tela:
// o padrão seguro (primeiro botão) é manter a Caderneta atual; trocar
// tudo é explícito. Cancelar/tocar fora não grava nada.
//
// Proteção anti-sobrescrita: toda restauração mostra a comparação de
// números (clientes/fiados/financeiro do arquivo × deste aparelho) e, se
// o arquivo for menor em alguma contagem ou mais antigo que a última
// alteração daqui, exige uma segunda confirmação explícita de perigo —
// é o caso clássico de conectar a conta Google errada, com backup velho.

const contar = (dados, tabela) => (Array.isArray(dados?.[tabela]) ? dados[tabela].length : 0)

/** Contagens comparáveis de um backup (ou do estado atual exportado). */
export function resumoRestauracao(dados) {
  return {
    lojas: contar(dados, 'cad_lojas'),
    clientes: contar(dados, 'cad_clientes'),
    fiados: contar(dados, 'cad_fiados'),
    financeiro: contar(dados, 'financeiro'),
  }
}

/** Compatibilidade: resumo só da Caderneta. */
export const resumoCaderneta = resumoRestauracao

const ROTULOS = [
  ['clientes', 'cliente(s)'],
  ['fiados', 'lançamento(s) de fiado'],
  ['financeiro', 'lançamento(s) financeiro(s)'],
  ['lojas', 'loja(s)'],
]

const linhaResumo = (rotulo, r) =>
  `• ${rotulo}: ${ROTULOS.map(([chave, nome]) => `${r[chave] ?? 0} ${nome}`).join(', ')}`

const ms = (data) => {
  const t = data instanceof Date ? data.getTime() : Date.parse(data || '')
  return Number.isFinite(t) && t > 0 ? t : null
}

/**
 * O arquivo parece uma regressão em relação a este aparelho?
 * Menor em qualquer contagem relevante, ou mais antigo que a última
 * alteração/sincronização daqui. Devolve { regressao, motivos[] }.
 */
export function avaliarRegressaoRestauracao({ atual, arquivo, dataArquivo = null, dataAtual = null }) {
  const motivos = []
  for (const [chave, nome] of ROTULOS) {
    if ((arquivo?.[chave] ?? 0) < (atual?.[chave] ?? 0)) {
      motivos.push(`${nome}: ${arquivo[chave]} na restauração contra ${atual[chave]} neste aparelho`)
    }
  }
  const tArquivo = ms(dataArquivo)
  const tAtual = ms(dataAtual)
  if (tArquivo && tAtual && tArquivo < tAtual) {
    motivos.push('a restauração é mais antiga que a última alteração deste aparelho')
  }
  return { regressao: motivos.length > 0, motivos }
}

const dataBR = (data) => {
  const t = ms(data)
  if (!t) return null
  return new Date(t).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

/**
 * Texto do diálogo de escolha/comparação. `origem` nomeia de onde vem a
 * restauração ("desse arquivo", "dessa versão do Drive", "dessa cópia local").
 */
export function mensagemEscolhaRestauracao({
  origem, atual, arquivo, dataArquivo = null, dataAtual = null, ehAdmin = true,
}) {
  const { regressao, motivos } = avaliarRegressaoRestauracao({ atual, arquivo, dataArquivo, dataAtual })
  const linhas = [
    `Isso vai substituir os dados deste aparelho pelo conteúdo ${origem}. Antes, uma cópia de segurança do estado atual fica guardada.`,
    '',
    'Compare os números antes de decidir:',
    linhaResumo('Neste aparelho agora', atual),
    linhaResumo('Na restauração', arquivo),
  ]
  const quandoArquivo = dataBR(dataArquivo)
  const quandoAtual = dataBR(dataAtual)
  if (quandoArquivo) linhas.push(`• Data da restauração: ${quandoArquivo}`)
  if (quandoAtual) linhas.push(`• Última alteração/sincronização deste aparelho: ${quandoAtual}`)
  if (regressao) {
    linhas.push(
      '',
      '⚠️ ATENÇÃO: essa restauração parece MENOR ou MAIS ANTIGA que os dados daqui:',
      ...motivos.map((m) => `• ${m}`),
      'Confira se não é backup de outra conta Google ou versão velha. Restaurar pode fazer dados sumirem deste aparelho.',
    )
  }
  if (ehAdmin) {
    linhas.push(
      '',
      'A Caderneta (vendas, clientes, lojas e preços) você escolhe:',
      '• Manter Caderneta atual (recomendado): restaura o resto e NÃO mexe nas vendas/clientes de agora — é o certo quando o arquivo é antigo e quem vende é outro aparelho.',
      '• Trocar tudo: a Caderneta deste aparelho também é substituída pela da restauração — é o certo quando a Caderneta de agora está errada e a do arquivo é a boa.',
    )
  }
  return linhas.join('\n')
}

/** Segunda confirmação, só quando há regressão. */
export function mensagemConfirmacaoRegressao({ origem, atual, arquivo, dataArquivo = null, dataAtual = null }) {
  const { motivos } = avaliarRegressaoRestauracao({ atual, arquivo, dataArquivo, dataAtual })
  return [
    `Confirmar mesmo assim a restauração ${origem}?`,
    '',
    linhaResumo('Neste aparelho agora', atual),
    linhaResumo('Na restauração', arquivo),
    '',
    'Sinais de versão menor/mais antiga:',
    ...motivos.map((m) => `• ${m}`),
    '',
    'Se for a conta Google errada ou um backup velho, cancele agora — nada foi alterado ainda. A cópia de segurança do estado atual fica guardada antes de restaurar.',
  ].join('\n')
}

/**
 * Traduz a resposta do diálogo de escolha.
 * Admin: true = manter (padrão seguro), 'alternativa' = trocar tudo,
 * qualquer outra coisa = cancelar (null, nada grava).
 * Não-Admin: confirmação simples, troca tudo (comportamento de sempre).
 */
export function interpretarEscolhaRestauracao(resposta, ehAdmin) {
  if (!ehAdmin) return resposta === true ? { manterCaderneta: false } : null
  if (resposta === true) return { manterCaderneta: true }
  if (resposta === 'alternativa') return { manterCaderneta: false }
  return null
}
