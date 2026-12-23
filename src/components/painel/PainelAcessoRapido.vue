<template>
  <section v-if="atalhos.length" class="ac" aria-labelledby="ac-tit">
    <h3 id="ac-tit" class="pn-secao">Acesso rápido</h3>
    <div class="ac-grade">
      <button v-for="a in atalhos" :key="a.id" type="button" class="ac-btn" @click="abrir(a)">
        <i :class="a.icon" class="ac-ico" aria-hidden="true"></i>
        <span class="ac-rot">{{ a.label }}</span>
        <span
          v-if="a.id === 'compras' && itensCompras > 0"
          class="ac-badge"
          :aria-label="itensCompras + (itensCompras === 1 ? ' item na lista' : ' itens na lista')"
        >{{ itensCompras }}</span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../../store.js'
import { obterAcessoRapido } from '../../modules/navegacao.js'

const props = defineProps({
  modulos:     { type: Array,  default: () => [] },
  itensCompras: { type: Number, default: 0 },   // total de itens na lista de compras
})
const emit = defineEmits(['abrir-compras'])
const s = useStore()

// Respeita as permissões do perfil; o que está na barra de baixo nunca entra aqui.
const atalhos = computed(() => obterAcessoRapido(props.modulos))

function abrir(a) {
  if (a.local) emit('abrir-compras')
  else s.setTab(a.id)
}
</script>

<style scoped>
.ac { display: flex; flex-direction: column; gap: 8px; }
.ac-grade { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }

.ac-btn {
  position: relative; display: flex; align-items: center; gap: 10px; min-width: 0; height: 50px; padding: 0 12px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow-sm);
  color: var(--pn-choc, #3E1F1B); font-family: var(--font); text-align: left; cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.ac-btn:active { background: var(--cream-deep); transform: scale(.98); }
.ac-btn:focus-visible { outline: 3px solid var(--pn-berry, #9E3B55); outline-offset: 2px; }

.ac-ico { flex-shrink: 0; width: 18px; text-align: center; font-size: .95rem; color: var(--pn-berry, #9E3B55); }
.ac-rot { flex: 1; min-width: 0; font-size: .9rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.ac-badge {
  flex-shrink: 0; min-width: 24px; height: 24px; padding: 0 7px; display: grid; place-items: center;
  border-radius: var(--r-full); background: var(--pn-berry, #9E3B55); color: #fff;
  font-size: var(--fs-mini); font-weight: 800; font-variant-numeric: tabular-nums;
}
</style>
