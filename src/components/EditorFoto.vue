<template>
  <Teleport to="body">
    <div class="ef-fundo">
      <div class="ef-caixa" role="dialog" aria-label="Editar foto">
        <div class="ef-area">
          <canvas ref="tela" class="ef-tela" :style="{ filter: filtroCss }" @pointerdown="pegar" @pointermove="arrastar" @pointerup="soltar" @pointercancel="soltar" />
        </div>
        <div class="ef-controles">
          <p class="hint">Arraste a foto para enquadrar.</p>
          <div class="chips">
            <button v-for="f in FORMATOS" :key="f.r" type="button" class="chip" :class="{ active: formato === f.v }" @click="formato = f.v">{{ f.r }}</button>
            <button type="button" class="chip" @click="girar"><i class="fas fa-rotate-right"></i> Girar</button>
          </div>
          <label v-for="c in CONTROLES" :key="c.k" class="ef-ajuste">
            <span>{{ c.r }}</span>
            <input v-model.number="ajuste[c.k]" type="range" :min="c.min" :max="c.max" step="0.01" />
          </label>
        </div>
        <div class="ef-rodape">
          <button type="button" class="btn btn-secondary" @click="$emit('cancelar')">Cancelar</button>
          <button type="button" class="btn btn-ghost" @click="restaurar">Restaurar</button>
          <button type="button" class="btn btn-primary" :disabled="!pronta" @click="aplicar">Usar foto</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'

const props = defineProps({ src: { type: String, required: true }, saida: { type: Number, default: 640 } })
const emit = defineEmits(['cancelar', 'aplicar'])
// "Voltar" do Android cancela a edição da foto, sem fechar o cadastro embaixo.
useVoltarAndroid(ref(true), () => emit('cancelar'))

const FORMATOS = [{ r: 'Quadrada', v: 1 }, { r: '4:3', v: 4 / 3 }, { r: 'Inteira', v: 0 }]
const CONTROLES = [
  { k: 'zoom', r: 'Zoom', min: 1, max: 4 },
  { k: 'brilho', r: 'Brilho', min: 0.6, max: 1.5 },
  { k: 'contraste', r: 'Contraste', min: 0.6, max: 1.5 },
  { k: 'saturacao', r: 'Cor', min: 0, max: 1.8 }
]
const INICIAL = { zoom: 1, brilho: 1, contraste: 1, saturacao: 1 }

const tela = ref(null)
const pronta = ref(false)
const formato = ref(1)
const giro = ref(0)
const ajuste = reactive({ ...INICIAL })
const pos = reactive({ x: 0, y: 0 })
const img = new Image()

const filtroCss = computed(() => `brightness(${ajuste.brilho}) contrast(${ajuste.contraste}) saturate(${ajuste.saturacao})`)

function desenhar() {
  const c = tela.value
  if (!c || !pronta.value) return
  const deitada = giro.value % 180 !== 0
  const larg = deitada ? img.height : img.width
  const alt = deitada ? img.width : img.height
  const prop = formato.value || larg / alt
  const W = Math.round(prop >= 1 ? props.saida : props.saida * prop)
  const H = Math.round(W / prop)
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  const escala = Math.max(W / larg, H / alt) * ajuste.zoom
  // a foto nunca pode deixar faixa vazia dentro do recorte
  const limite = (v, sobra) => Math.max(-sobra, Math.min(sobra, v))
  pos.x = limite(pos.x, (larg * escala - W) / 2)
  pos.y = limite(pos.y, (alt * escala - H) / 2)
  const g = c.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, W, H)
  g.save()
  g.translate(W / 2 + pos.x, H / 2 + pos.y)
  g.rotate(giro.value * Math.PI / 180)
  g.drawImage(img, -img.width * escala / 2, -img.height * escala / 2, img.width * escala, img.height * escala)
  g.restore()
}

watch([formato, giro, () => ajuste.zoom], desenhar)
onMounted(() => {
  img.onload = () => { pronta.value = true; desenhar() }
  img.src = props.src
})

let ultimo = null
function pegar(e) { ultimo = e; e.target.setPointerCapture(e.pointerId) }
function soltar() { ultimo = null }
function arrastar(e) {
  if (!ultimo) return
  const fator = tela.value.width / tela.value.getBoundingClientRect().width
  pos.x += (e.clientX - ultimo.clientX) * fator
  pos.y += (e.clientY - ultimo.clientY) * fator
  ultimo = e
  desenhar()
}
function girar() { giro.value = (giro.value + 90) % 360; pos.x = 0; pos.y = 0 }
function restaurar() {
  Object.assign(ajuste, INICIAL)
  formato.value = 1; giro.value = 0; pos.x = 0; pos.y = 0
  desenhar()
}

// ctx.filter não existe no Safari do iPhone: os ajustes são gravados pixel a pixel
function aplicar() {
  desenhar()
  const c = tela.value
  const g = c.getContext('2d')
  const dados = g.getImageData(0, 0, c.width, c.height)
  const d = dados.data
  const { brilho, contraste, saturacao } = ajuste
  const tom = (v) => Math.max(0, Math.min(255, (v * brilho - 127.5) * contraste + 127.5))
  for (let i = 0; i < d.length; i += 4) {
    const r = tom(d[i]), gr = tom(d[i + 1]), b = tom(d[i + 2])
    const l = 0.2126 * r + 0.7152 * gr + 0.0722 * b
    d[i] = l + (r - l) * saturacao
    d[i + 1] = l + (gr - l) * saturacao
    d[i + 2] = l + (b - l) * saturacao
  }
  g.putImageData(dados, 0, 0)
  emit('aplicar', c.toDataURL('image/jpeg', 0.78))
}
</script>

<style scoped>
.ef-fundo { position: fixed; inset: 0; z-index: var(--z-popover); display: flex; justify-content: center; background: rgba(0,0,0,.6); }
.ef-caixa { display: flex; flex-direction: column; width: 100%; max-width: 430px; height: 100%; background: var(--surface); padding-top: env(safe-area-inset-top); }
.ef-area { flex: 1; min-height: 180px; display: flex; align-items: center; justify-content: center; padding: 16px; background: #1d1716; overflow: hidden; }
.ef-tela { max-width: 100%; max-height: 100%; touch-action: none; cursor: grab; border: 2px solid var(--surface); border-radius: var(--r-s); }
.ef-controles { padding: 10px 16px; overflow-y: auto; }
.ef-ajuste { display: grid; grid-template-columns: 80px 1fr; align-items: center; min-height: 40px; font-size: var(--fs-md); font-weight: 700; color: var(--brown-dark); }
.ef-ajuste input { width: 100%; accent-color: var(--brown); }
.ef-rodape { display: flex; gap: 8px; justify-content: space-between; padding: 12px 16px max(16px, env(safe-area-inset-bottom)); border-top: 1px solid var(--border); }
</style>
