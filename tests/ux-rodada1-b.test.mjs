// Rodada 1 UX (auditoria 2026-12-31), itens 3-4:
// 3) Cobranças: Quitar/Cobrar/Pix visíveis no cartão recolhido do cliente,
//    com rótulo de texto, numa fileira só (expandir mostra as compras, sem
//    duplicar ações) e cabendo em 360px.
// 4) Pix com valor da falta dentro de Pagamento do pedido (QR/copia-e-cola
//    reusando pixService/qrCodeService) e Pix da cobrança mesmo sem telefone
//    (QR presencial; WhatsApp só quando há número).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarPayloadPix, resolverChavePixEmpresa } from '../src/services/pixService.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const caderneta = ler('src/views/TabCaderneta.vue')
const pagamento = ler('src/components/pedidos/PagamentoPedido.vue')
const utils = ler('src/utils.js')

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 3: ações no cartão recolhido ─────────────────────────────────
test('fileira de ações do cliente não recolhe junto com as compras', () => {
  const btns = trecho(caderneta, '<div class="cad-cli-btns"', '<div class="cad-compras-lista"')
  assert.doesNotMatch(btns, /colapsado/)
  assert.doesNotMatch(caderneta, /\.cad-cli-btns\.colapsado/)
  // expandir continua só mostrando as compras
  assert.match(caderneta, /<div class="cad-compras-lista" :class="\{ colapsado: clienteColapsado\(g, c\) \}">/)
  // uma fileira só: nada de ações duplicadas no estado expandido
  assert.equal(caderneta.split('class="cad-cli-btns"').length - 1, 1)
  assert.equal(caderneta.split('@click="abrirQuitarTudo(c)"').length - 1, 1)
  assert.equal(caderneta.split('@click="abrirPixCopiaECola(c)"').length - 1, 1)
})

test('Receber, Cobrar e Pix têm rótulo de texto (não só ícone)', () => {
  const btns = trecho(caderneta, '<div class="cad-cli-btns"', '<div class="cad-compras-lista"')
  assert.match(btns, /class="cad-btn-quitar"[^>]*@click="abrirQuitarTudo\(c\)">[\s\S]*?Receber\s*<\/button>/)
  assert.match(btns, /class="cad-btn-zap"[^>]*@click="abrirWhatsapp\(c\)"\s*><i class="fab fa-whatsapp" aria-hidden="true"><\/i> Cobrar<\/button>/)
  assert.match(btns, /class="cad-btn-pix"[\s\S]*?@click="abrirPixCopiaECola\(c\)"[\s\S]*?<i class="fas fa-qrcode" aria-hidden="true"><\/i> Pix\s*<\/button>/)
  // sem os antigos botões só-ícone de Cobrar/Pix
  assert.doesNotMatch(btns, /cad-btn-zap-icone|cad-btn-pix cad-btn-icone/)
  assert.doesNotMatch(caderneta, /cad-btn-zap-icone/)
})

test('fileira cabe em 360px: texto divide o espaço, + fixo de 44px', () => {
  assert.match(caderneta, /\.cad-cli-btns \{ flex-wrap: nowrap; gap: 6px; \}/)
  assert.match(caderneta, /\.cad-cli-btns \.cad-btn-quitar, \.cad-cli-btns \.cad-btn-zap, \.cad-cli-btns \.cad-btn-pix \{\s*flex: 1 1 0; min-width: 0; min-height: 44px; padding: 0 8px;/)
  assert.match(caderneta, /\.cad-btn-venda\.cad-btn-icone \{\s*flex: 0 0 44px;/)
  const mq = trecho(caderneta, '@media (max-width: 360px)', 'Caderneta › Início do vendedor')
  assert.match(mq, /\.cad-cli-btns \{ gap: 5px; padding: 0 10px 10px; \}/)
})

// ── Item 4b: Pix da cobrança sem telefone ─────────────────────────────
test('botão Pix da cobrança não exige telefone; Cobrar (WhatsApp) exige', () => {
  const btns = trecho(caderneta, '<div class="cad-cli-btns"', '<div class="cad-compras-lista"')
  assert.match(btns, /<button\s+v-if="c\.saldo > 0\.01"\s+type="button" class="cad-btn-pix"/)
  assert.doesNotMatch(btns, /c\.telefone && c\.saldo/)
  assert.match(btns, /<button\s+v-if="c\.telefone"\s+type="button" class="cad-btn-zap"/)
})

test('modal Pix sem telefone mostra QR presencial e não oferece WhatsApp', () => {
  const modal = trecho(caderneta, '<!-- Modal: QR Code Pix da cobrança', '<!-- Modal Cliente -->')
  assert.match(modal, /v-if="pixSegundaQrSvg" class="cad-pix-qr" v-html="pixSegundaQrSvg"/)
  assert.match(modal, /<template v-else>Sem telefone cadastrado: mostre este QR/)
  assert.match(modal, /<button v-if="pixSegundaMsg\.tel"[^>]*@click="enviarCodigoPixWhatsapp">/)
  assert.match(modal, /@click="copiarCodigoPixModal"/)
  assert.match(modal, /Copiar código/)
  // enviar sem número é impossível também na função
  assert.match(trecho(caderneta, 'function enviarCodigoPixWhatsapp()', 'function parseValorReceber'),
    /if \(!d\?\.tel\) return/)
  // abrir não depende de telefone: só do Pix configurado e do saldo
  const abrir = trecho(caderneta, 'async function abrirPixCopiaECola(c)', 'async function copiarCodigoPixModal')
  assert.match(abrir, /const tel = \(c\.telefone \|\| ''\)\.replace/)
  assert.match(abrir, /payloadPixParaValor\(total\)/)
  assert.doesNotMatch(abrir, /if \(!tel\)/)
})

// ── Item 4a: Pix da falta no Pagamento do pedido ──────────────────────
test('Pagamento do pedido oferece Pix da falta (não do total, nunca custo)', () => {
  assert.match(pagamento, /const mostrarPix = computed\(\(\) => estado\.value\.falta > 0\.01 && props\.pedido\.status !== 'cancelado'\)/)
  assert.match(pagamento, /<div v-if="mostrarPix" class="pg-pix">/)
  assert.match(pagamento, /Pix de \{\{ reais\(estado\.falta\) \}\}/)
  const payload = trecho(pagamento, 'const payloadPix = computed', 'const qrPixSvg')
  assert.match(payload, /montarPayloadPix\(\{/)
  assert.match(payload, /valor: Math\.round\(estado\.value\.falta \* 100\) \/ 100/)
  assert.doesNotMatch(trecho(pagamento, '<template>', '</template>'), /custo/i)
})

test('QR e copia-e-cola do pedido reusam o mecanismo Pix existente', () => {
  assert.match(pagamento, /import \{ resolverChavePixEmpresa, mascararChavePix, montarPayloadPix \} from '\.\.\/\.\.\/services\/pixService\.js'/)
  assert.match(pagamento, /import \{ gerarQrSvg \} from '\.\.\/\.\.\/services\/qrCodeService\.js'/)
  assert.match(pagamento, /const qrPixSvg = computed\(\(\) => gerarQrSvg\(payloadPix\.value/)
  assert.match(pagamento, /v-if="qrPixSvg" class="pg-pix-qr" v-html="qrPixSvg"/)
  assert.match(pagamento, /@click="copiarCodigoPix"/)
  assert.match(pagamento, /Copiar código Pix/)
  // mesma chave nas Cobranças e no pedido
  assert.match(pagamento, /resolverChavePixEmpresa\(s\.company\)/)
  assert.match(caderneta, /resolverChavePixEmpresa\(s\.company\)/)
  // sem chave configurada, orienta em vez de mostrar QR quebrado
  assert.match(pagamento, /Pix não configurado\. Cadastre a chave Pix em Ajustes → Contato e pedidos\./)
  // fiado: Pix presencial existe, mas a baixa continua na Caderneta
  assert.match(pagamento, /Confira se caiu antes de marcar como recebido\{\{ fiado \? ' na Caderneta' : '' \}\}/)
})

test('copiar é compartilhado e "Copiado!" só com cópia real', () => {
  assert.match(utils, /export async function copiarTexto\(texto\)/)
  assert.match(caderneta, /import \{ maskTelefone, maskMoney, parseMoney, copiarTexto \} from '\.\.\/utils\.js'/)
  assert.doesNotMatch(caderneta, /async function copiarTexto/)
  assert.match(pagamento, /pixCopiado\.value = await copiarTexto\(payloadPix\.value\)/)
  assert.match(caderneta, /pixCopiaCopiado\.value = await copiarTexto\(pix\)/)
})

// ── Regra da chave da empresa ─────────────────────────────────────────
test('resolverChavePixEmpresa: chave cadastrada > WhatsApp > contato da etiqueta', () => {
  assert.equal(resolverChavePixEmpresa({
    chave_pix: 'loja@exemplo.com', chave_pix_tipo: 'email',
    whatsapp_pedidos: '(21) 99999-0000', contato_etiqueta: '(21) 98888-1111',
  }), 'loja@exemplo.com')
  assert.equal(resolverChavePixEmpresa({
    chave_pix: '', whatsapp_pedidos: '(21) 99999-0000', contato_etiqueta: '(21) 98888-1111',
  }), '+5521999990000')
  assert.equal(resolverChavePixEmpresa({
    chave_pix: '', whatsapp_pedidos: '', contato_etiqueta: 'Whats (21) 98888-1111',
  }), '+5521988881111')
  assert.equal(resolverChavePixEmpresa({}), '')
  assert.equal(resolverChavePixEmpresa({ contato_etiqueta: 'sem telefone' }), '')
})

test('payload do Pix da falta carrega o valor exato', () => {
  const p = montarPayloadPix({
    chave: resolverChavePixEmpresa({ whatsapp_pedidos: '(21) 99999-0000' }),
    nome: 'ChocoBete', cidade: 'Rio', valor: 42.5, identificador: 'PEDIDO12',
  })
  assert.ok(p.includes('540542.50'))
  assert.ok(p.includes('PEDIDO12'))
})
