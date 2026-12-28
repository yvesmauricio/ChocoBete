<template>
  <!-- Sem pendência, a seção inteira some (nem o título fica) -->
  <section v-if="pendencias.length" class="at" aria-labelledby="at-tit">
    <h3 id="at-tit" class="pn-secao">Atenção hoje</h3>
    <div class="at-pilha">
      <button v-for="p in pendencias" :key="p.id" type="button" class="at-linha" @click="abrir(p)">
        <span class="at-ico" :class="'at-ico--' + p.tom"><i :class="p.icone" aria-hidden="true"></i></span>
        <span class="at-txt">
          <strong>{{ p.titulo }}</strong>
          <small>{{ p.detalhe }}</small>
        </span>
        <i class="fas fa-chevron-right at-seta" aria-hidden="true"></i>
      </button>
    </div>
  </section>
  <p v-else class="at-ok"><i class="fas fa-circle-check" aria-hidden="true"></i> Nenhuma pendência agora</p>
</template>

<script setup>
import { toRef } from 'vue'
import { useStore } from '../../store.js'
import { usePainelPendencias } from '../../composables/usePainelPendencias.js'

const props = defineProps({ modulos: { type: Array, default: () => [] } })
const s = useStore()
const { pendencias } = usePainelPendencias(s, toRef(props, 'modulos'))

function abrir(p) {
  if (p.atalho) s.atalhoAba = p.atalho // o Painel lê o atalho e abre a lista de Compras
  else s.setTab(p.aba)
}
</script>

<style scoped>
.at-ok { display: flex; align-items: center; gap: 8px; font-size: var(--txt-2); color: var(--muted); }
.at-ok i { color: var(--green); }
.at { display: flex; flex-direction: column; gap: 8px; }
.at-pilha { display: flex; flex-direction: column; gap: 8px; }

.at-linha {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 10px 14px 10px 10px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow-sm);
  text-align: left; font-family: var(--font); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.at-linha:active { background: var(--cream-deep); transform: scale(.99); }
.at-linha:focus-visible { outline: 3px solid var(--pn-berry, #9E3B55); outline-offset: 2px; }

.at-ico { flex-shrink: 0; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; font-size: .95rem; }
.at-ico--atraso { background: var(--red-bg); color: var(--red); }
.at-ico--producao { background: #EFE3DF; color: #5f2d2f; }
.at-ico--estoque { background: #FDEBD3; color: #B04F06; }                    /* âmbar */
.at-ico--receita { background: #F5E6EA; color: var(--pn-berry, #9E3B55); }   /* vinho */

.at-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.at-txt strong { font-size: .96rem; font-weight: 800; color: var(--pn-choc, #3E1F1B); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-txt small { font-size: var(--fs-mini); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.at-seta { flex-shrink: 0; color: var(--text-faint); font-size: var(--fs-mini); }
</style>
