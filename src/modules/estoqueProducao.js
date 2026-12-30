// Conferência de estoque antes de concluir produção + conta do déficit.
// Funções puras (sem banco/tela) para poder testar.
//
// Regra do negócio: estoque zerado, negativo ou vencido NUNCA trava a
// produção. A tela só avisa (falta/vencido) e a pessoa confirma e produz;
// o que faltar vira "déficit" lembrado, para o estorno devolver só o que
// de fato saiu e a próxima compra/contagem acertar a conta.
import { arredondar, arredondarCima, casasEstoque } from '../utils.js'
import { diasParaVencer, formatarDataBR, hojeLocal } from './validade.js'

const fmtQtd = (v) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })

/**
 * Compara o que a produção precisa com o saldo atual.
 * uso = [{ id, nome, total, unidade }] (insumos já expandidos).
 * Devolve { faltas, vencidos, temAviso } — nunca bloqueia nada.
 */
export function conferirEstoqueProducao(uso, produtos, hoje = hojeLocal()) {
  const faltas = []
  const vencidos = []
  for (const item of uso || []) {
    const prod = (produtos || []).find(p => p.uuid === item.id)
    if (!prod) continue
    const casas = casasEstoque(prod.unidade_base)
    const necessario = arredondarCima(Number(item.total) || 0, casas)
    const estoque = Math.max(0, Number(prod.estoque_atual) || 0)
    if (necessario > estoque) {
      faltas.push({
        id: prod.uuid, nome: prod.nome, unidade: prod.unidade_base || item.unidade || '',
        necessario, estoque, falta: arredondar(necessario - estoque, casas),
      })
    }
    const dias = diasParaVencer(prod.validade, hoje)
    if (dias !== null && dias < 0 && estoque > 0) {
      vencidos.push({
        id: prod.uuid, nome: prod.nome, unidade: prod.unidade_base || item.unidade || '',
        estoque, validade: prod.validade, dias,
      })
    }
  }
  return { faltas, vencidos, temAviso: faltas.length > 0 || vencidos.length > 0 }
}

/** Texto do aviso discreto ('' quando está tudo certo). */
export function textoAvisoEstoque(conferencia) {
  if (!conferencia?.temAviso) return ''
  const linhas = []
  for (const f of conferencia.faltas) {
    linhas.push(`• Faltam ${fmtQtd(f.falta)} ${f.unidade} de ${f.nome} (tem ${fmtQtd(f.estoque)}, precisa ${fmtQtd(f.necessario)})`)
  }
  for (const v of conferencia.vencidos) {
    linhas.push(`• ${v.nome} está vencido (validade ${formatarDataBR(v.validade)}) — confira antes de usar`)
  }
  linhas.push('Você pode concluir mesmo assim: o que faltar fica registrado para acertar na próxima compra ou contagem.')
  return linhas.join('\n')
}

/**
 * Aplica um movimento (delta: negativo = baixa, positivo = devolução) ao
 * saldo de um insumo, mantendo a representação saldo >= 0 + déficit.
 * `deficitOutros` é o déficit de OUTROS lotes/legado, que não muda aqui;
 * o déficit deste lote é recalculado. O saldo efetivo (saldo − déficit
 * total) muda exatamente `delta` — é isso que torna baixa, edição (delta)
 * e estorno consistentes entre si.
 */
export function aplicarMovimentoEstoque({ saldo, deficitLoteAtual = 0, deficitOutros = 0, delta, casas = 0 }) {
  const outros = Math.max(0, Number(deficitOutros) || 0)
  const atual = Math.max(0, Number(deficitLoteAtual) || 0)
  const efetivo = (Math.max(0, Number(saldo) || 0) - outros - atual) + (Number(delta) || 0)
  // Com outros lotes devendo, o saldo pode ficar positivo cobrindo parte da
  // dívida deles; o déficit DESTE lote é só o que passar disso.
  const saldoNovo = arredondar(Math.max(0, efetivo + outros), casas)
  const deficitLote = arredondar(Math.max(0, -(efetivo + outros)), casas)
  return { saldo: saldoNovo, deficitLote }
}
