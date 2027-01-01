<template>
  <div class="fm">
    <!-- Cabeçalho do card: nome da folha à esquerda, "Início" (ou contagem das marcadas) à direita -->
    <div class="fm-hdr">
      <div class="fm-nome">
        <span class="fm-nome-txt">{{ nome }}</span>
        <button type="button" class="fm-ajuda" :aria-expanded="legenda" aria-label="Mostrar legenda" @click="legenda = !legenda">
          <i class="fas fa-circle-question" aria-hidden="true"></i>
        </button>
      </div>

      <div v-if="!manual" class="fm-inicio" role="group" aria-label="Posição inicial na folha">
        <span class="fm-inicio-rot">Início:</span>
        <button type="button" class="fm-mais-menos" :disabled="inicio <= 1" aria-label="Começar uma posição antes" @click="emit('update:inicio', inicio - 1)">−</button>
        <input
          class="fm-inicio-num" type="number" inputmode="numeric" min="1" :max="porFolha" :value="inicio"
          aria-label="Posição da primeira etiqueta"
          @change="e => emit('update:inicio', limitar(e.target.value))"
        />
        <button type="button" class="fm-mais-menos" :disabled="inicio >= porFolha" aria-label="Começar uma posição depois" @click="emit('update:inicio', inicio + 1)">+</button>
      </div>
      <div v-else class="fm-contagem" role="status">
        <b>{{ marcadas }} / {{ total }}</b> marcadas
        <button v-if="marcadas" type="button" class="fm-limpar" @click="emit('limpar')">Limpar</button>
      </div>
    </div>

    <div v-if="legenda" class="fm-legenda">
      <span class="fm-leg"><i class="fm-dot fm-dot--usada"></i>já usada</span>
      <span class="fm-leg"><i class="fm-dot fm-dot--vazia"></i>vazia</span>
      <span class="fm-leg"><i class="fm-dot fm-dot--sel"></i>{{ manual ? 'marcada' : 'será impressa' }}</span>
      <span v-if="!manual" class="fm-leg"><i class="fm-dot fm-dot--ini"></i>início</span>
    </div>

    <!-- Folha: a largura se ajusta à altura da tela para caber quase inteira sem rolar -->
    <div class="fm-folha" :style="estiloFolha">
      <div
        v-for="cel in celulas" :key="cel.pos"
        class="fm-cel"
        :class="[`fm-cel--${cel.estado}`, { 'fm-cel--clic': manual, 'fm-cel--redonda': forma === 'circulo', 'fm-cel--inicio': inicioPos === cel.pos }]"
        :title="`Posição ${cel.pos}${cel.texto ? ': ' + cel.texto : ''}`"
        @click="manual && emit('celula', cel)"
      >
        <span v-if="cel.texto" class="fm-cel-txt">{{ cel.texto }}</span>
      </div>
    </div>

    <div v-if="totalFolhas > 1" class="fm-nav">
      <button type="button" class="fm-nav-btn" :disabled="folhaAtual <= 1" aria-label="Folha anterior" @click="emit('update:folhaAtual', folhaAtual - 1)">‹</button>
      <span>Folha {{ folhaAtual }} / {{ totalFolhas }}</span>
      <button type="button" class="fm-nav-btn" :disabled="folhaAtual >= totalFolhas" aria-label="Próxima folha" @click="emit('update:folhaAtual', folhaAtual + 1)">›</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  nome: { type: String, default: '' },
  celulas: { type: Array, required: true },       // [{ pos, estado: 'vazio'|'usada'|'selecionada'|'inicio', texto }]
  estiloFolha: { type: Object, default: () => ({}) },
  forma: { type: String, default: 'retangulo' },
  manual: { type: Boolean, default: false },
  inicio: { type: Number, default: 1 },           // modo sequencial: primeira posição livre
  inicioPos: { type: Number, default: 0 },        // posição do início na folha exibida (0 = não está nesta folha)
  porFolha: { type: Number, default: 1 },
  folhaAtual: { type: Number, default: 1 },
  totalFolhas: { type: Number, default: 1 },
  marcadas: { type: Number, default: 0 },         // modo manual
  total: { type: Number, default: 0 },
})
const emit = defineEmits(['update:inicio', 'update:folhaAtual', 'celula', 'limpar'])

const legenda = ref(false)
const limitar = (v) => Math.min(props.porFolha, Math.max(1, Number.parseInt(v, 10) || 1))
</script>

<style scoped>
.fm { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; }
.fm-hdr { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; padding: 6px 10px; border-bottom: 1px solid var(--border); }
.fm-nome { min-width: 0; flex: 1; display: flex; align-items: center; gap: 2px; }
.fm-nome-txt { min-width: 0; font-size: var(--fs-sm); font-weight: 800; color: var(--ink); line-height: 1.2; overflow-wrap: break-word; }
.fm-ajuda { flex-shrink: 0; width: 44px; height: 44px; min-width: 44px; min-height: 44px; border: 0; background: transparent; color: var(--muted); font-size: var(--fs-lg); cursor: pointer; }

.fm-inicio { flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding: 2px; border-radius: var(--r-xl); background: var(--accent-soft); }
.fm-inicio-rot { padding: 0 4px 0 8px; font-size: var(--fs-xs); font-weight: 800; color: var(--ink); }
.fm-mais-menos { width: 44px; height: 44px; min-width: 44px; min-height: 44px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--surface); color: var(--accent); font-size: var(--fs-2xl); font-weight: 700;  cursor: pointer; }
.fm-mais-menos:disabled { opacity: .35; cursor: default; }
.fm-mais-menos:focus-visible, .fm-limpar:focus-visible, .fm-nav-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
.fm-inicio-num { width: 34px; min-height: 44px; border: 0; background: transparent; text-align: center; font-family: var(--mono); font-weight: 800; font-size: var(--fs-lg); color: var(--ink); padding: 0; appearance: none; -moz-appearance: textfield; }
.fm-inicio-num::-webkit-outer-spin-button, .fm-inicio-num::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.fm-inicio-num:focus { outline: none; }

.fm-contagem { flex-shrink: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-xs); color: var(--ink); }
.fm-limpar { min-height: 44px; padding: 0 8px; border: 0; background: transparent; color: var(--accent); font-size: var(--fs-xs); font-weight: 800; text-decoration: underline; cursor: pointer; }

.fm-legenda { display: flex; flex-wrap: wrap; gap: 4px 12px; padding: 6px 10px; background: var(--cream); border-bottom: 1px solid var(--border); }
.fm-leg { display: inline-flex; align-items: center; gap: 5px; font-size: var(--fs-xs); color: var(--muted); }
.fm-dot { width: 10px; height: 10px; border-radius: var(--r-xs); flex-shrink: 0; }
.fm-dot--usada { background: #E3DBD2; border: 1px solid #CFC4B8; }
.fm-dot--vazia { background: var(--surface); border: 1px solid var(--border2); }
.fm-dot--sel { background: var(--ink); }
.fm-dot--ini { background: var(--ink); box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--accent); }

/* aspect-ratio, colunas, linhas, margens e vãos vêm do modelo (estiloFolha); --etq-ratio = largura / altura */
.fm-folha {
  display: grid; gap: 1.5px; padding: 4px; margin: 6px auto; background: var(--cream);
  width: min(100%, calc(58dvh * var(--etq-ratio, 1)));
}
.fm-cel { display: flex; align-items: center; justify-content: center; min-width: 0; min-height: 0; overflow: hidden; border-radius: var(--r-xs); transition: background var(--t); }
.fm-cel--redonda { border-radius: 50%; aspect-ratio: 1; height: 100%; justify-self: center; }
.fm-cel--vazio { background: var(--surface); border: .5px solid var(--border2); }
.fm-cel--usada { background: #E3DBD2; border: .5px solid #CFC4B8; }
.fm-cel--selecionada { background: var(--ink); border: .5px solid var(--ink); }
.fm-cel--inicio { background: var(--ink); border: .5px solid var(--ink); }
/* Ponto de início: contorno vinho em volta da primeira posição */
.fm-cel--inicio, .fm-cel.fm-cel--inicio { box-shadow: 0 0 0 1.5px var(--surface), 0 0 0 3px var(--accent); position: relative; z-index: 1; }
.fm-cel--clic { cursor: pointer; touch-action: manipulation; }
.fm-cel--clic.fm-cel--vazio:active { background: var(--accent-soft); }
.fm-cel--clic.fm-cel--selecionada:active { opacity: .8; }
.fm-cel-txt { padding: 1px; font-size: 5px; line-height: 1.1; color: var(--surface); text-align: center; word-break: break-word; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }

.fm-nav { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 10px 6px; font-size: var(--fs-xs); color: var(--muted); }
.fm-nav-btn { min-width: 44px; min-height: 44px; border: 0; background: transparent; color: var(--accent); font-size: var(--fs-3xl); cursor: pointer; }
.fm-nav-btn:disabled { opacity: .3; cursor: default; }
</style>
