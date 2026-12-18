<template>
  <nav class="nav" aria-label="Navegação principal">

    <!-- CELULAR: barra com 4 atalhos + Mais -->
    <template v-if="!isDesktop">
      <button v-for="n in barraMobile" :key="n.id"
        class="nav-btn" :class="{ active: abaAtiva === n.id }"
        :title="n.label"
        @click="ir(n.id)">
        <i :class="n.icon"></i>
        <span>{{ n.label }}</span>
      </button>

      <button v-if="gruposSheet.length" class="nav-btn" :class="{ active: menuAberto || maisAtivo }"
        aria-label="Abrir outras áreas"
        aria-controls="nav-overflow-menu"
        :aria-expanded="menuAberto"
        @click="menuAberto = !menuAberto">
        <i class="fas fa-ellipsis"></i>
        <span>Mais</span>
      </button>
    </template>

    <!-- DESKTOP: Painel fixo, grupos recolhíveis e Ajustes fixo -->
    <template v-else>
      <button v-if="painelVisivel" class="nav-btn" :class="{ active: abaAtiva === 'painel' }" title="Painel" @click="ir('painel')">
        <i class="fas fa-chart-pie"></i>
        <span>Painel</span>
      </button>

      <div v-for="g in gruposDesktop" :key="g.id" class="nav-grupo">
        <button type="button" class="nav-grupo-cab" :class="{ 'tem-ativo': g.itens.some(n => n.id === abaAtiva) }"
          :aria-expanded="abertos.has(g.id)" :aria-controls="'nav-grupo-' + g.id"
          @click="alternarGrupo(g.id)">
          <i :class="g.icon" aria-hidden="true"></i>
          <span>{{ g.label }}</span>
          <i class="fas fa-chevron-down nav-grupo-seta" :class="{ aberto: abertos.has(g.id) }" aria-hidden="true"></i>
        </button>
        <div v-show="abertos.has(g.id)" :id="'nav-grupo-' + g.id" class="nav-grupo-itens">
          <button v-for="n in g.itens" :key="n.id" class="nav-btn nav-btn--sub" :class="{ active: abaAtiva === n.id }"
            :title="n.label" @click="ir(n.id)">
            <i :class="n.icon"></i>
            <span>{{ n.label }}</span>
          </button>
        </div>
      </div>

      <button v-if="ajustesVisivel" class="nav-btn nav-btn--rodape" :class="{ active: abaAtiva === 'ajustes' }" title="Ajustes" @click="ir('ajustes')">
        <i class="fas fa-cog"></i>
        <span>Ajustes</span>
      </button>
    </template>

    <!-- Menu "Mais" e backdrop vão para o <body>: a .nav cria a própria camada (z-index 100),
         e dentro dela o menu ficaria sob barras fixas de tela (ex.: "Voltar/Continuar" das Etiquetas). -->
    <Teleport to="body">
      <Transition name="menu-pop">
        <section
          v-if="menuAberto && !isDesktop"
          id="nav-overflow-menu"
          class="nav-overflow-menu"
          aria-labelledby="nav-overflow-title"
          @click.stop
        >
          <header class="nav-overflow-head">
            <div class="nav-overflow-heading">
              <span class="nav-overflow-mark"><i class="fas fa-layer-group" aria-hidden="true"></i></span>
              <div>
                <h2 id="nav-overflow-title">Mais áreas</h2>
                <p>Organizadas por assunto</p>
              </div>
            </div>
            <button type="button" class="nav-overflow-close" aria-label="Fechar menu" @click="menuAberto = false">
              <i class="fas fa-xmark" aria-hidden="true"></i>
            </button>
          </header>

          <div v-for="g in gruposSheet" :key="g.id" class="nav-overflow-grupo">
            <h3 class="nav-overflow-titulo">{{ g.label }}</h3>
            <div class="nav-overflow-grid">
              <button v-for="n in g.itens" :key="n.id"
                class="nav-overflow-item" :class="{ active: abaAtiva === n.id }"
                :aria-current="abaAtiva === n.id ? 'page' : undefined"
                @click="ir(n.id)">
                <span class="nav-overflow-icon"><i :class="n.icon" aria-hidden="true"></i></span>
                <span class="nav-overflow-label">{{ n.label }}</span>
              </button>
            </div>
          </div>
        </section>
      </Transition>

      <!-- Backdrop para fechar o menu -->
      <div v-if="menuAberto && !isDesktop" class="nav-overflow-backdrop" @click="menuAberto = false" />
    </Teleport>
  </nav>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useStore } from '../store.js'
import { useLayoutMode } from '../composables/useLayoutMode.js'
import { itemVisivel, obterBarraMobile, obterGruposVisiveis, grupoDaAba, ABA_PAI, NAV_BARRA_MOBILE } from '../modules/navegacao.js'
const s = useStore()
const { isDesktop } = useLayoutMode()
// 'modulos' é a lista de ids de tela que o Admin pode ver (Ajustes → Perfis).
const props = defineProps({ modulos: { type: Array, default: () => [] } })
const menuAberto = ref(false)

const abaAtiva = computed(() => ABA_PAI[s.tab] || s.tab)
const painelVisivel = computed(() => itemVisivel('painel', props.modulos))
const ajustesVisivel = computed(() => itemVisivel('ajustes', props.modulos))

// Celular: barra enxuta + "Mais" (grupos com o que não está na barra, e Ajustes).
const barraMobile = computed(() => obterBarraMobile(props.modulos))
const gruposMais = computed(() => obterGruposVisiveis(props.modulos, NAV_BARRA_MOBILE))
const gruposSheet = computed(() => {
  const g = [...gruposMais.value]
  if (ajustesVisivel.value) g.push({ id: 'sistema', label: 'Sistema', itens: [{ id: 'ajustes', icon: 'fas fa-cog', label: 'Ajustes' }] })
  return g
})
const maisAtivo = computed(() => gruposSheet.value.some(g => g.itens.some(n => n.id === abaAtiva.value)))

// Desktop: grupos recolhíveis; o grupo da tela atual abre sozinho (estado só em memória).
const gruposDesktop = computed(() => obterGruposVisiveis(props.modulos))
const abertos = ref(new Set())
watch(() => s.tab, (aba) => {
  const g = grupoDaAba(aba)
  if (g && !abertos.value.has(g)) abertos.value = new Set([...abertos.value, g])
}, { immediate: true })
function alternarGrupo(id) {
  const n = new Set(abertos.value)
  n.has(id) ? n.delete(id) : n.add(id)
  abertos.value = n
}

function ir(id) { s.setTab(id); menuAberto.value = false }
</script>

<style scoped>
.nav-overflow-menu {
  position: fixed;
  bottom: calc(72px + env(safe-area-inset-bottom));
  left: 12px;
  right: 12px;
  max-width: 520px;
  margin-inline: auto;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 24px;
  box-shadow: 0 -12px 36px rgba(63,28,30,.18);
  padding: 14px;
  z-index: calc(var(--z-header) + 10);
  max-height: calc(100dvh - 104px - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.nav-overflow-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 2px 2px 14px; }
.nav-overflow-heading { display: flex; align-items: center; gap: 11px; min-width: 0; }
.nav-overflow-mark { display: grid; place-items: center; width: 42px; height: 42px; flex-shrink: 0; border-radius: 14px; background: var(--gold-bg); color: var(--brown); font-size: 1rem; }
.nav-overflow-head h2 { margin: 0; color: var(--brown-dark); font: 400 1.15rem/1.2 var(--font-display); }
.nav-overflow-head p { margin: 3px 0 0; color: var(--muted); font-size: .73rem; }
.nav-overflow-close { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--surface); color: var(--brown-mid); font-size: .9rem; cursor: pointer; }
.nav-overflow-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.nav-overflow-item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 68px;
  padding: 10px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--brown-dark);
  font-family: var(--font);
  font-size: .76rem;
  font-weight: 700;
  border-radius: 16px;
  text-align: left;
  cursor: pointer;
  transition: background var(--t), border-color var(--t), color var(--t), transform var(--t);
}
.nav-overflow-item:active { transform: scale(.98); }
.nav-overflow-icon { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 13px; background: var(--cream); color: var(--brown-mid); font-size: .95rem; }
.nav-overflow-label { min-width: 0; line-height: 1.25; }
.nav-overflow-item.active { border-color: var(--gold); background: var(--gold-bg); color: var(--brown-dark); }
.nav-overflow-item.active .nav-overflow-icon { background: var(--brown); color: #fff; }
.nav-overflow-item:focus-visible, .nav-overflow-close:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 2px; }

.nav-overflow-backdrop {
  position: fixed;
  inset: 0 0 calc(64px + env(safe-area-inset-bottom)) 0; /* deixa a barra de baixo livre */  z-index: calc(var(--z-header) + 9);
}

.menu-pop-enter-active { animation: menu-sheet-in .2s cubic-bezier(.2,.8,.2,1); }
.menu-pop-leave-active { animation: menu-sheet-in .14s ease-in reverse; }
@keyframes menu-sheet-in {
  from { opacity: 0; transform: translateY(18px); }
  to   { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) { .menu-pop-enter-active, .menu-pop-leave-active { animation: none; } }

.nav-overflow-grupo + .nav-overflow-grupo { margin-top: 14px; }
.nav-overflow-titulo { margin: 0 2px 8px; color: var(--muted); font: 800 .66rem/1 var(--font); letter-spacing: .6px; text-transform: uppercase; }

/* Desktop: grupos do menu lateral */
html.is-desktop .nav-grupo { display: flex; flex-direction: column; margin-top: 6px; }
html.is-desktop .nav-grupo-cab {
  display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 8px 14px;
  border: 0; border-radius: var(--r-sm); background: transparent; color: var(--brown-mid);
  font: 800 .78rem var(--font); letter-spacing: .3px; text-align: left; cursor: pointer;
}
html.is-desktop .nav-grupo-cab > i:first-child { width: 22px; text-align: center; font-size: 1rem; color: var(--brown-light); }
html.is-desktop .nav-grupo-cab span { flex: 1; }
html.is-desktop .nav-grupo-cab:hover { background: var(--cream); color: var(--brown); }
html.is-desktop .nav-grupo-cab.tem-ativo { color: var(--brown-dark); }
html.is-desktop .nav-grupo-cab.tem-ativo > i:first-child { color: var(--gold-dark); }
html.is-desktop .nav-grupo-cab:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: -2px; }
html.is-desktop .nav-grupo-seta { width: auto !important; font-size: .62rem !important; color: var(--muted) !important; transition: transform var(--t); }
html.is-desktop .nav-grupo-seta.aberto { transform: rotate(180deg); }
html.is-desktop .nav-grupo-itens { display: flex; flex-direction: column; gap: 2px; margin: 2px 0 4px 14px; padding-left: 6px; border-left: 1px solid var(--border); }
html.is-desktop .nav-btn--sub { min-height: 38px; padding-top: 8px; padding-bottom: 8px; font-size: .84rem; }
html.is-desktop .nav-btn--rodape { margin-top: auto; }
</style>