<template>
  <section v-if="grupos.length" class="ar" aria-labelledby="ar-tit">
    <h3 id="ar-tit" class="ar-tit">Minhas áreas</h3>
    <div class="ar-grade">
      <div v-for="g in grupos" :key="g.id" class="ar-bloco" role="group" :aria-labelledby="'ar-g-' + g.id">
        <h4 :id="'ar-g-' + g.id" class="ar-nome">
          <i :class="g.icon" aria-hidden="true"></i>{{ g.label }}
        </h4>
        <button v-for="n in g.itens" :key="n.id" type="button" class="ar-item" @click="abrir(n)">
          <span class="ar-rot">{{ n.label }}</span>
          <span v-if="n.id === 'compras' && pendentesCompras > 0" class="ar-num"
            :aria-label="pendentesCompras + (pendentesCompras === 1 ? ' item pendente' : ' itens pendentes')">{{ pendentesCompras }}</span>
          <i v-else class="fas fa-chevron-right ar-seta" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../store.js'
import { obterGruposVisiveis } from '../modules/navegacao.js'

const props = defineProps({
  modulos: { type: Array, default: () => [] },
  pendentesCompras: { type: Number, default: 0 },
})
const emit = defineEmits(['abrir-compras'])
const s = useStore()

// Só as telas que o perfil pode ver. Estoque/Financeiro também entram aqui: o mapa é um só.
const grupos = computed(() => obterGruposVisiveis(props.modulos, { comCompras: true }))

function abrir(n) {
  if (n.local) emit('abrir-compras')
  else s.setTab(n.id)
}
</script>

<style scoped>
.ar { display: flex; flex-direction: column; gap: 10px; }
.ar-tit { margin: 0; font: 400 1.3rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
.ar-grade { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; align-items: start; }
.ar-bloco {
  display: flex; flex-direction: column; min-width: 0; padding: 6px 12px 4px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm);
}
.ar-nome {
  display: flex; align-items: center; gap: 10px; margin: 0; min-height: 48px;
  font: 400 1.1rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none;
}
.ar-nome i { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: 50%; background: var(--gold-bg); color: var(--gold-dark); font-size: .8rem; }
.ar-item {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 48px; padding: 0 2px;
  border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--brown-dark);
  font: 700 .92rem var(--font); text-align: left; cursor: pointer;
}
.ar-item:active { background: var(--cream-deep); }
.ar-item:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: -2px; border-radius: 8px; }
.ar-rot { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ar-seta { color: var(--text-faint); font-size: var(--fs-mini); flex-shrink: 0; }
.ar-num { min-width: 24px; height: 24px; padding: 0 7px; display: grid; place-items: center; flex-shrink: 0; border-radius: var(--r-full); background: var(--brown-dark); color: var(--cream); font-size: var(--fs-mini); font-weight: 800; font-variant-numeric: tabular-nums; }
</style>
