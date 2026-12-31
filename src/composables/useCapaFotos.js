// Fotos dos cartões "Dia a dia" e "Festas" da primeira tela (/pedido). Salva no servidor a cada mudança.
import { ref } from 'vue'
import { carregarCapaD1, salvarCapaD1 } from '../services/d1Publish.js'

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

export function useCapaFotos() {
  const fotos = ref(null) // null = ainda não leu o servidor (não deixa salvar por cima)
  const ocupado = ref(false)
  const erro = ref('')

  async function executar(tarefa) {
    if (ocupado.value) return
    ocupado.value = true
    erro.value = ''
    try { await tarefa() } catch (e) { erro.value = e.message }
    ocupado.value = false
  }

  const carregar = () => executar(async () => { fotos.value = await carregarCapaD1() })

  // Só muda a tela depois que o servidor confirmou
  async function gravar(id, lista) {
    const novas = { ...fotos.value, [id]: lista }
    await salvarCapaD1(novas)
    fotos.value = novas
  }

  function adicionar(ev, id) {
    const arquivo = ev.target.files?.[0]
    ev.target.value = ''
    if (arquivo) executar(async () => gravar(id, [...fotos.value[id], await preparar(arquivo)]))
  }
  const remover = (id, i) => executar(() => gravar(id, fotos.value[id].filter((_, n) => n !== i)))

  return { fotos, ocupado, erro, carregar, adicionar, remover }
}
