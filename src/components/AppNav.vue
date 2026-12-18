<template>
  <nav class="nav">
    <button v-for="n in itensBarra" :key="n.id"
      class="nav-btn" :class="{ active: s.tab === n.id, 'nav-btn--extra-first': n.extra === 'primeiro' }"
      :title="n.label"
      @click="s.setTab(n.id); menuAberto = false">
      <i :class="n.icon"></i>
      <span>{{ n.label }}</span>
    </button>

    <!-- Botão "Mais" — só no celular. No desktop o menu lateral já lista
         todos os módulos, então não precisa de overflow. -->
    <button v-if="!isDesktop" class="nav-btn" :class="{ active: menuAberto || navExtraVisiveis.some(n => s.tab === n.id) }"
      aria-label="Abrir outras áreas"
      aria-controls="nav-overflow-menu"
      :aria-expanded="menuAberto"
      @click="menuAberto = !menuAberto">
      <i class="fas fa-ellipsis"></i>
      <span>Mais</span>
    </button>

    <!-- Menu de overflow e backdrop são levados pro <body>: a .nav cria a própria camada
         (z-index 100), então, dentro dela, o menu ficava SOB qualquer barra fixa de tela
         (ex.: "Voltar/Continuar" das Etiquetas, z-index 101). Fora dela, o z-index do menu
         (110) passa a valer de verdade e ele fica acima dessas barras. -->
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
                <p>Outros espaços do seu negócio</p>
              </div>
            </div>
            <button type="button" class="nav-overflow-close" aria-label="Fechar menu" @click="menuAberto = false">
              <i class="fas fa-xmark" aria-hidden="true"></i>
            </button>
          </header>

          <!-- Mesmos grupos do Painel › Minhas áreas. O que já está na barra de baixo não repete aqui. -->
          <div v-for="g in gruposMais" :key="g.id" class="nav-overflow-grupo" role="group" :aria-labelledby="'nav-g-' + g.id">
            <h3 :id="'nav-g-' + g.id" class="nav-overflow-grupo-nome">{{ g.label }}</h3>
            <div class="nav-overflow-grid">
              <button v-for="n in g.itens" :key="n.id"
                class="nav-overflow-item" :class="{ active: s.tab === n.id }"
                :aria-current="s.tab === n.id ? 'page' : undefined"
                @click="s.setTab(n.id); menuAberto = false">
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
import { computed, ref } from 'vue'
import { useStore } from '../store.js'
import { useLayoutMode } from '../composables/useLayoutMode.js'
import { NAV_PRINCIPAL, obterNavExtraVisiveis, obterGruposVisiveis } from '../modules/navegacao.js'
const s = useStore()
const { isDesktop } = useLayoutMode()
// 'modulos' é a lista de ids de tela que o Admin pode ver (Ajustes → Perfis).
const props = defineProps({ modulos: { type: Array, default: () => [] } })
const menuAberto = ref(false)

const navPrincipalVisiveis = computed(() => NAV_PRINCIPAL.filter(n => props.modulos.includes(n.id)))
const navExtraVisiveis = computed(() => obterNavExtraVisiveis(props.modulos))
// "Mais" em grupos: só o que não está na barra de baixo (Compras é aba do Painel, fica de fora).
const gruposMais = computed(() => obterGruposVisiveis(props.modulos, { excluir: NAV_PRINCIPAL.map(n => n.id) }))

// Celular: só os 5 principais na barra (o resto fica em "Mais").
// Desktop: menu lateral com todos os módulos do perfil, os extras separados
// por uma linha (a marca `extra` é usada pelo CSS pra desenhar o divisor).
const itensBarra = computed(() => {
  if (!isDesktop.value) return navPrincipalVisiveis.value
  const extras = navExtraVisiveis.value.map((n, i) => ({ ...n, extra: i === 0 ? 'primeiro' : true }))
  return [...navPrincipalVisiveis.value, ...extras]
})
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
.nav-overflow-head p { margin: 3px 0 0; color: var(--muted); font-size: var(--fs-mini); }
.nav-overflow-close { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--surface); color: var(--brown-mid); font-size: .9rem; cursor: pointer; }
.nav-overflow-grupo + .nav-overflow-grupo { margin-top: 14px; }
.nav-overflow-grupo-nome { margin: 0 2px 8px; font: 400 1rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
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
  font-size: var(--fs-mini);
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
</style>
