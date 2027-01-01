<template>
  <Teleport to="body">
    <Transition name="confirm-fade">
      <div v-if="state.visible" class="confirm-overlay" @click.self="respond(false)">
        <div class="confirm-box">
          <div class="confirm-icon-wrap" :class="`icon-${state.type}`">
            <i :class="state.icon"></i>
          </div>
          <h3 class="confirm-title">{{ state.title }}</h3>
          <p class="confirm-msg">{{ state.message }}</p>
          <label v-if="state.campoData" class="confirm-data">
            <span class="label">{{ state.campoData.rotulo }}</span>
            <input v-model="state.campoData.valor" class="input" type="date" :max="state.campoData.max" />
          </label>
          <!-- Escolha: as duas opções nomeadas + saída neutra. Tocar fora
               (overlay) ou voltar responde false, igual à saída neutra:
               nada é gravado. -->
          <div v-if="state.alternativaLabel" class="confirm-actions confirm-actions--escolha">
            <button class="btn" :class="btnClass" @click="respond(true)">{{ state.confirmLabel }}</button>
            <button class="btn btn-secondary" @click="respond('alternativa')">{{ state.alternativaLabel }}</button>
            <button class="btn btn-ghost" @click="respond(false)">{{ state.cancelLabel }}</button>
          </div>
          <div v-else class="confirm-actions">
            <button class="btn btn-secondary" @click="respond(false)">{{ state.cancelLabel }}</button>
            <button class="btn" :class="btnClass" @click="respond(true)">{{ state.confirmLabel }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { useConfirm } from '../composables/useConfirm.js'

const { state, respond } = useConfirm()

const btnClass = computed(() => ({
  danger:  'btn-danger',
  warning: 'btn-warning',
  primary: 'btn-primary'
}[state.type] ?? 'btn-primary'))
</script>

<style scoped>
.confirm-data { display: block; margin-bottom: 14px; text-align: left; }

.confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.48);
  z-index: var(--z-critical);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.confirm-box {
  background: var(--surface);
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  padding: 32px 24px 28px;
  width: 100%;
  max-width: 430px;
  text-align: center;
  box-shadow: 0 -8px 40px rgba(0, 0, 0, 0.2);
}

.confirm-icon-wrap {
  width: 60px; height: 60px;
  border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-5xl);
  margin: 0 auto 16px;
}
.icon-danger  { background: #fee2e2; color: var(--red); }
.icon-warning { background: var(--orange-bg); color: var(--orange); }
.icon-primary { background: var(--gold-bg); color: var(--gold-dark); }

.confirm-title {
  font-size: var(--fs-xl);
  font-weight: 800;
  color: var(--brown-dark);
  margin-bottom: 8px;
}

.confirm-msg {
  font-size: var(--fs-md);
  color: var(--muted);
  line-height: 1.6;
  margin-bottom: 24px;
  white-space: pre-line; /* permite \n no resumo do lote */
  text-align: left;
}

.confirm-actions {
  display: flex;
  gap: 10px;
}
.confirm-actions .btn { flex: 1; }
/* Escolha empilha em largura total: rótulos longos não cortam em 360px */
.confirm-actions--escolha { flex-direction: column; }
.confirm-actions--escolha .btn { width: 100%; white-space: normal; text-align: center; }

/* Animação: overlay fade + box sobe do fundo */
.confirm-fade-enter-active { transition: opacity var(--t); }
.confirm-fade-leave-active { transition: opacity 0.18s ease; }
.confirm-fade-enter-active .confirm-box { transition: transform 0.22s cubic-bezier(0.34,1.56,0.64,1); }
.confirm-fade-leave-active .confirm-box { transition: transform 0.18s ease; }
.confirm-fade-enter-from,
.confirm-fade-leave-to    { opacity: 0; }
.confirm-fade-enter-from .confirm-box,
.confirm-fade-leave-to .confirm-box    { transform: translateY(60px); }
</style>
