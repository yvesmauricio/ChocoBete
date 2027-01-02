// Importar: repetido só é repetido no mesmo banco + mesma conta.
// Registro antigo sem banco/conta compara com todos. Na prévia, os
// repetidos aparecem em lista expansível e só entram se marcados.
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { criarRegrasFinanceiras } from '../src/store/financeiroRegras.js'
import { resumirPreviaImportacao } from '../src/modules/previaImportacao.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const CONTAS = [
  { id: 'c-pag-1', nome: 'PagBank Empresa', banco: 'pagbank', titular: 'Yves', natureza: 'empresarial' },
  { id: 'c-pag-2', nome: 'PagBank Outra', banco: 'pagbank', titular: 'Yves', natureza: 'pessoal' },
  { id: 'c-itau', nome: 'Itaú Bete', banco: 'itau', titular: 'Elisabete', natureza: 'pessoal' },
]
const regras = () => criarRegrasFinanceiras({ contasFinanceiras: { value: CONTAS } })
const bruto = (extra = {}) => ({
  data: '2026-12-10', valor: 50, tipo: 'Pix recebido',
  descricao: 'PIX RECEBIDO MARIA', banco: 'pagbank', conta_id: 'c-pag-1', ...extra
})
const preparar = (r, lista) => lista.map(item => r.normalizarLancamentoFinanceiro(item))

test('mesma data/valor/descrição em outro banco não é repetido', () => {
  const r = regras()
  const existente = preparar(r, [bruto()])[0]
  const candidato = preparar(r, [bruto({ banco: 'itau', conta_id: 'c-itau' })])
  const plano = r.planejarImportacaoFinanceiro(candidato, [existente])
  assert.equal(plano.jaNoSistema.length, 0)
  assert.equal(plano.novos.length, 1)
  assert.notEqual(plano.novos[0].hash_duplicidade, existente.hash_duplicidade)
})

test('mesmo banco em outra conta não é repetido e não colide o hash', () => {
  const r = regras()
  const existente = preparar(r, [bruto()])[0]
  const candidato = preparar(r, [bruto({ conta_id: 'c-pag-2' })])
  const plano = r.planejarImportacaoFinanceiro(candidato, [existente])
  assert.equal(plano.jaNoSistema.length, 0)
  assert.equal(plano.paraImportar.length, 1)
  assert.notEqual(plano.paraImportar[0].hash_duplicidade, existente.hash_duplicidade)
})

test('mesmo banco e mesma conta: lista na prévia e só entra marcado', () => {
  const r = regras()
  const existente = preparar(r, [bruto()])[0]
  const candidato = preparar(r, [bruto()])

  const semMarcar = r.planejarImportacaoFinanceiro(candidato, [existente])
  assert.equal(semMarcar.jaNoSistema.length, 1)
  assert.equal(semMarcar.jaNoSistema[0].existente, existente)
  assert.equal(semMarcar.duplicados, 1)
  assert.equal(semMarcar.paraImportar.length, 0)

  const marcado = r.planejarImportacaoFinanceiro(candidato, [existente], { excecoes: ['0'] })
  assert.equal(marcado.duplicados, 0)
  assert.equal(marcado.excecoesImportadas.length, 1)
  assert.equal(marcado.paraImportar.length, 1)
  assert.equal(marcado.paraImportar[0].duplicado_excecao, true)
  assert.notEqual(marcado.paraImportar[0].hash_duplicidade, existente.hash_duplicidade)
})

test('registro antigo sem banco ou sem conta compara com todos', () => {
  const r = regras()
  const candidato = preparar(r, [bruto({ banco: 'itau', conta_id: 'c-itau' })])
  for (const legado of [
    { data: '2026-12-10', valor: 50, descricao: 'PIX RECEBIDO MARIA', descricao_original: 'PIX RECEBIDO MARIA' },
    { data: '2026-12-10', valor: 50, descricao: 'PIX RECEBIDO MARIA', descricao_original: 'PIX RECEBIDO MARIA', banco: 'pagbank' },
    { data: '2026-12-10', valor: 50, descricao: 'PIX RECEBIDO MARIA', descricao_original: 'PIX RECEBIDO MARIA', conta_id: 'c-pag-1' },
  ]) {
    const plano = r.planejarImportacaoFinanceiro(candidato, [legado])
    assert.equal(plano.jaNoSistema.length, 1)
    assert.equal(plano.jaNoSistema[0].legado, true)
    assert.equal(plano.paraImportar.length, 0)
    const marcado = r.planejarImportacaoFinanceiro(candidato, [legado], { excecoes: [0] })
    assert.equal(marcado.paraImportar.length, 1)
  }
})

test('repetido no arquivo também é item marcável, sem diálogo genérico', () => {
  const r = regras()
  const candidatos = preparar(r, [bruto(), bruto()])
  const semMarcar = r.planejarImportacaoFinanceiro(candidatos, [])
  assert.equal(semMarcar.novos.length, 1)
  assert.equal(semMarcar.repetidosArquivo.length, 1)
  assert.equal(semMarcar.paraImportar.length, 1)

  const marcado = r.planejarImportacaoFinanceiro(candidatos, [], { excecoes: ['1'] })
  assert.equal(marcado.paraImportar.length, 2)
  assert.equal(new Set(marcado.paraImportar.map(i => i.hash_duplicidade)).size, 2)

  // Depois de importar os dois, reimportar o arquivo lista os dois como
  // já no sistema — nada volta a entrar sem marcação.
  const reimport = r.planejarImportacaoFinanceiro(candidatos, marcado.paraImportar)
  assert.equal(reimport.jaNoSistema.length, 2)
  assert.equal(reimport.repetidosArquivo.length, 0)
  assert.equal(reimport.paraImportar.length, 0)
})

test('quantidade já gravada manda: segunda ocorrência pode ser gêmea nova', () => {
  const r = regras()
  const existente = preparar(r, [bruto()])[0]
  const candidatos = preparar(r, [bruto(), bruto()])
  const plano = r.planejarImportacaoFinanceiro(candidatos, [existente])
  assert.equal(plano.jaNoSistema.length, 1)
  assert.equal(plano.repetidosArquivo.length, 1)
  const marcado = r.planejarImportacaoFinanceiro(candidatos, [existente], { excecoes: ['1'] })
  assert.equal(marcado.paraImportar.length, 1)
  assert.notEqual(marcado.paraImportar[0].hash_duplicidade, existente.hash_duplicidade)
})

test('prévia resume N já no sistema com motivo e item visível', () => {
  const r = regras()
  const existente = { ...preparar(r, [bruto()])[0], categoria: 'Receita de Vendas' }
  const candidatos = preparar(r, [bruto(), bruto({ valor: 70, descricao: 'PIX RECEBIDO JOANA' })])
  const plano = r.planejarImportacaoFinanceiro(candidatos, [existente])
  const previa = resumirPreviaImportacao(candidatos, CONTAS[0], 'PagBank', plano)
  assert.equal(previa.qtd, 2)
  assert.equal(previa.qtdNovos, 1)
  assert.equal(previa.qtdJaNoSistema, 1)
  assert.equal(previa.jaNoSistema[0].descricao, 'PIX RECEBIDO MARIA')
  assert.equal(previa.jaNoSistema[0].dataLabel, '10/12/2026')
  assert.match(previa.jaNoSistema[0].motivo, /Já existe nesta conta/)
})

test('tela: lista expansível com checkbox e confirmação das exceções', () => {
  const base = ler('src/components/ImportadorBase.vue')
  const composable = ler('src/composables/useImportacaoExtrato.js')
  const store = ler('src/store.js')
  assert.match(base, /já no sistema/)
  assert.match(base, /repetidos neste arquivo/)
  assert.match(base, /:aria-expanded="gruposAbertos\[grupo\.id\]"/)
  assert.match(base, /type="checkbox"/)
  assert.match(base, /Marque só se for uma transação diferente/)
  assert.match(base, /\$emit\('confirmar-previa', \[\.\.\.excecoesSelecionadas\]\)/)
  assert.match(composable, /analisarImportacaoFinanceiros/)
  assert.match(composable, /excecoesDuplicados/)
  assert.match(store, /async function analisarImportacaoFinanceiros/)
  assert.match(store, /planejarImportacaoFinanceiro\(preparados, existentes, \{ excecoes: excecoesDuplicados \}\)/)
  assert.doesNotMatch(store, /Possíveis transações gêmeas/)
})
