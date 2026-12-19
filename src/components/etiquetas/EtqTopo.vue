<template>
  <div class="et-topo">
    <!-- Linha 1: voltar + título completo à esquerda, folha em uso à direita (nada corta com "…") -->
    <div class="et-linha1">
      <button type="button" class="et-voltar" aria-label="Voltar" @click="s.voltar()">
        <i class="fas fa-arrow-left" aria-hidden="true"></i>
      </button>
      <h2 class="et-titulo">Etiquetas</h2>
      <button type="button" class="et-folha" :aria-label="`Folha em uso: ${folhaNome}. Trocar folha`" @click="emit('trocar-folha')">
        <span class="et-folha-mini" v-html="folhaMiniatura" aria-hidden="true"></span>
        <span class="et-folha-nome">{{ folhaNome }}</span>
        <i class="fas fa-repeat" aria-hidden="true"></i>
      </button>
    </div>

    <!-- Linha 2: os 4 passos numa faixa só -->
    <nav class="et-passos" aria-label="Passos">
      <template v-for="(p, idx) in passos" :key="p.id">
        <span v-if="idx" class="et-sep" aria-hidden="true">•</span>
        <button
          type="button"
          class="et-passo"
          :class="{ 'is-ativo': passoAtual === idx + 1, 'is-feito': passoAtual > idx + 1 }"
          :disabled="idx + 1 > passoMaximo || (folhaCheia && p.id === 'posicao')"
          :aria-current="passoAtual === idx + 1 ? 'step' : undefined"
          @click="emit('ir', idx + 1)"
        >{{ passoAtual > idx + 1 ? '✓' : idx + 1 + '.' }} {{ p.label }}</button>
      </template>
    </nav>

    <p v-if="subtitulo" class="et-sub">{{ subtitulo }}</p>
  </div>
</template>

<script setup>
import { useStore } from '../../store.js'

defineProps({
  passos: { type: Array, required: true },          // [{ id, label }]
  passoAtual: { type: Number, default: 1 },
  passoMaximo: { type: Number, default: 1 },
  folhaCheia: { type: Boolean, default: false },    // folha inteira escolhida: o passo Posição não existe
  folhaNome: { type: String, default: '' },
  folhaMiniatura: { type: String, default: '' },    // SVG da folha
  subtitulo: { type: String, default: '' },
})
const emit = defineEmits(['ir', 'trocar-folha'])
const s = useStore()
</script>

<style scoped>
.et-topo {
  position: sticky; top: 0; z-index: 20;
  padding: max(6px, env(safe-area-inset-top)) 12px 6px;
  background: #FAF7F5; border-bottom: 1px solid var(--border);
}
.et-linha1 { display: flex; align-items: center; gap: 4px; min-height: 44px; }
.et-voltar {
  display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; margin-left: -8px;
  border: 0; border-radius: 50%; background: transparent; color: #3E1F1B; font-size: 1.05rem; cursor: pointer;
}
.et-voltar:active { background: #F5E6EA; }
.et-voltar:focus-visible, .et-folha:focus-visible, .et-passo:focus-visible { outline: 3px solid #9E3B55; outline-offset: 1px; }
.et-titulo { flex-shrink: 0; margin: 0; font-size: 1.15rem; font-weight: 800; color: #3E1F1B; white-space: nowrap; }

/* Pílula da folha: o nome quebra de linha em vez de ser cortado */
.et-folha {
  margin-left: auto; min-width: 0; display: flex; align-items: center; gap: 6px;
  min-height: 36px; padding: 4px 10px; border: 1px solid #E8C3CC; border-radius: 18px;
  background: #F5E6EA; color: #3E1F1B; cursor: pointer; text-align: left;
}
.et-folha:active { background: #EFD3DA; }
.et-folha i { flex-shrink: 0; color: #9E3B55; font-size: .78rem; }
.et-folha-mini { width: 16px; flex-shrink: 0; line-height: 0; }
.et-folha-mini :deep(svg) { display: block; width: 100%; height: auto; }
.et-folha-nome { min-width: 0; font-size: .78rem; font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
@media (max-width: 400px) { .et-folha-mini { display: none; } }

.et-passos { display: flex; align-items: center; justify-content: space-between; gap: 2px; padding-top: 2px; }
.et-sep { color: var(--border2); font-size: .7rem; flex-shrink: 0; }
.et-passo {
  flex: 0 1 auto; min-width: 0; min-height: 32px; padding: 0 8px; border: 0; border-radius: 16px;
  background: transparent; color: var(--muted); font-size: .74rem; font-weight: 700; white-space: nowrap; cursor: pointer;
}
.et-passo:disabled { cursor: default; opacity: .55; }
.et-passo.is-feito { color: #9E3B55; }
.et-passo.is-ativo { background: #3E1F1B; color: #fff; opacity: 1; }
.et-sub { margin: 4px 0 0; font-size: var(--fs-mini); font-weight: 600; color: var(--muted); }
</style>
