<template>
  <div class="eem">
    <div class="eem-lista" role="radiogroup" :aria-label="`Modelo da etiqueta de ${usoNome}`">
      <button
        v-for="t in modelos" :key="t.id" type="button" class="eem-card" :class="{ 'is-ativa': t.id === atualId }"
        role="radio" :aria-checked="t.id === atualId" @click="escolher(t.id)"
      >
        <span class="eem-ico"><i class="fas fa-object-group" aria-hidden="true"></i></span>
        <span class="eem-txt">
          <span class="eem-nome">{{ t.nome }}</span>
          <span class="eem-desc">{{ inicial(t) ? 'Nome do item e contato. Toque em Editar modelo para fazer o seu.' : descreverTemplate(t) }}</span>
          <span v-if="inicial(t)" class="eem-tag">Modelo inicial</span>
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

const props = defineProps({
  atualId: { type: String, default: '' },
  usoNome: { type: String, default: 'Produto' }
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
.eem-lista { display: flex; flex-direction: column; gap: 8px; }
.eem-card {
  width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; min-height: 64px; text-align: left; cursor: pointer;
  border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface);
  transition: border-color .15s, background .15s;
}
.eem-card.is-ativa { border-color: var(--brown); background: var(--gold-bg); }
.eem-ico { width: 40px; height: 40px; flex-shrink: 0; border-radius: var(--r-sm); background: var(--bg); display: flex; align-items: center; justify-content: center; color: var(--gold-dark); }
.eem-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.eem-nome { font-size: .92rem; font-weight: 800; color: var(--brown-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.eem-desc { font-size: .8rem; line-height: 1.35; color: var(--muted); }
.eem-tag { align-self: flex-start; margin-top: 2px; font-size: .7rem; font-weight: 800; color: var(--gold-dark); background: var(--gold-bg); border: 1px solid var(--gold-dark); border-radius: 999px; padding: 1px 8px; }
.eem-radio { position: relative; width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); }
.eem-card.is-ativa .eem-radio { border-color: var(--brown); }
.eem-card.is-ativa .eem-radio::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--brown); }
.eem-acoes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.eem-acoes .btn { min-height: 48px; font-size: .84rem; padding: 8px 6px; }
</style>
