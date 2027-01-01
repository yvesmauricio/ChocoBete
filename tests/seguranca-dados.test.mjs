// Servidor é a proteção principal: Drive desconectado não alarma com
// piloto sincronizado; aviso só com risco real.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { avaliarSegurancaDados, calcularAlertaBackup } from '../src/modules/alertaBackup.js'

const AGORA = Date.parse('2027-01-15T12:00:00Z')
const diasAtras = (d) => new Date(AGORA - d * 86_400_000).toISOString()
const servidorOk = { logado: true, pendentes: 0, conflitos: 0, ultimoSyncEm: diasAtras(0.1) }
const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

test('Drive desconectado + servidor sincronizado: sem alarme', () => {
  const e = avaliarSegurancaDados({ temDados: true, servidor: servidorOk, backupManualTs: diasAtras(10), agora: AGORA })
  assert.equal(e.nivel, 'ok')
  assert.match(e.titulo, /servidor/)
  assert.equal(calcularAlertaBackup({ temDados: true, servidor: servidorOk, backupManualTs: diasAtras(10), agora: AGORA }), null)
})

test('fila recente é uso offline normal; fila antiga avisa', () => {
  const recente = { ...servidorOk, pendentes: 3, filaMaisAntigaEm: diasAtras(0.2) }
  assert.equal(avaliarSegurancaDados({ temDados: true, servidor: recente, agora: AGORA }).nivel, 'ok')
  const antiga = { ...servidorOk, pendentes: 3, filaMaisAntigaEm: diasAtras(3) }
  const e = avaliarSegurancaDados({ temDados: true, servidor: antiga, agora: AGORA })
  assert.equal(e.nivel, 'aviso'); assert.equal(e.acao, 'servidor')
})

test('conflito e muito tempo sem sync avisam; cópia de reserva é mensal', () => {
  assert.match(avaliarSegurancaDados({ temDados: true, servidor: { ...servidorOk, conflitos: 1 }, agora: AGORA }).titulo, /conflito/)
  assert.match(avaliarSegurancaDados({ temDados: true, servidor: { ...servidorOk, ultimoSyncEm: diasAtras(20) }, agora: AGORA }).titulo, /não sincroniza/)
  const copia = avaliarSegurancaDados({ temDados: true, servidor: servidorOk, backupManualTs: diasAtras(45), agora: AGORA })
  assert.equal(copia.acao, 'manual'); assert.match(copia.msg, /plano B/)
})

test('sem servidor: Drive em dia protege; sem nada, avisa sem culpar o Drive', () => {
  assert.equal(avaliarSegurancaDados({ temDados: true, googleDriveConfigured: true, ultimoSyncTs: diasAtras(1), agora: AGORA }).nivel, 'ok')
  const e = avaliarSegurancaDados({ temDados: true, agora: AGORA })
  assert.equal(e.nivel, 'aviso'); assert.doesNotMatch(e.msg, /Drive desconectado/)
})

test('telas usam a regra única, sem custo na folha da Bete', () => {
  assert.match(ler('src/views/TabAjustes.vue'), /s\.segurancaDados\.titulo/)
  assert.doesNotMatch(ler('src/views/TabAjustes.vue'), /Seus dados ainda não estão no Drive|Recomendado/)
  assert.match(ler('src/components/AparelhoSheet.vue'), /Tudo guardado no servidor/)
  assert.doesNotMatch(ler('src/components/AparelhoSheet.vue'), /custo|margem|lucro/i)
  assert.match(ler('src/views/TabCaderneta.vue'), /resolverSegurancaDados/)
})
