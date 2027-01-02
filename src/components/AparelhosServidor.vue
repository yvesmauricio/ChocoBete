<template>
  <details class="aps" @toggle="aoAbrir">
    <summary>
      <i class="fas fa-mobile-screen aps-icone"></i>
      <span>Aparelhos com acesso</span>
      <span v-if="ativos" class="aps-contagem">{{ ativos }}</span>
    </summary>
    <div class="aps-corpo">
      <p>
        Aparelhos que entraram no servidor nesta loja. Revogar corta o
        acesso na hora: aquele aparelho não sincroniza mais. Sincronize
        antes de revogar um aparelho que ainda está na sua mão, senão a
        fila offline dele não sobe.
      </p>
      <p v-if="carregando" class="aps-msg">Carregando aparelhos…</p>
      <p v-else-if="erro" class="aps-msg aps-msg--erro">{{ erro }}</p>
      <p v-else-if="!aparelhos.length" class="aps-msg">
        Nenhum aparelho listado. Entre no servidor neste aparelho e atualize.
      </p>
      <div class="lista-cartao lista-cartao--sem-margem lista-cartao--compacta">
        <LinhaLista
          v-for="a in aparelhos" :key="a.id" variante="cartao" sem-acoes
          :id="'aparelho-' + a.id" :titulo="a.nome || 'Aparelho sem nome'"
          :class="{ 'aps-item--revogado': a.revogado_em }"
        >
          <template #icon><span class="ll-avatar aps-avatar"><i class="fas fa-mobile-screen"></i></span></template>
          <template #title>{{ a.nome || 'Aparelho sem nome' }}<span v-if="a.atual"> · este aparelho</span></template>
          <template #sub>
            <span>{{ a.usuario_papel === 'admin' ? 'Admin' : 'Vendedor' }} · {{ a.usuario_nome }}<template v-if="a.usuario_email"> · {{ a.usuario_email }}</template></span>
            <span v-if="a.revogado_em">Revogado em {{ dataHora(a.revogado_em) }}</span>
            <span v-else-if="a.ultimo_sync_em">Última sincronização: {{ dataHora(a.ultimo_sync_em) }}</span>
            <span v-else>Entrou em {{ dataHora(a.criado_em) }} · ainda não sincronizou</span>
          </template>
          <template #right>
            <button
              v-if="!a.revogado_em && !a.atual"
              class="btn btn-secondary aps-revogar"
              :disabled="ocupadoId === a.id"
              @click.stop="revogar(a)"
            >
              <i class="fas fa-ban"></i> Revogar
            </button>
            <span v-else-if="a.atual && !a.revogado_em" class="aps-atual">Em uso</span>
          </template>
        </LinhaLista>
      </div>
      <button class="btn btn-secondary aps-btn" :disabled="carregando" @click="carregar">
        <i class="fas fa-rotate" :class="{ 'fa-spin': carregando }"></i> Atualizar lista
      </button>
      <p v-if="mensagem" class="aps-msg" role="status">{{ mensagem }}</p>
    </div>
  </details>
</template>

<script setup>
import { ref, computed } from 'vue'
import { listarAparelhosServidor, revogarAparelhoServidor } from '../services/syncServidor.js'
import { useConfirm } from '../composables/useConfirm.js'
import LinhaLista from './ui/LinhaLista.vue'

const confirmar = useConfirm()
const aparelhos = ref([])
const carregando = ref(false)
const ocupadoId = ref(null)
const erro = ref('')
const mensagem = ref('')
const ativos = computed(() => aparelhos.value.filter(a => !a.revogado_em).length)

function dataHora(ms) {
  const d = new Date(Number(ms))
  return Number.isNaN(d) ? '' : d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    const dados = await listarAparelhosServidor()
    aparelhos.value = dados.aparelhos || []
  } catch (e) {
    erro.value = e.status === 403
      ? 'Só o Admin vê os aparelhos. Entre como Admin no servidor neste aparelho.'
      : (e.message || 'Não foi possível listar os aparelhos.')
  } finally {
    carregando.value = false
  }
}

function aoAbrir(e) {
  if (e.target.open) carregar()
}

async function revogar(a) {
  const ok = await confirmar.ask(
    `Revogar “${a.nome || 'Aparelho sem nome'}” (${a.usuario_email || a.usuario_nome})?\n\n` +
    '• Ele perde o acesso ao servidor na hora e não sincroniza mais.\n' +
    '• Venda que ainda estiver na fila offline dele NÃO sobe depois da revogação.\n' +
    '• Nada é apagado do servidor nem do aparelho; para voltar, a pessoa entra de novo com e-mail e senha.',
    {
      title: 'Revogar aparelho',
      confirmLabel: 'Revogar acesso',
      cancelLabel: 'Cancelar',
      type: 'danger',
      icon: 'fas fa-ban',
    }
  )
  if (!ok) return
  ocupadoId.value = a.id
  mensagem.value = ''
  erro.value = ''
  try {
    await revogarAparelhoServidor(a.id)
    mensagem.value = `Acesso de “${a.nome || 'aparelho'}” revogado.`
    await carregar()
  } catch (e) {
    erro.value = e.message || 'Não foi possível revogar este aparelho.'
  } finally {
    ocupadoId.value = null
  }
}
</script>

<style scoped>
.aps { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.aps summary {
  display: flex; align-items: center; gap: 10px; min-height: 52px;
  padding: 10px 14px; cursor: pointer; font-weight: 800; color: var(--brown-dark);
  list-style: none;
}
.aps summary::-webkit-details-marker { display: none; }
.aps summary span:nth-child(2) { flex: 1; }
.aps-icone { color: var(--brown-mid); }
.aps-contagem {
  min-width: 24px; height: 24px; padding: 0 7px; border-radius: var(--r-full);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--cream-deep); color: var(--brown-dark); font-size: var(--fs-sm); font-weight: 800;
}
.aps-corpo { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 10px; }
.aps-corpo > p { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); font-weight: 600; }
.aps-item--revogado { opacity: .65; }
.aps-avatar { background: var(--cream-deep); color: var(--brown-mid); }
.aps-revogar { min-height: 44px; flex-shrink: 0; }
.aps-atual { flex-shrink: 0; font-size: var(--fs-sm); font-weight: 800; color: var(--green); }
.aps-btn { width: 100%; min-height: 48px; }
.aps-msg { color: var(--green) !important; }
.aps-msg--erro { color: var(--red) !important; }
</style>
