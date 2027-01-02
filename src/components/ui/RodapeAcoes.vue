<template>
  <!-- Barra de ações da lista (mockup Receitas/Estoque): botões em
       pílula acima da navegação inferior — secundárias contornadas e
       a primária cheia e mais larga. A regra fica na tela (array de
       ações, como na LinhaLista); aqui só a montagem. Fixa no rodapé
       da coluna mobile; some junto com a tela (v-show do pai) e fica
       sob modal (z-fab < z-modal). -->
  <div class="rodape-acoes" role="toolbar" :aria-label="rotulo">
    <button
      v-for="a in acoes"
      :key="a.rotulo"
      type="button"
      class="rodape-acoes-btn"
      :class="{ 'rodape-acoes-btn--primario': a.primario, 'rodape-acoes-btn--pendente': a.pendente }"
      :disabled="a.desabilitado"
      :aria-busy="a.ocupado || undefined"
      :aria-label="a.ariaLabel || a.rotulo"
      :title="a.titulo || a.ariaLabel || a.rotulo"
      @click="a.aoTocar()"
    >
      <i v-if="a.icone" :class="a.icone" aria-hidden="true"></i>
      <span>{{ a.rotulo }}</span>
      <span v-if="a.pendente" class="rodape-acoes-ponto" aria-hidden="true"></span>
    </button>
  </div>
</template>

<script setup>
// Ações: [{ rotulo, icone, primario?, pendente?, desabilitado?,
// ocupado?, ariaLabel?, titulo?, aoTocar }] — no máximo uma primária.
defineProps({
  acoes: { type: Array, required: true },
  rotulo: { type: String, default: 'Ações da lista' },
})
</script>

<style scoped>
.rodape-acoes {
  position: fixed;
  left: 0; right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  max-width: 430px;
  margin: 0 auto;
  display: flex;
  gap: 10px;
  padding: 10px var(--margem-tela);
  background: var(--bg);
  border-top: 1px solid var(--border);
  z-index: var(--z-fab);
}
.rodape-acoes-btn {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  min-height: 52px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 14px;
  border: 1.5px solid var(--border2);
  border-radius: var(--r-full);
  background: var(--surface);
  color: var(--ink);
  font-family: inherit;
  font-size: var(--fs-xl);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform var(--t), background var(--t);
}
.rodape-acoes-btn i { color: var(--accent); font-size: var(--fs-xl); }
.rodape-acoes-btn:active { transform: scale(.97); }
.rodape-acoes-btn:disabled { opacity: .7; cursor: wait; }
.rodape-acoes-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
/* Primária cheia e mais larga (o "+ Novo" do mockup) */
.rodape-acoes-btn--primario {
  flex-grow: 1.45;
  border-color: transparent;
  background: var(--accent);
  color: var(--surface);
}
.rodape-acoes-btn--primario i { color: var(--surface); }
/* Pendência (ex.: cardápio desatualizado): mesmo sinal do FAB antigo —
   fundo suave do accent + ponto vermelho, sem esconder o rótulo. */
.rodape-acoes-btn--pendente { background: var(--accent-soft); border-color: var(--accent); }
.rodape-acoes-ponto {
  position: absolute; top: -3px; right: -3px;
  width: 13px; height: 13px;
  border-radius: 50%;
  background: var(--red);
  border: 2px solid var(--surface);
}
</style>
