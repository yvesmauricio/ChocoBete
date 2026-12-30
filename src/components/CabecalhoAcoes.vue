<template>
  <!-- Sync discreto do cabeçalho SaaS limpo: só aparece quando há algo
       pendente/erro/conflito (âmbar/vermelho, clicável). Sincronizado,
       some — estado bom não precisa de botão permanente disputando a
       linha do título. Perfil é atalho do Painel, nunca entra aqui. -->
  <button
    v-if="mostrarSync"
    type="button"
    class="cab-sync"
    :class="`cab-sync--${syncEstado}`"
    :disabled="!syncClicavel"
    :title="syncTitulo"
    :aria-label="syncTitulo"
    @click="onClickSync"
  >
    <i class="fas" :class="syncIcone" aria-hidden="true"></i>
    <span class="cab-sync-ponto" aria-hidden="true"></span>
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../store.js'

const s = useStore()

// Esse perfil (Admin) não sincroniza sozinho a cada alteração — diferente
// do perfil da Bete. Por isso o estado "pendente" (alterações aguardando
// envio) aparece e continua clicável, não só o erro.
const syncEstado = computed(() => {
  if (s.syncStatus === 'error' || s.syncStatus === 'conflict') return 'error'
  if (s.syncStatus === 'syncing') return 'syncing'
  if (s.hasLocalChanges) return 'pendente'
  return 'ok' // sincronizado ou nunca mexeu: nada a mostrar
})
const mostrarSync = computed(() => s.googleDriveConfigured && syncEstado.value !== 'ok')
const temAlteracoesPendentes = computed(() => s.hasLocalChanges && s.syncStatus !== 'syncing')
const syncClicavel = computed(() => s.syncStatus === 'error' || s.syncStatus === 'conflict' || temAlteracoesPendentes.value)
const syncTitulo = computed(() => {
  if (s.syncStatus === 'conflict') return 'Outro aparelho também alterou os dados — toque para escolher qual versão manter'
  if (s.syncStatus === 'error') return 'Falha ao salvar no Drive — toque para tentar de novo'
  if (s.syncStatus === 'syncing') return 'Salvando no Drive…'
  if (s.hasLocalChanges) return 'Há alterações que ainda não foram enviadas ao Drive — toque para enviar agora'
  return ''
})
const syncIcone = computed(() => (syncEstado.value === 'error' ? 'fa-triangle-exclamation' : 'fa-cloud-arrow-up'))

async function onClickSync() {
  if (!syncClicavel.value) return
  // O envio confere se outro aparelho salvou no Drive desde a última
  // sincronização: se sim, abre a decisão (não sobrescreve sem escolha).
  await s.syncImediato({ manual: true })
}
</script>

<style scoped>
/* Alvo de toque de 40px, visual discreto: ícone pequeno sem caixa,
   com pontinho de estado no canto. */
.cab-sync {
  position: relative; flex-shrink: 0;
  width: 40px; height: 40px; margin-right: -8px;
  display: grid; place-items: center;
  border: 0; border-radius: 50%; background: transparent;
  font-size: var(--fs-2xl); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.cab-sync:active { transform: scale(.93); }
.cab-sync:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.cab-sync:disabled { cursor: default; }
.cab-sync-ponto {
  position: absolute; top: 7px; right: 7px;
  width: 8px; height: 8px; border-radius: 50%;
  box-shadow: 0 0 0 2px var(--bg);
}
.cab-sync--pendente { color: var(--amber-ink); }
.cab-sync--pendente .cab-sync-ponto { background: var(--amber); }
.cab-sync--syncing { color: var(--amber-ink); }
.cab-sync--syncing i { animation: cab-sync-pulsa 1s ease-in-out infinite; }
.cab-sync--syncing .cab-sync-ponto { background: var(--amber); }
.cab-sync--error { color: var(--red); }
.cab-sync--error .cab-sync-ponto { background: var(--red); }
@keyframes cab-sync-pulsa { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .cab-sync--syncing i { animation: none; } }
</style>
