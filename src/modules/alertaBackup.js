// Regra única do aviso de backup atrasado (badge do Mais, faixa da
// Caderneta, resumo dos Ajustes). Sem nenhum dado do negócio não há o que
// proteger: banco zerado não cobra backup de dado inexistente (falsa
// urgência no primeiro minuto ensina a ignorar o badge).

/**
 * Aviso de segurança dos dados, ou null quando está tudo em dia (ou ainda
 * não há dado). Drive conectado: cobra depois de 2 dias sem envio. Sem
 * Drive: cobra depois de 7 dias sem baixar o arquivo manual.
 */
export function calcularAlertaBackup({
  temDados = false,
  googleDriveConfigured = false,
  googleDriveAvailable = false,
  ultimoSyncTs = null,
  backupManualTs = null,
  agora = Date.now(),
} = {}) {
  if (!temDados) return null
  const diasDesde = (iso) => iso ? (agora - new Date(iso).getTime()) / 86_400_000 : Infinity
  const manual = diasDesde(backupManualTs)
  if (googleDriveConfigured) {
    const d = diasDesde(ultimoSyncTs)
    if (d > 2) {
      return {
        acao: 'drive',
        msg: Number.isFinite(d)
          ? `Último backup no Drive há ${Math.floor(d)} dias.`
          : 'Ainda não há backup no Drive.',
      }
    }
    return null
  }
  if (googleDriveAvailable) {
    return manual <= 7 ? null : { acao: 'manual', msg: 'Google Drive desconectado — seus dados só estão neste aparelho.' }
  }
  return manual <= 7 ? null : { acao: 'manual', msg: 'Faz mais de 7 dias que você não baixa um backup dos seus dados.' }
}
