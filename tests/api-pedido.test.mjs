// API de pedidos (functions/api/pedido.js + admin) com D1 falso em memória.
// O mock entende só as consultas que o código realmente faz — se o SQL mudar,
// o teste quebra alto em vez de fingir que passou. Desde a etapa 1 (fundação
// multi-tenant), TODA consulta precisa filtrar/gravar tenant_id: SQL sem
// tenant_id também quebra alto, e o filtro é aplicado de verdade no estado.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { onRequestPost } from '../functions/api/pedido.js'
import { onRequestGet as adminPedidos } from '../functions/api/admin/pedidos.js'
import { onRequestPut as adminPedidoPut } from '../functions/api/admin/pedidos/[uuid].js'
import { calcularPedido } from '../functions/_lib/preco.js'
import { tokenValido } from '../functions/_lib/util.js'

const TOKEN = 't'.repeat(40)

function criarD1Falso() {
  const estado = {
    cardapios: new Map([['diaadia', {
      tenant_id: '1', id: 'diaadia',
      config: JSON.stringify({
        taxa_entrega_centavos: 800, sinal_ativo: true, sinal_percentual: 50,
        pix: { chave: 'loja@exemplo.com', nome: 'ChocoBete', cidade: 'São Paulo' },
      }),
    }]]),
    itens: [
      { tenant_id: '1', cardapio_id: 'diaadia', uuid: 'trufa-cafe', nome: 'Trufa de café', categoria: 'Trufas', preco_centavos: 700, ativo: 1, apagado_em: null },
      { tenant_id: '1', cardapio_id: 'diaadia', uuid: 'bolo-cenoura', nome: 'Bolo de cenoura', categoria: 'Bolos', preco_centavos: 4500, ativo: 1, apagado_em: null },
      { tenant_id: '1', cardapio_id: 'diaadia', uuid: 'item-apagado', nome: 'Fora de linha', categoria: 'Bolos', preco_centavos: 100, ativo: 0, apagado_em: null },
    ],
    pedidos: [],
    pedido_itens: [],
  }

  function executar(sql, params) {
    const s = sql.replace(/\s+/g, ' ').trim()
    if (!s.includes('tenant_id')) throw new Error(`SQL sem tenant_id (etapa 1 exige filtro em toda consulta): ${s}`)
    if (s.startsWith('SELECT config FROM cardapios WHERE tenant_id')) {
      const c = estado.cardapios.get(params[1])
      return { first: c && c.tenant_id === params[0] ? { config: c.config } : null }
    }
    if (s.startsWith('SELECT subtotal_centavos') && s.includes('FROM pedidos WHERE tenant_id')) {
      return { first: estado.pedidos.find(p => p.tenant_id === params[0] && p.uuid === params[1]) ?? null }
    }
    if (s.startsWith('SELECT COUNT(*) n FROM pedidos WHERE tenant_id') && s.includes('ip_hash')) {
      return { first: { n: estado.pedidos.filter(p => p.tenant_id === params[0] && p.ip_hash === params[1] && p.criado_em > params[2]).length } }
    }
    if (s.startsWith('SELECT COUNT(*) n FROM pedidos WHERE tenant_id') && s.includes("origem = 'site'")) {
      return { first: { n: estado.pedidos.filter(p => p.tenant_id === params[0] && p.origem === 'site' && p.criado_em > params[1]).length } }
    }
    if (s.startsWith('SELECT uuid, nome, categoria, preco_centavos FROM itens')) {
      return { results: estado.itens.filter(i => i.tenant_id === params[0] && i.cardapio_id === params[1] && i.ativo === 1 && i.apagado_em == null) }
    }
    if (s.startsWith('INSERT OR IGNORE INTO pedidos')) {
      const [tenant_id, uuid, cardapio_id, origem, cliente_nome, cliente_telefone, recebimento,
        subtotal_centavos, taxa_centavos, total_centavos, sinal_centavos, ip_hash, dados, criado_em, atualizado_em, status] = params
      if (!estado.pedidos.some(p => p.uuid === uuid)) {
        estado.pedidos.push({ tenant_id, uuid, cardapio_id, origem, cliente_nome, cliente_telefone, recebimento,
          subtotal_centavos, taxa_centavos, total_centavos, sinal_centavos, ip_hash, dados, criado_em, atualizado_em, apagado_em: null, status: status || 'pendente' })
      }
      return {}
    }
    if (s.startsWith('INSERT OR IGNORE INTO pedido_itens')) {
      const [tenant_id, pedido_uuid, item_uuid, nome, categoria, preco_centavos, qtd] = params
      if (!estado.pedido_itens.some(i => i.pedido_uuid === pedido_uuid && i.item_uuid === item_uuid)) {
        estado.pedido_itens.push({ tenant_id, pedido_uuid, item_uuid, nome, categoria, preco_centavos, qtd })
      }
      return {}
    }
    if (s.startsWith('UPDATE pedidos SET status = ?')) {
      const campos = [...s.matchAll(/'\$\.(\w+)', \?/g)].map(m => m[1])
      const pedido = estado.pedidos.find(p => p.tenant_id === params[params.length - 2] && p.uuid === params[params.length - 1] && p.apagado_em == null)
      if (!pedido) return { meta: { changes: 0 } }
      pedido.status = params[0]
      const dados = JSON.parse(pedido.dados || '{}')
      campos.forEach((k, i) => { dados[k] = params[1 + i] })
      pedido.dados = JSON.stringify(dados)
      pedido.atualizado_em = params[1 + campos.length]
      return { meta: { changes: 1 } }
    }
    if (s.startsWith('DELETE FROM pedido_itens WHERE tenant_id')) {
      const [tenant_id, tenantPedidos, limite] = params
      const velhos = new Set(estado.pedidos
        .filter(p => p.tenant_id === tenantPedidos && p.apagado_em != null && p.apagado_em < limite).map(p => p.uuid))
      estado.pedido_itens = estado.pedido_itens.filter(i => !(i.tenant_id === tenant_id && velhos.has(i.pedido_uuid)))
      return {}
    }
    if (s.startsWith('DELETE FROM pedidos WHERE tenant_id')) {
      const [tenant_id, limite] = params
      estado.pedidos = estado.pedidos.filter(p => !(p.tenant_id === tenant_id && p.apagado_em != null && p.apagado_em < limite))
      return {}
    }
    if (s.includes('FROM pedidos WHERE tenant_id') && s.includes('atualizado_em >')) {
      return { results: estado.pedidos.filter(p => p.tenant_id === params[0] && p.atualizado_em > params[1]) }
    }
    if (s.includes('FROM pedido_itens WHERE tenant_id') && s.includes('pedido_uuid IN')) {
      const [tenant_id, ...uuids] = params
      return { results: estado.pedido_itens.filter(i => i.tenant_id === tenant_id && uuids.includes(i.pedido_uuid)) }
    }
    throw new Error(`D1 falso não conhece este SQL: ${s}`)
  }

  const DB = {
    prepare(sql) {
      let params = []
      const stmt = {
        sql,
        bind(...p) { params = p; return stmt },
        async first() { return executar(sql, params).first ?? null },
        async all() { return { results: executar(sql, params).results ?? [] } },
        async run() { return executar(sql, params) },
        _rodar() { return executar(sql, params) },
      }
      return stmt
    },
    async batch(stmts) { return stmts.map(st => st._rodar()) },
  }
  return { DB, estado }
}

function pedidoRequest(corpo, headers = {}) {
  return new Request('https://loja.exemplo/api/pedido', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://loja.exemplo', 'cf-connecting-ip': '203.0.113.7', ...headers },
    body: JSON.stringify(corpo),
  })
}

const corpoBase = (extra = {}) => ({
  cardapio_id: 'diaadia',
  pedido_id: 'pedido-uuid-0001',
  cliente_nome: 'Maria',
  cliente_telefone: '11999998888',
  recebimento: 'retirada',
  itens: [{ uuid: 'trufa-cafe', qtd: 2 }],
  ...extra,
})

test('preço é do servidor: cliente mandando preço/total adulterado não muda a conta', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  // Cliente tenta pagar 1 centavo: preço no item e total_visto batendo com a fraude
  const r = await onRequestPost({ request: pedidoRequest(corpoBase({
    itens: [{ uuid: 'trufa-cafe', qtd: 2, preco_centavos: 1, preco: 0.01 }],
    total_visto: 2,
  })), env })
  assert.equal(r.status, 409) // total do servidor (1400) ≠ visto (2): nada gravado
  assert.equal(estado.pedidos.length, 0)

  const r2 = await onRequestPost({ request: pedidoRequest(corpoBase({
    itens: [{ uuid: 'trufa-cafe', qtd: 2, preco_centavos: 1 }],
  })), env })
  const corpo = await r2.json()
  assert.equal(r2.status, 200)
  assert.equal(corpo.subtotal, 1400) // 2 × 700 centavos do D1
  assert.equal(corpo.total, 1400)
  assert.equal(corpo.sinal, 700) // 50%
  assert.equal(estado.pedido_itens[0].preco_centavos, 700)
})

test('entrega soma taxa em centavos e endereço força entrega (sem escapar da taxa)', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  const r = await onRequestPost({ request: pedidoRequest(corpoBase({
    recebimento: 'retirada', endereco: 'Rua A, 123', // declarou retirada mas mandou endereço
    itens: [{ uuid: 'bolo-cenoura', qtd: 1 }],
  })), env })
  const corpo = await r.json()
  assert.equal(corpo.subtotal, 4500)
  assert.equal(corpo.taxa, 800)
  assert.equal(corpo.total, 5300)
  assert.equal(estado.pedidos[0].recebimento, 'entrega')
  // Entrega sem endereço é recusada
  const r2 = await onRequestPost({ request: pedidoRequest(corpoBase({
    pedido_id: 'pedido-uuid-0002', recebimento: 'entrega',
  })), env })
  assert.equal(r2.status, 422)
})

test('mesmo pedido_id reenviado não duplica e devolve o mesmo total', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  const r1 = await onRequestPost({ request: pedidoRequest(corpoBase()), env })
  const r2 = await onRequestPost({ request: pedidoRequest(corpoBase()), env })
  assert.equal(r1.status, 200)
  const c2 = await r2.json()
  assert.equal(c2.repetido, true)
  assert.equal(c2.total, 1400)
  assert.equal(estado.pedidos.length, 1)
  assert.equal(estado.pedido_itens.length, 1)
})

test('item inexistente/inativo, quantidade inválida e item repetido são recusados', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  const casos = [
    [{ uuid: 'nao-existe', qtd: 1 }],
    [{ uuid: 'item-apagado', qtd: 1 }],
    [{ uuid: 'trufa-cafe', qtd: 0 }],
    [{ uuid: 'trufa-cafe', qtd: -1 }],
    [{ uuid: 'trufa-cafe', qtd: 1.5 }],
    [{ uuid: 'trufa-cafe', qtd: 501 }],
    [{ uuid: 'trufa-cafe', qtd: 1 }, { uuid: 'trufa-cafe', qtd: 1 }],
    [],
  ]
  for (const [i, itens] of casos.entries()) {
    const r = await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: `pedido-invalido-${i}`, itens })), env })
    assert.equal(r.status, 422, `caso ${i} deveria ser 422`)
  }
  assert.equal(estado.pedidos.length, 0, 'pedido inválido foi gravado')
})

test('validações de entrada: cardápio, uuid, origem e JSON', async () => {
  const { DB } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  assert.equal((await onRequestPost({ request: pedidoRequest(corpoBase({ cardapio_id: 'outro' })), env })).status, 400)
  assert.equal((await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: 'x' })), env })).status, 400)
  assert.equal((await onRequestPost({ request: pedidoRequest(corpoBase(), { origin: 'https://site-malicioso.exemplo' }), env })).status, 403)
  const quebrado = new Request('https://loja.exemplo/api/pedido', { method: 'POST', body: '{não é json' })
  assert.equal((await onRequestPost({ request: quebrado, env })).status, 400)
})

test('rate limit por IP: 7º pedido em 10 min é 429 (reenvio não conta)', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  for (let i = 0; i < 6; i++) {
    const r = await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: `pedido-spam-000${i}` })), env })
    assert.equal(r.status, 200, `pedido ${i + 1} deveria passar`)
  }
  const r7 = await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: 'pedido-spam-0006' })), env })
  assert.equal(r7.status, 429)
  assert.equal(estado.pedidos.length, 6)
  // Reenvio de um já gravado continua respondendo (não é spam)
  const reenvio = await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: 'pedido-spam-0000' })), env })
  assert.equal(reenvio.status, 200)
})

test('admin sem token ou com token errado é 401; com o certo, lista', async () => {
  const { DB } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  await onRequestPost({ request: pedidoRequest(corpoBase()), env })

  const sem = await adminPedidos({ request: new Request('https://loja.exemplo/api/admin/pedidos'), env })
  assert.equal(sem.status, 401)
  const errado = await adminPedidos({ request: new Request('https://loja.exemplo/api/admin/pedidos', {
    headers: { authorization: `Bearer ${'x'.repeat(40)}` },
  }), env })
  assert.equal(errado.status, 401)
  const certo = await adminPedidos({ request: new Request('https://loja.exemplo/api/admin/pedidos', {
    headers: { authorization: `Bearer ${TOKEN}` },
  }), env })
  assert.equal(certo.status, 200)
  const corpo = await certo.json()
  assert.equal(corpo.pedidos.length, 1)
  assert.equal(corpo.itens[0].preco_centavos, 700)
})

test('tokenValido recusa configuração fraca (token do servidor curto)', () => {
  const req = (t) => new Request('https://loja.exemplo/', { headers: { authorization: `Bearer ${t}` } })
  assert.equal(tokenValido(req('curto'), { ADMIN_TOKEN: 'curto' }), false)
  assert.equal(tokenValido(req(TOKEN), { ADMIN_TOKEN: TOKEN }), true)
  assert.equal(tokenValido(req(TOKEN + 'x'), { ADMIN_TOKEN: TOKEN }), false)
  assert.equal(tokenValido(req(''), { ADMIN_TOKEN: TOKEN }), false)
})

test('calcularPedido: mínimo por categoria e festa sem taxa', () => {
  const itens = [{ uuid: 'a', nome: 'A', categoria: 'Trufas', preco_centavos: 700 }]
  const config = { minimos: { Trufas: { unidades: 4 } }, taxa_entrega_centavos: 800 }
  const pouco = calcularPedido({ itens, linhas: [{ uuid: 'a', qtd: 2 }], config, recebimento: 'entrega', cardapioId: 'diaadia' })
  assert.equal(pouco.ok, false)
  const festa = calcularPedido({ itens, linhas: [{ uuid: 'a', qtd: 4 }], config, recebimento: 'entrega', cardapioId: 'festa' })
  assert.equal(festa.ok, true)
  assert.equal(festa.taxa, 0) // festa: taxa a combinar, nunca fixa
  assert.equal(festa.total, 2800)
})

test('pedido de outro tenant não vaza: nem na listagem admin, nem no reenvio', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  // Pedido do tenant '2' já gravado, com total bem diferente do nosso
  estado.pedidos.push({ tenant_id: '2', uuid: 'pedido-outro-tenant', cardapio_id: 'diaadia', origem: 'site',
    cliente_nome: 'Outra loja', cliente_telefone: null, recebimento: 'retirada',
    subtotal_centavos: 99900, taxa_centavos: 0, total_centavos: 99900, sinal_centavos: 99900,
    ip_hash: 'outro', dados: '{}', criado_em: Date.now(), atualizado_em: Date.now(), apagado_em: null, status: 'pendente' })
  estado.pedido_itens.push({ tenant_id: '2', pedido_uuid: 'pedido-outro-tenant', item_uuid: 'trufa-cafe',
    nome: 'Trufa de café', categoria: 'Trufas', preco_centavos: 99900, qtd: 1 })

  // Um pedido nosso, pelo caminho normal: nasce gravado com o tenant padrão
  const r = await onRequestPost({ request: pedidoRequest(corpoBase()), env })
  assert.equal(r.status, 200)
  assert.equal(estado.pedidos.find(p => p.uuid === 'pedido-uuid-0001').tenant_id, '1')
  assert.equal(estado.pedido_itens.find(i => i.pedido_uuid === 'pedido-uuid-0001').tenant_id, '1')

  // Listagem admin só enxerga o nosso pedido e os nossos itens
  const lista = await adminPedidos({ request: new Request('https://loja.exemplo/api/admin/pedidos', {
    headers: { authorization: `Bearer ${TOKEN}` },
  }), env })
  const corpo = await lista.json()
  assert.deepEqual(corpo.pedidos.map(p => p.uuid), ['pedido-uuid-0001'])
  assert.deepEqual(corpo.itens.map(i => i.pedido_uuid), ['pedido-uuid-0001'])

  // Reenvio com o uuid do outro tenant não devolve o total dele nem marca
  // repetido: vale a conta do nosso cardápio, e o pedido dele fica intacto
  const reenvio = await onRequestPost({ request: pedidoRequest(corpoBase({ pedido_id: 'pedido-outro-tenant' })), env })
  const c = await reenvio.json()
  assert.equal(reenvio.status, 200)
  assert.equal(c.repetido, undefined)
  assert.equal(c.total, 1400)
  const dele = estado.pedidos.find(p => p.uuid === 'pedido-outro-tenant')
  assert.equal(dele.tenant_id, '2')
  assert.equal(dele.total_centavos, 99900)
})

test('pré-pedido sempre: WhatsApp direto grava pre_pedido com canal; confirmar e cancelar com motivo', async () => {
  const { DB, estado } = criarD1Falso()
  const env = { DB, ADMIN_TOKEN: TOKEN }
  const r = await onRequestPost({ request: pedidoRequest(corpoBase({ canal: 'whatsapp', cliente_telefone: '' })), env })
  const corpo = await r.json()
  assert.equal(r.status, 200)
  assert.equal(corpo.status, 'pre_pedido')
  assert.equal(corpo.canal, 'whatsapp')
  assert.equal(estado.pedidos[0].status, 'pre_pedido')
  assert.equal(JSON.parse(estado.pedidos[0].dados).canal, 'whatsapp')
  // custo nunca vai pro cliente: resposta só tem preço/total/pix
  assert.doesNotMatch(JSON.stringify(corpo), /custo|margem|lucro/i)

  const put = (dados) => adminPedidoPut({
    request: new Request('https://loja.exemplo/api/admin/pedidos/pedido-uuid-0001', {
      method: 'PUT', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(dados),
    }), env, params: { uuid: 'pedido-uuid-0001' },
  })
  // Confirmar vira pendente com carimbo; transição seguinte não apaga o carimbo
  assert.equal((await put({ status: 'pendente', confirmadoEm: '2027-01-01T20:00:00.000Z' })).status, 200)
  assert.equal(estado.pedidos[0].status, 'pendente')
  assert.equal((await put({ status: 'agendado', agendadoPara: '2027-01-03' })).status, 200)
  assert.equal(JSON.parse(estado.pedidos[0].dados).confirmadoEm, '2027-01-01T20:00:00.000Z')
  // Cancelar com motivo (chip + texto); motivo inventado é descartado
  assert.equal((await put({ status: 'cancelado', canceladoEm: '2027-01-01T21:00:00.000Z', motivoCancelamento: 'preco', motivoCancelamentoTexto: 'achou caro' })).status, 200)
  const dados = JSON.parse(estado.pedidos[0].dados)
  assert.equal(dados.motivoCancelamento, 'preco')
  assert.equal(dados.motivoCancelamentoTexto, 'achou caro')
  assert.equal((await put({ status: 'pre_pedido', motivoCancelamento: 'inventado' })).status, 200)
  assert.equal(JSON.parse(estado.pedidos[0].dados).motivoCancelamento, null)
})
