<template>
  <div class="sl">
    <div
      v-for="r in itens" :key="r._textoSabor"
      class="sl-row no-select sticky-touch"
      :class="{ 'sl-row--ativo': qtd(r) > 0 }"
      role="button" tabindex="0"
      @click="emit('alternar', r._textoSabor)"
      @keydown.enter.prevent="emit('alternar', r._textoSabor)"
    >
      <div class="sl-info">
        <span class="sl-nome">{{ r._textoSabor }}</span>
        <span class="sl-folha">Folha</span>
      </div>
      <div class="sl-ctrl" @click.stop>
        <button type="button" class="sl-btn" :disabled="!qtd(r)" :aria-label="`Menos uma etiqueta de ${r._textoSabor}`" @click="emit('ajustar', r._textoSabor, -1)">−</button>
        <input
          type="number" class="sl-input" min="0" :max="porFolha" :value="qtd(r)" inputmode="numeric"
          :aria-label="`Quantidade de etiquetas de ${r._textoSabor}`"
          @change="e => emit('digitar', r._textoSabor, e.target.value)"
        />
        <button type="button" class="sl-btn" :disabled="qtd(r) >= porFolha" :aria-label="`Mais uma etiqueta de ${r._textoSabor}`" @click="emit('ajustar', r._textoSabor, 1)">+</button>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  itens: { type: Array, required: true },       // [{ _textoSabor }]
  qtds: { type: Object, required: true },       // { [texto]: quantidade }
  porFolha: { type: Number, default: 1 },
})
const emit = defineEmits(['alternar', 'ajustar', 'digitar'])
const qtd = (r) => Number(props.qtds[r._textoSabor] || 0)
</script>

<style scoped>
.sl { display: flex; flex-direction: column; gap: 6px; }
.sl-row {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 8px;
  padding: 6px 8px 6px 12px; min-height: 52px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
  cursor: pointer; user-select: none; -webkit-touch-callout: none; transition: background var(--t), border-color var(--t);
}
.sl-row:active { background: var(--accent-soft); }
.sl-row--ativo { border-color: var(--accent); background: var(--accent-soft); }
/* Nome e selo "Folha" na mesma linha; só quebra se o nome for muito longo */
.sl-info { flex: 1 1 130px; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; }
.sl-nome { font-weight: 700; font-size: var(--fs-md); color: var(--ink); overflow-wrap: break-word; line-height: 1.25; }
.sl-folha { flex: 0 1 auto; max-width: 100%; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; padding: 1px 8px; border-radius: var(--r-full); background: var(--accent-soft); border: 1px solid var(--rose-border); color: var(--accent); font-size: var(--fs-2xs); font-weight: 700; }
.sl-row--ativo .sl-folha { background: var(--surface); }
.sl-ctrl { display: flex; align-items: center; gap: 4px; flex: 0 1 auto; margin-left: auto; padding: 2px; border-radius: var(--r-xl); background: var(--bg); border: 1px solid var(--border); }
.sl-btn { width: 44px; height: 44px; min-width: 44px; min-height: 44px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--surface); color: var(--accent); font-size: var(--fs-3xl); font-weight: 700;  cursor: pointer; }
.sl-btn:disabled { opacity: .35; cursor: default; }
.sl-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.sl-input { width: 40px; min-height: 44px; border: 0; background: transparent; text-align: center; font-family: var(--mono); font-weight: 800; font-size: var(--fs-xl); color: var(--ink); padding: 0; appearance: none; -moz-appearance: textfield; }
.sl-input::-webkit-outer-spin-button, .sl-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.sl-input:focus { outline: none; }
</style>
