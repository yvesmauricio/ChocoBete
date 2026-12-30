import { ref, computed, watch, onMounted, onActivated, onUnmounted } from 'vue'
import { listarPedidosCardapio } from '../db.js'
import { getNowLocal } from '../utils.js'
import { insumosParaRepor, listaCurta } from '../modules/painelSugestoes.js'
import { analisarReceitas } from './useAnaliseReceitas.js'
import { itemVisivel } from '../modules/navegacao.js'

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

/**
 * Pendências de ação imediata do Painel ("Atenção hoje").
 * Cada pendência zerada simplesmente não existe na lista — o template só faz v-for.
 *
 * @param {Object} s        store principal (useStore())
 * @param {Ref<Array>} modulos  telas liberadas para o perfil (a pendência só aparece se a tela de destino for acessível)
 * @returns {{ pendencias: ComputedRef<Array<{id, aba, tom, icone, titulo, detalhe}>> }}
 */
export function usePainelPendencias(s, modulos) {
  // Alertas de receita que a pessoa já dispensou em Receitas não voltam a aparecer aqui.
  const ignorados = ref(new Set())
  async function carregarIgnorados() {
    try { ignorados.value = new Set(((await s.getAnaliseIgnorados()) || []).filter(Boolean)) }
    catch { ignorados.value = new Set() }
  }
  onMounted(carregarIgnorados)
  watch(() => s.dadosVersao, carregarIgnorados)

  const repor = computed(() => insumosParaRepor(s.produtos))

  // Pedidos e lotes agendados: relidos sempre que o Painel volta à tela ou os dados mudam.
  const pedidos = ref([])
  const hoje = ref(getNowLocal().slice(0, 10))
  async function carregarDia() {
    hoje.value = getNowLocal().slice(0, 10)
    try { pedidos.value = await listarPedidosCardapio() } catch { pedidos.value = [] }
    try { await s.carregarProducoes(0) } catch { /* mantém o que já estava carregado */ }
  }
  const eventos = ['pedidos-site:novos', 'pedidos:atualizados']
  onMounted(() => { carregarDia(); eventos.forEach(e => window.addEventListener(e, carregarDia)) })
  onActivated(carregarDia)
  onUnmounted(() => eventos.forEach(e => window.removeEventListener(e, carregarDia)))
  watch(() => [s.dadosVersao, s.tab], () => { if (s.tab === 'painel') carregarDia() })

  const nomePedido = (p) => p.clienteNome || (p.origem === 'site' ? 'Site' : 'Balcão')
  const abertos = computed(() => pedidos.value.filter(p => p.status !== 'entregue' && p.status !== 'cancelado'))
  const atrasados = computed(() => abertos.value.filter(p => p.agendadoPara && p.agendadoPara < hoje.value))
  const entregasHoje = computed(() => abertos.value
    .filter(p => p.agendadoPara === hoje.value)
    .sort((a, b) => String(a.horaAgendada || '99').localeCompare(String(b.horaAgendada || '99'))))
  const semData = computed(() => abertos.value.filter(p => p.status === 'pendente'))
  // Pedidos já listados em "Próximas entregas" (PainelDia: 3 primeiros por data/hora)
  // não repetem no "Atenção hoje" — lá fica só o que não está naquela lista.
  const nasProximas = computed(() => new Set([...abertos.value]
    .sort((a, b) => `${a.agendadoPara || '9999'} ${a.horaAgendada || '99'}`.localeCompare(`${b.agendadoPara || '9999'} ${b.horaAgendada || '99'}`))
    .slice(0, 3).map(p => p.uuid)))
  const foraDasProximas = (lista) => lista.filter(p => !nasProximas.value.has(p.uuid))

  // Um lote = itens agendados com a mesma data de produção.
  const lotes = computed(() => [...new Set((s.producoes || []).filter(p => p.agendado).map(p => p.data_producao))])
  const lotesDeHoje = computed(() => lotes.value.filter(d => String(d || '').slice(0, 10) <= hoje.value))

  // Uma receita pode ter vários alertas: conta receitas, não alertas.
  const receitasParaConferir = computed(() => {
    let alertas = []
    try { alertas = analisarReceitas(s) } catch { /* análise indisponível: sem pendência */ }
    const vistas = new Map()
    for (const a of alertas) {
      if (a.gravidade !== 'alta' || ignorados.value.has(`${a.receitaId}|${a.tipo}`)) continue
      if (!vistas.has(a.receitaId)) vistas.set(a.receitaId, a)
    }
    return [...vistas.values()]
  })

  const pendencias = computed(() => {
    const out = []
    // A ordem desta lista é a ordem de urgência na tela.
    const pedido = (id, lista, tom, icone, um, varios) => {
      if (lista.length && itemVisivel('pedidos', modulos.value)) {
        out.push({ id, aba: 'pedidos', tom, icone, titulo: plural(lista.length, um, varios), detalhe: listaCurta(lista, nomePedido) })
      }
    }
    const producao = (qtd, um, varios, detalhe) => {
      if (qtd && itemVisivel('producao', modulos.value)) {
        out.push({ id: 'producao', aba: 'producao', tom: 'producao', icone: 'fas fa-industry', titulo: plural(qtd, um, varios), detalhe })
      }
    }
    pedido('atrasados', foraDasProximas(atrasados.value), 'atraso', 'fas fa-clock', 'pedido atrasado', 'pedidos atrasados')
    pedido('hoje', foraDasProximas(entregasHoje.value), 'receita', 'fas fa-bag-shopping', 'pedido para hoje', 'pedidos para hoje')
    producao(lotesDeHoje.value.length, 'lote para produzir agora', 'lotes para produzir agora', 'De hoje ou atrasado')
    pedido('semdata', foraDasProximas(semData.value), 'receita', 'fas fa-calendar-plus', 'pedido sem data', 'pedidos sem data')
    if (!lotesDeHoje.value.length) producao(lotes.value.length, 'lote a produzir', 'lotes a produzir', 'Próximos dias')
    if (repor.value.length && itemVisivel('insumos', modulos.value)) {
      const emb = repor.value.filter(p => p.tipo === 'embalagem').length
      const ing = repor.value.length - emb
      const ingredientes = plural(ing, 'ingrediente', 'ingredientes')
      const embalagens = plural(emb, 'embalagem', 'embalagens')
      const misto = ing > 0 && emb > 0
      out.push({
        id: 'estoque', aba: 'painel', atalho: 'compras', tom: 'estoque', icone: 'fas fa-boxes-stacked',
        titulo: `${misto ? plural(repor.value.length, 'item', 'itens') : ing ? ingredientes : embalagens} para repor`,
        detalhe: misto ? `${ingredientes} e ${embalagens}` : listaCurta(repor.value, p => p.nome),
      })
    }
    if (receitasParaConferir.value.length && itemVisivel('receitas', modulos.value)) {
      out.push({
        id: 'receitas', aba: 'receitas', tom: 'receita', icone: 'fas fa-scale-balanced',
        titulo: plural(receitasParaConferir.value.length, 'receita para conferir', 'receitas para conferir'),
        detalhe: listaCurta(receitasParaConferir.value, a => a.nome),
      })
    }
    return out
  })

  return { pendencias }
}
