// Gerenciador de cópias no Drive (modo avançado): listar/excluir arquivos
// da área oculta de uma conta sem baixar, mesclar ou sincronizar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  tipoCopiaDrive, rotuloTipoCopiaDrive, normalizarCopiaDrive,
  ordenarCopiasDrive, resumoCopiasDrive,
  mensagemExcluirCopiaDrive, mensagemExcluirTodasCopiasDrive,
} from '../src/modules/copiasDrive.js'

test('cópias Drive: tipo pelo nome (principal, histórico, outro)', () => {
  assert.equal(tipoCopiaDrive('ChocoBete-backup.json'), 'principal')
  assert.equal(tipoCopiaDrive('ChocoBete-backup-hist-2027-01-01T02-00-00-000Z.json'), 'historico')
  assert.equal(tipoCopiaDrive('qualquer.json'), 'outro')
  assert.equal(rotuloTipoCopiaDrive('principal'), 'Cópia principal')
  assert.equal(rotuloTipoCopiaDrive('historico'), 'Versão anterior')
})

test('cópias Drive: normaliza nome/data/tamanho e descarta sem id', () => {
  const copia = normalizarCopiaDrive({
    id: 'abc', name: 'ChocoBete-backup.json',
    modifiedTime: '2027-01-01T05:00:00.000Z', size: '4194304',
    appProperties: { pin: '1' },
  })
  assert.equal(copia.tipo, 'principal')
  assert.equal(copia.size, 4194304)
  assert.equal(copia.fixada, true)
  assert.equal(copia.modifiedTime.toISOString(), '2027-01-01T05:00:00.000Z')
  assert.equal(normalizarCopiaDrive({ name: 'x.json' }), null)
  assert.equal(normalizarCopiaDrive(null), null)
  const semData = normalizarCopiaDrive({ id: 'y', name: 'x.json', modifiedTime: 'lixo' })
  assert.equal(semData.modifiedTime, null)
  assert.equal(semData.size, 0)
})

test('cópias Drive: ordena da mais nova pra mais antiga, sem data por último', () => {
  const lista = [
    normalizarCopiaDrive({ id: '1', name: 'a.json', modifiedTime: '2026-12-01T00:00:00Z' }),
    normalizarCopiaDrive({ id: '2', name: 'b.json' }),
    normalizarCopiaDrive({ id: '3', name: 'c.json', modifiedTime: '2027-01-01T00:00:00Z' }),
  ]
  assert.deepEqual(ordenarCopiasDrive(lista).map(c => c.id), ['3', '1', '2'])
  assert.deepEqual(lista.map(c => c.id), ['1', '2', '3'], 'não altera a original')
})

test('cópias Drive: resumo conta total, tamanho e tipos', () => {
  const copias = [
    normalizarCopiaDrive({ id: '1', name: 'ChocoBete-backup.json', size: '100' }),
    normalizarCopiaDrive({ id: '2', name: 'ChocoBete-backup-hist-2027-01-01.json', size: '50' }),
    normalizarCopiaDrive({ id: '3', name: 'outro.json', size: '25' }),
  ]
  assert.deepEqual(resumoCopiasDrive(copias),
    { total: 3, tamanhoTotal: 175, principais: 1, historicos: 1 })
  assert.deepEqual(resumoCopiasDrive([]),
    { total: 0, tamanhoTotal: 0, principais: 0, historicos: 0 })
})

test('cópias Drive: confirmações mostram a conta e que nada mais muda', () => {
  const conta = { nome: 'Conta Errada', email: 'errada@exemplo.com' }
  const uma = mensagemExcluirCopiaDrive({
    conta,
    copia: { nome: 'ChocoBete-backup.json' },
    tamanhoTxt: '4,0 MB',
  })
  assert.match(uma, /Conta Google: errada@exemplo\.com/)
  assert.match(uma, /ChocoBete-backup\.json/)
  assert.match(uma, /dados deste aparelho e do servidor não mudam/)
  assert.match(uma, /Não dá para desfazer/)

  const todas = mensagemExcluirTodasCopiasDrive({ conta, total: 9, tamanhoTxt: '36 MB' })
  assert.match(todas, /Conta Google: errada@exemplo\.com/)
  assert.match(todas, /TODAS as 9 cópia\(s\)/)
  assert.match(todas, /nenhuma cópia é baixada ou mesclada/)
})

test('cópias Drive: sessão do gerenciador é isolada da conexão normal', () => {
  const servico = readFileSync(new URL('../src/services/googleDriveBackup.js', import.meta.url), 'utf8')
  const trecho = servico.slice(servico.indexOf('Gerenciador de cópias'))
  assert.ok(trecho.length > 0, 'seção do gerenciador existe')
  // Não pode tocar no estado da conexão normal: nada de marcar conectado,
  // gravar token/conta/última conta nem disparar sync.
  assert.doesNotMatch(trecho, /setConnected\(|saveTokenCache\(|registrarUltimaContaGoogle\(|aoObterToken\(|localStorage\.setItem/)
  // Escolhe a conta sempre e usa só o escopo mínimo da área do app.
  assert.match(trecho, /prompt: 'select_account'/)
  assert.match(trecho, /scope: DRIVE_SCOPE/)
  assert.match(servico, /DRIVE_SCOPE = 'https:\/\/www\.googleapis\.com\/auth\/drive\.appdata'/)
  // Lista só metadados da área oculta (sem alt=media = sem baixar conteúdo).
  assert.match(trecho, /spaces', 'appDataFolder'/)
  assert.doesNotMatch(trecho, /alt=media/)
})

test('cópias Drive: cartão fica no modo avançado dos Ajustes', () => {
  const ajustes = readFileSync(new URL('../src/views/TabAjustes.vue', import.meta.url), 'utf8')
  const avancado = ajustes.indexOf('Modo avançado do dono')
  const cartao = ajustes.indexOf('<GerenciarCopiasDrive />')
  assert.ok(avancado > -1 && cartao > avancado, 'gerenciador dentro do modo avançado')
  const componente = readFileSync(new URL('../src/components/GerenciarCopiasDrive.vue', import.meta.url), 'utf8')
  assert.match(componente, /Gerenciar cópias no Google Drive/)
  assert.match(componente, /sem baixar nem sincronizar/)
  assert.match(componente, /Excluir todas as cópias dessa conta/)
})
