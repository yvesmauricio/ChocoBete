// Notificação de fila desatualizada: o cardápio atualizava quando a
// internet voltava, mas Dados e backup seguia exibindo "1 operação na
// fila" — o cartão tinha cópia local do estado, relida só ao abrir ou
// sincronizar na mão. Agora a fila tem UMA fonte reativa
// (store.estadoServidor) e toda superfície lê dela: Painel, Mais,
// Ajustes/Dados e backup e Bete atualizam ao zerar, sem reabrir tela.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
const store = ler('src/store.js')
const app = ler('src/App.vue')
const cartao = ler('src/components/SyncServidorPiloto.vue')
const conflitos = ler('src/components/ConflitosSync.vue')

test('store: hasLocalChanges deriva da fila única, sem booleano paralelo', () => {
  assert.match(store, /const hasLocalChanges = computed\(\(\) =>\s+\(estadoServidor\.value\?\.pendentes \|\| 0\) > 0/)
  assert.doesNotMatch(store, /hasLocalChanges\.value =/)
  assert.doesNotMatch(store, /const hasLocalChanges = ref/)
  // marca persistida acompanha a fila real: zerou, apaga
  assert.match(store, /configSet\('sync_pending', piloto\.pendentes > 0/)
})

test('store: leitura antiga concorrente não ressuscita a fila zerada', () => {
  assert.match(store, /const leitura = \+\+_leituraEstadoServidor/)
  assert.match(store, /if \(leitura !== _leituraEstadoServidor\) return estadoServidor\.value/)
})

test('store: sync publica estado no início, no sucesso e no erro', () => {
  const trecho = store.slice(
    store.indexOf('async function _sincronizarServidor'),
    store.indexOf('function agendarPublicacaoAutomatica'))
  // início (vale também pros ramos sem login/offline)
  assert.match(trecho, /const estado = await atualizarEstadoServidor\(\)/)
  // sucesso relê tudo antes de decidir publicação automática
  assert.match(trecho, /const resumo = await sincronizarServidorSePiloto\(\)\s+await atualizarStatusBackup\(\)/)
  // erro pode ter confirmado parte da fila: relê antes de avisar
  assert.match(trecho, /catch \(e\) \{[\s\S]*?await atualizarEstadoServidor\(\)\s+syncStatus\.value = 'error'/)
  // sobrou fila (operação nova durante o sync): outra rodada sozinha
  assert.match(trecho, /if \(\(estadoServidor\.value\?\.pendentes \|\| 0\) > 0\) agendarRetrySync\(\)/)
})

test('store: edição agenda sync e já relê a contagem da fila', () => {
  const trecho = store.slice(
    store.indexOf('function agendarSync()'),
    store.indexOf('// ── Backup automático em pasta local'))
  assert.match(trecho, /atualizarEstadoServidor\(\)/)
})

test('cartão Dados e backup: sem cópia local, lê e sincroniza pela store', () => {
  assert.match(cartao, /const estado = computed\(\(\) =>\s+s\.estadoServidor/)
  assert.doesNotMatch(cartao, /const estado = ref/)
  assert.doesNotMatch(cartao, /estadoPilotoSync|sincronizarServidorSePiloto/)
  assert.match(cartao, /await s\.syncImediato\(\)/)
  assert.match(cartao, /await s\.atualizarEstadoServidor\(\)/)
  // a contagem exibida continua sendo a da fonte única
  assert.match(cartao, /\{\{ estado\.pendentes \}\} operação\(ões\) na fila/)
})

test('conflitos: visibilidade e contagem da fonte única, sync pela store', () => {
  assert.match(conflitos, /const totalPendentes = computed\(\(\) => s\.estadoServidor\?\.conflitos \|\| 0\)/)
  assert.match(conflitos, /s\.estadoServidor\?\.papel === 'admin'/)
  assert.doesNotMatch(conflitos, /estadoPilotoSync|sincronizarServidorSePiloto/)
  assert.doesNotMatch(conflitos, /totalPendentes\.value =/)
  assert.match(conflitos, /await s\.syncImediato\(\)/)
})

test('App: abertura sincroniza pela store, nunca direto no serviço', () => {
  assert.doesNotMatch(app, /sincronizarServidorSePiloto/)
  assert.match(app, /const sincronizarPiloto = \(\) => \{ s\.iniciarSync\(\)/)
})

test('superfícies leem a fonte única: Painel, Mais, Ajustes e Bete', () => {
  // Painel (cabeçalho discreto de sync)
  const cabecalho = ler('src/components/CabecalhoAcoes.vue')
  assert.match(cabecalho, /s\.hasLocalChanges/)
  assert.match(cabecalho, /s\.estadoServidor\?\.logado/)
  // Mais (badge da gaveta via alertaBackup, que deriva do estadoServidor)
  assert.match(ler('src/components/AppNav.vue'), /!!s\.alertaBackup/)
  assert.match(store, /servidor: estadoServidor\.value/)
  // Ajustes/Dados e backup (resumo + cartão + conflitos)
  const ajustes = ler('src/views/TabAjustes.vue')
  assert.match(ajustes, /s\.segurancaDados\.titulo/)
  assert.match(ajustes, /<SyncServidorPiloto permitir-criar-usuarios \/>/)
  assert.match(ajustes, /<ConflitosSync/)
  // Bete (Caderneta + folha do aparelho, com o mesmo cartão)
  const caderneta = ler('src/views/TabCaderneta.vue')
  assert.match(caderneta, /s\.hasLocalChanges/)
  assert.match(caderneta, /s\.alertaBackup\.msg/)
  const folha = ler('src/components/AparelhoSheet.vue')
  assert.match(folha, /s\.estadoServidor\?\.logado/)
  assert.match(folha, /<SyncServidorPiloto \/>/)
})

test('só a store fala com o serviço de sync (leitura e envio)', () => {
  for (const caminho of [
    'src/App.vue',
    'src/components/SyncServidorPiloto.vue',
    'src/components/ConflitosSync.vue',
    'src/store/backup.js',
  ]) {
    assert.doesNotMatch(ler(caminho), /estadoPilotoSync|sincronizarServidorSePiloto/, caminho)
  }
})
