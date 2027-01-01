<template>
  <Teleport to="body">
    <div class="ep-ov" @click.self="$emit('fechar')">
      <div class="ep" role="dialog" aria-modal="true" aria-label="Editar pedido">
        <header><h3>Editar pedido</h3><button type="button" class="ep-x" aria-label="Fechar" @click="$emit('fechar')">✕</button></header>

        <p v-if="motivoBloqueio" class="ep-aviso">{{ motivoBloqueio }}</p>
        <p v-else-if="fiadoQuitado" class="ep-aviso">O fiado deste pedido já foi quitado. Se mudar o valor, o histórico fica na Caderneta e a diferença aparece como a receber (ou excedente registrado).</p>

        <ul class="ep-itens">
          <li v-for="(i, idx) in itens" :key="idx">
            <span class="ep-nome"><b>{{ i.nome }}</b><small>{{ reais(subtotal(i)) }}</small></span>
            <template v-if="!motivoBloqueio">
              <!-- model-value (não v-model): definirQtd lê o preço unitário
                   da quantidade antiga antes de gravar a nova -->
              <Stepper :model-value="i.qtd" :min="1" :max="QTD_MAXIMA" editavel="inteiro" repetir
                :rotulo="i.nome" @change="novo => definirQtd(i, novo)"
                @invalido="({ motivo, atual }) => avisarQtd(i, motivo, atual)" />
              <button type="button" :aria-label="`Remover ${i.nome}`" :disabled="itens.length === 1" @click="itens.splice(idx, 1)">🗑</button>
            </template>
            <span v-else class="ep-qtd">{{ i.qtd }}×</span>
          </li>
        </ul>
        <label v-if="!motivoBloqueio"><span>Adicionar item</span>
          <select v-model="novo" @change="adicionar">
            <option value="">Escolha…</option>
            <option v-for="c in catalogo" :key="c.uuid" :value="c.uuid">{{ c.nome }} · {{ reais(c.preco) }}</option>
          </select></label>

        <label><span>Como recebe</span>
          <select v-model="recebimento" :disabled="fiadoAberto">
            <option value="retirada">Retirada</option><option value="entrega">Entrega</option>
          </select></label>
        <template v-if="recebimento === 'entrega'">
          <label><span>Endereço</span><textarea v-model="endereco" rows="2"></textarea></label>
          <label><span>Taxa de entrega (R$)</span><input v-model.number="taxa" type="number" inputmode="decimal" min="0" step="0.01" :disabled="fiadoAberto"></label>
        </template>
        <label><span>Observação</span><textarea v-model="obs" rows="2"></textarea></label>

        <p class="ep-total"><span>Total</span><b>{{ reais(total) }}</b></p>
        <p v-if="total !== Number(pedido.total)" class="ep-antes">Antes: {{ reais(pedido.total) }}</p>
        <button type="button" class="ep-salvar" :disabled="!itens.length" @click="salvar">Salvar alterações</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useStore } from '../../store.js'
import { carregarConfigCardapio, carregarConfigOutroCardapio, montarItensCardapio } from '../../composables/useCardapio.js'
import { fiadoQuitado as ehFiadoQuitado, fiadoAberto as ehFiadoAberto } from '../../modules/fiadoRegras.js'
import { QTD_MAXIMA } from '../../modules/quantidadeStepper.js'
import Stepper from '../ui/Stepper.vue'

const props = defineProps({
  pedido: { type: Object, required: true },
  fiado: { type: Object, default: null },
})
const emit = defineEmits(['fechar', 'salvar'])
const s = useStore()

const copia = (v) => JSON.parse(JSON.stringify(v ?? null))
const cent = (v) => Math.round((Number(v) || 0) * 100) / 100
const reais = (v) => 'R$ ' + cent(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 })

const itens = ref(copia(props.pedido.itens) || [])
const endereco = ref(props.pedido.endereco || '')
const obs = ref(props.pedido.obs || '')
const taxa = ref(Number(props.pedido.entregaValor) || 0)
const recebimento = ref(props.pedido.recebimento === 'entrega' || taxa.value > 0 ? 'entrega' : 'retirada')
const novo = ref('')
const catalogo = ref([])

const fiadoQuitado = computed(() => ehFiadoQuitado(props.fiado))
const fiadoAberto = computed(() => ehFiadoAberto(props.fiado))
// Itens e valores ficam travados quando mexer neles desencontraria o estoque
// ou a dívida em aberto. Fiado quitado é histórico: não trava (P3).
const motivoBloqueio = computed(() => {
  if (fiadoAberto.value) return 'Este pedido tem fiado em aberto. Para mudar itens ou valores, receba ou tire do fiado primeiro.'
  if (props.pedido.status === 'pronto') return 'Este pedido já está pronto, então os itens não mudam aqui. Desfaça o pronto ou estorne o lote primeiro.'
  return ''
})

const precoUnit = (i) => i.preco != null ? Number(i.preco) : (Number(i.qtd) > 0 ? Number(i.subtotal || 0) / Number(i.qtd) : 0)
const subtotal = (i) => i.subtotal != null ? Number(i.subtotal) : precoUnit(i) * Number(i.qtd || 0)

// Stepper único: segurar −/+ repete; tocar no número digita a quantidade.
function definirQtd(i, nova) {
  const unit = precoUnit(i)
  i.qtd = nova
  i.subtotal = cent(unit * i.qtd)
  if (i.qtdPronta > i.qtd) i.qtdPronta = i.qtd
  delete i.prontasKit // as trufas prontas do kit precisam ser marcadas de novo
}
function mudarQtd(i, delta) {
  const nova = Number(i.qtd) + delta
  if (nova < 1 || nova > QTD_MAXIMA) return false
  definirQtd(i, nova)
  return nova > 1 && nova < QTD_MAXIMA
}
// Quantidade digitada zero/inválida: o Stepper mantém o valor e avisa aqui —
// nunca remove o item em silêncio (remover é a lixeira, explícita).
function avisarQtd(i, motivo, atual) {
  s.notify(motivo === 'abaixoMin'
    ? `Quantidade zero não remove ${i.nome} — mantive ${atual}. Para tirar do pedido, use a lixeira.`
    : `Quantidade inválida para ${i.nome} — mantive ${atual}. Digite um número inteiro de 1 a ${QTD_MAXIMA}.`, 'warning')
}
function adicionar() {
  const c = catalogo.value.find(x => x.uuid === novo.value)
  novo.value = ''
  if (!c) return
  const atual = itens.value.find(i => i.uuid === c.uuid && !i.kit)
  if (atual) mudarQtd(atual, 1)
  else itens.value.push({ uuid: c.uuid, nome: c.nome, categoria: c.categoria, qtd: 1, subtotal: cent(c.preco) })
}

const itensTotal = computed(() => cent(itens.value.reduce((t, i) => t + subtotal(i), 0)))
const entregaValor = computed(() => recebimento.value === 'entrega' ? cent(Math.max(0, taxa.value)) : 0)
// Sem mudança em itens e taxa, o total original é mantido (preserva desconto ou arredondamento antigo).
const assinatura = (lista, t) => JSON.stringify([(lista || []).map(i => [i.uuid, i.nome, i.qtd]), cent(t)])
const total = computed(() => assinatura(itens.value, entregaValor.value) === assinatura(props.pedido.itens, props.pedido.entregaValor)
  ? cent(props.pedido.total) : cent(itensTotal.value + entregaValor.value))

function salvar() {
  const p = props.pedido
  const campos = { obs: obs.value.trim(), endereco: endereco.value.trim(), recebimento: recebimento.value }
  if (total.value !== cent(p.total) || assinatura(itens.value, entregaValor.value) !== assinatura(p.itens, p.entregaValor)) {
    Object.assign(campos, { itens: copia(itens.value), itensTotal: itensTotal.value, entregaValor: entregaValor.value, total: total.value })
    if (p.cobrarSinal) campos.valorRestante = cent(Math.max(0, total.value - Number(p.valorPix || 0)))
  }
  emit('salvar', campos)
}

onMounted(async () => {
  try {
    const id = props.pedido.cardapioId || 'diaadia'
    const config = await carregarConfigCardapio(id)
    const configOutro = await carregarConfigOutroCardapio(id).catch(() => null)
    catalogo.value = montarItensCardapio(s.receitas, config, { apenasAtivos: true, cardapioId: id, configOutro })
      .filter(i => Number(i.preco) > 0)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  } catch { s.notify('Não consegui carregar o cardápio para adicionar itens.', 'error') }
})
</script>

<style scoped>
.ep-ov { position: fixed; inset: 0; z-index: var(--z-popover); display: flex; align-items: flex-end; justify-content: center; background: rgba(0,0,0,.45); }
.ep { width: 100%; max-width: 430px; max-height: 92vh; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 16px 16px max(16px, env(safe-area-inset-bottom)); border-radius: var(--r-xl) var(--r-xl) 0 0; background: var(--surface); }
header { display: flex; justify-content: space-between; align-items: center; }
h3 { margin: 0; }
button { min-width: 44px; min-height: 44px; border: 1px solid var(--border2); border-radius: var(--r-sm); background: var(--surface); color: var(--brown); font-weight: 800; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
button:disabled { opacity: .35; }
.ep-aviso { margin: 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--orange-bg); color: var(--orange); font-weight: 700; }
.ep-itens { list-style: none; margin: 0; padding: 0; }
.ep-itens li { display: flex; align-items: center; gap: 6px; padding: 6px 0; border-bottom: 1px solid var(--border); }
.ep-nome { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.ep-nome small, .ep-antes { color: var(--muted); font-size: var(--fs-sm); }
.ep-qtd { min-width: 28px; text-align: center; font-weight: 800; }
label { display: flex; flex-direction: column; gap: 4px; font-weight: 700; font-size: var(--fs-sm); }
select, input, textarea { min-height: 48px; padding: 10px 12px; border: 1px solid var(--border2); border-radius: var(--r-sm); background: var(--surface); font: inherit; font-size: var(--fs-xl); }
.ep-total { display: flex; justify-content: space-between; margin: 0; font-size: var(--fs-2xl); }
.ep-antes { margin: -10px 0 0; text-align: right; }
.ep-salvar { min-height: 50px; border: 0; background: var(--brown); color: var(--surface); }
</style>
