<template>
  <!-- Com publicação própria: link + Enviar/Copiar/Abrir, como sempre. -->
  <section v-if="url" class="lk" aria-labelledby="lk-tit">
    <div class="lk-topo">
      <span class="lk-ico"><i class="fas fa-link" aria-hidden="true"></i></span>
      <div class="lk-txt">
        <strong id="lk-tit">Meu cardápio digital</strong>
        <small class="lk-url">{{ urlCurta }}</small>
      </div>
    </div>
    <div class="lk-acoes">
      <button type="button" class="lk-btn lk-principal" @click="enviar"><i class="fas fa-share-nodes" aria-hidden="true"></i> Enviar</button>
      <button type="button" class="lk-btn" @click="copiar"><i class="fas fa-copy" aria-hidden="true"></i> Copiar</button>
      <a class="lk-btn" :href="url" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i> Abrir</a>
    </div>
  </section>
  <!-- Sem publicação própria: nenhum link (seria o de outra confeitaria),
       só o convite para montar e publicar o seu. -->
  <section v-else-if="carregado" class="lk" aria-labelledby="lk-tit">
    <div class="lk-topo">
      <span class="lk-ico"><i class="fas fa-utensils" aria-hidden="true"></i></span>
      <div class="lk-txt">
        <strong id="lk-tit">Publique seu cardápio</strong>
        <small class="lk-sub">Seu link para enviar aos clientes aparece aqui depois da primeira publicação.</small>
      </div>
    </div>
    <button type="button" class="lk-btn lk-principal lk-btn--largo" @click="abrirCardapio">
      <i class="fas fa-pen" aria-hidden="true"></i> Montar meu cardápio
    </button>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onActivated } from 'vue'
import { useStore } from '../../store.js'
import { obterLinkCardapio } from '../../services/linkCardapio.js'

const s = useStore()
const url = ref('')
const carregado = ref(false)
const carregar = async () => { url.value = await obterLinkCardapio(); carregado.value = true }
onMounted(carregar)
onActivated(carregar)

function abrirCardapio() {
  s.navegar('cardapio', { modo: 'edicao', origem: 'painel' })
}

const urlCurta = computed(() => url.value.replace(/^https?:\/\//, ''))

async function copiar() {
  try {
    await navigator.clipboard.writeText(url.value)
    s.notify?.('Link do cardápio copiado.', 'success')
  } catch {
    s.notify?.('Não consegui copiar. Link: ' + url.value, 'error')
  }
}

async function enviar() {
  const titulo = s.company?.nome ? `Cardápio ${s.company.nome}` : 'Cardápio'
  if (navigator.share) {
    try { await navigator.share({ title: titulo, text: 'Faça seu pedido pelo nosso cardápio 🍫', url: url.value }); return } catch { /* cancelou ou não deu: tenta copiar */ }
  }
  await copiar()
}
</script>

<style scoped>
.lk { display: flex; flex-direction: column; gap: 10px; padding: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.lk-topo { display: flex; align-items: center; gap: 12px; min-width: 0; }
.lk-ico { flex-shrink: 0; display: grid; place-items: center; width: 42px; height: 42px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-xl); }
.lk-txt { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.lk-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--ink); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.lk-url { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lk-sub { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); line-height: 1.4; }
.lk-btn--largo { width: 100%; }
.lk-acoes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.lk-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 8px;
  background: var(--surface); border: 1px solid var(--border2); border-radius: var(--r-md);
  color: var(--ink); font: 700 var(--fs-md) var(--font); text-decoration: none; cursor: pointer; white-space: nowrap;
  transition: background var(--t), transform var(--t);
}
.lk-btn i { font-size: var(--fs-md); color: var(--accent); }
.lk-btn:active { transform: scale(.97); }
.lk-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.lk-principal { background: var(--accent); border-color: var(--accent); color: var(--surface); }
.lk-btn.lk-principal i { color: var(--surface); }
</style>
