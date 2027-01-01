// Ajuste de estoque SEM compra e SEM efeito financeiro.
//
// Corrige o saldo de um insumo (retirada/perda, acerto de contagem, entrada sem
// compra) e guarda um registro do que foi feito. NÃO mexe em: financeiro,
// historico_precos (compras), produções, custo das receitas nem preço do insumo.
// O valor da retirada/perda é só uma ESTIMATIVA informativa (quantidade × preço
// atual) — a compra já foi lançada quando o produto entrou, então lançar outra
// despesa aqui contaria o mesmo dinheiro duas vezes.
//
// Os registros ficam na tabela `config` (chave abaixo) como objeto {id: registro},
// formato que o merge entre aparelhos combina item a item, sem mudar o banco.
import { db, configGet, anexarOperacao } from '../db.js'
import { arredondar, casasEstoque } from '../utils.js'

export const CFG_AJUSTES = 'ajustes_estoque'

export const TIPOS_AJUSTE = [
  { id: 'retirada', label: 'Retirada ou perda', icone: 'fa-arrow-right-from-bracket',
    pergunta: 'Quanto saiu?', ajuda: 'Saiu do estoque sem ser produção: alguém pegou, estragou, caiu...' },
  { id: 'contagem', label: 'Acerto de contagem', icone: 'fa-scale-balanced',
    pergunta: 'Quanto tem de verdade agora?', ajuda: 'Você pesou/contou e o saldo do sistema está diferente.' },
  { id: 'entrada', label: 'Entrada sem compra', icone: 'fa-arrow-right-to-bracket',
    pergunta: 'Quanto entrou?', ajuda: 'Entrou sem ser compra: doação, devolução, sobra que reaproveitou...' }
]

export const MOTIVOS_RETIRADA = ['Consumo fora da produção', 'Perda / estragou', 'Outro']

const MOTIVO_FIXO = { contagem: 'Acerto de contagem', entrada: 'Entrada sem compra' }

/** Resultado de um ajuste, sem gravar nada (usado no preview e no registro).
 *  `valor` é na unidade-base do insumo (g, ml, un). Nunca deixa o saldo negativo. */
export function calcularAjuste({ tipo, valor, saldo }) {
  const s = Math.max(0, Number(saldo) || 0)
  const v = Number(valor)
  if (!Number.isFinite(v) || v < 0 || (tipo !== 'contagem' && v === 0)) {
    return { valido: false, delta: 0, saldoDepois: s, limitado: false }
  }
  let alvo
  if (tipo === 'retirada') alvo = s - v
  else if (tipo === 'entrada') alvo = s + v
  else alvo = v // contagem: o valor informado é o novo saldo
  const limitado = alvo < 0
  const saldoDepois = Math.max(0, alvo)
  const delta = saldoDepois - s
  return { valido: delta !== 0, delta, saldoDepois, limitado }
}

async function lerTodos() {
  const mapa = await configGet(CFG_AJUSTES, null)
  return mapa && typeof mapa === 'object' ? mapa : {}
}

/** Ajustes de um insumo, do mais recente para o mais antigo. */
export async function lerAjustes(produtoUuid) {
  const todos = await lerTodos()
  return Object.values(todos)
    .filter(r => r && r.produto_uuid === produtoUuid)
    .sort((a, b) => String(b.data).localeCompare(String(a.data)))
}

/** Grava o novo saldo e o registro do ajuste. Devolve o registro criado. */
export async function registrarAjuste(s, produto, { tipo, valor, motivo = '', obs = '' }) {
  const prod = s.produtos.find(p => p.uuid === produto.uuid)
  if (!prod) throw new Error('Insumo não encontrado.')
  if (!TIPOS_AJUSTE.some(t => t.id === tipo)) throw new Error('Tipo de ajuste inválido.')

  const saldoAntes = Math.max(0, Number(prod.estoque_atual) || 0)
  const casas = casasEstoque(prod.unidade_base)
  const r = calcularAjuste({ tipo, valor: arredondar(valor, casas), saldo: saldoAntes })
  if (!r.valido) throw new Error('Esse ajuste não muda o saldo.')

  const precoUnit = s.getPrecoUnitarioInsumo ? s.getPrecoUnitarioInsumo(prod) : 0
  const registro = {
    id: globalThis.crypto?.randomUUID ? crypto.randomUUID() : `aj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    produto_uuid: prod.uuid,
    produto_nome: prod.nome,
    data: new Date().toISOString(),
    tipo,
    motivo: MOTIVO_FIXO[tipo] || motivo || MOTIVOS_RETIRADA[0],
    obs: String(obs || '').trim(),
    unidade: prod.unidade_base || 'un',
    delta: r.delta,
    saldo_antes: saldoAntes,
    saldo_depois: r.saldoDepois,
    preco_unitario: precoUnit,
    valor_estimado: r.delta * precoUnit // negativo = perda; só informativo
  }

  // Só o saldo do insumo muda (mesmo caminho da baixa automática da produção:
  // não passa por salvarProduto, que trataria um aumento como compra).
  // Saldo, registro e déficit gravam numa transação só.
  await db.transaction('rw', db.produtos, db.config, db.fila_operacoes, db.meta_sync, async () => {
    const patch = { estoque_atual: r.saldoDepois }
    // Zerou: a validade antiga não ressuscita numa entrada depois (C14).
    if (r.saldoDepois === 0 && prod.validade) patch.validade = null
    await db.produtos.update(prod.uuid, patch)
    if (patch.validade === null) prod.validade = null

    // C5: acerto de contagem diz quanto tem DE VERDADE — o déficit lembrado
    // das produções sem estoque fica reconciliado (zerado) para este insumo,
    // senão o estorno de uma produção antiga devolveria a menos/maior.
    // Entrada/retirada são relativas e não mexem no déficit.
    if (tipo === 'contagem') {
      let reconciliado = 0
      for (const chave of ['estoque_deficit', 'estoque_deficit_lotes']) {
        const row = await db.config.get(chave)
        const mapa = (row?.valor && typeof row.valor === 'object') ? row.valor : {}
        if (chave === 'estoque_deficit') {
          reconciliado += Number(mapa[prod.uuid]) || 0
          delete mapa[prod.uuid]
        } else {
          for (const lote of Object.values(mapa)) {
            reconciliado += Number(lote?.[prod.uuid]) || 0
            if (lote) delete lote[prod.uuid]
          }
          for (const [l, lote] of Object.entries(mapa)) if (!Object.keys(lote || {}).length) delete mapa[l]
        }
        await db.config.put({ chave, valor: mapa })
      }
      if (reconciliado > 0) registro.deficit_reconciliado = reconciliado
    }

    const rowAj = await db.config.get(CFG_AJUSTES)
    const todos = (rowAj?.valor && typeof rowAj.valor === 'object') ? rowAj.valor : {}
    todos[registro.id] = registro
    await db.config.put({ chave: CFG_AJUSTES, valor: todos })
    // Ajuste é fato de estoque (entrada/retirada/contagem), não compra.
    await anexarOperacao({
      tipo: 'estoque.ajuste', entidade: 'insumo', entidade_uuid: prod.uuid,
      payload: { registro, delta: r.delta, saldo_apos: r.saldoDepois },
    })
    await anexarOperacao({
      tipo: 'config.alterar', entidade: 'config', entidade_uuid: CFG_AJUSTES,
      payload: { chave: CFG_AJUSTES, valor: todos },
    })
  })
  prod.estoque_atual = r.saldoDepois
  s.agendarSync?.()
  return registro
}

/** Total estimado (R$, positivo) do que saiu do estoque num mês — só informativo. */
export function totalPerdasMes(ajustes, ano, mes) {
  return ajustes
    .filter(a => a.delta < 0)
    .filter(a => { const d = new Date(a.data); return d.getFullYear() === ano && d.getMonth() === mes })
    .reduce((acc, a) => acc + Math.abs(a.valor_estimado || 0), 0)
}
