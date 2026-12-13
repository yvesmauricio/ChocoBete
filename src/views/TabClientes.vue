<template>
  <div class="cl">
    <header class="cl-hdr">
      <button v-if="somenteLeitura" type="button" class="cl-btn" @click="$emit('voltar')"><i class="fas fa-arrow-left"></i> Voltar</button>
      <h2>{{ somenteLeitura ? 'Clientes de pedidos' : 'Clientes' }}</h2>
    </header>

    <div v-if="!somenteLeitura" class="cl-abas" role="tablist">
      <button v-for="f in FILTROS" :key="f.id" type="button" role="tab" :aria-selected="filtro === f.id"
        class="cl-btn" :class="{ sel: filtro === f.id }" @click="filtro = f.id">{{ f.nome }}</button>
    </div>
    <input v-model="busca" class="cl-campo" type="search" placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente">

    <p v-if="!lista.length" class="cl-vazio">Nenhum cliente encontrado.</p>

    <article v-for="c in lista" :key="c.uuid" class="cl-card">
      <div class="cl-topo">
        <strong>{{ c.nome }}</strong>
        <a v-if="c.telefone" class="cl-btn" :href="urlWhatsapp(c.telefone)" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> {{ telefoneBonito(c.telefone) }}</a>
      </div>
      <p v-if="c.pedidos.length">{{ c.pedidos.length }} {{ c.pedidos.length === 1 ? 'pedido' : 'pedidos' }} · {{ reais(c.total) }} · último em {{ data(c.pedidos[0].criadoEm) }}</p>
      <p v-if="!somenteLeitura && c.fiado" class="cl-fiado">
        {{ c.soFiado ? 'Cliente do fiado' : 'Também compra no fiado' }} · {{ c.fiado.loja }} · em aberto {{ reais(c.fiado.saldo) }}
      </p>
      <p v-if="c.endereco"><i class="fas fa-location-dot"></i> {{ c.endereco }}</p>
      <p v-if="c.obs"><i class="fas fa-note-sticky"></i> {{ c.obs }}</p>

      <div v-for="o in repetidos(c)" :key="o.uuid" class="cl-repetido" role="alert">
        <span><i class="fas fa-triangle-exclamation"></i> Mesmo telefone de <b>{{ o.nome }}</b></span>
        <button type="button" class="cl-btn" @click="mesclar(c, o)">Mesclar neste</button>
      </div>

      <ul v-if="abertos(c).length" class="cl-pedidos">
        <li v-for="p in abertos(c)" :key="p.uuid">
          <b>{{ p.agendadoPara ? 'Entregar ' + data(p.agendadoPara) + (p.horaAgendada ? ' às ' + p.horaAgendada : '') : 'Sem data' }}</b>
          — {{ (p.itens || []).map(i => `${i.qtd}× ${i.nome}`).join(', ') }}
        </li>
      </ul>

      <template v-if="!somenteLeitura && !c.soFiado">
        <div v-if="edicao?.uuid === c.uuid" class="cl-form">
          <label>Nome<input v-model="edicao.nome" class="cl-campo"></label>
          <label>Telefone<input v-model="edicao.telefone" class="cl-campo" inputmode="tel"></label>
          <label>Endereço<input v-model="edicao.endereco" class="cl-campo"></label>
          <label>Observações<textarea v-model="edicao.obs" class="cl-campo" rows="2" placeholder="Preferências, aniversário…"></textarea></label>
          <div class="cl-acoes">
            <button type="button" class="cl-btn" @click="edicao = null">Cancelar</button>
            <button type="button" class="cl-btn sel" :disabled="!edicao.nome.trim()" @click="salvar">Salvar</button>
          </div>
        </div>
        <button v-else type="button" class="cl-btn" @click="edicao = paraSalvar(c)"><i class="fas fa-pen"></i> Editar</button>
      </template>
    </article>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { db, listarPedidosCardapio } from '../db.js'
import { useStore } from '../store.js'
import { useConfirm } from '../composables/useConfirm.js'
import { chaveTelefone } from '../composables/useCaderneta.js'
import { montarClientes, paraSalvar, mesclarClientes } from '../modules/clientesPedidos.js'
import { telefoneBonito, urlWhatsapp } from '../services/contatoService.js'

const props = defineProps({ somenteLeitura: { type: Boolean, default: false } })
defineEmits(['voltar'])
const s = useStore()
const confirm = useConfirm()

const FILTROS = [{ id: 'pedidos', nome: 'Pedidos' }, { id: 'fiado', nome: 'Fiado' }, { id: 'todos', nome: 'Todos' }]
const filtro = ref('pedidos')
const busca = ref('')
const edicao = ref(null)
const clientes = ref([])

async function carregar() {
  const [pedidos, salvos] = await Promise.all([listarPedidosCardapio(), db.clientes_pedidos.toArray()])
  let lista = montarClientes(pedidos, salvos)

  if (!props.somenteLeitura) {
    // Guarda o contato de quem é novo: o cliente não some se o pedido for excluído
    const novos = lista.filter(c => !c.salvo)
    if (novos.length) {
      await db.clientes_pedidos.bulkPut(novos.map(paraSalvar))
      enviar()
    }

    // Caderneta: SOMENTE LEITURA
    const [fiadoClientes, lojas, fiados] = await Promise.all([db.cad_clientes.toArray(), db.cad_lojas.toArray(), db.cad_fiados.toArray()])
    const porTel = new Map(lista.filter(c => chaveTelefone(c.telefone)).map(c => [chaveTelefone(c.telefone), c]))
    for (const f of fiadoClientes.filter(c => !c.arquivado)) {
      const fiado = {
        loja: lojas.find(l => l.id === f.lojaId)?.nome || 'Sem loja',
        saldo: fiados.filter(v => v.clienteId === f.id && v.status === 'aberto').reduce((t, v) => t + Number(v.saldo || 0), 0),
      }
      const mesmo = porTel.get(chaveTelefone(f.telefone))
      if (mesmo && !mesmo.fiado) mesmo.fiado = fiado
      else lista.push({ uuid: `fiado:${f.id}`, nome: f.nome, telefone: f.telefone || '', pedidos: [], total: 0, fiado, soFiado: true })
    }
  }
  clientes.value = lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

function enviar() {
  s.agendarSync?.()
  s.syncImediato?.()
}

// Outros clientes de pedidos com o mesmo telefone (só o Admin vê e decide)
function repetidos(c) {
  const tel = chaveTelefone(c.telefone)
  if (props.somenteLeitura || c.soFiado || !tel) return []
  return clientes.value.filter(o => !o.soFiado && o.uuid !== c.uuid && chaveTelefone(o.telefone) === tel)
}

async function mesclar(manter, outro) {
  const ok = await confirm.ask(
    `Os pedidos de "${outro.nome}" passam para "${manter.nome}" e o cadastro repetido é removido. Não dá para desfazer.`,
    { title: 'Mesclar clientes?', confirmLabel: 'Mesclar', type: 'warning', icon: 'fas fa-code-merge' })
  if (!ok) return
  await db.transaction('rw', db.clientes_pedidos, async () => {
    await db.clientes_pedidos.put(mesclarClientes(manter, outro))
    await db.clientes_pedidos.delete(outro.uuid)
  })
  edicao.value = null
  enviar()
  await carregar()
}

async function salvar() {
  await db.clientes_pedidos.put(paraSalvar(edicao.value))
  edicao.value = null
  enviar()
  await carregar()
}

const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const lista = computed(() => {
  const q = norm(busca.value.trim())
  const digitos = q.replace(/\D/g, '')
  return clientes.value.filter(c => {
    if (filtro.value === 'pedidos' && c.soFiado) return false
    if (filtro.value === 'fiado' && !c.fiado) return false
    return !q || norm(c.nome).includes(q) || (digitos && String(c.telefone).replace(/\D/g, '').includes(digitos))
  })
})

const abertos = (c) => c.pedidos.filter(p => !['entregue', 'cancelado'].includes(p.status))
const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const data = (v) => new Date(String(v).length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR')

// Recarrega ao abrir a aba e quando o sync traz dados novos
watch([() => s.tab, () => s.dadosVersao], () => {
  if (props.somenteLeitura || s.tab === 'clientes') carregar()
}, { immediate: true })
</script>

<style scoped>
.cl { padding: 14px 14px 100px; display: flex; flex-direction: column; gap: 10px; }
.cl-hdr, .cl-topo { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
.cl-hdr { justify-content: flex-start; }
.cl-hdr h2 { font-size: 1.2rem; color: var(--brown-dark); }
.cl-abas, .cl-acoes { display: flex; gap: 8px; }
.cl-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface); color: var(--brown-dark); font: 700 .82rem var(--font); text-decoration: none; cursor: pointer; align-self: flex-start; }
.cl-btn.sel { background: var(--brown); color: #fff; border-color: var(--brown); }
.cl-btn:disabled { opacity: .5; }
.cl-campo { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); font: 600 .95rem var(--font); color: var(--brown-dark); }
.cl-card { display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); font-size: .84rem; color: var(--muted); }
.cl-card strong { font-size: 1rem; color: var(--brown-dark); }
.cl-repetido { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; color: var(--brown-dark); font-weight: 700; }
.cl-fiado { color: var(--gold-dark); font-weight: 700; }
.cl-pedidos { padding-left: 18px; color: var(--brown-dark); }
.cl-form { display: flex; flex-direction: column; gap: 8px; }
.cl-vazio { text-align: center; color: var(--muted); padding: 24px; }
</style>
