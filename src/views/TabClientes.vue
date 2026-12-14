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

      <div v-if="abertos(c).length" class="cl-pedidos">
        <details v-for="p in abertos(c)" :key="p.uuid" class="cl-pedido cl-painel">
          <summary>
            <b>{{ p.agendadoPara ? 'Entregar ' + data(p.agendadoPara) + (p.horaAgendada ? ' às ' + p.horaAgendada : '') : 'Sem data' }}</b>
            <span>{{ pl((p.itens || []).length, 'item', 'itens') }} · {{ reais(p.total) }}</span>
          </summary>
          <div class="cl-painel-corpo">
            <ul v-if="p.itens?.length" class="cl-itens">
              <li v-for="(i, idx) in p.itens" :key="i.nome + idx" class="cl-item">
                <div><b>{{ i.qtd }}×</b> {{ nomeDoItemPedido(i) }}</div>
                <ul v-if="componentesKitPedido(i).length" class="cl-subitens">
                  <li v-for="(sub, subIdx) in componentesKitPedido(i)" :key="sub.nome + subIdx">
                    <b>{{ sub.qtd }}×</b> {{ sub.nome }}
                  </li>
                </ul>
              </li>
            </ul>
            <p v-else class="cl-sem-itens">Nenhum item registrado.</p>
          </div>
        </details>
      </div>

      <button type="button" class="cl-btn sel" @click="abrirFicha(c)"><i class="fas fa-address-card"></i> Ver ficha e histórico</button>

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

    <BaseModal v-if="ficha" :title="ficha.c.nome" @close="fechaFicha">
      <div class="fc">
        <section class="fc-total">
          <small>Total gasto</small>
          <b>{{ reais(ficha.totais.gasto) }}</b>
          <span>{{ pl(ficha.totais.compras, 'compra', 'compras') }} · ticket médio {{ reais(ficha.totais.ticket) }}</span>
          <div class="fc-duplo">
            <div><small>Pedidos</small><b>{{ reais(ficha.totais.pedidos.total) }}</b><span>{{ pl(ficha.totais.pedidos.qtd, 'pedido', 'pedidos') }}</span></div>
            <div><small>Fiado</small><b>{{ reais(ficha.totais.fiado.total) }}</b>
              <span>{{ pl(ficha.totais.fiado.qtd, 'venda', 'vendas') }}</span>
              <em v-if="ficha.totais.fiado.emAberto > 0.009">em aberto {{ reais(ficha.totais.fiado.emAberto) }}</em></div>
          </div>
          <p v-if="ficha.totais.ultima">
            Primeira compra em {{ data(ficha.totais.primeira) }} · última em {{ data(ficha.totais.ultima) }} (há {{ pl(ficha.totais.diasSemComprar, 'dia', 'dias') }})<template v-if="ficha.totais.freqDias"> · costuma comprar a cada ~{{ ficha.totais.freqDias }} dias</template>
          </p>
          <p v-if="!somenteLeitura && !ficha.c.fiado" class="fc-nota">Sem cadastro no fiado com o mesmo telefone.</p>
        </section>

        <section v-if="ficha.produtos.length">
          <h3>O que compra</h3>
          <details v-for="p in ficha.produtos" :key="p.fam" class="fc-prod cl-painel">
            <summary class="fc-prod-cab">
              <b>{{ p.nome }}</b>
              <span>{{ reais(p.gasto) }} · {{ p.pct }}%</span>
            </summary>
            <div class="fc-prod-corpo">
              <div class="fc-barra"><i :style="{ width: p.pct + '%' }"></i></div>
              <small>{{ p.qtd }} un em {{ pl(p.compras, 'compra', 'compras') }} · costuma levar {{ p.qtdUsual }} por vez</small>
              <ul v-if="p.detalhes.length" class="fc-prod-detalhes">
                <li v-for="(d, idx) in p.detalhes" :key="d.nome + idx">
                  <div><b>{{ d.qtd }}×</b> {{ nomeDoItemPedido(d) }}</div>
                  <ul v-if="componentesKitPedido(d).length" class="cl-subitens">
                    <li v-for="(sub, subIdx) in componentesKitPedido(d)" :key="sub.nome + subIdx">
                      <b>{{ sub.qtd }}×</b> {{ sub.nome }}
                    </li>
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
              <a class="cl-btn sel" :href="urlWhatsapp(ficha.c.telefone, ficha.combo.texto)" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> Enviar</a>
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
                    <li v-for="(sub, subIdx) in componentesKitPedido(i)" :key="sub.nome + subIdx">
                      <b>{{ sub.qtd }}×</b> {{ sub.nome }}
                    </li>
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
const edicao = ref(null)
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
.cl-pedidos { display: flex; flex-direction: column; gap: 8px; }
.cl-painel { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); color: var(--brown-dark); overflow: hidden; }
.cl-painel > summary { min-height: 56px; display: flex; align-items: center; gap: 10px; padding: 12px 14px; cursor: pointer; list-style: none; font-family: var(--font); }
.cl-painel > summary::-webkit-details-marker { display: none; }
.cl-painel > summary::after {
  content: ''; width: 8px; height: 8px; flex-shrink: 0; margin: 0 4px 3px auto;
  border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted);
  transform: rotate(45deg); transition: transform .2s ease;
}
.cl-painel[open] > summary { border-bottom: 1px solid var(--border); }
.cl-painel[open] > summary::after { transform: rotate(-135deg) translate(-2px, -2px); }
.cl-painel > summary:focus-visible { outline: 3px solid rgba(138,72,76,.4); outline-offset: -3px; }
.cl-painel-corpo { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px 14px; }
.cl-pedido > summary b { flex: 1; min-width: 0; font-size: .88rem; font-weight: 800; }
.cl-pedido > summary span { flex-shrink: 0; font-size: .76rem; font-weight: 600; color: var(--muted); }
.cl-itens { margin: 0; padding: 0; list-style: none; }
.cl-item { padding: 8px 0; border-bottom: 1px solid var(--border); }
.cl-itens li:last-child { border-bottom: 0; }
.cl-item > div b, .cl-subitens b { margin-right: 5px; }
.cl-subitens { margin: 6px 0 0 14px; padding: 0; list-style: none; color: var(--muted); font-size: .78rem; }
.cl-subitens li { padding: 4px 0; }
.cl-sem-itens { margin: 0; font-size: .78rem; color: var(--muted); }
.cl-form { display: flex; flex-direction: column; gap: 8px; }
.cl-vazio { text-align: center; color: var(--muted); padding: 24px; }
.fc { padding: 14px 14px 40px; display: flex; flex-direction: column; gap: 18px; color: var(--muted); font-size: .86rem; }
.fc h3 { margin: 0 0 8px; font-size: .74rem; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: var(--brown-mid); }
.fc-total { display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 16px; background: var(--cream); border: 1px solid var(--border); }
.fc-total > small, .fc-duplo small { font-weight: 700; color: var(--muted); }
.fc-total > b { font: 800 1.9rem var(--mono); color: var(--brown-dark); }
.fc-duplo { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.fc-duplo > div { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
.fc-duplo b { font: 800 1.05rem var(--mono); color: var(--brown-dark); }
.fc-duplo em { display: block; font-style: normal; font-weight: 800; color: var(--red); }
.fc-total p { margin-top: 8px; }
.fc-nota { color: var(--muted); font-weight: 600; }
.fc-prod { margin-bottom: 8px; }
.fc-prod-cab > b { flex: 1; min-width: 0; font-size: .9rem; font-weight: 800; }
.fc-prod-cab > span { flex-shrink: 0; font: 700 .76rem var(--mono); color: var(--brown-mid); }
.fc-prod-corpo { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px 14px; }
.fc-prod-corpo > small { color: var(--muted); }
.fc-prod-detalhes { margin: 0; padding: 0; list-style: none; color: var(--brown-dark); font-size: .82rem; }
.fc-prod-detalhes > li { padding: 6px 0; border-bottom: 1px solid var(--border); }
.fc-prod-detalhes > li:last-child { border-bottom: 0; }
.fc-prod-detalhes > li > div b { margin-right: 5px; }
.fc-barra { height: 6px; border-radius: 99px; background: var(--cream-deep); overflow: hidden; }
.fc-barra i { display: block; height: 100%; border-radius: 99px; background: var(--brown-light); }
.fc-linha { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 10px; color: var(--brown-dark); font-weight: 600; }
.fc-linha i { margin-top: 3px; color: var(--brown-mid); }
.fc-combo { display: flex; flex-direction: column; gap: 6px; padding: 14px; margin-bottom: 10px; border-radius: 14px; background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--brown-dark); }
.fc-preco { display: flex; align-items: baseline; gap: 8px; }
.fc-preco s { color: var(--muted); }
.fc-preco strong { font: 800 1.25rem var(--mono); }
.fc-sug { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.fc-sug li { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: 12px; background: var(--surface); border: 1px solid var(--border); }
.fc-sug b { color: var(--brown-dark); }
.fc-hist { margin-bottom: 8px; }
.fc-hist.cancelada { opacity: .55; }
.fc-hist-cab { justify-content: space-between; }
.fc-hist-ident { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--muted); font-size: .8rem; font-weight: 600; }
.fc-hist-cab > b { margin-left: auto; font: 800 .85rem var(--mono); color: var(--brown-dark); white-space: nowrap; }
.fc-hist-corpo { display: flex; flex-direction: column; gap: 8px; padding: 10px 14px 14px; }
.fc-hist-corpo > small { color: var(--muted); font-size: .76rem; font-weight: 700; }
.fc-hist-itens { margin: 0; padding: 0; list-style: none; color: var(--brown-dark); }
.fc-hist-itens > li { padding: 6px 0; border-bottom: 1px solid var(--border); }
.fc-hist-itens > li:last-child { border-bottom: 0; }
.fc-hist-itens > li > div b { margin-right: 5px; }
.fc-tag { padding: 2px 9px; border-radius: 99px; font-size: .7rem; font-weight: 800; background: var(--blue-bg); color: var(--blue); }
.fc-tag.fiado { background: var(--orange-bg); color: var(--orange); }
</style>