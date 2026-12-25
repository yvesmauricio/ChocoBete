<template>
  <BaseModal title="Fotos da capa" @close="emit('close')">
    <div class="cf">
      <p class="cf-ajuda">Escolha de 1 a 4 fotos para cada cartão da primeira tela. Com 1 foto, ela ocupa o quadro todo. Sem nenhuma, o site mostra as fotos padrão.</p>
      <p v-if="carregando">Carregando…</p>
      <template v-else-if="!erro">
        <section v-for="c in CARTOES" :key="c.id">
          <h3>{{ c.nome }}</h3>
          <div class="cf-fotos">
            <div v-for="(f, i) in fotos[c.id]" :key="i" class="cf-foto">
              <img :src="f" alt="">
              <button type="button" aria-label="Remover foto" @click="fotos[c.id].splice(i, 1)">×</button>
            </div>
            <label v-if="fotos[c.id].length < 4" class="cf-foto cf-nova">
              <input type="file" accept="image/*" hidden @change="adicionar($event, c.id)">
              <i class="fas fa-camera"></i>
            </label>
          </div>
        </section>
      </template>
      <p v-if="erro" class="cf-erro">{{ erro }}</p>
    </div>
    <template #foot>
      <button class="btn btn-primary" :disabled="carregando || salvando || !pronto" @click="salvar">
        {{ salvando ? 'Salvando…' : 'Salvar no site' }}
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
import { carregarCapaD1, salvarCapaD1 } from '../services/d1Publish.js'
import { useStore } from '../store.js'

const emit = defineEmits(['close'])
const s = useStore()
const CARTOES = [{ id: 'diaadia', nome: 'Dia a dia' }, { id: 'festa', nome: 'Festas e encomendas' }]
const fotos = reactive({ diaadia: [], festa: [] })
const carregando = ref(true)
const salvando = ref(false)
const pronto = ref(false) // só salva depois de ler: senão apagaria o que já está no site
const erro = ref('')

onMounted(async () => {
  try {
    Object.assign(fotos, await carregarCapaD1())
    pronto.value = true
  } catch (e) { erro.value = e.message }
  carregando.value = false
})

// Recorta em quadrado e reduz para 300 × 300
function preparar(arquivo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => {
      const lado = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 300
      canvas.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 300, 300)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.8))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não consegui abrir essa foto. Use JPG ou PNG.')) }
    img.src = url
  })
}

async function adicionar(ev, id) {
  const arquivo = ev.target.files?.[0]
  ev.target.value = ''
  if (!arquivo) return
  erro.value = ''
  try { fotos[id].push(await preparar(arquivo)) } catch (e) { erro.value = e.message }
}

async function salvar() {
  salvando.value = true
  erro.value = ''
  try {
    await salvarCapaD1(fotos)
    s.notify?.('Fotos da capa atualizadas no site.', 'success')
    emit('close')
  } catch (e) { erro.value = e.message }
  salvando.value = false
}
</script>

<style scoped>
.cf { padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.cf-ajuda { color: var(--brown-dark); }
.cf-fotos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.cf-foto { position: relative; width: 76px; height: 76px; border-radius: 12px; overflow: hidden; background: var(--surface); }
.cf-foto img { width: 100%; height: 100%; object-fit: cover; }
.cf-foto button { position: absolute; top: 0; right: 0; width: 32px; height: 32px; border: none; background: rgba(0,0,0,.6); color: #fff; font-size: 20px; }
.cf-nova { display: flex; align-items: center; justify-content: center; border: 1px dashed var(--gold-dark); cursor: pointer; }
.cf-erro { color: #a4243b; }
</style>
