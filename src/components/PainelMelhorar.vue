<template>
  <section class="mel" aria-labelledby="mel-tit">
    <header class="mel-cab">
      <h3 id="mel-tit">Para depois</h3>
      <span v-if="sugestoes.length">{{ sugestoes.length }} {{ sugestoes.length === 1 ? 'ponto' : 'pontos' }}</span>
    </header>
    <p v-if="!sugestoes.length" class="mel-ok">
      <i class="fas fa-circle-check" aria-hidden="true"></i>
      Tudo em dia: nenhuma margem baixa e nenhuma receita para conferir.
    </p>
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
import { MARGEM_LIMITES, margemAbaixoDoMinimo } from '../modules/margem.js'
import { listaCurta as lista } from '../modules/painelSugestoes.js'

const s = useStore()
const MARGEM_MINIMA = MARGEM_LIMITES.atencao // % — abaixo disso a margem é "baixa" (modules/margem.js)

const vendaveis = computed(() => (s.receitas || []).filter(r => !r.eh_intermediaria && Number(r.preco_sugerido) > 0 && Number(r.rendimento) > 0))

const margemBaixa = computed(() => vendaveis.value
  .map(r => ({ r, pct: s.getLucroInfo(r).percentual }))
  .filter(x => margemAbaixoDoMinimo(x.pct))
  .sort((a, b) => a.pct - b.pct))

const alertasReceita = computed(() => {
  try { return analisarReceitas(s) } catch { return [] }
})

const sugestoes = computed(() => {
  const out = []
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
  // "Depois": só o que pode esperar (o que é para agora, incluindo repor insumos, fica em Hoje)
  return out.slice(0, 3)
})
</script>

<style scoped>
/* Pontos de atenção: lista sobre o papel, sem caixa. O ícone herda a cor da marca; quem pede
   ação mais urgente (estoque) ganha a cor de alerta. */
.mel { display: flex; flex-direction: column; }
.mel-cab { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.mel-cab h3 { margin: 0; font: 400 1.3rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
.mel-cab span { font-size: var(--fs-mini); color: var(--muted); font-weight: 600; }
.mel-linha { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 64px; padding: 11px 2px; border: 0; border-top: 1px solid var(--border); background: transparent; text-align: left; cursor: pointer; font-family: var(--font); }
.mel-cab + .mel-linha { border-top-color: var(--border2); }
.mel-linha:active { background: var(--cream-deep); }
.mel-linha:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: -2px; border-radius: 10px; }
.mel-ico { flex-shrink: 0; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; background: var(--cream-deep); color: var(--brown-mid); font-size: .95rem; }
.mel-ico--preco { background: var(--gold-bg); color: var(--gold-dark); }
.mel-ico--rec { background: var(--cream-deep); color: var(--brown-mid); }
.mel-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mel-txt strong { font-size: .97rem; font-weight: 800; color: var(--brown-dark); }
.mel-txt small { font-size: var(--fs-mini); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mel-ok { display: flex; align-items: center; gap: 12px; margin: 0; padding: 14px 2px; border-top: 1px solid var(--border2); font-size: .95rem; line-height: 1.45; color: var(--brown-mid); }
.mel-ok i { color: var(--green); font-size: 1.1rem; flex-shrink: 0; }
.mel-seta { color: var(--text-faint); font-size: var(--fs-mini); }
</style>
