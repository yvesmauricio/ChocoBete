<template>
  <nav class="nav">
    <button v-for="n in itensBarra" :key="n.id"
      class="nav-btn" :class="{ active: abaAtiva === n.id, 'nav-btn--extra-first': n.extra === 'primeiro' }"
      :title="n.label"
      @click="s.setTab(n.id); menuAberto = false">
      <i :class="n.icon"></i>
      <span>{{ isDesktop ? n.label : (n.curto || n.label) }}</span>
    </button>

    <!-- Botão "Mais" — só no celular. No desktop o menu lateral já lista
         todos os módulos, então não precisa de overflow. -->
    <button v-if="!isDesktop" class="nav-btn" :class="{ active: menuAberto || !itensBarra.some(n => n.id === abaAtiva) }"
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
              <div class="nav-overflow-textos">
                <h2 id="nav-overflow-title">Mais áreas</h2>
                <p>Atalhos e gestão do negócio</p>
              </div>
            </div>
            <button type="button" class="nav-overflow-close" aria-label="Fechar menu" @click="menuAberto = false">
              <i class="fas fa-xmark" aria-hidden="true"></i>
            </button>
          </header>

          <!-- 3 grupos em grades pares (2×2, 2×1, 2×2). O que já está na barra de baixo não repete aqui. -->
          <div v-for="g in gruposMais" :key="g.id" class="nav-overflow-grupo" role="group" :aria-labelledby="'nav-g-' + g.id">
            <h3 :id="'nav-g-' + g.id" class="nav-overflow-grupo-nome">{{ g.label }}</h3>
            <div class="nav-overflow-grid">
              <button v-for="n in g.itens" :key="n.id" type="button"
                class="nav-overflow-item" :class="{ active: !n.local && s.tab === n.id }"
                :aria-current="!n.local && s.tab === n.id ? 'page' : undefined"
                @click="abrirItem(n)">
                <span class="nav-overflow-icon"><i :class="n.icon" aria-hidden="true"></i></span>
                <span class="nav-overflow-label">{{ n.label }}</span>

                <span v-if="n.id === 'compras' && comprasPendentes > 0" class="nav-overflow-badge"
                  :aria-label="comprasPendentes + (comprasPendentes === 1 ? ' item para repor' : ' itens para repor')">{{ comprasPendentes > 99 ? '99+' : comprasPendentes }}</span>
                <span v-else-if="n.id === 'backup'" class="nav-overflow-status"
                  :class="backupAtrasado ? 'nav-overflow-status--alerta' : 'nav-overflow-status--ok'"
                  :aria-label="backupAtrasado ? 'Backup atrasado' : 'Backup em dia'">
                  <i v-if="!backupAtrasado" class="fas fa-check" aria-hidden="true"></i>
                </span>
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
import { NAV_PRINCIPAL, obterNavExtraVisiveis, obterGruposMais, obterBarraMobile, ABA_PAI } from '../modules/navegacao.js'
import { insumosParaRepor } from '../modules/painelSugestoes.js'
const s = useStore()
const { isDesktop } = useLayoutMode()
// 'modulos' é a lista de ids de tela que o Admin pode ver (Ajustes → Perfis).
const props = defineProps({ modulos: { type: Array, default: () => [] } })
const menuAberto = ref(false)

const navPrincipalVisiveis = computed(() => NAV_PRINCIPAL.filter(n => props.modulos.includes(n.id)))
const navExtraVisiveis = computed(() => obterNavExtraVisiveis(props.modulos))
// Gaveta "Mais" em 3 grupos pares. Os itens já respeitam as permissões do perfil (props.modulos).
const gruposMais = computed(() => obterGruposMais(props.modulos))

// Badge de Compras: itens ainda não comprados da lista salva; sem lista, os insumos abaixo do mínimo.
const comprasPendentes = computed(() => {
  const salva = s.listaComprasSalva
  if (Array.isArray(salva) && salva.length) return salva.filter(i => !i.checked).length
  return insumosParaRepor(s.produtos).length
})
// Backup: a própria store já decide se está atrasado (Drive > 2 dias ou backup manual > 7 dias).
const backupAtrasado = computed(() => !!s.alertaBackup)

// Itens "locais" (Compras, Backup) abrem uma tela já numa aba específica: a tela de destino lê s.atalhoAba.
function abrirItem(n) {
  if (n.local) {
    s.atalhoAba = n.aba
    s.setTab(n.destino)
  } else {
    s.setTab(n.id)
  }
  menuAberto.value = false
}

// Celular: só os 5 principais na barra (o resto fica em "Mais").
// Desktop: menu lateral com todos os módulos do perfil, os extras separados
// por uma linha (a marca `extra` é usada pelo CSS pra desenhar o divisor).
const itensBarra = computed(() => {
  if (!isDesktop.value) return obterBarraMobile(props.modulos)
  const extras = navExtraVisiveis.value.map((n, i) => ({ ...n, extra: i === 0 ? 'primeiro' : true }))
  return [...navPrincipalVisiveis.value, ...extras]
})
// No celular, telas filhas (ex.: Produzir) acendem o item de onde são abertas.
const abaAtiva = computed(() => isDesktop.value ? s.tab : (ABA_PAI[s.tab] || s.tab))
</script>

<style scoped>
/* Paleta da gaveta (identidade ChocoBete): off-white quente, chocolate, rosé e vinho/berry. */
.nav-overflow-menu {
  --mais-bg: #FAF7F5;
  --mais-texto: #3E1F1B;
  --mais-tinta: #F5E6EA;
  --mais-berry: #9E3B55;
  position: fixed;
  bottom: calc(72px + env(safe-area-inset-bottom));
  left: 12px;
  right: 12px;
  max-width: 520px;
  margin-inline: auto;
  background: var(--mais-bg);
  border: 1px solid var(--border);
  border-radius: 22px;
  box-shadow: 0 -12px 36px rgba(63,28,30,.18);
  padding: 12px;
  z-index: calc(var(--z-header) + 10);
  max-height: calc(100dvh - 104px - env(safe-area-inset-bottom));
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
.nav-overflow-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 0 10px; }
.nav-overflow-heading { display: flex; align-items: center; gap: 10px; min-width: 0; }
.nav-overflow-textos { min-width: 0; }
.nav-overflow-mark { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 12px; background: var(--mais-tinta); color: var(--mais-berry); font-size: .95rem; }
.nav-overflow-head h2 { margin: 0; color: var(--mais-texto); font: 400 1.1rem/1.2 var(--font-display); }
.nav-overflow-head p { margin: 2px 0 0; color: var(--muted); font-size: var(--fs-mini); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nav-overflow-close { display: grid; place-items: center; width: 40px; height: 40px; flex-shrink: 0; border: 1px solid var(--border); border-radius: 50%; background: #fff; color: var(--mais-texto); font-size: .9rem; cursor: pointer; }
.nav-overflow-grupo + .nav-overflow-grupo { margin-top: 10px; }
.nav-overflow-grupo-nome { margin: 0 2px 6px; font: 400 .95rem/1.2 var(--font-display); color: var(--mais-texto); font-synthesis: none; }
.nav-overflow-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
/* Se o perfil esconder um item e sobrar número ímpar, o último ocupa a linha toda (nunca fica buraco). */
.nav-overflow-grid > .nav-overflow-item:last-child:nth-child(odd) { grid-column: 1 / -1; }
.nav-overflow-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 52px;
  padding: 0 10px 0 8px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--mais-texto);
  font-family: var(--font);
  font-size: var(--fs-mini);
  font-weight: 700;
  border-radius: 14px;
  text-align: left;
  cursor: pointer;
  transition: background var(--t), border-color var(--t), color var(--t), transform var(--t);
}
.nav-overflow-item:active { transform: scale(.98); }
.nav-overflow-icon { display: grid; place-items: center; width: 34px; height: 34px; flex-shrink: 0; border-radius: 11px; background: var(--mais-tinta); color: var(--mais-berry); font-size: .9rem; }
.nav-overflow-label { flex: 1; min-width: 0; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nav-overflow-item.active { border-color: var(--mais-berry); background: var(--mais-tinta); }
.nav-overflow-item.active .nav-overflow-icon { background: var(--mais-berry); color: #fff; }
.nav-overflow-item:focus-visible, .nav-overflow-close:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 2px; }

/* Badge numérico (Compras) */
.nav-overflow-badge { display: grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; flex-shrink: 0; border-radius: 999px; background: var(--mais-berry); color: #fff; font-size: .72rem; font-weight: 800; font-variant-numeric: tabular-nums; }
/* Indicador discreto (Backup): ✓ em dia · ponto âmbar atrasado */
.nav-overflow-status { display: grid; place-items: center; width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; }
.nav-overflow-status--ok { background: var(--green-bg, #e6f4ea); color: var(--green, #2e7d4f); font-size: .6rem; }
.nav-overflow-status--alerta { width: 10px; height: 10px; margin-right: 4px; background: #E0A100; box-shadow: 0 0 0 3px rgba(224,161,0,.2); }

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
