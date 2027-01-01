<template>
  <!--
    Painel "Total para pesar" (consolidado do lote) — somente leitura.
    Usado em Produzir (Cozinha) e em Produções, para os dois terem o mesmo visual.
    Se `checklist` for passado (id → true/false), mostra o progresso da pesagem.
  -->
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="aberto" class="pp-overlay" @click.self="$emit('fechar')">
        <div class="pp-sheet" role="dialog" aria-modal="true" aria-label="Total para pesar">

          <header class="pp-hdr">
            <div class="pp-hdr-txt">
              <h3>Total para pesar</h3>
              <p v-if="resumo" class="pp-resumo">{{ resumo }}</p>
            </div>
            <button type="button" class="pp-close" aria-label="Fechar" @click="$emit('fechar')">
              <i class="fas fa-xmark"></i>
            </button>
          </header>

          <div class="pp-corpo">
            <div v-if="temChecklist && ingredientes.length" class="pp-prog">
              <span><b>{{ pesados }}</b> de {{ ingredientes.length }} pesados</span>
              <div class="pp-bar"><span :style="{ width: pct + '%' }"></span></div>
            </div>

            <section v-if="receitas.length" class="pr-secao">
              <h4 class="pr-rotulo">Neste lote</h4>
              <ul class="pr-cartao">
                <li v-for="r in receitas" :key="r.id" class="pr-item pr-linha">
                  <span class="pr-nome">{{ r.nome }}<small v-if="r.formas">{{ r.formas }}</small></span>
                  <strong class="pr-qtd">{{ r.qtd }}</strong>
                </li>
              </ul>
            </section>

            <section v-for="grupo in grupos" :key="grupo.nome" class="pr-secao">
              <h4 class="pr-rotulo">{{ grupo.nome }}</h4>
              <ul class="pr-cartao" :class="{ 'pr-cartao--choco': grupo.id === 0 }">
                <li v-for="ing in grupo.itens" :key="ing.id" class="pr-item" :class="{ 'pp-item--feito': feito(ing) }">
                  <div class="pr-linha">
                    <i v-if="feito(ing)" class="fas fa-circle-check pp-ok" role="img" aria-label="Pesado"></i>
                    <span class="pr-nome">{{ ing.nome }}</span>
                    <strong class="pr-qtd">{{ fmtQ(ing.total, ing.unidade) }}</strong>
                  </div>
                  <div v-if="ing.subIngredientes?.length" class="pr-sub"><SubComposicao :subs="ing.subIngredientes" /></div>
                </li>
              </ul>
            </section>

            <div v-if="!ingredientes.length" class="pp-vazio">{{ vazio }}</div>
          </div>

          <footer class="pp-foot">
            <span class="pp-nota">{{ nota }}</span>
            <button type="button" class="pp-btn" @click="$emit('fechar')">Fechar</button>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed, watch, onBeforeUnmount } from 'vue'
import { fmtQtd as fmtQ } from '../utils.js'
import SubComposicao from './SubComposicao.vue'
import { grupoPesagem } from '../modules/ordemPesagem.js'

const props = defineProps({
  aberto:        { type: Boolean, default: false },
  // [{ id, nome, qtd, formas? }]
  receitas:      { type: Array,   default: () => [] },
  // [{ id, nome, total, unidade, tipo?, subIngredientes? }]
  ingredientes:  { type: Array,   default: () => [] },
  // { [ingredienteId]: true } — opcional; ativa o progresso e o "feito"
  checklist:     { type: Object,  default: null },
  // ex.: "5 formas · 2 cones"
  resumo:        { type: String,  default: '' },
  nota:          { type: String,  default: 'Somente visualização' },
  vazio:         { type: String,  default: 'Nenhum ingrediente no lote ainda.' }
})
const emit = defineEmits(['fechar'])

const temChecklist = computed(() => !!props.checklist)
const feito = (ing) => !!props.checklist?.[ing.id]
const pesados = computed(() => props.ingredientes.filter(feito).length)
const pct = computed(() => props.ingredientes.length ? Math.round((pesados.value / props.ingredientes.length) * 100) : 0)
const grupos = computed(() => ['Chocolate', 'Recheios', 'Outros insumos']
  .map((nome, id) => ({ id, nome, itens: props.ingredientes.filter(i => grupoPesagem(i) === id) }))
  .filter(g => g.itens.length))

function onKey(e) { if (e.key === 'Escape') emit('fechar') }
watch(() => props.aberto, (v) => {
  if (v) document.addEventListener('keydown', onKey)
  else document.removeEventListener('keydown', onKey)
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<style src="../assets/producao-pesagem.css"></style>
<style scoped>
.pp-overlay { position: fixed; inset: 0; z-index: calc(var(--z-modal) + 500); display: flex; align-items: flex-end; justify-content: center; background: rgba(43,21,22,.55); }
.pp-sheet { width: 100%; max-width: 430px; max-height: 92vh; max-height: 92dvh; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--r-xl) var(--r-xl) 0 0; background: var(--bg); animation: slideUp .25s var(--t-spring); }
.pp-hdr { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 20px 20px 12px; }
.pp-hdr-txt { min-width: 0; }
.pp-hdr-txt h3 { margin: 0; font: 400 var(--fs-5xl)/1.15 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
.pp-hdr-txt p { margin: 4px 0 0; font-size: var(--fs-md); color: var(--ink-soft); }
.pp-close { flex: none; width: 48px; height: 48px; margin-right: -8px; border: 0; border-radius: 50%; background: transparent; color: var(--brown); font-size: var(--fs-3xl); cursor: pointer; }
.pp-close:active { background: var(--gold-bg); }
.pp-corpo { flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; gap: 20px; padding: 4px 20px 24px; }
.pp-corpo > * { flex-shrink: 0; }
.pp-prog { font-size: var(--fs-md); color: var(--ink-soft); }
.pp-prog b { color: var(--brown-dark); }
.pp-bar { height: 6px; margin-top: 8px; overflow: hidden; border-radius: var(--r-s); background: var(--cream-deep); }
.pp-bar span { display: block; height: 100%; background: var(--green); transition: width .25s ease; }
.pp-ok { flex: none; color: var(--green); font-size: var(--fs-3xl); }
.pr-cartao--choco .pp-ok { color: var(--gold-light); }
.pp-item--feito .pr-nome, .pp-item--feito .pr-qtd { opacity: .55; }
.pp-item--feito .pr-nome { text-decoration: line-through; }
.pp-vazio { padding: 32px 0; text-align: center; font-size: var(--fs-lg); color: var(--ink-soft); }
.pp-foot { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px calc(16px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--border); }
.pp-nota { min-width: 0; font-size: var(--fs-sm); color: var(--ink-soft); }
.pp-btn { flex: none; min-height: 48px; padding: 0 28px; border: 0; border-radius: var(--r-full); background: var(--brown); color: var(--surface); font: 800 var(--fs-lg) var(--font); cursor: pointer; }
.pp-close:focus-visible, .pp-btn:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .pp-sheet { animation: none; } }
</style>
