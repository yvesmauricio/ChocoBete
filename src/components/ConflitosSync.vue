<template>
  <!-- Área de decisão de conflitos: só Admin logado no servidor.
       Na folha da Bete este componente nem é montado, e o servidor
       recusa Vendedor (403) mesmo se alguém chamar a API na mão. -->
  <details v-if="visivel" ref="raizEl" class="cs" :open="aberto" @toggle="aoAlternar">
    <summary>
      <i class="fas fa-code-branch cs-icone"></i>
      <span>Conflitos para decidir</span>
      <span v-if="totalPendentes" class="cs-contagem">{{ totalPendentes }}</span>
    </summary>
    <div class="cs-corpo">
      <p class="cs-intro">
        Quando um aparelho tenta algo que o servidor não pode aceitar sozinho
        (ex.: cancelar uma venda já recebida), a operação fica guardada aqui
        para você decidir. <strong>Nada foi apagado.</strong>
      </p>

      <button class="btn btn-secondary cs-btn" :disabled="carregando || decidindo" @click="carregar">
        <i class="fas fa-rotate" :class="{ 'fa-spin': carregando }"></i>
        {{ carregando ? 'Buscando no servidor…' : 'Atualizar lista' }}
      </button>

      <p v-if="erro" class="cs-msg cs-msg--erro" role="alert">{{ erro }}</p>
      <p v-else-if="mensagem" class="cs-msg" role="status">{{ mensagem }}</p>

      <EstadoVazio
        v-if="carregado && !conflitos.length && !erro"
        variante="mini"
        icone="fas fa-circle-check"
        titulo="Nenhum conflito esperando"
        texto="Está tudo decidido. Se um aparelho gerar um conflito novo, ele aparece aqui."
      />

      <article v-for="conflito in conflitos" :key="conflito.id" class="cs-item">
        <h4>{{ resumo(conflito).titulo }}</h4>
        <p class="cs-oque">{{ resumo(conflito).oQueAconteceu }}</p>
        <p v-if="resumo(conflito).quemQuando" class="cs-quem">
          <i class="fas fa-mobile-screen"></i> {{ resumo(conflito).quemQuando }}
        </p>

        <div class="cs-lados">
          <section class="cs-lado cs-lado--servidor">
            <h5><i class="fas fa-server"></i> Como está no servidor</h5>
            <ul>
              <li v-for="linha in resumo(conflito).servidor" :key="linha">{{ linha }}</li>
            </ul>
          </section>
          <section class="cs-lado cs-lado--tentativa">
            <h5><i class="fas fa-mobile-screen"></i> O que o aparelho tentou</h5>
            <ul>
              <li v-for="linha in resumo(conflito).tentativa" :key="linha">{{ linha }}</li>
            </ul>
          </section>
        </div>

        <div class="cs-acoes">
          <button
            class="btn btn-primary cs-acao"
            :disabled="decidindo"
            @click="decidir(conflito, 'manter_servidor')"
          >
            <i class="fas fa-server"></i> Manter como está no servidor
          </button>
          <button
            class="btn btn-secondary cs-acao cs-acao--aplicar"
            :disabled="decidindo"
            @click="decidir(conflito, 'aplicar_operacao')"
          >
            <i class="fas fa-check"></i> Aplicar o que o aparelho tentou
          </button>
        </div>
      </article>

      <details v-if="resolvidos.length" class="cs-historico">
        <summary>Decisões recentes ({{ resolvidos.length }})</summary>
        <ul>
          <li v-for="item in resolvidos" :key="item.id">
            <strong>{{ resumo(item).titulo }}</strong>
            <span>
              decidido em {{ dataHora(item.resolvido_em) }} ·
              {{ item.motivo }}
            </span>
          </li>
        </ul>
      </details>
    </div>
  </details>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import {
  estadoPilotoSync, listarConflitosServidor, decidirConflitoServidor,
  sincronizarServidorSePiloto,
} from '../services/syncServidor.js'
import { resumirConflito } from '../modules/conflitosSync.js'
import { useConfirm } from '../composables/useConfirm.js'
import { useStore } from '../store.js'
import EstadoVazio from './ui/EstadoVazio.vue'

const props = defineProps({
  // Incrementar abre a área, busca a lista e rola até ela (aviso
  // "Há conflito para decidir" cai direto aqui).
  abrirSignal: { type: Number, default: 0 },
})
const emit = defineEmits(['atualizado'])

const s = useStore()
const confirmar = useConfirm()
const raizEl = ref(null)
const aberto = ref(false)
const papel = ref(null)
const logado = ref(false)
const conflitos = ref([])
const resolvidos = ref([])
const totalPendentes = ref(0)
const carregando = ref(false)
const carregado = ref(false)
const decidindo = ref(false)
const erro = ref('')
const mensagem = ref('')

const visivel = computed(() => logado.value && papel.value === 'admin')
const resumo = (conflito) => resumirConflito(conflito)

function dataHora(ms) {
  const d = new Date(Number(ms))
  return Number.isNaN(d) ? '' : d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

async function recarregarEstado() {
  const estado = await estadoPilotoSync().catch(() => null)
  logado.value = !!estado?.logado
  papel.value = estado?.papel || null
  if (!carregado.value) totalPendentes.value = estado?.conflitos || 0
}

async function carregar() {
  if (!visivel.value || carregando.value) return
  carregando.value = true
  erro.value = ''
  try {
    const dados = await listarConflitosServidor()
    conflitos.value = dados.conflitos || []
    resolvidos.value = dados.resolvidos || []
    totalPendentes.value = dados.total_pendentes ?? conflitos.value.length
    carregado.value = true
    emit('atualizado')
  } catch (e) {
    erro.value = e.status === 403
      ? 'Só o Admin vê e decide conflitos. Entre no servidor com o usuário Admin.'
      : (e.message || 'Não foi possível buscar os conflitos no servidor. Confira a internet e tente de novo — nada foi alterado.')
  } finally {
    carregando.value = false
  }
}

function aoAlternar(e) {
  aberto.value = e.target.open
  if (aberto.value) carregar()
}

async function abrir() {
  await recarregarEstado()
  if (!visivel.value) return
  aberto.value = true
  await nextTick()
  raizEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  await carregar()
}

watch(() => props.abrirSignal, (valor, anterior) => {
  if (valor && valor !== anterior) abrir()
})

onMounted(recarregarEstado)

async function decidir(conflito, decisao) {
  const r = resumo(conflito)
  const manter = decisao === 'manter_servidor'
  const ok = await confirmar.ask(
    `${r.titulo}\n\n${r.oQueAconteceu}\n\n` +
    (manter ? r.manterSignifica : r.aplicarSignifica) +
    '\n\nA decisão fica registrada no histórico do servidor.',
    {
      title: manter ? 'Manter como está no servidor?' : 'Aplicar o que o aparelho tentou?',
      confirmLabel: manter ? 'Manter servidor' : 'Aplicar operação',
      cancelLabel: 'Voltar sem decidir',
      type: manter ? 'warning' : 'danger',
      icon: manter ? 'fas fa-server' : 'fas fa-check',
    },
  )
  if (!ok) return
  decidindo.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    await decidirConflitoServidor(conflito.id, decisao)
    // Recebe o estado resultante (se aplicar mudou algo) e reconcilia
    // a contagem deste aparelho com a do servidor.
    await sincronizarServidorSePiloto().catch(() => {})
    mensagem.value = manter
      ? 'Decisão registrada: o servidor ficou como estava. Nada foi apagado.'
      : 'Decisão registrada: a operação foi aplicada e os outros aparelhos recebem no próximo sync.'
    s.notify?.('Conflito decidido')
    await carregar()
    await s.atualizarStatusBackup?.()
    emit('atualizado')
  } catch (e) {
    erro.value = e.status === 409
      ? (e.message || 'Este conflito já foi decidido. Atualize a lista.')
      : (e.message || 'Não foi possível registrar a decisão. Nada foi alterado — tente de novo.')
    await carregar().catch(() => {})
  } finally {
    decidindo.value = false
  }
}
</script>

<style scoped>
.cs { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.cs summary {
  display: flex; align-items: center; gap: 10px; min-height: 52px;
  padding: 10px 14px; cursor: pointer; font-weight: 800; color: var(--brown-dark);
  list-style: none;
}
.cs summary::-webkit-details-marker { display: none; }
.cs summary span:nth-child(2) { flex: 1; min-width: 0; }
.cs-icone { color: var(--brown-mid); }
.cs-contagem {
  min-width: 24px; height: 24px; padding: 0 7px; border-radius: var(--r-full);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--red-bg); color: var(--red); font-size: var(--fs-sm); font-weight: 800;
}
.cs-corpo { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 12px; }
.cs-intro, .cs-oque, .cs-quem, .cs-msg {
  margin: 0; font-size: var(--fs-sm); line-height: 1.45;
  color: var(--muted); font-weight: 600;
}
.cs-btn { width: 100%; min-height: 48px; }
.cs-msg { color: var(--green); }
.cs-msg--erro { color: var(--red); }
.cs-item {
  border: 1px solid var(--border); border-radius: var(--r-md);
  padding: 14px; display: flex; flex-direction: column; gap: 10px;
  background: var(--bg);
}
.cs-item h4 {
  margin: 0; font-size: var(--fs-md); font-weight: 800;
  color: var(--brown-dark); line-height: 1.35;
}
.cs-quem { color: var(--brown-dark); }
.cs-lados { display: flex; flex-direction: column; gap: 8px; }
.cs-lado {
  border: 1px solid var(--border); border-radius: var(--r-sm);
  padding: 10px 12px; background: var(--surface);
}
.cs-lado h5 {
  margin: 0 0 6px; font-size: var(--fs-sm); font-weight: 800;
  color: var(--brown-dark);
}
.cs-lado ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 3px; }
.cs-lado li { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); font-weight: 600; }
.cs-acoes { display: flex; flex-direction: column; gap: 8px; }
.cs-acao { width: 100%; min-height: 52px; white-space: normal; line-height: 1.3; }
.cs-historico { border-top: 1px dashed var(--border); padding-top: 8px; }
.cs-historico summary {
  min-height: 44px; padding: 6px 0; font-size: var(--fs-sm);
  font-weight: 800; color: var(--brown-dark);
}
.cs-historico ul {
  margin: 0; padding: 0; list-style: none;
  display: flex; flex-direction: column; gap: 10px;
}
.cs-historico li { display: flex; flex-direction: column; gap: 2px; }
.cs-historico strong { font-size: var(--fs-sm); color: var(--brown-dark); line-height: 1.35; }
.cs-historico span { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; line-height: 1.4; }
</style>
