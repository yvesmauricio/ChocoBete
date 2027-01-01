<template>
  <!-- Dados de exemplo (P3): visível só enquanto houver exemplo no
       banco. Apagar tudo num toque, sem tocar em dado real. -->
  <section v-if="visivel" class="ex" aria-labelledby="ex-titulo">
    <div class="ex-txt">
      <h3 id="ex-titulo"><i class="fas fa-flask" aria-hidden="true"></i> Dados de exemplo ativos</h3>
      <p>Insumos, receita e cliente marcados “Exemplo” para explorar. Eles não entram no cardápio, no checklist nem no MEI.</p>
    </div>
    <button type="button" class="ex-apagar" :disabled="apagando" @click="apagar">
      {{ apagando ? 'Apagando…' : 'Apagar exemplos' }}
    </button>
  </section>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { useStore } from '../store.js'
import { exemplosAtivos, apagarExemplos } from '../services/onboarding.js'

const s = useStore()
const visivel = ref(false)
const apagando = ref(false)

async function carregar() {
  visivel.value = await exemplosAtivos(s).catch(() => false)
}
onMounted(carregar)
watch(() => [s.tab, s.dadosVersao, s.produtos.length, s.receitas.length], carregar)

async function apagar() {
  if (apagando.value) return
  apagando.value = true
  try {
    const { apagados } = await apagarExemplos(s)
    visivel.value = false
    s.notify(apagados ? 'Exemplos apagados. Seus dados reais não foram tocados.' : 'Nenhum exemplo encontrado.', 'success')
  } catch (e) {
    console.error(e)
    s.notify(e?.message || 'Não foi possível apagar os exemplos.', 'error')
    await carregar()
  } finally {
    apagando.value = false
  }
}
</script>

<style scoped>
.ex {
  display: flex; align-items: center; gap: 12px;
  padding: 14px; background: var(--orange-bg);
  border: 1px solid var(--border); border-radius: var(--r-lg);
}
.ex-txt { flex: 1; min-width: 0; }
.ex-txt h3 { margin: 0; font-size: var(--fs-lg); font-weight: 800; color: var(--ink); overflow-wrap: break-word; }
.ex-txt p { margin: 2px 0 0; font-size: var(--fs-sm); font-weight: 600; line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.ex-apagar {
  flex-shrink: 0; min-height: 44px; padding: 0 16px;
  border: 0; border-radius: var(--r-md); cursor: pointer;
  background: var(--brown); color: var(--surface);
  font-family: var(--font); font-size: var(--fs-md); font-weight: 800;
}
.ex-apagar:disabled { opacity: .5; cursor: default; }
</style>
