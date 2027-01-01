// Pré-pedido: motivo opcional sem engessar, origem WhatsApp × sistema e
// conversão do pedido do servidor pro app (canal/motivo/confirmação).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MOTIVOS_CANCELAMENTO, ehPrePedido, canalDoPedido, rotuloOrigemPedido,
  rotuloMotivoCancelamento, normalizarMotivoCancelamento, statusAoConfirmar } from '../src/modules/prePedido.js'
import { pedidoSiteParaApp } from '../src/services/pedidosSite.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('motivo do cancelamento é opcional e normalizado', () => {
  assert.deepEqual(MOTIVOS_CANCELAMENTO.map(m => m.id), ['preco', 'prazo', 'desistiu', 'sem_resposta', 'outro'])
  assert.deepEqual(normalizarMotivoCancelamento(), { motivoCancelamento: null, motivoCancelamentoTexto: null })
  assert.deepEqual(normalizarMotivoCancelamento({ motivo: 'preco', texto: '  achou caro  ' }),
    { motivoCancelamento: 'preco', motivoCancelamentoTexto: 'achou caro' })
  assert.deepEqual(normalizarMotivoCancelamento({ motivo: 'inventado', texto: 'x'.repeat(300) }),
    { motivoCancelamento: null, motivoCancelamentoTexto: 'x'.repeat(200) })
  assert.equal(rotuloMotivoCancelamento({ motivoCancelamento: 'prazo' }), 'Prazo')
  assert.equal(rotuloMotivoCancelamento({ motivoCancelamento: 'outro', motivoCancelamentoTexto: 'viajou' }), 'viajou')
  assert.equal(rotuloMotivoCancelamento({}), '')
})

test('origem no histórico: WhatsApp × sistema × balcão', () => {
  assert.equal(ehPrePedido({ status: 'pre_pedido' }), true)
  assert.equal(rotuloOrigemPedido({ status: 'pre_pedido', origem: 'site', canal: 'whatsapp' }), 'Pré-pedido pelo WhatsApp')
  assert.equal(rotuloOrigemPedido({ status: 'cancelado', origem: 'site', canal: 'whatsapp' }), 'Pedido pelo WhatsApp')
  assert.equal(rotuloOrigemPedido({ status: 'pre_pedido', origem: 'site', canal: 'sistema' }), 'Pré-pedido pelo sistema')
  assert.equal(rotuloOrigemPedido({ status: 'pendente', origem: 'site' }), 'Pedido pelo sistema') // legado sem canal
  assert.equal(rotuloOrigemPedido({ status: 'pendente' }), 'Venda de balcão')
  assert.equal(canalDoPedido({ origem: 'balcao' }), null)
  assert.equal(statusAoConfirmar({}), 'pendente')
  assert.equal(statusAoConfirmar({ agendadoPara: '2027-01-03' }), 'agendado')
})

test('pedido do servidor vira pré-pedido no app com canal e motivo', () => {
  const p = pedidoSiteParaApp({
    uuid: 'pedido-uuid-0009', cardapio_id: 'diaadia', cliente_nome: 'Maria', cliente_telefone: '',
    recebimento: 'retirada', subtotal_centavos: 1400, taxa_centavos: 0, total_centavos: 1400,
    sinal_centavos: 1400, status: 'cancelado', criado_em: Date.now(), atualizado_em: Date.now(),
    dados: JSON.stringify({ canal: 'whatsapp', canceladoEm: '2027-01-01T21:00:00.000Z', motivoCancelamento: 'desistiu' }),
  }, [{ item_uuid: 'trufa-cafe', nome: 'Trufa de café', categoria: 'Trufas', preco_centavos: 700, qtd: 2 }])
  assert.equal(p.status, 'cancelado')
  assert.equal(p.canal, 'whatsapp')
  assert.equal(p.motivoCancelamento, 'desistiu')
  assert.equal(rotuloOrigemPedido(p), 'Pedido pelo WhatsApp')
  assert.equal('custoSnapshot' in p, false)
})

test('cardápio online grava pré-pedido mesmo com WhatsApp ligado', () => {
  // Publicação sempre leva a API; gerador mantém API no modo direto.
  assert.match(ler('src/services/publicarCardapio.js'), /apiPedido: '\/api\/pedido'/)
  assert.doesNotMatch(ler('src/services/publicarCardapio.js'), /pedido_direto_whatsapp \? '' : '\/api\/pedido'/)
  assert.match(ler('src/composables/useCardapio.js'), /API_PEDIDO = \$\{jsonParaScript\(apiPedido && !modoBalcao \? apiPedido : ''\)\}/)
  const js = ler('src/assets/cardapio-publico.js')
  assert.match(js, /canal: 'whatsapp'/)
  assert.match(js, /canal: 'sistema'/)
  assert.match(js, /pré-pedido nº/)
  // custo nunca no cardápio público
  assert.doesNotMatch(js, /custoSnapshot|margem/)
})
