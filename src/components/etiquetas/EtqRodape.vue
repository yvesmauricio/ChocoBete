<template>
  <div class="rd-wrap">
    <p v-if="motivoAvancar && passoAtual < 4" class="rd-motivo" role="status">{{ motivoAvancar }}</p>
  <div class="rd">
    <!-- Passos 2 e 3: Voltar com texto -->
    <button v-if="passoAtual > 1 && passoAtual < 4" type="button" class="btn btn-secondary rd-voltar" :disabled="gerando" @click="emit('voltar')">
      <i class="fas fa-arrow-left" aria-hidden="true"></i> Voltar
    </button>
    <!-- Passo 4: Voltar só com ícone, para sobrar largura aos dois botões de saída -->
    <button v-if="passoAtual === 4" type="button" class="btn btn-secondary rd-voltar rd-voltar--ico" aria-label="Voltar" :disabled="gerando" @click="emit('voltar')">
      <i class="fas fa-arrow-left" aria-hidden="true"></i>
    </button>

    <button v-if="passoAtual < 4" type="button" class="btn btn-primary rd-main" :disabled="gerando || !podeAvancar" @click="emit('avancar')">
      {{ passoAtual === 2 ? `Continuar (${total})` : 'Continuar' }} <i class="fas fa-arrow-right" aria-hidden="true"></i>
    </button>

    <template v-else>
      <button type="button" class="btn btn-secondary rd-sec" :disabled="gerando || !podeGerar" @click="emit('gerar', outroMetodo)">
        <i :class="ICONE[outroMetodo]" aria-hidden="true"></i>
        <span>{{ outroMetodo === 'pdf' ? 'PDF / Compartilhar' : 'Imprimir' }}</span>
      </button>
      <button type="button" class="btn btn-primary rd-main" :disabled="gerando || !podeGerar" @click="emit('gerar', metodo)">
        <template v-if="gerando"><i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Gerando…</template>
        <template v-else>{{ metodo === 'pdf' ? 'Gerar PDF' : 'Imprimir' }} ({{ folhasTexto }})</template>
      </button>
    </template>
  </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  passoAtual: { type: Number, default: 1 },
  podeAvancar: { type: Boolean, default: true },
  motivoAvancar: { type: String, default: '' }, // por que o Continuar está desabilitado
  podeGerar: { type: Boolean, default: false },
  total: { type: Number, default: 0 },              // etiquetas escolhidas (aparece em "Continuar (12)")
  metodo: { type: String, default: 'direta' },      // forma lembrada neste aparelho: 'direta' | 'pdf'
  folhasTexto: { type: String, default: '1 folha' },
  gerando: { type: Boolean, default: false },       // gerando: trava tudo (sem toque duplo)
})
const emit = defineEmits(['voltar', 'avancar', 'gerar'])

const ICONE = { direta: 'fas fa-print', pdf: 'fas fa-share-nodes' }
const outroMetodo = computed(() => (props.metodo === 'pdf' ? 'direta' : 'pdf'))
</script>

<style scoped>
.rd-wrap { width: 100%; }
.rd-motivo { margin: 0 0 6px; text-align: center; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.rd { display: flex; justify-content: space-between; gap: 8px; width: 100%; }
.rd .btn { min-height: 48px; min-width: 0; }
.rd-voltar { flex: 0 0 auto; }
.rd-voltar--ico { width: 48px; padding: 0; }
.rd-main { flex: 1.3 1 0; line-height: 1.15; white-space: normal; }
.rd-sec { flex: 1 1 0; gap: 6px; padding: 4px 8px; font-size: var(--fs-xs); line-height: 1.1; white-space: normal; }
.rd-sec span { min-width: 0; text-align: left; }
</style>
