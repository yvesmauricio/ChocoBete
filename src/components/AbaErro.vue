<template>
  <div class="aba-erro" role="alert">
    <i class="fas fa-triangle-exclamation"></i>
    <p>Não foi possível abrir esta tela.<br>Isso costuma acontecer logo depois de atualizar o app.</p>
    <button type="button" :disabled="recarregando" @click="recarregar">
      {{ recarregando ? 'Recarregando…' : 'Recarregar o app' }}
    </button>
    <p v-if="falha" class="aba-erro-falha">{{ falha }}<br>Confira a internet e tente de novo. Seus dados não são apagados.</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { recarregarAppForte } from '../services/atualizacaoApp.js'

// O navegador guarda a falha de um import() dinâmico até a página recarregar,
// então "tentar de novo" sem recarregar não resolve. E location.reload() sozinho
// pode devolver a mesma casca antiga do service worker, que pede de novo o
// chunk com hash antigo (já apagado do servidor) e repete o erro — beco sem
// saída. Por isso o botão usa o caminho forte: aplica a versão nova pronta ou
// força a atualização completa (sem apagar dados). Se estiver offline ou o
// servidor não responder, mostra o motivo e para — sem loop de recargas.
const recarregando = ref(false)
const falha = ref('')

async function recarregar() {
  if (recarregando.value) return
  recarregando.value = true
  falha.value = ''
  try {
    await recarregarAppForte() // recarrega a página se der certo
  } catch (err) {
    recarregando.value = false
    falha.value = err?.message || 'Não consegui recarregar agora.'
  }
}
</script>

<style scoped>
.aba-erro {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  padding: 56px 20px; text-align: center; color: var(--brown-dark);
}
.aba-erro i { font-size: var(--fs-5xl); color: var(--amber-ink); }
.aba-erro p { margin: 0; font-size: var(--fs-md); line-height: 1.4; }
.aba-erro button {
  border: none; border-radius: var(--r-sm); padding: 10px 18px; font-weight: 700;
  background: var(--brown-dark); color: var(--cream); cursor: pointer;
}
.aba-erro button:disabled { opacity: .6; cursor: default; }
.aba-erro-falha { color: var(--muted); }
</style>
