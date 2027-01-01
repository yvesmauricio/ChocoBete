// Edição offline -> internet volta: fila sincroniza sozinha (retry +
// gatilhos) e a publicação pendente do cardápio acontece após o sync,
// sem voltar na edição e tocar em Publicar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { atrasoRetrySync, devePublicarAutomatico } from '../src/modules/retrySync.js'

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
const store = ler('src/store.js')
const app = ler('src/App.vue')
const syncServidor = ler('src/services/syncServidor.js')
const publicar = ler('src/services/publicarCardapio.js')
const tabCardapio = ler('src/views/TabCardapio.vue')

test('retry do sync: espera crescente com teto', () => {
  assert.equal(atrasoRetrySync(1), 3_000)
  assert.ok(atrasoRetrySync(2) > atrasoRetrySync(1))
  assert.ok(atrasoRetrySync(3) > atrasoRetrySync(2))
  assert.equal(atrasoRetrySync(99), 60_000)
  assert.equal(atrasoRetrySync(0), 3_000)
})

test('publicação automática: só pendente, online, fora de cooldown', () => {
  assert.equal(devePublicarAutomatico({ pendente: true, online: true }), true)
  assert.equal(devePublicarAutomatico({ pendente: false, online: true }), false)
  assert.equal(devePublicarAutomatico({ pendente: true, online: false }), false)
  assert.equal(devePublicarAutomatico({ pendente: true, online: true, emAndamento: true }), false)
  assert.equal(devePublicarAutomatico({
    pendente: true, online: true, agora: 1_000, proximaTentativaEm: 2_000,
  }), false)
  assert.equal(devePublicarAutomatico({
    pendente: true, online: true, agora: 3_000, proximaTentativaEm: 2_000,
  }), true)
})

test('fetch do sync tem timeout: tentativa offline não trava as seguintes', () => {
  assert.match(syncServidor, /TIMEOUT_FETCH_MS = 20_000/)
  assert.match(syncServidor, /new AbortController\(\)/)
  assert.match(syncServidor, /erro\.timeout = true/)
})

test('store: falha/offline agenda retry; sucesso limpa e publica pendente', () => {
  assert.match(store, /function agendarRetrySync\(\)/)
  assert.match(store, /atrasoRetrySync\(_tentativasSync\)/)
  // offline com fila/pendência e erro de sync tentam de novo sozinhos
  assert.match(store, /estado\.pendentes > 0 \|\| publicacaoPendente\.value\) agendarRetrySync\(\)/)
  // erro relê a fila (parte pode ter confirmado) antes de avisar/retry
  assert.match(store, /catch \(e\) \{[\s\S]*?await atualizarEstadoServidor\(\)\s+syncStatus\.value = 'error'\s+agendarRetrySync\(\)/)
  // sucesso com fila zerada agenda a publicação automática
  assert.match(store, /resumo\?\.ignorado \|\| estadoServidor\.value\?\.pendentes === 0\) \{\s+agendarPublicacaoAutomatica\(\)/)
  assert.match(store, /limparRetrySync\(\)/)
})

test('publicação automática: sem chave/número não avisa; falha entra em cooldown', () => {
  const trecho = store.slice(store.indexOf('async function publicarPendenteAutomatico'))
  assert.match(trecho, /devePublicarAutomatico\(\{/)
  assert.match(trecho, /if \(!numero \|\| !d1Configurado\(cfgD1\)\) return false/)
  assert.match(trecho, /_proximaTentativaPublicacao = Date\.now\(\) \+ ATRASO_RETRY_PUBLICACAO_MS/)
  assert.match(trecho, /limparPublicacaoPendente\(\)/)
  // serviço compartilhado, carregado sob demanda (fora do bundle inicial)
  assert.match(trecho, /import\('\.\/services\/publicarCardapio\.js'\)/)
})

test('gatilhos: online, foco, pageshow, visibilidade e timer em todo perfil', () => {
  assert.match(app, /window\.addEventListener\('online', onOnline\)/)
  assert.match(app, /window\.addEventListener\('focus', onFoco\)/)
  assert.match(app, /window\.addEventListener\('pageshow', onPageShow\)/)
  assert.match(app, /window\.removeEventListener\('focus', onFoco\)/)
  assert.match(app, /window\.removeEventListener\('pageshow', onPageShow\)/)
  // voltar ao app com fila/pendência sincroniza em qualquer perfil
  assert.match(app, /if \(s\.hasLocalChanges \|\| s\.publicacaoPendente\) \{\s+await s\.syncImediato\(\)/)
  assert.match(app, /tipo === 'consulta'\) s\.verificarServidorMudou/)
})

test('publicação é serviço único: tela e automático usam o mesmo caminho', () => {
  assert.match(publicar, /export async function publicarTodosCardapios/)
  assert.match(publicar, /export async function publicarUmCardapio/)
  assert.match(tabCardapio, /publicarTodosCardapiosServico\(\{/)
  // lógica de publicar não mora mais duplicada na tela
  assert.doesNotMatch(tabCardapio, /async function dadosParaPublicar/)
  assert.doesNotMatch(tabCardapio, /async function publicarUmCardapio/)
  // pendência persistida continua sendo a fonte da verdade do aviso
  assert.match(store, /configSet\('publicacao_pendente', true\)/)
  assert.match(store, /configGet\('publicacao_pendente', false\)/)
})
