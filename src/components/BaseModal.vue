<template>
  <Teleport to="body">
    <div class="modal-bg" @click.self="!persistent && emit('close')">
      <div class="modal-box">
        <div class="modal-hdr">
          <button class="modal-back" @click="emit('close')">
            <i class="fas fa-arrow-left"></i>
          </button>
          <span class="modal-title"><small v-if="eyebrow" class="modal-eyebrow">{{ eyebrow }}</small><slot name="title">{{ title }}</slot></span>
          <div class="modal-hdr-end"><slot name="acao" /></div>
        </div>
        <div class="modal-body"><slot /></div>
        <div v-if="$slots.foot" class="modal-foot"><slot name="foot" /></div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
defineProps({ title: String, eyebrow: String, persistent: Boolean })
const emit = defineEmits(['close'])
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
  max-width: 480px;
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

.modal-back {
  width: 44px;
  height: 44px;
  border-radius: var(--r-md);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--brown-dark);
  font-size: var(--fs-xl);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.modal-back:active {
  background: var(--gold-bg);
  transform: scale(.92);
}
.modal-back:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 1px; }

.modal-eyebrow {
  display: block;
  font-size: var(--fs-2xs);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: .12em;
  text-transform: uppercase;
  color: var(--accent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Mesmo título das telas (.tab-title): fonte de título, 1.5rem */
.modal-title {
  flex: 1;
  min-width: 0;
  font: 400 var(--fs-5xl)/1.15 var(--font-display);
  letter-spacing: -.01em;
  font-synthesis: none;
  color: var(--brown-dark);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  overflow-x: hidden;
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
