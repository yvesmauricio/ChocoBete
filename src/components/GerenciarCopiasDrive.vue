<template>
  <!-- Gerenciar cópias no Google Drive (só modo avançado do dono):
       conecta numa conta SÓ para listar/excluir os arquivos da área
       oculta do app. Nada é baixado, mesclado ou sincronizado, e a
       conexão normal de backup deste aparelho não é tocada. -->
  <details class="gcd" @toggle="aoAlternar">
    <summary class="gcd-cabeca">
      <span class="gcd-tile"><i class="fab fa-google-drive"></i></span>
      <span class="gcd-cabeca-txt">
        <span class="gcd-titulo">Gerenciar cópias no Google Drive</span>
        <span class="gcd-sub">
          {{ conta
            ? `${conta.email || conta.nome} · ${resumo.total} cópia(s) na área oculta`
            : 'Ver e excluir cópias da área oculta de uma conta, sem baixar nem sincronizar' }}
        </span>
      </span>
      <span v-if="conta && resumo.total" class="gcd-contagem">{{ resumo.total }}</span>
    </summary>

    <div class="gcd-corpo">
      <p class="gcd-intro">
        As cópias de segurança ficam numa área oculta do Drive que só o
        ChocoBete enxerga — pelo site do Drive não dá para ver nem apagar.
        Aqui você conecta numa conta <strong>só para listar e excluir</strong>
        esses arquivos: nada é baixado, mesclado ou sincronizado, e os dados
        deste aparelho e do servidor não mudam.
      </p>

      <p v-if="!configurado" class="gcd-msg gcd-msg--erro" role="alert">
        Google Drive não configurado neste app.
      </p>

      <template v-else-if="!conta">
        <button class="btn btn-secondary gcd-btn" :disabled="ocupado" @click="conectar">
          <i class="fab fa-google-drive"></i>
          {{ ocupado ? 'Conectando…' : 'Conectar conta para ver as cópias' }}
        </button>
        <p class="gcd-nota">Você escolhe a conta na janela do Google. Pode ser uma conta que não é a deste aparelho.</p>
      </template>

      <template v-else>
        <p class="gcd-conta">
          <i class="fas fa-user"></i>
          Conta conectada: <strong>{{ conta.email || conta.nome }}</strong>
          <template v-if="conta.nome && conta.email"> ({{ conta.nome }})</template>
        </p>

        <div class="gcd-acoes-topo">
          <button class="btn btn-secondary gcd-btn" :disabled="ocupado" @click="atualizarLista">
            <i class="fas fa-rotate" :class="{ 'fa-spin': ocupado }"></i>
            {{ ocupado ? 'Buscando…' : 'Atualizar lista' }}
          </button>
          <button class="btn btn-secondary gcd-btn" :disabled="ocupado" @click="trocarConta">
            <i class="fas fa-right-left"></i> Outra conta
          </button>
          <button class="btn btn-secondary gcd-btn" :disabled="ocupado" @click="desconectar">
            <i class="fas fa-plug-circle-xmark"></i> Desconectar
          </button>
        </div>

        <p v-if="carregado && !copias.length && !erro" class="gcd-msg" role="status">
          Nenhuma cópia do ChocoBete na área oculta dessa conta. Está limpa.
        </p>

        <template v-if="copias.length">
          <p class="gcd-resumo">
            {{ resumo.total }} cópia(s) · {{ formatarBytes(resumo.tamanhoTotal) }} no total
            <template v-if="resumo.principais"> · {{ resumo.principais }} principal</template>
            <template v-if="resumo.historicos"> · {{ resumo.historicos }} versão(ões) anterior(es)</template>
          </p>

          <div class="lista-cartao lista-cartao--sem-margem lista-cartao--compacta">
            <LinhaLista
              v-for="copia in copias" :key="copia.id" variante="cartao" sem-acoes
              :id="'copia-drive-' + copia.id" :titulo="copia.nome"
            >
              <template #icon><span class="ll-avatar gcd-avatar"><i class="fas fa-file-arrow-down"></i></span></template>
              <template #title>{{ copia.nome }}</template>
              <template #sub>
                <span>
                  {{ rotuloTipoCopiaDrive(copia.tipo) }}
                  <template v-if="copia.fixada"> · fixada</template>
                  · {{ copia.modifiedTime ? dataHoraBR(copia.modifiedTime) : 'sem data' }}
                  · {{ formatarBytes(copia.size) }}
                </span>
              </template>
              <template #right>
                <button
                  class="btn btn-danger btn-icon-only gcd-excluir"
                  :disabled="ocupado"
                  :aria-label="`Excluir ${copia.nome}`"
                  title="Excluir esta cópia"
                  @click.stop="excluirUma(copia)"
                >
                  <i class="fas fa-trash"></i>
                </button>
              </template>
            </LinhaLista>
          </div>

          <button class="btn btn-danger gcd-btn" :disabled="ocupado" @click="excluirTodas">
            <i class="fas fa-trash"></i>
            Excluir todas as cópias dessa conta
          </button>
        </template>
      </template>

      <p v-if="erro" class="gcd-msg gcd-msg--erro" role="alert">{{ erro }}</p>
      <p v-else-if="mensagem" class="gcd-msg" role="status">{{ mensagem }}</p>
    </div>
  </details>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { useConfirm } from '../composables/useConfirm.js'
import { useStore } from '../store.js'
import LinhaLista from './ui/LinhaLista.vue'
import { dataHoraBR, formatarBytes } from '../utils.js'
import {
  isGoogleDriveBackupConfigured,
  conectarGerenciadorCopiasDrive,
  listarCopiasDriveGerenciador,
  excluirCopiaDriveGerenciador,
  excluirTodasCopiasDriveGerenciador,
  desconectarGerenciadorCopiasDrive,
} from '../services/googleDriveBackup.js'
import {
  resumoCopiasDrive, rotuloTipoCopiaDrive,
  mensagemExcluirCopiaDrive, mensagemExcluirTodasCopiasDrive,
} from '../modules/copiasDrive.js'

const s = useStore()
const confirmar = useConfirm()

const configurado = isGoogleDriveBackupConfigured()
const conta = ref(null)
const copias = ref([])
const carregado = ref(false)
const ocupado = ref(false)
const erro = ref('')
const mensagem = ref('')

const resumo = computed(() => resumoCopiasDrive(copias.value))

function aoAlternar() {
  // Abrir o cartão não conecta sozinho: conectar é sempre toque explícito.
}

async function conectar() {
  ocupado.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    conta.value = await conectarGerenciadorCopiasDrive()
    await atualizarLista()
  } catch (e) {
    conta.value = null
    erro.value = e?.message || 'Não foi possível conectar nessa conta Google.'
  } finally {
    ocupado.value = false
  }
}

async function atualizarLista() {
  if (!conta.value) return
  ocupado.value = true
  erro.value = ''
  try {
    copias.value = await listarCopiasDriveGerenciador()
    carregado.value = true
  } catch (e) {
    erro.value = e?.message || 'Não foi possível listar as cópias dessa conta.'
  } finally {
    ocupado.value = false
  }
}

async function excluirUma(copia) {
  const ok = await confirmar.ask(
    mensagemExcluirCopiaDrive({ conta: conta.value, copia, tamanhoTxt: formatarBytes(copia.size) }),
    { title: 'Excluir cópia do Drive?', confirmLabel: 'Excluir', cancelLabel: 'Cancelar', type: 'danger', icon: 'fas fa-trash' },
  )
  if (ok !== true) return
  ocupado.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    await excluirCopiaDriveGerenciador(copia.id)
    copias.value = copias.value.filter(c => c.id !== copia.id)
    mensagem.value = `Cópia excluída da conta ${conta.value.email || conta.value.nome}.`
    s.notify?.('Cópia excluída do Drive')
  } catch (e) {
    erro.value = e?.message || 'Não foi possível excluir essa cópia.'
  } finally {
    ocupado.value = false
  }
}

async function excluirTodas() {
  const ok = await confirmar.ask(
    mensagemExcluirTodasCopiasDrive({
      conta: conta.value,
      total: resumo.value.total,
      tamanhoTxt: formatarBytes(resumo.value.tamanhoTotal),
    }),
    { title: 'Excluir todas as cópias?', confirmLabel: 'Excluir todas', cancelLabel: 'Cancelar', type: 'danger', icon: 'fas fa-trash' },
  )
  if (ok !== true) return
  ocupado.value = true
  erro.value = ''
  mensagem.value = ''
  try {
    const { excluidas, falhas } = await excluirTodasCopiasDriveGerenciador(copias.value)
    const idsFalha = new Set(falhas)
    copias.value = copias.value.filter(c => idsFalha.has(c.id))
    if (falhas.length) {
      erro.value = `${excluidas} cópia(s) excluída(s), mas ${falhas.length} não saiu(íram). Tente de novo.`
    } else {
      mensagem.value = `Todas as ${excluidas} cópia(s) foram excluídas da conta ${conta.value.email || conta.value.nome}.`
      s.notify?.('Cópias excluídas do Drive')
    }
  } catch (e) {
    erro.value = e?.message || 'Não foi possível excluir as cópias dessa conta.'
  } finally {
    ocupado.value = false
  }
}

function desconectar() {
  desconectarGerenciadorCopiasDrive()
  conta.value = null
  copias.value = []
  carregado.value = false
  erro.value = ''
  mensagem.value = ''
}

async function trocarConta() {
  desconectar()
  await conectar()
}

// Sair da tela esquece a sessão do gerenciador (token só em memória).
onBeforeUnmount(() => desconectarGerenciadorCopiasDrive())
</script>

<style scoped>
.gcd {
  border: 1px solid var(--border); border-radius: var(--r-md);
  background: var(--surface); overflow: hidden;
}
.gcd-cabeca {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; cursor: pointer; min-height: 44px;
  list-style: none;
}
.gcd-cabeca::-webkit-details-marker { display: none; }
.gcd-tile {
  flex: 0 0 auto; width: 40px; height: 40px; border-radius: var(--r-sm);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--cream); color: var(--brown-mid); font-size: var(--fs-lg);
}
.gcd-cabeca-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.gcd-titulo { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); line-height: 1.3; }
.gcd-sub { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; line-height: 1.4; }
.gcd-contagem {
  min-width: 24px; height: 24px; padding: 0 7px; border-radius: var(--r-full);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--cream); color: var(--brown-mid); font-size: var(--fs-sm); font-weight: 800;
}
.gcd-corpo {
  padding: 0 14px 14px; display: flex; flex-direction: column; gap: 12px;
  border-top: 1px solid var(--border); padding-top: 14px;
}
.gcd-intro, .gcd-nota, .gcd-conta, .gcd-resumo, .gcd-msg {
  margin: 0; font-size: var(--fs-sm); line-height: 1.5;
  color: var(--muted); font-weight: 600;
}
.gcd-conta, .gcd-resumo { color: var(--brown-dark); }
.gcd-msg { color: var(--green); }
.gcd-msg--erro { color: var(--red); }
.gcd-btn { width: 100%; min-height: 48px; white-space: normal; line-height: 1.3; }
.gcd-acoes-topo { display: flex; flex-direction: column; gap: 8px; }
.gcd-avatar { background: var(--cream-deep); color: var(--brown-mid); }
.gcd-excluir { flex: 0 0 auto; margin-left: auto; width: 44px; height: 44px; }
</style>
