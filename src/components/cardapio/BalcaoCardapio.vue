<template>
  <Teleport to="body">
    <div class="cp-fullscreen">
      <div class="cp-fs-topo">
        <div class="cp-fullscreen-barra">
          <!-- Linha 1: voltar + título à esquerda; Compartilhar e Editar à
               direita, iguais nos dois perfis. -->
          <div class="cp-fs-linha">
            <div class="cp-fs-esquerda">
              <BotaoVoltar @voltar="emit('voltar')" />
              <h2 class="cp-fs-titulo">Cardápio</h2>
            </div>
            <div class="cp-fs-acoes">
              <button class="cp-fs-btn cp-fs-btn--compartilhar" :title="vazio ? 'Compartilhar indisponível: cardápio vazio' : 'Compartilhar'" aria-label="Compartilhar" :disabled="gerando || vazio" @click="compartilharAberto = true"><i class="fas" :class="gerando ? 'fa-spinner fa-spin' : 'fa-share-nodes'"></i></button>
              <!-- Modo balcão travado: continua sendo Editar, com cadeado.
                   Segurar 1s destrava e já abre a edição; toque curto só avisa. -->
              <button v-if="!travado" class="cp-fs-btn cp-fs-btn--editar" @click="emit('editar')"><i class="fas fa-pen"></i> Editar</button>
              <button v-else type="button" class="cp-fs-btn cp-fs-btn--editar cp-fs-btn--travado" title="Segure por 1 segundo para editar" aria-label="Editar. Edição travada: segure por 1 segundo para editar."
                @pointerdown.prevent="iniciarDestrave" @pointerup="soltarDestrave" @pointerleave="cancelarDestrave" @pointercancel="cancelarDestrave" @click="avisoDestraveTeclado" @contextmenu.prevent>
                <i class="fas fa-lock"></i> Editar
              </button>
            </div>
          </div>
          <!-- Linha 2: Padrão = Dia a dia, Festa = encomendas, largura total -->
          <div class="cp-fs-switch" role="tablist" aria-label="Escolher cardápio">
            <button v-for="c in pilulasBalcao" :key="c.id" type="button" role="tab" class="cp-fs-switch-btn" :class="{ active: cardapioAtivo === c.id }"
              :aria-selected="cardapioAtivo === c.id" @click="emit('trocar', c.id)">
              <i class="fas" :class="c.icone" aria-hidden="true"></i><span>{{ c.rotulo }}</span>
            </button>
          </div>
          <Teleport to="body"><div v-if="compartilharAberto" class="cp-fs-folha-ov" @click.self="compartilharAberto = false">
            <div class="cp-fs-folha" role="dialog" aria-label="Enviar pro cliente">
              <div class="cp-fs-folha-tit">Enviar pro cliente</div>
              <button class="cp-fs-folha-op" @click="enviar">
                <span class="cp-fs-folha-ico"><i class="fas fa-paper-plane"></i></span>
                <span class="cp-fs-folha-txt"><strong>Enviar ao cliente</strong><small>{{ publicacaoDisponivel ? 'Atualiza o cardápio e abre o WhatsApp' : 'Gera o cardápio e abre o WhatsApp' }}</small></span>
              </button>
              <button class="cp-fs-folha-op" @click="abrirOnline">
                <span class="cp-fs-folha-ico"><i class="fas fa-arrow-up-right-from-square"></i></span>
                <span class="cp-fs-folha-txt"><strong>Abrir cardápio online</strong><small>Mostra o link que o cliente recebe</small></span>
              </button>
              <button v-if="publicacaoDisponivel" class="cp-fs-folha-op" :disabled="publicando" @click="atualizarLink">
                <span class="cp-fs-folha-ico"><i class="fas" :class="publicando ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'"></i></span>
                <span class="cp-fs-folha-txt"><strong>Atualizar link</strong><small>Publica as mudanças sem enviar a ninguém</small></span>
              </button>
              <button class="cp-fs-folha-fechar" @click="compartilharAberto = false">Cancelar</button>
            </div>
          </div></Teleport>
        </div>
      </div>
      <!-- Cardápio sem item ativo: estado vazio na moldura (aviso + ação do
           pai) em vez da página em branco do cliente; Compartilhar fica
           desabilitado acima, com o motivo neste texto. -->
      <div v-if="vazio" class="cp-fs-vazio">
        <EstadoVazio variante="destaque" icone="fas fa-utensils"
          titulo="Nenhuma receita no cardápio ainda" :texto="textoVazio">
          <button v-if="rotuloAcaoVazia" type="button" class="cp-fs-vazio-btn" @click="emit('acao-vazio')">{{ rotuloAcaoVazia }}</button>
        </EstadoVazio>
      </div>
      <iframe v-else class="cp-fullscreen-iframe" :key="`${recarga}-${html}`" :srcdoc="html"></iframe>
    </div>
  </Teleport>
</template>

<script setup>
// Balcão: cardápio em tela cheia (mostrar pro cliente / novo pedido).
// Componente de apresentação: recebe tudo por props e emite as ações —
// quem decide origem/retorno, publicação e navegação é o pai
// (TabCardapio). Não lê aba ativa nem perfil de montagem.
import { ref, computed, onUnmounted } from 'vue'
import BotaoVoltar from '../BotaoVoltar.vue'
import EstadoVazio from '../ui/EstadoVazio.vue'
import { CARDAPIOS } from '../../composables/useCardapio.js'
import { useVoltarAndroid } from '../../composables/useVoltarAndroid.js'
import { useStore } from '../../store.js'

defineProps({
  cardapioAtivo: { type: String, default: 'festa' }, // 'festa' | 'diaadia'
  html: { type: String, default: '' }, // cardápio interativo (iframe); custo nunca vai pro cliente
  travado: { type: Boolean, default: false }, // modo balcão: Editar com cadeado, segurar 1s
  gerando: { type: Boolean, default: false }, // gerando o envio ao cliente
  publicacaoDisponivel: { type: Boolean, default: false },
  publicando: { type: Boolean, default: false }, // atualizando o link
  vazio: { type: Boolean, default: false }, // nenhum item ativo neste cardápio
  textoVazio: { type: String, default: '' }, // motivo + próximo passo (o pai sabe o perfil)
  rotuloAcaoVazia: { type: String, default: '' }, // '' = sem botão (ex.: Bete pede ao Admin)
})
const emit = defineEmits(['voltar', 'editar', 'trocar', 'enviar', 'abrir-online', 'atualizar-link', 'acao-vazio'])

const s = useStore() // só o aviso (toast) do toque curto na trava

// Pílulas do seletor da tela cheia: "Padrão" (Dia a dia) primeiro, depois "Festa".
const pilulasBalcao = computed(() => {
  const rotulos = { diaadia: 'Padrão', festa: 'Festa' }
  return [...CARDAPIOS]
    .sort((a, b) => (a.id === 'diaadia' ? -1 : 0) - (b.id === 'diaadia' ? -1 : 0))
    .map(c => ({ ...c, rotulo: rotulos[c.id] || c.label }))
})

// Folha de opções do botão "Enviar pro cliente". Enviar/abrir fecham a
// folha antes de emitir; atualizar o link só fecha quando o pai termina
// de publicar (a folha fica aberta mostrando o andamento) — por isso o
// pai recebe a função de fechar junto do evento.
const compartilharAberto = ref(false)
useVoltarAndroid(compartilharAberto, () => { compartilharAberto.value = false })
function enviar() { compartilharAberto.value = false; emit('enviar') }
function abrirOnline() { compartilharAberto.value = false; emit('abrir-online') }
function atualizarLink() { emit('atualizar-link', () => { compartilharAberto.value = false }) }

// Trava do balcão: segurar o Editar por 1s destrava e já abre a edição;
// toque curto só mostra o aviso, sem destravar. A trava em si é do pai
// (prop travado continua ligada ao voltar da edição: pra editar de novo,
// segurar 1s outra vez).
let timerDestrave = null
let destravePeloToque = false // pointerup/click do mesmo toque não avisam de novo
function iniciarDestrave() {
  cancelarDestrave()
  destravePeloToque = true
  timerDestrave = setTimeout(() => {
    timerDestrave = null
    emit('editar')
  }, 1000)
}
function cancelarDestrave() { clearTimeout(timerDestrave); timerDestrave = null }
// Soltou antes de 1s: não destrava, só ensina o gesto.
function soltarDestrave() {
  if (!timerDestrave) return // já destravou (edição aberta) — nada a avisar
  cancelarDestrave()
  s.notify?.('Segure 1s para editar', 'warning')
}
// Enter/Espaço no botão travado (sem pointer): mesmo aviso do toque curto.
function avisoDestraveTeclado() {
  if (destravePeloToque) { destravePeloToque = false; return }
  s.notify?.('Segure 1s para editar', 'warning')
}

// Recuperação da tela cheia após um tempo em segundo plano: no celular, o
// navegador às vezes libera a memória do <iframe> e ele fica em branco
// até algo forçar a recriação do elemento. Este contador força a mesma
// recriação sempre que o app volta a ficar visível (o componente só
// existe com a tela cheia aberta). Sem precisar trocar de perfil.
const recarga = ref(0)
function aoVoltarVisivel() {
  if (document.visibilityState === 'visible') recarga.value++
}
document.addEventListener('visibilitychange', aoVoltarVisivel)
onUnmounted(() => {
  document.removeEventListener('visibilitychange', aoVoltarVisivel)
  clearTimeout(timerDestrave)
})
</script>

<style scoped src="./folha-opcoes-cardapio.css"></style>
<style scoped>
/* ── Tela cheia ──
   Usa as variáveis do design system do app — o cardápio interativo
   (CSS_PEDIDO) agora usa essa mesma paleta, então a moldura já bate com o
   conteúdo do iframe desde o primeiro carregamento. */
.cp-fullscreen { position: fixed; inset: 0; z-index: 2000; background: var(--bg); display: flex; flex-direction: column; }
.cp-fullscreen-barra {
  display: flex; flex-direction: column; gap: 8px;
  padding: max(10px, env(safe-area-inset-top)) 12px 10px; background: var(--surface);
  border-bottom: 1px solid var(--border);
}
.cp-fs-linha { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cp-fs-esquerda { display: flex; align-items: center; gap: 4px; min-width: 0; }
.cp-fs-acoes { display: flex; align-items: center; gap: 8px; flex-shrink: 0; margin-left: auto; }
.cp-fs-btn {
  width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--gold-dark); font-size: var(--fs-md);
  flex-shrink: 0;
}
.cp-fs-btn--editar {
  width: auto; min-width: 44px; height: 44px; border-radius: var(--r-full); padding: 0 14px; gap: 6px;
  font-size: var(--fs-sm); font-weight: 700; white-space: nowrap;
}
.cp-fs-btn:disabled { opacity: .5; }
.cp-fs-topo { position: relative; z-index: 3; flex-shrink: 0; background: var(--surface); }

.cp-fs-switch {
  position: relative; display: flex; gap: 2px; width: 100%;
  background: var(--gold-bg); border: 1px solid var(--gold-light); border-radius: var(--r-full); padding: 3px;
}
.cp-fs-switch-btn {
  position: relative; z-index: 1; flex: 1 1 0; min-width: 0; height: 44px; padding: 0 11px; border: none; border-radius: var(--r-full); background: transparent;
  color: var(--gold-dark); font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; display: flex; align-items: center; justify-content: center; gap: 6px;
  transition: background var(--t), color var(--t);
}
.cp-fs-switch-btn i { font-size: var(--fs-xs); }
.cp-fs-switch-btn.active { background: var(--ink); color: var(--surface); }
.cp-fs-btn--travado { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.cp-fullscreen-iframe { flex: 1; width: 100%; border: none; background: var(--bg); }
.cp-fs-vazio { flex: 1; display: flex; align-items: center; justify-content: center; padding: 16px; background: var(--bg); }
.cp-fs-vazio-btn {
  margin-top: 14px; min-height: 44px; padding: 0 18px; border: none; border-radius: var(--r-full);
  background: var(--accent); color: var(--surface); font: 700 var(--fs-md) var(--font); cursor: pointer;
}
.cp-fs-vazio-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }

/* Título "Cardápio" na barra da Tela cheia: mesma fonte/tamanho do
   título padrão das telas (.tab-title), nos dois perfis. */
.cp-fs-titulo {
  font: var(--titulo-peso) var(--titulo-tamanho)/var(--titulo-linha) var(--titulo-fonte); letter-spacing: -.02em; color: var(--ink);
  margin: 0; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none;
}

</style>
