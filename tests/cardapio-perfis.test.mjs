// Cardápio idêntico nos dois perfis (2026-12-31): edição e tela cheia
// sem override .cp-bete/.cp-fs-bete/caderninho — mesmo cabeçalho,
// título sans, segmented Padrão|Festa e botões. E voltar de barra de
// título é sempre o BotaoVoltar único (sem borda), no app inteiro.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
const cardapio = ler('src/views/TabCardapio.vue')
const balcao = ler('src/components/cardapio/BalcaoCardapio.vue') // Etapa 2: tela cheia extraída

test('Cardápio sem override visual de perfil', () => {
  assert.doesNotMatch(cardapio + balcao, /cp-bete|cp-fs-bete|cad-hdr|cad-spiral|font-hand/)
  assert.match(cardapio, /<TelaHeader titulo="Cardápio" voltar :ao-voltar="voltarDaEdicao" \/>/,
    'edição usa o TelaHeader único nos dois perfis')
  assert.doesNotMatch(cardapio, /v-if="props\.standalone"[^>]*>\s*<div class="cad-/)
  assert.match(cardapio, /<BalcaoCardapio v-if="telaCheiaAberta"/, 'pai só abre/fecha o balcão')
  assert.match(balcao, /<div class="cp-fullscreen">/, 'tela cheia sem classe de perfil')
})

test('título da tela cheia na fonte padrão e segmented único', () => {
  const titulo = balcao.match(/\.cp-fs-titulo \{([^}]*)\}/)[1]
  assert.match(titulo, /font: var\(--titulo-peso\) var\(--titulo-tamanho\)\/var\(--titulo-linha\) var\(--titulo-fonte\)/, 'mesmo título único das telas')
  const ativo = balcao.match(/\.cp-fs-switch-btn\.active \{([^}]*)\}/)[1]
  assert.match(ativo, /background: var\(--ink\); color: var\(--surface\)/)
  assert.equal(balcao.match(/\.cp-fs-switch-btn\.active/g).length, 1, 'uma regra só pro Padrão/Festa ativo')
  assert.equal(balcao.match(/\.cp-fs-btn \{/g).length, 1, 'Compartilhar/Editar com um estilo só')
  assert.doesNotMatch(cardapio + balcao, /cp-fs-switch-thumb/, 'CSS morto do segmented removido')
})

test('voltar de barra de título é o BotaoVoltar único, sem borda', () => {
  const arquivos = []
  const varrer = (dir) => {
    for (const nome of readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })) {
      if (nome.isDirectory()) varrer(`${dir}/${nome.name}`)
      else if (nome.name.endsWith('.vue')) arquivos.push(`${dir}/${nome.name}`)
    }
  }
  varrer('src')
  // Seta de voltar fora do BotaoVoltar só em botão com texto (rodapé/folha)
  for (const arquivo of arquivos) {
    if (arquivo.endsWith('BotaoVoltar.vue')) continue
    for (const linha of ler(arquivo).split('\n')) {
      if (!linha.includes('fa-arrow-left')) continue
      // rodapé de passo (btn de ação) não é barra de título
      if (arquivo.endsWith('EtqRodape.vue')) continue
      assert.match(linha, /Voltar/, `${arquivo}: seta de voltar sem texto fora do BotaoVoltar: ${linha.trim()}`)
    }
  }
  const botao = ler('src/components/BotaoVoltar.vue')
  assert.match(botao, /border: 0;/, 'voltar único sem borda')
  for (const arquivo of [
    'src/components/BaseModal.vue', 'src/components/DiaProducao.vue',
    'src/components/etiquetas/EtqTopo.vue', 'src/components/painel/PainelCabecalho.vue',
    'src/views/TabCaderneta.vue', 'src/views/TabInsumos.vue', 'src/views/TabVendasConsulta.vue',
  ]) {
    assert.match(ler(arquivo), /<BotaoVoltar/, `${arquivo} usa o voltar único`)
  }
})
