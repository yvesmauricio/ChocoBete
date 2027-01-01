// P0 da auditoria de telas vazias (banco zerado, usuário novo SaaS):
// 1) Painel sem publicação própria não mostra link de outra confeitaria;
// 2) Balcão/Enviar cardápio zerados têm estado vazio e compartilhar travado;
// 3) MEI/Investir/IA não geram sem dado, sem contribuinte/história fixos;
// 4) tokens dos Ajustes atrás do modo avançado do dono;
// 5) badge/faixa de backup só depois de existir dado.
// Regressão: com publicação/dados, o uso atual continua igual.
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { linkDoCardapioProprio } from '../src/services/linkCardapio.js'
import { calcularAlertaBackup } from '../src/modules/alertaBackup.js'
import { montarContexto, gerarPrompt } from '../src/modules/promptsIA.js'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

const DOMINIO = 'https://minhaloja.example.com'
const D1 = { token: 'x'.repeat(32) }
const SESSAO = { tenant: { id: 1, slug: 'minhaloja' } }

// ── 1) Link só com publicação própria ──────────────────────────────
test('banco zerado: sem servidor próprio não há link (nunca o padrão do código)', () => {
  assert.equal(linkDoCardapioProprio(), '')
  assert.equal(linkDoCardapioProprio({ dominio: DOMINIO }), '')
  assert.equal(linkDoCardapioProprio({ configD1: D1 }), '')
  assert.equal(linkDoCardapioProprio({ sessao: SESSAO }), '')
})

test('regressão: servidor configurado mantém o link limpo de sempre', () => {
  assert.equal(
    linkDoCardapioProprio({ dominio: DOMINIO, configD1: D1 }),
    'https://minhaloja.example.com/pedido')
  // Aparelho só com login do servidor (desktop/Bete): slug do tenant vale
  assert.equal(
    linkDoCardapioProprio({ dominio: DOMINIO + '/', sessao: SESSAO }),
    'https://minhaloja.example.com/pedido')
})

test('Painel: sem link vira "Publique seu cardápio", sem Enviar/Copiar nem endereço padrão', () => {
  const painel = ler('src/components/painel/PainelLinkCardapio.vue')
  assert.match(painel, /Publique seu cardápio/)
  assert.match(painel, /v-if="url" class="lk"/)
  assert.match(painel, /v-else-if="carregado" class="lk"/)
  assert.doesNotMatch(painel, /pages\.dev|LINK_PEDIDO_PADRAO/)
  const cardapio = ler('src/views/TabCardapio.vue')
  assert.doesNotMatch(cardapio, /pages\.dev|LINK_PEDIDO_PADRAO/)
  const caderneta = ler('src/views/TabCaderneta.vue')
  assert.match(caderneta, /obterLinkCardapio\(\)/)
})

// ── 2) Balcão e Enviar zerados ─────────────────────────────────────
test('Balcão zerado: estado vazio com ação e Compartilhar desabilitado com motivo', () => {
  const balcao = ler('src/components/cardapio/BalcaoCardapio.vue')
  assert.match(balcao, /v-if="vazio" class="cp-fs-vazio"/)
  assert.match(balcao, /Nenhuma receita no cardápio ainda/)
  assert.match(balcao, /:disabled="gerando \|\| vazio"/)
  assert.match(balcao, /Compartilhar indisponível: cardápio vazio/)
  assert.match(balcao, /emit\('acao-vazio'\)/)
  const pai = ler('src/views/TabCardapio.vue')
  assert.match(pai, /const balcaoVazio = computed\(\(\) => todosItensAtivos\.value\.length === 0\)/)
  assert.match(pai, /Peça ao Admin para cadastrar as receitas e publicar o cardápio/)
  assert.match(pai, /'Cadastrar receita'/)
})

test('Enviar cardápio zerado: motivo visível, ações desabilitadas e caminho pro cardápio', () => {
  const folha = ler('src/components/EnviarCardapioSheet.vue')
  assert.match(folha, /v-if="motivoVazio" class="ecs-vazio"/)
  assert.match(folha, /montarItensCardapio\(s\.receitas, cfg/)
  assert.match(folha, /:disabled="bloqueado" @click="enviarWhatsapp"/)
  assert.match(folha, /emit\('abrir-cardapio'\)/)
  assert.doesNotMatch(folha, /Pronto para mandar na hora'\) \}\}/)
})

// ── 3) MEI / Investir / IA ─────────────────────────────────────────
test('Documentos MEI: gerar desabilitado sem competência/dado, com motivo; contribuinte do cadastro', () => {
  const fin = ler('src/views/TabFinanceiro.vue')
  assert.match(fin, /:disabled="!!motivoSemLivroCaixa" @click="gerarDocLivroCaixa"/)
  assert.match(fin, /:disabled="!!motivoSemDASN" @click="gerarDocDASN"/)
  assert.match(fin, /v-if="motivoSemLivroCaixa" class="rl-motivo"/)
  assert.match(fin, /v-if="motivoSemDASN" class="rl-motivo"/)
  assert.doesNotMatch(fin, /MEI — Conta PagBank \/ Itaú/)
  assert.match(fin, /s\.company\.razao_social \|\| s\.company\.nome/)
})

test('Investir e IA: gerar desabilitado sem dado, com motivo', () => {
  const proposta = ler('src/components/PropostaInvestimento.vue')
  assert.match(proposta, /:disabled="gerando \|\| !temItemPreenchido" @click="gerarDocumento"/)
  assert.match(proposta, /:disabled="gerando \|\| !temItemPreenchido" @click="pedirIA"/)
  assert.match(proposta, /Informe pelo menos um item com nome e valor para gerar/)
  const intel = ler('src/views/TabInteligencia.vue')
  assert.match(intel, /:disabled="preparandoIA \|\| semDadosIA"/)
  assert.match(intel, /const semDadosIA = computed\(\(\) => s\.bancoVazio && !temFiado\.value\)/)
  assert.match(intel, /Ainda não há dados para analisar/)
})

const contextoBase = (extra = {}) => montarContexto({
  empresa: 'Doces da Ana', hoje: '2027-01-01',
  mes: { vendido: 0, qtdVendas: 0, clientesAtivos: 0, variacao: null, recebido: 0, aReceber: 0, atrasado: 0, lucro: 0, lucroMedio: 0, coberturaCusto: null },
  base: { fonte: 'sem-historico' }, risco: { pct: 10, fonte: 'padrao', parado: 0 },
  precos: [], produtos: [], clientes: [], sumiram: [], combosJuntos: [], lojas: [],
  metaRetirada: 0, tetoMei: 0, faturadoAno: 0, ...extra,
})

test('prompts sem história pessoal nem MEI presumido', () => {
  const texto = gerarPrompt('crescimento', contextoBase())
  assert.doesNotMatch(texto, /esposa|porta em porta|Sou MEI|duas pessoas/)
  assert.doesNotMatch(texto, /FIADO/, 'sem cliente de fiado, não afirma fiado')
  assert.doesNotMatch(ler('src/components/PropostaInvestimento.vue'), /esposa|porta em porta/)
})

test('regressão: com clientes de fiado, o contexto menciona a caderneta', () => {
  const cliente = {
    nome: 'Maria Silva', loja: '', status: 'bom', compras: 3, totalComprado: 90,
    pctEmDia: 100, atrasoMedio: 0, saldoAtrasado: 0, diasAtrasoAtual: 0, diasSemComprar: 2, arquivado: false, vendas: [],
  }
  assert.match(contextoBase({ clientes: [cliente] }), /FIADO, anotado numa caderneta digital/)
})

// ── 4) Tokens atrás do modo avançado do dono ───────────────────────
test('Ajustes › Sistema: chave do servidor dentro do modo avançado do dono recolhido', () => {
  const ajustes = ler('src/views/TabAjustes.vue')
  const dono = ajustes.indexOf('Modo avançado do dono')
  const tokenD1 = ajustes.indexOf('id="aj-token-d1"')
  assert.ok(dono >= 0 && dono < tokenD1, 'modo dono abre antes da chave')
  assert.equal(ajustes.indexOf('id="aj-token"'), -1, 'campo de token do GitHub removido')
  // O cartão do dono é um details recolhido (sem open) envolvendo a chave
  const trecho = ajustes.slice(ajustes.lastIndexOf('<details', dono), dono)
  assert.match(trecho, /aj-colapso/)
  assert.doesNotMatch(trecho, /\bopen\b/)
})

// ── 5) Backup só depois de existir dado ────────────────────────────
const AGORA = Date.parse('2027-01-15T12:00:00Z')
const diasAtras = (d) => new Date(AGORA - d * 86_400_000).toISOString()

test('banco zerado: nenhum alerta de backup, em nenhum cenário', () => {
  assert.equal(calcularAlertaBackup({ temDados: false, agora: AGORA }), null)
  assert.equal(calcularAlertaBackup({ temDados: false, googleDriveAvailable: true, agora: AGORA }), null)
  assert.equal(calcularAlertaBackup({ temDados: false, googleDriveConfigured: true, agora: AGORA }), null)
})

test('regressão: com dado, os prazos de sempre continuam valendo', () => {
  assert.match(calcularAlertaBackup({ temDados: true, agora: AGORA }).msg, /só neste aparelho|Sem servidor/)
  assert.equal(calcularAlertaBackup({ temDados: true, backupManualTs: diasAtras(3), agora: AGORA }), null)
  assert.match(
    calcularAlertaBackup({ temDados: true, googleDriveAvailable: true, backupManualTs: diasAtras(9), agora: AGORA }).msg,
    /Sem servidor nem Drive/)
  assert.equal(
    calcularAlertaBackup({ temDados: true, googleDriveConfigured: true, ultimoSyncTs: diasAtras(1), agora: AGORA }), null)
  assert.match(
    calcularAlertaBackup({ temDados: true, googleDriveConfigured: true, ultimoSyncTs: diasAtras(5), agora: AGORA }).msg,
    /há 5 dias/)
  assert.match(
    calcularAlertaBackup({ temDados: true, googleDriveConfigured: true, agora: AGORA }).msg,
    /Ainda não há backup no Drive/)
})

test('store: alerta só com dado (negócio, conta ou caderneta)', () => {
  const store = ler('src/store.js')
  assert.match(store, /temDados: !bancoVazio\.value \|\| contasFinanceiras\.value\.length > 0 \|\| temDadosCaderneta\.value/)
})
