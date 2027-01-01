<template>
  <div class="form-section">
    <div class="form-section-label">
      <i v-if="icone" class="fas" :class="icone" aria-hidden="true"></i> {{ titulo }}
      <slot name="ajuda" />
    </div>
    <slot />
  </div>
</template>

<script setup>
// Seção de formulário única: cartão .form-section com título
// (.form-section-label) e ícone opcional. O slot "ajuda" entra ao lado
// do título (ex.: CampoAjuda); classe extra da tela cai na raiz.
defineProps({
  titulo: { type: String, default: '' },
  icone: { type: String, default: '' }, // classe Font Awesome, ex.: 'fa-tag'
})
</script>
