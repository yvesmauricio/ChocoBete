// Rodada 2 UX (auditoria 2026-12-31), itens 13-14:
// 13) Ajustes com modelo de salvar coerente: selo "salva na hora" nas seções
//     automáticas, botão com estado sujo nas manuais, watch que nunca
//     sobrescreve edição não salva e aviso ao trocar de seção/sair.
// 14) Importar extrato com prévia resumida antes de gravar (conta,
//     natureza/tipo, quantidade, período/totais), confirmar para gravar,
//     CTA "Classificar agora" após importar e desfazer persistente na aba
//     (não some ao trocar de banco). Sem mudar classificação/dados.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resumirPreviaImportacao } from '../src/modules/previaImportacao.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const ajustes = ler('src/views/TabAjustes.vue')
const financeiro = ler('src/views/TabFinanceiro.vue')
const base = ler('src/components/ImportadorBase.vue')
const composable = ler('src/composables/useImportacaoExtrato.js')
const importadores = [
  ler('src/components/ImportadorExtrato.vue'),
  ler('src/components/ImportadorItau.vue'),
  ler('src/components/ImportadorBancoBrasil.vue'),
]

function trecho(fonte, inicio, fim) {
  const i = fonte.indexOf(inicio)
  assert.ok(i >= 0, `não achei: ${inicio}`)
  const j = fim ? fonte.indexOf(fim, i + inicio.length) : -1
  return fonte.slice(i, j > i ? j : undefined)
}

// ── Item 14: prévia resumida (módulo puro) ─────────────────────────────
test('prévia resume conta, natureza, quantidade, período e totais', () => {
  const previa = resumirPreviaImportacao([
    { data: '2026-12-10', valor: 150.5, descricao: 'PIX A', tipo: 'PIX recebido' },
    { data: '2026-12-02', valor: -40, descricao: 'Compra', tipo: 'PIX enviado' },
    { data: '2026-12-20', valor: 49.5, descricao: 'PIX B', tipo: 'PIX recebido' },
    { data: '', valor: 999, descricao: 'inválido', tipo: 'PIX recebido' },
  ], { nome: 'PagBank Empresa', titular: 'Bete', natureza: 'empresarial' }, 'PagBank')
  assert.equal(previa.contaNome, 'PagBank Empresa')
  assert.equal(previa.naturezaLabel, 'Empresarial (empresa)')
  assert.equal(previa.qtd, 3)
  assert.equal(previa.qtdEntradas, 2)
  assert.equal(previa.qtdSaidas, 1)
  assert.equal(previa.totalEntradas, 200)
  assert.equal(previa.totalSaidas, 40)
  assert.equal(previa.periodoLabel, '02/12/2026 a 20/12/2026')
  // regra vigente só é anunciada, não alterada: Pix empresa = Receita de Vendas
  assert.match(previa.avisoNatureza, /Pix recebido entra direto como Receita de Vendas/)
})

test('prévia de conta pessoal avisa que desconhecido vai para A classificar', () => {
  const previa = resumirPreviaImportacao(
    [{ data: '2026-12-01', valor: 10, descricao: 'PIX', tipo: 'PIX recebido' }],
    { nome: 'Itaú Pessoal', natureza: 'pessoal' }, 'Itaú'
  )
  assert.equal(previa.naturezaLabel, 'Pessoal')
  assert.equal(previa.periodoLabel, '01/12/2026')
  assert.match(previa.avisoNatureza, /"A classificar"/)
  assert.equal(resumirPreviaImportacao([], null, 'BB').qtd, 0)
})

test('nenhum importador grava direto: ler o arquivo só prepara a prévia', () => {
  for (const fonte of importadores) {
    assert.doesNotMatch(fonte, /importarLancamentosFinanceiros/)
    assert.match(fonte, /prepararPrevia\(lancamentos, arquivo\.name\)/)
    assert.match(fonte, /@confirmar-previa="confirmarPrevia"/)
    assert.match(fonte, /@cancelar-previa="cancelarPrevia"/)
    assert.match(fonte, /@classificar-agora="\$emit\('classificar-agora'\)"/)
    assert.doesNotMatch(fonte, /onDesfazer|@desfazer/)
  }
})

test('composable só grava ao confirmar; cancelar não grava nada', () => {
  const preparar = trecho(composable, 'function prepararPrevia', 'function cancelarPrevia')
  assert.doesNotMatch(preparar, /importarLancamentosFinanceiros/)
  const cancelar = trecho(composable, 'function cancelarPrevia', 'async function confirmarPrevia')
  assert.doesNotMatch(cancelar, /importarLancamentosFinanceiros/)
  assert.match(cancelar, /nada foi gravado/)
  const confirmar = trecho(composable, 'async function confirmarPrevia')
  // os lançamentos vão intactos para a importação existente (classificação igual)
  assert.match(confirmar, /s\.importarLancamentosFinanceiros\(lancamentosPendentes\)/)
})

test('ImportadorBase mostra a prévia completa e trava conta/arquivo nela', () => {
  for (const rotulo of ['Confira antes de importar', 'Nada foi gravado ainda', '>Conta<', 'Tipo / natureza',
    'Lançamentos no arquivo', '>Período<', 'Total de entradas', 'Total de saídas', 'previa.avisoNatureza']) {
    assert.ok(base.includes(rotulo), `prévia sem: ${rotulo}`)
  }
  assert.match(base, /@click="\$emit\('confirmar-previa'\)"/)
  assert.match(base, /@click="\$emit\('cancelar-previa'\)"/)
  assert.match(base, /:disabled="loading \|\| !!previa"/)
  assert.match(base, /:disabled="loading \|\| !contaId \|\| !!previa"/)
})

test('após importar há CTA Classificar agora (e o desfazer saiu do cartão)', () => {
  assert.match(base, /resultado\.importadosCount > 0" type="button" class="btn btn-primary btn-classificar" @click="\$emit\('classificar-agora'\)"/)
  assert.match(base, /Classificar agora/)
  assert.doesNotMatch(base, /\$emit\('desfazer'\)/)
  // os três bancos ligam o CTA na lista A classificar da aba
  assert.equal((financeiro.match(/@classificar-agora="abrirAClassificar\(\)"/g) || []).length, 3)
})

test('desfazer importação é persistente na aba, fora dos importadores', () => {
  const banner = trecho(financeiro, 'Desfazer a última importação', 'Passo 2: envio do arquivo')
  assert.match(banner, /v-if="s\.ultimaImportacao\?\.ids\?\.length"/)
  assert.match(banner, /Desfazer importação/)
  assert.match(banner, /@click="desfazerUltimaImportacao"/)
  const handler = trecho(financeiro, 'async function desfazerUltimaImportacao', 'function abrirAClassificar')
  assert.match(handler, /confirmar\.ask\(/)
  assert.match(handler, /await s\.desfazerUltimaImportacao\(\)/)
  // o banner não depende do banco selecionado (não está dentro de v-if de banco)
  assert.doesNotMatch(banner, /bancoImport/)
})

// ── Item 13: Ajustes ───────────────────────────────────────────────────
test('seções automáticas têm selo "salva na hora"', () => {
  assert.ok((ajustes.match(/aj-selo-auto/g) || []).length >= 10) // 9 selos + CSS
  for (const titulo of ['Logotipo', 'Comprovantes e cobrança', 'Lista de compras', 'PIN do Admin', 'Contas financeiras']) {
    assert.ok(ajustes.includes(`>${titulo}</h4>`), titulo)
  }
})

test('botões manuais mostram estado sujo e ficam desabilitados quando salvos', () => {
  for (const sujo of ['empresaSuja', 'perfisSujo', 'pubSujo', 'd1Sujo']) {
    assert.match(ajustes, new RegExp(`:class="\\{ 'is-sujo': ${sujo} \\}"`))
  }
  assert.match(ajustes, /:disabled="!empresaSuja"/)
  assert.match(ajustes, /alterações não salvas/)
  assert.match(ajustes, /Dados da empresa salvos/)
})

test('watch da store não sobrescreve formulário sujo', () => {
  assert.doesNotMatch(ajustes, /Object\.assign\(company, JSON\.parse/)
  assert.doesNotMatch(ajustes, /Object\.assign\(perfilConfig, JSON\.parse/)
  assert.match(ajustes, /mesclarSemDescartar\(company, companyBase, novoValor\)/)
  assert.match(ajustes, /mesclarSemDescartar\(perfilConfig, perfisBase, novoValor\)/)
  const mesclar = trecho(ajustes, 'function mesclarSemDescartar', 'const modoCompras')
  // só acompanha a store o campo que não foi editado localmente
  assert.match(mesclar, /if \(!difereAjustes\(formulario\[chave\], base\.value\[chave\]\)\)/)
})

test('ação automática não vira sujeira falsa e salvar limpa a base', () => {
  for (const campo of ['logo', 'mostrar_nome_logo', 'mostrar_hora_venda']) {
    assert.match(ajustes, new RegExp(`companyBase\\.value\\.${campo} =`))
  }
  assert.match(ajustes, /companyBase\.value = copiaAjustes\(company\)/)
  assert.match(ajustes, /taxasBase\.value = copiaAjustes\(taxasCaderneta\)/)
  assert.match(ajustes, /perfisBase\.value = copiaAjustes\(perfilConfig\)/)
  assert.match(ajustes, /pubBaseToken\.value = pub\.token/)
  assert.match(ajustes, /d1BaseToken\.value = token/)
})

test('trocar de seção com pendência avisa, com saída neutra que não descarta', () => {
  assert.match(ajustes, /@click="trocarAba\(m\.id\)"/)
  assert.match(ajustes, /aj-aba-dot/)
  const trocar = trecho(ajustes, 'async function trocarAba', 'function avisarAntesDeSair')
  assert.match(trocar, /confirmLabel: 'Salvar e trocar'/)
  assert.match(trocar, /alternativaLabel: 'Trocar sem salvar'/)
  assert.match(trocar, /cancelLabel: 'Ficar aqui'/)
  assert.match(trocar, /if \(!escolha\) return/)
  assert.match(trocar, /nada é descartado/)
})

test('sair da página com pendência avisa (beforeunload só quando sujo)', () => {
  const sair = trecho(ajustes, 'function avisarAntesDeSair', 'onBeforeUnmount')
  assert.match(sair, /if \(!algumaPendencia\.value\) return/)
  assert.match(sair, /evento\.preventDefault\(\)/)
  assert.match(ajustes, /addEventListener\('beforeunload', avisarAntesDeSair\)/)
  assert.match(ajustes, /removeEventListener\('beforeunload', avisarAntesDeSair\)/)
})
