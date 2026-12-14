<template>
  <section v-if="sugestoes.length" class="mel">
    <header class="mel-cab">
      <h3>Para melhorar</h3>
      <span>{{ sugestoes.length }} {{ sugestoes.length === 1 ? 'ponto' : 'pontos' }}</span>
    </header>
    <button v-for="x in sugestoes" :key="x.id" type="button" class="mel-linha" @click="s.setTab(x.aba)">
      <span class="mel-ico" :class="'mel-ico--' + x.tom"><i :class="x.icone"></i></span>
      <span class="mel-txt">
        <strong>{{ x.titulo }}</strong>
        <small>{{ x.detalhe }}</small>
      </span>
      <i class="fas fa-chevron-right mel-seta"></i>
    </button>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../store.js'
import { analisarReceitas } from '../composables/useAnaliseReceitas.js'

const s = useStore()
const MARGEM_MINIMA = 30 // % — abaixo disso o produto aparece como ponto de atenção

const vendaveis = computed(() => (s.receitas || []).filter(r => !r.eh_intermediaria && Number(r.preco_sugerido) > 0 && Number(r.rendimento) > 0))

const margemBaixa = computed(() => vendaveis.value
  .map(r => ({ r, pct: s.getLucroInfo(r).percentual }))
  .filter(x => x.pct < MARGEM_MINIMA)
  .sort((a, b) => a.pct - b.pct))

const estoqueBaixo = computed(() => (s.produtos || []).filter(p => Number(p.estoque_minimo) > 0 && Number(p.estoque_atual || 0) <= Number(p.estoque_minimo)))

const alertasReceita = computed(() => {
  try { return analisarReceitas(s) } catch { return [] }
})

const lista = (itens, f) => {
  const t = itens.slice(0, 3).map(f).join(', ')
  return itens.length > 3 ? `${t} e mais ${itens.length - 3}` : t
}

const sugestoes = computed(() => {
  const out = []
  if (estoqueBaixo.value.length) {
    out.push({ id: 'estoque', aba: 'insumos', tom: 'rep', icone: 'fas fa-boxes-stacked',
      titulo: `${estoqueBaixo.value.length} ${estoqueBaixo.value.length === 1 ? 'insumo para repor' : 'insumos para repor'}`,
      detalhe: lista(estoqueBaixo.value, p => p.nome) })
  }
  if (margemBaixa.value.length) {
    const neg = margemBaixa.value.filter(x => x.pct < 0).length
    out.push({ id: 'margem', aba: 'receitas', tom: 'preco', icone: 'fas fa-tag',
      titulo: `${margemBaixa.value.length} ${margemBaixa.value.length === 1 ? 'produto com margem baixa' : 'produtos com margem baixa'}`,
      detalhe: (neg ? `${neg} dando prejuízo · ` : `abaixo de ${MARGEM_MINIMA}% · `) + lista(margemBaixa.value, x => `${x.r.nome} (${Math.round(x.pct)}%)`) })
  }
  const altos = alertasReceita.value.filter(a => a.gravidade === 'alta')
  if (altos.length) {
    out.push({ id: 'receitas', aba: 'receitas', tom: 'rec', icone: 'fas fa-scale-balanced',
      titulo: `${altos.length} ${altos.length === 1 ? 'receita para conferir' : 'receitas para conferir'}`,
      detalhe: lista(altos, a => a.nome) })
  }
  return out
})
</script>

<style scoped>
.mel { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.mel-cab { display: flex; align-items: baseline; justify-content: space-between; }
.mel-cab h3 { margin: 0; font-size: 1.05rem; font-weight: 800; color: var(--brown-dark); }
.mel-cab span { font-size: .8rem; color: var(--muted); font-weight: 600; }
.mel-linha { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; border: 1px solid var(--border); border-radius: 14px; background: transparent; text-align: left; cursor: pointer; font-family: var(--font); }
.mel-linha:active { transform: scale(.985); }
.mel-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 12px; }
.mel-ico--rep { background: rgba(217,83,79,.12); color: #d9534f; }
.mel-ico--preco { background: var(--gold-bg); color: var(--gold-dark); }
.mel-ico--rec { background: var(--blue-bg); color: var(--blue); }
.mel-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mel-txt strong { font-size: .95rem; color: var(--brown-dark); }
.mel-txt small { font-size: .78rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mel-seta { color: var(--muted); font-size: .75rem; }
</style>
