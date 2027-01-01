// PUT (status/agendamento/entrega) e DELETE /api/admin/pedidos/:uuid — o app avisa o que o dono fez.
// Exclusão lógica (some das listagens e é removido de vez depois de 30 dias). Repetir a chamada é seguro.
import { json, tokenValido, uuidOk, lerJson } from '../../../_lib/util.js'
import { TENANT_PADRAO } from '../../../_lib/tenant.js'

const STATUS_VALIDOS = new Set(['pre_pedido', 'pendente', 'agendado', 'pronto', 'entregue', 'cancelado'])
// Motivo do cancelamento é opcional (chip rápido e/ou texto livre) e interno.
const MOTIVOS_CANCELAMENTO = new Set(['preco', 'prazo', 'desistiu', 'sem_resposta', 'outro'])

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
  // Campos em dados: só grava o que veio no corpo (transição sem motivo não
  // apaga o motivo/confirmação já registrados).
  const camposDados = [
    ['agendadoPara', dados.agendadoPara || null],
    ['horaAgendada', dados.horaAgendada || null],
    ['entregueEm', dados.entregueEm || null],
    ['canceladoEm', dados.canceladoEm || null],
  ]
  if (Object.prototype.hasOwnProperty.call(dados, 'producaoData')) camposDados.push(['producaoData', dados.producaoData || null])
  if (Object.prototype.hasOwnProperty.call(dados, 'confirmadoEm')) camposDados.push(['confirmadoEm', dados.confirmadoEm || null])
  if (Object.prototype.hasOwnProperty.call(dados, 'motivoCancelamento')) {
    camposDados.push(['motivoCancelamento', MOTIVOS_CANCELAMENTO.has(dados.motivoCancelamento) ? dados.motivoCancelamento : null])
  }
  if (Object.prototype.hasOwnProperty.call(dados, 'motivoCancelamentoTexto')) {
    const texto = typeof dados.motivoCancelamentoTexto === 'string' ? dados.motivoCancelamentoTexto.trim().slice(0, 200) : ''
    camposDados.push(['motivoCancelamentoTexto', texto || null])
  }
  const pares = camposDados.map(([k]) => `'$.${k}', ?`).join(', ')
  const sql = `UPDATE pedidos SET status = ?, dados = json_set(COALESCE(dados, '{}'), ${pares}), atualizado_em = ? WHERE tenant_id = ? AND uuid = ? AND apagado_em IS NULL`
  const binds = [dados.status, ...camposDados.map(([, v]) => v)]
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
