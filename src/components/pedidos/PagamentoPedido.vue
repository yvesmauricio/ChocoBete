<template>
  <div class="pd-card pg" :class="{ 'pg--so-fiado': somenteFiado }">
    <div v-if="!somenteFiado" class="pg-topo">
      <span class="pg-rot">Pagamento</span>
      <b :class="'pg-est pg-est--' + estado.id">{{ rotulo }}</b>
    </div>
    <p v-if="!somenteFiado && estado.recebido > 0 && estado.falta > 0" class="pg-nota">Já recebido: {{ reais(estado.recebido) }}</p>
    <p v-if="!somenteFiado && estado.id === 'indefinido' && pedido.valorPix" class="pg-nota">Pix pedido no site: {{ reais(pedido.valorPix) }}. Confira se caiu antes de marcar.</p>

    <template v-if="!somenteFiado && modo === ''">
      <div class="pg-acoes">
        <template v-if="!fiado">
          <button type="button" class="cp-acao" @click="abrirValor">{{ estado.id === 'indefinido' ? 'Registrar recebido' : 'Alterar recebido' }}</button>
          <button v-if="estado.falta > 0 && pedido.status !== 'cancelado'" type="button" class="cp-acao" @click="abrirFiado">Colocar no fiado</button>
          <button v-if="estado.id !== 'indefinido'" type="button" class="cp-acao" @click="confirmarLimparRecebido">Limpar</button>
        </template>
        <button v-else type="button" class="cp-acao" @click="removerFiado">{{ fiadoQuitado ? 'Desvincular fiado quitado' : 'Tirar do fiado' }}</button>
      </div>
      <p v-if="fiado && fiadoQuitado" class="pg-nota">Fiado de {{ fiado.clienteNome }} já quitado. Desvincular mantém o histórico na Caderneta.</p>
      <p v-else-if="fiado" class="pg-nota">Fiado de {{ fiado.clienteNome }}. Os recebimentos são lançados na Caderneta.</p>

      <!-- Pix com o valor exato da falta, sem sair do pedido (QR presencial + copia e cola) -->
      <div v-if="mostrarPix" class="pg-pix">
        <button type="button" class="pg-pix-abrir" :aria-expanded="pixAberto" @click="pixAberto = !pixAberto">
          <i class="fas fa-qrcode" aria-hidden="true"></i>
          Pix de {{ reais(estado.falta) }}
          <i class="fas pg-pix-seta" :class="pixAberto ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></i>
        </button>
        <template v-if="pixAberto">
          <div v-if="chavePix" class="pg-pix-corpo">
            <div v-if="qrPixSvg" class="pg-pix-qr" v-html="qrPixSvg"></div>
            <p v-else class="pg-nota">Não deu pra gerar o QR. Use o código copia e cola abaixo.</p>
            <p class="pg-pix-hint">Cliente paga exatamente <strong>{{ reais(estado.falta) }}</strong> ao escanear. Confira se caiu antes de marcar como recebido{{ fiado ? ' na Caderneta' : '' }}.</p>
            <p class="pg-pix-recebe"><i class="fas fa-building-columns" aria-hidden="true"></i> Recebe em {{ chavePixMascarada }}</p>
            <button type="button" class="pg-pix-copiar" :class="{ ok: pixCopiado }" :disabled="!payloadPix" aria-live="polite" @click="copiarCodigoPix">
              <i class="fas" :class="pixCopiado ? 'fa-check' : 'fa-copy'" aria-hidden="true"></i>
              {{ pixCopiado ? 'Copiado!' : 'Copiar código Pix' }}
            </button>
          </div>
          <p v-else class="pg-nota">Pix não configurado. Cadastre a chave Pix em Ajustes → Contato e pedidos.</p>
        </template>
      </div>
    </template>

    <div v-else-if="!somenteFiado && modo === 'valor'" class="pg-form">
      <label><span>Quanto você já recebeu (R$)</span>
        <input v-model.number="valor" type="number" inputmode="decimal" min="0" :max="total" step="0.01"></label>
      <div class="pg-acoes">
        <button type="button" class="cp-acao" @click="valor = total">Tudo ({{ reais(total) }})</button>
        <button type="button" class="cp-acao cp-acao--principal" :disabled="!valorValido" @click="salvarValor">Salvar</button>
        <button type="button" class="cp-acao" @click="modo = ''">Voltar</button>
      </div>
    </div>

    <div v-else-if="modo === 'fiado'" class="pg-form">
      <label><span>Cliente na Caderneta</span>
        <select v-model="clienteId">
          <option :value="null" disabled>Escolha…</option>
          <option v-for="c in clientes" :key="c.id" :value="c.id">{{ c.nome }}</option>
          <option value="novo">+ Cadastrar {{ nome }}</option>
        </select></label>
      <template v-if="clienteId === 'novo'">
        <label v-if="lojas.length"><span>Loja</span>
          <select v-model="lojaId">
            <option :value="null" disabled>Escolha…</option>
            <option v-for="l in lojas" :key="l.id" :value="l.id">{{ l.nome }}</option>
          </select></label>
        <!-- Sem nenhuma loja: cadastra aqui mesmo, sem sair do pedido (antes era beco) -->
        <div v-else class="pg-nova-loja">
          <span class="pg-nova-loja-rot">Loja</span>
          <p class="pg-nota">Nenhuma loja cadastrada ainda. Cadastre aqui mesmo, sem sair do pedido:</p>
          <div class="pg-nova-loja-linha">
            <input v-model="nomeNovaLoja" type="text" placeholder="Nome da loja" aria-label="Nome da nova loja" @keyup.enter="cadastrarLoja">
            <button type="button" class="cp-acao cp-acao--principal" :disabled="!nomeNovaLoja.trim() || salvandoLoja" @click="cadastrarLoja">Cadastrar loja</button>
          </div>
        </div>
      </template>
      <label><span>Pagar até</span><input v-model="vencimento" type="date"></label>
      <div class="pg-acoes">
        <button type="button" class="cp-acao cp-acao--principal" :disabled="!fiadoValido || salvando" @click="salvarNoFiado">Lançar {{ reais(estado.falta) }} no fiado</button>
        <button type="button" class="cp-acao" @click="voltarDoFiado">Voltar</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useStore } from '../../store.js'
import { R$, copiarTexto } from '../../utils.js'
import { resolverChavePixEmpresa, mascararChavePix, montarPayloadPix } from '../../services/pixService.js'
import { gerarQrSvg } from '../../services/qrCodeService.js'
import { getTodosClientes, getLojas, salvarClienteValidado, salvarLojaValidada, chaveTelefone, normalizar } from '../../composables/useCaderneta.js'
import { estadoPagamento, totalDoPedido, lancarNoFiado, tirarDoFiado, fiadoQuitado as ehFiadoQuitado } from '../../modules/pagamentoPedido.js'
import { validarVencimento } from '../../modules/fiadoRegras.js'
import { useConfirm } from '../../composables/useConfirm.js'

const props = defineProps({
  pedido: { type: Object, required: true },
  fiado: { type: Object, default: null },
  nome: { type: String, default: '' },
  telefone: { type: String, default: '' },
  // Embutido no editor de entrega: só o formulário do fiado, já aberto,
  // sem repetir o quadro Pagamento inteiro (rodada 2 UX, item 15).
  somenteFiado: { type: Boolean, default: false },
})
const emit = defineEmits(['receber', 'mudou', 'voltar'])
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
const nomeNovaLoja = ref('')
const salvandoLoja = ref(false)
const pixAberto = ref(false)
const pixCopiado = ref(false)
watch(() => props.pedido.uuid, () => { modo.value = props.somenteFiado ? 'fiado' : ''; pixAberto.value = false; pixCopiado.value = false })
onMounted(() => { if (props.somenteFiado) { modo.value = 'fiado'; abrirFiado() } })

// Pix da falta: mesmo mecanismo das Cobranças (chave da empresa, payload
// BR Code com valor, QR local). Só o valor que falta — nunca custo.
const mostrarPix = computed(() => estado.value.falta > 0.01 && props.pedido.status !== 'cancelado')
const chavePix = computed(() => resolverChavePixEmpresa(s.company))
const chavePixMascarada = computed(() => mascararChavePix(chavePix.value))
const payloadPix = computed(() => !mostrarPix.value || !chavePix.value ? '' : montarPayloadPix({
  chave: chavePix.value,
  nome: s.company.nome,
  cidade: s.company.municipio,
  valor: Math.round(estado.value.falta * 100) / 100,
  identificador: `PEDIDO${props.pedido.codigo || ''}`,
}))
const qrPixSvg = computed(() => gerarQrSvg(payloadPix.value, { cellSize: 6, margin: 2 }))

async function copiarCodigoPix() {
  if (!payloadPix.value) return
  pixCopiado.value = await copiarTexto(payloadPix.value)
  if (pixCopiado.value) setTimeout(() => { pixCopiado.value = false }, 2500)
  else s.notify('Não consegui copiar o código Pix.', 'error')
}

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
  nomeNovaLoja.value = ''
  const d = new Date(); d.setDate(d.getDate() + 7)
  vencimento.value = d.toLocaleDateString('sv')
  modo.value = 'fiado'
}

function voltarDoFiado() {
  if (props.somenteFiado) emit('voltar')
  else modo.value = ''
}

// Atalho: cadastrar a primeira loja sem sair do fiado do pedido. Mesmas
// travas da Caderneta (salvarLojaValidada): nome repetido não duplica —
// ativa é selecionada, arquivada só volta com confirmação.
async function cadastrarLoja() {
  const nome = nomeNovaLoja.value.trim().replace(/\s+/g, ' ')
  if (!nome || salvandoLoja.value) return
  salvandoLoja.value = true
  try {
    let r = await salvarLojaValidada({ nome })
    if (!r.ok) {
      const dup = r.dup
      if (!dup.arquivado) {
        lojas.value = await getLojas()
        lojaId.value = dup.id
        nomeNovaLoja.value = ''
        s.notify(`A loja "${dup.nome}" já estava cadastrada — selecionei ela.`, 'warning')
        return
      }
      const ok = await confirmar.ask(`"${dup.nome}" está arquivada. Reativar essa loja em vez de criar outra?`,
        { title: 'Loja arquivada com esse nome', confirmLabel: 'Reativar loja', cancelLabel: 'Voltar' })
      if (!ok) return
      r = await salvarLojaValidada({ id: dup.id, arquivado: false })
      if (!r.ok) { s.notify(`Já existe uma loja chamada "${dup.nome}".`, 'warning'); return }
    }
    lojas.value = await getLojas()
    lojaId.value = r.id
    nomeNovaLoja.value = ''
    s.syncImediato()
    s.notify('Loja cadastrada e selecionada.', 'success', 2000)
  } catch {
    s.notify('Não deu pra cadastrar a loja. Tenta de novo?', 'error')
  } finally { salvandoLoja.value = false }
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
    const falta = estado.value.falta
    await lancarNoFiado(props.pedido, id, vencimento.value)
    modo.value = ''
    emit('mudou')
    s.notify(`Lançado no fiado: ${reais(falta)}.`, 'success', 2000)
  } catch (e) {
    s.notify(e.message || 'Não deu pra lançar no fiado.', 'error')
  } finally { salvando.value = false }
}

async function confirmarLimparRecebido() {
  const recebido = estado.value.recebido
  const ok = await confirmar.ask(
    recebido > 0
      ? `Limpar o valor recebido de ${reais(recebido)}? O pedido volta a ficar como pagamento não informado.`
      : 'Limpar o pagamento informado? O pedido volta a ficar como pagamento não informado.',
    { title: 'Limpar recebido', icon: 'fas fa-eraser', type: 'warning', confirmLabel: 'Limpar recebido', cancelLabel: 'Manter' }
  )
  if (!ok) return
  emit('receber', null)
}

async function removerFiado() {
  // Fiado aberto com pagamento: tirarDoFiado recusa — avisa direto, sem
  // confirmação que só terminaria em erro.
  if (!fiadoQuitado.value && (props.fiado?.pagamentos?.length || props.fiado?.estornos?.length)) {
    s.notify('Este fiado já tem pagamento registrado. Ajuste pela Caderneta.', 'error')
    return
  }
  const ok = await confirmar.ask(
    fiadoQuitado.value
      ? `Desvincular o fiado quitado de ${props.fiado?.clienteNome || 'cliente'} deste pedido? O histórico continua na Caderneta e o pedido continua como pago.`
      : `Tirar este pedido do fiado de ${props.fiado?.clienteNome || 'cliente'}? A dívida de ${reais(estado.value.falta)} é apagada da Caderneta e o pedido volta a faltar receber.`,
    {
      title: fiadoQuitado.value ? 'Desvincular fiado quitado' : 'Tirar do fiado',
      icon: 'fas fa-book-open', type: 'warning',
      confirmLabel: fiadoQuitado.value ? 'Desvincular fiado quitado' : 'Tirar do fiado',
      cancelLabel: fiadoQuitado.value ? 'Manter vínculo' : 'Manter no fiado',
    }
  )
  if (!ok) return
  try {
    await tirarDoFiado(props.pedido.uuid)
    emit('mudou')
    s.notify(fiadoQuitado.value ? 'Fiado quitado desvinculado.' : 'Pedido tirado do fiado.', 'success', 2000)
  }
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
/* Embutido no editor de entrega: sem moldura de cartão duplicada */
.pg--so-fiado { padding: 0; border: 0; background: transparent; }
.pg-nova-loja { display: flex; flex-direction: column; gap: 6px; }
.pg-nova-loja-rot { font-size: var(--fs-sm); font-weight: 700; }
.pg-nova-loja-linha { display: flex; gap: 8px; }
.pg-nova-loja-linha input { flex: 1; min-width: 0; min-height: 48px; padding: 0 12px; border: 1px solid var(--border2); border-radius: var(--r-sm); background: var(--surface); }
.pg-nova-loja-linha button { flex: 0 0 auto; min-height: 48px; padding: 0 14px; border: 1px solid var(--border2); border-radius: var(--r-lg); background: var(--surface); color: var(--brown); font-weight: 700; font-size: var(--fs-sm); }
.pg-nova-loja-linha button.cp-acao--principal { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.pg-nova-loja-linha button:disabled { opacity: .6; }
.pg-pix { display: flex; flex-direction: column; gap: 8px; }
.pg-pix-abrir { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; padding: 0 12px; border: 1.5px solid var(--teal); border-radius: var(--r-lg); background: var(--teal-bg); color: var(--teal); font-weight: 800; font-size: var(--fs-sm); cursor: pointer; }
.pg-pix-abrir:active { opacity: .85; }
.pg-pix-seta { font-size: var(--fs-xs); opacity: .8; }
.pg-pix-corpo { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.pg-pix-qr { width: min(200px, 100%); aspect-ratio: 1; padding: 8px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); box-sizing: border-box; }
.pg-pix-qr :deep(svg) { width: 100%; height: 100%; display: block; }
.pg-pix-hint { margin: 0; text-align: center; font-size: var(--fs-sm); line-height: 1.4; color: var(--ink-soft); }
.pg-pix-recebe { margin: 0; text-align: center; font-size: var(--fs-sm); font-weight: 700; color: var(--ink-soft); }
.pg-pix-copiar { display: inline-flex; align-items: center; justify-content: center; gap: 7px; width: 100%; min-height: 44px; padding: 0 14px; border: 1px solid var(--border2); border-radius: var(--r-lg); background: var(--surface); color: var(--brown); font-weight: 800; font-size: var(--fs-sm); cursor: pointer; }
.pg-pix-copiar:active { opacity: .85; }
.pg-pix-copiar:disabled { opacity: .6; }
.pg-pix-copiar.ok { background: var(--green-bg); color: var(--green); border-color: var(--green-dim); }
</style>
