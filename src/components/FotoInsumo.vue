<template>
  <div class="foto-ins" :class="{ 'foto-ins--com': !!url }" :style="{ width: tamanho + 'px', height: tamanho + 'px' }">
    <img v-if="url" :src="url" alt="" loading="lazy" decoding="async" />
    <slot v-else />
  </div>
</template>

<script setup>
// Miniatura da foto do insumo; se não houver foto, mostra o que vier no slot (o ícone de sempre).
import { ref, watch } from 'vue'
import { urlDaFoto } from '../services/fotosInsumos.js'

const props = defineProps({
  uuid: { type: String, default: '' },
  v: { type: Number, default: 0 },          // foto_v do produto (0 = sem foto)
  tamanho: { type: Number, default: 42 },
})

const url = ref('')
let seq = 0
watch(() => [props.uuid, props.v], async () => {
  const meu = ++seq
  if (!props.uuid || !props.v) { url.value = ''; return }
  const u = await urlDaFoto(props.uuid, props.v).catch(() => '')
  if (meu === seq) url.value = u
}, { immediate: true })
</script>

<style scoped>
.foto-ins { border-radius: var(--r-md); overflow: hidden; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.foto-ins img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
