// Offline-first etapa 2: funil de operações + fila local (Dexie real sobre
// fake-indexeddb). O transporte continua o Drive; aqui se valida o modelo:
// escrita e operação na mesma transação, ordem, idempotência local, fila
// fora do backup e conferência fila × backup.
import 'fake-indexeddb/auto'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  db, configSet, exportarDados, importarDados, backupValido,
  registrarOperacao, anexarOperacao, gravarRegistro, apagarRegistro,
  salvarPedidoCardapio, atualizarStatusPedidoCardapio,
  listarOperacoesPendentes, verificarFilaContraBackup, TABELAS_DO_APARELHO,
} from '../src/db.js'
import { proximoHlc, compararHlc, sanitizarPayload } from '../src/operacoes.js'
import { salvarLojaValidada, salvarClienteValidado, salvarFiado, registrarPagamentoFiado, excluirFiado } from '../src/composables/useCaderneta.js'

async function limparTudo() {
  await db.open()
  for (const t of db.tables) await t.clear()
}
beforeEach(limparTudo)

test('escrita e operação gravam juntas; falha desfaz as duas', async () => {
  await gravarRegistro('produtos', { uuid: 'p1', nome: 'Cacau', estoque_atual: 10 }, 'insumo.criar')
  assert.equal((await db.produtos.get('p1')).nome, 'Cacau')
  const fila = await listarOperacoesPendentes()
  assert.equal(fila.length, 1)
  assert.equal(fila[0].tipo, 'insumo.criar')
  assert.equal(fila[0].entidade_uuid, 'p1')
  assert.equal(fila[0].estado, 'pendente')

  await assert.rejects(registrarOperacao(
    { tipo: 'insumo.criar', entidade: 'insumo', entidade_uuid: 'p2', payload: {} },
    async () => { await db.produtos.put({ uuid: 'p2', nome: 'Some' }); throw new Error('falha') },
    ['produtos']
  ))
  assert.equal(await db.produtos.get('p2'), undefined)
  assert.equal((await listarOperacoesPendentes()).length, 1)
})

test('ordem da fila é a ordem das ações, com HLC crescente', async () => {
  const loja = await salvarLojaValidada({ nome: 'Loja A' })
  const cliente = await salvarClienteValidado({ nome: 'Maria', lojaId: loja.id, telefone: '21999990000' })
  const fiadoId = await salvarFiado({
    clienteId: cliente.id, clienteNome: 'Maria', lojaId: loja.id, lojaNome: 'Loja A',
    total: 50, saldo: 50, status: 'aberto', dataVenda: '2027-01-01', dataVenc: '2027-01-10',
    itens: [{ nome: 'Trufa', qtd: 2 }], pagamentos: [],
  })
  await registrarPagamentoFiado(fiadoId, 20)
  await excluirFiado(fiadoId)

  const fila = await listarOperacoesPendentes()
  assert.deepEqual(fila.map(op => op.tipo), [
    'loja_fiado.criar', 'cliente_fiado.criar', 'venda_fiado.criar',
    'pagamento_fiado.registrar', 'venda_fiado.apagar',
  ])
  for (let i = 1; i < fila.length; i++) {
    assert.ok(compararHlc(fila[i].relogio, fila[i - 1].relogio) > 0, 'HLC fora de ordem')
    assert.ok(fila[i].seq_local > fila[i - 1].seq_local)
  }
  // identidade estável (uid), nunca o id numérico local
  const venda = fila[2]
  assert.ok(venda.entidade_uuid && venda.entidade_uuid !== String(fiadoId))
})

test('HLC não volta atrás com relógio do celular atrasado', () => {
  const a = proximoHlc(null, 2000, 'ap1')
  const b = proximoHlc(a, 1000, 'ap1') // relógio atrasou
  assert.ok(compararHlc(b, a) > 0)
  assert.ok(b.startsWith('2000.'))
})

test('idempotência local: mesmo op_id não reaplica nem duplica', async () => {
  let aplicacoes = 0
  const op = { op_id: 'op-fixa', tipo: 'insumo.criar', entidade: 'insumo', entidade_uuid: 'p1', payload: {} }
  const aplicar = async () => { aplicacoes++; await db.produtos.put({ uuid: 'p1', nome: 'Cacau' }) }
  await registrarOperacao(op, aplicar, ['produtos'])
  const segunda = await registrarOperacao(op, aplicar, ['produtos'])
  assert.equal(aplicacoes, 1)
  assert.equal(segunda, null)
  assert.equal((await listarOperacoesPendentes()).length, 1)

  await db.transaction('rw', db.fila_operacoes, db.meta_sync, async () => {
    await anexarOperacao(op)
    await anexarOperacao(op)
  })
  assert.equal((await listarOperacoesPendentes()).length, 1)
})

test('config gera operação coalescida; chave do aparelho/segredo não gera', async () => {
  await configSet('company', { nome: 'ChocoBete' })
  await configSet('company', { nome: 'ChocoBete Doces' })
  await configSet('sync_pending', true)
  await configSet('d1_publish_config', { token: 'SEGREDO' })
  await configSet('admin_pin', { v: 2, salt: 'abc', hash: 'deadbeef' })

  const fila = await listarOperacoesPendentes()
  // Etapa 4: PIN é trava local — nem operação gera.
  assert.deepEqual(fila.map(op => op.entidade_uuid), ['company'])
  assert.equal(fila[0].payload.valor.nome, 'ChocoBete Doces')
  assert.ok(!JSON.stringify(fila).includes('SEGREDO'))
  assert.ok(!JSON.stringify(fila).includes('deadbeef'), 'hash do PIN não vai na fila')
})

test('payload não carrega segredo nem foto em base64', () => {
  const limpo = sanitizarPayload({
    nome: 'Trufa', token: 'x', senha: 'y',
    foto: `data:image/jpeg;base64,${'A'.repeat(500)}`,
    custo_unitario: 1.23, // custo interno pode: a fila nunca vai pro cliente
  })
  assert.equal(limpo.token, undefined)
  assert.equal(limpo.senha, undefined)
  assert.ok(!limpo.foto.includes('AAAA'))
  assert.equal(limpo.custo_unitario, 1.23)
})

test('fila e meta não entram no backup e importar não as substitui', async () => {
  await gravarRegistro('produtos', { uuid: 'p1', nome: 'Cacau' }, 'insumo.criar')
  const backup = await exportarDados()
  for (const tabela of TABELAS_DO_APARELHO) {
    assert.equal(backup[tabela], undefined, `${tabela} vazou pro backup`)
  }
  assert.equal(backupValido({ fila_operacoes: [] }), false)

  // Backup (de outro aparelho/versão futura) trazendo fila alheia: ignorada.
  const filaAntes = await listarOperacoesPendentes()
  const adulterado = { ...backup, fila_operacoes: [{ op_id: 'alheia', tipo: 'insumo.criar', estado: 'pendente' }], meta_sync: [] }
  await importarDados(adulterado)
  const filaDepois = await listarOperacoesPendentes()
  assert.deepEqual(filaDepois.map(op => op.op_id), filaAntes.map(op => op.op_id))
  const meta = await db.meta_sync.get('estado')
  assert.equal(meta.tenant_id, '1')
  assert.ok(meta.aparelho_id)
  assert.equal(meta.cursor_seq, 0)
})

test('conferência fila × backup: íntegro passa, adulterado diverge', async () => {
  await gravarRegistro('produtos', { uuid: 'p1', nome: 'Cacau', estoque_atual: 10 }, 'insumo.criar')
  await configSet('company', { nome: 'ChocoBete' })
  const pedido = await salvarPedidoCardapio({ clienteNome: 'Ana', itens: [{ nome: 'Trufa', qtd: 1 }], total: 7 })
  await atualizarStatusPedidoCardapio(pedido.uuid, 'agendado', { agendadoPara: '2027-01-05' })
  await apagarRegistro('produtos', 'p1', 'insumo.apagar')

  const fila = await listarOperacoesPendentes()
  assert.deepEqual(fila.map(op => op.tipo), [
    'insumo.criar', 'config.alterar', 'pedido.criar', 'pedido.agendar', 'insumo.apagar',
  ])
  const backup = await exportarDados()
  const ok = verificarFilaContraBackup(fila, backup)
  assert.equal(ok.ok, true, JSON.stringify(ok.divergencias))

  const adulterado = JSON.parse(JSON.stringify(backup))
  adulterado.cardapio_pedidos = [] // pedido sumiu do backup
  adulterado.config = adulterado.config.map(r => r.chave === 'company' ? { ...r, valor: { nome: 'Outra' } } : r)
  const ruim = verificarFilaContraBackup(fila, adulterado)
  assert.equal(ruim.ok, false)
  assert.equal(ruim.divergencias.length, 2)
})
