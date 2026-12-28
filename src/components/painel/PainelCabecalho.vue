<template>
  <header class="tab-hdr pc">
    <div class="pc-linha">
      <button v-if="voltar" type="button" class="pc-voltar" aria-label="Voltar ao painel" @click="emit('voltar')">
        <i class="fas fa-arrow-left" aria-hidden="true"></i>
      </button>
      <h2 class="tab-title pc-titulo" :class="{ 'pc-oculto': !voltar }">{{ titulo }}</h2>
      <time class="pc-data" :datetime="iso">{{ dataCurta }}</time>
    </div>
  </header>
</template>

<script setup>
import { computed, ref, onMounted, onActivated } from 'vue'

defineProps({
  titulo: { type: String, default: 'Painel' },
  voltar: { type: Boolean, default: false },   // true nas sub-telas (ex.: Compras)
})
const emit = defineEmits(['voltar'])

// A tela fica montada em segundo plano: atualiza a data sempre que volta ao primeiro plano.
const agora = ref(new Date())
const atualizar = () => { agora.value = new Date() }
onMounted(atualizar)
onActivated(atualizar)

// "Sex, 18 dez"
const dataCurta = computed(() => {
  const d = agora.value
  const sem = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace(/\./g, '')
  const mes = d.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\./g, '')
  return `${sem.charAt(0).toUpperCase()}${sem.slice(1)}, ${d.getDate()} ${mes}`
})
const iso = computed(() => {
  const d = agora.value
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})
</script>

<style scoped>
.pc { background: var(--pn-bg, #FAF7F5); padding: 10px 16px 0; border: 0; box-shadow: none; }
.pc-linha { display: flex; align-items: center; gap: 8px; min-height: 24px; }
.pc-voltar ~ .pc-data { margin-left: auto; }
.pc-titulo { flex: 1; min-width: 0; font-size: 1.75rem; color: var(--pn-choc, #3E1F1B); }
.pc-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pc-data { flex-shrink: 0; font-size: var(--txt-2); font-weight: 600; color: var(--muted); white-space: nowrap; }

.pc-voltar {
  display: grid; place-items: center; flex-shrink: 0;
  width: 44px; height: 44px; margin-left: -12px; border: 0; border-radius: 50%;
  background: transparent; color: var(--pn-choc, #3E1F1B); font-size: 1.05rem; cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.pc-voltar:active { background: rgba(62, 31, 27, .08); transform: scale(.92); }
.pc-voltar:focus-visible { outline: 3px solid var(--pn-berry, #9E3B55); outline-offset: 1px; }
</style>
