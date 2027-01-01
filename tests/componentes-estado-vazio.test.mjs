// Etapa 5 dos componentes únicos (2027-01-01), frente Estado Vazio +
// Compras: EstadoVazio/Stepper em ui/ e migração sem mudança visual —
// Painel (steppers de Compras + convite), Produção, Financeiro,
// Insumos, Briefing, Kits e o trio Saúde/Guia/Conciliação.
// mo/rs/im-vazio do Financeiro NÃO couberam em variante nenhuma sem
// mudar o visual (cartão/ícone próprios) e seguem como estavam.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const estadoVazio = ler('src/components/ui/EstadoVazio.vue')
const stepper = ler('src/components/ui/Stepper.vue')
const painel = ler('src/views/TabPainel.vue')
const producao = ler('src/views/TabProducao.vue')
const financeiro = ler('src/views/TabFinanceiro.vue')
const insumos = ler('src/views/TabInsumos.vue')
const briefing = ler('src/views/TabBriefing.vue')
const kits = ler('src/components/KitsMontaveisModal.vue')
const trio = {
  'SaudeFinanceira.vue': ler('src/components/SaudeFinanceira.vue'),
  'GuiaNegocio.vue': ler('src/components/GuiaNegocio.vue'),
  'ConciliacaoVendas.vue': ler('src/components/ConciliacaoVendas.vue'),
}
const contar = (fonte, trecho) => fonte.split(trecho).length - 1

function propsDe(fonte) {
  const bloco = fonte.match(/defineProps\(\{([\s\S]*?)\n\}\)/)[1]
  return [...bloco.matchAll(/^ {2}(\w+):/gm)].map(m => m[1])
}

test('EstadoVazio: contrato (props, slot de ações, 5 variantes)', () => {
  assert.deepEqual(propsDe(estadoVazio), ['icone', 'titulo', 'texto', 'variante'])
  assert.match(estadoVazio, /variante: \{ type: String, default: 'cartao' \}/)
  assert.match(estadoVazio, /<i v-if="icone" :class="icone" aria-hidden="true"><\/i>/)
  assert.match(estadoVazio, /<h3 v-if="titulo">\{\{ titulo \}\}<\/h3>/)
  assert.match(estadoVazio, /<p v-if="texto">\{\{ texto \}\}<\/p>\n {4}<slot \/>/)
  for (const v of ['cartao', 'destaque', 'simples', 'mini', 'convite']) {
    assert.match(estadoVazio, new RegExp(`\\.estado-vazio--${v} \\{`), v)
  }
  // cartao = antigo .app-empty/.empty global já com o override final
  assert.match(estadoVazio, /\.estado-vazio--cartao \{\n {2}gap: 10px; margin: 16px; padding: 32px 24px;/)
  assert.match(estadoVazio, /\.estado-vazio--cartao \{[^}]*border: 1px solid var\(--border\); border-radius: var\(--r-lg\);/)
  // destaque = trio sf/gn/cv-vazio, que era idêntico nos três
  assert.match(estadoVazio, /\.estado-vazio--destaque \{ gap: 0; padding: 36px 20px; \}/)
  assert.match(estadoVazio, /\.estado-vazio--destaque i \{ font-size: var\(--fs-7xl\); color: var\(--gold-dark\); margin-bottom: 10px; \}/)
  // convite = antigo .lc-vazio das Compras
  assert.match(estadoVazio, /\.estado-vazio--convite \{ gap: 12px; padding: 36px 20px 24px; \}/)
  assert.match(estadoVazio, /\.estado-vazio--convite p \{ max-width: 30ch; font-size: var\(--fs-lg\); \}/)
})

test('Stepper: contrato (v-model, props, emits, slots, variante compras)', () => {
  assert.match(stepper, /defineModel\(\{ type: Number, default: 0 \}\)/)
  assert.deepEqual(propsDe(stepper),
    ['min', 'max', 'passo', 'unidade', 'rotulo', 'editavel', 'repetir', 'variante'])
  assert.match(stepper, /defineEmits\(\['change', 'invalido'\]\)/)
  for (const slot of ['menos', 'valor', 'sub', 'mais']) {
    assert.match(stepper, new RegExp(`<slot name="${slot}">`), slot)
  }
  // trava nos limites e emite o delta (é o que as Compras consomem)
  assert.match(stepper, /desabilitaMenos = computed\(\(\) => travaLimites\.value && Number\(modelo\.value\) <= props\.min\)/)
  assert.match(stepper, /emit\('change', novo, \{ origem: 'passo', delta: limpo\(novo - atual\) \}\)/)
  // compras = antigo .lc-stepper/.lc-step-btn/.lc-step-val do Painel
  assert.match(stepper, /\.stepper--compras \{\n {2}gap: 2px; padding: 3px; background: var\(--bg\);/)
  assert.match(stepper, /\.stepper--compras \.stepper-btn \{\n {2}width: 34px; height: 34px; border: none; background: var\(--surface\);/)
  assert.match(stepper, /\.stepper--compras \.stepper-val \{\n {2}min-width: 54px; max-width: 76px;/)
  assert.match(stepper, /\.stepper--compras \.stepper-btn:disabled \{ box-shadow: none; \}/)
})

test('Painel › Compras: steppers por delta, sem v-model (não duplica)', () => {
  assert.equal(contar(painel, '<Stepper variante="compras"'), 2)
  // valor: passo 5, mínimo 5, R$ + "peça assim"
  assert.match(painel, /<Stepper variante="compras" :model-value="item\.custoEstimado" :passo="5" :min="5"\n {20}rotulo="valor da compra" @change="\(_novo, \{ delta \}\) => ajustarValorCompra\(item, delta\)">/)
  assert.match(painel, /<template #valor>\{\{ R\$\(item\.custoEstimado\) \}\}<\/template>/)
  assert.match(painel, /<template #sub>peça assim<\/template>/)
  // embalagens: mínimo 1, qtd (0 vira 1, como antes) + nome/plural
  assert.match(painel, /<Stepper variante="compras" :model-value="item\.embalagensFinal > 0 \? item\.embalagensFinal : 1" :min="1"\n {20}rotulo="embalagens" @change="\(_novo, \{ delta \}\) => ajustarEmbalagens\(item, delta\)">/)
  assert.match(painel, /<template #sub>\{\{ item\.embalagensFinal === 1 \? item\.nomeEmb : item\.nomeEmbPlural \}\}<\/template>/)
  // ícones de sempre nos slots −/+
  assert.equal(contar(painel, '<template #menos><i class="fas fa-minus"></i></template>'), 2)
  assert.equal(contar(painel, '<template #mais><i class="fas fa-plus"></i></template>'), 2)
  // quem grava é o handler por delta: v-model aqui somaria duas vezes
  assert.doesNotMatch(painel, /<Stepper[^>]*v-model/)
  // handlers intactos (clamp e recálculo de sempre)
  assert.match(painel, /function ajustarValorCompra\(item, delta\) \{\n {2}const novoValor = Math\.max\(5, Math\.round\(\(item\.custoEstimado \|\| 0\) \+ delta\)\)/)
  assert.match(painel, /function ajustarEmbalagens\(item, delta\) \{\n {2}const atual = item\.embalagensFinal \|\| item\.embalagens \|\| 1/)
  // foco visível do botão −/+ preservado sobre o componente
  assert.match(painel, /\.lc-right :deep\(\.stepper-btn:focus-visible\)/)
  // CSS/template mortos fora
  assert.doesNotMatch(painel, /lc-stepper|lc-step-btn|lc-step-val/)
})

test('Painel › Compras: vazio convite, botões no slot com o CSS deles', () => {
  assert.match(painel, /<EstadoVazio v-if="!listaCompras\.length" variante="convite" icone="fas fa-basket-shopping"/)
  assert.match(painel, /'Lista vazia\. Adicione um item ou puxe sugestões da sua produção recente\.'/)
  assert.match(painel, /<button v-if="!s\.produtos\.length" type="button" class="lc-vazio-btn lc-vazio-btn--pri" @click="cadastrarInsumo">/)
  assert.match(painel, /<button type="button" class="lc-vazio-btn lc-vazio-btn--pri" @click="mostrarSeletorItem = true">/)
  assert.match(painel, /<button type="button" class="lc-vazio-btn" @click="atualizarSugestoes\(\)">/)
  assert.match(painel, /\.lc-vazio-acoes \{ display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 4px; \}/)
  assert.match(painel, /\.lc-vazio-btn--pri \{/)
  assert.doesNotMatch(painel, /class="lc-vazio"|\.lc-vazio \{|\.lc-vazio > i|\.lc-vazio p \{/)
  assert.match(painel, /import EstadoVazio from '\.\.\/components\/ui\/EstadoVazio\.vue'/)
  assert.match(painel, /import Stepper from '\.\.\/components\/ui\/Stepper\.vue'/)
})

test('Financeiro: app-empty x2 vira cartao, empty-mini vira mini', () => {
  assert.equal(contar(financeiro, '<EstadoVazio'), 3)
  assert.match(financeiro, /<EstadoVazio v-if="!lancamentosFiltrados\.length" variante="cartao" icone="fas fa-inbox"\n {8}titulo="Nenhum lançamento"/)
  assert.match(financeiro, /<button v-if="!s\.financeiro\.length && !temAlgumBancoConfigurado" type="button" class="btn btn-primary btn-sm mt-12" @click="cadastrarConta">/)
  assert.match(financeiro, /<button v-else-if="!s\.financeiro\.length" type="button" class="btn btn-primary btn-sm mt-12" @click="abaAtiva = 'importar'">/)
  assert.match(financeiro, /<EstadoVazio v-if="!relatorioAnualMeses\.length" variante="cartao" icone="fas fa-chart-bar"/)
  assert.match(financeiro, /<EstadoVazio v-if="!dadosRelMensal" variante="mini"/)
  assert.doesNotMatch(financeiro, /class="app-empty"|class="empty-mini"|\.empty-mini \{/)
  assert.match(financeiro, /import EstadoVazio from '\.\.\/components\/ui\/EstadoVazio\.vue'/)
  // não couberam sem mudar o visual: cartão/ícone próprios, ficam
  assert.match(financeiro, /class="im-card im-vazio"/)
  assert.match(financeiro, /class="rs-vazio"/)
  assert.match(financeiro, /class="mo-vazio"/)
  assert.match(financeiro, /\.im-vazio-icone \{/)
  assert.match(financeiro, /\.rs-vazio \{[^}]*border: 1px dashed/)
  assert.match(financeiro, /\.mo-vazio \{/)
})

test('Insumos: .empty x2 vira cartao, botões e handlers de sempre', () => {
  assert.equal(contar(insumos, '<EstadoVazio'), 2)
  assert.match(insumos, /<EstadoVazio v-else-if="filtrosAtivos" variante="cartao" icone="fas fa-filter-circle-xmark" titulo="Nada neste filtro">/)
  assert.match(insumos, /<button class="btn btn-secondary mt-12" @click="limparFiltros">/)
  assert.match(insumos, /<EstadoVazio v-else variante="cartao" icone="fas fa-box-open" titulo="Nenhum item no estoque"\s+texto="Cadastre o que você compra/)
  assert.match(insumos, /<button class="btn btn-primary mt-12" @click="abrir\(null\)">/)
  assert.doesNotMatch(insumos, /class="empty"/)
  assert.match(insumos, /import EstadoVazio from '\.\.\/components\/ui\/EstadoVazio\.vue'/)
})

test('Trio Saúde/Guia/Conciliação: destaque limpo, CSS idêntico removido', () => {
  const esperado = {
    'SaudeFinanceira.vue': ['fa-heart-pulse', 'Importe alguns meses de extrato', 'sf-vazio'],
    'GuiaNegocio.vue': ['fa-seedling', 'O guia começa quando as vendas aparecerem', 'gn-vazio'],
    'ConciliacaoVendas.vue': ['fa-file-import', 'Importe um extrato para ver suas vendas por aqui', 'cv-vazio'],
  }
  for (const [arquivo, [icone, titulo, classeMorta]] of Object.entries(esperado)) {
    const fonte = trio[arquivo]
    assert.match(fonte, new RegExp(`variante="destaque" icone="fas ${icone}"`), arquivo)
    assert.ok(fonte.includes(`titulo="${titulo}"`), arquivo)
    assert.doesNotMatch(fonte, new RegExp(classeMorta), arquivo)
    assert.match(fonte, /import EstadoVazio from '\.\/ui\/EstadoVazio\.vue'/, arquivo)
  }
  // condições de exibição intactas
  assert.match(trio['SaudeFinanceira.vue'], /<EstadoVazio v-else-if="!saude\.folego\.temBase && !saude\.recorrentes\.itens\.length && !saude\.das\.temHistorico && !saude\.custoReal"/)
  // Ações da semana podem existir sem fiado (DAS/Páscoa): o vazio do Guia
  // só aparece fora da seção de ações.
  assert.match(trio['GuiaNegocio.vue'], /<EstadoVazio v-else-if="!fiados\.length && secao !== 'acoes'"/)
  assert.match(trio['ConciliacaoVendas.vue'], /<EstadoVazio v-else-if="!resultado\.itens\.length"/)
})

test('Produção/Briefing/Kits: componente + delta local, visual de sempre', () => {
  // Produção: simples, mas texto à esquerda na margem (não centrado)
  assert.equal(contar(producao, '<EstadoVazio v-else variante="simples" class="pd-vazio"'), 2)
  assert.match(producao, /'Nenhum lote a produzir\. Os lotes nascem dos pedidos com data combinada/)
  assert.match(producao, /'Nenhuma produção feita ainda\.'/)
  assert.match(producao, /\.pd-vazio\.estado-vazio \{ margin: 0 16px 8px; padding: 0; align-items: flex-start; text-align: left; color: var\(--ink-soft\); \}/)
  assert.match(producao, /\.pd-vazio\.estado-vazio :deep\(p\) \{ font-size: var\(--fs-lg\); max-width: none; \}/)
  assert.match(producao, /import EstadoVazio from '\.\.\/components\/ui\/EstadoVazio\.vue'/)
  // Briefing: destaque com respiro maior e ícone apagado
  assert.match(briefing, /<EstadoVazio v-else variante="destaque" class="empty-state" icone="fas fa-clipboard"/)
  assert.match(briefing, /\.empty-state\.estado-vazio \{ gap:12px; padding:48px 24px; \}/)
  assert.match(briefing, /\.empty-state\.estado-vazio :deep\(i\) \{ color:var\(--muted\); opacity:\.35; margin-bottom:0; \}/)
  assert.match(briefing, /\.empty-state\.estado-vazio :deep\(p\) \{ max-width:260px; \}/)
  assert.doesNotMatch(briefing, /class="empty-state">\n {8}<i/)
  // Kits: mini dentro do sheet-card, ícone accent e título forte
  assert.match(kits, /<EstadoVazio v-if="!kitAberto && !lista\.length" variante="mini" class="sheet-card km-vazio"/)
  assert.match(kits, /icone="fas fa-gift" titulo="Nenhum kit ainda"/)
  assert.match(kits, /'Toque em &quot;Novo kit&quot; para criar a primeira caixa\.'/)
  assert.match(kits, /\.km-vazio\.estado-vazio \{ gap: 4px; padding: 24px 16px; font-size: var\(--fs-xl\); \}/)
  assert.match(kits, /\.km-vazio\.estado-vazio :deep\(i\) \{ font-size: var\(--fs-5xl\); color: var\(--accent\); opacity: 1; margin-bottom: 4px; \}/)
  assert.match(kits, /\.km-vazio\.estado-vazio :deep\(h3\) \{ font-size: var\(--fs-xl\); color: var\(--ink\); \}/)
  assert.doesNotMatch(kits, /\.km-vazio strong/)
  assert.match(kits, /import EstadoVazio from '\.\/ui\/EstadoVazio\.vue'/)
})
