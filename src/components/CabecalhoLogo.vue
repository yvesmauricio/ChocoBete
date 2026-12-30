<template>
  <!-- Logo pequena: marca só na entrada — Painel do Admin e tela inicial
       da Bete. Tela de trabalho não tem logo (título na margem de 16px). -->
  <span class="cab-logo" aria-hidden="true"><img :src="s.logoMarca" alt=""></span>
</template>

<script setup>
import { useStore } from '../store.js'
const s = useStore()
</script>

<style scoped>
.cab-logo {
  display: grid; place-items: center; flex-shrink: 0;
  width: 40px; height: 40px; border-radius: 50%; overflow: hidden;
}
.cab-logo img { width: 100%; height: 100%; object-fit: contain; }
</style>
