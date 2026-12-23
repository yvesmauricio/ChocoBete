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
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 8px 6px 12px; min-height: 52px; background: #fff; border: 1px solid var(--border); border-radius: 12px;
  cursor: pointer; user-select: none; -webkit-touch-callout: none; transition: background var(--t), border-color var(--t);
}
.sl-row:active { background: #F5E6EA; }
.sl-row--ativo { border-color: #9E3B55; background: #F5E6EA; }
/* Nome e selo "Folha" na mesma linha; só quebra se o nome for muito longo */
.sl-info { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; }
.sl-nome { font-weight: 700; font-size: .9rem; color: #3E1F1B; overflow-wrap: anywhere; line-height: 1.25; }
.sl-folha { flex-shrink: 0; padding: 1px 8px; border-radius: 999px; background: #F5E6EA; border: 1px solid #E8C3CC; color: #9E3B55; font-size: .7rem; font-weight: 700; }
.sl-row--ativo .sl-folha { background: #fff; }
.sl-ctrl { display: flex; align-items: center; gap: 4px; flex-shrink: 0; padding: 2px; border-radius: 20px; background: var(--bg); border: 1px solid var(--border); }
.sl-btn { width: 36px; height: 36px; border: 0; border-radius: 50%; background: #fff; color: #9E3B55; font-size: 1.2rem; font-weight: 700; box-shadow: var(--shadow-sm); cursor: pointer; }
.sl-btn:disabled { opacity: .35; cursor: default; }
.sl-btn:focus-visible { outline: 3px solid #9E3B55; outline-offset: 1px; }
.sl-input { width: 40px; border: 0; background: transparent; text-align: center; font-family: var(--mono); font-weight: 800; font-size: 1rem; color: #3E1F1B; padding: 0; appearance: none; -moz-appearance: textfield; }
.sl-input::-webkit-outer-spin-button, .sl-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.sl-input:focus { outline: none; }
</style>
