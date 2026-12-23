<template>
  <div class="eem">
    <div class="eem-lista" role="radiogroup" :aria-label="`Modelo da etiqueta de ${usoNome}`">
      <button
        v-for="t in modelos" :key="t.id" type="button" class="eem-card" :class="{ 'is-ativa': t.id === atualId }"
        role="radio" :aria-checked="t.id === atualId" @click="escolher(t.id)"
      >
        <span class="eem-ico"><EtqMiniModelo :template="t" :folha="folha" /></span>
        <span class="eem-txt">
          <span class="eem-nome">{{ t.nome }}</span>
          <span class="eem-desc">{{ inicial(t) ? 'Nome e contato • modelo inicial' : descreverTemplate(t) }}</span>
        </span>
        <span class="eem-radio" aria-hidden="true"></span>
      </button>
    </div>

    <div class="eem-acoes">
      <button type="button" class="btn btn-secondary" @click="emit('preset')">
        <i class="fas fa-wand-magic-sparkles" aria-hidden="true"></i> Novo modelo pronto
      </button>
      <button type="button" class="btn btn-secondary" @click="emit('gerenciar')">
        <i class="fas fa-sliders" aria-hidden="true"></i> Gerenciar modelos
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../store.js'
import { modelosDaLoja, ehModeloInicial, descreverTemplate } from '../composables/etiquetasTemplate.js'
import EtqMiniModelo from './etiquetas/EtqMiniModelo.vue'

const props = defineProps({
  atualId: { type: String, default: '' },
  usoNome: { type: String, default: 'Produto' },
  folha: { type: Object, default: null }   // folha em uso: dá a proporção do mini-diagrama
})
const emit = defineEmits(['escolher', 'gerenciar', 'preset'])

const s = useStore()
const modelos = computed(() => modelosDaLoja(s.company))
const inicial = (t) => ehModeloInicial(s.company, t)

function escolher(id) {
  if (id !== props.atualId) emit('escolher', id)
}
</script>

<style scoped>
.eem { display: flex; flex-direction: column; gap: 10px; }
.eem-lista { display: flex; flex-direction: column; gap: 6px; }
.eem-card {
  width: 100%; display: flex; align-items: center; gap: 12px; padding: 8px 12px; min-height: 60px; text-align: left; cursor: pointer;
  border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface);
  transition: border-color .15s, background .15s;
}
.eem-card.is-ativa { border-color: #3E1F1B; background: #F5E6EA; }
.eem-ico { width: 56px; height: 40px; flex-shrink: 0; padding: 3px; border-radius: 8px; background: var(--bg); display: flex; align-items: center; justify-content: center; }
.eem-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.eem-nome { font-size: .92rem; font-weight: 800; color: #3E1F1B; line-height: 1.2; overflow-wrap: anywhere; }
.eem-desc { font-size: .76rem; line-height: 1.3; color: var(--muted); }
.eem-radio { position: relative; width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); }
.eem-card.is-ativa .eem-radio { border-color: #3E1F1B; }
.eem-card.is-ativa .eem-radio::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: #3E1F1B; }
.eem-acoes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.eem-acoes .btn { min-height: 44px; font-size: .82rem; padding: 6px; line-height: 1.15; white-space: normal; }
</style>
