// Rodada 3 UX (auditoria 2026-12-31), baixa gravidade:
// 1) Dica de PIN esquecido aponta o caminho certo (Ajustes › Aparelho ›
//    PIN do Admin › Trocar PIN — é lá que redefine, sem o PIN antigo).
// 2) Conta nova não nasce "Pessoal": exige escolher Empresa/Pessoal,
//    explicando o efeito na classificação do Pix; conta existente intacta.
// 3) Ícone da categoria sem jargão: escolha visual tocando num desenho,
//    sem digitar código; desenho antigo fora da lista continua valendo.
// 4) Formulário de cliente: opcionais marcados "(opcional)" e endereço/
//    observações recolhidos em "Mais detalhes" (abre se já tiver conteúdo).
//    Não há campos de inteligência no formulário — são calculados na ficha.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const pin = ler('src/components/PinDialog.vue')
const ajustes = ler('src/views/TabAjustes.vue')
const clientes = ler('src/components/clientes/ClientesMiolo.vue')

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── 1) PIN esquecido: caminho certo ──────────────────────────────────
test('dica do PIN esquecido manda para Ajustes › Aparelho › PIN do Admin', () => {
  assert.match(pin, /Esqueceu o PIN\? Num aparelho Admin, abra Ajustes › Aparelho › PIN do Admin e toque em Trocar PIN/)
  assert.match(pin, /não precisa do PIN antigo/)
  assert.doesNotMatch(pin, /Ajustes › Sistema/)
  // A dica só aparece ao verificar (não ao criar/trocar).
  assert.match(pin, /v-if="modo === 'verificar'" class="pin-dica"/)
})

test('o PIN redefine mesmo em Ajustes › Aparelho, sem pedir o antigo', () => {
  // Aba "Aparelho" do menu de Ajustes e o grupo "PIN do Admin" dentro dela.
  assert.match(ajustes, /\{ id: 'aparelho',\s+label: 'Aparelho'/)
  const secao = trecho(ajustes, `abaAtiva === 'aparelho'`, `abaAtiva === 'financeiro'`)
  assert.match(secao, /<h4 class="aj-grupo-titulo">PIN do Admin<\/h4>/)
  assert.match(secao, /@click="criandoPin = true"[^>]*>.*\{\{ pinExiste \? 'Trocar PIN' : 'Definir PIN' \}\}/s)
  // E a sublinha de "esqueceu" aparece também com PIN definido (antes o
  // v-if="!pinExiste" escondia justamente esse texto).
  assert.match(secao, /pinExiste \? 'Esqueceu\? Basta definir um novo aqui/)
  assert.doesNotMatch(secao, /v-if="!pinExiste" class="aj-row-sub"/)
})

// ── 2) Conta nova: escolha Empresa/Pessoal obrigatória ───────────────
test('conta nova nasce sem natureza e só salva depois de escolher', () => {
  assert.doesNotMatch(ajustes, /natureza: 'pessoal', papel/)
  assert.match(ajustes, /const formConta = reactive\(\{ id: null, nome: '', banco: 'pagbank', titular: '', natureza: '', papel: '', arquivada: false, arquivada_em: '' \}\)/)
  assert.match(ajustes, /Object\.assign\(formConta, \{ id: null, nome: '', banco: 'pagbank', titular: '', natureza: '', papel: '', arquivada: false, arquivada_em: '' \}\)/)
  // Salvar travado sem escolha + guarda na função (não só no botão).
  assert.match(ajustes, /:disabled="!formConta\.nome \|\| !formConta\.natureza" @click="salvarConta"/)
  assert.match(trecho(ajustes, 'function salvarConta()', 'const taxasCaderneta'),
    /if \(!formConta\.natureza\) return/)
})

test('a escolha explica o efeito no Pix e conta existente abre intacta', () => {
  const modal = trecho(ajustes, 'Modal de Conta Bancária', 'modalCategoria')
  assert.match(modal, /Esta conta é da empresa ou pessoal\?/)
  assert.match(modal, /<option value="" disabled>Escolha uma opção<\/option>/)
  assert.match(modal, /<option value="empresarial">Empresa<\/option>/)
  assert.match(modal, /<option value="pessoal">Pessoal<\/option>/)
  assert.match(modal, /Pix recebido é classificado ao importar o extrato/)
  assert.match(modal, /entra direto como Receita de Vendas/)
  assert.match(modal, /vai para “A classificar”/)
  // Editar conta existente: copia a conta como está (natureza preservada).
  assert.match(ajustes, /Object\.assign\(formConta, JSON\.parse\(JSON\.stringify\(conta\)\)\)/)
  // Valores guardados não mudam: continuam 'empresarial'/'pessoal'.
  assert.match(ajustes, /natureza === 'empresarial' \? 'Empresa'/)
})

// ── 3) Ícone da categoria: escolha visual, sem jargão ────────────────
test('campo de ícone não pede código nem cita Font Awesome', () => {
  const modal = trecho(ajustes, 'v-if="modalCategoria"', '</BaseModal>\n  </div>')
  assert.doesNotMatch(modal, /Font Awesome/)
  assert.doesNotMatch(modal, /fa-cookie|placeholder="Ex: fa-/)
  assert.doesNotMatch(modal, /v-model="formCategoria\.icon"/)
  assert.match(modal, /Desenho da categoria <span class="label-opt">\(opcional\)<\/span>/)
  assert.match(modal, /Toque num desenho para escolher/)
  assert.match(modal, /sem escolher, fica a etiqueta padrão/)
})

test('grade visual grava o mesmo valor de sempre e preserva desenho antigo', () => {
  assert.match(ajustes, /v-for="ic in ICONES_CATEGORIA"/)
  assert.match(ajustes, /@click="formCategoria\.icon = ic\.valor"/)
  assert.match(ajustes, /:aria-pressed="iconeCategoriaAtivo\(ic\.valor\)"/)
  // '' (padrão) e 'fa-tag' são a mesma etiqueta; salvar segue igual.
  assert.match(ajustes, /\{ valor: '', nome: 'Padrão' \}/)
  assert.match(ajustes, /valor === '' \? \(atual === '' \|\| atual === 'fa-tag'\)/)
  assert.match(ajustes, /icon: formCategoria\.icon\.trim\(\)/)
  // Desenho fora da lista aparece como "Atual" e continua selecionado.
  assert.match(ajustes, /iconeCategoriaForaDaLista/)
  assert.match(ajustes, /<span>Atual<\/span>/)
  // Todos os desenhos oferecidos já são usados pelas categorias padrão
  // (logo existem na fonte de ícones enxuta do app).
  const regras = ler('src/store/financeiroRegras.js')
  const oferecidos = [...ajustes.matchAll(/\{ valor: '(fa-[a-z-]+)', nome:/g)].map(m => m[1])
  assert.ok(oferecidos.length >= 15)
  for (const icone of oferecidos) {
    assert.ok(regras.includes(`icon: '${icone}'`), `desenho ${icone} não é usado nas categorias padrão`)
  }
})

// ── 4) Cliente: opcionais marcados + "Mais detalhes" ─────────────────
test('só o nome é obrigatório; telefone, endereço e observações são (opcional)', () => {
  const form = trecho(clientes, 'Cadastro: novo cliente / editar', '</BaseModal>\n  </div>')
  // Nome/telefone/endereço são CampoTexto: o "(opcional)" vem da prop
  assert.match(form, /rotulo="Nome"/)
  assert.doesNotMatch(form, /rotulo="Nome" opcional/)
  assert.match(form, /rotulo="Telefone" opcional/)
  assert.match(form, /rotulo="Endereço" opcional/)
  assert.match(form, /Observações <span class="cf-opt">\(opcional\)<\/span>/)
  // Regra de salvar não muda: só o nome trava.
  assert.match(clientes, /const nomeFaltando = computed\(\(\) => !!form\.value && !form\.value\.nome\.trim\(\)\)/)
})

test('endereço e observações ficam recolhidos em "Mais detalhes"', () => {
  const form = trecho(clientes, 'Cadastro: novo cliente / editar', '</BaseModal>\n  </div>')
  const mais = trecho(form, '<details class="cf-mais"', '</details>')
  assert.match(mais, /<summary>Mais detalhes <span>endereço e observações \(opcional\)<\/span><\/summary>/)
  assert.match(mais, /v-model="form\.endereco"/)
  assert.match(mais, /v-model="form\.obs"/)
  // Telefone continua fora (visível) do recolhido.
  assert.ok(form.indexOf('v-model="form.telefone"') < form.indexOf('<details class="cf-mais"'))
  // Novo cadastro nasce recolhido; quem já tem endereço/obs abre à vista.
  assert.match(clientes, /const maisDetalhes = ref\(false\)/)
  assert.match(clientes, /maisDetalhes\.value = !!\(form\.value\.endereco \|\| form\.value\.obs\)/)
  assert.match(clientes, /maisDetalhes\.value = false\n  form\.value = \{ uuid: crypto\.randomUUID\(\)/)
  assert.match(form, /:open="maisDetalhes" @toggle="maisDetalhes = \$event\.target\.open"/)
})
