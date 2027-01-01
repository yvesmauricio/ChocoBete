// modules/acoesSemana.js
// "Ações da semana" da Inteligência: transforma as análises que já existem
// (fiado, clientes, extrato, produtos, produção e DAS) em 3–5 tarefas com
// valor estimado e botão. Funções PURAS — a tela só carrega os dados, mostra
// os cartões e executa o destino que cada ação indica.
//
// Regra de ouro: custo/margem nunca entram em texto para cliente. Impacto é
// leitura interna do Admin (caixa protegido, sobra estimada), não mensagem.

import { categoriaDoItem, diasEntre, norm, somaDias } from './guiaNegocio.js'
import { estaAberto } from './fiadoAberto.js'

const c2 = (n) => Math.round((Number(n) || 0) * 100) / 100
const dia = (iso) => String(iso || '').slice(0, 10)
const R = (n) => 'R$ ' + c2(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const primeiroNome = (nome) => String(nome || '').trim().split(/\s+/)[0] || 'cliente'

/** Domingo de Páscoa (computus gregoriano), em AAAA-MM-DD. */
export function domingoDePascoa(ano) {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const diaMes = ((h + l - 7 * m + 114) % 31) + 1
  return `${ano}-${String(mes).padStart(2, '0')}-${String(diaMes).padStart(2, '0')}`
}

function receitaPorMes(financeiro) {
  const meses = new Map()
  for (const e of financeiro || []) {
    if (e.categoria !== 'Receita de Vendas' || !(Number(e.valor) > 0)) continue
    const mes = dia(e.data).slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(mes)) continue
    meses.set(mes, c2((meses.get(mes) || 0) + Number(e.valor)))
  }
  return meses
}

function acaoCobrar({ fiados, clientes, hoje }) {
  let vencido = 0
  let aVencer30 = 0
  let qtdVencidas = 0
  let qtdAVencer = 0
  for (const f of fiados || []) {
    if (!estaAberto(f) || !f.dataVenc) continue
    const saldo = Number(f.saldo || 0)
    if (!(saldo > 0)) continue
    const venc = dia(f.dataVenc)
    if (venc < hoje) { vencido += saldo; qtdVencidas++ }
    else if (venc <= somaDias(hoje, 30)) { aVencer30 += saldo; qtdAVencer++ }
  }
  vencido = c2(vencido); aVencer30 = c2(aVencer30)
  if (!(vencido > 0)) return null
  const devedores = (clientes || []).filter(c => !c.arquivado && c.saldoAtrasado > 0)
    .sort((a, b) => b.saldoAtrasado - a.saldoAtrasado)
  const nomes = devedores.slice(0, 3).map(c => `${primeiroNome(c.nome)} (${R(c.saldoAtrasado)})`).join(', ')
  return {
    id: `cobrar:${devedores.map(c => c.id).join('-')}:${vencido}`,
    tipo: 'cobrar', icone: 'fa-hand-holding-dollar', urgencia: 'alta', score: 110,
    titulo: `Cobrar ${R(vencido)} vencidos`,
    texto: `${qtdVencidas} ${qtdVencidas === 1 ? 'venda vencida' : 'vendas vencidas'}${nomes ? `: ${nomes}` : ''}.` +
      (aVencer30 > 0 ? ` Outros ${R(aVencer30)} vencem nos próximos 30 dias (${qtdAVencer} ${qtdAVencer === 1 ? 'venda' : 'vendas'}) — lembrar agora protege esse caixa.` : ''),
    impacto: vencido,
    impactoRotulo: `${R(vencido)} de caixa agora${aVencer30 > 0 ? ` · ${R(aVencer30)} protegidos` : ''}`,
    acao: { tipo: 'cobrancas', rotulo: 'Abrir cobranças' },
  }
}

function acaoReativar({ sumiram }) {
  const lista = [...(sumiram || [])].filter(c => !c.inativo && !c.arquivado).sort((a, b) => b.totalComprado - a.totalComprado)
  if (!lista.length) return null
  // Ritmo antigo: ticket ÷ frequência. Meta realista = um terço voltar.
  const potencialMes = c2(lista.reduce((s, c) => s + (c.freqDias > 0 ? (c.ticket / c.freqDias) * 30 : c.ticket), 0))
  const impacto = Math.round(potencialMes / 3)
  const primeiro = lista[0]
  return {
    id: `reativar:${lista.map(c => c.id).join('-')}`,
    tipo: 'reativar', icone: 'fa-user-clock', urgencia: 'media', score: 82,
    titulo: lista.length === 1 ? 'Reativar 1 cliente que sumiu' : `Reativar ${lista.length} clientes que sumiram`,
    texto: `${lista.slice(0, 3).map(c => `${primeiroNome(c.nome)} (${c.diasSemComprar}d sem comprar)`).join(', ')}` +
      `${lista.length > 3 ? ` e mais ${lista.length - 3}` : ''}. Eram bons pagadores e pararam além do ritmo deles. ` +
      `No ritmo antigo, juntos valiam cerca de ${R(potencialMes)}/mês; se um terço voltar, já são ≈ ${R(impacto)}/mês.`,
    impacto,
    impactoRotulo: `≈ ${R(impacto)}/mês se um terço voltar`,
    cliente: primeiro,
    acao: { tipo: 'whatsapp-sumido', rotulo: `Chamar ${primeiroNome(primeiro.nome)} no WhatsApp` },
    acaoSecundaria: { tipo: 'lista-sumidos', rotulo: 'Ver a lista' },
  }
}

function acaoPascoa({ financeiro, hoje }) {
  const ano = Number(dia(hoje).slice(0, 4))
  let pascoa = domingoDePascoa(ano)
  if (diasEntre(hoje, pascoa) < 0) pascoa = domingoDePascoa(ano + 1)
  const faltam = diasEntre(hoje, pascoa)
  if (faltam < 0 || faltam > 110) return null

  // Referência: o mês da Páscoa passada contra a média dos outros meses
  // daquele ano (só meses com receita registrada no extrato).
  const pascoaPassada = domingoDePascoa(Number(pascoa.slice(0, 4)) - 1)
  const mesPascoa = pascoaPassada.slice(0, 7)
  const meses = receitaPorMes(financeiro)
  const receitaPascoa = meses.get(mesPascoa) || 0
  const outros = [...meses.entries()]
    .filter(([mes]) => mes.startsWith(mesPascoa.slice(0, 4)) && mes !== mesPascoa)
    .map(([, valor]) => valor)
  const mediaOutros = outros.length ? c2(outros.reduce((s, v) => s + v, 0) / outros.length) : 0
  const premio = receitaPascoa > 0 && mediaOutros > 0 ? c2(receitaPascoa - mediaOutros) : 0
  const dataBR = pascoa.split('-').reverse().join('/')
  return {
    id: `pascoa:${pascoa.slice(0, 4)}`,
    tipo: 'pascoa', icone: 'fa-egg', urgencia: faltam <= 45 ? 'alta' : 'media', score: faltam <= 45 ? 96 : 78,
    titulo: `Preparar a Páscoa (${dataBR})`,
    texto: premio > 0
      ? `Faltam ${faltam} dias. Na Páscoa passada o mês rendeu ${R(receitaPascoa)}, cerca de ${R(premio)} acima da média dos outros meses. Começar agora — pré-venda com sinal, cardápio pronto e produção planejada — protege esse mês.`
      : `Faltam ${faltam} dias. Começar agora — pré-venda com sinal, cardápio pronto e produção planejada — evita correria e venda perdida na semana santa.`,
    impacto: premio > 0 ? premio : null,
    impactoRotulo: premio > 0 ? `≈ ${R(premio)} acima de um mês comum` : 'maior data do ano para encomendas',
    acao: { tipo: 'cardapio-edicao', rotulo: 'Abrir o cardápio' },
  }
}

function acaoBolo({ produtos, producao, hoje }) {
  const bolo = (produtos || []).find(p => norm(p.nome) === 'bolo' || categoriaDoItem({ nome: p.nome }).fam === 'bolo')
  if (!bolo || !(bolo.qtd >= 5) || !(bolo.faturamento > 0)) return null
  const registrado = (producao?.categorias || []).find(c => c.fam === 'bolo')
  if (registrado && registrado.mediaSemana > 0) return null
  const impacto = bolo.sobra > 0 ? Math.round(bolo.sobra * 2 * 4.33) : null
  const receitaExtra = Math.round((bolo.precoMedio || 0) * 2 * 4.33)
  return {
    id: `bolo-producao:${dia(hoje).slice(0, 7)}`,
    tipo: 'bolo', icone: 'fa-cake-candles', urgencia: 'media', score: 74,
    titulo: 'Registrar a produção de bolos da Bete',
    texto: `Bolo vendeu ${bolo.qtd} un e faturou ${R(bolo.faturamento)} nos últimos 90 dias, mas a produção dele ainda não está sendo lançada. ` +
      'Quando a Bete fizer bolo, lançar a produção ajuda a enxergar custo, rendimento e quebra reais — e a recalcular a receita com calma, pesando junto com ela.',
    impacto,
    impactoRotulo: impacto
      ? `+2 bolos/semana ≈ ${R(impacto)}/mês de sobra estimada`
      : `+2 bolos/semana ≈ ${R(receitaExtra)}/mês de receita`,
    acao: { tipo: 'producao', rotulo: 'Abrir Produção' },
  }
}

function acaoDas({ das }) {
  if (!das?.temHistorico) return null
  if (das.atrasadas?.length) {
    const total = das.valor > 0 ? c2(das.valor * das.atrasadas.length) : null
    return {
      id: `das:${das.atrasadas.map(c => c.ym).join('-')}`,
      tipo: 'das', icone: 'fa-file-invoice-dollar', urgencia: 'alta', score: 104,
      titulo: das.atrasadas.length === 1 ? 'Regularizar 1 DAS em aberto' : `Regularizar ${das.atrasadas.length} DAS em aberto`,
      texto: `O mais antigo está vencido há ${das.atrasadas[0].diasAtraso} ${das.atrasadas[0].diasAtraso === 1 ? 'dia' : 'dias'}` +
        `${total ? `; referência de ${R(total)} no total, mais multa e juros` : ''}. Se algum já foi pago por outra conta, marque no Financeiro para a leitura ficar certa.`,
      impacto: total,
      impactoRotulo: total ? `${R(total)} + juros para estancar` : 'evita multa e juros maiores',
      acao: { tipo: 'financeiro', rotulo: 'Abrir Financeiro' },
    }
  }
  if (das.proxima && das.diasParaVencer <= 5) {
    return {
      id: `das:${das.proxima.ym}`,
      tipo: 'das', icone: 'fa-file-invoice-dollar', urgencia: 'media', score: 88,
      titulo: das.diasParaVencer === 0 ? 'DAS vence hoje' : `DAS vence em ${das.diasParaVencer} ${das.diasParaVencer === 1 ? 'dia' : 'dias'}`,
      texto: `${das.valor ? `Separe cerca de ${R(das.valor)}. ` : ''}Pagar em dia mantém o MEI regular e evita multa.`,
      impacto: das.valor > 0 ? c2(das.valor) : null,
      impactoRotulo: das.valor > 0 ? `${R(das.valor)} para separar` : 'evita multa',
      acao: { tipo: 'financeiro', rotulo: 'Abrir Financeiro' },
    }
  }
  return null
}

/** Monta as ações da semana (no máximo 5, ordenadas por urgência/valor). */
export function montarAcoesSemana({ hoje, fiados = [], clientes = [], sumiram = [], financeiro = [], produtos = [], producao = null, das = null, temCadastro = false }) {
  // Quem não cadastrou nada não recebe ação: nem a Páscoa, que nascia só
  // da data do calendário e falava de ovo/campanha para uma confeitaria
  // que ainda nem existe no app. Com qualquer dado ou cadastro, volta.
  const temDado = temCadastro || fiados.length || clientes.length || sumiram.length
    || financeiro.length || produtos.length || das?.temHistorico
  if (!temDado) return []
  return [
    acaoCobrar({ fiados, clientes, hoje }),
    acaoDas({ das }),
    acaoPascoa({ financeiro, hoje }),
    acaoReativar({ sumiram }),
    acaoBolo({ produtos, producao, hoje }),
  ].filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 5)
}

/**
 * Estado guardado pela tela: { [idDaAcao]: { estado, ate } }.
 * Adiar esconde por 7 dias; dispensar, por 30 — se a condição continuar
 * existindo depois disso, a ação volta (nada some para sempre em silêncio).
 * Se o fato mudar (outro valor, outros clientes), o id muda e ela reaparece.
 */
export function filtrarAcoesSemana(acoes, estado = {}, hoje) {
  const visiveis = []
  const escondidas = []
  for (const acao of acoes || []) {
    const marca = estado?.[acao.id]
    if (marca?.ate && marca.ate > hoje) escondidas.push(acao)
    else visiveis.push(acao)
  }
  return { visiveis, escondidas }
}

export function marcarAcaoSemana(estado = {}, id, tipo, hoje) {
  const dias = tipo === 'dispensada' ? 30 : 7
  return { ...(estado || {}), [id]: { estado: tipo, ate: somaDias(hoje, dias), em: hoje } }
}
