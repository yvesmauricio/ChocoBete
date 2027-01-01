// Cabeçalho da tela cheia/balcão do Cardápio (2026-12-31):
// linha 1 = voltar + título Cardápio + Compartilhar (44px) + Editar,
// iguais no Admin e na Bete (standalone); linha 2 = segmented
// Padrão|Festa em largura total. Travado, o botão continua Editar com
// cadeado: segurar 1s destrava e abre a edição, toque curto só avisa.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Etapa 2: a tela cheia virou BalcaoCardapio (props/emits); o pai
// (TabCardapio) só liga os eventos e decide origem/publicação.
const vue = readFileSync(new URL('../src/components/cardapio/BalcaoCardapio.vue', import.meta.url), 'utf8')
const pai = readFileSync(new URL('../src/views/TabCardapio.vue', import.meta.url), 'utf8')
const kits = readFileSync(new URL('../src/components/cardapio/KitsCardapio.vue', import.meta.url), 'utf8')
const barra = vue.slice(vue.indexOf('cp-fullscreen-barra'), vue.indexOf('cp-fullscreen-iframe'))

function regra(seletor) {
  const i = vue.indexOf(seletor)
  assert.ok(i >= 0, `seletor não encontrado: ${seletor}`)
  const abre = vue.indexOf('{', i)
  const fecha = vue.indexOf('}', abre)
  return vue.slice(abre + 1, fecha)
}

test('linha 1: voltar, título e ações; linha 2: segmented depois', () => {
  const linha = barra.indexOf('cp-fs-linha')
  const voltar = barra.indexOf('<BotaoVoltar')
  const titulo = barra.indexOf('cp-fs-titulo')
  const compartilhar = barra.indexOf('cp-fs-btn--compartilhar')
  const editar = barra.indexOf('cp-fs-btn--editar')
  const segmented = barra.indexOf('cp-fs-switch"')
  assert.ok(linha >= 0 && linha < voltar && voltar < titulo, 'voltar + título à esquerda')
  assert.ok(titulo < compartilhar && compartilhar < editar, 'Compartilhar antes do Editar, à direita')
  assert.ok(editar < segmented, 'segmented Padrão/Festa é a segunda linha')
  assert.match(barra, /<h2 class="cp-fs-titulo">Cardápio<\/h2>/, 'título nos dois perfis, sem v-if standalone')
  assert.doesNotMatch(barra, /v-if="props\.standalone" class="cp-fs-titulo"/)
})

test('Compartilhar e Editar sem condição de perfil', () => {
  assert.match(barra, /aria-label="Compartilhar"[^>]*@click="compartilharAberto = true"/)
  assert.doesNotMatch(barra, /standalone[^>]*compartilharAberto|compartilharAberto[^>]*standalone/)
  // Editar só alterna pelo cadeado do balcão, nunca pelo perfil
  assert.match(barra, /v-if="!travado" class="cp-fs-btn cp-fs-btn--editar" @click="emit\('editar'\)"/)
})

test('travado continua Editar com cadeado, sem pílula Segure 1s', () => {
  assert.match(barra, /cp-fs-btn--editar cp-fs-btn--travado/)
  assert.match(barra, /fa-lock"><\/i> Editar/)
  assert.doesNotMatch(barra, />\s*Segure 1s\s*</, 'rótulo Segure 1s saiu da barra')
  assert.doesNotMatch(vue, /cp-fs-btn--trava\b/)
})

test('segurar 1s destrava e abre a edição; toque curto só avisa', () => {
  const js = vue.slice(vue.indexOf('function iniciarDestrave'), vue.indexOf('// Recuperação da tela cheia'))
  assert.match(js, /setTimeout\(\(\) => \{[\s\S]*?emit\('editar'\)[\s\S]*?\}, 1000\)/)
  assert.match(js, /function soltarDestrave\(\) \{[\s\S]*?notify\?\.\('Segure 1s para editar', 'warning'\)/)
  assert.match(barra, /@pointerup="soltarDestrave"/)
  assert.match(barra, /@pointerleave="cancelarDestrave"/, 'arrastar pra fora cancela sem avisar')
})

test('alvos de 44px e segmented em largura total', () => {
  assert.match(regra('.cp-fullscreen-barra {'), /flex-direction: column/)
  assert.match(regra('.cp-fs-btn {'), /width: 44px; height: 44px/, 'Compartilhar 44px')
  assert.match(regra('.cp-fs-btn--editar {'), /min-width: 44px; height: 44px/)
  assert.match(regra('.cp-fs-switch {'), /width: 100%/)
  const btn = regra('.cp-fs-switch-btn {')
  assert.match(btn, /flex: 1 1 0/)
  assert.match(btn, /height: 44px/)
  assert.doesNotMatch(vue, /@media \(max-width: 420px\) \{ \.cp-fs-titulo/, 'título não some em 360px')
})

test('Etapa 2: balcão e kits por props/emits, sem aba/perfil', () => {
  for (const fonte of [vue, kits]) {
    assert.doesNotMatch(fonte, /s\.tab|standalone/, 'componente não lê aba ativa nem perfil')
  }
  // balcão: props e emits combinados, pai liga todos os eventos
  assert.match(vue, /defineProps\(\{[\s\S]*?cardapioAtivo:[\s\S]*?html:[\s\S]*?travado:[\s\S]*?gerando:[\s\S]*?publicacaoDisponivel:[\s\S]*?publicando:/)
  assert.match(vue, /defineEmits\(\['voltar', 'editar', 'trocar', 'enviar', 'abrir-online', 'atualizar-link', 'acao-vazio'\]\)/)
  assert.match(pai, /<BalcaoCardapio v-if="telaCheiaAberta" :cardapio-ativo="cardapioAtivo" :html="htmlBalcao"/)
  assert.match(pai, /:travado="modoBalcaoTravado" :gerando="gerandoPedidoInterativo"/)
  assert.match(pai, /@voltar="fecharTelaCheia" @editar="editarDaTelaCheia" @trocar="trocarCardapio"/)
  assert.match(pai, /@enviar="enviarAoCliente" @abrir-online="abrirCardapioOnline" @atualizar-link="atualizarLinkDaFolha"/)
  // folha compartilhar: enviar/abrir fecham antes; atualizar só fecha
  // quando o pai termina de publicar (andamento visível na folha)
  assert.match(vue, /function enviar\(\) \{ compartilharAberto\.value = false; emit\('enviar'\) \}/)
  assert.match(vue, /emit\('atualizar-link', \(\) => \{ compartilharAberto\.value = false \}\)/)
  assert.match(pai, /async function atualizarLinkDaFolha\(aoTerminar\) \{\s+await publicarLinkCardapioInterativo\(\)\s+aoTerminar\?\.\(\)/)
  // folha cp-fs-folha-* é a mesma do Imprimir do editor: um CSS só,
  // importado scoped pelos dois (sem duplicar nem vazar global)
  assert.match(vue, /<style scoped src="\.\/folha-opcoes-cardapio\.css"><\/style>/)
  assert.match(pai, /<style scoped src="\.\.\/components\/cardapio\/folha-opcoes-cardapio\.css"><\/style>/)
  // kits: invólucro recebe itens e emite fechar/salvo; origem fica no pai
  assert.match(kits, /<KitsMontaveisModal :itens="itens" @close="emit\('fechar'\)" @salvo="\(k, c\) => emit\('salvo', k, c\)" @cadastrar-receita="emit\('cadastrar-receita'\)" \/>/)
  assert.match(kits, /defineEmits\(\['fechar', 'salvo', 'cadastrar-receita'\]\)/)
  assert.match(pai, /<KitsCardapio v-if="kitsModalAberto" :itens="itensParaKits" @fechar="fecharKits"/)
})
