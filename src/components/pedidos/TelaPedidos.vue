<template>
  <!-- Pedidos no celular: ocupa a tela inteira ACIMA da barra de baixo, que continua visível. -->
  <Teleport to="body">
    <section class="tp" :style="{ top: topo + 'px', bottom: altura + 'px' }" :aria-label="title">
      <TelaHeader :titulo="title" contexto="Vender" icone="fas fa-clipboard-list"><template #acoes><slot name="acao" /></template></TelaHeader>
      <div class="tp-corpo"><slot /></div>
    </section>
  </Teleport>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import TelaHeader from '../TelaHeader.vue'
defineProps({ title: String })
// O Cardápio passa @close (igual ao BaseModal). Aqui não há botão de fechar: sai-se pela barra.
defineEmits(['close'])
const altura = ref(0)
const topo = ref(0)
let observador = null
onMounted(() => {
  const nav = document.querySelector('.shell > .nav')
  if (!nav) return
  const cabecalho = document.querySelector('.shell > .hdr')
  const medir = () => { altura.value = nav.offsetHeight; topo.value = cabecalho?.getBoundingClientRect().bottom || 0 }
  medir()
  observador = new ResizeObserver(medir)
  observador.observe(nav)
  if (cabecalho) observador.observe(cabecalho)
})
onUnmounted(() => observador?.disconnect())
</script>

<style scoped>
.tp { position: fixed; left: 0; right: 0; width: 100%; max-width: 480px; margin: 0 auto; z-index: 90; display: flex; flex-direction: column; background: var(--bg); }
.tp-corpo { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; }
</style>
