// Conta arquivada (Itaú que não usa mais) + aba Importar limpa:
// arquivar some do importar/escolhas sem tocar em histórico/MEI, é
// reversível, e o fluxo de importar é um cartão só (conta → arquivo →
// conferir), sem cartão de situação por banco empilhado.
import 'fake-indexeddb/auto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { criarRegrasFinanceiras } from '../src/store/financeiroRegras.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const financeiro = ler('src/views/TabFinanceiro.vue')
const ajustes = ler('src/views/TabAjustes.vue')
const base = ler('src/components/ImportadorBase.vue')
const store = ler('src/store.js')

const CONTAS = [
  { id: 'c-pag', nome: 'PagBank Empresa', banco: 'pagbank', titular: 'Yves', natureza: 'empresarial', papel: '' },
  { id: 'c-itau', nome: 'Itaú Bete', banco: 'itau', titular: 'Elisabete', natureza: 'pessoal', papel: '' },
]
const regrasCom = (contas) => criarRegrasFinanceiras({ contasFinanceiras: { value: contas } })

test('arquivar marca a conta sem apagar cadastro nem natureza (histórico/MEI intactos)', () => {
  const r = regrasCom([])
  const arquivadas = r.alternarArquivamentoConta(CONTAS, 'c-itau', true, '2027-01-01')
  const itau = arquivadas.find(c => c.id === 'c-itau')
  assert.equal(itau.arquivada, true)
  assert.equal(itau.arquivada_em, '2027-01-01')
  assert.equal(itau.natureza, 'pessoal')
  assert.equal(itau.nome, 'Itaú Bete')
  // a outra conta não muda e a lista original não é mutada
  assert.equal(arquivadas.find(c => c.id === 'c-pag').arquivada, undefined)
  assert.equal(CONTAS[1].arquivada, undefined)
  // restaurar volta ao estado ativo, sem resíduo
  const restauradas = r.alternarArquivamentoConta(arquivadas, 'c-itau', false)
  assert.equal(restauradas.find(c => c.id === 'c-itau').arquivada, false)
  assert.equal(restauradas.find(c => c.id === 'c-itau').arquivada_em, '')
})

test('normalização preserva arquivada e limpa a data ao restaurar', () => {
  const r = regrasCom([])
  const n = r.normalizarContaFinanceira({ ...CONTAS[1], arquivada: true, arquivada_em: '2027-01-01' })
  assert.equal(n.arquivada, true)
  assert.equal(n.arquivada_em, '2027-01-01')
  const ativa = r.normalizarContaFinanceira({ ...CONTAS[1], arquivada_em: '2027-01-01' })
  assert.equal(ativa.arquivada, false)
  assert.equal(ativa.arquivada_em, '')
})

test('conta arquivada some do importar/escolhas, mas resolve o histórico', () => {
  const r0 = regrasCom([])
  const contas = r0.alternarArquivamentoConta(CONTAS, 'c-itau', true, '2027-01-01')
    .map(c => r0.normalizarContaFinanceira(c))
  const r = regrasCom(contas)
  // importar/escolhas: só ativas
  assert.deepEqual(r.getContasFinanceirasPorBanco('itau'), [])
  assert.equal(r.getContasFinanceirasPorBanco('pagbank').length, 1)
  // histórico: por id e por banco (sem conta_id) a arquivada ainda resolve
  assert.equal(r.getContaFinanceiraById('c-itau').natureza, 'pessoal')
  assert.equal(r.resolverContaFinanceira({ conta_id: 'c-itau', banco: 'itau' }).id, 'c-itau')
  assert.equal(r.resolverContaFinanceira({ banco: 'itau' }).id, 'c-itau')
  // lançamento antigo normalizado mantém conta/natureza da época
  const antigo = r.normalizarLancamentoFinanceiro({
    data: '2026-02-10', valor: 50, tipo: 'Pix recebido',
    descricao: 'PIX RECEBIDO CLIENTE', banco: 'itau', conta_id: 'c-itau',
    categoria: 'Receita de Vendas', natureza: 'entrada',
  })
  assert.equal(antigo.conta_id, 'c-itau')
  assert.equal(antigo.conta_natureza, 'pessoal')
  assert.equal(antigo.categoria, 'Receita de Vendas')
})

test('store arquiva pela mesma porta que salva contas (config + sync)', () => {
  assert.match(store, /function arquivarContaFinanceira\(id, arquivada\) \{\s*saveContasFinanceiras\(alternarArquivamentoConta\(/)
  assert.match(store, /saveContasFinanceiras, arquivarContaFinanceira,/)
  // navegação direta pra lista de contas (gerenciar), sem abrir modal de nova
  assert.match(store, /ajustes: \['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor'\]/)
})

test('Ajustes: ativa arquiva, arquivada fica recolhida e restaura', () => {
  assert.match(ajustes, /v-for="conta in contasAtivas"/)
  assert.match(ajustes, /@click="arquivarConta\(conta\)"/)
  assert.match(ajustes, /Contas arquivadas/)
  assert.match(ajustes, /v-for="conta in contasArquivadas"/)
  assert.match(ajustes, /@click="restaurarConta\(conta\)"/)
  // confirmação diz que histórico/MEI ficam e que dá para restaurar
  assert.match(ajustes, /histórico e o MEI dos meses passados ficam intactos/)
  assert.match(ajustes, /s\.arquivarContaFinanceira\(conta\.id, true\)/)
  assert.match(ajustes, /s\.arquivarContaFinanceira\(conta\.id, false\)/)
  // excluir só na arquivada (arquivar é o caminho normal)
  const ativas = ajustes.slice(ajustes.indexOf('v-for="conta in contasAtivas"'), ajustes.indexOf('Adicionar conta'))
  assert.doesNotMatch(ativas, /removerConta/)
})

test('Importar: visual da referência, seletor segmentado e situação do selecionado', () => {
  const aba = financeiro.slice(financeiro.indexOf('ABA: IMPORTAR'), financeiro.indexOf("abaAtiva === 'lancamentos'"))
  assert.match(aba, /<h3 class="im-titulo">Importar extrato<\/h3>/)
  assert.match(aba, /class="im-card im-fluxo"/)
  assert.match(aba, /v-if="situacaoBancos\.length > 1" class="im-bancos"/)
  assert.match(aba, /class="im-banco-btn"/)
  assert.match(aba, /class="im-banco-ponto"/)
  assert.match(aba, /Atualizado até/)
  assert.match(aba, /situacaoBancoSelecionado/)
  assert.match(aba, /Conta que não usa mais pode ser arquivada/)
  assert.match(aba, /@click="gerenciarContas">Gerenciar contas</)
  // sem passos/subtítulo nem cartões antigos empilhados
  assert.doesNotMatch(aba, /im-passos|im-sub|im-banco-chip|ib-banco|Escolha o banco|Situação do extrato|im-passo-cab/)
  // ações secundárias e excluir recolhido continuam na aba
  assert.match(aba, /lançamentos sem categoria|lançamento sem categoria/)
  assert.match(aba, /class="im-pendencia"/)
  assert.match(aba, /Excluir extratos importados/)
  // vazio distingue conta arquivada de nenhuma conta
  assert.match(aba, /Nenhuma conta ativa para importar/)
  assert.match(aba, /temContasArquivadas/)
})

test('ImportadorBase: conta única aparece sem select; escolha só com mais de uma', () => {
  assert.match(base, /v-if="contas\?\.length === 1" class="conta-unica"/)
  assert.match(base, /v-else class="fg"/)
  assert.match(base, /Conta de destino/)
  // upload vertical da referência e sem cartão dentro de cartão
  assert.match(base, /class="upload-card"/)
  assert.match(base, /flex-direction: column; align-items: center/)
  assert.match(base, /Você confere antes de gravar\. Repetido só entra se você marcar\./)
  assert.doesNotMatch(base, /sheet-card|sheet-body|upload-chevron/)
})

test('filtro de banco das Movimentações mantém banco arquivado com histórico', () => {
  assert.match(financeiro, /getContasFinanceirasPorBanco\(id, \{ incluirArquivadas: true \}\)/)
})
