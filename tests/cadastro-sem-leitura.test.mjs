// Cadastro abre direto editando (pedido de Yves, 2027-01-01): sem
// pré-visualização/modo leitura, sem botão Editar para habilitar os
// campos e sem faixa "você está editando" — em Receitas, Estoque,
// Clientes, item do Cardápio e catálogo de formas/embalagens.
// Cancelar/Salvar continuam, fechar sujo pergunta antes de descartar
// e o item do Cardápio continua salvando sozinho (autosave).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const receitas = ler('src/views/TabReceitas.vue')
const insumos = ler('src/views/TabInsumos.vue')
const clientes = ler('src/components/clientes/ClientesMiolo.vue')
const cardapio = ler('src/views/TabCardapio.vue')
const catalogo = ler('src/components/CatalogoFormasModal.vue')
const main = ler('src/assets/main.css')

const TELAS = { receitas, insumos, clientes, cardapio, catalogo }

test('nenhuma tela de cadastro tem modo leitura nem estado editando', () => {
  for (const [nome, fonte] of Object.entries(TELAS)) {
    assert.doesNotMatch(fonte, /modo-leitura|banner-edicao|ficha-campos/, nome)
    assert.doesNotMatch(fonte, /editandoItem|editando\.value|editando = true/, nome)
    assert.doesNotMatch(fonte, /Você está editando/, nome)
    assert.doesNotMatch(fonte, /<fieldset[^>]*:disabled/, nome)
  }
  // CSS global do modo leitura também saiu (sem código morto)
  assert.doesNotMatch(main, /modo-leitura|banner-edicao|ficha-campos/)
})

test('Receitas e Estoque: rodapé Cancelar/Salvar com descarte protegido', () => {
  // Cancelar fecha pelo useFormProtegido, que pergunta se houver
  // alteração não salva — o mesmo caminho da seta e do voltar
  assert.match(receitas, /fecharProtegido: fecharReceita/)
  assert.match(receitas, /@click="fecharReceita">Cancelar<\/button>/)
  assert.match(receitas, /@click="salvar">\s*<i v-if="saving"/)
  assert.match(insumos, /fecharProtegido: fecharDetalhe/)
  // rodapé é o RodapeSalvar único: cancelar/salvar/excluir ligados
  // nas mesmas funções de antes (fecharDetalhe pergunta se sujo)
  assert.match(insumos, /<RodapeSalvar :pode-excluir="!!form\.uuid" @excluir="excluir\(form\)" @cancelar="fecharDetalhe" @salvar="salvar" \/>/)
  // alerta de validade não some mais atrás do modo leitura
  assert.match(insumos, /v-if="statusValidade\(form\)" class="banner-validade"/)
})

test('Clientes: cadastro abre editando, Cancelar pergunta se sujo', () => {
  assert.match(clientes, /@click="fechaForm">Cancelar<\/button>/)
  assert.match(clientes, /@click="salvar">Salvar cliente<\/button>/)
  assert.match(clientes, /async function confirmarDescarte\(\)/)
})

test('item do Cardápio: abre editando, autosave e Concluído mantidos', () => {
  assert.match(cardapio, /function abrirItem\(uuid\) \{ expandido\.value = uuid \}/)
  assert.match(cardapio, /@click="fecharItem">Concluído<\/button>/)
  // autosave: fechar espera gravar o que ainda estava pendente
  assert.match(cardapio, /async function fecharItem\(\) \{[\s\S]*?await flushSalvar\(\)/)
  assert.match(cardapio, /statusSalvo === 'salvo'/)
  // prévia do cliente continua no topo do modal
  assert.match(cardapio, /Como o cliente vê/)
})

test('catálogo de formas: sem consulta, abre editando e sair sujo pergunta', () => {
  assert.doesNotMatch(catalogo, /cf-detalhe|cf-ficha|Ficha técnica/)
  assert.match(catalogo, /@click="voltar">Cancelar<\/button>/)
  assert.match(catalogo, /@click="salvar">Salvar<\/button>/)
  assert.match(catalogo, /title: 'Descartar alterações\?'/ )
  // salvou ou excluiu: volta pra lista, não pra uma tela de leitura
  assert.match(catalogo, /item\.value = null \/\/ salvou \(ou excluiu\): volta pra lista/)
})
