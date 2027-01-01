// PUT (status/agendamento/entrega) e DELETE /api/admin/pedidos/:uuid — o app avisa o que o dono fez.
// Exclusão lógica (some das listagens e é removido de vez depois de 30 dias). Repetir a chamada é seguro.
import { json, tokenValido, uuidOk, lerJson } from '../../../_lib/util.js'
import { TENANT_PADRAO } from '../../../_lib/tenant.js'

const STATUS_VALIDOS = new Set(['pendente', 'agendado', 'pronto', 'entregue', 'cancelado'])

export async function onRequestPut({ request, env, params }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  if (!uuidOk(params.uuid)) return json({ erro: 'Pedido inválido' }, 400)
  let dados
  try { dados = await lerJson(request, 20_000) } catch { return json({ erro: 'Dados inválidos' }, 400) }
  // Edição do pedido feita no app: vai em dados.edicao. O pedido original da cliente continua intacto.
  if (dados?.edicao) {
    if (typeof dados.edicao !== 'object' || (dados.edicao.itens && !Array.isArray(dados.edicao.itens))) return json({ erro: 'Edição inválida' }, 400)
    const quando = Date.now()
    const r = await env.DB.prepare('UPDATE pedidos SET dados = json_set(COALESCE(dados, \'{}\'), \'$.edicao\', json(?)), atualizado_em = ? WHERE tenant_id = ? AND uuid = ? AND apagado_em IS NULL')
      .bind(JSON.stringify(dados.edicao), quando, TENANT_PADRAO, params.uuid).run()
    if (!r.meta?.changes) return json({ erro: 'Pedido não encontrado' }, 404)
    return json({ ok: true, atualizado_em: quando })
  }
  if (!STATUS_VALIDOS.has(dados?.status)) return json({ erro: 'Status inválido' }, 400)
  const agora = Date.now()
  const atualizaProducao = Object.prototype.hasOwnProperty.call(dados, 'producaoData')
  const sql = atualizaProducao
    ? 'UPDATE pedidos SET status = ?, dados = json_set(COALESCE(dados, \'{}\'), \'$.agendadoPara\', ?, \'$.horaAgendada\', ?, \'$.entregueEm\', ?, \'$.canceladoEm\', ?, \'$.producaoData\', ?), atualizado_em = ? WHERE tenant_id = ? AND uuid = ? AND apagado_em IS NULL'
    : 'UPDATE pedidos SET status = ?, dados = json_set(COALESCE(dados, \'{}\'), \'$.agendadoPara\', ?, \'$.horaAgendada\', ?, \'$.entregueEm\', ?, \'$.canceladoEm\', ?), atualizado_em = ? WHERE tenant_id = ? AND uuid = ? AND apagado_em IS NULL'
  const binds = [dados.status, dados.agendadoPara || null, dados.horaAgendada || null, dados.entregueEm || null, dados.canceladoEm || null]
  if (atualizaProducao) binds.push(dados.producaoData || null)
  const resultado = await env.DB.prepare(sql).bind(...binds, agora, TENANT_PADRAO, params.uuid).run()
  if (!resultado.meta?.changes) return json({ erro: 'Pedido não encontrado' }, 404)
  return json({ ok: true, atualizado_em: agora })
}

export async function onRequestDelete({ request, env, params }) {
  if (!tokenValido(request, env)) return json({ erro: 'Não autorizado' }, 401)
  if (!uuidOk(params.uuid)) return json({ erro: 'Pedido inválido' }, 400)
  const agora = Date.now()
  await env.DB.prepare('UPDATE pedidos SET apagado_em = ?, atualizado_em = ? WHERE tenant_id = ? AND uuid = ? AND apagado_em IS NULL')
    .bind(agora, agora, TENANT_PADRAO, params.uuid).run()
  return json({ ok: true })
}
