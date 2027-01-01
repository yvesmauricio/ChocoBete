<template>
  <button type="button" class="botao-voltar" title="Voltar" aria-label="Voltar" @click="$emit('voltar')">
    <i class="fas fa-arrow-left" aria-hidden="true"></i>
  </button>
</template>

<script setup>
// Botão voltar ÚNICO das barras de título (Admin, Bete e tela cheia do
// balcão): mesmo tamanho, ícone, cor e fundo ao tocar nos dois perfis.
defineEmits(['voltar'])
</script>

<style scoped>
.botao-voltar {
  display: grid; place-items: center; flex-shrink: 0;
  width: 44px; height: 44px; margin: -4px 0 -4px -10px;
  border: 0; border-radius: 50%; background: transparent;
  color: var(--ink); font-size: var(--fs-xl); cursor: pointer; padding: 0;
  transition: background var(--t), transform var(--t);
  -webkit-tap-highlight-color: transparent;
}
.botao-voltar:active { background: var(--accent-soft); transform: scale(.92); }
.botao-voltar:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
</style>
