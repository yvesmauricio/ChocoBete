<template>
  <nav class="nav">
    <button v-for="n in itensBarra" :key="n.id"
      class="nav-btn" :class="{ active: abaAtiva === n.id }"
      :title="n.label"
      @pointerdown="preCarregarAba(n.id)"
      @click="s.setTab(n.id); menuAberto = false">
      <i :class="n.icon"></i>
      <span>{{ n.curto || n.label }}</span>
    </button>

    <button class="nav-btn" :class="{ active: menuAberto || !itensBarra.some(n => n.id === abaAtiva) }"
      :aria-label="rotuloMais"
      aria-controls="nav-overflow-menu"
      :aria-expanded="menuAberto"
      @click="menuAberto = !menuAberto">
      <i class="fas fa-ellipsis"></i>
      <span>Mais</span>
      <!-- Urgência que antes só aparecia dentro da gaveta: número de compras
           pendentes, ou ponto âmbar quando é só o backup atrasado. -->
      <span v-if="urgenciaMais" class="nav-mais-badge" :class="{ 'nav-mais-badge--ponto': !comprasUrgentes }" aria-hidden="true">{{ comprasUrgentes ? (comprasPendentes > 99 ? '99+' : comprasPendentes) : '' }}</span>
    </button>

    <!-- Menu de overflow e backdrop são levados pro <body>: a .nav cria a própria camada
         (z-index 100), então, dentro dela, o menu ficava SOB qualquer barra fixa de tela
         (ex.: "Voltar/Continuar" das Etiquetas, z-index 101). Fora dela, o z-index do menu
         (110) passa a valer de verdade e ele fica acima dessas barras. -->
    <Teleport to="body">
      <Transition name="menu-pop">
        <section
          v-if="menuAberto"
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
                @pointerdown="preCarregarAba(n.destino || n.id)"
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
      <div v-if="menuAberto" class="nav-overflow-backdrop" @click="menuAberto = false" />
    </Teleport>
  </nav>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useStore } from '../store.js'
import { obterGruposMais, obterBarraMobile, ABA_PAI } from '../modules/navegacao.js'
import { insumosParaRepor } from '../modules/painelSugestoes.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { preCarregarAba } from '../views/abasAsync.js'
const s = useStore()
// 'modulos' é a lista de ids de tela que o Admin pode ver (Ajustes → Perfis).
const props = defineProps({ modulos: { type: Array, default: () => [] } })
const menuAberto = ref(false)
// "Voltar" do Android fecha a gaveta Mais antes de navegar de aba.
useVoltarAndroid(menuAberto, () => { menuAberto.value = false })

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
// Badge do botão Mais: só sinaliza o que a gaveta realmente mostra para este
// perfil (sem Compras/Backup visíveis, nada de badge apontando pro vazio).
const idsMais = computed(() => new Set(gruposMais.value.flatMap(g => g.itens.map(n => n.id))))
const comprasUrgentes = computed(() => idsMais.value.has('compras') && comprasPendentes.value > 0)
const backupUrgente = computed(() => idsMais.value.has('backup') && backupAtrasado.value)
const urgenciaMais = computed(() => comprasUrgentes.value || backupUrgente.value)
const rotuloMais = computed(() => {
  const partes = []
  if (comprasUrgentes.value) partes.push(comprasPendentes.value === 1 ? '1 item para repor nas Compras' : `${comprasPendentes.value} itens para repor nas Compras`)
  if (backupUrgente.value) partes.push('backup atrasado')
  return partes.length ? `Abrir outras áreas (${partes.join('; ')})` : 'Abrir outras áreas'
})

// Itens "locais" (Compras, Backup) abrem uma tela já numa aba específica:
// pedido tipado (modo = aba interna) que a tela de destino consome.
function abrirItem(n) {
  if (n.local) s.navegar(n.destino, { modo: n.aba, origem: 'mais' })
  else s.setTab(n.id)
  menuAberto.value = false
}

// Os 5 principais ficam na barra; o resto, em "Mais".
const itensBarra = computed(() => obterBarraMobile(props.modulos))
// Telas filhas (ex.: Produzir) acendem o item de onde são abertas.
const abaAtiva = computed(() => ABA_PAI[s.tab] || s.tab)
</script>

<style scoped>
/* Paleta da gaveta (identidade ChocoBete): off-white quente, chocolate, rosé e vinho/berry. */
.nav-overflow-menu {
  position: fixed;
  bottom: calc(72px + env(safe-area-inset-bottom));
  left: 12px;
  right: 12px;
  max-width: 430px;
  margin-inline: auto;
  background: var(--paper);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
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
.nav-overflow-mark { display: grid; place-items: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-lg); }
.nav-overflow-head h2 { margin: 0; color: var(--ink); font: var(--titulo-peso) var(--titulo-tamanho)/var(--titulo-linha) var(--titulo-fonte); overflow-wrap: normal; word-break: normal; hyphens: none; }
.nav-overflow-head p { margin: 2px 0 0; color: var(--muted); font-size: var(--fs-sm); line-height: 1.3; white-space: normal; overflow-wrap: break-word; }
.nav-overflow-close { display: grid; place-items: center; width: 44px; height: 44px; flex-shrink: 0; border: 1px solid var(--border); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: var(--fs-md); cursor: pointer; }
.nav-overflow-grupo + .nav-overflow-grupo { margin-top: 10px; }
.nav-overflow-grupo-nome { margin: 0 2px 6px; font: var(--titulo-secao-peso) var(--titulo-secao-tamanho)/1.25 var(--titulo-fonte); color: var(--ink); }
.nav-overflow-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
/* Se o perfil esconder um item e sobrar número ímpar, o último ocupa a linha toda (nunca fica buraco). */
.nav-overflow-grid > .nav-overflow-item:last-child:nth-child(odd) { grid-column: 1 / -1; }
.nav-overflow-item {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  min-height: 52px;
  /* Badge (Compras) fica na mesma linha do rótulo, nunca desce dobrando
     a altura: ícone/gaps enxutos abrem espaço em 360px (coluna de 152px)
     pra "Compras" + badge até "99+" sem partir a palavra. */
  flex-wrap: nowrap;
  padding: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font);
  font-size: var(--fs-sm);
  font-weight: 700;
  border-radius: var(--r-md);
  text-align: left;
  cursor: pointer;
  transition: background var(--t), border-color var(--t), color var(--t), transform var(--t);
}
.nav-overflow-item:active { transform: scale(.98); }
.nav-overflow-icon { display: grid; place-items: center; width: 30px; height: 30px; flex-shrink: 0; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-md); }
.nav-overflow-label { flex: 1; min-width: min-content; line-height: 1.25; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
.nav-overflow-item.active { border-color: var(--accent); background: var(--accent-soft); }
.nav-overflow-item.active .nav-overflow-icon { background: var(--accent); color: var(--surface); }
.nav-overflow-item:focus-visible, .nav-overflow-close:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 2px; }

/* Badge de urgência no botão Mais (sobre o ícone, sem empurrar o rótulo) */
.nav-mais-badge { position: absolute; top: 4px; right: calc(50% - 24px); display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: var(--r-full); background: var(--accent); color: var(--surface); font-size: var(--fs-2xs); font-weight: 800; font-variant-numeric: tabular-nums; box-shadow: 0 0 0 2px var(--surface); pointer-events: none; }
.nav-mais-badge--ponto { min-width: 10px; width: 10px; height: 10px; padding: 0; top: 8px; right: calc(50% - 17px); background: #E0A100; box-shadow: 0 0 0 3px rgba(224,161,0,.2); }

/* Badge numérico (Compras): compacto e sem quebrar, na linha do rótulo */
.nav-overflow-badge { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; flex-shrink: 0; white-space: nowrap; border-radius: var(--r-full); background: var(--accent); color: var(--surface); font-size: var(--fs-2xs); font-weight: 800; font-variant-numeric: tabular-nums; }
/* Indicador discreto (Backup): ✓ em dia · ponto âmbar atrasado */
.nav-overflow-status { display: grid; place-items: center; width: 18px; height: 18px; flex-shrink: 0; border-radius: 50%; }
.nav-overflow-status--ok { background: var(--green-bg); color: var(--green); font-size: var(--fs-3xs); }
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
