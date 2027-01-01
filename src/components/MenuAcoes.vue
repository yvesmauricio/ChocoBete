<template>
  <Teleport to="body">
    <div v-if="aberto" class="ma-backdrop" @click.self="$emit('fechar')">
      <section ref="folha" class="ma-sheet" role="dialog" aria-modal="true" :aria-label="titulo" tabindex="-1" @keydown.esc="$emit('fechar')">
        <header class="ma-head">
          <div class="ma-txt">
            <h3>{{ titulo }}</h3>
            <p v-if="subtitulo">{{ subtitulo }}</p>
          </div>
          <button type="button" class="ma-close" aria-label="Fechar menu" @click="$emit('fechar')"><i class="fas fa-xmark"></i></button>
        </header>
        <ul class="ma-lista">
          <li v-for="acao in acoes" :key="acao.id">
            <button type="button" class="ma-acao" :class="{ 'ma-acao--perigo': acao.perigo }" @click="$emit('escolher', acao.id)">
              <i :class="acao.icone" aria-hidden="true"></i>
              <span>{{ acao.rotulo }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, computed } from 'vue'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'

const props = defineProps({
  aberto: { type: Boolean, default: false },
  titulo: { type: String, default: '' },
  subtitulo: { type: String, default: '' },
  // [{ id, rotulo, icone, perigo? }]
  acoes: { type: Array, default: () => [] },
})
const emit = defineEmits(['fechar', 'escolher'])

// "Voltar" do Android fecha a folha, sem escolher ação nenhuma.
useVoltarAndroid(computed(() => props.aberto), () => emit('fechar'))

const folha = ref(null)
watch(() => props.aberto, async (aberto) => {
  if (!aberto) return
  await nextTick()
  folha.value?.focus()
})
</script>

<style scoped>
.ma-backdrop { position: fixed; inset: 0; z-index: 1300; background: rgba(63,28,30,.55); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
.ma-sheet { width: min(480px,100%); max-height: 88dvh; overflow: auto; background: var(--bg); border-radius: var(--r-xl); padding: 16px; color: var(--brown-dark); outline: none; font-synthesis: none; }
.ma-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 4px 8px; }
.ma-txt { min-width: 0; }
.ma-head h3 { margin: 0; font: var(--titulo-peso) var(--titulo-tamanho)/var(--titulo-linha) var(--titulo-fonte); overflow-wrap: normal; word-break: normal; hyphens: none; }
.ma-head p { margin: 2px 0 0; font-size: var(--fs-sm); color: var(--ink-soft); overflow-wrap: break-word; }
.ma-close { width: 48px; height: 48px; flex-shrink: 0; border-radius: 50%; border: 1px solid var(--border2); background: var(--surface); color: var(--brown-dark); font-size: var(--fs-xl); cursor: pointer; }
.ma-lista { list-style: none; margin: 0; padding: 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); overflow: hidden; }
.ma-lista li + li { border-top: 1px solid var(--border); }
.ma-acao { width: 100%; min-height: 52px; display: flex; align-items: center; gap: 14px; padding: 0 16px; border: 0; background: transparent; color: var(--brown-dark); font: 600 var(--fs-xl) var(--font); text-align: left; cursor: pointer; }
.ma-acao i { width: 20px; text-align: center; color: var(--brown-mid); }
.ma-acao:active { background: var(--gold-bg); }
.ma-acao--perigo, .ma-acao--perigo i { color: var(--red); }
.ma-close:focus-visible, .ma-acao:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: -3px; }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
</style>
