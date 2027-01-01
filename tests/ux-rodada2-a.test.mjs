// Rodada 2 UX (auditoria 2026-12-31), itens 11 e 16:
// 11) Voltar do Android fecha modais/folhas genéricas (BaseModal, Financeiro,
//     Ajustes, PinDialog, menu Mais) e o wizard de Etiquetas volta passo a
//     passo — mecanismo único, sem empilhar entradas de histórico nem fechar
//     duas coisas num voltar só.
// 16) Etiquetas trava durante gerar (sem toque duplo) e mantém
//     seleção/quantidades até responder se imprimiu alinhado; só limpa após
//     confirmar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 11: núcleo (overlayHistory) com janela falsa ─────────────────
// Uma sentinela só no histórico; a pilha de overlays vive em memória.
let aoPopstate = null
let pushes = 0
globalThis.window = {
  addEventListener: (tipo, fn) => { if (tipo === 'popstate') aoPopstate = fn },
  history: {
    pushState: () => { pushes++ },
    back: () => { throw new Error('history.back() não deve ser usado') },
  },
}
const {
  pushOverlayHistory, closeOverlayHistory, registrarFallbackNavegacao,
  iniciarProtecaoBackButton, garantirSentinelaVoltar,
} = await import('../src/composables/overlayHistory.js')

const voltar = () => aoPopstate() // o aparelho consumiu a sentinela
let fallbackChamadas = 0
let fallbackTrata = true
registrarFallbackNavegacao(() => { fallbackChamadas++; return fallbackTrata })
iniciarProtecaoBackButton()

test('abrir vários overlays empilha só uma sentinela; cada voltar fecha só o topo', () => {
  assert.equal(pushes, 1) // sentinela inicial
  const fechados = []
  pushOverlayHistory(() => fechados.push('modal'))
  pushOverlayHistory(() => fechados.push('folha'))
  pushOverlayHistory(() => fechados.push('pin'))
  assert.equal(pushes, 1, 'abrir overlay não empurra entrada no histórico')

  voltar()
  assert.deepEqual(fechados, ['pin'])
  assert.equal(pushes, 2, 'sentinela rearmada para o próximo voltar')
  voltar()
  assert.deepEqual(fechados, ['pin', 'folha'])
  voltar()
  assert.deepEqual(fechados, ['pin', 'folha', 'modal'])
  assert.equal(fallbackChamadas, 0, 'com overlay aberto, não navega de aba')
})

test('fechar pelo código é síncrono, não chama onBack nem mexe no histórico', () => {
  const eventos = []
  const a = pushOverlayHistory(() => eventos.push('voltar-a'))
  const b = pushOverlayHistory(() => eventos.push('voltar-b'))
  const antes = pushes

  // Fecha o de baixo pelo código (ex.: salvar fecha o modal sob a folha)
  closeOverlayHistory(a, () => eventos.push('fechou-a'))
  assert.deepEqual(eventos, ['fechou-a'], 'fallback roda na hora, sem popstate')
  assert.equal(pushes, antes)

  voltar() // fecha só a folha que restou, sem ser engolido pelo modal fechado
  assert.deepEqual(eventos, ['fechou-a', 'voltar-b'])

  // Fechar o topo pelo código também não consome o próximo voltar
  const c = pushOverlayHistory(() => eventos.push('voltar-c'))
  closeOverlayHistory(c)
  const chamadasAntes = fallbackChamadas
  voltar()
  assert.equal(fallbackChamadas, chamadasAntes + 1, 'sem overlay, voltar navega de aba')
  assert.ok(!eventos.includes('voltar-c'))
  void b
})

test('sem overlay: fallback navega um passo; no Painel, próximo voltar sai do app', () => {
  fallbackTrata = true
  let antes = pushes
  voltar()
  assert.equal(pushes, antes + 1, 'navegou de aba: sentinela rearmada')

  fallbackTrata = false // já está no Painel
  antes = pushes
  voltar()
  assert.equal(pushes, antes, 'não rearma: o próximo voltar sai do app')

  // Trocar de aba rearma uma vez só (App.vue chama ao sair do Painel)
  garantirSentinelaVoltar()
  garantirSentinelaVoltar()
  assert.equal(pushes, antes + 1)
  fallbackTrata = true
})

test('fechamento vetado rearma na mesma posição, abaixo da confirmação', () => {
  const eventos = []
  pushOverlayHistory(() => eventos.push('embaixo'))
  // Modal com alterações: o voltar abre a confirmação de descarte por cima
  // e o modal se re-registra na posição que tinha (useVoltarAndroid).
  let vetar = true
  const registrarModal = (posicao) => pushOverlayHistory((info) => {
    if (!vetar) { eventos.push('modal-fechou'); return }
    eventos.push('modal-tentou-fechar')
    pushOverlayHistory(() => eventos.push('confirmacao'))
    registrarModal(info.posicao)
  }, { posicao })
  registrarModal()

  voltar() // tenta fechar o modal → abre confirmação, modal continua
  assert.deepEqual(eventos, ['modal-tentou-fechar'])
  voltar() // fecha a confirmação (saída neutra), não o modal
  assert.deepEqual(eventos, ['modal-tentou-fechar', 'confirmacao'])
  voltar() // tenta o modal de novo
  assert.deepEqual(eventos, ['modal-tentou-fechar', 'confirmacao', 'modal-tentou-fechar'])
  // Limpa a pilha: confirmação, modal (agora sem veto) e o de baixo
  vetar = false
  voltar(); voltar(); voltar()
  assert.deepEqual(eventos.slice(-3), ['confirmacao', 'modal-fechou', 'embaixo'])
})

test('registro duplo do mesmo modal (BaseModal + pai) fecha uma coisa só', () => {
  const eventos = []
  const pai = pushOverlayHistory(() => eventos.push('pai'))
  pushOverlayHistory(() => {
    eventos.push('base-modal')
    closeOverlayHistory(pai) // pai fecha o estado e libera o registro dele
  })
  voltar()
  assert.deepEqual(eventos, ['base-modal'])
  const chamadasAntes = fallbackChamadas
  voltar()
  assert.equal(fallbackChamadas, chamadasAntes + 1, 'nada órfão engolindo o voltar')
})

// ── Item 11: fiação nas telas/folhas ──────────────────────────────────
test('BaseModal, PinDialog, MenuAcoes, Mais e folhas genéricas registram o voltar', () => {
  assert.match(ler('src/components/BaseModal.vue'),
    /useVoltarAndroid\(ref\(true\), \(\) => emit\('close'\)\)/)
  assert.match(ler('src/components/PinDialog.vue'),
    /useVoltarAndroid\(ref\(true\), \(\) => emit\('cancelar'\)\)/)
  assert.match(ler('src/components/MenuAcoes.vue'),
    /useVoltarAndroid\(computed\(\(\) => props\.aberto\), \(\) => emit\('fechar'\)\)/)
  assert.match(ler('src/components/AppNav.vue'),
    /useVoltarAndroid\(menuAberto, \(\) => \{ menuAberto\.value = false \}\)/)
  assert.match(ler('src/components/AparelhoSheet.vue'),
    /useVoltarAndroid\(ref\(true\), \(\) => emit\('fechar'\)\)/)
  assert.match(ler('src/components/EditorFoto.vue'),
    /useVoltarAndroid\(ref\(true\), \(\) => emit\('cancelar'\)\)/)
  assert.match(ler('src/components/SwipeRow.vue'), /useVoltarAndroid\(isOpen, fechar\)/)
  assert.match(ler('src/components/ModalCompra.vue'),
    /useVoltarAndroid\(computed\(\(\) => !!props\.modalPreco\)/)
})

test('Financeiro e Ajustes fecham pelo BaseModal/PinDialog; editar aparelho registra', () => {
  const financeiro = ler('src/views/TabFinanceiro.vue')
  assert.match(financeiro, /<BaseModal v-if="painelFiltros"/)
  assert.match(financeiro, /<BaseModal v-if="modalMeta"/)
  const ajustes = ler('src/views/TabAjustes.vue')
  assert.match(ajustes, /<BaseModal v-if="modalConta"/)
  assert.match(ajustes, /<BaseModal v-if="modalCategoria"/)
  assert.match(ajustes, /<PinDialog v-if="criandoPin"/)
  assert.match(ajustes,
    /useVoltarAndroid\(editandoAparelho, \(\) => \{ editandoAparelho\.value = false \}\)/)
})

test('useVoltarAndroid rearma se a tela continuar aberta (veto/passo interno)', () => {
  const fonte = ler('src/composables/useVoltarAndroid.js')
  assert.match(trecho(fonte, 'aoVoltar?.()', 'function liberar'),
    /nextTick\(\(\) => \{\s*if \(desmontado \|\| atual \|\| !aberto\.value\) return\s*registrar\(info\?\.posicao\)/)
  // fechar pelo código libera sem chamar aoVoltar
  assert.match(fonte, /else if \(!v && atual\) liberar\(\)/)
  assert.match(ler('src/composables/overlayHistory.js'), /window\.history\.pushState/)
  assert.doesNotMatch(ler('src/composables/overlayHistory.js'), /window\.history\.back/)
  assert.doesNotMatch(ler('src/composables/useModalStack.js'), /window\.history\.back/)
})

test('wizard de Etiquetas volta passo a passo, só com a aba visível e passo > 1', () => {
  const etiquetas = ler('src/views/TabEtiquetas.vue')
  assert.match(etiquetas,
    /useVoltarAndroid\(\s*computed\(\(\) => s\.tab === 'etiquetas' && passoAtual\.value > 1\),\s*voltarPasso\s*\)/)
  // voltarPasso pula a posição quando a folha está cheia (igual ao rodapé)
  assert.match(trecho(etiquetas, 'function voltarPasso()', 'const podeAvancar'),
    /if \(n === PASSO_POSICAO && folhaCheiaSelecionada\.value\) n--/)
})

// ── Item 16: trava durante gerar + manter seleção até confirmar ───────
test('gerar tem trava contra toque duplo e o rodapé desabilita enquanto gera', () => {
  const etiquetas = ler('src/views/TabEtiquetas.vue')
  assert.match(trecho(etiquetas, 'async function gerarEtiquetasAvulsas', 'async function gerarEtiquetas('),
    /if \(gerando\.value\) return\s*gerando\.value = true\s*try \{\s*await gerarEtiquetas\(formato\)\s*\} finally \{\s*gerando\.value = false/)
  assert.match(etiquetas, /:gerando="gerando"/)
  const rodape = ler('src/components/etiquetas/EtqRodape.vue')
  assert.match(rodape, /gerando: \{ type: Boolean, default: false \}/)
  assert.equal((rodape.match(/:disabled="gerando"/g) || []).length, 2) // Voltar (passos 2-3 e 4)
  assert.match(rodape, /:disabled="gerando \|\| !podeAvancar"/)
  assert.equal((rodape.match(/:disabled="gerando \|\| !podeGerar"/g) || []).length, 2)
  assert.match(rodape, /Gerando…/)
})

test('gerar não limpa seleção/quantidades; só o "Sim, alinhado" limpa', () => {
  const etiquetas = ler('src/views/TabEtiquetas.vue')
  const gerar = trecho(etiquetas, 'async function gerarEtiquetas(formato)', '</script>')
  assert.doesNotMatch(gerar, /delete etqQtds/)
  assert.doesNotMatch(gerar, /posicoesManualMarcadas\.clear\(\)/)
  assert.doesNotMatch(gerar, /resetarWizard\(\)/)
  assert.match(gerar, /lembrarForma\(\) \/\/ mostra "Saiu alinhado\?"/)

  // Banner aparece no passo atual (não só depois de resetar pro passo 1)
  assert.match(etiquetas, /v-if="aposImpressao" class="etq-apos"/)
  assert.match(etiquetas, /@click="confirmarImpressaoOk">Sim<\/button>/)
  const confirmar = trecho(etiquetas, 'function confirmarImpressaoOk()', 'function aoFecharAjusteImpressao')
  assert.match(confirmar, /aposImpressao\.value = false/)
  assert.match(confirmar, /Object\.keys\(etqQtds\)\.forEach\(k => delete etqQtds\[k\]\)/)
  assert.match(confirmar, /posicoesManualMarcadas\.clear\(\)/)
  assert.match(confirmar, /resetarWizard\(\)/)

  // "Ajustar" mantém a pendência e a seleção para reimprimir o mesmo
  const ajustar = trecho(etiquetas, 'function abrirAjusteDaImpressao()', 'function confirmarImpressaoOk')
  assert.doesNotMatch(ajustar, /aposImpressao\.value = false/)
  assert.match(ajustar, /abrirModal\('ajuste-impressao'\)/)
})
