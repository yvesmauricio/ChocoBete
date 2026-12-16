<template>
  <div class="cl">
    <header class="cl-topo">
      <div class="cl-tit">
        <button v-if="somenteLeitura" type="button" class="cl-voltar" @click="$emit('voltar')"><i class="fas fa-arrow-left"></i> Voltar</button>
        <h2>{{ somenteLeitura ? 'Clientes de pedidos' : 'Clientes' }}</h2>
        <p class="cl-cont">{{ pl(lista.length, 'cliente', 'clientes') }}</p>
      </div>
      <button v-if="!somenteLeitura" type="button" class="cl-novo" @click="abrirForm(null)"><i class="fas fa-plus"></i> Novo cliente</button>
    </header>

    <div class="cl-filtros">
      <div v-if="!somenteLeitura" class="seg-control cl-seg" role="tablist">
        <button v-for="f in FILTROS" :key="f.id" type="button" role="tab" :aria-selected="filtro === f.id"
          class="seg-btn" :class="{ active: filtro === f.id }" @click="filtro = f.id">{{ f.nome }}</button>
      </div>
      <label class="cl-busca">
        <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
        <input v-model="busca" type="search" placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente">
      </label>
    </div>

    <div v-if="!lista.length" class="cl-vazio">
      <strong>{{ busca.trim() ? 'Ninguém com esse nome ou telefone' : 'Nenhum cliente aqui ainda' }}</strong>
      <span v-if="busca.trim()">Confira a grafia ou cadastre uma pessoa nova.</span>
      <span v-else-if="!somenteLeitura">Os clientes aparecem quando chega o primeiro pedido. Você também pode cadastrar um agora.</span>
      <button v-if="!somenteLeitura" type="button" class="cl-novo cl-novo--vazio" @click="abrirForm(null, busca.trim())"><i class="fas fa-plus"></i> {{ busca.trim() ? 'Cadastrar ' + busca.trim() : 'Novo cliente' }}</button>
    </div>

    <section v-for="g in grupos" :key="g.letra" class="cl-grupo">
      <h3 class="cl-letra">{{ g.letra }}</h3>
      <div v-for="c in g.itens" :key="c.uuid" class="cl-linha">
        <button type="button" class="cl-abrir" @click="abrirFicha(c)">
          <span class="cl-av" :style="tom(c.nome)" aria-hidden="true">{{ iniciais(c.nome) }}</span>
          <span class="cl-corpo">
            <strong class="cl-nome">{{ c.nome }}</strong>
            <span v-if="c.pedidos.length" class="cl-meta"><span>{{ pl(c.pedidos.length, 'pedido', 'pedidos') }}</span><span>{{ reais(c.total) }}</span><span>último em {{ ultimaCompra(c) }}</span></span>
            <span v-else-if="c.soFiado" class="cl-meta"><span>{{ c.fiado.loja }}</span></span>
            <span v-else class="cl-meta"><span>Sem pedidos ainda</span></span>
            <span class="cl-chips">
              <span v-if="resumoAbertos(c)" class="cl-chip" :class="resumoAbertos(c).atrasado ? 'cl-chip--atraso' : 'cl-chip--aberto'">{{ resumoAbertos(c).texto }}</span>
              <span v-if="!somenteLeitura && c.fiado" class="cl-chip cl-chip--fiado">{{ c.fiado.saldo > 0.009 ? 'Fiado em aberto ' + reais(c.fiado.saldo) : 'Fiado em dia' }}</span>
              <span v-if="repetidos(c).length" class="cl-chip cl-chip--repetido">Telefone repetido</span>
            </span>
          </span>
        </button>
        <a v-if="c.telefone" class="cl-zap" :href="urlWhatsapp(c.telefone)" target="_blank" rel="noopener" :aria-label="'Chamar ' + c.nome + ' no WhatsApp'"><i class="fab fa-whatsapp"></i></a>
      </div>
    </section>

    <!-- ══ Ficha ══ -->
    <BaseModal v-if="ficha" title="Ficha do cliente" @close="fechaFicha">
      <div class="fc">
        <section class="fc-contato">
          <span class="cl-av cl-av--g" :style="tom(ficha.c.nome)" aria-hidden="true">{{ iniciais(ficha.c.nome) }}</span>
          <div class="fc-contato-txt">
            <h3 class="fc-nome">{{ ficha.c.nome }}</h3>
            <p v-if="ficha.c.telefone">{{ telefoneBonito(ficha.c.telefone) }}</p>
            <p v-if="ficha.c.endereco"><i class="fas fa-location-dot"></i> {{ ficha.c.endereco }}</p>
            <p v-if="ficha.c.obs"><i class="fas fa-note-sticky"></i> {{ ficha.c.obs }}</p>
            <p v-if="ficha.c.soFiado" class="fc-nota">Cadastro do fiado: quem edita é a Caderneta.</p>
          </div>
          <div class="fc-acoes">
            <a v-if="ficha.c.telefone" class="cl-btn cl-btn--zap" :href="urlWhatsapp(ficha.c.telefone)" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> WhatsApp</a>
            <button v-if="!somenteLeitura && !ficha.c.soFiado" type="button" class="cl-btn" @click="abrirForm(ficha.c)"><i class="fas fa-pen"></i> Editar</button>
          </div>
        </section>

        <div v-for="o in repetidos(ficha.c)" :key="o.uuid" class="cl-repetido" role="alert">
          <span><i class="fas fa-triangle-exclamation"></i> Mesmo telefone de <b>{{ o.nome }}</b></span>
          <button type="button" class="cl-btn" @click="mesclar(ficha.c, o)">Mesclar neste</button>
        </div>

        <section v-if="abertos(ficha.c).length">
          <h3>Pedidos em aberto</h3>
          <details v-for="p in abertos(ficha.c)" :key="p.uuid" class="cl-pedido cl-painel">
            <summary>
              <b>{{ p.agendadoPara ? 'Entregar ' + data(p.agendadoPara) + (p.horaAgendada ? ' às ' + p.horaAgendada : '') : 'Sem data' }}</b>
              <span>{{ pl((p.itens || []).length, 'item', 'itens') }}, {{ reais(p.total) }}</span>
            </summary>
            <div class="cl-painel-corpo">
              <ul v-if="p.itens?.length" class="cl-itens">
                <li v-for="(i, idx) in p.itens" :key="i.nome + idx" class="cl-item">
                  <div><b>{{ i.qtd }}×</b> {{ nomeDoItemPedido(i) }}</div>
                  <ul v-if="componentesKitPedido(i).length" class="cl-subitens">
                    <li v-for="(sub, subIdx) in componentesKitPedido(i)" :key="sub.nome + subIdx"><b>{{ sub.qtd }}×</b> {{ sub.nome }}</li>
                  </ul>
                </li>
              </ul>
              <p v-else class="cl-sem-itens">Nenhum item registrado.</p>
            </div>
          </details>
        </section>

        <section class="fc-total">
          <small>Total gasto</small>
          <b>{{ reais(ficha.totais.gasto) }}</b>
          <span>{{ pl(ficha.totais.compras, 'compra', 'compras') }}, ticket médio {{ reais(ficha.totais.ticket) }}</span>
          <div class="fc-duplo">
            <div><small>Pedidos</small><b>{{ reais(ficha.totais.pedidos.total) }}</b><span>{{ pl(ficha.totais.pedidos.qtd, 'pedido', 'pedidos') }}</span></div>
            <div><small>Fiado</small><b>{{ reais(ficha.totais.fiado.total) }}</b>
              <span>{{ pl(ficha.totais.fiado.qtd, 'venda', 'vendas') }}</span>
              <em v-if="ficha.totais.fiado.emAberto > 0.009">em aberto {{ reais(ficha.totais.fiado.emAberto) }}</em></div>
          </div>
          <p v-if="ficha.totais.ultima">
            Primeira compra em {{ data(ficha.totais.primeira) }}, última em {{ data(ficha.totais.ultima) }} (há {{ pl(ficha.totais.diasSemComprar, 'dia', 'dias') }}).<template v-if="ficha.totais.freqDias"> Costuma comprar a cada ~{{ ficha.totais.freqDias }} dias.</template>
          </p>
          <p v-if="!somenteLeitura && !ficha.c.fiado" class="fc-nota">Sem cadastro no fiado com o mesmo telefone.</p>
        </section>

        <section v-if="ficha.produtos.length">
          <h3>O que compra</h3>
          <details v-for="p in ficha.produtos" :key="p.fam" class="fc-prod cl-painel">
            <summary class="fc-prod-cab">
              <b>{{ p.nome }}</b>
              <span>{{ reais(p.gasto) }}, {{ p.pct }}%</span>
            </summary>
            <div class="fc-prod-corpo">
              <div class="fc-barra"><i :style="{ width: p.pct + '%' }"></i></div>
              <small>{{ p.qtd }} un em {{ pl(p.compras, 'compra', 'compras') }}; costuma levar {{ p.qtdUsual }} por vez</small>
              <ul v-if="p.detalhes.length" class="fc-prod-detalhes">
                <li v-for="(d, idx) in p.detalhes" :key="d.nome + idx">
                  <div><b>{{ d.qtd }}×</b> {{ nomeDoItemPedido(d) }}</div>
                  <ul v-if="componentesKitPedido(d).length" class="cl-subitens">
                    <li v-for="(sub, subIdx) in componentesKitPedido(d)" :key="sub.nome + subIdx"><b>{{ sub.qtd }}×</b> {{ sub.nome }}</li>
                  </ul>
                </li>
              </ul>
            </div>
          </details>
        </section>

        <section>
          <h3>O que oferecer</h3>
          <p v-if="ficha.reposicao" class="fc-linha">
            <i class="fas fa-clock-rotate-left"></i>
            <span v-if="ficha.reposicao.atrasado > 0">Já passou do ritmo: costuma comprar a cada ~{{ ficha.reposicao.freqDias }} dias e a próxima era por volta de {{ data(ficha.reposicao.proxima) }}. Bom momento para chamar.</span>
            <span v-else>Costuma comprar a cada ~{{ ficha.reposicao.freqDias }} dias; a próxima deve ser por volta de {{ data(ficha.reposicao.proxima) }}.</span>
          </p>
          <div v-if="ficha.combo" class="fc-combo">
            <b>Combo com o que ele já leva</b>
            <p>{{ ficha.combo.itens.map(i => i.qty + ' ' + i.nome).join(' + ') }}</p>
            <p class="fc-preco">
              <s v-if="ficha.combo.desconto > 0">{{ reais(ficha.combo.precoCheio) }}</s>
              <strong>{{ reais(ficha.combo.precoCombo) }}</strong>
              <small v-if="ficha.combo.margem !== null">margem {{ ficha.combo.margem }}%</small>
            </p>
            <div class="cl-acoes">
              <a class="cl-btn cl-btn--zap" :href="urlWhatsapp(ficha.c.telefone, ficha.combo.texto)" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> Enviar</a>
              <button type="button" class="cl-btn" @click="copiar(ficha.combo.texto)"><i class="fas fa-copy"></i> Copiar mensagem</button>
            </div>
          </div>
          <ul v-if="ficha.sugestoes.length" class="fc-sug">
            <li v-for="g in ficha.sugestoes" :key="g.fam"><b>{{ g.nome }}</b><small>{{ g.motivo }}</small></li>
          </ul>
          <p v-if="!ficha.combo && !ficha.sugestoes.length && !ficha.reposicao" class="fc-nota">Ainda não há dados suficientes para sugerir. Com mais compras (e mais clientes) as sugestões aparecem aqui.</p>
        </section>

        <section>
          <h3>Histórico</h3>
          <p v-if="!ficha.historico.length" class="fc-nota">Nenhuma compra registrada.</p>
          <details v-for="h in historicoVisivel" :key="h.id" class="fc-hist cl-painel" :class="{ cancelada: h.cancelada }">
            <summary class="fc-hist-cab">
              <span class="fc-hist-ident">
                <span class="fc-tag" :class="h.origem">{{ h.origem === 'pedido' ? 'Pedido' : 'Fiado' }}</span>
                <span>{{ data(h.data) }}</span>
              </span>
              <b>{{ reais(h.total) }}</b>
            </summary>
            <div class="fc-hist-corpo">
              <ul v-if="h.itens.length" class="fc-hist-itens">
                <li v-for="(i, idx) in h.itens" :key="i.nome + idx">
                  <div><b>{{ i.qtd }}×</b> {{ nomeDoItemPedido(i) }}</div>
                  <ul v-if="componentesKitPedido(i).length" class="cl-subitens">
                    <li v-for="(sub, subIdx) in componentesKitPedido(i)" :key="sub.nome + subIdx"><b>{{ sub.qtd }}×</b> {{ sub.nome }}</li>
                  </ul>
                </li>
              </ul>
              <small>{{ rotuloHistorico(h) }}</small>
            </div>
          </details>
          <button v-if="!verTudo && ficha.historico.length > 10" type="button" class="cl-btn" @click="verTudo = true">Ver tudo ({{ ficha.historico.length }})</button>
        </section>
      </div>
    </BaseModal>

    <!-- ══ Cadastro: novo cliente / editar ══ -->
    <BaseModal v-if="form" :title="form.novo ? 'Novo cliente' : 'Editar cliente'" @close="fechaForm">
      <form class="cf" @submit.prevent="salvar">
        <label class="cf-campo">
          <span>Nome</span>
          <input v-model="form.nome" class="cf-nome" autocomplete="off" placeholder="Como a pessoa se chama" :aria-invalid="nomeFaltando && nomeTocado" @blur="nomeTocado = true">
          <small v-if="nomeFaltando && nomeTocado" class="cf-erro">Informe o nome para salvar.</small>
        </label>
        <label class="cf-campo">
          <span>Telefone</span>
          <input v-model="form.telefone" inputmode="tel" autocomplete="off" placeholder="(21) 9 9999-9999">
          <small>Serve para chamar no WhatsApp e juntar os pedidos da mesma pessoa.</small>
        </label>
        <div v-if="duplicadoNoForm" class="cl-repetido" role="alert">
          <span><i class="fas fa-triangle-exclamation"></i> Este telefone já está em <b>{{ duplicadoNoForm.nome }}</b></span>
          <button type="button" class="cl-btn" @click="abrirDuplicado">Abrir cadastro</button>
        </div>
        <label class="cf-campo">
          <span>Endereço</span>
          <input v-model="form.endereco" autocomplete="off" placeholder="Rua, número, bairro">
        </label>
        <label class="cf-campo">
          <span>Observações</span>
          <textarea v-model="form.obs" rows="3" placeholder="Preferências, aniversário, alergias…"></textarea>
        </label>
      </form>
      <template #foot>
        <button type="button" class="cl-btn cl-btn--g" @click="fechaForm">Cancelar</button>
        <button type="button" class="cl-btn cl-btn--g cl-btn--pri" :disabled="nomeFaltando" @click="salvar">Salvar cliente</button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import BaseModal from '../components/BaseModal.vue'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { criarCustoDoItem } from '../modules/guiaNegocio.js'
import { fichaDoCliente, compraDePedido, compraDeFiado } from '../modules/fichaCliente.js'
import { db, listarPedidosCardapio } from '../db.js'
import { useStore } from '../store.js'
import { useConfirm } from '../composables/useConfirm.js'
import { chaveTelefone, hoje } from '../composables/useCaderneta.js'
import { montarClientes, paraSalvar, mesclarClientes } from '../modules/clientesPedidos.js'
import { nomeExibicaoItemPedido, componentesKitPedido } from '../modules/pedidoItens.js'
import { telefoneBonito, urlWhatsapp } from '../services/contatoService.js'

const props = defineProps({ somenteLeitura: { type: Boolean, default: false } })
defineEmits(['voltar'])
const s = useStore()
const confirm = useConfirm()

const FILTROS = [{ id: 'pedidos', nome: 'Pedidos' }, { id: 'fiado', nome: 'Fiado' }, { id: 'todos', nome: 'Todos' }]
const filtro = ref('pedidos')
const busca = ref('')
const form = ref(null) // formulário de cadastro/edição (null = fechado)
const clientes = ref([])
const pedidosBase = ref([]) // pedidos e fiados de TODOS os clientes: base da ficha e das sugestões
const fiadosBase = ref([])

async function carregar() {
  const [pedidos, salvos] = await Promise.all([listarPedidosCardapio(), db.clientes_pedidos.toArray()])
  pedidosBase.value = pedidos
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
    fiadosBase.value = fiados
    const porTel = new Map(lista.filter(c => chaveTelefone(c.telefone)).map(c => [chaveTelefone(c.telefone), c]))
    for (const f of fiadoClientes.filter(c => !c.arquivado)) {
      const fiado = {
        clienteId: f.id,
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
  enviar()
  await carregar()
}

// ── Cadastro: novo cliente ou edição (mesmo formulário) ──
const fechaForm = () => { form.value = null }
useVoltarAndroid(computed(() => !!form.value), fechaForm)
function abrirForm(c, sugestao = '') {
  nomeTocado.value = false
  if (c) { form.value = { ...paraSalvar(c), novo: false }; return }
  const digitos = sugestao.replace(/\D/g, '')
  form.value = { uuid: crypto.randomUUID(), nome: digitos.length >= 8 ? '' : sugestao, telefone: digitos.length >= 8 ? sugestao : '', endereco: '', obs: '', chaves: [], novo: true }
}
const nomeTocado = ref(false)
const nomeFaltando = computed(() => !!form.value && !form.value.nome.trim())
// Outro cadastro com o mesmo telefone (evita criar cliente repetido)
const duplicadoNoForm = computed(() => {
  const tel = chaveTelefone(form.value?.telefone)
  if (!tel) return null
  return clientes.value.find(o => !o.soFiado && o.uuid !== form.value.uuid && chaveTelefone(o.telefone) === tel) || null
})
async function salvar() {
  if (nomeFaltando.value) return
  const novo = form.value.novo
  await db.clientes_pedidos.put(paraSalvar(form.value))
  form.value = null
  if (novo && filtro.value === 'fiado') filtro.value = 'pedidos'
  enviar()
  await carregar()
  s.notify?.('Cliente salvo.', 'success')
}
function abrirDuplicado() { const o = duplicadoNoForm.value; form.value = null; if (o) abrirFicha(o) }

// ── Lista agrupada por letra, monograma e resumo de pedidos em aberto ──
const grupos = computed(() => {
  const m = new Map()
  for (const c of lista.value) {
    const l = norm(c.nome).charAt(0).toUpperCase()
    const letra = /[A-Z]/.test(l) ? l : '#'
    if (!m.has(letra)) m.set(letra, [])
    m.get(letra).push(c)
  }
  return [...m].map(([letra, itens]) => ({ letra, itens }))
})
const TONS = [['#fbe3ea', '#8a2f4f'], ['#f1e1dc', '#5f2d2f'], ['#fbe9d6', '#8a4a14'], ['#ebe4f1', '#51407a'], ['#e1efe7', '#1f6b43']]
const tom = (nome) => { let h = 0; for (const ch of String(nome || '')) h = (h * 31 + ch.charCodeAt(0)) & 0xff; const [bg, fg] = TONS[h % TONS.length]; return { background: bg, color: fg } }
const iniciais = (nome) => { const p = String(nome || '').trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() }
function resumoAbertos(c) {
  const ab = abertos(c)
  if (!ab.length) return null
  const atrasado = ab.some(p => p.status === 'agendado' && p.agendadoPara && p.agendadoPara < hoje())
  if (ab.length > 1) return { texto: `${ab.length} pedidos em aberto`, atrasado }
  const p = ab[0]
  return { texto: p.agendadoPara ? `${atrasado ? 'Atrasado, era para' : 'Entrega'} ${data(p.agendadoPara)}${p.horaAgendada ? ' às ' + p.horaAgendada : ''}` : 'Pedido sem data', atrasado }
}
function ultimaCompra(c) { return c.pedidos.length ? new Date(c.pedidos[0].criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '' }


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
const nomeDoItemPedido = nomeExibicaoItemPedido
const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const data = (v) => new Date(String(v).length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR')

// ── Ficha do cliente: pedidos + fiado, o que compra e o que oferecer ──
const fichaUuid = ref(null)
const verTudo = ref(false)
const fechaFicha = () => { fichaUuid.value = null }
useVoltarAndroid(computed(() => !!fichaUuid.value), fechaFicha)
function abrirFicha(c) { verTudo.value = false; fichaUuid.value = c.uuid }

// Custo por item (só para checar a margem do combo sugerido)
const custoDoItem = computed(() => criarCustoDoItem((s.receitas || []).filter(r => !r.eh_intermediaria).map(r => ({
  uuid: r.uuid, nome: r.nome, categoria: r.categoria, tamanho: r.tamanho,
  custoUnit: s.getCustoTotal(r) / (r.rendimento || 1), preco: Number(r.preco_sugerido || 0),
}))))

const ficha = computed(() => {
  const c = clientes.value.find(x => x.uuid === fichaUuid.value)
  if (!c) return null
  const idFiado = c.fiado?.clienteId
  const fiadosDele = idFiado != null ? fiadosBase.value.filter(f => f.clienteId === idFiado) : []
  const todasCompras = [...pedidosBase.value.map(compraDePedido), ...fiadosBase.value.map(compraDeFiado)]
  return { c, ...fichaDoCliente({ nome: c.nome, pedidos: c.pedidos, fiados: fiadosDele, todasCompras, custoDoItem: custoDoItem.value, hoje: hoje() }) }
})
const historicoVisivel = computed(() => (verTudo.value ? ficha.value?.historico : ficha.value?.historico.slice(0, 10)) || [])
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const ROTULO_PEDIDO = { entregue: 'Entregue', cancelado: 'Cancelado', agendado: 'Agendado', pendente: 'Pendente' }
function rotuloHistorico(h) {
  if (h.origem === 'pedido') return ROTULO_PEDIDO[h.status] || h.status
  return h.saldo > 0.009 ? `Em aberto ${reais(h.saldo)}` : 'Pago'
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); s.notify?.('Mensagem copiada!', 'success') } catch { s.notify?.('Não consegui copiar.', 'error') }
}

// Recarrega ao abrir a aba e quando o sync traz dados novos
watch([() => s.tab, () => s.dadosVersao], () => {
  if (props.somenteLeitura || s.tab === 'clientes') carregar()
}, { immediate: true })
</script>

<style scoped>
/* Clientes: caderneta de endereços. Título em fonte de título (peso único), lista agrupada por letra,
   sem cards: cada cliente é uma linha com monograma, e o status vai em chips. */
.cl { padding: 18px 16px 110px; display: flex; flex-direction: column; gap: 14px; }
.cl-topo { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.cl-tit h2 { margin: 0; font: 400 1.7rem/1.1 var(--font-display); letter-spacing: -.01em; color: var(--brown-dark); font-synthesis: none; }
.cl-cont { margin: 4px 0 0; font-size: .84rem; font-weight: 600; color: var(--muted); }
.cl-voltar { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; margin: 0 0 6px -6px; padding: 0 8px; border: 0; background: transparent; color: var(--brown-mid); font: 700 .86rem var(--font); cursor: pointer; }
.cl-novo { flex-shrink: 0; display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 18px; border: 0; border-radius: 999px; background: var(--brown); color: #fff; font: 800 .88rem var(--font); cursor: pointer; box-shadow: 0 2px 8px rgba(63,28,30,.22); }
.cl-novo i { color: var(--gold-light); }
.cl-novo:active { transform: scale(.97); }
.cl-novo--vazio { margin-top: 10px; }
.cl-filtros { display: flex; flex-direction: column; gap: 10px; }
.cl-seg { display: grid; grid-template-columns: repeat(3, 1fr); }
.cl-seg .seg-btn { width: 100%; justify-content: center; }
.cl-busca { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid var(--border2); background: var(--surface); color: var(--muted); }
.cl-busca:focus-within { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(212,100,132,.18); }
.cl-busca input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font: 600 .95rem var(--font); color: var(--brown-dark); }
.cl-vazio { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; padding: 20px 2px; color: var(--muted); font-size: .9rem; line-height: 1.5; }
.cl-vazio strong { font: 400 1.25rem/1.25 var(--font-display); color: var(--brown-dark); font-synthesis: none; }

.cl-grupo { display: flex; flex-direction: column; }
.cl-letra { margin: 10px 0 2px; padding-bottom: 6px; border-bottom: 1px solid var(--border2); font: 400 1.25rem/1 var(--font-display); color: var(--gold-dark); font-synthesis: none; }
.cl-linha { display: flex; align-items: center; gap: 8px; border-bottom: 1px solid var(--border); }
.cl-grupo .cl-linha:last-child { border-bottom: 0; }
.cl-abrir { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 14px; padding: 14px 0; border: 0; background: transparent; text-align: left; cursor: pointer; font-family: var(--font); }
.cl-abrir:active { background: var(--cream-deep); }
.cl-abrir:focus-visible, .cl-zap:focus-visible, .cl-novo:focus-visible, .cl-btn:focus-visible { outline: 3px solid rgba(138,72,76,.45); outline-offset: 2px; }
.cl-av { flex-shrink: 0; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; font: 400 1.05rem var(--font-display); font-synthesis: none; }
.cl-av--g { width: 56px; height: 56px; font-size: 1.3rem; }
.cl-corpo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.cl-nome { font-size: 1rem; font-weight: 800; color: var(--brown-dark); overflow-wrap: anywhere; }
.cl-meta { display: flex; flex-wrap: wrap; gap: 0 12px; font-size: .8rem; color: var(--muted); }
.cl-meta span:nth-child(2) { font-weight: 700; color: var(--brown-mid); font-variant-numeric: tabular-nums; }
.cl-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.cl-chip { padding: 3px 10px; border-radius: 999px; font-size: .74rem; font-weight: 800; background: var(--cream-deep); color: var(--brown-mid); }
.cl-chip--aberto { background: var(--gold-bg); color: var(--gold-dark); }
.cl-chip--atraso { background: #fde3df; color: #b4372d; }
.cl-chip--fiado { background: var(--orange-bg); color: var(--orange); }
.cl-chip--repetido { background: var(--cream-deep); color: var(--brown-dark); box-shadow: inset 0 0 0 1px var(--border2); }
.cl-zap { flex-shrink: 0; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: #e7f6ed; color: #1a7a45; font-size: 1.3rem; text-decoration: none; }
.cl-zap:active { background: #cfeedb; }

/* Botões compartilhados (ficha e formulário) */
.cl-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.cl-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--border2); background: var(--surface); color: var(--brown-dark); font: 700 .86rem var(--font); text-decoration: none; cursor: pointer; }
.cl-btn--zap { background: #e7f6ed; border-color: #b7e2c6; color: #1a7a45; }
.cl-btn--g { flex: 1; min-height: 48px; }
.cl-btn--pri { background: var(--brown); border-color: var(--brown); color: #fff; }
.cl-btn:disabled { opacity: .45; cursor: not-allowed; }
.cl-repetido { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 12px; padding: 12px 14px; border-radius: 14px; background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--brown-dark); font-size: .86rem; font-weight: 600; }
.cl-repetido i { color: var(--gold-dark); margin-right: 4px; }

/* Acordeões (pedidos, produtos, histórico) */
.cl-painel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); color: var(--brown-dark); overflow: hidden; }
.cl-painel > summary { min-height: 56px; display: flex; align-items: center; gap: 10px; padding: 12px 14px; cursor: pointer; list-style: none; font-family: var(--font); }
.cl-painel > summary::-webkit-details-marker { display: none; }
.cl-painel > summary::after { content: ''; width: 8px; height: 8px; flex-shrink: 0; margin: 0 4px 3px auto; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); transition: transform .2s ease; }
.cl-painel[open] > summary { border-bottom: 1px solid var(--border); }
.cl-painel[open] > summary::after { transform: rotate(-135deg) translate(-2px, -2px); }
.cl-painel > summary:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: -3px; }
.cl-painel-corpo { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px 14px; }
.cl-pedido { margin-bottom: 8px; }
.cl-pedido > summary b { flex: 1; min-width: 0; font-size: .88rem; font-weight: 800; }
.cl-pedido > summary span { flex-shrink: 0; font-size: .76rem; font-weight: 600; color: var(--muted); }
.cl-itens { margin: 0; padding: 0; list-style: none; }
.cl-item { padding: 8px 0; border-bottom: 1px solid var(--border); }
.cl-itens li:last-child { border-bottom: 0; }
.cl-item > div b, .cl-subitens b { margin-right: 5px; }
.cl-subitens { margin: 6px 0 0 14px; padding: 0; list-style: none; color: var(--muted); font-size: .78rem; }
.cl-subitens li { padding: 4px 0; }
.cl-sem-itens { margin: 0; font-size: .78rem; color: var(--muted); }

/* Ficha */
.fc { padding: 18px 16px 40px; display: flex; flex-direction: column; gap: 26px; color: var(--muted); font-size: .86rem; }
.fc h3 { margin: 0 0 10px; font: 400 1.2rem/1.2 var(--font-display); color: var(--brown-dark); font-synthesis: none; }
.fc-contato { display: grid; grid-template-columns: auto 1fr; gap: 6px 14px; align-items: start; }
.fc-contato-txt { min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.fc-contato-txt p { margin: 0; color: var(--brown-mid); font-weight: 600; overflow-wrap: anywhere; }
.fc-contato-txt p i { width: 16px; margin-right: 4px; color: var(--gold-dark); }
.fc-nome { margin: 0 !important; font: 400 1.5rem/1.15 var(--font-display) !important; }
.fc-acoes { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.fc-total { display: flex; flex-direction: column; gap: 4px; }
.fc-total > small, .fc-duplo small { font-weight: 700; color: var(--muted); }
.fc-total > b { font: 400 2.6rem/1.05 var(--font-display); letter-spacing: -.01em; color: var(--brown-dark); font-synthesis: none; }
.fc-duplo { display: grid; grid-template-columns: 1fr 1fr; margin-top: 12px; border-top: 1px solid var(--border2); }
.fc-duplo > div { display: flex; flex-direction: column; gap: 2px; padding: 12px 0 0; }
.fc-duplo > div + div { padding-left: 16px; border-left: 1px solid var(--border2); }
.fc-duplo b { font-size: 1.1rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; }
.fc-duplo em { display: block; font-style: normal; font-weight: 800; color: var(--red); }
.fc-total p { margin: 10px 0 0; line-height: 1.5; }
.fc-nota { margin: 0; color: var(--muted); font-weight: 600; line-height: 1.5; }
.fc-prod { margin-bottom: 8px; }
.fc-prod-cab > b { flex: 1; min-width: 0; font-size: .9rem; font-weight: 800; }
.fc-prod-cab > span { flex-shrink: 0; font-size: .78rem; font-weight: 700; color: var(--brown-mid); font-variant-numeric: tabular-nums; }
.fc-prod-corpo { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px 14px; }
.fc-prod-corpo > small { color: var(--muted); }
.fc-prod-detalhes { margin: 0; padding: 0; list-style: none; color: var(--brown-dark); font-size: .82rem; }
.fc-prod-detalhes > li { padding: 6px 0; border-bottom: 1px solid var(--border); }
.fc-prod-detalhes > li:last-child { border-bottom: 0; }
.fc-prod-detalhes > li > div b { margin-right: 5px; }
.fc-barra { height: 6px; border-radius: 99px; background: var(--cream-deep); overflow: hidden; }
.fc-barra i { display: block; height: 100%; border-radius: 99px; background: var(--gold); }
.fc-linha { display: flex; gap: 10px; align-items: flex-start; margin: 0 0 12px; color: var(--brown-dark); font-weight: 600; line-height: 1.5; }
.fc-linha i { margin-top: 3px; color: var(--gold-dark); }
.fc-combo { display: flex; flex-direction: column; gap: 6px; padding: 16px; margin-bottom: 12px; border-radius: 18px; background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--brown-dark); }
.fc-combo > b { font: 400 1.1rem var(--font-display); font-synthesis: none; }
.fc-combo p { margin: 0; }
.fc-preco { display: flex; align-items: baseline; gap: 8px; }
.fc-preco s { color: var(--muted); }
.fc-preco strong { font: 400 1.5rem var(--font-display); font-synthesis: none; }
.fc-sug { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.fc-sug li { display: flex; flex-direction: column; gap: 2px; padding: 10px 0; border-top: 1px solid var(--border); }
.fc-sug b { color: var(--brown-dark); }
.fc-hist { margin-bottom: 8px; }
.fc-hist.cancelada { opacity: .55; }
.fc-hist-cab { justify-content: space-between; }
.fc-hist-ident { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--muted); font-size: .8rem; font-weight: 600; }
.fc-hist-cab > b { margin-left: auto; font-size: .86rem; font-weight: 800; color: var(--brown-dark); white-space: nowrap; font-variant-numeric: tabular-nums; }
.fc-hist-corpo { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px 14px; }
.fc-hist-corpo > small { color: var(--muted); font-size: .76rem; font-weight: 700; }
.fc-hist-itens { margin: 0; padding: 0; list-style: none; color: var(--brown-dark); }
.fc-hist-itens > li { padding: 6px 0; border-bottom: 1px solid var(--border); }
.fc-hist-itens > li:last-child { border-bottom: 0; }
.fc-hist-itens > li > div b { margin-right: 5px; }
.fc-tag { padding: 2px 9px; border-radius: 99px; font-size: .7rem; font-weight: 800; background: var(--blue-bg); color: var(--blue); }
.fc-tag.fiado { background: var(--orange-bg); color: var(--orange); }

/* Cadastro */
.cf { padding: 20px 16px 24px; display: flex; flex-direction: column; gap: 20px; }
.cf-campo { display: flex; flex-direction: column; gap: 6px; }
.cf-campo > span { font-size: .84rem; font-weight: 800; color: var(--brown-mid); }
.cf-campo input, .cf-campo textarea { width: 100%; min-height: 50px; padding: 12px 14px; border-radius: 14px; border: 1px solid var(--border2); background: var(--surface); font: 600 1rem var(--font); color: var(--brown-dark); resize: vertical; }
.cf-campo input:focus, .cf-campo textarea:focus { outline: 0; border-color: var(--gold); box-shadow: 0 0 0 3px rgba(212,100,132,.2); }
.cf-campo .cf-nome { font: 400 1.25rem var(--font-display); font-synthesis: none; }
.cf-campo input[aria-invalid="true"] { border-color: var(--red); }
.cf-campo small { font-size: .78rem; line-height: 1.45; color: var(--muted); }
.cf-campo .cf-erro { color: var(--red); font-weight: 700; }

@media (prefers-reduced-motion: reduce) { .cl-novo:active { transform: none; } .cl-painel > summary::after { transition: none; } }
</style>
