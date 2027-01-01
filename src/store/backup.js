// Cópias manuais (arquivo, Google Drive, pasta local) e recuperação inicial.
// Etapa 4: Drive NÃO sincroniza — exportar/importar é sempre toque manual
// com travas (conta conferida, comparação de números, fila zerada). A
// verdade entre aparelhos é o servidor (snapshot/ delta).
import { ref } from 'vue'
import { configGet, configSet, exportarDados, importarDados, backupValido } from '../db.js'
import { dataHoraBR } from '../utils.js'
import { conectarGoogleDriveBackup, desconectarGoogleDriveBackup, restaurarBackupDoDriveComInfo, listarHistoricoDrive, getInfoBackupDrive, getContaGoogle, restaurarVersaoHistoricoDrive, lerUltimaContaGoogle, registrarUltimaContaGoogle, compararContaGoogle, salvarBackupNoDrive, lerEstadoRemoto } from '../services/googleDriveBackup.js'
import { suportaBackupLocalAutomatico, recuperarEscolhendoPastaBackupLocal } from '../services/localBackup.js'
import { ehAparelhoAdmin } from './aparelho.js'
import { estadoPilotoSync } from '../services/syncServidor.js'
import {
  resumoRestauracao, mensagemEscolhaRestauracao, mensagemConfirmacaoRegressao,
  avaliarRegressaoRestauracao, interpretarEscolhaRestauracao,
} from '../modules/restauracao.js'

// ctx: refs e funções do store que o backup precisa (sync, snapshots, toast, confirmação).
export function criarBackup(ctx) {
  const {
    notify,
    googleDriveConfigured,
    googleDriveAvailable,
    googleDriveConnected,
    contaGoogle,
    confirmarAcao,
    _guardarSnapshot,
    _aposRestauracaoManual,
    syncStatus,
    marcarBackupManual,
    iniciarSync,
    infoBackupDrive,
    _aplicarVersaoDoDrive
  } = ctx

  // ── BACKUP ────────────────────────────────
  // Confere se o arquivo carregado realmente parece um backup do ChocoBete
  // antes de aplicar — evita que um JSON qualquer (arquivo errado, de
  // outro app, corrompido) apague os dados em silêncio. Basta que pelo
  // menos uma tabela conhecida do banco apareça como array no arquivo.
  function validarBackupValido(dados) {
    return backupValido(dados)
  }

  /**
   * Pergunta o destino da Caderneta antes de restaurar, mostrando a
   * comparação de números (clientes/fiados/financeiro arquivo × atual).
   * Admin escolhe manter a atual (padrão seguro) ou trocar tudo; se o
   * arquivo for menor/mais antigo, exige segunda confirmação explícita.
   * Devolve { manterCaderneta } ou null (cancelou: nada grava).
   */
  async function escolherRestauracao(dados, { titulo, origem, dataArquivo = null }) {
    // Fila offline pendente + importação manual = venda ainda não enviada
    // seria sobrescrita. Sincroniza primeiro (quem chama já tentou).
    const estadoSrv = await estadoPilotoSync().catch(() => null)
    if (estadoSrv?.logado && estadoSrv.pendentes > 0) {
      notify(`Este aparelho ainda tem ${estadoSrv.pendentes} operação(ões) na fila. Sincronize com o servidor antes de importar.`, 'warning', 6000)
      return null
    }
    const ehAdmin = ehAparelhoAdmin()
    const atual = resumoRestauracao(await exportarDados())
    const arquivo = resumoRestauracao(dados)
    const dataAtual = await configGet('sync_last_change', null).catch(() => null)
      || await configGet('sync_ts', null).catch(() => null)
    const comparacao = { origem, atual, arquivo, dataArquivo, dataAtual }
    let escolha
    if (!ehAdmin) {
      const ok = await confirmarAcao.ask(
        mensagemEscolhaRestauracao({ ...comparacao, ehAdmin: false }),
        { title: titulo, confirmLabel: 'Restaurar e substituir', cancelLabel: 'Cancelar', type: 'danger' }
      )
      escolha = interpretarEscolhaRestauracao(ok, false)
    } else {
      const resposta = await confirmarAcao.ask(
        mensagemEscolhaRestauracao(comparacao),
        {
          title: titulo,
          confirmLabel: 'Manter Caderneta atual',
          alternativaLabel: 'Trocar tudo pela restauração',
          cancelLabel: 'Cancelar',
          type: 'warning',
          icon: 'fas fa-rotate-left',
        }
      )
      escolha = interpretarEscolhaRestauracao(resposta, true)
    }
    if (!escolha) return null
    // Arquivo menor/mais antigo (conta Google errada, backup velho):
    // segunda confirmação explícita, com os números de novo.
    if (avaliarRegressaoRestauracao(comparacao).regressao) {
      const ok = await confirmarAcao.ask(
        mensagemConfirmacaoRegressao(comparacao),
        {
          title: '⚠️ Restauração menor ou mais antiga',
          confirmLabel: 'Sim, restaurar mesmo assim',
          cancelLabel: 'Cancelar — não restaurar',
          type: 'danger',
          icon: 'fas fa-triangle-exclamation',
        }
      )
      if (ok !== true) return null
    }
    return escolha
  }

  async function backupGeral() {
    try {
      const dados = await exportarDados()
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `chocobete-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a) // Temporariamente anexa para maior compatibilidade de navegador
      a.click()
      document.body.removeChild(a) // Limpa o elemento
      setTimeout(() => URL.revokeObjectURL(url), 100) // Revoga a URL após um pequeno atraso para garantir que o download comece
      marcarBackupManual()
      notify('Backup baixado com sucesso!')
    } catch (error) {
      console.error('Erro ao gerar backup local:', error)
      notify('Erro ao gerar backup local. Tente novamente.', 'error')
    }
  }

  /** Ação do aviso de backup: Drive se estiver conectado, senão baixa o .json. */
  async function backupAgora() {
    if (googleDriveConfigured.value) await backupGoogleDrive()
    else await backupGeral()
  }

  /**
   * Exportação MANUAL para o Drive (etapa 4): nunca automática, nunca
   * mescla nem baixa. Mostra conta + números, confirma a substituição da
   * cópia principal (a anterior é arquivada no histórico) e, se a cópia
   * do Drive mudou desde a última exportação deste aparelho, exige uma
   * segunda confirmação antes de forçar.
   */
  async function backupGoogleDrive() {
    if (!googleDriveAvailable.value) {
      notify('Drive não configurado', 'error')
      return
    }
    if (!googleDriveConfigured.value) {
      notify('Conecte o Google Drive para exportar uma cópia manual', 'warning')
      return
    }
    try {
      if (!(await confirmarContaGoogleConectada())) return
      const dados = await exportarDados()
      const r = resumoRestauracao(dados)
      const conta = contaGoogle.value?.email || 'conta conectada'
      const ok = await confirmarAcao.ask(
        `Exportar uma cópia manual para o Google Drive (${conta})?\n\n` +
        `Neste aparelho agora: ${r.clientes} cliente(s), ${r.fiados} lançamento(s) de fiado, ` +
        `${r.financeiro} lançamento(s) financeiro(s), ${r.lojas} loja(s).\n\n` +
        '• Isto NÃO sincroniza aparelhos: o servidor continua sendo a verdade.\n' +
        '• A cópia principal do Drive é substituída; a anterior fica no histórico de versões.',
        {
          title: 'Exportar cópia para o Drive',
          confirmLabel: 'Exportar cópia',
          cancelLabel: 'Cancelar',
          type: 'warning',
          icon: 'fab fa-google-drive',
        }
      )
      if (ok !== true) return
      const remoto = await lerEstadoRemoto().catch(() => null)
      const referencia = await configGet('sync_remote_ts', null)
      let resultado
      try {
        resultado = await salvarBackupNoDrive(dados, {
          verificarContra: referencia || remoto?.modifiedTime || undefined,
          arquivarSempre: true,
        })
      } catch (e) {
        if (e?.message !== 'CONFLICT') throw e
        const forcar = await confirmarAcao.ask(
          'A cópia que está no Drive mudou desde a última exportação deste aparelho ' +
          '(outro aparelho ou outra conta pode ter salvo lá).\n\n' +
          'Substituir mesmo assim? A cópia atual do Drive fica arquivada e fixada no histórico.',
          {
            title: 'Cópia do Drive mudou',
            confirmLabel: 'Substituir mesmo assim',
            cancelLabel: 'Cancelar — não exportar',
            type: 'danger',
            icon: 'fas fa-triangle-exclamation',
          }
        )
        if (forcar !== true) return
        resultado = await salvarBackupNoDrive(dados, { verificarContra: '', forcar: true, arquivarSempre: true })
      }
      if (resultado?.modifiedTime) await configSet('sync_remote_ts', resultado.modifiedTime)
      await configSet('sync_ts', new Date().toISOString())
      marcarBackupManual()
      notify('Cópia manual exportada para o Drive!')
      carregarHistoricoDrive()
    } catch (error) {
      console.error(error)
      notify(
        error?.message === 'TOKEN_NEEDED'
          ? 'Sessão Google expirada. Reconecte o Drive nos Ajustes.'
          : 'Erro ao exportar cópia para o Drive',
        'error'
      )
    }
  }

  async function restaurarGeral(arquivo) {
    const reader = new FileReader()
    reader.onload = async (e) => {
      try {
        const dados = JSON.parse(e.target.result)
        if (!validarBackupValido(dados)) {
          notify('Esse arquivo não parece ser um backup do app.', 'error')
          return
        }
        try { await iniciarSync() } catch { /* fila pendente bloqueia na escolha */ }
        const escolha = await escolherRestauracao(dados, {
          titulo: 'Restaurar arquivo local', origem: 'desse arquivo',
          dataArquivo: arquivo?.lastModified ? new Date(arquivo.lastModified).toISOString() : null,
        })
        if (!escolha) return
        // S5: sem cópia de segurança guardada, não sobrescreve nada.
        if (!(await _guardarSnapshot('antes de restaurar arquivo local'))) {
          notify('Não foi possível guardar a cópia de segurança — nada foi alterado.', 'error')
          return
        }
        await importarDados(dados, { manterCaderneta: escolha.manterCaderneta })
        await _aposRestauracaoManual()
        notify('Dados restaurados! Recarregando…')
        setTimeout(() => location.reload(), 1500)
      } catch {
        notify('Erro ao restaurar backup', 'error')
      }
    }
    reader.readAsText(arquivo)
  }

  async function restaurarGoogleDrive() {
    if (!googleDriveAvailable.value) {
      notify('Drive não configurado', 'error')
      return
    }
    if (!googleDriveConfigured.value) {
      notify('Conecte o Google Drive para restaurar o backup', 'warning')
      return
    }

    try {
      // Baixa antes de perguntar: a escolha da Caderneta mostra as
      // contagens dos dois lados, e cancelar não altera nada.
      const jaBaixado = await restaurarBackupDoDriveComInfo()
      if (!validarBackupValido(jaBaixado.backup)) {
        notify('O backup do Drive não parece ser um backup do app.', 'error')
        return
      }
      const escolha = await escolherRestauracao(jaBaixado.backup, {
        titulo: 'Restaurar do Google Drive', origem: 'da última versão salva no Drive',
        dataArquivo: jaBaixado.modifiedTime || null,
      })
      if (!escolha) return
      const ok = await _aplicarVersaoDoDrive('antes de restaurar do Drive', {
        manterCaderneta: escolha.manterCaderneta, jaBaixado,
      })
      if (!ok) {
        notify('Não foi possível guardar a cópia de segurança — nada foi alterado.', 'error')
        return
      }
      notify('Backup restaurado! Recarregando…')
      setTimeout(() => location.reload(), 1500)
    } catch (error) {
      console.error(error)
      notify(
        error?.message === 'Nenhum backup encontrado no Google Drive'
          ? 'Backup não encontrado no Drive'
          : 'Erro ao restaurar do Drive',
        'error'
      )
    }
  }

  // ── Histórico de versões no Drive ──────────────────────────
  // Além do arquivo principal, guardamos até 5 versões anteriores
  // datadas (ver arquivarVersaoAtual em googleDriveBackup.js). Essa lista
  // alimenta a tela de "restaurar uma versão específica" em Ajustes.
  const historicoDrive = ref([]) // [{ id, modifiedTime }]
  const carregandoHistoricoDrive = ref(false)

  async function carregarHistoricoDrive() {
    if (!googleDriveConfigured.value) { historicoDrive.value = []; return }
    carregandoHistoricoDrive.value = true
    try {
      const [lista, info] = await Promise.all([listarHistoricoDrive(), getInfoBackupDrive()])
      historicoDrive.value = lista
      infoBackupDrive.value = info
    } finally {
      carregandoHistoricoDrive.value = false
    }
  }

  async function restaurarGoogleDriveVersao(item) {
    if (!googleDriveAvailable.value || !googleDriveConfigured.value) {
      notify('Drive não configurado', 'error')
      return
    }
    const quando = item?.modifiedTime ? dataHoraBR(item.modifiedTime) : 'essa versão'
    try {
      const dados = await restaurarVersaoHistoricoDrive(item.id)
      if (!validarBackupValido(dados)) {
        notify('Essa versão não parece ser um backup do app.', 'error')
        return
      }
      try { await iniciarSync() } catch { /* fila pendente bloqueia na escolha */ }
      const escolha = await escolherRestauracao(dados, {
        titulo: 'Restaurar versão do histórico', origem: `da versão de ${quando}`,
        dataArquivo: item?.modifiedTime || null,
      })
      if (!escolha) return
      if (!(await _guardarSnapshot('antes de restaurar versão do histórico'))) {
        notify('Não foi possível guardar a cópia de segurança — nada foi alterado.', 'error')
        return
      }
      await importarDados(dados, { manterCaderneta: escolha.manterCaderneta })
      // A versão restaurada vira a verdade deste aparelho e é enviada ao Drive
      // (arquivando antes a versão que estava lá).
      await _aposRestauracaoManual()
      notify('Versão restaurada! Recarregando…')
      setTimeout(() => location.reload(), 1500)
    } catch (error) {
      console.error(error)
      notify('Erro ao restaurar essa versão', 'error')
    }
  }

  // ── Recuperação rápida (tela de seleção de perfil) ─────────────────
  // Mesma ideia dos restaurarX acima, mas pensada pra tela inicial:
  // sem confirmação de "isso vai substituir tudo" (não tem nada pra
  // substituir — é exatamente o cenário de banco vazio) e reaproveitando
  // o serviço de pasta local (localBackup.js) que já existia pronto mas
  // nunca tinha sido ligado a nada.
  const recuperandoDados = ref(false)
  const suportaPastaBackupLocal = suportaBackupLocalAutomatico()

  async function _aplicarRecuperacaoInicial(dados, origemLabel, dataArquivo = null) {
    if (!validarBackupValido(dados)) {
      notify('Não encontramos um backup reconhecível do app aí.', 'error')
      return { ok: false }
    }
    // Mesmo na recuperação inicial: comparação de números e, se menor/
    // mais antigo, confirmação explícita (conta Google errada não entra
    // em silêncio nem na primeira tela).
    const escolha = await escolherRestauracao(dados, {
      titulo: 'Restaurar dados', origem: origemLabel || 'dessa restauração', dataArquivo,
    })
    if (!escolha) return { ok: false, cancelado: true }
    if (!(await _guardarSnapshot('antes da recuperação inicial'))) {
      notify('Não foi possível guardar a cópia de segurança — nada foi alterado.', 'error')
      return { ok: false }
    }
    await importarDados(dados, { manterCaderneta: escolha.manterCaderneta })
    await _aposRestauracaoManual()
    notify(`Dados restaurados${origemLabel ? ' ' + origemLabel : ''}! Recarregando…`)
    setTimeout(() => location.reload(), 1200)
    return { ok: true }
  }

  async function recuperarDeGoogleDrive() {
    if (!googleDriveAvailable.value) {
      notify('Google Drive não está configurado neste app.', 'error')
      return
    }
    recuperandoDados.value = true
    try {
      if (!googleDriveConfigured.value) {
        await conectarGoogleDriveBackup() // abre o popup de login Google
        googleDriveConnected.value = true
        if (!(await confirmarContaGoogleConectada())) return
      } else if (!(await confirmarContaGoogleConectada())) {
        return
      }
      const { backup, modifiedTime } = await restaurarBackupDoDriveComInfo()
      const r = await _aplicarRecuperacaoInicial(backup, 'do Google Drive', modifiedTime || null)
      if (r.ok) {
        await configSet('sync_ts', new Date().toISOString())
        if (modifiedTime) await configSet('sync_remote_ts', modifiedTime)
      }
    } catch (error) {
      console.error('[recuperação inicial] Drive:', error)
      notify(
        error?.message === 'Nenhum backup encontrado no Google Drive'
          ? 'Essa conta Google ainda não tem nenhum backup salvo.'
          : 'Não foi possível restaurar do Google Drive.',
        'error'
      )
    } finally {
      recuperandoDados.value = false
    }
  }

  async function recuperarDaPastaLocal() {
    recuperandoDados.value = true
    try {
      const dados = await recuperarEscolhendoPastaBackupLocal()
      await _aplicarRecuperacaoInicial(dados, 'da pasta local')
    } catch (error) {
      console.error('[recuperação inicial] Pasta local:', error)
      notify(error?.message || 'Não foi possível restaurar dessa pasta.', 'error')
    } finally {
      recuperandoDados.value = false
    }
  }

  async function recuperarDeArquivoLocal(arquivo) {
    if (!arquivo) return
    recuperandoDados.value = true
    try {
      const texto = await arquivo.text()
      const dados = JSON.parse(texto)
      await _aplicarRecuperacaoInicial(dados, 'do arquivo', arquivo?.lastModified ? new Date(arquivo.lastModified).toISOString() : null)
    } catch (error) {
      console.error('[recuperação inicial] Arquivo:', error)
      notify('Erro ao ler o arquivo de backup.', 'error')
    } finally {
      recuperandoDados.value = false
    }
  }

  async function carregarContaGoogle() {
    if (!googleDriveConfigured.value) { contaGoogle.value = null; return }
    const conta = await getContaGoogle()
    const divergencia = compararContaGoogle(conta, lerUltimaContaGoogle())
    contaGoogle.value = conta ? { ...conta, ...(divergencia ? { divergenteDe: divergencia.ultima } : {}) } : null
  }

  /**
   * Depois de conectar: mostra o e-mail e, se for diferente da última
   * conta usada neste aparelho, avisa e pede confirmação explícita
   * ANTES de sincronizar/restaurar. Cancelar desconecta e nada muda.
   * Aceitar troca a conta de referência e limpa base/referência do
   * merge (senão registros da outra conta pareceriam "apagados aqui").
   */
  async function confirmarContaGoogleConectada() {
    const conta = await getContaGoogle()
    if (!conta?.email) {
      contaGoogle.value = conta
      return true // sem e-mail legível: não trava, mas também não registra
    }
    const divergencia = compararContaGoogle(conta, lerUltimaContaGoogle())
    if (!divergencia) {
      registrarUltimaContaGoogle(conta)
      contaGoogle.value = conta
      return true
    }
    const ok = await confirmarAcao.ask(
      `⚠️ Conta Google diferente da última usada neste aparelho.\n\n` +
      `• Última conta usada: ${divergencia.ultima}\n` +
      `• Conta conectada agora: ${divergencia.atual}\n\n` +
      'Se você entrou sem querer em outra conta, cancele: o backup dela pode ser antigo e sobrescrever os dados daqui. ' +
      'Só continue se a troca de conta for de propósito. Nada sincroniza sozinho: exportar/importar continua manual.',
      {
        title: 'Conta Google diferente',
        confirmLabel: `Continuar com ${divergencia.atual}`,
        cancelLabel: 'Cancelar — conta errada',
        type: 'danger',
        icon: 'fab fa-google',
      }
    )
    if (ok !== true) {
      try { await desconectarGoogleDriveBackup() } catch { /* segue desconectando local */ }
      googleDriveConnected.value = false
      contaGoogle.value = null
      notify('Conta Google diferente desconectada — nada foi sincronizado nem restaurado.', 'warning')
      return false
    }
    registrarUltimaContaGoogle(conta)
    contaGoogle.value = conta
    await configSet('sync_remote_ts', null)
    return true
  }

  async function conectarGoogleDrive() {
    if (!googleDriveAvailable.value) {
      notify('Drive não configurado', 'error')
      return
    }
    try {
      await conectarGoogleDriveBackup()
      googleDriveConnected.value = true
      // E-mail conferido antes de qualquer sync: conta errada não sincroniza.
      if (!(await confirmarContaGoogleConectada())) return
      notify(`Google Drive conectado${contaGoogle.value?.email ? `: ${contaGoogle.value.email}` : ''}! Exportar/importar é manual; nada sincroniza sozinho.`)
      carregarHistoricoDrive() // em segundo plano — não trava a conexão se demorar
    } catch (error) {
      console.error(error)
      notify('Não foi possível conectar o Google Drive', 'error')
    }
  }

  async function desconectarGoogleDrive() {
    try {
      await desconectarGoogleDriveBackup()
      // A referência da cópia manual pertence a ESTA conta Google; ao
      // reconectar (talvez em outra conta) ela recomeça do zero.
      await configSet('sync_remote_ts', null)
    } catch (error) {
      console.error(error)
    } finally {
      googleDriveConnected.value = false
      contaGoogle.value = null
      syncStatus.value = 'idle'
      historicoDrive.value = []
      notify('Google Drive desconectado')
    }
  }

  return {
    validarBackupValido,
    backupGeral,
    backupAgora,
    backupGoogleDrive,
    restaurarGeral,
    restaurarGoogleDrive,
    historicoDrive,
    carregandoHistoricoDrive,
    carregarHistoricoDrive,
    restaurarGoogleDriveVersao,
    recuperandoDados,
    suportaPastaBackupLocal,
    _aplicarRecuperacaoInicial,
    recuperarDeGoogleDrive,
    recuperarDaPastaLocal,
    recuperarDeArquivoLocal,
    carregarContaGoogle,
    conectarGoogleDrive,
    desconectarGoogleDrive
  }
}
