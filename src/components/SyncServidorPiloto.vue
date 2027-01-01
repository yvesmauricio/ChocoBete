<template>
  <details class="ssp" @toggle="aoAbrir">
    <summary>
      <i class="fas fa-server ssp-icone"></i>
      <span>Piloto: sincronização pelo servidor</span>
      <span v-if="estado.conflitos" class="ssp-contagem">{{ estado.conflitos }}</span>
    </summary>
    <div class="ssp-corpo">
      <p>
        Teste do servidor como fonte da verdade, em paralelo ao Drive.
        Nada muda no uso normal enquanto o piloto estiver desligado.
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
          <i class="fas fa-right-to-bracket"></i> Entrar e ligar o piloto
        </button>
      </template>

      <template v-else>
        <p class="ssp-status">
          <strong>{{ estado.papel === 'admin' ? 'Admin' : 'Vendedor' }}</strong>
          <span v-if="estado.email"> · {{ estado.email }}</span><br />
          {{ estado.pendentes }} operação(ões) na fila
          <span v-if="estado.conflitos"> · {{ estado.conflitos }} conflito(s) para decidir</span>
          <span v-if="estado.ultimoSyncEm"><br />Última sincronização: {{ dataHora(estado.ultimoSyncEm) }}</span>
        </p>
        <div class="ssp-acoes">
          <button class="btn btn-primary" :disabled="ocupado" @click="sincronizar">
            <i class="fas fa-rotate" :class="{ 'fa-spin': ocupado }"></i> Sincronizar agora
          </button>
          <button class="btn btn-secondary" :disabled="ocupado" @click="desligar">
            Desligar piloto
          </button>
        </div>
      </template>

      <p v-if="mensagem" class="ssp-msg" :class="{ 'ssp-msg--erro': erro }">{{ mensagem }}</p>
    </div>
  </details>
</template>

<script setup>
import { ref } from 'vue'
import {
  estadoPilotoSync, loginSyncServidor, desligarPilotoSync,
  sincronizarServidorSePiloto,
} from '../services/syncServidor.js'

const estado = ref({ piloto: false, logado: false, pendentes: 0, conflitos: 0 })
const email = ref('')
const senha = ref('')
const ocupado = ref(false)
const mensagem = ref('')
const erro = ref(false)

async function recarregar() {
  estado.value = await estadoPilotoSync()
}
function aoAbrir(e) {
  if (e.target.open) recarregar()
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
    const r = await sincronizarServidorSePiloto()
    mensagem.value = r.baselinePendente
      ? 'Piloto ligado. Aguardando o Admin enviar o snapshot inicial.'
      : 'Piloto ligado e sincronizado.'
  } catch (e) {
    erro.value = true
    mensagem.value = e.status === 404
      ? 'O servidor ainda não ligou o piloto (flags desligadas).'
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
    const r = await sincronizarServidorSePiloto()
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
async function desligar() {
  ocupado.value = true
  try {
    await desligarPilotoSync()
    mensagem.value = 'Piloto desligado neste aparelho. O Drive continua como antes.'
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
.ssp-campo input {
  min-height: 48px; padding: 10px 12px; border: 1px solid var(--border);
  border-radius: var(--r-sm); background: var(--bg); color: var(--ink);
  font: inherit; font-weight: 600;
}
.ssp-btn { width: 100%; min-height: 48px; }
.ssp-acoes { display: flex; flex-wrap: wrap; gap: 8px; }
.ssp-acoes .btn { flex: 1 1 140px; min-height: 48px; }
.ssp-status { color: var(--brown-dark) !important; }
.ssp-msg { color: var(--green) !important; }
.ssp-msg--erro { color: var(--red) !important; }
</style>
