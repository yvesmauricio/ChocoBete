<template>
  <Teleport to="body">
    <div class="modal-bg" @click.self="!persistent && emit('close')">
      <div class="modal-box">
        <div class="modal-hdr">
          <BotaoVoltar @voltar="emit('close')" />
          <span class="modal-title"><slot name="title">{{ title }}</slot></span>
          <div v-if="$slots.acao" class="modal-hdr-end"><slot name="acao" /></div>
        </div>
        <div class="modal-body"><slot /></div>
        <div v-if="$slots.foot" class="modal-foot"><slot name="foot" /></div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref } from 'vue'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import BotaoVoltar from './BotaoVoltar.vue'

defineProps({ title: String, persistent: Boolean })
const emit = defineEmits(['close'])

// O BaseModal só existe aberto (v-if de quem chama): o "Voltar" do Android
// faz o mesmo que a seta do cabeçalho. Se quem chama vetar o fechamento
// (confirmação de descarte, passo interno), o registro rearma sozinho.
useVoltarAndroid(ref(true), () => emit('close'))
</script>

<style scoped>
.modal-bg {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: stretch;
  justify-content: center;
  animation: modalFadeIn .15s ease;
}
@keyframes modalFadeIn {
  from { opacity: 0 }
  to   { opacity: 1 }
}

.modal-box {
  width: 100%;
  max-width: 430px;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--paper);
  animation: modalSlideIn .2s cubic-bezier(.34,1.56,.64,1);
}
@keyframes modalSlideIn {
  from { transform: translateX(28px); opacity: 0 }
  to   { transform: translateX(0);    opacity: 1 }
}

/* ── Header — barra de navegação estilo app nativo ── */
.modal-hdr {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px 4px;
  padding-top: max(0px, env(safe-area-inset-top));
  min-height: calc(60px + max(0px, env(safe-area-inset-top)));
  background: var(--paper);
  flex-shrink: 0;
}


/* Título único das telas (.tab-title): sans 22px, uma cor só, sem
   eyebrow/contexto colorido acima. Nome longo quebra entre palavras:
   min-width:min-content impede espremer/partir a palavra, e a ponta
   direita só existe com ação (sem reservar 44px vazios ao lado). */
.modal-title {
  flex: 1;
  min-width: min-content;
  font: var(--titulo-peso) var(--titulo-tamanho)/var(--titulo-linha) var(--titulo-fonte);
  letter-spacing: -.02em;
  font-synthesis: none;
  color: var(--ink);
  line-height: 1.2;
  white-space: normal;
  overflow-wrap: normal;
  word-break: normal;
  hyphens: none;
}

.modal-hdr-end {
  min-width: 44px;
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
}

/* ── Body — scroll interno ── */
.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 0;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  background: var(--paper);
}

/* ── Footer — barra de ação fixa ── */
.modal-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px 18px;
  padding-bottom: max(16px, calc(12px + env(safe-area-inset-bottom)));
  background: var(--paper);
  border-top: 1px solid var(--border);
  flex-shrink: 0;
}
</style>
