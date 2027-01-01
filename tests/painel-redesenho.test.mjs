// Painel Admin redesenhado (pedido de Yves, captura 01/01): menos
// congestionado e vendável — KPIs num cartão, ações em grade, atenção
// agrupada, cardápio num bloco e FAB sem cobrir botões.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const dia = ler('src/components/painel/PainelDia.vue')
const atencao = ler('src/components/painel/PainelAtencao.vue')
const painel = ler('src/views/TabPainel.vue')

test('KPIs num cartão só e ações principais em grade compacta', () => {
  assert.match(dia, /\.dia-kpis \{[^}]*border-radius: var\(--r-xl\)/)
  assert.match(dia, /\.dia-kpi \+ \.dia-kpi \{ border-left:/)
  assert.match(dia, /class="dia-acoes" aria-label="Ações principais"/)
  assert.match(dia, /grid-template-columns: repeat\(auto-fit, minmax\(96px, 1fr\)\)/)
  // sem subtítulo óbvio repetido nos atalhos
  assert.doesNotMatch(dia, /Itens, preços e fotos — direto na edição/)
  assert.doesNotMatch(dia, /atalhoPerfil\.descricao/)
})

test('atenção agrupada e cardápio num bloco só', () => {
  assert.match(atencao, /\.at-pilha \{[^}]*border-radius: var\(--r-xl\)/)
  assert.match(atencao, /\.at-linha \+ \.at-linha \{ border-top:/)
  assert.match(painel, /class="pn-cardapio" aria-label="Cardápio"/)
  assert.match(painel, /\.pn-cardapio :deep\(\.lk\) \{[^}]*border-top:/)
})

test('respiro inferior passa do FAB: botão do fim nunca fica coberto', () => {
  assert.match(painel, /\.painel-content \{ padding: 0 0 calc\(var\(--fab-size\) \+ 88px\)/)
  assert.match(painel, /\.pn-corpo \{[^}]*gap: 20px/)
})
