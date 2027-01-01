// Regra única de segurança dos dados (badge do Mais, faixa da Caderneta,
// resumo dos Ajustes, folha da Bete). Padrão primário: o SERVIDOR.
// Drive é cópia opcional: desconectado NÃO alarma quando o servidor está
// sincronizado (fila zerada e sync recente). Aviso só com risco real:
// fila pendente antiga, conflito esperando decisão, muito tempo sem
// sincronizar ou sem baixar uma cópia de reserva. Sem nenhum dado do
// negócio não há o que proteger: banco zerado não cobra nada.

const DIA = 86_400_000
// Fila pendente só vira risco depois de 1 dia: vender offline e
// sincronizar à noite é o uso normal, não motivo de alarme.
export const FILA_ANTIGA_DIAS = 1
// Fila zerada mas sem falar com o servidor há mais de uma semana:
// vale confirmar que está tudo em dia.
export const SEM_SYNC_DIAS = 7
// Cópia de reserva fora do servidor (arquivo baixado): cobrança leve,
// mensal. O servidor continua sendo a verdade; isto é só um plano B.
export const COPIA_RESERVA_DIAS = 30

function diasDesde(iso, agora) {
  if (!iso) return Infinity
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? Infinity : (agora - t) / DIA
}

/**
 * Estado de segurança dos dados: { nivel: 'ok'|'aviso', titulo, msg, acao }
 * ou null no banco zerado. `acao` diz o botão que resolve:
 * 'servidor' (sincronizar), 'conflitos' (área de decisão do Admin),
 * 'manual' (baixar cópia), 'drive' (salvar no
 * Drive, só quando ele é a única proteção ligada).
 */
export function avaliarSegurancaDados({
  temDados = false,
  servidor = null, // { logado, papel, pendentes, filaMaisAntigaEm, ultimoSyncEm, conflitos }
  googleDriveConfigured = false,
  ultimoSyncTs = null, // último envio ao Drive
  backupManualTs = null,
  agora = Date.now(),
} = {}) {
  if (!temDados) return null
  const manual = diasDesde(backupManualTs, agora)

  // ── Servidor ligado neste aparelho: ele é a proteção principal ──
  if (servidor?.logado) {
    if (servidor.restauracaoManualPendente) {
      const vendedor = servidor.papel === 'vendedor'
      return {
        nivel: 'aviso', acao: 'restabelecer',
        titulo: 'Importação ainda não vale no servidor',
        msg: vendedor
          ? 'Este aparelho importou dados manualmente e eles ainda não foram restabelecidos no servidor pelo Admin.'
          : 'Você importou dados manualmente e o servidor ainda não foi restabelecido a partir deste aparelho.',
      }
    }
    const pendentes = servidor.pendentes || 0
    if (servidor.conflitos > 0) {
      const vendedor = servidor.papel === 'vendedor'
      return {
        nivel: 'aviso', acao: 'conflitos',
        titulo: 'Há conflito para decidir',
        msg: vendedor
          ? `${servidor.conflitos} conflito(s) de sincronização esperando a decisão do Admin. Nada foi apagado.`
          : `${servidor.conflitos} conflito(s) de sincronização esperando sua decisão. Nada foi apagado.`,
      }
    }
    if (pendentes > 0) {
      const idadeFila = diasDesde(servidor.filaMaisAntigaEm || servidor.ultimoSyncEm, agora)
      if (idadeFila > FILA_ANTIGA_DIAS) {
        return {
          nivel: 'aviso', acao: 'servidor',
          titulo: 'Vendas ainda não subiram',
          msg: `${pendentes} operação(ões) esperando há mais de um dia neste aparelho. Sincronize com o servidor quando tiver internet.`,
        }
      }
      // Fila recente = uso offline normal: sem alarme.
      return {
        nivel: 'ok', acao: 'servidor',
        titulo: 'Dados protegidos no servidor',
        msg: `${pendentes} operação(ões) sobem na próxima sincronização.`,
      }
    }
    const semSync = diasDesde(servidor.ultimoSyncEm, agora)
    if (semSync > SEM_SYNC_DIAS) {
      return {
        nivel: 'aviso', acao: 'servidor',
        titulo: 'Faz tempo que não sincroniza',
        msg: Number.isFinite(semSync)
          ? `Última sincronização com o servidor há ${Math.floor(semSync)} dias. Sincronize para confirmar que está tudo em dia.`
          : 'Este aparelho ainda não sincronizou com o servidor.',
      }
    }
    if (manual > COPIA_RESERVA_DIAS) {
      return {
        nivel: 'aviso', acao: 'manual',
        titulo: 'Baixe uma cópia de reserva',
        msg: 'Seus dados estão no servidor. Como plano B, baixe um arquivo de cópia de vez em quando.',
      }
    }
    return {
      nivel: 'ok', acao: 'servidor',
      titulo: 'Dados protegidos no servidor',
      msg: 'Tudo sincronizado. O Google Drive é opcional.',
    }
  }

  // ── Sem servidor neste aparelho: Drive ou cópia manual seguram ──
  if (googleDriveConfigured) {
    const d = diasDesde(ultimoSyncTs, agora)
    if (d > 2) {
      return {
        nivel: 'aviso', acao: 'drive',
        titulo: 'Cópia do Drive desatualizada',
        msg: Number.isFinite(d)
          ? `Último backup no Drive há ${Math.floor(d)} dias.`
          : 'Ainda não há backup no Drive.',
      }
    }
    return {
      nivel: 'ok', acao: 'drive',
      titulo: 'Cópia manual no Drive em dia',
      msg: 'Cópia manual recente no Drive. O servidor continua sendo a verdade quando ligado.',
    }
  }
  if (manual <= 7) {
    return {
      nivel: 'ok', acao: 'manual',
      titulo: 'Cópia recente baixada',
      msg: 'Você baixou um backup há poucos dias.',
    }
  }
  return {
    nivel: 'aviso', acao: 'manual',
    titulo: 'Dados só neste aparelho',
    msg: 'Sem servidor nem Drive ligados, baixe um backup para não perder nada se o aparelho quebrar.',
  }
}

/** Compatibilidade: só o aviso (badge/faixa), null quando está tudo em dia. */
export function calcularAlertaBackup(opcoes = {}) {
  const estado = avaliarSegurancaDados(opcoes)
  return estado?.nivel === 'aviso' ? estado : null
}
