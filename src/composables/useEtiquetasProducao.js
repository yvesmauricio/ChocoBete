import { montarEtiquetasProducao } from '../modules/etiquetasProducao.js'
import { imprimirEtiquetas, gerarPdfEtiquetas, lerMetodo, carregarPrefsEtiquetas } from './useEtiquetasPdf.js'
import { modeloAtual, lerPosicao, patchPosicao } from './etiquetasModelos.js'

/**
 * Imprime as etiquetas de controle da produção (trufa = 1 por forma, só o sabor;
 * demais = sabor + quantidade). Usa a mesma folha (o modelo escolhido na tela de Etiquetas), a mesma
 * "próxima posição livre" dessa folha e a mesma forma de imprimir (direto / PDF) escolhida em Ajustes › Sistema.
 *
 * @param {object} s        store do app (precisa de s.receitas, s.company, s.saveCompany, s.notify, s.loading)
 * @param {object} confirm  useConfirm()
 * @param {Array}  itens    linhas de produção a etiquetar
 */
export async function imprimirEtiquetasProducao(s, confirm, itens) {
  const { etiquetas, linhas } = montarEtiquetasProducao(itens, s.receitas)
  if (!etiquetas.length) {
    s.notify('Não há etiquetas de produção para gerar (itens sem quantidade ou só receitas intermediárias).', 'error')
    return { ok: false }
  }

  const resumo = linhas.map(l => `${l.sabor}: ${l.rotuloQtd}${l.tipo === 'forma' ? ' → ' + l.etiquetas + ' etiqueta' + (l.etiquetas > 1 ? 's' : '') : ''}`).join(' · ')
  const total = etiquetas.length
  const okResumo = await confirm.ask(
    `${total} etiqueta${total > 1 ? 's' : ''} de produção. ${resumo}`,
    { title: 'Etiquetas da produção', icon: 'fas fa-tags', type: 'primary', confirmLabel: 'Imprimir' }
  )
  if (!okResumo) return { ok: false, cancelado: true }

  // Folha em uso e posição nela (mesma "próxima etiqueta livre" da tela de Etiquetas)
  const modelo = modeloAtual(s.company)
  let startPos = lerPosicao(s.company, modelo) - 1
  if (startPos > 0) {
    const continuar = await confirm.ask(
      `A próxima etiqueta livre é a ${startPos + 1}. Toque em "Continuar" para reaproveitar a folha atual ou em "Nova folha" para recomeçar da primeira etiqueta.`,
      { title: 'Como deseja imprimir?', icon: 'fas fa-tags', type: 'primary', confirmLabel: 'Continuar', cancelLabel: 'Nova folha' }
    )
    if (!continuar) startPos = 0
  }

  await carregarPrefsEtiquetas()
  const forma = lerMetodo()
  const gerar = forma === 'pdf' ? gerarPdfEtiquetas : imprimirEtiquetas
  // sem loader global: impressão direta e Compartilhar abrem telas do Android e podem ficar pendentes
  const r = await gerar(etiquetas, '', startPos, 'etiquetas-producao', null, null, modelo)

  if (r.ok) {
    s.saveCompany(patchPosicao(s.company, modelo, r.novaPosicao))
    const verbo = forma === 'direta' ? 'Impressão aberta' : 'Etiqueta gerada'
    s.notify(`${verbo}! ${r.totalFolhas} folha${r.totalFolhas > 1 ? 's' : ''}. Próxima posição: ${r.novaPosicao}.`)
  } else {
    s.notify(r.erro || 'Não foi possível gerar as etiquetas.', 'error')
  }
  return r
}
