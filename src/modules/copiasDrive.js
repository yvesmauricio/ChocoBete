// Cópias do ChocoBete na área oculta (appData) do Google Drive —
// parte pura/testável do gerenciador em Ajustes → Modo avançado.
//
// Por que existe: os backups do Drive ficam numa área que só o app
// enxerga; pelo drive.google.com não dá pra ver nem apagar. Quem
// conectou a conta errada um dia fica com cópias velhas presas lá.
// O gerenciador conecta numa conta SÓ para listar e excluir esses
// arquivos — sem baixar, mesclar ou sincronizar nada.

export const NOME_COPIA_PRINCIPAL = 'ChocoBete-backup.json'
export const PREFIXO_COPIA_HISTORICO = 'ChocoBete-backup-hist-'

/** 'principal' | 'historico' | 'outro' pelo nome do arquivo. */
export function tipoCopiaDrive(nome) {
  const n = String(nome || '')
  if (n === NOME_COPIA_PRINCIPAL) return 'principal'
  if (n.startsWith(PREFIXO_COPIA_HISTORICO)) return 'historico'
  return 'outro'
}

export function rotuloTipoCopiaDrive(tipo) {
  if (tipo === 'principal') return 'Cópia principal'
  if (tipo === 'historico') return 'Versão anterior'
  return 'Arquivo do app'
}

/** Normaliza um arquivo cru da API do Drive. Devolve null sem id. */
export function normalizarCopiaDrive(arquivo) {
  if (!arquivo?.id) return null
  const nome = String(arquivo.name || '(sem nome)')
  const data = arquivo.modifiedTime ? new Date(arquivo.modifiedTime) : null
  return {
    id: arquivo.id,
    nome,
    tipo: tipoCopiaDrive(nome),
    modifiedTime: data && !isNaN(data) ? data : null,
    size: Number(arquivo.size || 0),
    fixada: Boolean(arquivo.appProperties?.pin),
  }
}

/** Mais nova primeiro; sem data vai pro fim. Não altera a lista original. */
export function ordenarCopiasDrive(copias) {
  return [...(copias || [])].sort((a, b) => {
    const ta = a.modifiedTime ? a.modifiedTime.getTime() : -Infinity
    const tb = b.modifiedTime ? b.modifiedTime.getTime() : -Infinity
    return tb - ta
  })
}

export function resumoCopiasDrive(copias) {
  const lista = copias || []
  return {
    total: lista.length,
    tamanhoTotal: lista.reduce((s, c) => s + Number(c.size || 0), 0),
    principais: lista.filter(c => c.tipo === 'principal').length,
    historicos: lista.filter(c => c.tipo === 'historico').length,
  }
}

function contaTxt(conta) {
  return conta?.email || conta?.nome || 'conta conectada'
}

/** Confirmação de excluir UMA cópia — sempre mostrando de qual conta. */
export function mensagemExcluirCopiaDrive({ conta, copia, tamanhoTxt = '' } = {}) {
  const linhas = [
    `Conta Google: ${contaTxt(conta)}`,
    '',
    `Excluir "${copia?.nome || 'arquivo'}"${tamanhoTxt ? ` (${tamanhoTxt})` : ''} da área oculta do ChocoBete nessa conta?`,
    '',
    'Isso apaga só esse arquivo no Drive. Os dados deste aparelho e do servidor não mudam.',
    'Não dá para desfazer.',
  ]
  return linhas.join('\n')
}

/** Confirmação de excluir TODAS as cópias — sempre mostrando a conta. */
export function mensagemExcluirTodasCopiasDrive({ conta, total = 0, tamanhoTxt = '' } = {}) {
  const linhas = [
    `Conta Google: ${contaTxt(conta)}`,
    '',
    `Excluir TODAS as ${total} cópia(s) do ChocoBete${tamanhoTxt ? ` (${tamanhoTxt})` : ''} da área oculta dessa conta?`,
    '',
    'Isso apaga só os arquivos no Drive dessa conta. Os dados deste aparelho e do servidor não mudam, e nenhuma cópia é baixada ou mesclada.',
    'Não dá para desfazer.',
  ]
  return linhas.join('\n')
}
