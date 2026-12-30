// Lote B: pedidos/fiado/caderneta — cálculos puros + gravações transacionais
// (Dexie real sobre IndexedDB falso, como backup.test.mjs).
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { db } from '../src/db.js'
import {
  aplicarPagamento, registrarPagamentoFiado, quitarFiados, receberParcialCliente,
  atualizarFiado, excluirFiado,
} from '../src/composables/useCaderneta.js'
import { ehVencido, validarVencimento, saldoDerivado } from '../src/modules/fiadoRegras.js'
import { zerarTaxaComplemento, restaurarTaxaComplemento } from '../src/modules/entregaConjunta.js'
import {
  estadoPagamento, recebivelDoPedido, totalRecebivelPedidos,
  desvincularFiadoQuitado, tirarDoFiado,
} from '../src/modules/pagamentoPedido.js'
import { montarSnapshotCustoPedido } from '../src/modules/snapshotCustoPedido.js'
import { calcularPedido } from '../functions/_lib/preco.js'
import { montarItensServidor } from '../src/services/d1Publish.js'

beforeEach(async () => {
  await db.open()
  for (const t of [db.cad_fiados, db.cad_clientes, db.cad_lojas, db.cardapio_pedidos]) await t.clear()
})

const fiadoBase = (extra = {}) => ({
  clienteId: 1, clienteNome: 'Ana', lojaId: 1, lojaNome: 'Loja',
  itens: [], total: 100, saldo: 100, status: 'aberto',
  dataVenda: '2026-12-01', dataVenc: '2026-12-10', pagamentos: [], ...extra,
})

// ── P2 entrega conjunta ──────────────────────────────────────
test('P2: juntar zera taxa do complemento guardando a original; desfazer restaura', () => {
  const ped = { total: 60, entregaValor: 10, cobrarSinal: true, valorPix: 30, valorRestante: 30 }
  const junto = zerarTaxaComplemento(ped)
  assert.deepEqual(junto, { entregaValor: 0, total: 50, entregaTaxaOriginal: 10, valorRestante: 20 })
  const desfeito = restaurarTaxaComplemento({ ...ped, ...junto })
  assert.deepEqual(desfeito, { entregaValor: 10, total: 60, entregaTaxaOriginal: null, valorRestante: 30 })
})

test('P2: pedido juntado antes da regra (sem taxa guardada) não é reescrito ao desfazer', () => {
  const antigo = { total: 60, entregaValor: 10, entregaJuntoCom: 'principal' }
  assert.deepEqual(restaurarTaxaComplemento(antigo), { entregaValor: 10, total: 60 })
  assert.deepEqual(zerarTaxaComplemento({ total: 50, entregaValor: 0 }), { entregaValor: 0, total: 50 })
})

// ── P6 mínimo valor OU quantidade + P10 preço zero ───────────
test('P6: mínimo atingido por valor OU por quantidade (servidor)', () => {
  const itens = [{ uuid: 'a', nome: 'Trufa', categoria: 'Trufas', preco_centavos: 1000 }]
  const config = { minimos: { Trufas: { valor_centavos: 5000, unidades: 10 } } }
  const porValor = calcularPedido({ itens, linhas: [{ uuid: 'a', qtd: 5 }], config, recebimento: 'retirada', cardapioId: 'festa' })
  assert.equal(porValor.ok, true)
  const barato = [{ uuid: 'a', nome: 'Trufa', categoria: 'Trufas', preco_centavos: 100 }]
  const porQtd = calcularPedido({ itens: barato, linhas: [{ uuid: 'a', qtd: 10 }], config, recebimento: 'retirada', cardapioId: 'festa' })
  assert.equal(porQtd.ok, true)
  const nenhum = calcularPedido({ itens: barato, linhas: [{ uuid: 'a', qtd: 9 }], config, recebimento: 'retirada', cardapioId: 'festa' })
  assert.equal(nenhum.ok, false)
})

test('P10: servidor recusa item sem preço e publicação não sobe preço zero', () => {
  const itens = [{ uuid: 'a', nome: 'Trufa', categoria: 'Trufas', preco_centavos: 0 }]
  const r = calcularPedido({ itens, linhas: [{ uuid: 'a', qtd: 1 }], config: {}, recebimento: 'retirada', cardapioId: 'festa' })
  assert.equal(r.ok, false)
  const servidor = montarItensServidor([{ categoria: 'Trufas', itens: [
    { uuid: 'a', nome: 'Sem preço', categoria: 'Trufas', preco: 0 },
    { uuid: 'b', nome: 'Com preço', categoria: 'Trufas', preco: 7 },
  ] }])
  assert.deepEqual(servidor.map(i => i.uuid), ['b'])
  assert.equal(servidor[0].preco_centavos, 700)
})

// ── P17/P19 regras puras ─────────────────────────────────────
test('P17: saldo derivado zera o centavo ao quitar', () => {
  assert.equal(saldoDerivado({ total: 100, saldo: 0.01, pagamentos: [{ valor: 99.99 }] }), 0)
  assert.equal(saldoDerivado({ total: 100, saldo: 40, pagamentos: [{ valor: 60 }] }), 40)
  assert.equal(saldoDerivado({ total: 0, saldo: 50, pagamentos: [] }), 50) // antigo incompleto: não inventa zero
  const mud = aplicarPagamento(fiadoBase({ saldo: 10.01, total: 10.01 }), 10)
  assert.equal(mud.saldo, 0)
  assert.equal(mud.status, 'pago')
  assert.equal(mud.pagamentos[0].saldoDepois, 0)
})

test('P19: ehVencido único e validação de vencimento', () => {
  assert.equal(ehVencido({ saldo: 10, dataVenc: '2026-12-29' }, '2026-12-30'), true)
  assert.equal(ehVencido({ saldo: 10, dataVenc: '2026-12-30' }, '2026-12-30'), false) // hoje não é atraso
  assert.equal(ehVencido({ saldo: 0.01, dataVenc: '2026-12-01' }, '2026-12-30'), false) // quitado
  assert.equal(ehVencido({ saldo: 10, dataVenc: null }, '2026-12-30'), false)
  assert.ok(validarVencimento(null, { hojeISO: '2026-12-30' }).erro)
  assert.ok(validarVencimento('2026-02-31', { hojeISO: '2026-12-30' }).erro)
  const passado = validarVencimento('2026-12-01', { hojeISO: '2026-12-30' })
  assert.equal(passado.erro, '')
  assert.ok(passado.aviso)
  assert.deepEqual(validarVencimento('2027-01-05', { hojeISO: '2026-12-30' }), { erro: '', aviso: '' })
})

// ── P15 recebível de pedido ──────────────────────────────────
test('P15: recebível de pedido soma sem dobrar fiado nem contar indefinido/cancelado', () => {
  const pedidos = [
    { uuid: 'p1', total: 100, pagoValor: 30, status: 'entregue' },        // falta 70
    { uuid: 'p2', total: 100, pagoValor: 30, status: 'entregue' },        // tem fiado: já conta lá
    { uuid: 'p3', total: 100, pagoValor: null, status: 'pendente' },      // não informado
    { uuid: 'p4', total: 100, pagoValor: 0, status: 'cancelado' },        // cancelado não deve
    { uuid: 'p5', total: 100, pagoValor: 100, status: 'entregue' },       // pago
  ]
  const fiados = [{ pedidoUuid: 'p2', saldo: 70 }]
  assert.equal(recebivelDoPedido(pedidos[0], null), 70)
  assert.equal(totalRecebivelPedidos(pedidos, fiados), 70)
  assert.equal(estadoPagamento(pedidos[1], { saldo: 0.01 }).id, 'pago') // centavo = quitado
})

// ── P5 receber/quitar transacional ───────────────────────────
test('P5: receber relê o banco e não apaga pagamento de outro aparelho', async () => {
  const id = await db.cad_fiados.add(fiadoBase({
    saldo: 60, pagamentos: [{ valor: 40, data: '2026-12-02', hora: '10:00', saldoAntes: 100, saldoDepois: 60 }],
  }))
  const r = await registrarPagamentoFiado(id, 60)
  assert.equal(r.quitou, true)
  const gravado = await db.cad_fiados.get(id)
  assert.equal(gravado.pagamentos.length, 2)
  assert.equal(gravado.saldo, 0)
  await assert.rejects(() => registrarPagamentoFiado(id, 10), /já está quitada/)
})

test('P5: quitar tudo é uma transação e pula já quitado sem duplicar', async () => {
  const a = await db.cad_fiados.add(fiadoBase({ total: 50, saldo: 50 }))
  const b = await db.cad_fiados.add(fiadoBase({ total: 30, saldo: 0, status: 'pago', pagamentos: [{ valor: 30 }] }))
  const c = await db.cad_fiados.add(fiadoBase({ total: 20, saldo: 20 }))
  const r = await quitarFiados([a, b, c])
  assert.deepEqual(r, { quitadas: 2, total: 70 })
  assert.equal((await db.cad_fiados.get(b)).pagamentos.length, 1)
  assert.equal((await db.cad_fiados.get(a)).saldo, 0)
  assert.equal((await db.cad_fiados.get(c)).status, 'pago')
})

test('P5/P17: parcial por cliente com resto de centavo não falha na conferência', async () => {
  const a = await db.cad_fiados.add(fiadoBase({ total: 10, saldo: 10, dataVenda: '2026-12-01' }))
  const b = await db.cad_fiados.add(fiadoBase({ total: 10, saldo: 10, dataVenda: '2026-12-02' }))
  const r = await receberParcialCliente([a, b], 9.99, '2027-01-10')
  assert.equal(r.recebido, 9.99)
  assert.equal((await db.cad_fiados.get(a)).saldo, 0) // centavo zerado
  assert.equal((await db.cad_fiados.get(b)).saldo, 10)
})

// ── P4 fiado de pedido só-leitura ────────────────────────────
test('P4: atualizarFiado ignora valor/itens de fiado de pedido, aceita vencimento', async () => {
  const id = await db.cad_fiados.add(fiadoBase({ pedidoUuid: 'ped-1' }))
  await atualizarFiado(id, { total: 999, itens: [{ nome: 'X' }], saldo: 999, dataVenc: '2027-01-15' })
  const f = await db.cad_fiados.get(id)
  assert.equal(f.total, 100)
  assert.equal(f.saldo, 100)
  assert.deepEqual(f.itens, [])
  assert.equal(f.dataVenc, '2027-01-15')
  await assert.rejects(() => excluirFiado(id), /FIADO_DE_PEDIDO/)
  assert.ok(await db.cad_fiados.get(id))
})

// ── P3 fiado quitado desvincula mantendo histórico ───────────
test('P3: desvincular/tirar fiado quitado mantém histórico e grava pagoValor', async () => {
  await db.cardapio_pedidos.add({ uuid: 'ped-1', total: 100, status: 'pendente', itens: [] })
  const id = await db.cad_fiados.add(fiadoBase({
    pedidoUuid: 'ped-1', saldo: 0, status: 'pago', pagamentos: [{ valor: 100 }],
  }))
  await tirarDoFiado('ped-1')
  const f = await db.cad_fiados.get(id)
  assert.equal(f.pedidoUuid, null)
  assert.equal(f.pedidoUuidAnterior, 'ped-1')
  assert.equal(f.pagamentos.length, 1)
  assert.equal((await db.cardapio_pedidos.get('ped-1')).pagoValor, 100)

  const id2 = await db.cad_fiados.add(fiadoBase({ pedidoUuid: 'ped-2', saldo: 40 }))
  await assert.rejects(() => desvincularFiadoQuitado('ped-2'), /em aberto/)
  assert.equal((await db.cad_fiados.get(id2)).pedidoUuid, 'ped-2')
})

// ── Snapshot custo + quebra do kit ───────────────────────────
test('snapshot: custo, caixa/extras e quebra trufas × adicional gravados na venda', () => {
  const receitas = [
    { uuid: 'r1', nome: 'Tradicional', preco_sugerido: 7, rendimento: 1 },
    { uuid: 'r2', nome: 'Maracujá', preco_sugerido: 8, rendimento: 1 },
  ]
  const pedido = {
    itens: [{
      nome: 'Caixa 5 trufas (3x Tradicional, 2x Maracujá)', qtd: 2, subtotal: 90,
      kit: { formatoId: 'kit-1', componentes: [
        { uuid: 'r1', nome: 'Tradicional', qtd: 3 },
        { uuid: 'r2', nome: 'Maracujá', qtd: 2 },
      ] },
    }],
  }
  const snap = montarSnapshotCustoPedido(pedido, {
    receitas,
    custoReceita: (r, qtd) => (r.uuid === 'r1' ? 2 : 3) * qtd,
    maoDeObraReceita: (r, qtd) => 0.5 * qtd,
    formatosKit: [{ id: 'kit-1', caixa_uuid: 'caixa', extras: [{ uuid: 'laco', qtd: 1 }] }],
    custoProduto: (uuid) => (uuid === 'caixa' ? 4 : 0.5),
    agora: '2026-12-30T12:00:00.000Z',
  })
  // sabores: (3*2 + 2*3) * 2 kits = 24; caixa+laço: 4,50 * 2 = 9
  assert.equal(snap.custoTotal, 33)
  assert.equal(snap.maoDeObra, 5)
  assert.equal(snap.parcial, false)
  assert.equal(snap.itens[0].kit.trufasPorKit, 37) // 3*7 + 2*8
  assert.equal(snap.itens[0].kit.adicionalPorKit, 8) // 45 - 37
  assert.equal(snap.itens[0].kit.custoCaixaExtras, 9)
})

test('snapshot: formato/sabor não achado marca parcial sem inflar adicional', () => {
  const snap = montarSnapshotCustoPedido(
    { itens: [{ nome: 'Kit (5x Sumida)', qtd: 1, subtotal: 40, kit: { formatoId: 'x', componentes: [{ uuid: 'zz', nome: 'Sumida', qtd: 5 }] } }] },
    { receitas: [], custoReceita: () => 1 },
  )
  assert.equal(snap.parcial, true)
  assert.equal(snap.itens[0].custo, null)
  assert.equal(snap.itens[0].kit.adicional, null)
  assert.equal(montarSnapshotCustoPedido({ itens: [] }, { custoReceita: () => 1 }), null)
})
