// Painel da Bete (pedido de Yves, 01/01): respiro/hierarquia SaaS,
// Pix expandido e Cobranças visíveis mantidos, sem telefone/chave
// mascarada com asterisco no Pix.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const cad = ler('src/views/TabCaderneta.vue')
const hoje = ler('src/components/CartaoHoje.vue')

test('Pix sem telefone/chave mascarada, expandido por padrão', () => {
  assert.doesNotMatch(cad, /chavePixMascarada|cd-pix-recebe|cad-pix-recebe|Recebe em/)
  assert.match(cad, /const pixAberto = ref\(true\)/)
  assert.match(cad, /Cobrar com Pix/)
  assert.match(cad, /Copiar código/)
})

test('Cobranças visível na barra inferior, sem custo/margem no dashboard', () => {
  assert.match(cad, /class="cd-acao cd-acao--cobrar" @click="irParaResumo\(\)"/)
  assert.match(cad, /<strong>Cobranças<\/strong>/)
  const dash = cad.slice(cad.indexOf("tela === 'dashboard'"), cad.indexOf("tela === 'cardapio'"))
    .replace(/<!--[\s\S]*?-->/g, '')
  assert.doesNotMatch(dash, /custo|margem|lucro/i)
})

test('respiro, atalhos agrupados e rótulos sem reticências', () => {
  assert.match(cad, /\.cd-corpo \{[^}]*gap: 16px/)
  assert.match(cad, /\.cd-atalhos \{[^}]*border-radius: var\(--r-lg\)[^}]*overflow: hidden/)
  assert.match(cad, /\.cd-atalho:nth-child\(odd\) \{ border-right:/)
  assert.doesNotMatch(cad, /^\.cd-[^{]*\{[^}]*text-overflow: ellipsis/m)
  assert.doesNotMatch(hoje, /\.hoje--tile \.hoje-txt strong \{[^}]*ellipsis/)
})
