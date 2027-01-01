<template>
  <details class="ssp" @toggle="aoAbrir">
    <summary>
      <i class="fas fa-server ssp-icone"></i>
      <span>Servidor: sincronização principal</span>
      <span v-if="estado.conflitos" class="ssp-contagem">{{ estado.conflitos }}</span>
    </summary>
    <div class="ssp-corpo">
      <p>
        O servidor é a fonte da verdade e a proteção principal dos dados.
        O Google Drive é só cópia manual: nada sincroniza por ele.
      </p>

      <template v-if="!estado.logado">
        <label class="ssp-campo">
          <span>E-mail</span>
          <input v-model.trim="email" type="email" autocomplete="username" inputmode="email" />
        </label>
        <label class="ssp-campo">
          <span>Senha</span>
          <input v-model="senha" type="password" autocomplete="current-password" />
        </label>
        <button class="btn btn-primary ssp-btn" :disabled="ocupado || !email || !senha" @click="entrar">
          <i class="fas fa-right-to-bracket"></i> Entrar e ligar o servidor
        </button>

        <!-- Bootstrap temporário: só em Ajustes (Admin), nunca na folha da Bete.
             O ADMIN_TOKEN fica só na memória desta tela e some ao fechar o cartão. -->
        <details v-if="permitirCriarUsuarios" class="ssp-criar">
          <summary>Primeira vez? Criar os usuários</summary>
          <div class="ssp-criar-corpo">
            <p>
              Crie primeiro o <strong>Admin</strong> (você) e depois o
              <strong>Vendedor</strong> (Bete), um de cada vez. O token de
              administrador não é salvo no aparelho nem no backup — ele só
              autoriza esta criação e some ao fechar este cartão.
            </p>
            <label class="ssp-campo">
              <span>Token de administrador (ADMIN_TOKEN)</span>
              <input v-model="adminToken" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" />
            </label>
            <label class="ssp-campo">
              <span>Nome</span>
              <input v-model.trim="nomeNovo" type="text" autocomplete="name" placeholder="Ex.: Yves" />
            </label>
            <label class="ssp-campo">
              <span>E-mail do usuário</span>
              <input v-model.trim="emailNovo" type="email" autocomplete="off" inputmode="email" autocapitalize="none" spellcheck="false" />
            </label>
            <label class="ssp-campo">
              <span>Senha do usuário (mínimo 8 caracteres)</span>
              <input v-model="senhaNova" type="password" autocomplete="new-password" />
            </label>
            <label class="ssp-campo">
              <span>Tipo de usuário</span>
              <select v-model="papelNovo">
                <option value="admin">Admin — acesso completo</option>
                <option value="vendedor">Vendedor — Caderneta e encomendas</option>
              </select>
            </label>
            <button class="btn btn-secondary ssp-btn" :disabled="ocupado || !podeCriar" @click="criarUsuario">
              <i class="fas fa-user-plus"></i> Criar usuário
            </button>
            <p v-if="mensagemCriacao" class="ssp-msg" :class="{ 'ssp-msg--erro': erroCriacao }" role="status">
              {{ mensagemCriacao }}
            </p>
          </div>
        </details>
      </template>

      <template v-else>
        <p class="ssp-status">
          <strong>{{ estado.papel === 'admin' ? 'Admin' : 'Vendedor' }}</strong>
          <span v-if="estado.email"> · {{ estado.email }}</span><br />
          {{ estado.pendentes }} operação(ões) na fila
          <span v-if="estado.conflitos"> · {{ estado.conflitos }} conflito(s) para decidir{{ estado.papel === 'admin' ? ' em “Conflitos para decidir”, logo abaixo' : ' pelo Admin' }}</span>
          <span v-if="estado.ultimoSyncEm"><br />Última sincronização: {{ dataHora(estado.ultimoSyncEm) }}</span>
        </p>
        <div class="ssp-acoes">
          <button class="btn btn-primary" :disabled="ocupado" @click="sincronizar">
            <i class="fas fa-rotate" :class="{ 'fa-spin': ocupado }"></i> Sincronizar agora
          </button>
          <button class="btn btn-secondary" :disabled="ocupado" @click="desligar">
            Desligar servidor neste aparelho
          </button>
        </div>

        <!-- Restauração principal: snapshot do servidor por cima deste
             aparelho. Arquivo/Drive são recuperação manual, não o caminho. -->
        <details class="ssp-criar">
          <summary>Aparelho bagunçado? Restaurar pelo servidor</summary>
          <div class="ssp-criar-corpo">
            <p>
              <strong>Restaurar pelo servidor</strong> baixa os dados oficiais
              e faz este aparelho valer exatamente o servidor. Use se este
              aparelho restaurou backup velho ou está divergindo. A fila
              precisa estar zerada (sincronize antes) e uma cópia de
              segurança do estado atual fica guardada neste aparelho.
            </p>
            <button class="btn btn-secondary ssp-btn" :disabled="ocupado" @click="restaurarServidor">
              <i class="fas fa-cloud-arrow-down"></i> Restaurar pelo servidor
            </button>
          </div>
        </details>

        <!-- Recuperação: só Admin, só em Ajustes (nunca na folha da Bete).
             Para quando uma versão errada subiu pro servidor e este
             aparelho é o que tem os dados certos. -->
        <details v-if="permitirCriarUsuarios && estado.papel === 'admin'" class="ssp-criar">
          <summary>Subiu uma versão errada? Restabelecer o servidor</summary>
          <div class="ssp-criar-corpo">
            <p>
              <strong>Restabelecer servidor a partir deste aparelho</strong> faz o
              servidor passar a valer exatamente o que está aqui — use só se
              este aparelho tem os dados certos e uma versão errada subiu de
              outro. Nada é apagado sem registro: fica gravado no histórico
              do servidor, o que não existe aqui é marcado como apagado lá,
              e os outros aparelhos recebem a correção no próximo sync.
              Antes, sincronize e deixe a fila zerada.
            </p>
            <button class="btn btn-secondary ssp-btn" :disabled="ocupado" @click="restabelecer">
              <i class="fas fa-cloud-arrow-up"></i> Restabelecer servidor a partir deste aparelho
            </button>
          </div>
        </details>
      </template>

      <p v-if="mensagem" class="ssp-msg" :class="{ 'ssp-msg--erro': erro }">{{ mensagem }}</p>
    </div>
  </details>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  loginSyncServidor, desligarPilotoSync, criarUsuarioPiloto,
  restabelecerServidorAPartirDesteAparelho, resumoRestabelecerServidor,
  restaurarSnapshotServidor,
} from '../services/syncServidor.js'
import { useStore } from '../store.js'
import { exportarDados } from '../db.js'
import { salvarSnapshot } from '../services/safetyBackup.js'
import { useConfirm } from '../composables/useConfirm.js'

const confirmar = useConfirm()
const s = useStore()

// Criar usuário pede o ADMIN_TOKEN: só aparece onde o pai permite
// (Ajustes do Admin). Na folha "Este aparelho" da Bete, nunca.
defineProps({ permitirCriarUsuarios: { type: Boolean, default: false } })

// Sem cópia local: o cartão lê a fonte única da store. Sync automático
// (internet voltou, timer, outra tela) zerando a fila atualiza este
// cartão aberto na hora — antes ele só relia ao abrir/sincronizar na
// mão e seguia mostrando "1 operação na fila" com a fila já zerada.
const estado = computed(() =>
  s.estadoServidor || { piloto: false, logado: false, pendentes: 0, conflitos: 0 })
const email = ref('')
const senha = ref('')
const ocupado = ref(false)
const mensagem = ref('')
const erro = ref(false)

// Formulário de criação: tudo só em memória, nada gravado no aparelho.
const adminToken = ref('')
const nomeNovo = ref('')
const emailNovo = ref('')
const senhaNova = ref('')
const papelNovo = ref('admin')
const mensagemCriacao = ref('')
const erroCriacao = ref(false)
const podeCriar = computed(() =>
  !!adminToken.value && !!nomeNovo.value &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNovo.value) &&
  senhaNova.value.length >= 8)

async function recarregar() {
  await s.atualizarEstadoServidor()
}
onMounted(recarregar)
function aoAbrir(e) {
  if (e.target.open) {
    recarregar()
  } else {
    // Fechou o cartão: token e senhas somem da memória da tela.
    adminToken.value = ''
    senha.value = ''
    senhaNova.value = ''
  }
}
async function criarUsuario() {
  ocupado.value = true
  mensagemCriacao.value = ''
  erroCriacao.value = false
  try {
    const usuario = await criarUsuarioPiloto({
      adminToken: adminToken.value,
      nome: nomeNovo.value,
      email: emailNovo.value,
      senha: senhaNova.value,
      papel: papelNovo.value,
    })
    const tipo = usuario.papel === 'admin' ? 'Admin' : 'Vendedor'
    mensagemCriacao.value = usuario.papel === 'admin'
      ? `Usuário ${tipo} criado (${usuario.email}). Agora crie o Vendedor aqui embaixo, ou entre com ele no formulário acima.`
      : `Usuário ${tipo} criado (${usuario.email}). No aparelho da Bete, ela entra com esse e-mail e senha.`
    if (usuario.papel === 'admin') email.value = usuario.email
    // Prepara o próximo cadastro (o outro papel), sem guardar a senha.
    senhaNova.value = ''
    nomeNovo.value = ''
    emailNovo.value = ''
    papelNovo.value = usuario.papel === 'admin' ? 'vendedor' : 'admin'
  } catch (e) {
    erroCriacao.value = true
    mensagemCriacao.value =
      e.status === 409 ? 'Já existe usuário com este e-mail. Se foi você que criou, é só entrar com ele no formulário acima — não precisa criar de novo.'
      : e.status === 401 ? 'O token de administrador não confere. Confira se colou o ADMIN_TOKEN inteiro, sem espaços no começo ou no fim.'
      : e.status === 404 ? 'O servidor ainda não ligou o login novo: confira se LOGIN_NOVO=1 está nas variáveis do Pages e se houve redeploy depois.'
      : e.status === 422 ? (e.message || 'Confira nome, e-mail e senha (mínimo 8 caracteres).')
      : 'Não foi possível falar com o servidor. Confira a internet e tente de novo — nada foi criado pela metade.'
  } finally {
    ocupado.value = false
  }
}
function dataHora(iso) {
  const d = new Date(iso)
  return Number.isNaN(d) ? '' : d.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}
async function entrar() {
  ocupado.value = true
  mensagem.value = ''
  erro.value = false
  try {
    await loginSyncServidor(email.value, senha.value)
    senha.value = ''
    await recarregar()
    const r = await s.syncImediato()
    if (r && typeof r === 'object' && !r.ignorado) {
      mensagem.value = r.baselinePendente
        ? 'Servidor ligado. Aguardando o Admin enviar os dados iniciais.'
        : 'Servidor ligado e sincronizado.'
    } else {
      erro.value = true
      mensagem.value = 'Servidor ligado, mas a primeira sincronização não completou. A fila continua guardada neste aparelho; tente Sincronizar agora.'
    }
  } catch (e) {
    erro.value = true
    mensagem.value = e.status === 404
      ? 'O servidor ainda não ligou o login/sync (flags LOGIN_NOVO e SYNC_NOVO desligadas).'
      : (e.message || 'Não foi possível entrar.')
  } finally {
    ocupado.value = false
    await recarregar()
  }
}
async function sincronizar() {
  ocupado.value = true
  mensagem.value = ''
  erro.value = false
  try {
    const r = await s.syncImediato()
    if (!r || typeof r !== 'object' || r.ignorado) {
      throw new Error(r === 'offline'
        ? 'Sem internet neste aparelho. A fila continua guardada e sobe sozinha quando a rede voltar.'
        : 'Falha ao sincronizar. A fila continua guardada neste aparelho.')
    }
    mensagem.value = r.baselinePendente
      ? 'Aguardando o Admin enviar o snapshot inicial.'
      : `Sincronizado: ${r.confirmadas} enviada(s), ${r.recebidos} recebida(s)` +
        (r.conflitos ? `, ${r.conflitos} conflito(s) para decidir.` : '.')
  } catch (e) {
    erro.value = true
    mensagem.value = e.message || 'Falha ao sincronizar. A fila continua guardada neste aparelho.'
  } finally {
    ocupado.value = false
    await recarregar()
  }
}
async function restaurarServidor() {
  const ok = await confirmar.ask(
    'Este aparelho vai passar a valer exatamente os dados do servidor.\n\n' +
    '• Registro que só existe aqui (backup velho, importação errada) sai da tela.\n' +
    '• A fila precisa estar zerada: sincronize antes, senão venda offline seria apagada.\n' +
    '• Uma cópia de segurança do estado atual fica guardada neste aparelho.',
    {
      title: 'Restaurar pelo servidor',
      confirmLabel: 'Restaurar pelo servidor',
      cancelLabel: 'Cancelar',
      type: 'warning',
      icon: 'fas fa-cloud-arrow-down',
    }
  )
  if (!ok) return
  ocupado.value = true
  mensagem.value = ''
  erro.value = false
  try {
    const r = await restaurarSnapshotServidor({
      antesDeAplicar: async () => {
        const dados = await exportarDados()
        const vazio = Object.entries(dados).every(([nome, linhas]) => nome === 'config' || !linhas.length)
        return vazio || Boolean(await salvarSnapshot(dados, 'antes de restaurar pelo servidor'))
      },
    })
    mensagem.value =
      `Restaurado pelo servidor: ${r.registros} registro(s) oficial(is)` +
      (r.removidos ? `, ${r.removidos} registro(s) só deste aparelho removido(s).` : '.')
  } catch (e) {
    erro.value = true
    mensagem.value = e.message || 'Não foi possível restaurar pelo servidor.'
  } finally {
    ocupado.value = false
    await recarregar()
  }
}
async function restabelecer() {
  let numeros = ''
  try {
    const r = await resumoRestabelecerServidor()
    numeros =
      `Neste aparelho agora: ${r.clientes} cliente(s), ${r.fiados} lançamento(s) de fiado, ` +
      `${r.financeiro} lançamento(s) financeiro(s), ${r.lojas} loja(s) — ${r.registros} registro(s) no total.\n\n`
  } catch { /* sem números, a confirmação segue com o aviso */ }
  const ok = await confirmar.ask(
    'O servidor vai passar a valer exatamente os dados DESTE aparelho.\n\n' +
    numeros +
    '• Use só se este aparelho tem os dados certos e uma versão errada subiu de outro aparelho.\n' +
    '• Nada é apagado sem registro: a correção fica no histórico do servidor e o que não existe aqui é marcado como apagado lá.\n' +
    '• Os outros aparelhos recebem a correção no próximo sync — peça pra sincronizarem antes de lançar venda nova.\n\n' +
    'A fila deste aparelho precisa estar zerada. Continuar?',
    {
      title: 'Restabelecer servidor a partir deste aparelho',
      confirmLabel: 'Restabelecer servidor',
      cancelLabel: 'Cancelar',
      type: 'danger',
      icon: 'fas fa-cloud-arrow-up',
    }
  )
  if (!ok) return
  ocupado.value = true
  mensagem.value = ''
  erro.value = false
  try {
    const r = await restabelecerServidorAPartirDesteAparelho()
    mensagem.value =
      `Servidor restabelecido a partir deste aparelho: ${r.gravados} registro(s) gravado(s)` +
      (r.apagados ? `, ${r.apagados} marcado(s) como apagado(s) no servidor.` : '.') +
      ' Agora sincronize os outros aparelhos.'
  } catch (e) {
    erro.value = true
    mensagem.value = e.message || 'Não foi possível restabelecer o servidor.'
  } finally {
    ocupado.value = false
    await recarregar()
  }
}
async function desligar() {
  ocupado.value = true
  try {
    await desligarPilotoSync()
    mensagem.value = 'Servidor desligado neste aparelho. Os dados daqui param de sincronizar; a fila continua guardada.'
    erro.value = false
  } finally {
    ocupado.value = false
    await recarregar()
  }
}
</script>

<style scoped>
.ssp { border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.ssp summary {
  display: flex; align-items: center; gap: 10px; min-height: 52px;
  padding: 10px 14px; cursor: pointer; font-weight: 800; color: var(--brown-dark);
  list-style: none;
}
.ssp summary::-webkit-details-marker { display: none; }
.ssp summary span:nth-child(2) { flex: 1; }
.ssp-icone { color: var(--brown-mid); }
.ssp-contagem {
  min-width: 24px; height: 24px; padding: 0 7px; border-radius: var(--r-full);
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--red-bg); color: var(--red); font-size: var(--fs-sm); font-weight: 800;
}
.ssp-corpo { padding: 0 14px 14px; display: flex; flex-direction: column; gap: 10px; }
.ssp-corpo p { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); font-weight: 600; }
.ssp-campo { display: flex; flex-direction: column; gap: 5px; font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark); }
.ssp-campo input, .ssp-campo select {
  min-height: 48px; padding: 10px 12px; border: 1px solid var(--border);
  border-radius: var(--r-sm); background: var(--bg); color: var(--ink);
  font: inherit; font-weight: 600; width: 100%; box-sizing: border-box;
}
.ssp-criar { border-top: 1px dashed var(--border); padding-top: 10px; }
.ssp-criar summary {
  min-height: 44px; display: flex; align-items: center;
  font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark);
  cursor: pointer;
}
.ssp-criar-corpo { display: flex; flex-direction: column; gap: 10px; padding-top: 6px; }
.ssp-btn { width: 100%; min-height: 48px; }
.ssp-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.ssp-acoes .btn { flex: 1 1 140px; min-height: 48px; }
.ssp-status { color: var(--brown-dark) !important; }
.ssp-msg { color: var(--green) !important; }
.ssp-msg--erro { color: var(--red) !important; }
</style>
