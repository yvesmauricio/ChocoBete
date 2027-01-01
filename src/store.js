import { defineStore } from "pinia"
import LOGO_MARCA_PADRAO from './assets/logo-chocobete-app.png'
import { ref, computed } from 'vue'
import { db, configGet, configSet, listarPedidosCardapio, exportarDados, importarDados, garantirPersistencia, migrateLegacyDbIfNeeded, registrarOperacao, anexarOperacao, operacaoDeRegistro, gravarRegistro, gravarRegistros, apagarRegistro, apagarRegistros, limparTabela } from './db.js' // Removed getMesRef, normalizar
import {
  isGoogleDriveBackupConfigured,
  isGoogleDriveBackupConnected,
  salvarBackupNoDrive,
  lerEstadoRemoto,
  restaurarBackupDoDriveComInfo,
  lerContaGoogleEmCache,
  getContaGoogle,
  lerUltimaContaGoogle,
} from './services/googleDriveBackup.js'
import { compararContaGoogle } from './modules/contaGoogle.js'
import { normalizar, getMesRef, arredondar, arredondarCima, casasEstoque } from './utils.js'
import { ABAS_RAIZ, ABAS_SEM_ANIMACAO_TELA } from './modules/navegacao.js'
import { useConfirm } from './composables/useConfirm.js'
import { suportaBackupLocalAutomatico, salvarBackupLocalAutomatico } from './services/localBackup.js'
import { salvarSnapshot, listarSnapshots, lerSnapshot, apagarSnapshot, salvarBase, lerBase, assinaturaDeDados } from './services/safetyBackup.js'
import { mesclar, igual } from './services/merge.js'
import { normalizarPerfis } from './store/perfis.js'
import { ehAparelhoAdmin } from './store/aparelho.js'
import {
  resumoRestauracao, mensagemEscolhaRestauracao, mensagemConfirmacaoRegressao,
  avaliarRegressaoRestauracao, interpretarEscolhaRestauracao,
} from './modules/restauracao.js'
import { criarRegrasFinanceiras } from './store/financeiroRegras.js'
import { criarCustos } from './store/custos.js'
import { criarAnalytics } from './store/analytics.js'
import { criarBackup } from './store/backup.js'
import { ehLotePedido, entregaDoLote } from './modules/producaoPedidos.js'
import { receitaAfetaSite } from './modules/publicacaoPendente.js'
import { avaliarSegurancaDados } from './modules/alertaBackup.js'
import { estadoPilotoSync, sincronizarServidorSePiloto } from './services/syncServidor.js'
import { aplicarMovimentoEstoque } from './modules/estoqueProducao.js'
import { atualizarPedidoNoServidor } from './services/pedidosSite.js'

export { PERFIS_PADRAO, MODULOS_VALIDOS } from './store/perfis.js'

export const useStore = defineStore('choco', () => {
  // Confirmação de ações destrutivas (mesmo modal usado em outras telas,
  // ex.: zerar dados) — usado aqui antes de qualquer restauração de
  // backup, porque restaurar sobrescreve TODOS os dados na hora, sem
  // como desfazer fora de outro backup.
  const confirmarAcao = useConfirm()

  // ── UI ─────────────────────────────────────
  const tab = ref('painel')
  const producaoVisao = ref('pendentes')
  // Histórico de navegação: as telas por onde a pessoa passou desde a última tela da barra de baixo.
  // O "voltar" (seta, botão do Android) desfaz um passo por vez, sempre pelo mesmo caminho da ida.
  const pilhaNav = ref([])
  // Direção da última troca de tela ('raiz' | 'avancar' | 'voltar' | 'none'): só serve à animação.
  const navDir = ref('none')
  const loading = ref(false)
  const toast = ref(null)
  // ── Navegação com intenção (Etapa 1: um lugar só) ──────────────────
  // Quem quer abrir uma tela JÁ FAZENDO algo chama
  //   navegar(destino, { modo, origem, params })
  // e a tela de destino consome UM pedido pendente tipado, uma vez só
  // (consumirPedidoNavegacao). Antes isso eram 6 flags na store, 5 chaves
  // de sessão e props booleanas de abertura do Cardápio — cada
  // atalho novo inventava um mecanismo e a primeira montagem (onMounted)
  // divergia da visita seguinte (watch), que foi a classe dos bugs de
  // retorno/origem. Agora o padrão de consumo é o mesmo em toda tela:
  // consumir ao nascer (watch immediate, ou onMounted quando o aplicar
  // usa refs declaradas abaixo no setup) + watch do pedido nas visitas
  // seguintes (aba montada escondida).
  //
  // Pedido: { id, destino, modo, origem, params }
  //   destino: aba/tela ('painel', 'cardapio', 'clientes', ...)
  //   modo:    o que abrir lá dentro (null = só trocar de aba):
  //            painel→'compras' · ajustes→'backup' | 'conflitos' | 'contas' | 'empresa' | 'vendedor'
  //            clientes→'fiado' | 'novo-cliente'
  //            receitas→'nova-receita' · financeiro→'importar'
  //            insumos→'abrir-insumo' (params.uuid) | 'novo-insumo'
  //            etiquetas→'pre-selecao' (params.itens = [{ texto, qtd }])
  //            cardapio→'edicao' | 'hoje' | 'novo-pedido' | 'publicar'
  //                     ('pedidos'/'kits' só no standalone da Bete — no
  //                     Admin são telas próprias, TabPedidos/TabKits)
  //   origem:  de onde veio / pra onde volta ('painel', 'dashboard',
  //            'balcao', 'pedidos', 'receitas', 'producao', 'clientes',
  //            'mais') — vai NO pedido, não em ref local da tela.
  //   params:  dados do destino (uuid, itens, cardápio ativo...).
  //            params.standalone = quem chama monta a tela por fora das
  //            abas do Admin (Caderneta da Bete): navegar só registra o
  //            pedido, sem trocar s.tab.
  const pedidoNavegacao = ref(null)
  // Origem de retorno RETIDA (só edição vinda do balcão): o pedido é
  // consumido uma vez, mas voltar da edição precisa reabrir a tela cheia
  // mesmo se o Cardápio remontar no meio (troca de perfil no Admin
  // desmonta as abas). Vive na store — sobrevive à remontagem, some ao
  // sair do fluxo (limparOrigemRetorno) e não vaza pra próxima visita.
  const origemRetorno = ref(null) // { destino, origem, params } | null
  const publicacaoCardapioEmAndamento = ref(false)
  // Pendência de publicação GLOBAL (antes era um ref local do Cardápio):
  // qualquer edição que afete o site marca aqui — salvar no Cardápio,
  // preço dentro do item, preço/nome/foto/etc. em Receitas — e só a
  // publicação de verdade limpa. Assim o FAB nunca diz "Publicado" com
  // o site velho. Persiste neste aparelho (config 'publicacao_pendente',
  // fora do backup): fechar o app não apaga o aviso.
  const publicacaoPendente = ref(false)

  function marcarPublicacaoPendente() {
    if (publicacaoPendente.value) return
    publicacaoPendente.value = true
    configSet('publicacao_pendente', true)
  }

  function limparPublicacaoPendente() {
    if (!publicacaoPendente.value) return
    publicacaoPendente.value = false
    configSet('publicacao_pendente', false)
  }
  function concluirPublicacaoCardapio() {
    publicacaoCardapioEmAndamento.value = false
  }

  // ── Dados ─────────────────────────────────
  const produtos = ref([])
  const receitas = ref([])
  const producoes = ref([])
  const financeiro = ref([])
  const contasFinanceiras = ref([])

  // ── Produção Fantasma ──
  const producaoFantasma = ref({
    diferenca: 0,
    producaoNaoFinanceira: [],
    producaoYM: [],
    producaoBete: []
  })

  // ── Estado da Cozinha (Agenda/Rascunho) ──
  const cozinhaLote = ref([])
  const cozinhaChecklist = ref({})
  const loteOriginalEmEdicao = ref(null)

  // ── Filtros Persistentes ──
  const producaoBusca = ref('')

  // ── Config ────────────────────────────────
  const company = ref({
    nome: '', // vazio = telas usam um nome genérico até a loja preencher em Ajustes
    slogan: 'Registro de Produção',
    logo: null, // dataURL (base64, PNG) do logotipo enviado — null usa o ícone padrão
    mostrar_nome_logo: null, // nome em texto ao lado do logo na capa do cardápio: null = automático (visível); true/false = escolha da loja — desligue se o logotipo já traz o nome escrito
    posicao_etiqueta: 0,
    contato_etiqueta: '', // texto livre exibido na etiqueta (whatsapp/instagram)
    etiqueta_estilo: null, // estilo visual da etiqueta (fonte, tamanho, cor, alinhamento, posição) — null = padrão; ver composables/etiquetasEstilo.js
    etiqueta_modelo_id: '', // folha de etiquetas em uso ('' = Pimaco A5Q-1226); ver composables/etiquetasModelos.js
    etiqueta_modelos: [], // folhas personalizadas da loja (medidas digitadas em Etiquetas › Folha)
    posicoes_folha: {}, // próxima posição livre de CADA folha: { idDoModelo: 1…n } (posicao_etiqueta é a da A5Q-1226, legado)
    whatsapp_pedidos: '', // número (com DDD, formatado tipo "(21) 99999-0000") usado no link do WhatsApp do cardápio interativo — quem consome (numeroWhatsAppFormatado, chavePixDoWhatsapp) já limpa a formatação sozinho
    chave_pix: '',        // chave Pix para receber (opcional; vazio = usa o WhatsApp de pedidos como chave de telefone)
    chave_pix_tipo: 'telefone', // 'telefone' | 'cpf' | 'cnpj' | 'email' | 'aleatoria'
    mostrar_hora_venda: true, // se falso, mensagens de WhatsApp da Caderneta (comprovante/cobrança) omitem o horário da venda — útil pra quem lança fiado fora da hora real da compra
    instagram: '', // usuário do Instagram (sem @) — aparece em Meu contato (Caderneta), no vCard/QR e no cardápio interativo
    razao_social: '',
    cnpj: '',
    cpf: '',
    municipio: '',
    uf: '',
    cnae: '',
    teto_mei_anual: 81000,
    mei_data_abertura: '',   // AAAA-MM-DD (opcional): no ano de abertura o teto é proporcional aos meses de atividade
    custo_hora_trabalho: 0, // Valor por hora (ex: 25.50)
    meta_salario_mensal: 0,    // Meta de retirada/salário mensal desejado (vale a partir do mês em que foi definida — ver meta_salario_historico)
    meta_salario_historico: [], // [{ mes: 'MM/YYYY', valor }] — registro de quando a meta mudou, pra não alterar meses já passados
    reserva_operacional_fixa: 0, // Valor manual para o Giro de Segurança (ex: 600), vale a partir do mês em que foi definido
    reserva_operacional_historico: [] // [{ mes: 'MM/YYYY', valor }] — idem, pro Giro de Segurança
  })

  // Logotipo exibido no app: o enviado em Ajustes ou o padrão ChocoBete.
  // (As telas usavam `s.logoMarca`, que nunca existiu no store.)
  const logoMarca = computed(() => company.value?.logo || LOGO_MARCA_PADRAO)

  const perfis = ref(normalizarPerfis())

  // Verdadeiro enquanto não há nenhum dado real (instalação nova, ou app
  // recém-limpo): a tela de configurar o aparelho usa isso para oferecer
  // "Restaurar dados" logo na primeira abertura.
  const bancoVazio = computed(() =>
    produtos.value.length === 0 &&
    receitas.value.length === 0 &&
    producoes.value.length === 0 &&
    financeiro.value.length === 0
  )
  // Modo da tela "Compras" no Painel: 'lista' (padrão) = planejamento de
  // compras e custo estimado, sem depender de quantidade em mãos. 'estoque'
  // = controle de estoque de verdade (críticos por mínimo + filtra pelo que
  // já tem). Fica salvo pra poder trocar no futuro sem perder nada.
  const modoListaCompras = ref('lista')
  // A lista de compras em si (itens, marcados, valores ajustados) — fica
  // salva de verdade, não é recalculada do zero toda vez que abre o app.
  const listaComprasSalva = ref(null)

  const googleDriveConnected = ref(isGoogleDriveBackupConnected())
  const googleDriveAvailable = computed(() => isGoogleDriveBackupConfigured())
  const googleDriveConfigured = computed(() => googleDriveAvailable.value && googleDriveConnected.value)

  // ── Saúde do backup ───────────────────────
  // Quando foi o último envio ao Drive (config 'sync_ts', salvo no banco) e a última
  // exportação manual DESTE aparelho (localStorage — não entra no backup de propósito:
  // um .json baixado em outro aparelho não protege este).
  const MANUAL_TS_KEY = 'ChocoBete-backup-manual-ts'
  const ultimoSyncTs = ref(null)
  const backupManualTs = ref((() => { try { return localStorage.getItem(MANUAL_TS_KEY) } catch { return null } })())
  const contaGoogle = ref(lerContaGoogleEmCache())   // { nome, email } da conta conectada
  const infoBackupDrive = ref(null)        // { modifiedTime, tamanhoPrincipal, versoes, tamanhoTotal }
  const tamanhoDadosBytes = ref(null)      // tamanho do backup gerado agora, em bytes

  // Dado só na Caderneta (fiado/cliente) também é dado para proteger, mas
  // não vive nos arrays da store: conta aqui, junto do status do backup.
  const temDadosCaderneta = ref(false)
  // Estado do servidor (proteção principal): login, fila e último sync.
  const estadoServidor = ref(null)
  async function atualizarStatusBackup() {
    try { ultimoSyncTs.value = await configGet('sync_ts', null) } catch { /* sem dado */ }
    try {
      const [fiados, clientes] = await Promise.all([db.cad_fiados.count(), db.cad_clientes.count()])
      temDadosCaderneta.value = fiados > 0 || clientes > 0
    } catch { /* sem caderneta neste aparelho */ }
    try {
      const [piloto, maisAntiga] = await Promise.all([
        estadoPilotoSync(),
        db.fila_operacoes.where('estado').equals('pendente').first(),
      ])
      estadoServidor.value = { ...piloto, filaMaisAntigaEm: maisAntiga?.criado_em || null }
    } catch { estadoServidor.value = null }
  }
  function marcarBackupManual() {
    const agora = new Date().toISOString()
    backupManualTs.value = agora
    try { localStorage.setItem(MANUAL_TS_KEY, agora) } catch { /* sem localStorage */ }
  }

  /** Mede quanto pesa o backup completo (o mesmo JSON enviado ao Drive). */
  async function medirTamanhoDados() {
    try {
      const dados = await exportarDados()
      tamanhoDadosBytes.value = new Blob([JSON.stringify(dados)]).size
    } catch { tamanhoDadosBytes.value = null }
  }

  /** Aviso de segurança dos dados, ou null quando está tudo em dia — e
   *  também null no banco zerado: sem dado, nada de badge/faixa cobrando
   *  backup de dado inexistente. */
  const segurancaDados = computed(() => avaliarSegurancaDados({
    temDados: !bancoVazio.value || contasFinanceiras.value.length > 0 || temDadosCaderneta.value,
    servidor: estadoServidor.value,
    googleDriveConfigured: googleDriveConfigured.value,
    ultimoSyncTs: ultimoSyncTs.value,
    backupManualTs: backupManualTs.value,
  }))
  // Badge/faixa só com risco real; estado 'ok' não alarma.
  const alertaBackup = computed(() =>
    segurancaDados.value?.nivel === 'aviso' ? segurancaDados.value : null)
  /** Botão que resolve o aviso, conforme a ação da regra única. */
  async function resolverSegurancaDados() {
    const acao = alertaBackup.value?.acao
    if (acao === 'conflitos' && estadoServidor.value?.papel === 'admin') {
      // Aviso cai direto na área de decisão (Ajustes → Dados e backup).
      navegar('ajustes', { modo: 'conflitos', origem: 'aviso' })
      return
    }
    if (acao === 'servidor' || acao === 'conflitos') {
      // Vendedor não decide conflito: sincronizar só atualiza o estado.
      await sincronizarServidorSePiloto().catch(() => {})
    }
    else if (acao === 'drive') await backupAgora()
    else await backupGeral()
    await atualizarStatusBackup()
  }

  // ── Sync automático ───────────────────────
  // 'idle' | 'syncing' | 'ok' | 'error' | 'conflict'
  const syncStatus = ref('idle')
  const hasLocalChanges = ref(false)
  // Sobe a cada vez que os dados do banco são TROCADOS por uma importação
  // (baixar do Drive, restaurar). Telas que carregam dados uma vez só (ex.:
  // Caderneta) observam isso pra recarregar.
  const dadosVersao = ref(0)

  // Contador de alterações locais. O envio ao Drive anota o valor de antes de
  // exportar e só limpa a marca de "pendente" se o contador não andou durante
  // o envio — senão uma edição feita no meio do upload ficava sem marca e só
  // seria enviada na próxima alteração (ou perdida por um pull).
  let mudancaSeq = 0

  /**
   * Marca que existem alterações locais pendentes de sincronização.
   * Chamado após toda mutação de dados.
   *
   * Além de marcar em memória, persiste no IndexedDB (chave 'sync_pending'):
   * se o app fechar antes do envio, ao reabrir ele lembra que há algo
   * pendente e não baixa do Drive por cima.
   */
  function agendarSync() {
    agendarBackupLocal()
    if (!googleDriveConfigured.value) return
    mudancaSeq++
    if (!hasLocalChanges.value) configSet('sync_pending', true)
    hasLocalChanges.value = true
    // Quando foi a última alteração aqui: desempata um mesmo campo editado nos
    // dois aparelhos (vale o mais recente). No máx. uma gravação a cada 2 s.
    const agora = Date.now()
    if (agora - _ultimoCarimbo > 2000) {
      _ultimoCarimbo = agora
      configSet('sync_last_change', new Date(agora).toISOString())
    }
  }
  let _ultimoCarimbo = 0

  // ── Backup automático em pasta local (File System Access) ──
  // Antes, localBackup.js existia mas nada chamava salvarBackupLocalAutomatico.
  // Agora toda alteração agenda uma gravação (no máximo uma a cada 30 s).
  let _localTimer = null
  const LOCAL_BACKUP_ESPERA_MS = 30_000
  async function _gravarBackupLocal() {
    _localTimer = null
    if (!suportaBackupLocalAutomatico()) return
    try {
      const dados = await exportarDados()
      await salvarBackupLocalAutomatico(dados)
    } catch (e) { console.warn('[backup local] falhou:', e) }
  }
  function agendarBackupLocal() {
    if (!suportaBackupLocalAutomatico() || _localTimer) return
    _localTimer = setTimeout(_gravarBackupLocal, LOCAL_BACKUP_ESPERA_MS)
  }
  /** Grava já (ex.: app indo pro segundo plano), cancelando a espera. */
  async function salvarBackupLocalAgora({ forcar = false } = {}) {
    if (!_localTimer && !forcar) return
    clearTimeout(_localTimer)
    await _gravarBackupLocal()
  }

  // ── Referência ao que está no Drive ────────
  // `sync_remote_ts` = modifiedTime (relógio do Google) do arquivo no Drive
  // na última vez que ESTE aparelho enviou ou baixou. Comparar com o valor
  // atual do Drive diz, sem depender do relógio do celular, se outro aparelho
  // salvou nesse meio-tempo. (Antes comparava com o relógio local, que andava
  // alguns segundos atrás do Drive: o aparelho baixava o próprio backup.)
  async function _remotoMudou(remoto) {
    const ref = await configGet('sync_remote_ts', null)
    if (ref) return remoto.modifiedTime !== ref
    // Instalação anterior a esta versão (sem referência): cai no critério
    // antigo, com 2 min de tolerância pra diferença de relógio.
    const tsLocalStr = await configGet('sync_ts', null)
    if (!tsLocalStr) return true
    return new Date(remoto.modifiedTime).getTime() > new Date(tsLocalStr).getTime() + 120_000
  }

  /** O que passar em `verificarContra` ao enviar: o modifiedTime que vimos
   *  por último; '' se há divergência já conhecida; undefined se não há
   *  arquivo no Drive ainda. */
  async function _baseParaEnvio() {
    const ref = await configGet('sync_remote_ts', null)
    if (ref) return ref
    const remoto = await lerEstadoRemoto()
    if (!remoto) return undefined
    return (await _remotoMudou(remoto)) ? '' : remoto.modifiedTime
  }

  /** Registra que este aparelho e o Drive estão iguais agora: guarda a
   *  referência do Drive e a BASE do próximo merge (`dadosBase` = exatamente o
   *  que está nos dois lados). */
  async function _registrarSyncOk(remoteTs, seq, dadosBase) {
    const tsAgora = new Date().toISOString()
    await configSet('sync_ts', tsAgora)
    ultimoSyncTs.value = tsAgora
    if (remoteTs) await configSet('sync_remote_ts', remoteTs)
    if (dadosBase) await salvarBase(dadosBase)
    if (seq === mudancaSeq) {
      hasLocalChanges.value = false
      await configSet('sync_pending', false)
    }
  }

  async function _registrarSyncBaixado(remoteTs, dadosBase) {
    const tsAgora = new Date().toISOString()
    await configSet('sync_ts', tsAgora)
    ultimoSyncTs.value = tsAgora
    if (remoteTs) await configSet('sync_remote_ts', remoteTs)
    if (dadosBase) await salvarBase(dadosBase)
    hasLocalChanges.value = false
    await configSet('sync_pending', false)
  }

  // ── Fila de envios ─────────────────────────
  // Só um envio por vez; pedidos que chegam durante um envio viram UM envio
  // extra depois. Sem isso, dois uploads concorrentes (a Bete dispara um por
  // ação) podiam terminar fora de ordem e a foto mais velha sobrescrever a nova.
  let _syncRodando = false
  let _syncPediuDeNovo = false
  let _resolvendoConflito = false
  let _arquivarSempreNoProximo = false

  // Devolve 'ok' | 'offline' | 'token' | 'error' | 'conflict' | 'enfileirado' | 'sem-drive'.
  async function _executarSync({ manual = false, arquivarSempre = false } = {}) {
    if (!googleDriveConfigured.value) return 'sem-drive'
    if (arquivarSempre) _arquivarSempreNoProximo = true
    // Com conflito aberto, envios automáticos esperam — só o toque manual
    // (que abre a decisão) segue.
    if (syncStatus.value === 'conflict' && !manual) return 'conflict'
    if (_syncRodando) { _syncPediuDeNovo = true; return 'enfileirado' }

    _syncRodando = true
    let resultado = 'ok'
    try {
      do {
        _syncPediuDeNovo = false
        const arquivar = _arquivarSempreNoProximo
        _arquivarSempreNoProximo = false
        resultado = await _sincronizar({ arquivarSempre: arquivar })
      } while (_syncPediuDeNovo && resultado === 'ok')
    } finally {
      _syncRodando = false
    }
    if (resultado === 'conflict') await resolverConflitoSync()
    return resultado
  }

  const MARCA_MIGRACAO = { chave: '__legacy_migrated__', valor: true }
  const comMarcaMigracao = (dados) => {
    const cfg = Array.isArray(dados.config) ? dados.config : []
    return cfg.some(r => r.chave === MARCA_MIGRACAO.chave) ? dados : { ...dados, config: [...cfg, { ...MARCA_MIGRACAO }] }
  }

  /**
   * Sincronização de duas vias com MERGE (Fase 2).
   *
   * 1. Lê o estado local e o do Drive.
   * 2. Drive igual ao que este aparelho viu na última vez → só envia se houver
   *    algo novo aqui.
   * 3. Drive mudou (outro aparelho salvou) → baixa e faz o merge de 3 vias
   *    (base = último ponto em comum, local, Drive): o trabalho dos dois
   *    aparelhos é juntado, nada é descartado. O resultado é gravado aqui e
   *    enviado ao Drive.
   *
   * Corridas: o merge só é aplicado se o banco local continua exatamente como
   * foi lido (conferido DENTRO da transação de gravação); senão recomeça. O
   * envio confere de novo o Drive logo antes de gravar. Depois de 4 voltas sem
   * convergir, cai na decisão manual (resolverConflitoSync).
   * Devolve 'ok' | 'offline' | 'token' | 'error' | 'conflict'.
   */
  async function _sincronizar({ arquivarSempre = false } = {}) {
    // Trava anti-conta-errada: se a conta Google conectada é diferente da
    // última usada neste aparelho, NÃO sincroniza (nem mescla, nem baixa
    // por cima) até a pessoa conferir em Ajustes. Backup velho de outra
    // conta não sobrescreve em silêncio.
    try {
      const conta = await getContaGoogle()
      const divergencia = compararContaGoogle(conta, lerUltimaContaGoogle())
      if (divergencia) {
        contaGoogle.value = { ...conta, divergenteDe: divergencia.ultima }
        syncStatus.value = 'conflict'
        notify(
          `Conta Google diferente da última usada (${divergencia.atual} × ${divergencia.ultima}). ` +
          'Sincronização pausada para não sobrescrever — confira em Ajustes → Backup.',
          'warning')
        return 'conta-divergente'
      }
      if (conta) contaGoogle.value = conta
    } catch { /* sem leitura da conta: segue o sync normal */ }
    if (!navigator.onLine) {
      syncStatus.value = 'idle'
      return 'offline'
    }
    syncStatus.value = 'syncing'
    try {
      for (let volta = 0; volta < 4; volta++) {
        const seq = mudancaSeq
        const local = await exportarDados()
        const remoto = await lerEstadoRemoto()

        // Drive ainda vazio: sobe o que há aqui.
        if (!remoto) {
          const { modifiedTime } = await salvarBackupNoDrive(local, { arquivarSempre })
          await _registrarSyncOk(modifiedTime, seq, local)
          concluirSyncComAviso('Drive atualizado')
          return 'ok'
        }

        let base = await lerBase()
        const mudou = await _remotoMudou(remoto)

        // Sem base mas em dia com o Drive e sem pendências (ex.: primeira vez
        // depois da atualização do app): o estado atual É o ponto em comum.
        if (!base && !mudou && !hasLocalChanges.value) {
          await salvarBase(local)
          base = { dados: local }
        }
        const localSujo = !base || !igual(local, base.dados)

        if (!mudou) {
          if (!localSujo) {
            // Igual ao último ponto em comum (inclui "editou e desfez"): nada a enviar.
            if (seq === mudancaSeq && hasLocalChanges.value) {
              hasLocalChanges.value = false
              await configSet('sync_pending', false)
            }
            syncStatus.value = 'idle'
            return 'ok'
          }
          try {
            const { modifiedTime } = await salvarBackupNoDrive(local, { verificarContra: remoto.modifiedTime, arquivarSempre })
            await _registrarSyncOk(modifiedTime, seq, local)
            concluirSyncComAviso('Drive atualizado')
            return 'ok'
          } catch (err) {
            if (err?.message === 'CONFLICT') continue // alguém salvou nesse instante: refaz com o merge
            throw err
          }
        }

        // Drive mudou: baixa e junta.
        const { backup: remotoDados, modifiedTime: remotoTs } = await restaurarBackupDoDriveComInfo()
        const ultimaLocalMs = Date.parse(await configGet('sync_last_change', null) || '') || 0
        const preferirLocal = ultimaLocalMs >= (Date.parse(remotoTs || remoto.modifiedTime) || 0)
        const res = mesclar({ base: base?.dados || null, local, remote: remotoDados, preferirLocal })
        const dadosMesclados = comMarcaMigracao(res.dados)

        if (!res.igualAoLocal) {
          // Há dados do outro aparelho entrando: guarda uma cópia antes (só
          // quando este aparelho também tinha alterações suas — o merge de
          // verdade; num simples "baixar" não há nada local a proteger).
          // S5: sem cópia de segurança, o merge não sobrescreve nada.
          if (localSujo && !(await _guardarSnapshot('antes de mesclar com o Drive'))) {
            throw new Error('SNAPSHOT_FALHOU')
          }
          const assinatura = assinaturaDeDados(local)
          try {
            await importarDados(dadosMesclados, { guarda: (atual) => assinaturaDeDados(atual) === assinatura })
          } catch (err) {
            if (err?.message === 'LOCAL_MUDOU') continue // gravaram algo durante o merge: refaz
            throw err
          }
          await _recarregarEstadoAposImport()
          dadosVersao.value++
        }

        if (!res.igualAoRemoto) {
          try {
            const { modifiedTime } = await salvarBackupNoDrive(dadosMesclados, { verificarContra: remotoTs || remoto.modifiedTime, arquivarSempre })
            await _registrarSyncOk(modifiedTime, seq, dadosMesclados)
          } catch (err) {
            if (err?.message === 'CONFLICT') continue
            throw err
          }
        } else {
          await _registrarSyncBaixado(remotoTs || remoto.modifiedTime, dadosMesclados)
        }

        if (!res.igualAoLocal && localSujo) {
          concluirSyncComAviso(
            res.resumo.conflitos
              ? 'Alterações dos dois aparelhos foram juntadas (em itens editados dos dois lados vale o mais recente)'
              : 'Alterações dos dois aparelhos foram juntadas',
            { toast: true }
          )
        } else {
          concluirSyncComAviso('Dados atualizados pelo Drive')
        }
        return 'ok'
      }
      // Não convergiu (mudanças simultâneas sem parar): decisão manual.
      syncStatus.value = 'conflict'
      return 'conflict'
    } catch (err) {
      // TOKEN_NEEDED: sessão expirada, aguarda próximo login explícito sem mostrar erro
      if (err?.message === 'TOKEN_NEEDED') {
        syncStatus.value = 'idle'
        console.info('[sync] Token expirado, aguardando reconexão')
        return 'token'
      }
      if (err?.message === 'OFFLINE') {
        syncStatus.value = 'idle'
        return 'offline'
      }
      if (err?.message === 'SNAPSHOT_FALHOU') {
        syncStatus.value = 'error'
        notify('Não foi possível guardar a cópia de segurança — sincronização interrompida e nada foi alterado.', 'error')
        return 'error'
      }
      console.error('[sync] Falha ao sincronizar com o Drive:', err)
      syncStatus.value = 'error'
      return 'error'
    }
  }

  /** Recarrega os arrays reativos a partir do IndexedDB sem precisar dar
   *  reload na página. Usado depois de qualquer importação de dados (pull do
   *  Drive, restauração de histórico ou de cópia local). Recarrega também as
   *  configurações guardadas em `config` — senão a memória ficava com os
   *  valores antigos e a próxima gravação de uma delas desfazia o import. */
  async function _recarregarEstadoAposImport() {
    await atualizarStatusBackup()
    const [p, r, pr, fin, contasCfg, cfg, perfisCfg, categoriasCfg, regrasCategoriaCfg, regrasDescricaoCfg] = await Promise.all([
      db.produtos.toArray(),
      db.receitas.toArray(),
      db.producoes.toArray(),
      db.financeiro.orderBy('data').reverse().toArray(),
      configGet('contas_financeiras'),
      configGet('company'),
      configGet('perfis_app'),
      configGet('categorias_financeiro'),
      configGet('regras_categoria_financeiro'),
      configGet('regras_descricao_financeiro')
    ])
    const receitasCarregadas = (Array.isArray(r) ? r : []).map(normalizarReceitaCarregada)
    const receitasComAlteracoes = receitasCarregadas.filter((receita, index) => {
      const original = (Array.isArray(r) ? r : [])[index] || {}
      return (original.categoria || '') !== (receita.categoria || '') || (original.tamanho || '') !== (receita.tamanho || '')
    })
    if (receitasComAlteracoes.length) {
      // Normalização determinística na carga: sem operação (não é fato do usuário).
      await db.receitas.bulkPut(receitasComAlteracoes)
    }
    produtos.value = p
    receitas.value = receitasCarregadas
    producoes.value = pr
    financeiro.value = fin
    contasFinanceiras.value = Array.isArray(contasCfg)
      ? contasCfg.map(normalizarContaFinanceira).filter(c => c.nome)
      : []
    if (cfg) company.value = { ...company.value, ...cfg }
    perfis.value = normalizarPerfis(perfisCfg)
    if (Array.isArray(categoriasCfg) && categoriasCfg.length) categoriasFinanceiro.value = garantirCategoriaAClassificar(categoriasCfg)
    if (regrasCategoriaCfg && typeof regrasCategoriaCfg === 'object') regrasCategoriaFinanceiro.value = regrasCategoriaCfg
    if (regrasDescricaoCfg && typeof regrasDescricaoCfg === 'object') regrasDescricaoFinanceiro.value = regrasDescricaoCfg
    cozinhaLote.value = await configGet('cozinha_lote', [])
    cozinhaChecklist.value = await configGet('cozinha_checklist', {})
    loteOriginalEmEdicao.value = await configGet('cozinha_lote_original', null)
    modoListaCompras.value = await configGet('modo_lista_compras', 'lista')
    listaComprasSalva.value = await configGet('lista_compras_salva', null)
  }

  /** Sync pelo servidor aplicou snapshot/delta direto no Dexie: recarrega
   *  o estado reativo e avisa as telas que carregam uma vez só. Sem isso,
   *  aparelho novo sincronizava mas a tela seguia vazia até recarregar. */
  async function recarregarAposSyncServidor() {
    await _recarregarEstadoAposImport()
    dadosVersao.value++
  }

  // ── Cópias locais de segurança (antes de sobrescrever dados) ──────────
  // Guardadas num IndexedDB à parte (ver services/safetyBackup.js): várias
  // cópias, sem o limite do localStorage, e fora do alcance do importarDados.
  const snapshotsSeguranca = ref([]) // [{ id, ts, motivo }], da mais nova pra mais antiga

  async function carregarSnapshotsSeguranca() {
    snapshotsSeguranca.value = await listarSnapshots()
  }

  /** Guarda o estado atual antes de uma operação que o sobrescreve.
   *  Devolve false só se tentou e NÃO conseguiu guardar. Banco vazio não
   *  precisa de cópia (nada a proteger). */
  async function _guardarSnapshot(motivo) {
    try {
      const dados = await exportarDados()
      const vazio = Object.entries(dados).every(([nome, linhas]) => nome === 'config' || !linhas.length)
      if (vazio) return true
      const id = await salvarSnapshot(dados, motivo)
      await carregarSnapshotsSeguranca()
      return Boolean(id)
    } catch (e) {
      console.warn('[segurança] Falha ao guardar cópia antes de sobrescrever:', e)
      return false
    }
  }

  /** Restaura uma cópia local (a mais recente se `id` não vier). Antes, guarda
   *  o estado atual como mais uma cópia, então dá pra desfazer. */
  async function restaurarSnapshotSeguranca(id) {
    try {
      const lista = snapshotsSeguranca.value.length ? snapshotsSeguranca.value : await listarSnapshots()
      const alvoId = id || lista[0]?.id
      if (!alvoId) return { ok: false, erro: 'Nenhuma cópia local de segurança encontrada neste aparelho.' }
      const snap = await lerSnapshot(alvoId)
      if (!snap?.dados) return { ok: false, erro: 'Essa cópia não pôde ser lida.' }
      // Mesma escolha/comparação das outras restaurações: Admin decide o
      // destino da Caderneta; cópia menor/mais antiga exige segunda
      // confirmação explícita. Cancelar não grava nada.
      const ehAdmin = ehAparelhoAdmin()
      const comparacao = {
        origem: 'dessa cópia local',
        atual: resumoRestauracao(await exportarDados()),
        arquivo: resumoRestauracao(snap.dados),
        dataArquivo: snap.ts || null,
        dataAtual: await configGet('sync_last_change', null).catch(() => null)
          || await configGet('sync_ts', null).catch(() => null),
      }
      const resposta = ehAdmin
        ? await confirmarAcao.ask(
            mensagemEscolhaRestauracao(comparacao),
            {
              title: 'Restaurar cópia local',
              confirmLabel: 'Manter Caderneta atual',
              alternativaLabel: 'Trocar tudo pela cópia',
              cancelLabel: 'Cancelar',
              type: 'warning',
              icon: 'fas fa-rotate-left',
            }
          )
        : await confirmarAcao.ask(
            mensagemEscolhaRestauracao({ ...comparacao, ehAdmin: false }),
            { title: 'Restaurar cópia local', confirmLabel: 'Restaurar', cancelLabel: 'Cancelar', type: 'warning' }
          )
      const escolha = interpretarEscolhaRestauracao(resposta, ehAdmin)
      if (!escolha) return { ok: false, cancelado: true }
      if (avaliarRegressaoRestauracao(comparacao).regressao) {
        const ok = await confirmarAcao.ask(
          mensagemConfirmacaoRegressao(comparacao),
          {
            title: '⚠️ Cópia menor ou mais antiga',
            confirmLabel: 'Sim, restaurar mesmo assim',
            cancelLabel: 'Cancelar — não restaurar',
            type: 'danger',
            icon: 'fas fa-triangle-exclamation',
          }
        )
        if (ok !== true) return { ok: false, cancelado: true }
      }
      if (!(await _guardarSnapshot('antes de restaurar uma cópia local'))) {
        return { ok: false, erro: 'Não foi possível guardar a cópia de segurança do estado atual — nada foi alterado.' }
      }
      await importarDados(snap.dados, { manterCaderneta: escolha.manterCaderneta })
      await _recarregarEstadoAposImport()
      dadosVersao.value++
      await _aposRestauracaoManual()
      notify('Cópia local restaurada')
      return { ok: true }
    } catch (err) {
      console.error('[sync] Falha ao restaurar cópia local de segurança:', err)
      return { ok: false, erro: err.message || 'Erro ao restaurar cópia local.' }
    }
  }

  async function descartarSnapshotSeguranca(id) {
    await apagarSnapshot(id)
    await carregarSnapshotsSeguranca()
  }

  /** Depois de substituir os dados por uma restauração manual (arquivo,
   *  versão do histórico, cópia local): aquele conteúdo passa a ser a
   *  verdade DESTE aparelho, então marca como pendente — assim o próximo
   *  sync não baixa o Drive por cima — e, se o Drive está conectado, já envia
   *  (arquivando sempre a versão que estava lá). */
  async function _aposRestauracaoManual() {
    if (!googleDriveConfigured.value) return
    mudancaSeq++
    hasLocalChanges.value = true
    await configSet('sync_pending', true)
    await _executarSync({ manual: true, arquivarSempre: true })
  }

  function concluirSyncComAviso(message, { toast = false } = {}) {
    syncStatus.value = 'ok'
    if (toast) notify(message)
    setTimeout(() => {
      if (syncStatus.value === 'ok') syncStatus.value = 'idle'
    }, 4000)
  }

  /** Baixa a versão do Drive e a aplica, guardando antes uma cópia local.
   *  Devolve false se não conseguiu guardar a cópia (e então não aplica).
   *  `jaBaixado` evita baixar duas vezes quando quem chamou já mostrou a
   *  escolha da Caderneta com as contagens dessa versão. */
  async function _aplicarVersaoDoDrive(motivoSnapshot, { manterCaderneta = false, jaBaixado = null } = {}) {
    const copiaOk = await _guardarSnapshot(motivoSnapshot)
    if (!copiaOk) return false
    const { backup, modifiedTime } = jaBaixado || await restaurarBackupDoDriveComInfo()
    await importarDados(backup, { manterCaderneta })
    await _registrarSyncBaixado(modifiedTime, await exportarDados())
    await _recarregarEstadoAposImport()
    dadosVersao.value++
    return true
  }

  /** Decisão quando dois aparelhos alteraram os dados: nada é sobrescrito
   *  sem a pessoa escolher, e as DUAS versões ficam guardadas de qualquer
   *  jeito (a deste aparelho numa cópia local, a do Drive fixada no histórico). */
  async function resolverConflitoSync() {
    if (_resolvendoConflito) return
    _resolvendoConflito = true
    try {
      // Um diálogo de escolha só (sem empilhar): tocar fora / "Decidir
      // depois" não grava nada e o conflito segue pendente.
      const escolhaConflito = await confirmarAcao.ask(
        'Outro aparelho salvou alterações no Google Drive depois da última sincronização deste aparelho, e este aparelho também tem alterações que ainda não foram enviadas.\n\n• Usar a versão do Drive: as alterações deste aparelho ficam guardadas numa cópia de segurança (Ajustes → Backup), mas deixam de aparecer no app.\n\n• Enviar a versão deste aparelho: ela entra no Drive no lugar da que está lá; a versão do Drive fica guardada e fixada no histórico (Ajustes → Backup → Versões anteriores), mas as alterações do outro aparelho deixam de aparecer.',
        { title: 'Dois aparelhos alteraram os dados', confirmLabel: 'Usar a versão do Drive', alternativaLabel: 'Enviar a versão deste aparelho', cancelLabel: 'Decidir depois', type: 'warning', icon: 'fas fa-code-compare' }
      )
      if (!escolhaConflito) {
        syncStatus.value = 'conflict' // segue pendente; o ícone da nuvem reabre esta decisão
        return
      }
      if (escolhaConflito === true) {
        syncStatus.value = 'syncing'
        try {
          const ok = await _aplicarVersaoDoDrive('antes de baixar do Drive (conflito)')
          if (!ok) {
            syncStatus.value = 'conflict'
            notify('Não foi possível guardar a cópia de segurança — nada foi alterado.', 'error')
            return
          }
          concluirSyncComAviso('Dados atualizados pelo Drive', { toast: true })
        } catch (err) {
          console.error('[sync] Falha ao baixar do Drive no conflito:', err)
          syncStatus.value = 'conflict'
          notify('Não foi possível baixar do Drive. Nada foi alterado.', 'error')
        }
        return
      }

      syncStatus.value = 'syncing'
      const seq = mudancaSeq
      try {
        const dados = await exportarDados()
        const { modifiedTime } = await salvarBackupNoDrive(dados, { verificarContra: '', forcar: true })
        await _registrarSyncOk(modifiedTime, seq, dados)
        concluirSyncComAviso('Drive atualizado com a versão deste aparelho', { toast: true })
      } catch (err) {
        console.error('[sync] Falha ao enviar no conflito:', err)
        syncStatus.value = 'conflict'
        notify('Não foi possível enviar ao Drive agora.', 'error')
      }
    } finally {
      _resolvendoConflito = false
    }
  }

  /**
   * Confere o Drive e sincroniza (baixa, junta e envia o que for preciso).
   * Chamado ao abrir o app, ao entrar no perfil da Bete e ao voltar de outra
   * aba/app. Não faz nada se não há diferença. Passa pela mesma fila dos
   * envios, então nunca roda em paralelo com um.
   */
  async function iniciarSync() {
    if (!googleDriveConfigured.value) return 'sem-drive'
    return _executarSync()
  }

  /** Consulta leve (só a data do arquivo no Drive): se outro aparelho salvou, faz a sincronização.
   *  Chamada de tempos em tempos pelo App enquanto está aberto, para mudanças de outros aparelhos
   *  (ex.: pedido de balcão cancelado) aparecerem sem precisar sair e voltar ao app. */
  async function verificarDriveMudou() {
    if (!googleDriveConfigured.value || _syncRodando || !navigator.onLine) return false
    if (syncStatus.value === 'conflict') return false
    try {
      const remoto = await lerEstadoRemoto()
      if (!remoto || !(await _remotoMudou(remoto))) return false
    } catch { return false }
    await _executarSync()
    return true
  }

  /**
   * Envio imediato (sem debounce). Marca as alterações como pendentes antes
   * de enviar — assim, se o envio falhar (offline, token), a marca fica e o
   * próximo pull não baixa o Drive por cima.
   * `manual: true` = toque da pessoa no ícone da nuvem (reabre a decisão se
   * houver conflito).
   */
  async function syncImediato({ manual = false } = {}) {
    agendarSync()
    if (manual && syncStatus.value === 'conflict') {
      await resolverConflitoSync()
      return
    }
    await _executarSync({ manual })
  }

  const clean = (obj) => JSON.parse(JSON.stringify(obj))
  const {
    normalizarContaFinanceira,
    getContaFinanceiraById,
    getContasFinanceirasPorBanco,
    resolverContaFinanceira,
    CATEGORIAS_MEI_PADRAO,
    categoriasFinanceiro,
    regrasCategoriaFinanceiro,
    aprenderRegraCategoria,
    remapearRegrasCategoria,
    regrasDescricaoFinanceiro,
    aprenderRegraDescricao,
    reconciliarTransferenciasInternas,
    classificarLancamentoFinanceiro,
    planejarImportacaoFinanceiro,
    normalizarLancamentoFinanceiro
  } = criarRegrasFinanceiras({ contasFinanceiras })

  function failValidation(message) {
    notify(message, 'error')
    const error = new Error(message)
    error.validation = true
    throw error
  }

  function hasDuplicateName(items, nome, uuid) {
    const nomeNorm = normalizar(nome)
    return items.some(item => item.uuid !== uuid && normalizar(item.nome) === nomeNorm)
  }

  function contarUsoProduto(uuid) {
    const emReceitas = receitas.value.filter(r =>
      (r.ingredientes || []).some(ing => ing.tipo === 'produto' && ing.id === uuid)
    ).length

    const emProducoes = producoes.value.filter(p =>
      (p.ingredientes_snapshot || []).some(ing => ing.tipo === 'produto' && ing.id === uuid)
    ).length

    return { emReceitas, emProducoes, total: emReceitas + emProducoes }
  }

  function contarUsoReceita(uuid) {
    const emReceitas = receitas.value.filter(r =>
      r.uuid !== uuid && (r.ingredientes || []).some(ing => ing.tipo === 'receita' && ing.id === uuid)
    ).length

    const emProducoes = producoes.value.filter(p =>
      p.receita_id === uuid || (p.ingredientes_snapshot || []).some(ing => ing.tipo === 'receita' && ing.id === uuid)
    ).length

    return { emReceitas, emProducoes, total: emReceitas + emProducoes }
  }

  function formatarUso({ emReceitas, emProducoes }) {
    const partes = []
    if (emReceitas) partes.push(`${emReceitas} receita${emReceitas > 1 ? 's' : ''}`)
    if (emProducoes) partes.push(`${emProducoes} producao${emProducoes > 1 ? 'oes' : ''}`)
    return partes.join(' e ')
  }

  // ── UI Actions ────────────────────────────
  function setTab(t) {
    const atual = tab.value
    if (!t || t === atual) return
    // Pedidos/Kits são telas próprias, mas sobrepostas (tela fixa/modal):
    // a troca não anima como tela — só a animação é especial, a pilha é comum.
    const semAnimacao = ABAS_SEM_ANIMACAO_TELA.includes(t) || ABAS_SEM_ANIMACAO_TELA.includes(atual)
    if (ABAS_RAIZ.includes(t)) {
      // Barra de baixo = recomeço: zera o histórico. Pedidos é raiz.
      pilhaNav.value = []
      navDir.value = semAnimacao ? 'none' : 'raiz'
    } else {
      const i = pilhaNav.value.lastIndexOf(t)
      if (i >= 0) {
        // Já passou por essa tela: volta até ela em vez de empilhar de novo (evita vai-e-volta).
        pilhaNav.value = pilhaNav.value.slice(0, i)
        navDir.value = 'voltar'
      } else {
        // Kits empilha a origem como qualquer tela secundária: voltar desempilha.
        pilhaNav.value = [...pilhaNav.value, atual].slice(-20)
        navDir.value = 'avancar'
      }
      if (semAnimacao) navDir.value = 'none'
    }
    tab.value = t
  }

  /** Desfaz um passo da navegação. Sem histórico, vai ao Painel. Devolve false se já estava no Painel. */
  function voltar() {
    const atual = tab.value
    const pilha = pilhaNav.value
    let destino = null
    if (pilha.length) {
      destino = pilha[pilha.length - 1]
      pilhaNav.value = pilha.slice(0, -1)
    } else if (atual !== 'painel') {
      destino = 'painel'
    }
    if (!destino) return false
    navDir.value = ABAS_SEM_ANIMACAO_TELA.includes(atual) || ABAS_SEM_ANIMACAO_TELA.includes(destino) ? 'none' : 'voltar'
    tab.value = destino
    return true
  }

  // Modos válidos por destino (o "tipado" do pedido): modo fora da lista
  // não navega — erro de digitação num atalho novo falha fechado em vez
  // de abrir a tela errada ou deixar pedido pendurado pra visita seguinte.
  const MODOS_NAVEGACAO = {
    painel: ['compras'],
    ajustes: ['backup', 'conflitos', 'contas', 'empresa', 'vendedor'],
    clientes: ['fiado', 'novo-cliente'],
    receitas: ['nova-receita'],
    financeiro: ['importar'],
    insumos: ['abrir-insumo', 'novo-insumo'],
    etiquetas: ['pre-selecao'],
    cardapio: ['edicao', 'hoje', 'pedidos', 'kits', 'novo-pedido', 'publicar'],
  }
  let _seqPedidoNavegacao = 0

  /**
   * Única porta pra navegação COM INTENÇÃO ("abre a tela X já fazendo Y,
   * voltando pra Z"). Registra o pedido pendente e troca de aba, nessa
   * ordem: na primeira montagem o destino já nasce com o pedido; nas
   * visitas seguintes (aba montada escondida) o watch dele dispara.
   * Sem modo = só troca de aba (e cancela pedido pendente daquele
   * destino, pra intenção velha não disparar numa visita futura).
   * Não troca de aba quando: params.standalone (Caderneta monta a tela)
   * ou cardápio 'novo-pedido'/'publicar' (tela cheia/publicação por cima
   * da tela atual — o App monta o Cardápio escondido ao ver o pedido).
   * Devolve o pedido criado, ou null se recusado (modo inválido ou
   * publicação já em andamento).
   */
  function navegar(destino, { modo = null, origem = null, params = null } = {}) {
    if (!destino) return null
    if (modo && !(MODOS_NAVEGACAO[destino] || []).includes(modo)) return null
    // Publicar de outra tela (Receitas): uma publicação por vez; o
    // Cardápio consome o pedido, publica e conclui (concluirPublicacaoCardapio).
    if (destino === 'cardapio' && modo === 'publicar') {
      if (publicacaoCardapioEmAndamento.value) return null
      publicacaoCardapioEmAndamento.value = true
    }
    const pedido = { id: ++_seqPedidoNavegacao, destino, modo, origem, params }
    if (modo) pedidoNavegacao.value = pedido
    else if (pedidoNavegacao.value?.destino === destino) pedidoNavegacao.value = null
    // Edição do Cardápio: origem 'balcao' fica retida pra voltar reabrir
    // a tela cheia (mesmo remontando); qualquer outra origem limpa a
    // retenção — voltar da edição direta é pelo histórico (Painel).
    if (destino === 'cardapio' && modo === 'edicao') {
      origemRetorno.value = origem === 'balcao' ? { destino, origem, params } : null
    }
    const semTrocarAba = !!params?.standalone
      || (destino === 'cardapio' && (modo === 'novo-pedido' || modo === 'publicar'))
    if (!semTrocarAba) setTab(destino)
    return pedido
  }

  /**
   * Consome o pedido pendente SE ele for deste destino (e, se `modos`
   * vier, de um desses modos): limpa e devolve o pedido; senão devolve
   * null sem tocar no pedido de outra tela. Consumir é uma vez só —
   * remontar a tela não reaplica a intenção.
   */
  function consumirPedidoNavegacao(destino, modos = null) {
    const pedido = pedidoNavegacao.value
    if (!pedido || pedido.destino !== destino) return null
    if (modos && !modos.includes(pedido.modo)) return null
    pedidoNavegacao.value = null
    return pedido
  }

  /** Cancela o pedido pendente (deste destino, ou qualquer um sem argumento). */
  function cancelarPedidoNavegacao(destino = null) {
    if (!destino || pedidoNavegacao.value?.destino === destino) pedidoNavegacao.value = null
  }

  /** Saiu do fluxo que registrou a origem de retorno: ela não vaza. */
  function limparOrigemRetorno() { origemRetorno.value = null }

  let _toastTimer = null
  // Toast único, mas erro nunca é verde nem some rápido: tipo fora de
  // success/error/warning vira warning (não sucesso), erro fica pelo
  // menos 6 s e aviso pelo menos 5 s, mesmo se quem chamou pediu menos.
  // Sucesso continua curto (3 s, ou menos se quem chamou pedir).
  function notify(msg, tipo = 'success', ms = 3000) {
    clearTimeout(_toastTimer)
    const tipoFinal = ['success', 'error', 'warning'].includes(tipo) ? tipo : 'warning'
    const minimo = tipoFinal === 'error' ? 6000 : tipoFinal === 'warning' ? 5000 : 0
    const duracao = ms > 0 ? Math.max(ms, minimo) : ms
    toast.value = { msg, tipo: tipoFinal, id: Date.now() }
    if (duracao > 0) _toastTimer = setTimeout(() => toast.value = null, duracao)
  }

  function inferirCategoriaReceita(receita) {
    const nome = String(receita?.nome || '')
    const n = normalizar(nome)
    if (n.includes('trufa')) return 'Trufa'
    if (n.includes('cone')) return 'Cone'
    if (n.includes('barra')) return 'Barra'
    if (n.includes('brownie')) return 'Brownie'
    if (n.includes('bolo')) return 'Bolo'
    if (n.includes('ovo')) return 'Ovo'
    if (n.includes('recheio')) return 'Base'
    return ''
  }

  function normalizarReceitaCarregada(receita) {
    const categoriaOriginal = String(receita?.categoria || '').trim()
    const categoriaFinal = categoriaOriginal === 'Festa'
      ? inferirCategoriaReceita(receita)
      : (categoriaOriginal === 'Nenhuma' ? '' : categoriaOriginal)

    const tamanhoAtual = String(receita?.tamanho || '').trim()
    const tamanhoFinal = categoriaOriginal === 'Festa' && !tamanhoAtual
      ? 'Festa'
      : tamanhoAtual

    return {
      ...receita,
      categoria: categoriaFinal === 'Nenhuma' ? '' : categoriaFinal,
      tamanho: tamanhoFinal
    }
  }

  // ── INIT ──────────────────────────────────
  async function init() {
    await migrateLegacyDbIfNeeded()
    await garantirPersistencia()
    loading.value = true
    try {
      const [p, r, pr, fin, cfg, perfisCfg, contasCfg, categoriasCfg, regrasCategoriaCfg, regrasDescricaoCfg, pendenteSalvo, publicacaoPendenteSalva] = await Promise.all([
        db.produtos.toArray(),
        db.receitas.toArray(),
        db.producoes.toArray(), // Carrega todas as produções para o resumoProducaoPorMes
        db.financeiro.orderBy('data').reverse().toArray(),
        configGet('company'),
        configGet('perfis_app'),
        configGet('contas_financeiras'),
        configGet('categorias_financeiro'),
        configGet('regras_categoria_financeiro'),
        configGet('regras_descricao_financeiro'),
        configGet('sync_pending', false),
        configGet('publicacao_pendente', false)
      ])
      // Restaura a marca de "mudança pendente" de uma sessão anterior —
      // sem isso, fechar o app antes de sincronizar fazia o aviso sumir e
      // o próximo pull do Drive podia sobrescrever essa mudança sem avisar.
      if (pendenteSalvo) hasLocalChanges.value = true
      if (publicacaoPendenteSalva) publicacaoPendente.value = true
      carregarSnapshotsSeguranca()
      const receitasCarregadas = (Array.isArray(r) ? r : []).map(normalizarReceitaCarregada)
      const receitasComAlteracoes = receitasCarregadas.filter((receita, index) => {
        const original = (Array.isArray(r) ? r : [])[index] || {}
        return (original.categoria || '') !== (receita.categoria || '') || (original.tamanho || '') !== (receita.tamanho || '')
      })
      if (receitasComAlteracoes.length) {
        await db.receitas.bulkPut(receitasComAlteracoes) // normalização determinística: sem operação
      }
      if (Array.isArray(categoriasCfg) && categoriasCfg.length) {
        categoriasFinanceiro.value = garantirCategoriaAClassificar(categoriasCfg)
      }
      if (regrasCategoriaCfg && typeof regrasCategoriaCfg === 'object') {
        regrasCategoriaFinanceiro.value = regrasCategoriaCfg
      }
      if (regrasDescricaoCfg && typeof regrasDescricaoCfg === 'object') {
        regrasDescricaoFinanceiro.value = regrasDescricaoCfg
      }
      produtos.value = p
      receitas.value = receitasCarregadas
      producoes.value = pr
      financeiro.value = fin
      
      await atualizarStatusBackup()
      cozinhaLote.value = await configGet('cozinha_lote', [])
      cozinhaChecklist.value = await configGet('cozinha_checklist', {})
      loteOriginalEmEdicao.value = await configGet('cozinha_lote_original', null)
      modoListaCompras.value = await configGet('modo_lista_compras', 'lista')
      listaComprasSalva.value = await configGet('lista_compras_salva', null)

      if (cfg) company.value = { ...company.value, ...cfg }
      // Migração aditiva e idempotente: fixa a mão de obra equivalente ao
      // cálculo antigo antes de deixar de depender do valor/hora global.
      const horaLegada = Math.max(0, Number(company.value.custo_hora_trabalho) || 0)
      const receitasMigradas = receitas.value
        .filter(r => r.mao_de_obra_fixa === undefined || r.mao_de_obra_fixa === null)
        .map(r => clean({ ...r, mao_de_obra_fixa: horaLegada > 0
          ? arredondarCima((Math.max(0, Number(r.tempo_preparo_min) || 0) / 60) * horaLegada)
          : 0 }))
      if (receitasMigradas.length) {
        await db.receitas.bulkPut(receitasMigradas) // migração aditiva idempotente: sem operação
        const porId = new Map(receitasMigradas.map(r => [r.uuid, r]))
        receitas.value = receitas.value.map(r => porId.get(r.uuid) || r)
        agendarSync()
      }
      await corrigirCasasDecimais()
      perfis.value = normalizarPerfis(perfisCfg)
      contasFinanceiras.value = Array.isArray(contasCfg)
        ? contasCfg.map(normalizarContaFinanceira).filter(conta => conta.nome)
        : []

      // Timer removido do fluxo; apaga apenas seu estado transitório ativo.
      // Os tempos já gravados em produções antigas permanecem preservados.
      await configSet('active_timer', null)

      // F5: histórico NÃO é reclassificado ao abrir o app (mês fechado não
      // muda de número sozinho). Classificação só na importação de extrato
      // novo ou pelo comando manual "Reclassificar todos" no Financeiro.
    } finally {
      loading.value = false
    }

    // Verifica se há dados mais recentes no Drive (sync entre dispositivos)
    iniciarSync()
    // Garante que a pasta de backup local (se configurada) tenha uma cópia atual
    agendarBackupLocal()
  }

  const {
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
    recuperarDeGoogleDrive,
    recuperarDaPastaLocal,
    recuperarDeArquivoLocal,
    carregarContaGoogle,
    conectarGoogleDrive,
    desconectarGoogleDrive
  } = criarBackup({
    notify, googleDriveConfigured, googleDriveAvailable, googleDriveConnected, contaGoogle,
    confirmarAcao, _guardarSnapshot, _aposRestauracaoManual, syncStatus,
    marcarBackupManual, iniciarSync, infoBackupDrive, _aplicarVersaoDoDrive
  })

  // ── PRODUÇÕES ─────────────────────────────
  async function carregarProducoes(dias = 7) {
    if (dias <= 0) {
      producoes.value = await db.producoes.toArray()
    } else {
      const desde = new Date()
      desde.setDate(desde.getDate() - dias)
      const iso = desde.toISOString().slice(0, 10)
      producoes.value = await db.producoes
        .where('data_producao')
        .aboveOrEqual(iso)
        .toArray()
    }
  }

// ── PRODUÇÃO FANTASMA ──────────────────────────────

/**
 * Calcula a diferença entre o que entrou na conta e o que foi produzido
 */
function calcularProducaoFantasma() {
  const mesAtual = getMesRef(new Date().toISOString())
  
  // Produções do mês atual
  const producoesMes = producoes.value.filter(p => 
    getMesRef(p.data_producao) === mesAtual
  )
  
  // Separa por origem
  const producaoYM = producoesMes.filter(p => p.origem === 'ym' || !p.origem)
  const producaoBete = producoesMes.filter(p => p.origem === 'bete')
  
  // Valor total produzido (apenas YM - o que foi registrado no financeiro)
  const valorProducaoYM = producaoYM.reduce((acc, p) => {
    const qtd = p.quantidade_produzida || p.quantidade || 0
    const preco = p.preco_unitario_snapshot || 0
    return acc + (qtd * preco)
  }, 0)
  
  // Entradas financeiras do mês
  const entradasMes = financeiro.value.filter(f => 
    f.mes_ref === mesAtual && 
    f.natureza === 'entrada' &&
    f.categoria !== 'Transferência Interna'
  )
  
  const totalEntradas = entradasMes.reduce((acc, f) => acc + f.valor, 0)
  
  // Diferença = dinheiro que entrou sem produção registrada
  const diferenca = totalEntradas - valorProducaoYM
  
  // Produção não financeira (Bete)
  const producaoNaoFinanceira = producaoBete.filter(p => !p.gerar_financeiro)
  
  // Valor estimado da produção da Bete
  const valorProducaoBete = producaoBete.reduce((acc, p) => {
    const qtd = p.quantidade_produzida || p.quantidade || 0
    const preco = p.preco_unitario_snapshot || 0
    return acc + (qtd * preco)
  }, 0)
  
  producaoFantasma.value = {
    diferenca: Math.max(0, diferenca),
    producaoNaoFinanceira,
    producaoYM,
    producaoBete,
    totalEntradas,
    valorProducaoYM,
    valorProducaoBete,
    mesAtual
  }
  
  return producaoFantasma.value
}

/**
 * Sugere possíveis produções da Bete baseado na diferença
 */
function sugerirProducaoFantasma() {
  const { diferenca } = producaoFantasma.value
  
  if (diferenca <= 0) return null
  
  // Busca receitas que Bete mais faz (origem bete ou categorias comuns)
  const receitasBete = receitas.value.filter(r => 
    r.origem === 'bete' || 
    ['docinhos', 'brigadeiros', 'trufas'].includes(r.categoria)
  )
  
  if (!receitasBete.length) return null
  
  // Pega a receita mais frequente da Bete
  const receitaMaisComum = receitasBete.sort((a, b) => 
    (b.frequencia || 0) - (a.frequencia || 0)
  )[0]
  
  const precoUnitario = receitaMaisComum.preco_sugerido || 10
  const qtdEstimada = Math.round(diferenca / precoUnitario)
  
  return {
    receita: receitaMaisComum,
    quantidade_estimada: qtdEstimada,
    valor_estimado: diferenca,
    mensagem: `Parece que cerca de ${qtdEstimada} un de ${receitaMaisComum.nome} foram produzidas sem registrar`
  }
}

/**
 * Registra uma produção "fantasma" da Bete (sem gerar financeiro)
 */
async function registrarProducaoFantasma(dados) {
  const obj = {
    ...dados,
    uuid: dados.uuid || crypto.randomUUID(),
    data_producao: dados.data_producao || new Date().toISOString(),
    origem: 'bete',
    gerar_financeiro: false,
    data_inicio: null,
    data_fim: null,
    tempo_real_min: 0
  }
  
  // Busca a receita para obter snapshot
  const r = receitas.value.find(rec => rec.uuid === obj.receita_id)
  if (r) {
    obj.ingredientes_snapshot = JSON.parse(JSON.stringify(r.ingredientes || []))
    obj.custo_unitario_snapshot = getCustoProducaoReceita(r, obj.quantidade_produzida || 1) / (obj.quantidade_produzida || 1)
    obj.preco_unitario_snapshot = r.preco_sugerido || 0
    obj.custo_snapshot_version = 2
    obj.nome_receita = r.nome
    obj.unidade_rendimento = r.unidade_rendimento || 'un'
    obj.eh_intermediaria = r.eh_intermediaria || false
  }
  
  await registrarProducao(obj)
  calcularProducaoFantasma()
  return obj
}

  async function carregarFinanceiro() {
    financeiro.value = await db.financeiro.orderBy('data').reverse().toArray()
  }

  // Guarda o lote da última importação de extrato (sessão atual) para permitir desfazer.
  const ultimaImportacao = ref(null)

  async function desfazerUltimaImportacao() {
    const lote = ultimaImportacao.value
    if (!lote || !lote.ids?.length) {
      notify('Não há nenhuma importação recente para desfazer.', 'warning')
      return false
    }
    await apagarRegistros('financeiro', lote.ids, 'financeiro.estornar')
    ultimaImportacao.value = null
    await carregarFinanceiro()
    agendarSync()
    notify(`Importação desfeita: ${lote.ids.length} lançamento(s) removido(s).`)
    return true
  }

  async function importarLancamentosFinanceiros(lancamentos = []) {
    const preparados = lancamentos
      .map(normalizarLancamentoFinanceiro)
      .filter(item => item.data && item.descricao && Number.isFinite(item.valor) && item.tipo)

    if (!preparados.length) {
      return {
        recebidos: lancamentos.length,
        validos: 0,
        importadosCount: 0,
        duplicados: 0,
        gemeas: 0,
        gemeasImportadas: 0,
        gemeasNaoImportadas: 0,
        totalImportado: 0
      }
    }

    const existentes = await db.financeiro.toArray()
    // F1: repetição dentro do próprio extrato pode ser transação gêmea
    // legítima (dois Pix iguais da mesma cliente no mesmo dia). Não descarta
    // em silêncio: conta no resumo e pergunta antes de importar as extras.
    const plano = planejarImportacaoFinanceiro(preparados, existentes)
    let gemeasImportadas = 0
    let gemeasNaoImportadas = 0
    let novos = plano.novos
    if (plano.gemeas.length) {
      const exemplos = plano.gemeas.slice(0, 3)
        .map(g => `• ${g.data.split('-').reverse().join('/')} — ${g.descricao} (${Number(g.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})`)
        .join('\n')
      const escolhaGemeas = await confirmarAcao.ask(
        `Este extrato tem ${plano.gemeas.length} lançamento(s) repetido(s) (mesma data, valor e descrição de outro do arquivo):\n\n${exemplos}${plano.gemeas.length > 3 ? '\n…' : ''}\n\nPodem ser transações gêmeas de verdade (ex.: dois Pix iguais no mesmo dia) ou repetição do arquivo. Importar também as repetidas, como lançamentos separados?`,
        { title: 'Possíveis transações gêmeas', confirmLabel: 'Importar também', alternativaLabel: 'Só uma de cada', cancelLabel: 'Agora não', type: 'warning', icon: 'fas fa-clone' }
      )
      if (!escolhaGemeas) {
        // Saída neutra: nada deste extrato é importado agora.
        return {
          cancelado: true,
          recebidos: lancamentos.length,
          validos: preparados.length,
          importadosCount: 0,
          duplicados: plano.duplicados,
          gemeas: plano.gemeas.length,
          gemeasImportadas: 0,
          gemeasNaoImportadas: 0,
          totalImportado: 0
        }
      }
      if (escolhaGemeas === true) {
        novos = [...novos, ...plano.gemeas]
        gemeasImportadas = plano.gemeas.length
      } else {
        gemeasNaoImportadas = plano.gemeas.length
      }
    }

    let idsNovos = []
    if (novos.length) {
      idsNovos = await registrarOperacao(
        async (ids) => (await db.financeiro.bulkGet(ids)).map(r => operacaoDeRegistro('financeiro', 'financeiro.lancar', r)),
        () => db.financeiro.bulkAdd(novos, { allKeys: true }),
        ['financeiro']
      )
    }

    const todos = await db.financeiro.toArray()
    const reconciliados = reconciliarTransferenciasInternas(todos)
    const alterados = reconciliados.filter((item, index) => {
      const atual = todos[index]
      return atual && (
        atual.categoria !== item.categoria ||
        atual.natureza !== item.natureza
      )
    })

    if (alterados.length) {
      await gravarRegistros('financeiro', alterados, 'financeiro.classificar')
    }

    if (novos.length || alterados.length) {
      await carregarFinanceiro()
      agendarSync()
    }

    // Importação sem lançamento novo não apaga o desfazer do lote anterior.
    if (idsNovos.length) {
      ultimaImportacao.value = { ids: idsNovos, banco: novos[0]?.banco || null, quando: new Date().toISOString() }
    }

    return {
      recebidos: lancamentos.length,
      validos: preparados.length,
      importadosCount: novos.length,
      duplicados: plano.duplicados,
      gemeas: plano.gemeas.length,
      gemeasImportadas,
      gemeasNaoImportadas,
      totalImportado: novos.reduce((acc, item) => acc + Number(item.valor || 0), 0),
      receitasImportadas: novos
        .filter(item => item.natureza === 'entrada')
        .reduce((acc, item) => acc + Number(item.valor || 0), 0),
      saidasImportadas: novos
        .filter(item => item.valor < 0)
        .reduce((acc, item) => acc + Math.abs(Number(item.valor || 0)), 0),
      producaoFantasma,
      calcularProducaoFantasma,
      sugerirProducaoFantasma,
      registrarProducaoFantasma
    }
  }

  async function atualizarLancamentoFinanceiro(id, dadosAtualizacao) {
    const lancamento = await db.financeiro.get(id)
    if (!lancamento) {
      notify('Lançamento não encontrado.', 'error')
      return
    }
    // Chave estável para aprendizado: a descrição ORIGINAL do banco (não a já
    // padronizada), pra que a regra continue batendo com novas importações.
    const descricaoOriginalChave = lancamento.descricao_original || lancamento.descricao
    const novaDescricao = typeof dadosAtualizacao.descricao === 'string' ? dadosAtualizacao.descricao.trim() : ''
    const descricaoMudou = novaDescricao && novaDescricao !== lancamento.descricao

    const atualizado = {
      ...lancamento,
      ...dadosAtualizacao,
      ...(descricaoMudou ? { descricao: novaDescricao, descricao_original: descricaoOriginalChave } : {}),
      natureza: dadosAtualizacao.categoria
        ? (categoriasFinanceiro.value.find(c => c.nome === dadosAtualizacao.categoria)?.natureza ?? lancamento.natureza)
        : (dadosAtualizacao.natureza ?? lancamento.natureza),
      editado_manualmente: true
    }
    await gravarRegistro('financeiro', atualizado, dadosAtualizacao.categoria ? 'financeiro.classificar' : 'financeiro.editar')
    if (dadosAtualizacao.categoria) {
      aprenderRegraCategoria(descricaoOriginalChave, dadosAtualizacao.categoria)
    }
    if (descricaoMudou) {
      aprenderRegraDescricao(descricaoOriginalChave, novaDescricao)
    }
    await carregarFinanceiro()
    notify(descricaoMudou && dadosAtualizacao.categoria ? 'Lançamento atualizado!' : (descricaoMudou ? 'Descrição atualizada!' : 'Categoria atualizada!'))
    agendarSync()
  }

  async function atualizarLancamentosEmLote(ids, dadosAtualizacao) {
    if (!ids.length) return
    const lancamentos = await db.financeiro.where('id').anyOf(ids).toArray()
    const naturezaCategoria = dadosAtualizacao.categoria
      ? (categoriasFinanceiro.value.find(c => c.nome === dadosAtualizacao.categoria)?.natureza ?? null)
      : null
    const novaDescricao = typeof dadosAtualizacao.descricao === 'string' ? dadosAtualizacao.descricao.trim() : ''
    const atualizados = lancamentos.map(item => ({
      ...item,
      ...dadosAtualizacao,
      ...(novaDescricao ? { descricao: novaDescricao, descricao_original: item.descricao_original || item.descricao } : {}),
      natureza: naturezaCategoria ?? dadosAtualizacao.natureza ?? item.natureza,
      editado_manualmente: true
    }))
    await gravarRegistros('financeiro', atualizados, dadosAtualizacao.categoria ? 'financeiro.classificar' : 'financeiro.editar')
    const chavesOriginais = new Set(lancamentos.map(item => item.descricao_original || item.descricao))
    if (dadosAtualizacao.categoria) {
      chavesOriginais.forEach(desc => aprenderRegraCategoria(desc, dadosAtualizacao.categoria))
    }
    if (novaDescricao) {
      chavesOriginais.forEach(desc => aprenderRegraDescricao(desc, novaDescricao))
    }
    await carregarFinanceiro()
    notify(`${ids.length} lançamento(s) atualizados!`)
    agendarSync()
  }

  function salvarCozinhaLocal() {
    configSet('cozinha_lote', cozinhaLote.value)
    configSet('cozinha_checklist', cozinhaChecklist.value)
    configSet('cozinha_lote_original', loteOriginalEmEdicao.value)
  }

  async function limparFinanceiroPorBanco(banco) {
    loading.value = true
    try {
      if (banco === 'todos') {
        await limparTabela('financeiro', 'financeiro.limpar')
        financeiro.value = []
        notify('Todo o histórico financeiro foi removido.')
      } else {
        const ids = financeiro.value
          .filter(i => (i.banco || 'pagbank') === banco)
          .map(i => i.id)
        if (!ids.length) { notify('Nenhum lançamento encontrado para este banco.', 'warning'); return }
        await apagarRegistros('financeiro', ids, 'financeiro.apagar')
        financeiro.value = financeiro.value.filter(i => (i.banco || 'pagbank') !== banco)
        const labels = { pagbank: 'PagBank', itau: 'Itaú', bb: 'BB' }
        notify(`Extrato ${labels[banco] || banco} removido — ${ids.length} lançamento(s) excluído(s).`)
      }
      agendarSync()
    } finally {
      loading.value = false
    }
  }

  // Configurações antigas de categorias não conhecem a categoria nova: acrescenta sem mexer nas demais.
  function garantirCategoriaAClassificar(lista) {
    if (lista.some(c => c.nome === 'A classificar')) return lista
    return [...lista, { nome: 'A classificar', natureza: 'operacional', grupo: 'Negócio', icon: 'fa-circle-question' }]
  }

  async function reclassificarTodosFinanceiro() {
    // Reclassifica apenas lançamentos que não foram editados manualmente
    const todos = await db.financeiro.toArray()
    const paraAtualizar = todos.filter(i => !i.editado_manualmente && i.categoria !== 'A classificar')
    if (!paraAtualizar.length) {
      notify('Todos os lançamentos já estão no padrão atual.', 'warning')
      return 0
    }
    const reclassificados = paraAtualizar.map(item => {
      const conta = resolverContaFinanceira(item)
      const cl = classificarLancamentoFinanceiro({
        tipo: item.tipo,
        // Mesma chave da importação: a descrição original do banco (a
        // padronizada fazia a regra aprendida não bater neste comando).
        descricao: item.descricao_original || item.descricao,
        valor: item.valor,
        banco: item.banco || 'pagbank',
        conta
      })
      return {
        ...item,
        banco: conta?.banco || item.banco || 'pagbank',
        conta_id: conta?.id || item.conta_id || '',
        conta_nome: conta?.nome || item.conta_nome || '',
        conta_titular: conta?.titular || item.conta_titular || '',
        conta_natureza: conta?.natureza || item.conta_natureza || '',
        conta_papel: conta?.papel || item.conta_papel || '',
        categoria: cl.categoria,
        natureza: cl.natureza
      }
    })
    const porId = new Map(reclassificados.map(item => [item.id, item]))
    const consolidados = reconciliarTransferenciasInternas(
      todos.map(item => porId.get(item.id) || item)
    )
    const originalPorId = new Map(todos.map(item => [item.id, item]))
    const atualizados = consolidados.filter(item => {
      if (item.editado_manualmente) return false
      const atual = originalPorId.get(item.id)
      return atual && (
        atual.banco !== item.banco ||
        atual.conta_id !== item.conta_id ||
        atual.conta_nome !== item.conta_nome ||
        atual.conta_titular !== item.conta_titular ||
        atual.conta_natureza !== item.conta_natureza ||
        atual.conta_papel !== item.conta_papel ||
        atual.categoria !== item.categoria ||
        atual.natureza !== item.natureza
      )
    })
    if (atualizados.length) await gravarRegistros('financeiro', atualizados, 'financeiro.classificar')
    await carregarFinanceiro()
    notify(atualizados.length
      ? `${atualizados.length} lançamento(s) reclassificados!`
      : 'Nenhum lançamento mudou — já estava tudo no padrão atual.',
      atualizados.length ? 'success' : 'warning')
    if (atualizados.length) agendarSync()
    return atualizados.length
  }

  async function historicoPrecoProduto(produtoUuid) {
    return await db.historico_precos
      .where('produto_uuid')
      .equals(produtoUuid)
      .sortBy('data')
  }

  // ── Histórico de PREÇO DE VENDA das receitas (preco_sugerido) ──
  // Separado do historico_precos (que é o custo de COMPRA dos ingredientes).
  // Registrado toda vez que o preco_sugerido muda, seja editando direto na
  // tela de Receitas, seja pelo Cardápio (que mantém os dois sincronizados).
  async function historicoPrecoVenda(receitaUuid) {
    return await db.historico_precos_venda
      .where('receita_uuid')
      .equals(receitaUuid)
      .sortBy('data')
  }


  /**
   * Atualiza só o preco_sugerido de uma receita já existente, sem passar
   * pela validação completa de salvarReceita (usado pelo Cardápio, que só
   * mexe no preço — os ingredientes/rendimento continuam intactos). Mantém
   * o preço sincronizado nos dois lugares e registra no histórico por data.
   */
  async function sincronizarPrecoReceita(receitaUuid, novoPreco, origem = 'cardapio') {
    const atual = await db.receitas.get(receitaUuid)
    if (!atual) return null
    const precoNovo = Number(novoPreco || 0)
    if (Number(atual.preco_sugerido || 0) === precoNovo) return atual // nada mudou

    const obj = { ...atual, preco_sugerido: precoNovo }
    await registrarOperacao(null, async () => {
      await db.receitas.put(obj)
      await anexarOperacao(operacaoDeRegistro('receitas', 'receita.editar', obj))
      const hist = { receita_uuid: receitaUuid, data: new Date().toISOString(), preco: precoNovo, origem }
      hist.id = await db.historico_precos_venda.add(hist)
      const gravado = await db.historico_precos_venda.get(hist.id)
      await anexarOperacao(operacaoDeRegistro('historico_precos_venda', 'historico_preco_venda.registrar', gravado))
    }, ['receitas', 'historico_precos_venda'])

    const i = receitas.value.findIndex(r => r.uuid === receitaUuid)
    if (i >= 0) receitas.value[i] = obj

    // Preço novo (venha do item do Cardápio, do preço em massa ou de
    // Receitas) só chega ao cliente depois de publicar.
    marcarPublicacaoPendente()
    agendarSync()
    return obj
  }

  // ── CRUD: INGREDIENTES (produtos) ────────
  // `meta` (opcional): { quantidade_comprada, valor_pago } — informado pela tela de
  // compra pra o histórico registrar exatamente o que foi comprado e pago.
  async function salvarProduto(dados, meta = {}) {
    const obj = clean(dados)
    obj.uuid = obj.uuid || crypto.randomUUID()
    obj.nome = String(obj.nome || '').trim()

    if (!obj.nome) failValidation('Informe o nome do ingrediente.')
    if (hasDuplicateName(produtos.value, obj.nome, obj.uuid)) failValidation('Ja existe um ingrediente com esse nome.')
    if (Number(obj.fator_conversao || 0) <= 0) failValidation('Informe uma quantidade valida na embalagem.')
    if (Number(obj.custo_por_unidade || 0) < 0) failValidation('O preco de compra nao pode ser negativo.')
    if (Number(obj.peso_unitario || 0) < 0) failValidation('O peso por unidade nao pode ser negativo.')
    // Insumos que ficaram negativos por baixas antigas: normaliza para 0 em vez de travar a edição
    if (Number(obj.estoque_atual || 0) < 0 && !(meta?.quantidade_comprada > 0)) {
      const ant = await db.produtos.get(obj.uuid)
      if (ant && Number(ant.estoque_atual || 0) === Number(obj.estoque_atual)) obj.estoque_atual = 0
    }
    if (Number(obj.estoque_atual || 0) < 0) failValidation('O estoque atual nao pode ser negativo.')
    if (Number(obj.estoque_minimo || 0) < 0) failValidation('O estoque minimo nao pode ser negativo.')

    Object.assign(obj, quantidadesAjustadas(obj))
    if (Number(obj.fator_conversao) > 0) {
      obj.fator_conversao = arredondar(obj.fator_conversao, casasEstoque(obj.unidade_base)) || 1
    }

    const antigo = await db.produtos.get(obj.uuid)
    // C3: trocar a unidade base sem converter estoque/mínimo e as quantidades
    // das receitas multiplica custo e baixa (g→kg = 1000×). Em vez de
    // converter dados de forma arriscada, bloqueia quando já há uso/saldo e
    // explica a saída segura. Item novo ou sem uso e sem saldo troca livre.
    if (antigo && antigo.unidade_base && obj.unidade_base && antigo.unidade_base !== obj.unidade_base) {
      const uso = contarUsoProduto(obj.uuid)
      const temSaldo = Number(antigo.estoque_atual || 0) > 0 || Number(antigo.estoque_minimo || 0) > 0
        || Number(obj.estoque_atual || 0) > 0 || Number(obj.estoque_minimo || 0) > 0
      if (uso.total > 0 || temSaldo) {
        failValidation(`Não dá para trocar a unidade de "${obj.nome}" de ${antigo.unidade_base} para ${obj.unidade_base}: `
          + `${uso.total ? `ela já está em uso (${formatarUso(uso)})` : 'ela já tem estoque/mínimo lançado'} e a troca sem converter multiplicaria o custo e a baixa. `
          + 'Crie um item novo na unidade certa e troque nas receitas, ou zere o estoque e tire das receitas antes.')
      }
    }
    const estoqueAntigo = antigo ? Number(quantidadesAjustadas(antigo).estoque_atual || 0) : 0
    const estoqueNovo = Number(obj.estoque_atual || 0)
    const qtdMeta = Number(meta?.quantidade_comprada || 0)
    const quantidadeComprada = qtdMeta > 0 ? qtdMeta : estoqueNovo - estoqueAntigo
    const houveEntradaEstoque = quantidadeComprada > 0 && (qtdMeta > 0 || estoqueNovo > estoqueAntigo)
    // Mudar só o fator (tamanho da embalagem) muda o custo por unidade-base:
    // também entra no histórico, senão a mudança ficava invisível (C3).
    const precoMudou = !antigo || antigo.custo_por_unidade !== obj.custo_por_unidade
      || Number(antigo.fator_conversao || 0) !== Number(obj.fator_conversao || 0)
      || antigo.unidade_base !== obj.unidade_base

    // Insumo, histórico de preço e entrada de estoque: mesma transação do
    // funil (a operação de entrada é o fato; o saldo é a projeção dela).
    await registrarOperacao(null, async () => {
    await db.produtos.put(obj)
    await anexarOperacao(operacaoDeRegistro('produtos', antigo ? 'insumo.editar' : 'insumo.criar', obj))
    if (houveEntradaEstoque) {
      await anexarOperacao({
        tipo: 'estoque.entrada', entidade: 'insumo', entidade_uuid: obj.uuid,
        payload: { quantidade: quantidadeComprada, estoque_apos: estoqueNovo, valor_pago: Number(meta?.valor_pago || 0) || null },
      })
    }

    // Registra no historico toda vez que o preco mudar OU que uma compra/entrada
    // de estoque for feita (aumento do estoque_atual) - antes so registrava
    // quando o preco mudava, entao compras repetidas pelo mesmo preco sumiam.
    if (precoMudou || houveEntradaEstoque) {
      const fatorHist = Number(obj.fator_conversao || 0)
      // Compra retroativa: o preço registrado é o DA COMPRA, não o do cadastro atual
      const custoHist = Number(meta?.custo_embalagem_compra) > 0 ? Number(meta.custo_embalagem_compra) : obj.custo_por_unidade
      const precoUnitHist = fatorHist > 0 ? Number(custoHist || 0) / fatorHist : null
      const valorPagoMeta = Number(meta?.valor_pago || 0)
      const histPreco = {
        produto_uuid: obj.uuid,
        data: meta?.data_compra || new Date().toISOString(),
        // preço da EMBALAGEM cadastrada (mantido por compatibilidade)
        custo_por_unidade: custoHist,
        // preço por unidade-base (g/ml/un) — comparável entre compras
        preco_unitario: precoUnitHist,
        quantidade_comprada: houveEntradaEstoque ? quantidadeComprada : null,
        // quanto foi realmente pago nesta compra
        valor_pago: houveEntradaEstoque
          ? (valorPagoMeta > 0 ? valorPagoMeta : (precoUnitHist ? precoUnitHist * quantidadeComprada : null))
          : null,
        estoque_apos: estoqueNovo,
        fator_conversao: fatorHist || null,
        unidade_base: obj.unidade_base || null,
        // validade informada nesta compra (opcional)
        validade: houveEntradaEstoque && meta?.validade_compra ? meta.validade_compra : null
      }
      histPreco.id = await db.historico_precos.add(histPreco)
      const histGravado = await db.historico_precos.get(histPreco.id)
      await anexarOperacao(operacaoDeRegistro('historico_precos', 'historico_preco.registrar', histGravado))
    }
    }, ['produtos', 'historico_precos'])

    const i = produtos.value.findIndex(p => p.uuid === obj.uuid)
    if (i >= 0) {
      produtos.value[i] = obj
      notify('Ingrediente atualizado!')
    } else {
      produtos.value.push(obj)
      notify('Ingrediente salvo!')
    }
    agendarSync()
    return obj
  }

  async function excluirProduto(uuid) {
    if (!uuid) return console.error('Tentativa de excluir produto sem UUID')
    const uso = contarUsoProduto(uuid)
    if (uso.total) failValidation(`Nao foi possivel excluir este ingrediente porque ele ainda esta em uso em ${formatarUso(uso)}.`)
    await apagarRegistro('produtos', uuid, 'insumo.apagar')
    produtos.value = produtos.value.filter(p => p.uuid !== uuid)
    notify('Ingrediente removido!')
    agendarSync()
  }

  // ── CRUD: RECEITAS ────────────────────────
  async function salvarReceita(dados) {
    const obj = clean(dados)
    obj.uuid = obj.uuid || crypto.randomUUID()
    obj.nome = String(obj.nome || '').trim() // Normalizar nome antes de salvar
    obj.categoria = normalizeReceitaCategoria(obj.categoria)
    obj.usar_em_etiquetas = obj.usar_em_etiquetas ?? !Number(obj.eh_intermediaria)

    if (!obj.nome) failValidation('Informe o nome da receita.')
    if (hasDuplicateName(receitas.value, obj.nome, obj.uuid)) failValidation('Ja existe uma receita com esse nome.')
    if (Number(obj.rendimento || 0) <= 0) failValidation('Informe um rendimento maior que zero.')
    if (Number(obj.preco_sugerido || 0) < 0) failValidation('O preco sugerido nao pode ser negativo.')
    if (Number(obj.peso_unitario || 0) < 0) failValidation('O peso por unidade nao pode ser negativo.')

    const ingredientes = Array.isArray(obj.ingredientes) ? obj.ingredientes : []
    if (!ingredientes.length) failValidation('Adicione pelo menos um ingrediente a receita.')

    const temIngredienteInvalido = ingredientes.some(ing => !ing?.id || Number(ing.quantidade || 0) <= 0)
    if (temIngredienteInvalido) failValidation('Revise os ingredientes: cada item precisa ter nome e quantidade maior que zero.')

    const antiga = await db.receitas.get(obj.uuid)
    // C3: trocar a unidade do rendimento (un→g etc.) sem converter muda o
    // custo por unidade de tudo que usa esta receita e o sentido das
    // produções já registradas. Bloqueia com explicação quando há uso.
    if (antiga && antiga.unidade_rendimento && obj.unidade_rendimento
      && antiga.unidade_rendimento !== obj.unidade_rendimento) {
      const uso = contarUsoReceita(obj.uuid)
      if (uso.total > 0) {
        failValidation(`Não dá para trocar o rendimento de "${obj.nome}" de ${antiga.unidade_rendimento} para ${obj.unidade_rendimento}: `
          + `ela já está em uso (${formatarUso(uso)}) e a troca sem converter mudaria o custo de tudo que a usa. `
          + 'Crie uma receita nova na unidade certa se precisar.')
      }
    }
    if (obj.mao_de_obra_fixa === undefined || obj.mao_de_obra_fixa === null) {
      obj.mao_de_obra_fixa = Number(antiga?.mao_de_obra_fixa) || 0
    }
    obj.mao_de_obra_fixa = arredondarCima(obj.mao_de_obra_fixa)
    const precoVendaMudou = Number(antiga?.preco_sugerido || 0) !== Number(obj.preco_sugerido || 0)
    // Mudou algo que o cliente vê (preço, nome, foto, descrição, peso…)?
    // O site fica velho até publicar — marca a pendência global.
    const afetaSite = receitaAfetaSite(antiga, obj)

    await registrarOperacao(null, async () => {
      await db.receitas.put(obj)
      await anexarOperacao(operacaoDeRegistro('receitas', antiga ? 'receita.editar' : 'receita.criar', obj))
      // Registra no histórico de preço de venda toda vez que o preco_sugerido
      // muda (mesma lógica do histórico de custo dos ingredientes) — assim dá
      // pra acompanhar a evolução do preço por data, de onde quer que venha a edição.
      if (precoVendaMudou && Number(obj.preco_sugerido || 0) > 0) {
        const hist = { receita_uuid: obj.uuid, data: new Date().toISOString(), preco: Number(obj.preco_sugerido || 0), origem: 'receitas' }
        hist.id = await db.historico_precos_venda.add(hist)
        const gravado = await db.historico_precos_venda.get(hist.id)
        await anexarOperacao(operacaoDeRegistro('historico_precos_venda', 'historico_preco_venda.registrar', gravado))
      }
    }, ['receitas', 'historico_precos_venda'])
    if (afetaSite) marcarPublicacaoPendente()
    const i = receitas.value.findIndex(r => r.uuid === obj.uuid)
    // O toast lembra de publicar só quando a mudança afeta o site;
    // ajuste interno (custo, validade…) não vira cobrança.
    const lembrete = afetaSite ? ' Lembre de publicar o cardápio para o cliente ver.' : ''
    if (i >= 0) {
      receitas.value[i] = obj
      notify(`Receita atualizada!${lembrete}`, 'success', afetaSite ? 5000 : 3000)
    } else {
      receitas.value.push(obj)
      notify(`Receita criada!${lembrete}`, 'success', afetaSite ? 5000 : 3000)
    }
    agendarSync()
    return obj
  }

  function normalizeReceitaCategoria(categoria) {
    return categoria === 'Nenhuma' ? '' : categoria
  }

  async function excluirReceita(uuid) {
    if (!uuid) return console.error('Tentativa de excluir receita sem UUID')
    const uso = contarUsoReceita(uuid)
    if (uso.total) failValidation(`Nao foi possivel excluir esta receita porque ela ainda esta em uso em ${formatarUso(uso)}.`)
    const antiga = receitas.value.find(r => r.uuid === uuid)
    await apagarRegistro('receitas', uuid, 'receita.apagar')
    // Item excluído continua no site até publicar.
    if (receitaAfetaSite(antiga, null)) marcarPublicacaoPendente()
    receitas.value = receitas.value.filter(r => r.uuid !== uuid)
    notify('Receita removida!')
    agendarSync()
  }

  // ── PRODUÇÃO ──────────────────────────────
  async function registrarProducao(dados) {
    const obj = clean(dados)
    obj.uuid = obj.uuid || crypto.randomUUID()
    obj.data_producao = obj.data_producao || new Date().toISOString()
    obj.data_inicio = obj.data_inicio || null
    obj.data_fim = obj.data_fim || null
    // O campo ingredientes_snapshot deve vir preenchido da View
    try {
      await gravarRegistro('producoes', obj, 'producao.registrar')
      producoes.value.unshift(obj) // Adiciona reativamente para atualização imediata
      agendarSync()
    } catch (error) {
      console.error('Erro ao salvar produção no IndexedDB:', obj, error)
      throw new Error(`Falha ao salvar produção: ${error.message}`) // Re-lança para ser pego pelo registrarLoteProducao
    }
    return obj
  }

  async function atualizarLoteProducao(dataProducaoOriginal, novosDados) {
    const novaData = novosDados?.data_producao_nova || dataProducaoOriginal
    let atualizados = []
    try {
      await db.transaction('rw', db.producoes, db.config, db.fila_operacoes, db.meta_sync, async () => {
        const itensLote = await db.producoes.where('data_producao').equals(dataProducaoOriginal).toArray()
        if (!itensLote.length) return
        // C6: mudar a data NÃO recalcula custo/preço snapshot com preços de
        // hoje — o histórico do lote continua o que era. Só a data muda.
        atualizados = itensLote.map(item => clean({ ...item, data_producao: novaData }))
        await db.producoes.bulkPut(atualizados)
        for (const item of atualizados) {
          await anexarOperacao(operacaoDeRegistro('producoes', 'producao.corrigir', item))
        }
        // O déficit é guardado por lote (data): acompanha a mudança de data.
        if (novaData !== dataProducaoOriginal) {
          const row = await db.config.get('estoque_deficit_lotes')
          const porLote = (row?.valor && typeof row.valor === 'object') ? row.valor : {}
          if (porLote[dataProducaoOriginal]) {
            const destino = porLote[novaData] || {}
            for (const [id, qtd] of Object.entries(porLote[dataProducaoOriginal])) {
              destino[id] = (Number(destino[id]) || 0) + (Number(qtd) || 0)
            }
            porLote[novaData] = destino
            delete porLote[dataProducaoOriginal]
            await db.config.put({ chave: 'estoque_deficit_lotes', valor: porLote })
          }
        }
      })
      if (!atualizados.length) return
      await carregarProducoes(0)
      notify('Lote atualizado com sucesso!')
      agendarSync()
    } catch (error) {
      console.error('Erro ao atualizar lote:', error)
      notify('Falha ao salvar no banco de dados.', 'error')
    }
  }

  async function atualizarPedidosDoLote(dataProducao, concluir) {
    const data = String(dataProducao || '')
    // Concluir só vale para o lote criado pelos pedidos; estornar vale também para o lote que
    // a Cozinha ligou aos pedidos (producaoData guarda a data desse lote).
    if (!data || (concluir && !ehLotePedido(data))) return 0
    const dataEntrega = concluir ? entregaDoLote(data) : null
    const pedidos = await listarPedidosCardapio()
    const relacionados = pedidos.filter(p => concluir
      ? p.status === 'agendado' && p.agendadoPara === dataEntrega
      : p.producaoData === data)
    if (!relacionados.length) return 0

    const agora = new Date().toISOString()
    const atualizados = relacionados.map(p => ({
      ...p,
      status: concluir ? 'pronto' : (p.status === 'pronto' ? 'agendado' : p.status),
      producaoData: concluir ? data : null,
      prontoEm: concluir ? (p.prontoEm || agora) : null
    }))
    await gravarRegistros('cardapio_pedidos', atualizados, concluir ? 'pedido.pronto' : 'pedido.corrigir')
    for (const pedido of atualizados) {
      if (pedido.origem !== 'site') continue
      await atualizarPedidoNoServidor(pedido.uuid, pedido.status, {
        agendadoPara: pedido.agendadoPara || null,
        horaAgendada: pedido.horaAgendada || null,
        entregueEm: pedido.entregueEm || null,
        canceladoEm: pedido.canceladoEm || null,
        producaoData: pedido.producaoData
      })
    }
    agendarSync()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('pedidos:atualizados'))
    if (concluir) {
      const aviso = atualizados.length === 1 ? '1 pedido pronto' : `${atualizados.length} pedidos prontos`
      // depois do aviso de "lote registrado", para não ser encoberto por ele
      setTimeout(() => notify(`${aviso}. Veja em Pedidos, filtro Prontos.`), 2500)
    }
    return atualizados.length
  }

  // Marca pedidos como prontos depois de uma produção feita fora do lote dos pedidos (Cozinha).
  // Guarda a data desse lote em producaoData: estornar o lote devolve os pedidos para "Agendado".
  async function marcarPedidosComoProntos(uuids, producaoData = null) {
    const alvo = new Set(uuids || [])
    const pedidos = (await listarPedidosCardapio()).filter(p => alvo.has(p.uuid) && p.status !== 'cancelado' && p.status !== 'entregue')
    if (!pedidos.length) return 0
    const agora = new Date().toISOString()
    const atualizados = pedidos.map(p => ({ ...p, status: 'pronto', prontoEm: p.prontoEm || agora, producaoData: producaoData || p.producaoData || null }))
    await gravarRegistros('cardapio_pedidos', atualizados, 'pedido.pronto')
    for (const pedido of atualizados) {
      if (pedido.origem !== 'site') continue
      await atualizarPedidoNoServidor(pedido.uuid, 'pronto', {
        agendadoPara: pedido.agendadoPara || null,
        horaAgendada: pedido.horaAgendada || null,
        entregueEm: pedido.entregueEm || null,
        canceladoEm: pedido.canceladoEm || null,
        producaoData: pedido.producaoData
      })
    }
    agendarSync()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('pedidos:atualizados'))
    return atualizados.length
  }

  // Lote a produzir excluído: os pedidos daquela entrega ficam sem data (não são cancelados)
  async function desagendarPedidos(dataEntrega) {
    const pedidos = (await listarPedidosCardapio()).filter(p => p.status === 'agendado' && p.agendadoPara === dataEntrega)
    const soltos = pedidos.map(p => ({ ...p, status: 'pendente', agendadoPara: null, horaAgendada: null }))
    await gravarRegistros('cardapio_pedidos', soltos, 'pedido.corrigir')
    for (const p of soltos) if (p.origem === 'site') await atualizarPedidoNoServidor(p.uuid, 'pendente')
    agendarSync()
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('pedidos:atualizados'))
  }

  // Conclui um lote a produzir direto pela lista: baixa os insumos e libera os pedidos.
  // C4/C17: produção + baixa + déficit numa transação só (fechar o app no meio
  // não deixa meio caminho), conclusão idempotente por lote e snapshot de
  // custo/preço recalculado AO CONCLUIR (não o do dia de agendar).
  async function concluirLoteAgendado(dataProducao) {
    let resultado = null
    await _transacaoEstoque([db.producoes, db.produtos, db.config], async () => {
      const todos = await db.producoes.where('data_producao').equals(dataProducao).toArray()
      const itens = todos.filter(p => p.agendado)
      if (!itens.length) {
        // Já concluído com baixa (ex.: segundo toque): não baixa de novo.
        resultado = todos.length && todos.every(p => p.estoque_baixado === true) ? 'ja-concluido' : null
        return
      }
      const uso = {}
      const feitos = itens.map(p => {
        const r = receitas.value.find(x => x.uuid === p.receita_id)
        const qtd = Number(p.quantidade_produzida || p.quantidade || 0)
        const fator = qtd / (Number(p.rendimento_base) || Number(r?.rendimento) || 1)
        expandirIngredientes(p.ingredientes_snapshot || r?.ingredientes || [], fator, uso)
        return clean({
          ...p, agendado: false, estoque_baixado: true,
          ...(r && qtd > 0 ? {
            custo_unitario_snapshot: getCustoProducaoReceita(r, qtd) / qtd,
            preco_unitario_snapshot: r.preco_sugerido || 0,
            custo_snapshot_version: 2,
          } : {}),
        })
      })
      const chave = chaveBaixaDe(feitos)
      const baixas = await _lerConfigTx('estoque_baixas', {})
      if (!baixas[chave]) {
        await _aplicarUsoTx(Object.values(uso), { lote: dataProducao, sinal: -1 })
        baixas[chave] = { lote: dataProducao, data: new Date().toISOString() }
        await _gravarConfigTx('estoque_baixas', _podarBaixas(baixas))
      }
      await db.producoes.bulkPut(feitos)
      for (const item of feitos) {
        await anexarOperacao(operacaoDeRegistro('producoes', 'producao.concluir', item))
      }
      resultado = feitos
    })
    if (!resultado) return false
    await carregarProducoes(0)
    // C17: faltando item sem receita, concluir a produção dos demais NÃO
    // marca os pedidos como prontos — falta produto no pedido.
    const semReceita = [...new Set(producoes.value
      .filter(p => p.data_producao === dataProducao)
      .flatMap(p => p.sem_receita || []))]
    if (semReceita.length) {
      notify(`Produção concluída, mas falta item sem receita (${semReceita.join(', ')}): os pedidos não foram marcados como prontos.`, 'warning', 6000)
    } else {
      await atualizarPedidosDoLote(dataProducao, true)
    }
    agendarSync()
    return true
  }

  // Move um lote agendado para o histórico sem alterar o estoque. Útil para
  // regularizar agendamentos antigos que já foram produzidos fora do fluxo.
  async function marcarLoteProducaoConcluido(dataProducao) {
    const itensLote = producoes.value.filter(p => p.data_producao === dataProducao && p.agendado)
    if (itensLote.length) {
      const atualizados = itensLote.map(item => clean({ ...item, agendado: false, estoque_baixado: false }))
      await gravarRegistros('producoes', atualizados, 'producao.concluir')
      const atualizadosPorId = new Map(atualizados.map(item => [item.uuid, item]))
      producoes.value = producoes.value.map(item => atualizadosPorId.get(item.uuid) || item)
      agendarSync()
    }
    const pedidosAtualizados = await atualizarPedidosDoLote(dataProducao, true)
    return itensLote.length > 0 || pedidosAtualizados > 0
  }

  async function marcarLoteProducaoPendente(dataProducao) {
    const itensLote = producoes.value.filter(p => p.data_producao === dataProducao && !p.agendado)
    if (!itensLote.length) return false
    if (ehLotePedido(dataProducao) || itensLote.some(p => p.estoque_baixado !== false)) return false

    const atualizados = itensLote.map(item => clean({ ...item, agendado: true }))
    await gravarRegistros('producoes', atualizados, 'producao.corrigir')
    const atualizadosPorId = new Map(atualizados.map(item => [item.uuid, item]))
    producoes.value = producoes.value.map(item => atualizadosPorId.get(item.uuid) || item)
    agendarSync()
    return true
  }

  async function atualizarPresenteProducao(uuid, presente) {
    const item = producoes.value.find(p => p.uuid === uuid)
    if (!item) return false

    const atualizado = clean({
      ...item,
      presente,
      gerar_financeiro: !presente,
      origem: presente ? (item.origem || 'bete') : (item.origem === 'bete' ? undefined : item.origem)
    })
    await gravarRegistro('producoes', atualizado, 'producao.corrigir')
    const idx = producoes.value.findIndex(p => p.uuid === uuid)
    if (idx !== -1) producoes.value.splice(idx, 1, atualizado)
    agendarSync()
    return true
  }

  async function salvarInfoLote(dataProducao, info) {
    const itens = producoes.value.filter(p => p.data_producao === dataProducao)
    if (!itens.length) return
    await gravarRegistros('producoes', itens.map(p => clean({ ...p, ...info })), 'producao.corrigir')
    await carregarProducoes(0)
    agendarSync()
  }

  // Grava o lote inteiro ou nada (antes: item a item, falha no meio deixava
  // lote parcial e a baixa rodava mesmo assim — C4).
  async function registrarLoteProducao(itens) {
    const gravados = (itens || []).map(item => clean({ ...item, uuid: item.uuid || crypto.randomUUID() }))
    if (gravados.length) await gravarRegistros('producoes', gravados, 'producao.registrar')
    await carregarProducoes(0)
    agendarSync()
    return gravados
  }

  /**
   * Registra um lote da Cozinha e baixa o estoque na MESMA transação.
   * Com `loteAnterior` (edição), devolve o estoque do lote antigo e baixa o
   * novo atomicamente — sem janela em que o lote some se algo falhar.
   * Idempotente pelos uuids dos itens: repetir a chamada não baixa 2×.
   * `baixar:false` = só agendar/substituir, sem mexer no estoque.
   */
  async function registrarLoteComBaixa(itens, uso, { loteAnterior = null, baixar = true } = {}) {
    const gravados = (itens || []).map(item => clean({ ...item, uuid: item.uuid || crypto.randomUUID() }))
    if (!gravados.length) return gravados
    const chave = chaveBaixaDe(gravados)
    let jaBaixado = false
    await _transacaoEstoque([db.producoes, db.produtos, db.config], async () => {
      const baixas = await _lerConfigTx('estoque_baixas', {})
      if (baixar && baixas[chave]) { jaBaixado = true; return }
      if (loteAnterior) {
        const antigos = await db.producoes.where('data_producao').equals(loteAnterior).toArray()
        const comBaixa = antigos.filter(p => !p.agendado && p.estoque_baixado !== false)
        if (comBaixa.length) {
          await _aplicarUsoTx(usoDosItens(comBaixa), { lote: loteAnterior, sinal: 1 })
        }
        if (antigos.length) {
          await db.producoes.bulkDelete(antigos.map(p => p.uuid))
          for (const item of antigos) {
            await anexarOperacao({ tipo: 'producao.cancelar', entidade: 'producao', entidade_uuid: item.uuid, payload: { registro: item } })
          }
        }
      }
      await db.producoes.bulkPut(gravados)
      for (const item of gravados) {
        await anexarOperacao(operacaoDeRegistro('producoes', 'producao.registrar', item))
      }
      if (baixar) {
        await _aplicarUsoTx(uso || [], { lote: gravados[0].data_producao, sinal: -1 })
        baixas[chave] = { lote: gravados[0].data_producao, data: new Date().toISOString() }
        await _gravarConfigTx('estoque_baixas', _podarBaixas(baixas))
      }
    })
    await carregarProducoes(0)
    agendarSync()
    return jaBaixado ? gravados : gravados
  }

  // Uso de insumos (expandido) de itens de produção já gravados.
  function usoDosItens(itens) {
    const mapa = {}
    for (const p of itens || []) {
      const r = receitas.value.find(x => x.uuid === p.receita_id)
      const rendimentoBase = Number(p.rendimento_base) || Number(r?.rendimento) || 1
      const fator = (Number(p.quantidade_produzida || p.quantidade || 0)) / rendimentoBase
      expandirIngredientes(p.ingredientes_snapshot || r?.ingredientes || [], fator, mapa)
    }
    return Object.values(mapa)
  }

  const chaveBaixaDe = (itens) => 'lote:' + itens.map(p => p.uuid).filter(Boolean).sort().join(',')
  // Registro de baixas já aplicadas (idempotência): guarda as 500 mais recentes.
  function _podarBaixas(baixas) {
    const entradas = Object.entries(baixas)
    if (entradas.length <= 500) return baixas
    entradas.sort((a, b) => String(b[1]?.data || '').localeCompare(String(a[1]?.data || '')))
    return Object.fromEntries(entradas.slice(0, 500))
  }
  async function _lerConfigTx(chave, padrao) {
    const row = await db.config.get(chave)
    return (row?.valor && typeof row.valor === 'object') ? clean(row.valor) : padrao
  }
  async function _gravarConfigTx(chave, valor) {
    // Só chaves derivadas do estoque (déficit/baixas): a operação é a
    // baixa/devolução em _aplicarUsoTx; isto é a projeção dela, sem operação.
    await db.config.put({ chave, valor: clean(valor) })
  }

  async function atualizarLoteFinanceiro(dataProducao, gerarFinanceiro, origem = 'bete') {
    const itens = producoes.value.filter(p => p.data_producao === dataProducao)
    if (!itens.length) return

    for (const item of itens) {
      const atualizado = clean({
        ...item,
        presente: !gerarFinanceiro,
        gerar_financeiro: gerarFinanceiro,
        origem: gerarFinanceiro
          ? (item.origem === 'bete' ? undefined : item.origem)
          : (item.origem || origem)
      })
      await gravarRegistro('producoes', atualizado, 'producao.corrigir')
      const idx = producoes.value.findIndex(p => p.uuid === item.uuid)
      if (idx !== -1) {
        producoes.value.splice(idx, 1, atualizado)
      }
    }
    agendarSync()
    await carregarProducoes(0)
  }


  // Estoque atual arredonda para o mais próximo; o mínimo, para cima (0,4 não pode virar "sem mínimo").
  function quantidadesAjustadas(p) {
    const casas = casasEstoque(p.unidade_base)
    const out = {}
    if (p.estoque_atual) out.estoque_atual = arredondar(p.estoque_atual, casas)
    if (p.estoque_minimo) out.estoque_minimo = arredondarCima(p.estoque_minimo, casas)
    return out
  }

  // Corrige o que já estava gravado com frações. Pode rodar várias vezes sem efeito extra.
  async function corrigirCasasDecimais() {
    const prods = produtos.value
      .map(p => ({ p, novo: quantidadesAjustadas(p) }))
      .filter(({ p, novo }) => Object.keys(novo).some(k => novo[k] !== p[k]))
      .map(({ p, novo }) => clean({ ...p, ...novo }))
    const recs = receitas.value
      .filter(r => r.mao_de_obra_fixa && arredondarCima(r.mao_de_obra_fixa) !== r.mao_de_obra_fixa)
      .map(r => clean({ ...r, mao_de_obra_fixa: arredondarCima(r.mao_de_obra_fixa) }))
    if (prods.length) {
      await gravarRegistros('produtos', prods, 'insumo.corrigir')
      const porId = new Map(prods.map(p => [p.uuid, p]))
      produtos.value = produtos.value.map(p => porId.get(p.uuid) || p)
    }
    if (recs.length) {
      await gravarRegistros('receitas', recs, 'receita.corrigir')
      const porId = new Map(recs.map(r => [r.uuid, r]))
      receitas.value = receitas.value.map(r => porId.get(r.uuid) || r)
    }
    if (prods.length || recs.length) agendarSync()
  }

  /**
   * Aplica um uso de insumos ao estoque DENTRO de uma transação já aberta
   * (produtos+config). sinal -1 = baixa, +1 = devolução. O saldo trava em
   * zero e o que faltar vira déficit DO LOTE (config estoque_deficit_lotes);
   * o déficit antigo global (estoque_deficit) continua valendo como legado e
   * é adotado pelo lote na devolução, para o estorno devolver só o que saiu.
   * Produção nunca trava por falta: aqui só se registra a conta.
   */
  async function _aplicarUsoTx(listaUso, { lote = null, sinal = -1 } = {}) {
    const uso = (listaUso || []).filter(i => i?.id && Number(i.total) > 0)
    if (!uso.length) return []
    const global_ = await _lerConfigTx('estoque_deficit', {})
    const porLote = await _lerConfigTx('estoque_deficit_lotes', {})
    const atualizados = []
    for (const item of uso) {
      const prod = await db.produtos.get(item.id)
      if (!prod) continue
      const casas = casasEstoque(prod.unidade_base)
      const consumo = arredondarCima(Number(item.total) || 0, casas)
      const delta = sinal * consumo
      let deficitLoteAtual = lote ? (Number(porLote[lote]?.[prod.uuid]) || 0) : (Number(global_[prod.uuid]) || 0)
      let deficitOutros = lote
        ? (Number(global_[prod.uuid]) || 0) + Object.entries(porLote)
            .filter(([l]) => l !== lote)
            .reduce((s, [, m]) => s + (Number(m?.[prod.uuid]) || 0), 0)
        : Object.values(porLote).reduce((s, m) => s + (Number(m?.[prod.uuid]) || 0), 0)
      // Devolução de lote antigo: parte do déficit global era deste lote.
      if (lote && delta > 0 && Number(global_[prod.uuid]) > 0) {
        const adotar = Math.min(Number(global_[prod.uuid]), Math.max(0, delta - deficitLoteAtual))
        if (adotar > 0) {
          global_[prod.uuid] = arredondar(Number(global_[prod.uuid]) - adotar, casas)
          if (!global_[prod.uuid]) delete global_[prod.uuid]
          deficitLoteAtual += adotar
          deficitOutros -= adotar
        }
      }
      const { saldo, deficitLote } = aplicarMovimentoEstoque({
        saldo: prod.estoque_atual, deficitLoteAtual, deficitOutros, delta, casas,
      })
      const patch = { estoque_atual: saldo }
      // Zerou na baixa: a validade antiga não pode ressuscitar numa entrada
      // sem compra depois (C14).
      if (delta < 0 && saldo === 0 && prod.validade) patch.validade = null
      await db.produtos.update(prod.uuid, patch)
      await anexarOperacao({
        tipo: delta < 0 ? 'estoque.baixa' : 'estoque.devolucao',
        entidade: 'insumo',
        entidade_uuid: prod.uuid,
        payload: { delta, saldo_apos: saldo, deficit_lote: deficitLote, lote },
      })
      atualizados.push({ ...prod, ...patch })
      if (lote) {
        porLote[lote] = porLote[lote] || {}
        if (deficitLote > 0) porLote[lote][prod.uuid] = deficitLote
        else delete porLote[lote][prod.uuid]
        if (!Object.keys(porLote[lote]).length) delete porLote[lote]
      } else if (deficitLote > 0) {
        global_[prod.uuid] = deficitLote
      } else {
        delete global_[prod.uuid]
      }
    }
    await _gravarConfigTx('estoque_deficit', global_)
    await _gravarConfigTx('estoque_deficit_lotes', porLote)
    _refletirProdutos(atualizados)
    return atualizados
  }

  // Espelha no estado em memória o que a transação gravou — só DEPOIS do
  // commit: durante a transação as linhas ficam na fila; se ela falhar, a
  // fila é descartada e a memória continua igual ao banco.
  let _filaRefletir = []
  function _refletirProdutos(rows) { _filaRefletir.push(...(rows || [])) }
  async function _transacaoEstoque(tabelas, fn) {
    try {
      // Fila/meta entram em toda transação de estoque: produção, baixa e
      // operação gravam juntas ou não gravam.
      const r = await db.transaction('rw', ...tabelas, db.fila_operacoes, db.meta_sync, fn)
      for (const row of _filaRefletir) {
        const atual = produtos.value.find(p => p.uuid === row.uuid)
        if (atual) { atual.estoque_atual = row.estoque_atual; if ('validade' in row) atual.validade = row.validade }
      }
      _filaRefletir = []
      return r
    } catch (e) {
      _filaRefletir = []
      throw e
    }
  }

  /**
   * Baixa de estoque transacional e idempotente (C4). `chave` identifica a
   * baixa (ex.: uuids do lote): repetir com a mesma chave não baixa 2×.
   * Sem chave/lote, mantém o comportamento antigo (déficit global).
   */
  async function baixarEstoqueInsumos(listaUso, { lote = null, chave = null } = {}) {
    let jaBaixado = false
    await _transacaoEstoque([db.produtos, db.config], async () => {
      if (chave) {
        const baixas = await _lerConfigTx('estoque_baixas', {})
        if (baixas[chave]) { jaBaixado = true; return }
        await _aplicarUsoTx(listaUso, { lote, sinal: -1 })
        baixas[chave] = { lote, data: new Date().toISOString() }
        await _gravarConfigTx('estoque_baixas', _podarBaixas(baixas))
      } else {
        await _aplicarUsoTx(listaUso, { lote, sinal: -1 })
      }
    })
    agendarSync()
    return { jaBaixado }
  }

  async function recomporEstoqueInsumos(producao) {
    if (!producao?.ingredientes_snapshot && !producao?.receita_id) return
    await _transacaoEstoque([db.produtos, db.config], async () => {
      await _aplicarUsoTx(usoDosItens([producao]), { lote: producao.data_producao || null, sinal: 1 })
    })
    agendarSync()
  }

  async function retomarLoteNaCozinha(dataProducao) {
    const itens = producoes.value.filter(p => p.data_producao === dataProducao)
    if (!itens.length) return

    // Converte de volta para o formato de modelagem da cozinha
    cozinhaLote.value = itens.map(p => {
      const r = receitas.value.find(rec => rec.uuid === p.receita_id)
      return {
        receita_id: p.receita_id,
        nome: p.nome_receita || p.receita_nome,
        qtd_produzir: p.quantidade_produzida || p.quantidade,
        rendimento_base: r?.rendimento || 1,
        unidade: p.unidade_rendimento,
        peso_unitario: r?.peso_unitario || 0,
        peso_total: (p.quantidade_produzida || p.quantidade) * (r?.peso_unitario || 0),
        eh_intermediaria: p.eh_intermediaria,
        ingredientes: p.ingredientes_snapshot || r?.ingredientes || [],
        presente: p.presente === true || (p.gerar_financeiro === false && p.origem === 'bete'),
        aberto: false
      }
    })
    cozinhaChecklist.value = {}
    loteOriginalEmEdicao.value = dataProducao
    salvarCozinhaLocal()

    notify('Lote carregado em Produzir para edição!')
    setTab('cozinha')
  }

  // Cancela a correção em andamento sem precisar entrar em Produzir.
  // Descarta o rascunho local (cozinhaLote) e destrava o lote em Produções.
  function cancelarEdicaoLote() {
    cozinhaLote.value = []
    cozinhaChecklist.value = {}
    loteOriginalEmEdicao.value = null
    salvarCozinhaLocal()
    notify('Edição cancelada')
  }

  async function estornarProducao(uuid) {
    if (!uuid) return console.error('Tentativa de estornar produção sem UUID')
    let removida = null
    await _transacaoEstoque([db.producoes, db.produtos, db.config], async () => {
      const p = await db.producoes.get(uuid)
      if (!p) return
      removida = p
      if (!p.agendado && p.estoque_baixado !== false) {
        await _aplicarUsoTx(usoDosItens([p]), { lote: p.data_producao || null, sinal: 1 })
      }
      await db.producoes.delete(uuid)
      await anexarOperacao({ tipo: 'producao.cancelar', entidade: 'producao', entidade_uuid: uuid, payload: { registro: p } })
    })
    if (!removida) return
    producoes.value = producoes.value.filter(item => item.uuid !== uuid)
    if (!producoes.value.some(item => item.data_producao === removida.data_producao)) {
      await atualizarPedidosDoLote(removida.data_producao, false)
    }
    notify('Produção estornada e insumos devolvidos ao estoque!')
    agendarSync()
  }

  async function estornarLotePorData(dataProducao) {
    let removidos = []
    await _transacaoEstoque([db.producoes, db.produtos, db.config], async () => {
      const itens = await db.producoes.where('data_producao').equals(dataProducao).toArray()
      if (!itens.length) return
      removidos = itens
      const comBaixa = itens.filter(p => !p.agendado && p.estoque_baixado !== false)
      if (comBaixa.length) {
        await _aplicarUsoTx(usoDosItens(comBaixa), { lote: dataProducao, sinal: 1 })
      }
      await db.producoes.bulkDelete(itens.map(p => p.uuid))
      for (const item of itens) {
        await anexarOperacao({ tipo: 'producao.cancelar', entidade: 'producao', entidade_uuid: item.uuid, payload: { registro: item } })
      }
    })
    if (!removidos.length) return
    const ids = removidos.map(p => p.uuid)
    producoes.value = producoes.value.filter(p => !ids.includes(p.uuid))
    await atualizarPedidosDoLote(dataProducao, false)
    agendarSync()
  }

  /**
   * Edita um item individual de produção (quantidade e/ou nome).
   * C6: a diferença de quantidade ajusta o estoque (delta: produzir mais
   * baixa a diferença, produzir menos devolve) e o snapshot de custo/preço
   * NÃO é recalculado com preços de hoje. Lote agendado/sem baixa não mexe
   * no estoque. Tudo numa transação.
   */
  async function editarItemProducao(uuid, dados) {
    let atualizado = null
    await _transacaoEstoque([db.producoes, db.produtos, db.config], async () => {
      const atual = await db.producoes.get(uuid)
      if (!atual) return
      const qtdNova = dados?.quantidade_produzida ?? atual.quantidade_produzida
      const resto = { ...(dados || {}) }
      delete resto.custo_unitario_snapshot
      delete resto.preco_unitario_snapshot
      delete resto.custo_snapshot_version
      atualizado = clean({ ...atual, ...resto, quantidade_produzida: qtdNova })
      const qtdAntiga = Number(atual.quantidade_produzida || atual.quantidade || 0)
      if (!atual.agendado && atual.estoque_baixado !== false && Number(qtdNova) !== qtdAntiga) {
        const usoAntigo = usoDosItens([atual])
        const usoNovo = usoDosItens([atualizado])
        const porId = new Map()
        for (const i of usoAntigo) porId.set(i.id, { ...i, total: -(Number(i.total) || 0) })
        for (const i of usoNovo) {
          const e = porId.get(i.id) || { ...i, total: 0 }
          e.total += Number(i.total) || 0
          porId.set(i.id, e)
        }
        // delta positivo = consumir mais (baixa); negativo = devolver
        for (const item of porId.values()) {
          if (Math.abs(item.total) < 1e-9) continue
          await _aplicarUsoTx([{ ...item, total: Math.abs(item.total) }], {
            lote: atual.data_producao || null, sinal: item.total > 0 ? -1 : 1,
          })
        }
      }
      await db.producoes.put(atualizado)
      await anexarOperacao(operacaoDeRegistro('producoes', 'producao.corrigir', atualizado))
    })
    if (!atualizado) return
    const idx = producoes.value.findIndex(p => p.uuid === uuid)
    if (idx !== -1) producoes.value.splice(idx, 1, atualizado)
    notify('Item atualizado!')
    agendarSync()
  }

  // ── CONFIG ────────────────────────────────
  function saveCompany(data) {
    company.value = { ...company.value, ...data }
    configSet('company', company.value)
    agendarSync()
  }

  function savePerfis(data) {
    perfis.value = normalizarPerfis(data)
    configSet('perfis_app', perfis.value)
    agendarSync()
  }

  function saveModoListaCompras(modo) {
    modoListaCompras.value = modo === 'estoque' ? 'estoque' : 'lista'
    configSet('modo_lista_compras', modoListaCompras.value)
    agendarSync()
  }

  /** Salva a lista de compras (itens, marcados, valores) local + sync. */
  function salvarListaComprasLocal(lista) {
    listaComprasSalva.value = lista
    configSet('lista_compras_salva', lista)
    agendarSync()
  }

  function saveContasFinanceiras(contas = []) {
    const normalizadas = contas
      .map(normalizarContaFinanceira)
      .filter(conta => conta.nome && conta.banco)
    contasFinanceiras.value = normalizadas
    configSet('contas_financeiras', normalizadas)
    agendarSync()
  }

  // ── CATEGORIAS FINANCEIRAS (edição/lista de lançamentos) ──────
  // OBS: isso só afeta como os lançamentos são rotulados e organizados
  // no app (não tem relação com mes_ref nem com nada usado no relatório
  // fiscal/MEI, que continua fixo por data e mês-calendário).

  /**
   * Cria uma nova categoria ou edita uma existente (passe `nomeOriginal`
   * para editar). Se o nome for alterado, todos os lançamentos que já
   * usavam o nome antigo são atualizados automaticamente para o novo nome
   * — assim nada fica "órfão" ou deixa de aparecer marcado na edição.
   */
  async function salvarCategoriaFinanceiro(dados, nomeOriginal = null) {
    const nova = {
      nome: String(dados.nome || '').trim(),
      natureza: dados.natureza || 'operacional',
      grupo: dados.grupo || 'Negócio',
      icon: dados.icon || 'fa-tag'
    }
    if (!nova.nome) return

    const lista = categoriasFinanceiro.value.slice()
    const idxExistenteMesmoNome = lista.findIndex(c => c.nome === nova.nome && c.nome !== nomeOriginal)
    if (idxExistenteMesmoNome !== -1) {
      notify('Já existe uma categoria com esse nome.', 'error')
      return
    }

    if (nomeOriginal) {
      const idx = lista.findIndex(c => c.nome === nomeOriginal)
      if (idx !== -1) lista[idx] = nova
      else lista.push(nova)
    } else {
      lista.push(nova)
    }
    categoriasFinanceiro.value = lista
    await configSet('categorias_financeiro', lista)

    // Renomeou? Atualiza os lançamentos antigos para o novo nome/natureza,
    // e também as regras aprendidas — senão elas continuam apontando pro
    // nome antigo e param de bater nas próximas importações.
    if (nomeOriginal && nomeOriginal !== nova.nome) {
      remapearRegrasCategoria({ [nomeOriginal]: nova.nome })
      const afetados = financeiro.value.filter(item => item.categoria === nomeOriginal)
      if (afetados.length) {
        const atualizados = afetados.map(item => ({ ...item, categoria: nova.nome, natureza: nova.natureza }))
        await gravarRegistros('financeiro', atualizados, 'financeiro.classificar')
        financeiro.value = await db.financeiro.orderBy('data').reverse().toArray()
        notify(`Categoria renomeada! ${afetados.length} lançamento(s) atualizado(s).`)
      } else {
        notify('Categoria salva!')
      }
    } else {
      notify('Categoria salva!')
    }
    agendarSync()
  }

  /**
   * Remove uma categoria da lista. Lançamentos que já usavam essa
   * categoria NÃO são apagados — passam a usar "Outras Despesas" ou
   * "Outras Receitas" (conforme a natureza), pra continuar visíveis e
   * editáveis.
   */
  async function excluirCategoriaFinanceiro(nome) {
    const cat = categoriasFinanceiro.value.find(c => c.nome === nome)
    if (!cat) return

    categoriasFinanceiro.value = categoriasFinanceiro.value.filter(c => c.nome !== nome)
    await configSet('categorias_financeiro', categoriasFinanceiro.value)

    const substituta = cat.natureza === 'entrada' ? 'Outras Receitas' : 'Outras Despesas'
    const naturezaSubstituta = cat.natureza === 'entrada' ? 'entrada' : 'operacional'
    // Regras aprendidas que apontavam pra esta categoria passam a apontar
    // pra substituta, senão a próxima importação com a mesma descrição cai
    // de novo na classificação automática e pode sair com outro nome ainda.
    remapearRegrasCategoria({ [nome]: substituta })

    const afetados = financeiro.value.filter(item => item.categoria === nome)
    if (afetados.length) {
      const atualizados = afetados.map(item => ({ ...item, categoria: substituta, natureza: naturezaSubstituta }))
      await gravarRegistros('financeiro', atualizados, 'financeiro.classificar')
      financeiro.value = await db.financeiro.orderBy('data').reverse().toArray()
      notify(`Categoria removida. ${afetados.length} lançamento(s) movido(s) para "${substituta}".`)
    } else {
      notify('Categoria removida!')
    }
    agendarSync()
  }

  /** Restaura a lista de categorias para o padrão de fábrica. */
  async function restaurarCategoriasFinanceiroPadrao() {
    // Qualquer regra aprendida que aponte pra uma categoria personalizada
    // que não existe mais no padrão fica órfã — removê-la evita que uma
    // futura importação "acerte" uma categoria sem correspondência na lista.
    const nomesPadrao = new Set(CATEGORIAS_MEI_PADRAO.map(c => c.nome))
    const substituicoes = {}
    for (const nomeAtual of Object.values(regrasCategoriaFinanceiro.value)) {
      if (!nomesPadrao.has(nomeAtual)) substituicoes[nomeAtual] = null
    }
    remapearRegrasCategoria(substituicoes)

    categoriasFinanceiro.value = CATEGORIAS_MEI_PADRAO.map(c => ({ ...c }))
    await configSet('categorias_financeiro', categoriasFinanceiro.value)
    notify('Categorias restauradas para o padrão!')
    agendarSync()
  }

  const {
    getPrecoUnitarioInsumo,
    getProductionIngredients,
    getCustoTotal,
    getCustoProducaoReceita,
    getCustoMaoDeObra,
    expandirIngredientes,
    getLucroInfo,
    getCustoInfo,
    getPesoTotal
  } = criarCustos({ produtos, receitas })

  const {
    resumoFinanceiroPorMes,
    totalRecebidoAnoAtual,
    relatorioMensalMei,
    mediaInsumos3Meses,
    mediaDasMei3Meses,
    sugestaoProvisionamentoMensal,
    sugestaoProvisionamentoSemanal,
    metaSalarioEm,
    reservaGiroEm,
    resumoProducaoPorMes
  } = criarAnalytics({ financeiro, producoes, receitas, company })

  // ── Gerenciamento de avisos da Análise de Receitas (ignorados) ──
  async function getAnaliseIgnorados() {
    try {
      const arr = await configGet('analise_ignorados', [])
      return Array.isArray(arr) ? arr : []
    } catch (e) {
      return []
    }
  }

  async function setAnaliseIgnorados(arr) {
    await configSet('analise_ignorados', Array.isArray(arr) ? arr : [])
  }

  async function ignorarAnalise(chave) {
    if (!chave) return
    const arr = await getAnaliseIgnorados()
    if (!arr.includes(chave)) {
      arr.push(chave)
      await setAnaliseIgnorados(arr)
    }
  }

  async function desfazerIgnorarAnalise(chave) {
    if (!chave) return
    const arr = await getAnaliseIgnorados()
    const novo = arr.filter(x => x !== chave)
    await setAnaliseIgnorados(novo)
  }

  return {
    // UI
    tab, producaoVisao, loading, toast,
    pedidoNavegacao, origemRetorno, navegar, consumirPedidoNavegacao,
    cancelarPedidoNavegacao, limparOrigemRetorno,
    publicacaoCardapioEmAndamento, concluirPublicacaoCardapio,
    publicacaoPendente, marcarPublicacaoPendente, limparPublicacaoPendente,
    setTab, voltar, notify, navDir,

    // Dados
    produtos, receitas, producoes, financeiro, contasFinanceiras,
    // Analise de receitas: gerenciamento de ignorados
    getAnaliseIgnorados, ignorarAnalise, desfazerIgnorarAnalise,

    // Config
    company, logoMarca, perfis, modoListaCompras, saveModoListaCompras, listaComprasSalva, salvarListaComprasLocal, googleDriveAvailable, googleDriveConfigured, saveCompany, savePerfis,
    saveContasFinanceiras,

    // Ações
    init, carregarProducoes, registrarProducao, atualizarLoteProducao, marcarLoteProducaoConcluido, marcarLoteProducaoPendente, atualizarPresenteProducao, atualizarLoteFinanceiro, editarItemProducao,
    registrarLoteProducao, registrarLoteComBaixa, salvarInfoLote, estornarProducao, salvarProduto, excluirProduto, retomarLoteNaCozinha,
    cancelarEdicaoLote, desagendarPedidos, concluirLoteAgendado, marcarPedidosComoProntos,
    salvarReceita, excluirReceita, getCustoTotal, getLucroInfo, getCustoInfo, getPesoTotal,
    baixarEstoqueInsumos, cozinhaLote, cozinhaChecklist, salvarCozinhaLocal,
    hasLocalChanges, recomporEstoqueInsumos, historicoPrecoProduto, estornarLotePorData,
    historicoPrecoVenda, sincronizarPrecoReceita,
    loteOriginalEmEdicao,
    producaoBusca,
    getPrecoUnitarioInsumo, getProductionIngredients,
    getCustoProducaoReceita, getCustoMaoDeObra, expandirIngredientes,
    carregarFinanceiro, importarLancamentosFinanceiros,
    ultimaImportacao, desfazerUltimaImportacao,
    atualizarLancamentoFinanceiro, atualizarLancamentosEmLote,
    limparFinanceiroPorBanco, reclassificarTodosFinanceiro,

    backupGeral, backupGoogleDrive, backupAgora, restaurarGeral, restaurarGoogleDrive,
    alertaBackup, segurancaDados, estadoServidor, resolverSegurancaDados, atualizarStatusBackup, infoBackupDrive, tamanhoDadosBytes, medirTamanhoDados, ultimoSyncTs,
    historicoDrive, carregandoHistoricoDrive, carregarHistoricoDrive, restaurarGoogleDriveVersao,
    snapshotsSeguranca, carregarSnapshotsSeguranca, restaurarSnapshotSeguranca, descartarSnapshotSeguranca,
    resolverConflitoSync, dadosVersao, recarregarAposSyncServidor, salvarBackupLocalAgora,
    bancoVazio, recuperandoDados, suportaPastaBackupLocal,
    recuperarDeGoogleDrive, recuperarDaPastaLocal, recuperarDeArquivoLocal,
    conectarGoogleDrive, desconectarGoogleDrive, contaGoogle, carregarContaGoogle,
    syncStatus, iniciarSync, syncImediato, agendarSync, verificarDriveMudou,

    // Analytics e Resumos
    resumoFinanceiroPorMes, totalRecebidoAnoAtual, relatorioMensalMei,
    resumoProducaoPorMes,
    mediaInsumos3Meses, mediaDasMei3Meses,
    sugestaoProvisionamentoMensal, sugestaoProvisionamentoSemanal,
    metaSalarioEm, reservaGiroEm,

    // Helpers e Constantes
    getContaFinanceiraById, getContasFinanceirasPorBanco,
    categoriasFinanceiro, salvarCategoriaFinanceiro, excluirCategoriaFinanceiro, restaurarCategoriasFinanceiroPadrao,
    regrasCategoriaFinanceiro,
    regrasDescricaoFinanceiro
  }
})
