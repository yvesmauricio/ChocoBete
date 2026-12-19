import { ref, computed, watch, onMounted } from 'vue'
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
    if (repor.value.length && itemVisivel('insumos', modulos.value)) {
      out.push({
        id: 'estoque', aba: 'insumos', tom: 'estoque', icone: 'fas fa-boxes-stacked',
        titulo: plural(repor.value.length, 'insumo para repor', 'insumos para repor'),
        detalhe: listaCurta(repor.value, p => p.nome),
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
