<template>
  <div class="pd-card pg">
    <div class="pg-topo">
      <span class="pg-rot">Pagamento</span>
      <b :class="'pg-est pg-est--' + estado.id">{{ rotulo }}</b>
    </div>
    <p v-if="estado.recebido > 0 && estado.falta > 0" class="pg-nota">Já recebido: {{ reais(estado.recebido) }}</p>
    <p v-if="estado.id === 'indefinido' && pedido.valorPix" class="pg-nota">Pix pedido no site: {{ reais(pedido.valorPix) }}. Confira se caiu antes de marcar.</p>

    <template v-if="modo === ''">
      <div class="pg-acoes">
        <template v-if="!fiado">
          <button type="button" class="cp-acao" @click="abrirValor">{{ estado.id === 'indefinido' ? 'Informar recebido' : 'Alterar recebido' }}</button>
          <button v-if="estado.falta > 0 && pedido.status !== 'cancelado'" type="button" class="cp-acao" @click="abrirFiado">Colocar no fiado</button>
          <button v-if="estado.id !== 'indefinido'" type="button" class="cp-acao" @click="$emit('receber', null)">Limpar</button>
        </template>
        <button v-else type="button" class="cp-acao" @click="removerFiado">{{ fiadoQuitado ? 'Desvincular fiado quitado' : 'Tirar do fiado' }}</button>
      </div>
      <p v-if="fiado && fiadoQuitado" class="pg-nota">Fiado de {{ fiado.clienteNome }} já quitado. Desvincular mantém o histórico na Caderneta.</p>
      <p v-else-if="fiado" class="pg-nota">Fiado de {{ fiado.clienteNome }}. Os recebimentos são lançados na Caderneta.</p>
    </template>

    <div v-else-if="modo === 'valor'" class="pg-form">
      <label><span>Quanto você já recebeu (R$)</span>
        <input v-model.number="valor" type="number" inputmode="decimal" min="0" :max="total" step="0.01"></label>
      <div class="pg-acoes">
        <button type="button" class="cp-acao" @click="valor = total">Tudo ({{ reais(total) }})</button>
        <button type="button" class="cp-acao cp-acao--principal" :disabled="!valorValido" @click="salvarValor">Salvar</button>
        <button type="button" class="cp-acao" @click="modo = ''">Voltar</button>
      </div>
    </div>

    <div v-else class="pg-form">
      <label><span>Cliente na Caderneta</span>
        <select v-model="clienteId">
          <option :value="null" disabled>Escolha…</option>
          <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nome }}</option>
          <option value="novo">+ Cadastrar {{ nome }}</option>
        </select></label>
      <label v-if="clienteId === 'novo'"><span>Loja</span>
        <select v-model="lojaId">
          <option :value="null" disabled>{{ lojas.length ? 'Escolha…' : 'Cadastre uma loja na Caderneta' }}</option>
          <option v-for="l in lojas" :key="l.id" :value="l.id">{{ l.nome }}</option>
        </select></label>
      <label><span>Pagar até</span><input v-model="vencimento" type="date"></label>
      <div class="pg-acoes">
        <button type="button" class="cp-acao cp-acao--principal" :disabled="!fiadoValido || salvando" @click="salvarNoFiado">Lançar {{ reais(estado.falta) }} no fiado</button>
        <button type="button" class="cp-acao" @click="modo = ''">Voltar</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useStore } from '../../store.js'
import { R$ } from '../../utils.js'
import { getTodosClientes, getLojas, salvarClienteValidado, chaveTelefone, normalizar } from '../../composables/useCaderneta.js'
import { estadoPagamento, totalDoPedido, lancarNoFiado, tirarDoFiado, fiadoQuitado as ehFiadoQuitado } from '../../modules/pagamentoPedido.js'
import { validarVencimento } from '../../modules/fiadoRegras.js'
import { useConfirm } from '../../composables/useConfirm.js'

const props = defineProps({
  pedido: { type: Object, required: true },
  fiado: { type: Object, default: null },
  nome: { type: String, default: '' },
  telefone: { type: String, default: '' },
})
const emit = defineEmits(['receber', 'mudou'])
const s = useStore()
const confirmar = useConfirm()
const fiadoQuitado = computed(() => ehFiadoQuitado(props.fiado))
const reais = (v) => `R$ ${R$(v)}`.replace('R$ R$', 'R$')
const total = computed(() => totalDoPedido(props.pedido))
const estado = computed(() => estadoPagamento(props.pedido, props.fiado))
const rotulo = computed(() => ({
  indefinido: 'Não informado', pago: 'Pago',
  receber: `Receber ${reais(estado.value.falta)}`, fiado: `Fiado ${reais(estado.value.falta)}`,
}[estado.value.id]))

const modo = ref('')
const valor = ref(0)
const clientes = ref([])
const lojas = ref([])
const clienteId = ref(null)
const lojaId = ref(null)
const vencimento = ref('')
const salvando = ref(false)
watch(() => props.pedido.uuid, () => { modo.value = '' })

const valorValido = computed(() => valor.value !== '' && valor.value >= 0 && valor.value <= total.value)
const fiadoValido = computed(() => !!vencimento.value && (clienteId.value === 'novo' ? !!lojaId.value : !!clienteId.value))

function abrirValor() { valor.value = estado.value.recebido; modo.value = 'valor' }
function salvarValor() { emit('receber', Number(valor.value)); modo.value = '' }

async function abrirFiado() {
  const [todos, ls] = await Promise.all([getTodosClientes(), getLojas()])
  clientes.value = todos.filter(c => !c.arquivado).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  lojas.value = ls
  const tel = chaveTelefone(props.telefone)
  const achado = clientes.value.find(c => (tel && chaveTelefone(c.telefone) === tel) || normalizar(c.nome) === normalizar(props.nome))
  clienteId.value = achado?.id ?? null
  lojaId.value = null
  const d = new Date(); d.setDate(d.getDate() + 7)
  vencimento.value = d.toLocaleDateString('sv')
  modo.value = 'fiado'
}

async function salvarNoFiado() {
  const venc = validarVencimento(vencimento.value, { hojeISO: new Date().toLocaleDateString('sv') })
  if (venc.erro) { s.notify(venc.erro, 'error'); return }
  if (venc.aviso) {
    const ok = await confirmar.ask(`${venc.aviso} Lançar assim mesmo?`,
      { title: 'Vencimento no passado', confirmLabel: 'Lançar vencido', cancelLabel: 'Voltar' })
    if (!ok) return
  }
  salvando.value = true
  try {
    let id = clienteId.value
    if (id === 'novo') {
      const r = await salvarClienteValidado({ nome: props.nome, telefone: props.telefone, lojaId: lojaId.value })
      // Duplicado (telefone já cadastrado, inclusive arquivado): oferece usar
      // o cadastro existente em vez de falhar com "cliente não encontrado".
      id = r.ok ? r.id : r.dup?.cliente?.id
      if (!r.ok && id) {
        const dup = r.dup.cliente
        const ok = await confirmar.ask(
          `Já existe ${dup.nome || 'um cliente'} cadastrado com esse telefone${dup.arquivado ? ' (arquivado)' : ''}. Lançar o fiado nesse cadastro${dup.arquivado ? ', reativando ele' : ''}?`,
          { title: 'Cliente já cadastrado', confirmLabel: 'Usar esse cadastro', cancelLabel: 'Voltar' })
        if (!ok) return
        if (dup.arquivado) await salvarClienteValidado({ id, arquivado: false })
      }
    }
    await lancarNoFiado(props.pedido, id, vencimento.value)
    modo.value = ''
    emit('mudou')
  } catch (e) {
    s.notify(e.message || 'Não deu pra lançar no fiado.', 'error')
  } finally { salvando.value = false }
}

async function removerFiado() {
  try { await tirarDoFiado(props.pedido.uuid); emit('mudou') }
  catch (e) { s.notify(e.message, 'error') }
}
</script>

<style scoped>
.pg { display: flex; flex-direction: column; gap: 8px; padding: 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); }
.pg-topo { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.pg-rot { font-weight: 800; }
.pg-est { padding: 4px 10px; border-radius: var(--r-full); font-size: var(--fs-sm); }
.pg-est--pago { background: var(--green-bg); color: var(--green); }
.pg-est--receber { background: var(--orange-bg); color: var(--orange); }
.pg-est--fiado { background: var(--gold-bg); color: var(--gold-dark); }
.pg-est--indefinido { background: var(--cream-deep); color: var(--ink-soft); }
.pg-nota { font-size: var(--fs-sm); color: var(--ink-soft); }
.pg-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.pg-acoes button { flex: 1; min-width: 104px; min-height: 44px; padding: 0 12px; border: 1px solid var(--border2); border-radius: var(--r-lg); background: var(--surface); color: var(--brown); font-weight: 700; font-size: var(--fs-sm); }
.pg-acoes button.cp-acao--principal { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.pg-acoes button:disabled { opacity: .6; }
.pg-form { display: flex; flex-direction: column; gap: 10px; }
.pg-form label { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-sm); font-weight: 700; }
.pg-form input, .pg-form select { min-height: 48px; padding: 0 12px; border: 1px solid var(--border2); border-radius: var(--r-sm); background: var(--surface); }
</style>
