<template>
  <Teleport to="body">
    <!-- Quando o campo do número está aberto a folha sobe pro topo: assim o teclado do celular não cobre o botão. -->
    <div class="ecs-ov" :class="{ 'ecs-ov--topo': numeroAberto }" @click.self="emit('close')">
      <div class="ecs-sheet" role="dialog" aria-modal="true" aria-labelledby="ecs-titulo">
        <div class="ecs-alca" aria-hidden="true"></div>

        <header class="ecs-cab">
          <div>
            <h3 id="ecs-titulo" class="ecs-titulo">Enviar cardápio</h3>
            <p class="ecs-sub">{{ motivoVazio ? 'Ainda não dá para enviar' : 'Pronto para mandar na hora' }}</p>
          </div>
          <button type="button" class="ecs-x" aria-label="Fechar" @click="emit('close')"><i class="fas fa-xmark"></i></button>
        </header>

        <!-- ── Zerado/sem publicação: aviso com o motivo e a ação, em vez de
             prévia e botões desabilitados sem explicação ── -->
        <div v-if="motivoVazio" class="ecs-vazio" role="status">
          <i class="fas fa-utensils" aria-hidden="true"></i>
          <strong>{{ itensAtivos === 0 ? 'Nenhuma receita no cardápio ainda' : 'Cardápio ainda não publicado' }}</strong>
          <p>{{ motivoVazio }}</p>
          <button type="button" class="ecs-vazio-btn" @click="emit('abrir-cardapio')">Ver o cardápio</button>
        </div>

        <!-- ── Prévia: é exatamente o que o cliente vai receber ── -->
        <div v-else-if="!mostrandoQr" class="ecs-previa" aria-label="Prévia da mensagem">
          <div class="ecs-balao">
            <p class="ecs-balao-txt">{{ textoMensagem }}</p>
            <div class="ecs-cartao">
              <span class="ecs-cartao-ico"><i class="fas fa-utensils"></i></span>
              <span class="ecs-cartao-txt">
                <strong>Cardápio {{ nomeLoja }}</strong>
                <small>{{ linkCurto }}</small>
              </span>
            </div>
          </div>
        </div>

        <!-- ── Modo QR: cliente na frente, é só apontar a câmera ── -->
        <div v-if="mostrandoQr" class="ecs-qr">
          <div class="ecs-qr-caixa" v-html="qrSvg"></div>
          <p class="ecs-qr-dica"><i class="fas fa-camera"></i> Peça para o cliente apontar a câmera do celular</p>
          <button type="button" class="ecs-sec ecs-sec--largo" @click="mostrandoQr = false">
            <i class="fas fa-arrow-left"></i> Voltar
          </button>
        </div>

        <template v-else>
          <!-- Ação principal: um toque -->
          <button type="button" class="ecs-zap" :class="{ 'ecs-zap--ok': enviou }" :disabled="bloqueado" @click="enviarWhatsapp">
            <i class="fab fa-whatsapp"></i>
            <span>{{ textoBotao }}</span>
          </button>

          <!-- Número é opcional: por padrão o WhatsApp deixa escolher a conversa -->
          <button v-if="!numeroAberto && !motivoVazio" type="button" class="ecs-texto-btn" @click="abrirNumero">
            <i class="fas fa-user-plus"></i> Já tenho o número do cliente
          </button>
          <div v-else class="ecs-numero">
            <label class="ecs-numero-lbl" for="ecs-tel">WhatsApp do cliente</label>
            <div class="ecs-numero-linha">
              <input
                id="ecs-tel" ref="campoTel" class="ecs-input" type="tel" inputmode="numeric" autocomplete="off"
                placeholder="(21) 9 9999-9999" :value="telefone" @input="e => telefone = maskTelefone(e.target.value)"
                @keyup.enter="enviarWhatsapp"
              >
              <button v-if="podeAgenda" type="button" class="ecs-agenda" title="Escolher da agenda" aria-label="Escolher da agenda" @click="escolherDaAgenda">
                <i class="fas fa-address-book"></i>
              </button>
            </div>
            <p class="ecs-numero-dica">{{ nomeCliente ? `Para ${nomeCliente}.` : 'Deixe em branco para escolher a conversa no WhatsApp.' }}</p>
          </div>

          <!-- Outras formas, todas a um toque -->
          <div class="ecs-outros">
            <button type="button" class="ecs-sec" :class="{ 'ecs-sec--ok': copiado }" :disabled="bloqueado" @click="copiarLink">
              <i class="fas" :class="copiado ? 'fa-check' : 'fa-copy'"></i>
              <span>{{ copiado ? 'Copiado!' : 'Copiar link' }}</span>
            </button>
            <button type="button" class="ecs-sec" :disabled="bloqueado || !qrSvg" @click="mostrandoQr = true">
              <i class="fas fa-qrcode"></i><span>Mostrar QR</span>
            </button>
            <button v-if="podeCompartilhar" type="button" class="ecs-sec" :disabled="bloqueado" @click="outrosApps">
              <i class="fas fa-share-nodes"></i><span>Outros apps</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import { maskTelefone } from '../utils.js'
import { gerarQrSvg } from '../services/qrCodeService.js'
import { urlWhatsapp } from '../services/contatoService.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { useStore } from '../store.js'
import { CARDAPIOS, carregarConfigCardapio, montarItensCardapio } from '../composables/useCardapio.js'

const props = defineProps({
  link: { type: String, default: '' },      // sempre o link geral (/pedido): o cliente escolhe Dia a dia ou Festa; '' = sem publicação própria
  nomeLoja: { type: String, default: 'da loja' },
})
const emit = defineEmits(['close', 'abrir-cardapio'])

const s = useStore()

// Cardápio zerado não se envia: conta os itens ativos (com preço) dos dois
// cardápios. null = ainda conferindo (botões esperam, sem piscar habilitado).
const itensAtivos = ref(null)
onMounted(async () => {
  try {
    const configs = await Promise.all(CARDAPIOS.map(c => carregarConfigCardapio(c.id)))
    itensAtivos.value = configs.reduce(
      (total, cfg, i) => total + montarItensCardapio(s.receitas, cfg, { cardapioId: CARDAPIOS[i].id }).length, 0)
  } catch {
    itensAtivos.value = 0
  }
})
const motivoVazio = computed(() => {
  if (itensAtivos.value === null) return ''
  if (itensAtivos.value === 0) return 'Nenhum item ativo com preço nos cardápios. Peça ao Admin para cadastrar as receitas, ativar os itens e publicar antes de enviar.'
  if (!props.link) return 'O cardápio ainda não foi publicado, então ainda não há link para enviar. Peça ao Admin para publicar.'
  return ''
})
const bloqueado = computed(() => itensAtivos.value === null || !!motivoVazio.value)

// "Voltar" do Android fecha a folha, como em qualquer tela sobreposta
const aberto = ref(true)
useVoltarAndroid(aberto, () => emit('close'))

const numeroAberto = ref(false)
const telefone = ref('')
const nomeCliente = ref('')
const campoTel = ref(null)
const mostrandoQr = ref(false)
const copiado = ref(false)
const enviou = ref(false)

const podeAgenda = computed(() => !!(navigator.contacts && navigator.contacts.select))
const podeCompartilhar = computed(() => typeof navigator.share === 'function')

const linkCurto = computed(() => props.link.replace(/^https?:\/\//, ''))
const qrSvg = computed(() => gerarQrSvg(props.link, { cellSize: 8, margin: 2 }))

// Mensagem curta e simpática; o link vai logo abaixo, como cartão.
// Sem emojis de propósito: dentro do link do WhatsApp eles chegam quebrados (�) em alguns aparelhos.
const textoMensagem = computed(() => {
  const primeiro = nomeCliente.value.trim().split(/\s+/)[0]
  return `Oi${primeiro ? ', ' + primeiro : ''}! Aqui está o cardápio da ${props.nomeLoja}. Escolha o que você quer e toque no botão no final: o seu pedido chega direto pra mim aqui no WhatsApp e a gente combina entrega e pagamento por aqui.`
})
const mensagemCompleta = computed(() => `${textoMensagem.value}\n\n${props.link}`)

const digitos = computed(() => telefone.value.replace(/\D/g, ''))
const textoBotao = computed(() => {
  if (enviou.value) return 'WhatsApp aberto'
  return digitos.value.length >= 10 ? `Enviar para ${telefone.value}` : 'Enviar pelo WhatsApp'
})

async function abrirNumero() {
  numeroAberto.value = true
  await nextTick()
  campoTel.value?.focus()
}

async function escolherDaAgenda() {
  try {
    const contatos = await navigator.contacts.select(['name', 'tel'], { multiple: false })
    const c = contatos && contatos[0]
    if (!c) return
    if (c.name && c.name[0]) nomeCliente.value = c.name[0]
    if (c.tel && c.tel[0]) {
      let tel = c.tel[0].replace(/\D/g, '')
      if (tel.length > 11 && tel.startsWith('55')) tel = tel.slice(2)
      telefone.value = maskTelefone(tel)
    }
  } catch { /* cancelado ou indisponível */ }
}

let timerEnviou = null
function enviarWhatsapp() {
  if (!props.link) return
  // Sem número: abre o WhatsApp só com o texto e a pessoa escolhe a conversa
  window.open(urlWhatsapp(digitos.value.length >= 10 ? telefone.value : '', mensagemCompleta.value), '_blank')
  enviou.value = true
  clearTimeout(timerEnviou)
  // Já deixa pronto pro próximo cliente
  timerEnviou = setTimeout(() => { enviou.value = false; telefone.value = ''; nomeCliente.value = '' }, 2500)
}

let timerCopiado = null
async function copiarLink() {
  try {
    await navigator.clipboard.writeText(props.link)
  } catch {
    // Sem Clipboard API: seleciona via campo temporário
    const t = document.createElement('textarea')
    t.value = props.link
    t.style.position = 'fixed'; t.style.opacity = '0'
    document.body.appendChild(t); t.select()
    try { document.execCommand('copy') } catch { /* sem como copiar */ }
    document.body.removeChild(t)
  }
  copiado.value = true
  clearTimeout(timerCopiado)
  timerCopiado = setTimeout(() => { copiado.value = false }, 2000)
}

async function outrosApps() {
  try {
    await navigator.share({ title: `Cardápio ${props.nomeLoja}`, text: textoMensagem.value, url: props.link })
  } catch { /* cancelado */ }
}
</script>

<style scoped>
.ecs-ov {
  position: fixed; inset: 0; z-index: var(--z-popover); background: rgba(43,21,22, .55);
  display: flex; align-items: flex-end; justify-content: center;
  animation: ecs-fade .16s ease;
}
.ecs-ov--topo { align-items: flex-start; padding-top: env(safe-area-inset-top); }
@keyframes ecs-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes ecs-sobe { from { transform: translateY(40px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }

.ecs-sheet {
  width: 100%; max-width: 430px; max-height: 92vh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  background: var(--surface); border-radius: var(--r-xl) var(--r-xl) 0 0;
  padding: 8px 18px calc(18px + env(safe-area-inset-bottom));
  display: flex; flex-direction: column; gap: 14px;
  animation: ecs-sobe .22s cubic-bezier(.2, .9, .3, 1);
}
.ecs-ov--topo .ecs-sheet { border-radius: 0 0 var(--r-xl) var(--r-xl); padding-top: 14px; }
.ecs-alca { width: 40px; height: 4px; border-radius: var(--r-xs); background: var(--border); align-self: center; flex-shrink: 0; }
.ecs-ov--topo .ecs-alca { display: none; }

.ecs-cab { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.ecs-titulo { margin: 0; font-size: var(--fs-3xl); font-weight: 800; color: var(--brown-dark); line-height: 1.15; }
.ecs-sub { margin: 2px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.ecs-x { width: 40px; height: 40px; border: none; border-radius: 50%; background: var(--cream); color: var(--brown-mid); font-size: var(--fs-xl); cursor: pointer; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
.ecs-x:active { background: var(--cream-deep); }

/* Estado vazio: motivo + ação, sem prévia enganosa */
.ecs-vazio {
  display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px;
  padding: 22px 18px; border: 1px dashed var(--border); border-radius: var(--r-xl); background: var(--cream);
}
.ecs-vazio i { font-size: var(--fs-6xl); color: var(--brown-light); }
.ecs-vazio strong { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.ecs-vazio p { margin: 0; font-size: var(--fs-md); font-weight: 600; line-height: 1.45; color: var(--muted); }
.ecs-vazio-btn {
  margin-top: 8px; min-height: 44px; padding: 0 18px; border: none; border-radius: var(--r-full);
  background: var(--accent); color: var(--surface); font: 700 var(--fs-md) var(--font); cursor: pointer;
}
.ecs-vazio-btn:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }

/* Prévia no estilo de uma conversa do WhatsApp */
.ecs-previa { background: #efe7dc; border-radius: var(--r-xl); padding: 14px 12px; }
.ecs-balao {
  position: relative; margin-left: auto; max-width: 92%; padding: 10px 10px 8px;
  background: #dcf8c6; border-radius: var(--r-lg) var(--r-lg) var(--r-xs) var(--r-lg); box-shadow: 0 1px 2px rgba(0, 0, 0, .12);
}
.ecs-balao-txt { margin: 0 2px 8px; font-size: var(--fs-lg); line-height: 1.4; color: #1f2a1f; white-space: pre-line; overflow-wrap: break-word; }
.ecs-cartao { display: flex; align-items: center; gap: 10px; padding: 9px 10px; background: rgba(255, 255, 255, .88); border-radius: var(--r-md); }
.ecs-cartao-ico { width: 40px; height: 40px; border-radius: var(--r-md); flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: var(--fs-xl); color: var(--gold-light); background: linear-gradient(145deg, var(--brown-dark), var(--brown)); }
.ecs-cartao-txt { min-width: 0; display: flex; flex-direction: column; }
.ecs-cartao-txt strong { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.ecs-cartao-txt small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }

/* Botão principal */
.ecs-zap {
  display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 58px;
  padding: 0 18px; border: none; border-radius: var(--r-lg); cursor: pointer;
  font-family: var(--font); font-size: var(--fs-2xl); font-weight: 800; color: var(--surface);
  background: linear-gradient(135deg, #25a95f 0%, var(--green) 100%);
  box-shadow: 0 6px 16px rgba(26, 122, 69, .32);
  transition: transform .1s ease, filter var(--t);
}
.ecs-zap i { font-size: var(--fs-5xl); }
.ecs-zap span { min-width: 0; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; }
.ecs-zap:active { transform: scale(.985); filter: brightness(.94); }
.ecs-zap:disabled { opacity: .5; box-shadow: none; cursor: default; }
.ecs-zap--ok { background: linear-gradient(135deg, var(--green) 0%, #12603a 100%); }

.ecs-texto-btn {
  align-self: center; min-height: 44px; padding: 0 14px; border: none; background: transparent; cursor: pointer;
  font-family: var(--font); font-size: var(--fs-lg); font-weight: 700; color: var(--brown-mid);
  display: inline-flex; align-items: center; gap: 8px;
}
.ecs-texto-btn:active { color: var(--brown-dark); }

/* Número (opcional) */
.ecs-numero { display: flex; flex-direction: column; gap: 6px; }
.ecs-numero-lbl { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.ecs-numero-linha { display: flex; gap: 8px; }
.ecs-input { flex: 1; min-width: 0; min-height: 52px; padding: 0 14px; border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); color: var(--text); font-family: var(--font); font-size: var(--fs-xl); font-weight: 600; outline: none; }
.ecs-input:focus { border-color: var(--green); }
.ecs-agenda { width: 52px; min-height: 52px; border: none; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-2xl); cursor: pointer; flex-shrink: 0; }
.ecs-agenda:active { background: var(--cream-deep); }
.ecs-numero-dica { margin: 0; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }

/* Ações secundárias */
.ecs-outros { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; }
.ecs-sec {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 68px; padding: 8px 6px;
  border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--cream); cursor: pointer;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark);
}
.ecs-sec i { font-size: var(--fs-3xl); color: var(--brown-mid); }
.ecs-sec:active { background: var(--cream-deep); }
.ecs-sec:disabled { opacity: .5; cursor: default; }
.ecs-sec--ok { background: var(--green-bg); border-color: var(--green-dim); color: var(--green); }
.ecs-sec--ok i { color: var(--green); }
.ecs-sec--largo { flex-direction: row; gap: 10px; min-height: 52px; }

/* QR */
.ecs-qr { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.ecs-qr-caixa { width: min(76vw, 280px); aspect-ratio: 1; padding: 10px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-xl); box-shadow: var(--shadow-md); }
.ecs-qr-caixa :deep(svg) { width: 100%; height: 100%; display: block; }
.ecs-qr-dica { margin: 0; text-align: center; font-size: var(--fs-md); font-weight: 700; color: var(--brown-mid); display: flex; align-items: center; gap: 8px; }
.ecs-qr .ecs-sec--largo { width: 100%; }

.ecs-zap:focus-visible, .ecs-sec:focus-visible, .ecs-texto-btn:focus-visible, .ecs-x:focus-visible, .ecs-agenda:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .ecs-ov, .ecs-sheet { animation: none; } .ecs-zap { transition: none; } }
</style>