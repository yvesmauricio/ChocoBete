import { montarEtiquetasProducao } from '../modules/etiquetasProducao.js'
import { imprimirEtiquetas, gerarPdfEtiquetas, lerMetodo, carregarPrefsEtiquetas } from './useEtiquetasPdf.js'
import { modeloAtual, lerPosicao, patchPosicao } from './etiquetasModelos.js'
import { templateDoUso, globaisDaLoja } from './etiquetasTemplate.js'
import { camposDaReceita, camposUsadosPeloTemplate, proximoLote, dataISO, lerDataISO } from './etiquetasCampos.js'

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
  // Template de "Produção" (se a loja escolheu um). Se ele imprime a validade, o prazo conta do preparo do recheio.
  const template = templateDoUso(s.company, 'producao')
  const campoRecheio = template && camposUsadosPeloTemplate(template).has('validade')
    ? { rotulo: 'Data em que o recheio foi feito', valor: dataISO(new Date()), max: dataISO(new Date()) }
    : null
  const okResumo = await confirm.ask(
    `${total} etiqueta${total > 1 ? 's' : ''} de produção. ${resumo}`,
    { title: 'Etiquetas da produção', icon: 'fas fa-tags', type: 'primary', confirmLabel: 'Imprimir', campoData: campoRecheio }
  )
  if (!okResumo) return { ok: false, cancelado: true }

  // Folha em uso e posição nela (mesma "próxima etiqueta livre" da tela de Etiquetas)
  const modelo = modeloAtual(s.company)
  let startPos = lerPosicao(s.company, modelo) - 1
  if (startPos > 0) {
    const escolhaFolha = await confirm.ask(
      `A próxima etiqueta livre é a ${startPos + 1}. Toque em "Continuar" para reaproveitar a folha atual ou em "Nova folha" para recomeçar da primeira etiqueta.`,
      { title: 'Como deseja imprimir?', icon: 'fas fa-tags', type: 'primary', confirmLabel: 'Continuar', alternativaLabel: 'Nova folha', cancelLabel: 'Agora não' }
    )
    if (!escolhaFolha) return { ok: false, cancelado: true } // saída neutra: não imprime
    if (escolhaFolha !== true) startPos = 0
  }

  // Com template: fabricação = hoje, lote automático do dia, quantidade da linha
  let cells = etiquetas
  let opcoes = null
  let loteUsado = null
  if (template) {
    const hoje = new Date()
    loteUsado = proximoLote(hoje, s.company.etiqueta_lote_ultimo)
    const porUuid = new Map((s.receitas || []).map(r => [r.uuid, r]))
    cells = etiquetas.map(e => ({
      sabor: e.sabor,
      contato: '',
      campos: {
        ...camposDaReceita(porUuid.get(e.receitaId), { fabricacao: hoje, dataRecheio: campoRecheio?.valor ? lerDataISO(campoRecheio.valor) : null, lote: loteUsado.lote, responsavel: s.company.etiqueta_responsavel }),
        quantidade: e.destaque ? e.contato : ''
      }
    }))
    opcoes = { template, globais: globaisDaLoja(s.company), logo: s.company.logo || '' }
  }

  await carregarPrefsEtiquetas()
  const forma = lerMetodo()
  const gerar = forma === 'pdf' ? gerarPdfEtiquetas : imprimirEtiquetas
  // sem loader global: impressão direta e Compartilhar abrem telas do Android e podem ficar pendentes
  const r = await gerar(cells, '', startPos, 'etiquetas-producao', null, null, modelo, opcoes)

  if (r.ok) {
    const patch = patchPosicao(s.company, modelo, r.novaPosicao)
    // o lote do dia só avança se o template realmente imprimiu {lote}
    if (template && loteUsado && camposUsadosPeloTemplate(template).has('lote')) patch.etiqueta_lote_ultimo = loteUsado.estado
    s.saveCompany(patch)
    const verbo = forma === 'direta' ? 'Impressão aberta' : 'Etiqueta gerada'
    s.notify(`${verbo}! ${r.totalFolhas} folha${r.totalFolhas > 1 ? 's' : ''}. Próxima posição: ${r.novaPosicao}.`)
  } else {
    s.notify(r.erro || 'Não foi possível gerar as etiquetas.', 'error')
  }
  return r
}
