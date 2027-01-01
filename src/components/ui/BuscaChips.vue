<template>
  <div class="bc" :class="variante && `bc--${variante}`">
    <div class="bc-campo">
      <i class="fas fa-search bc-lupa" aria-hidden="true"></i>
      <input
        :value="busca"
        class="bc-input"
        type="search"
        enterkeyhint="search"
        :placeholder="placeholder"
        :aria-label="placeholder.replace('...', '')"
        @input="busca = $event.target.value"
      />
      <button
        v-if="filtrosAtivos !== null"
        type="button"
        class="bc-filtro"
        :class="{ 'bc-filtro--ativo': filtrosAtivos > 0 }"
        :aria-label="filtrosAtivos ? `Filtros avançados, ${filtrosAtivos} ativos` : 'Filtros avançados'"
        @click="emit('abrir-filtros')"
      >
        <i class="fas fa-sliders" aria-hidden="true"></i>
        <span v-if="filtrosAtivos > 0" class="bc-badge" aria-hidden="true">{{ filtrosAtivos }}</span>
      </button>
    </div>

    <!-- Entre a busca e os chips a tela pode pôr outro nível de filtro
         (Receitas: abas de tipo). Sem slot, nada muda. -->
    <slot />

    <div v-if="chips.length" class="bc-chips" role="group" :aria-label="rotuloChips">
      <button
        v-for="c in chips"
        :key="c.valor"
        :ref="el => guardar(el, c.valor)"
        type="button"
        class="bc-chip"
        :class="[{ 'bc-chip--ativo': filtro === c.valor }, c.tom && 'bc-chip--' + c.tom]"
        :aria-pressed="filtro === c.valor"
        @click="emit('alternar', c.valor)"
      >
        <span>{{ c.rotulo }}</span>
        <i v-if="xNoAtivo && filtro === c.valor" class="fas fa-xmark bc-x" aria-hidden="true"></i>
        <span v-else class="bc-n">{{ c.total }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { nextTick, watch } from 'vue'

// Busca em pílula + faixa de chips de filtro: substitui os pares
// Estoque/Receitas Busca+Chips, que eram o mesmo componente com outro
// nome. A tela decide o que alternar faz (voltar a "todos", limpar
// para null…): aqui só emite a intenção.
const busca = defineModel('busca', { type: String, default: '' })
const filtro = defineModel('filtro', { type: [String, null], default: null })
const props = defineProps({
  chips: { type: Array, default: () => [] }, // [{ valor, rotulo, total, tom? }] tom: 'alerta' | 'aviso'
  placeholder: { type: String, default: 'Buscar...' },
  rotuloChips: { type: String, default: 'Filtrar' },
  filtrosAtivos: { type: Number, default: null }, // null = sem botão de filtros avançados
  xNoAtivo: Boolean, // chip ativo mostra ✕ no lugar da contagem (tocar de novo limpa)
  variante: { type: String, default: '' }, // 'caderneta': busca das listas de lojas/clientes da Bete (etapa 6)
})
const emit = defineEmits(['alternar', 'abrir-filtros'])

// Mantém o chip selecionado visível na faixa com rolagem horizontal.
const elementos = {}
function guardar(el, valor) { if (el) elementos[valor] = el; else delete elementos[valor] }
watch(filtro, v => {
  if (v) nextTick(() => elementos[v]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }))
})
</script>

<style scoped>
.bc { padding: 0 0 8px; }

/* Campo em pílula; com filtros avançados, o botão mora dentro da mesma borda */
.bc-campo {
  position: relative; display: flex; align-items: center;
  height: 44px; border: 1px solid var(--border); border-radius: var(--r-full);
  background: var(--surface);
  transition: border-color var(--t), box-shadow var(--t);
}
.bc-campo:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.bc-lupa { position: absolute; left: 14px; color: var(--muted); font-size: var(--fs-md); pointer-events: none; }
.bc-input {
  flex: 1; min-width: 0; height: 100%;
  padding: 0 14px 0 38px; border: 0; background: transparent; outline: none;
  font-size: var(--fs-md); color: var(--text);
}
.bc-input::placeholder { color: var(--text-faint); }
.bc-campo:has(.bc-filtro) .bc-input { padding-right: 4px; }

.bc-filtro {
  position: relative; display: grid; place-items: center; flex-shrink: 0;
  width: 38px; height: 38px; margin-right: 1px; border: 0; border-radius: 50%;
  background: transparent; color: var(--muted); font-size: var(--fs-lg); cursor: pointer;
  transition: background var(--t), color var(--t), transform var(--t);
}
.bc-filtro:active { transform: scale(.92); background: rgba(62, 31, 27, .08); }
.bc-filtro:focus-visible { outline: 3px solid var(--accent); outline-offset: -1px; }
.bc-filtro--ativo { color: var(--ink); }

.bc-badge {
  position: absolute; top: 1px; right: 0;
  min-width: 17px; height: 17px; padding: 0 4px; border-radius: var(--r-s);
  background: var(--ink); color: var(--surface);
  font-size: var(--fs-2xs); font-weight: 800; line-height: 17px; text-align: center;
  box-shadow: 0 0 0 2px var(--surface);
}

.bc-chips {
  display: flex; gap: 8px; align-items: center;
  margin: 0 -16px; padding: 8px 24px 0 16px; overflow-x: auto; -webkit-overflow-scrolling: touch;
  scrollbar-width: none; -ms-overflow-style: none; overscroll-behavior-x: contain;
  /* Esmaece a borda direita para sugerir que há mais chips */
  -webkit-mask-image: linear-gradient(to right, var(--black) calc(100% - 20px), transparent);
          mask-image: linear-gradient(to right, var(--black) calc(100% - 20px), transparent);
}
.bc-chips::-webkit-scrollbar { display: none; }

.bc-chip {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px;
  height: 44px; min-height: 44px; padding: 0 14px; border-radius: var(--r-full);
  border: 1.5px solid var(--border); background: var(--surface); color: var(--ink-soft);
  font: inherit; font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; cursor: pointer;
  transition: background var(--t), color var(--t), border-color var(--t), transform var(--t);
}
.bc-chip:active { transform: scale(.96); }
.bc-chip:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.bc-n { font-weight: 600; opacity: .75; font-variant-numeric: tabular-nums; }
.bc-x { font-size: var(--fs-xs); }

/* Chips de alerta ganham tom próprio quando inativos: vinho e âmbar */
.bc-chip--alerta { background: var(--accent-soft); border-color: var(--rose-border); color: var(--accent); }
.bc-chip--aviso  { background: var(--orange-bg); border-color: #F1D2B3; color: var(--orange); }

.bc-chip--ativo,
.bc-chip--ativo.bc-chip--alerta,
.bc-chip--ativo.bc-chip--aviso { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.bc-chip--ativo:has(.bc-x) { padding-right: 11px; }

/* Caderneta (etapa 6): busca das listas de lojas/clientes — respiro da
   antiga .cad-search-bar, lupa no tamanho do SVG que havia (15px) e sem
   o ✕ nativo do type=search (o campo antigo era texto, sem limpar). */
.bc--caderneta { padding: 10px 14px; flex-shrink: 0; }
.bc--caderneta .bc-lupa { font-size: var(--fs-lg); }
.bc--caderneta .bc-input { padding: 0 14px 0 37px; -webkit-appearance: none; appearance: none; }
.bc--caderneta .bc-input::-webkit-search-cancel-button,
.bc--caderneta .bc-input::-webkit-search-decoration,
.bc--caderneta .bc-input::-webkit-search-results-button,
.bc--caderneta .bc-input::-webkit-search-results-decoration {
  -webkit-appearance: none; appearance: none; display: none;
}
</style>
