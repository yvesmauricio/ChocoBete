// Rodada 2 UX (auditoria 2026-12-31), itens 17-18:
// 17) Clientes: salvar duplicado (mesmo telefone/nome normalizados) não grava
//     direto — oferece abrir o existente ou mesclar (telefone) / salvar mesmo
//     assim (homônimo); busca varre todos os clientes ignorando o filtro, com
//     aviso do que está fora dele; fechar com edição não salva pergunta antes.
// 18) Badge de urgência no botão Mais (compras pendentes/backup atrasado que
//     só apareciam dentro da gaveta); KPI "A receber" do Painel abre Clientes
//     já no filtro Fiado, não na lista de Pedidos.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const clientes = ler('src/components/clientes/ClientesMiolo.vue')
const appNav = ler('src/components/AppNav.vue')
const painelDia = ler('src/components/painel/PainelDia.vue')

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 17: duplicado ao salvar ──────────────────────────────────────
test('telefone duplicado bloqueia o salvar e oferece abrir ou mesclar', () => {
  const salvar = trecho(clientes, 'async function salvar()', '// Mesclar a partir do formulário')
  // detecção pelo telefone normalizado, fora o próprio cadastro e o só-fiado
  assert.match(clientes, /const duplicadoNoForm = computed\(\(\) => \{\s+const tel = chaveTelefone\(form\.value\?\.telefone\)/)
  assert.match(clientes, /o\.uuid !== form\.value\.uuid && chaveTelefone\(o\.telefone\) === tel/)
  // diálogo de escolha com saída neutra (Voltar/tocar fora não grava nada)
  assert.match(salvar, /title: 'Telefone já cadastrado', confirmLabel: 'Abrir cadastro', alternativaLabel: 'Mesclar', cancelLabel: 'Voltar'/)
  assert.match(salvar, /if \(escolha === true\) \{ form\.value = null; abrirFicha\(dupTel\) \}/)
  assert.match(salvar, /else if \(escolha === 'alternativa'\) await mesclarDoForm\(dupTel\)/)
  // a gravação só acontece depois das checagens de duplicado
  assert.ok(salvar.indexOf("title: 'Telefone já cadastrado'") < salvar.indexOf("gravarRegistro('clientes_pedidos'"))
  // só trava colisão criada agora: duplicado antigo não impede editar o resto
  assert.match(salvar, /dupTel && \(form\.value\.novo \|\| chaveTelefone\(form\.value\.telefone\) !== chaveTelefone\(formInicial\?\.telefone\)\)/)
  // toque duplo no Salvar não abre dois diálogos nem grava duas vezes
  assert.match(salvar, /if \(nomeFaltando\.value \|\| salvando\.value\) return/)
  assert.match(clientes, /:disabled="nomeFaltando \|\| salvando" @click="salvar"/)
})

test('mesmo nome normalizado oferece abrir ou salvar mesmo assim (homônimo)', () => {
  // nome comparável: sem acento/caixa, espaços únicos
  assert.match(clientes, /const chaveNome = \(t\) => norm\(t\)\.trim\(\)\.replace\(\/\\s\+\/g, ' '\)/)
  assert.match(clientes, /const duplicadoNomeNoForm = computed/)
  assert.match(clientes, /chaveNome\(o\.nome\) === nome/)
  const salvar = trecho(clientes, 'async function salvar()', '// Mesclar a partir do formulário')
  assert.match(salvar, /title: 'Nome já cadastrado', confirmLabel: 'Abrir cadastro', alternativaLabel: 'Salvar mesmo assim', cancelLabel: 'Voltar'/)
  assert.match(salvar, /if \(escolha !== 'alternativa'\) return/)
  // aviso inline no formulário, sem duplicar o aviso de telefone
  assert.match(clientes, /v-if="duplicadoNomeNoForm && !duplicadoNoForm"/)
  assert.match(clientes, /@click="abrirDuplicado\(duplicadoNomeNoForm\)"/)
  assert.match(clientes, /@click="abrirDuplicado\(duplicadoNoForm\)"/)
})

test('mesclar do formulário funde sem criar duplicado nem apagar o errado', () => {
  const mesclarDoForm = trecho(clientes, 'async function mesclarDoForm(dup)', 'async function abrirDuplicado')
  // novo funde no existente aproveitando o digitado; editando, o atual fica
  assert.match(mesclarDoForm, /if \(novo\) await executarMescla\(dup, \{ \.\.\.form\.value, uuid: undefined \}\)/)
  assert.match(mesclarDoForm, /else await executarMescla\(\{ \.\.\.form\.value \}, dup\)/)
  const executar = trecho(clientes, 'async function executarMescla(manter, outro)', '// ── Cadastro')
  assert.match(executar, /const mesclado = mesclarClientes\(manter, outro\)/)
  // formulário novo não tem registro pra remover do banco
  assert.match(executar, /if \(outro\.uuid\) \{[\s\S]*?await db\.clientes_pedidos\.delete\(outro\.uuid\)/)
  // mescla da ficha continua pedindo confirmação antes
  const mesclar = trecho(clientes, 'async function mesclar(manter, outro)', '// Mescla já decidida')
  assert.match(mesclar, /title: 'Mesclar clientes\?', confirmLabel: 'Mesclar'/)
  assert.match(mesclar, /if \(!ok\) return false/)
})

// ── Item 17: busca varre todos ────────────────────────────────────────
test('busca ignora o filtro ativo e avisa o que está fora dele', () => {
  assert.match(clientes, /const lista = computed\(\(\) => busca\.value\.trim\(\) \? porBusca\.value : porBusca\.value\.filter\(NA_ABA\[filtro\.value\] \|\| NA_ABA\.todos\)\)/)
  assert.match(clientes, /const foraDoFiltro = computed/)
  const aviso = trecho(clientes, 'class="cl-busca-aviso"', '<div v-if="!lista.length"')
  assert.match(clientes, /v-if="busca\.trim\(\) && foraDoFiltro" class="cl-busca-aviso"/)
  assert.match(aviso, /Busca em todos os clientes:/)
  assert.match(aviso, /fora do filtro “\{\{ nomeFiltroAtual \}\}”/)
  // vazio de busca agora é "não existe", não "está em outro filtro"
  assert.match(clientes, /Busquei em todos os clientes e não achei\./)
  // sem busca, o filtro continua valendo (contadores idem)
  assert.match(clientes, /const contagem = computed\(\(\) => Object\.fromEntries\(FILTROS\.map/)
})

// ── Item 17: fechar com edição não salva pergunta ─────────────────────
test('fechar formulário sujo pergunta antes de descartar', () => {
  const sujo = trecho(clientes, 'const formSujo = computed', 'let perguntandoDescarte')
  assert.match(sujo, /\['nome', 'telefone', 'endereco', 'obs'\]\.some\(k => atual\[k\] !== inicial\[k\]\)/)
  const confirmar = trecho(clientes, 'async function confirmarDescarte()', '// Fechar (seta')
  assert.match(confirmar, /title: 'Descartar alterações\?', confirmLabel: 'Descartar', cancelLabel: 'Continuar editando'/)
  assert.match(confirmar, /if \(perguntandoDescarte\) return false/)
  const fecha = trecho(clientes, 'async function fechaForm()', '// Voltar do Android')
  assert.match(fecha, /if \(!\(await confirmarDescarte\(\)\)\) return false/)
  // seta/fora da folha e botão Cancelar passam pelo mesmo fechaForm
  // (cadastro abre direto editando: sem leitura nem botão Editar)
  assert.match(clientes, /<BaseModal v-if="form"[^>]*@close="fechaForm">/)
  assert.match(clientes, /class="cl-btn cl-btn--g" @click="fechaForm">Cancelar<\/button>/)
  assert.doesNotMatch(clientes, /modo-leitura|editando\.value/)
  // abrir (novo ou existente) guarda o estado inicial pra saber se mexeu
  const abrir = trecho(clientes, 'function abrirForm(c, sugestao', '\n}\n')
  assert.equal(abrir.match(/formInicial = \{ \.\.\.form\.value \}/g).length, 2)
  // abrir o duplicado pelo aviso também não descarta edição em silêncio
  const abrirDup = trecho(clientes, 'async function abrirDuplicado(o)', '// ── Lista agrupada')
  assert.match(abrirDup, /if \(!o \|\| !\(await confirmarDescarte\(\)\)\) return/)
})

test('voltar do Android com edição suja pergunta e rearma se continuar editando', () => {
  const voltar = trecho(clientes, 'const voltarFormArmado = ref(true)', 'function abrirForm(c, sugestao')
  assert.match(voltar, /useVoltarAndroid\(computed\(\(\) => !!form\.value && voltarFormArmado\.value\)/)
  assert.match(voltar, /if \(await fechaForm\(\)\) return/)
  assert.match(voltar, /voltarFormArmado\.value = false\s+await nextTick\(\)\s+voltarFormArmado\.value = true/)
})

// ── Item 18: badge no botão Mais ──────────────────────────────────────
test('botão Mais sinaliza compras pendentes e backup atrasado sem abrir a gaveta', () => {
  const botao = trecho(appNav, ':aria-label="rotuloMais"', '<!-- Menu de overflow')
  assert.match(botao, /v-if="urgenciaMais" class="nav-mais-badge"/)
  assert.match(botao, /'nav-mais-badge--ponto': !comprasUrgentes/)
  assert.match(botao, /comprasPendentes > 99 \? '99\+' : comprasPendentes/)
  // só sinaliza o que a gaveta mostra pra este perfil
  assert.match(appNav, /const idsMais = computed\(\(\) => new Set\(gruposMais\.value\.flatMap\(g => g\.itens\.map\(n => n\.id\)\)\)\)/)
  assert.match(appNav, /const comprasUrgentes = computed\(\(\) => idsMais\.value\.has\('compras'\) && comprasPendentes\.value > 0\)/)
  assert.match(appNav, /const backupUrgente = computed\(\(\) => idsMais\.value\.has\('backup'\) && backupAtrasado\.value\)/)
  assert.match(appNav, /const urgenciaMais = computed\(\(\) => comprasUrgentes\.value \|\| backupUrgente\.value\)/)
  // leitor de tela ouve a pendência no rótulo do botão
  const rotulo = trecho(appNav, 'const rotuloMais = computed', '// Itens "locais"')
  assert.match(rotulo, /itens para repor nas Compras/)
  assert.match(rotulo, /backup atrasado/)
  assert.match(rotulo, /`Abrir outras áreas \(\$\{partes\.join\('; '\)\}\)`/)
  // badge é sobreposto (não empurra ícone/rótulo) e o da gaveta continua lá
  assert.match(appNav, /\.nav-mais-badge \{ position: absolute;/)
  assert.match(appNav, /\.nav-mais-badge--ponto \{[^}]*background: #E0A100;/)
  assert.match(appNav, /class="nav-overflow-badge"/)
  assert.match(appNav, /backupAtrasado \? 'nav-overflow-status--alerta' : 'nav-overflow-status--ok'/)
})

// ── Item 18: KPI A receber abre o Fiado ───────────────────────────────
test('KPI A receber abre Cobranças da Caderneta, não Clientes nem Pedidos', () => {
  assert.match(painelDia, /<button v-if="verFiado" type="button" class="dia-kpi" @click="abrirAReceber">/)
  assert.doesNotMatch(painelDia, /@click="s\.setTab\('clientes'\)"/)
  const abrir = trecho(painelDia, 'function abrirAReceber()', '\n}\n')
  assert.match(abrir, /s\.navegar\('caderneta', \{ modo: 'cobrancas', origem: 'painel' \}\)/)
  // Invólucro Admin consome o pedido uma vez; miolo aplica o filtro
  // limpando busca antiga que esconderia o fiado
  const admin = ler('src/views/TabClientes.vue')
  const consumir = trecho(admin, 'function consumirPedidoFiado()', '// "+ Pedido"')
  assert.match(consumir, /const pedido = s\.consumirPedidoNavegacao\('clientes', \['fiado', 'novo-cliente'\]\)\s+if \(!pedido\) return/)
  assert.match(consumir, /else miolo\.value\?\.aplicarFiltroFiado\(\)/)
  assert.match(admin, /watch\(\(\) => s\.pedidoNavegacao, consumirPedidoFiado\)/)
  assert.match(clientes, /function aplicarFiltroFiado\(\) \{\s+busca\.value = ''\s+filtro\.value = 'fiado'/)
  // KPI Pedidos em aberto continua indo pra Pedidos
  assert.match(painelDia, /<button v-if="verPedidos" type="button" class="dia-kpi" @pointerdown="preCarregarAba\('pedidos'\)" @click="s\.setTab\('pedidos'\)">/)
})
