// Etapa 1 dos componentes únicos (2027-01-01): catálogo mínimo de
// formulário em src/components/ui + migração do formulário do Estoque.
// Contrato: API enxuta (≤8 props além do v-model), classes globais
// reaproveitadas (visual idêntico), moeda com a máscara do CampoMoeda
// e nenhuma mudança de comportamento no Estoque (ids, erro do nome,
// inteirar no change, fatorEditado no input).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const campoTexto = ler('src/components/ui/CampoTexto.vue')
const campoNumero = ler('src/components/ui/CampoNumero.vue')
const campoSelecao = ler('src/components/ui/CampoSelecao.vue')
const secao = ler('src/components/ui/SecaoFormulario.vue')
const rodape = ler('src/components/ui/RodapeSalvar.vue')
const campoMoeda = ler('src/components/CampoMoeda.vue')
const insumos = ler('src/views/TabInsumos.vue')

// Props declaradas no defineProps (chaves de primeiro nível)
function propsDe(fonte) {
  const bloco = fonte.match(/defineProps\(\{([\s\S]*?)\n\}\)/)[1]
  return [...bloco.matchAll(/^ {2}(\w+):/gm)].map(m => m[1])
}

test('API enxuta: no máximo 8 props além do v-model em cada componente', () => {
  assert.deepEqual(propsDe(campoTexto),
    ['rotulo', 'obrigatorio', 'opcional', 'dica', 'erro', 'tipo', 'id', 'tremer'])
  assert.deepEqual(propsDe(campoNumero),
    ['rotulo', 'prefixo', 'sufixo', 'moeda', 'mostrarZero', 'dica', 'erro', 'id'])
  assert.deepEqual(propsDe(campoSelecao),
    ['rotulo', 'opcoes', 'modo', 'dica', 'erro', 'id'])
  assert.deepEqual(propsDe(secao), ['titulo', 'icone'])
  assert.deepEqual(propsDe(rodape), ['podeExcluir', 'salvando', 'rotuloSalvar'])
  for (const fonte of [campoTexto, campoNumero, campoSelecao]) {
    assert.match(fonte, /defineModel\(/)
    assert.match(fonte, /defineEmits\(\['input', 'change'\]\)/)
  }
})

test('campos reusam as classes globais e erro é acessível', () => {
  assert.match(campoTexto, /class="fg"/)
  assert.match(campoSelecao, /class="fg"/)
  assert.match(campoNumero, /agrupado \? \['fg', attrs\.class\]/) // .fg só com rótulo/dica/erro
  for (const fonte of [campoTexto, campoNumero, campoSelecao]) {
    assert.match(fonte, /class="label"/)
    assert.match(fonte, /class="erro-campo" role="alert"/)
    assert.match(fonte, /aria-describedby/)
    // rótulo nunca parte palavra no meio
    assert.match(fonte, /\.label \{[^}]*word-break: normal/)
  }
  assert.match(campoTexto, /'label-req': obrigatorio/)
  assert.match(campoTexto, /class="label-opt">\(opcional\)<\/span>/)
  assert.match(campoTexto, /:aria-invalid="!!erro"/)
  assert.match(campoTexto, /'input-erro': erro, 'input-tremer': tremer/)
  // atributos nativos (placeholder, autocomplete…) vão para o controle,
  // a classe de layout fica na raiz
  assert.match(campoTexto, /inheritAttrs: false/)
  assert.match(campoTexto, /delete resto\.class/)
})

test('CampoNumero moeda: máscara de centavos absorvida do CampoMoeda', () => {
  assert.match(campoNumero, /MAX_DIGITOS = 11/)
  assert.match(campoNumero, /replace\(\/\\D\/g, ''\)\.slice\(0, MAX_DIGITOS\)/)
  assert.match(campoNumero, /Number\(digitos\) \/ 100/)
  assert.match(campoNumero, /minimumFractionDigits: 2/)
  // zero vazio por padrão; mostrarZero exibe 0,00 (Paguei do Estoque)
  assert.match(campoNumero, /return props\.mostrarZero \? '0,00' : ''/)
  // foco seleciona tudo, como o CampoMoeda fazia
  assert.match(campoNumero, /e\.target\.select\(\)/)
  // prefixo usa a caixa global; sufixo, a caixa espelhada
  assert.match(campoNumero, /'input-with-prefix' : 'input-with-suffix'/)
  assert.match(campoNumero, /class="input-prefix"/)
  assert.match(campoNumero, /class="input-suffix"/)
  // número puro igual ao v-model.number: vazio continua ''
  assert.match(campoNumero, /const n = parseFloat\(valor\)/)
  assert.match(campoNumero, /Number\.isNaN\(n\) \? valor : n/)
  // modelo sincronizado antes do @change de quem chama (inteirar)
  assert.match(campoNumero, /function aoMudar\(e\) \{[\s\S]*?modelo\.value = soltarNumero\(e\.target\.value\)\n  emit\('change', e\)/)
})

test('CampoMoeda virou invólucro fino, usos atuais intactos', () => {
  assert.match(campoMoeda, /<CampoNumero v-model="modelo" moeda v-bind="\$attrs"/)
  assert.doesNotMatch(campoMoeda, /MAX_DIGITOS|Intl\.NumberFormat/)
  // sem rótulo e sem prefixo/sufixo não ganha a classe .input:
  // o Financeiro estiliza pelo pai (.mt-input input)
  assert.match(campoNumero, /input: agrupado\.value \|\| props\.prefixo \|\| props\.sufixo/)
  assert.match(campoNumero, /\.campo-solto \{ display: contents; \}/)
  // Kits saiu desta lista na etapa 4b: migrou pro CampoNumero direto
  for (const tela of ['src/components/PropostaInvestimento.vue',
                      'src/views/TabFinanceiro.vue']) {
    assert.match(ler(tela), /<CampoMoeda /, tela)
  }
})

test('CampoSelecao: select global e segmented igual ao antigo .tipo-seg', () => {
  assert.match(campoSelecao, /<select[\s\S]*?class="input"/)
  assert.match(campoSelecao, /<option v-for="opcao in opcoes" :key="String\(opcao\.valor\)" :value="opcao\.valor">\{\{ opcao\.rotulo \}\}<\/option>/)
  assert.match(campoSelecao, /class="campo-segmentado"[\s\S]*?role="group"/)
  assert.match(campoSelecao, /:aria-pressed="modelo === opcao\.valor"/)
  assert.match(campoSelecao, /\.campo-segmentado button \{ flex: 1; min-height: 44px;/)
  assert.match(campoSelecao, /\.campo-segmentado button\.on \{ background: var\(--ink\); color: var\(--surface\); \}/)
  assert.match(campoSelecao, /white-space: nowrap/)
})

test('SecaoFormulario e RodapeSalvar: estrutura e botões de sempre', () => {
  assert.match(secao, /<div class="form-section">/)
  assert.match(secao, /<div class="form-section-label">/)
  assert.match(secao, /<slot name="ajuda" \/>/)
  assert.match(secao, /<slot \/>/)

  assert.match(rodape, /defineEmits\(\['salvar', 'cancelar', 'excluir'\]\)/)
  assert.match(rodape, /v-if="podeExcluir" class="btn btn-danger btn-icon-only" aria-label="Excluir item"/)
  assert.match(rodape, /class="btn btn-secondary" :disabled="salvando" @click="emit\('cancelar'\)">Cancelar<\/button>/)
  assert.match(rodape, /class="btn btn-primary" :disabled="salvando" @click="emit\('salvar'\)">\{\{ rotuloSalvar \}\}<\/button>/)
  assert.match(rodape, /rotuloSalvar: \{ type: String, default: 'Salvar' \}/)
})

test('Estoque migrado: ids, handlers e textos preservados', () => {
  assert.match(insumos, /<CampoTexto id="est-nome" v-model="form\.nome" class="ident-nome" rotulo="Nome" obrigatorio :erro="erroNome \? 'Informe o nome do item' : ''" :tremer="tremer" placeholder="Ex: Chocolate Meio Amargo" autocomplete="off" @input="limparErro" @animationend="tremer = false" \/>/)
  assert.match(insumos, /<CampoSelecao v-model="form\.tipo" rotulo="Tipo" modo="segmented" aria-label="Tipo do item" :opcoes="TIPOS_ITEM" \/>/)
  assert.match(insumos, /\{ valor: 'insumo', rotulo: 'Ingrediente' \}/)
  assert.match(insumos, /\{ valor: 'embalagem', rotulo: 'Embalagem' \}/)
  assert.match(insumos, /<CampoNumero id="est-preco" v-model="form\.custo_por_unidade" rotulo="Paguei" prefixo="R\$" moeda mostrar-zero \/>/)
  assert.match(insumos, /<CampoNumero id="est-fator" v-model="form\.fator_conversao" rotulo="Por" aria-label="Quantidade na embalagem" @input="fatorEditado = true" @change="inteirar\('fator_conversao'\)" \/>/)
  assert.match(insumos, /<CampoSelecao id="est-unidade" v-model="form\.unidade_base" rotulo="Unidade" aria-label="Unidade base" :opcoes="UNIDADES_BASE" \/>/)
  assert.match(insumos, /\['g', 'ml', 'un', 'cm', 'kg'\]/)
  assert.match(insumos, /<CampoNumero id="est-atual" v-model="form\.estoque_atual" rotulo="Estoque atual" :sufixo="form\.unidade_base" min="0" @change="inteirar\('estoque_atual'\)" \/>/)
  assert.match(insumos, /<CampoNumero id="est-min" v-model="form\.estoque_minimo" rotulo="Mínimo ideal" :sufixo="form\.unidade_base" min="0" @change="inteirar\('estoque_minimo'\)" \/>/)
  assert.match(insumos, /<CampoTexto id="est-validade" v-model="form\.validade" rotulo="Validade" opcional tipo="date" \/>/)
  // seções com título/ícone e ajuda do CampoAjuda no título do Estoque
  assert.match(insumos, /<SecaoFormulario class="bloco-ident" titulo="Identificação" icone="fa-tag">/)
  assert.match(insumos, /<SecaoFormulario class="bloco-custos" titulo="Compra" icone="fa-balance-scale">/)
  assert.match(insumos, /<SecaoFormulario class="bloco-gestao" titulo="Estoque" icone="fa-warehouse">\s*<template #ajuda>\s*<CampoAjuda>/)
  assert.match(insumos, /<RodapeSalvar :pode-excluir="!!form\.uuid" @excluir="excluir\(form\)" @cancelar="fecharDetalhe" @salvar="salvar" \/>/)
  // foto continua ao lado do nome, alinhada ao campo mesmo com erro
  assert.match(insumos, /class="ident-linha" :class="\{ 'com-erro': erroNome \}"/)
  assert.match(insumos, /\.ident-linha\.com-erro \.item-foto \{ margin-bottom: calc\(var\(--fs-sm\) \* 1\.5 \+ 6px\); \}/)
  // inputs do formulário continuam com 52px (agora dentro dos componentes)
  assert.match(insumos, /\.item-blocos :deep\(\.input\) \{ min-height: 52px; \}/)
})

test('Estoque: template/CSS substituídos saíram, outros modais intactos', () => {
  const detalhe = insumos.slice(insumos.indexOf("modal === 'detalhe'"), insumos.indexOf('</BaseModal>'))
  assert.doesNotMatch(detalhe, /tipo-seg|maskMoney|parseMoney|class="fg"|form-section-label/)
  assert.doesNotMatch(insumos, /\.tipo-seg/)
  assert.doesNotMatch(insumos, /maskMoney|parseMoney/)
  // ajustar/simulador não migraram nesta etapa: sufixo local continua
  assert.match(insumos, /\.input-with-suffix \{/)
  assert.equal((insumos.match(/class="input-with-suffix"/g) || []).length, 2)
})

// ── Etapa 2: BuscaChips + LinhaLista, Estoque e Receitas migrados ────
import { existsSync } from 'node:fs'
const buscaChips = ler('src/components/ui/BuscaChips.vue')
const linhaLista = ler('src/components/ui/LinhaLista.vue')
const receitas = ler('src/views/TabReceitas.vue')

test('BuscaChips: API enxuta, busca/chips/filtros num lugar só', () => {
  assert.deepEqual(propsDe(buscaChips),
    ['chips', 'placeholder', 'rotuloChips', 'filtrosAtivos', 'xNoAtivo', 'variante'])
  assert.match(buscaChips, /defineModel\('busca'/)
  assert.match(buscaChips, /defineModel\('filtro'/)
  assert.match(buscaChips, /defineEmits\(\['alternar', 'abrir-filtros'\]\)/)
  // botão de filtros avançados só quando a tela passa a contagem
  assert.match(buscaChips, /v-if="filtrosAtivos !== null"/)
  assert.match(buscaChips, /filtrosAtivos: \{ type: Number, default: null \}/)
  // chip 44px, ativo --ink, tons de alerta, ✕ no ativo opcional
  assert.match(buscaChips, /\.bc-chip \{[^}]*height: 44px; min-height: 44px/)
  assert.match(buscaChips, /\.bc-chip--ativo,[^}]*background: var\(--ink\)/)
  assert.match(buscaChips, /\.bc-chip--alerta \{/)
  assert.match(buscaChips, /\.bc-chip--aviso  \{/)
  assert.match(buscaChips, /v-if="xNoAtivo && filtro === c\.valor"/)
  // slot entre busca e chips (abas de tipo das Receitas) e chip
  // selecionado mantido visível na faixa
  assert.match(buscaChips, /<slot \/>/)
  assert.match(buscaChips, /scrollIntoView\(\{ behavior: 'smooth', inline: 'center'/)
  // busca em pílula de 44px, igual à de antes
  assert.match(buscaChips, /\.bc-campo \{[^}]*height: 44px;[^}]*border-radius: var\(--r-full\)/)
})

test('LinhaLista: ações em array, nome inteiro, toque longo repassado', () => {
  assert.deepEqual(propsDe(linhaLista), ['id', 'variante', 'titulo', 'acoes', 'semAcoes'])
  assert.match(linhaLista, /v-for="a in acoes"/)
  assert.match(linhaLista, /class="swipe-btn"\s+:class="a\.cor"\s+@click="a\.aoTocar\(\)"/)
  assert.match(linhaLista, /<SwipeRow :row-id="id" :titulo="titulo" :variante="variante" :sem-acoes="semAcoes">/)
  for (const ev of ['click', 'mousedown', 'mouseup', 'mouseleave', 'touchstart', 'touchend', 'touchmove']) {
    assert.match(linhaLista, new RegExp(`@${ev}(\\.passive)?="emit\\('${ev}'`), ev)
  }
  assert.match(linhaLista, /\.row-name \{[^}]*overflow-wrap: break-word; word-break: normal; hyphens: none/)
  assert.doesNotMatch(linhaLista, /line-clamp|text-overflow: ellipsis|chevron|accentClass/)
})

test('Estoque e Receitas migrados; duplicados removidos sem código morto', () => {
  assert.match(insumos, /<BuscaChips v-if="s\.produtos\.length" v-model:busca="busca" v-model:filtro="filtro" :chips="chipsFiltro"/)
  assert.match(insumos, /placeholder="Buscar insumo\.\.\." rotulo-chips="Filtrar estoque" @alternar="alternarFiltro"/)
  assert.match(receitas, /<BuscaChips v-if="s\.receitas\.length" v-model:busca="busca" v-model:filtro="categoriaAtiva"/)
  assert.match(receitas, /:chips="tipoAtivo === 'produtos' \? categoriasChips : \[\]"/)
  assert.match(receitas, /:filtros-ativos="filtrosAtivosQtd" x-no-ativo/)
  assert.match(receitas, /@alternar="alternarCategoria" @abrir-filtros="abrirModal\('filtros-receitas'\)">/)
  // abas de tipo continuam entre a busca e os chips
  assert.ok(receitas.indexOf('<BuscaChips') < receitas.indexOf('<ReceitasTipoTabs'))
  assert.ok(receitas.indexOf('<ReceitasTipoTabs') < receitas.indexOf('</BuscaChips>'))
  // linhas com ações em array; toque longo Repor do Estoque intacto
  assert.match(insumos, /<LinhaLista[\s\S]*?:acoes="acoesDoItem\(p\)"/)
  assert.match(insumos, /@touchstart="lpStart\(\$event, p\)"/)
  assert.match(insumos, /\{ rotulo: 'Excluir', icone: 'fas fa-trash', cor: 'del', aoTocar: \(\) => excluir\(p\) \}/)
  assert.match(receitas, /<LinhaLista[\s\S]*?:acoes="acoesDaReceita\(r\)"/)
  assert.match(receitas, /if \(r\.ingredientes\?\.length > 1\) acoes\.push\(/)
  assert.match(receitas, /if \(ehTrufa\(r\)\) acoes\.push\(/)
  for (const morto of ['src/components/AppListRow.vue',
                       'src/components/estoque/EstoqueBusca.vue',
                       'src/components/estoque/EstoqueChips.vue',
                       'src/components/receitas/ReceitasBusca.vue',
                       'src/components/receitas/ReceitasChips.vue']) {
    assert.equal(existsSync(new URL(`../${morto}`, import.meta.url)), false, morto)
  }
  for (const tela of [insumos, receitas]) {
    assert.doesNotMatch(tela, /AppListRow|EstoqueBusca|EstoqueChips|ReceitasBusca|ReceitasChips|class="swipe-btn/)
  }
})

// ── Etapa 3: editor de item do Cardápio ──────────────────────────────
// Migram só os controles que cabem sem mudar visual/comportamento:
// preço (CampoNumero moeda), nome exibido (CampoTexto) e os selects
// de origem da descrição (CampoSelecao), todos sem rótulo — título com
// ícone e notas de herança/margem continuam da tela. Situação,
// descrição (textarea + contador 140), foto/emoji, seções recolhíveis
// e o rodapé Concluído ficam: o editor é autosave, então o
// RodapeSalvar (Cancelar/Salvar/Excluir) não cabe.
const cardapio = ler('src/views/TabCardapio.vue')
const editorItem = cardapio.slice(cardapio.indexOf('v-if="itemAberto"'),
                                  cardapio.indexOf('<KitsCardapio'))

test('Cardápio: preço/nome/origem migrados, rascunho e autosave intactos', () => {
  // preço: digitar só alimenta o rascunho; grava no change/blur
  assert.match(editorItem, /<CampoNumero :model-value="precoExibido\(r\)" prefixo="R\$" moeda mostrar-zero placeholder="0,00"/)
  assert.match(editorItem, /@update:model-value="v => precoDraft\[r\.uuid\] = v"/)
  assert.match(editorItem, /@change="confirmarPreco\(r\)" @blur="confirmarPreco\(r\)" @keyup\.enter="e => e\.target\.blur\(\)"/)
  assert.doesNotMatch(cardapio, /digitarPreco/)
  // nome exibido: mesmo v-model, maxlength e salvar no change
  assert.match(editorItem, /<CampoTexto v-model="itemCfg\(r\.uuid\)\.nome_exibicao" class="cx-campo cx-campo-nome" placeholder="Automático conforme a categoria" maxlength="70" @change="salvar" \/>/)
  // origem Digital/PDF: mesmas opções e mesmo salvar via alterarOrigemDescricao
  assert.match(cardapio, /\{ valor: 'receita', rotulo: 'Descrição de Receitas' \}/)
  assert.match(cardapio, /\{ valor: 'cardapio', rotulo: 'Personalizada neste cardápio' \}/)
  assert.match(editorItem, /<CampoSelecao class="cx-campo cx-campo-origem" :model-value="origemDescricao\(r\.uuid, 'digital'\)" :opcoes="OPCOES_ORIGEM_DESCRICAO"/)
  assert.match(editorItem, /@update:model-value="v => alterarOrigemDescricao\(r\.uuid, 'pdf', v\)"/)
  // medidas de antes via :deep (caixa do preço, nome, select 40px)
  assert.match(cardapio, /\.cp-field :deep\(\.input-with-prefix\) \{ min-height: 40px; \}/)
  assert.match(cardapio, /\.cx-campo-nome :deep\(\.input\) \{ font-size: var\(--fs-md\); padding: 9px 10px;/)
  assert.match(cardapio, /\.cx-campo-origem :deep\(\.input\) \{ min-width: 0; min-height: 40px; \}/)
})

test('Cardápio: o que não cabe fica, herança e rodapé autosave intactos', () => {
  // situação segmentada própria (ícone/cor por estado) e descrição
  // textarea com contador 140 não têm componente equivalente
  assert.match(editorItem, /class="cx-estado"[\s\S]*?role="radiogroup" aria-label="Situação do item no cardápio"/)
  assert.match(editorItem, /\{\{ \(itemCfg\(r\.uuid\)\.descricao \|\| ''\)\.length \}\}\/140/)
  assert.match(editorItem, /<textarea v-model="itemCfg\(r\.uuid\)\.descricao" maxlength="140"/)
  assert.doesNotMatch(editorItem, /<SecaoFormulario|<RodapeSalvar/)
  assert.match(editorItem, /@click="fecharItem">Concluído<\/button>/)
  // herança entre cardápios continua avisada; preço nunca herda
  assert.match(editorItem, /herdado\(r, 'nome_exibicao'\)/)
  assert.match(editorItem, /herdado\(r, 'descricao'\)/)
  assert.match(editorItem, /herdado\(r, 'foto'\)/)
  assert.match(editorItem, /Preço de varejo, só do Dia a dia\. Não altera a receita\./)
  // CSS morto do painel antigo do editor saiu
  assert.doesNotMatch(cardapio, /\.cx-painel|\.cx-foto|\.cx-ordem|\.cx-emoji-campo/)
})

// ── Etapa 4b: Kits (KitsMontaveisModal) ──────────────────────────────
// Migram os blocos .fg simples (nome, capacidade, custo das
// embalagens, caixa, extras, tempo de montar, adicional/preço,
// margem, presente). Ficam: categorias (seleção múltipla em chips),
// foto/banner (sem campo de foto único), "como cobrar" (chips .chip,
// o segmented mudaria o visual), simulação de sabores (stepper sem
// componente), lista de kits (cartão que abre, sem swipe/⋯ da
// LinhaLista) e o rodapé do passo a passo (sem RodapeSalvar).
const kits = ler('src/components/KitsMontaveisModal.vue')

test('Kits migrado: campos nos componentes únicos, ids por kit', () => {
  assert.match(kits, /<CampoTexto :id="`km-nome-\$\{f\.id\}`" v-model="f\.nome" rotulo="Nome do kit" placeholder="Ex\.: Caixa 5 trufas 30g" \/>/)
  assert.match(kits, /<CampoNumero :id="`km-capacidade-\$\{f\.id\}`" v-model="f\.capacidade" rotulo="Quantas unidades cabem" min="1" max="60" \/>/)
  // custo das embalagens: rótulo/dica trocam com a itemização, sem duplicar
  assert.match(kits, /<CampoNumero :id="`km-custo-embalagem-\$\{f\.id\}`" v-model="f\.custo_embalagem" prefixo="R\$" moeda/)
  assert.match(kits, /:rotulo="temItensEmbalagem\(f\) \? 'Outros custos de embalagem \(R\$\/kit\)' : 'Custo das embalagens \(R\$\/kit\)'"/)
  assert.match(kits, /'Soma com a caixa e os extras abaixo — use só pro que não está itemizado \(ex\.: um laço avulso\)\.'/)
  assert.match(kits, /'Valor fechado, sem detalhar item a item\. Ex\.: gasta uns R\$ 2,00 de caixa e laço, lança 2,00 aqui e pronto\.'/)
  // caixa e extras: mesmas opções (— nenhuma — só na caixa)
  assert.match(kits, /<CampoSelecao :id="`km-caixa-\$\{f\.id\}`" v-model="f\.caixa_uuid" rotulo="Caixa do cadastro \(opcional, custo exato\)" :opcoes="opcoesCaixa" \/>/)
  assert.match(kits, /const opcoesEmbalagens = computed\(\(\) => embalagens\.value\.map\(p => \(\{ valor: p\.uuid, rotulo: p\.nome \}\)\)\)/)
  assert.match(kits, /const opcoesCaixa = computed\(\(\) => \[\{ valor: '', rotulo: '— nenhuma —' \}, \.\.\.opcoesEmbalagens\.value\]\)/)
  assert.match(kits, /<CampoSelecao v-model="e\.uuid" class="km-flex km-extra-sel" :opcoes="opcoesEmbalagens" \/>/)
  assert.match(kits, /<CampoNumero v-model="e\.qtd" class="input km-qtd" min="0" :title="'quantidade em ' \+ unidadeDe\(e\.uuid\)" \/>/)
  assert.match(kits, /\.km-extra-sel \{ margin-bottom: 0; \}/)
  assert.match(kits, /<CampoNumero :id="`km-montagem-\$\{f\.id\}`" v-model="f\.montagem" rotulo="Custo do tempo de montar \(R\$\/kit, opcional\)" prefixo="R\$" moeda/)
  // adicional cobrado do cliente × preço fechado, separados do custo
  assert.match(kits, /<CampoNumero v-if="f\.preco_modo === 'soma'" :id="`km-adicional-\$\{f\.id\}`" v-model="f\.adicional" rotulo="Adicional cobrado do cliente \(R\$\/kit\)" prefixo="R\$" moeda/)
  assert.match(kits, /dica="Somado ao preço dos sabores\. Ex\.: 2 trufas de R\$ 7,00 \+ R\$ 5,00 de adicional = kit de R\$ 19,00\. O custo das embalagens fica no passo 2 \(Embalagem\)\."/)
  assert.match(kits, /<CampoNumero v-else :id="`km-preco-fixo-\$\{f\.id\}`" v-model="f\.preco_fixo" rotulo="Preço do kit \(R\$\)" prefixo="R\$" moeda \/>/)
  assert.match(kits, /<CampoNumero :id="`km-margem-\$\{f\.id\}`" v-model="f\.margem" rotulo="Lucro que você quer \(% da venda\)" min="0" max="90"/)
  assert.match(kits, /<CampoTexto id="km-presente-nome" v-model="presente\.nome" rotulo="Nome do presente" placeholder="Ex\.: Caixa de Natal" \/>/)
  assert.match(kits, /<CampoNumero id="km-presente-preco" v-model="presente\.preco" rotulo="Preço de venda \(R\$\)" moeda \/>/)
  // substituídos saíram: sem CampoMoeda, select/input de campo à mão
  // (só os dois inputs de foto) e sem os 9 blocos .fg migrados
  assert.doesNotMatch(kits, /CampoMoeda|<label class="fg"|<select|input-with-prefix|\.km-dentro h4/)
  assert.equal((kits.match(/<input /g) || []).length, 2)
  assert.equal((kits.match(/class="fg"/g) || []).length, 6)
})

test('Kits: passo a passo, sobra e o que não cabe intactos', () => {
  // Caixa → Embalagem → Preço → Sabores, na ordem da Bete
  assert.match(kits, /const PASSOS = \[\{ id: 'caixa', nome: 'Caixa' \}, \{ id: 'embalagem', nome: 'Embalagem' \}, \{ id: 'preco', nome: 'Preço' \}, \{ id: 'testar', nome: 'Sabores' \}\]/)
  // cobrado − custo das embalagens = sobra, nos passos 2 e 3
  assert.equal((kits.match(/Cobrado do cliente <b>\{\{ rs\(resumoMontagem\(f\)\.cobrado\) \}\}<\/b>/g) || []).length, 2)
  assert.equal((kits.match(/− custo das embalagens <b>\{\{ rs\(resumoMontagem\(f\)\.custo\) \}\}<\/b>/g) || []).length, 2)
  assert.equal((kits.match(/= sobra <b :class="resumoMontagem\(f\)\.sobra < 0 \? 'km-neg' : 'km-pos'">\{\{ rs\(resumoMontagem\(f\)\.sobra\) \}\}<\/b>/g) || []).length, 2)
  // categorias múltiplas e "como cobrar" continuam em chips .chip
  assert.match(kits, /class="chip" :class="\{ active: f\.categorias\.includes\(c\) \}" @click="alternarCat\(f, c\)"/)
  assert.match(kits, /class="chip" :class="\{ active: f\.preco_modo === 'soma' \}" @click="f\.preco_modo = 'soma'">Soma dos sabores \+ adicional<\/button>/)
  assert.match(kits, /class="chip" :class="\{ active: f\.preco_modo === 'fixo' \}" @click="f\.preco_modo = 'fixo'">Preço fechado<\/button>/)
  // simulação com stepper próprio e rodapé do passo a passo
  assert.match(kits, /:aria-label="'Tirar ' \+ o\.nome"/)
  assert.match(kits, /:aria-label="'Adicionar ' \+ o\.nome"/)
  assert.match(kits, /@click="passoAnterior">Voltar<\/button>/)
  assert.match(kits, /@click="salvarEste\(kitAberto\)">Salvar<\/button>/)
  assert.match(kits, /@click="proximoPasso">Continuar<\/button>/)
  assert.match(kits, /<i class="fas fa-check"><\/i> Salvar kit<\/button>/)
  assert.doesNotMatch(kits, /<RodapeSalvar|<SecaoFormulario|<BuscaChips|<LinhaLista/)
})

// ── Etapa 4a: Ajustes (TabAjustes, maior formulário) ────────────────
// Migram 24 dos 28 blocos .fg (18 CampoTexto, 4 CampoNumero,
// 2 CampoSelecao). Ficam à mão: chave Pix (bloco composto tipo+chave+
// nota condicional), giro (CampoNumero sem "(opcional)" no rótulo),
// natureza da conta (option disabled + nota com negrito) e desenhos
// da categoria (grade de botões). SecaoFormulario/RodapeSalvar não
// cabem (seções são aj-grupo/aj-card; rodapé dos modais desabilita só
// o Salvar), nem BuscaChips/LinhaLista (sem busca; listas são linhas
// com editar/excluir, sem swipe/⋯). Salva-na-hora com selo, manual
// com sujo/ponto no menu e PIN/tokens sem exibir valor: intactos.
const ajustes = ler('src/views/TabAjustes.vue')

test('Ajustes migrado: dados/contato/perfis nos componentes únicos', () => {
  assert.match(ajustes, /<CampoTexto id="aj-marca" v-model="company\.nome" rotulo="Nome da marca" placeholder="Ex: Doces da Ana" \/>/)
  assert.match(ajustes, /<CampoTexto id="aj-razao" v-model="company\.razao_social" rotulo="Razão social"/)
  // máscaras continuam aplicadas a cada tecla, via update:model-value
  assert.match(ajustes, /<CampoTexto id="aj-cpf" :model-value="company\.cpf"[^>]*@update:model-value="v => company\.cpf = maskCpf\(v\)" \/>/)
  assert.match(ajustes, /@update:model-value="v => company\.cnpj = maskCnpj\(v\)"/)
  assert.match(ajustes, /@update:model-value="v => company\.cnae = maskCnae\(v\)"/)
  assert.match(ajustes, /<CampoTexto id="aj-municipio" v-model="company\.municipio" rotulo="Município"/)
  assert.match(ajustes, /<CampoTexto id="aj-uf" v-model="company\.uf" rotulo="UF" maxlength="2" placeholder="RJ" autocapitalize="characters" \/>/)
  assert.match(ajustes, /<CampoTexto id="aj-whats" :model-value="maskTelefone\(company\.whatsapp_pedidos\)"[^>]*tipo="tel"/)
  assert.match(ajustes, /@update:model-value="v => company\.whatsapp_pedidos = maskTelefone\(v\)"/)
  assert.match(ajustes, /:model-value="company\.instagram \? '@' \+ company\.instagram : ''"/)
  assert.match(ajustes, /@update:model-value="v => company\.instagram = normalizarInstagram\(v\)"/)
  assert.match(ajustes, /<CampoTexto :id="`aj-nome-\$\{perfilId\}`" v-model="perfilConfig\[perfilId\]\.nome" rotulo="Nome do perfil" maxlength="30" \/>/)
  assert.equal((ajustes.match(/<CampoTexto/g) || []).length, 17) // sem o token do GitHub (removido)
})

test('Ajustes migrado: metas/taxas em CampoNumero sem máscara de moeda', () => {
  // continuam type=number (sem moeda): valor gravado e exibido iguais
  assert.match(ajustes, /<CampoNumero id="aj-salario" v-model="company\.meta_salario_mensal" rotulo="Meta de retirada mensal \(salário\)" prefixo="R\$"/)
  assert.match(ajustes, /<CampoNumero id="aj-mei" v-model="company\.teto_mei_anual" rotulo="Teto de faturamento MEI anual" prefixo="R\$" \/>/)
  assert.match(ajustes, /<CampoNumero id="aj-debito" v-model="taxasCaderneta\.debito" rotulo="Débito \(%\)" step="0\.01" \/>/)
  assert.match(ajustes, /<CampoNumero id="aj-credito" v-model="taxasCaderneta\.credito_avista" rotulo="Crédito à vista \(%\)" step="0\.01" \/>/)
  assert.doesNotMatch(ajustes, /<CampoNumero[^>]*moeda/)
  assert.match(ajustes, /<CampoTexto id="aj-mei-abertura" v-model="company\.mei_data_abertura" rotulo="Abertura do MEI" opcional tipo="date"/)
  // medidas de antes dentro dos componentes (48px, prefixo local, dica)
  assert.match(ajustes, /\.aj-form \.input, \.aj-form :deep\(\.input\) \{ min-height: 48px; \}/)
  assert.match(ajustes, /\.aj-form :deep\(\.input-with-prefix\)/)
  assert.match(ajustes, /\.aj-form :deep\(\.hint\) \{ line-height: 1\.5; \}/)
})

test('Ajustes migrado: tokens nunca exibidos, modais conta/categoria', () => {
  assert.doesNotMatch(ajustes, /Token do GitHub|githubPublish|pub\.token/)
  assert.match(ajustes, /<CampoTexto id="aj-token-d1" v-model="d1\.token" rotulo="Chave de administrador" tipo="password"/)
  assert.match(ajustes, /Fica só neste aparelho, fora do backup\./)
  // PIN continua só no PinDialog, sem campo de valor em Ajustes
  assert.match(ajustes, /<PinDialog v-if="criandoPin" modo="criar"/)
  assert.doesNotMatch(ajustes, /v-model="[^"]*pin/i)
  assert.match(ajustes, /<CampoTexto v-model="formConta\.nome" rotulo="Nome da Conta" placeholder="Ex: PagBank Empresa" \/>/)
  assert.match(ajustes, /<CampoSelecao v-model="formConta\.banco" rotulo="Banco" :opcoes="OPCOES_BANCO" \/>/)
  assert.match(ajustes, /\{ valor: 'pagbank', rotulo: 'PagBank' \}/)
  assert.match(ajustes, /\{ valor: 'bb', rotulo: 'Banco do Brasil' \}/)
  assert.match(ajustes, /<CampoTexto v-model="formConta\.titular" rotulo="Titular"/)
  assert.match(ajustes, /<CampoTexto v-model="formConta\.papel" rotulo="Papel da Conta"/)
  assert.match(ajustes, /<CampoTexto v-model="formCategoria\.nome" rotulo="Nome"/)
  assert.match(ajustes, /<CampoTexto v-model="formCategoria\.grupo" rotulo="Grupo" placeholder="Ex: Negócio" list="grupos-categoria" \/>/)
  assert.match(ajustes, /<datalist id="grupos-categoria">/)
  assert.match(ajustes, /<CampoSelecao v-model="formCategoria\.natureza" rotulo="Natureza" :opcoes="OPCOES_NATUREZA_CATEGORIA" \/>/)
  assert.match(ajustes, /\{ valor: 'operacional', rotulo: 'Operacional \(custo do negócio\)' \}/)
})

test('Ajustes: o que não cabe fica, salvar/sujo/selo intactos', () => {
  // só os 4 blocos .fg que não cabem continuam à mão
  assert.equal((ajustes.match(/class="fg"/g) || []).length, 4)
  assert.match(ajustes, /<select v-model="company\.chave_pix_tipo" class="input" aria-label="Tipo da chave Pix" @change="company\.chave_pix = ''">/)
  assert.match(ajustes, /id="aj-pix" :value="maskChavePix\(company\.chave_pix_tipo, company\.chave_pix\)" @input="onInputChavePix"/)
  assert.match(ajustes, /Giro de segurança fixo <span class="label-opt">\(opcional\)<\/span>/)
  assert.match(ajustes, /<select id="aj-conta-natureza" v-model="formConta\.natureza" class="input">\s*<option value="" disabled>Escolha uma opção<\/option>\s*<option value="empresarial">Empresa<\/option>\s*<option value="pessoal">Pessoal<\/option>/)
  assert.match(ajustes, /class="aj-icones" role="group" aria-label="Escolher o desenho da categoria"/)
  assert.doesNotMatch(ajustes, /<SecaoFormulario|<RodapeSalvar|<BuscaChips|<LinhaLista/)
  // rodapé dos modais continua desabilitando só o Salvar inválido
  assert.match(ajustes, /:disabled="!formConta\.nome \|\| !formConta\.natureza" @click="salvarConta"/)
  assert.match(ajustes, /:disabled="!formCategoria\.nome" @click="salvarCategoriaModal"/)
  // salva-na-hora com selo × manual com sujo, ponto no menu e pergunta
  assert.ok((ajustes.match(/aj-selo-auto/g) || []).length >= 10)
  assert.match(ajustes, /const empresaSuja = computed/)
  assert.match(ajustes, /function pendenteNaAba\(id\)/)
  assert.match(ajustes, /class="aj-aba-dot"/)
  assert.match(ajustes, /async function trocarAba\(id\)/)
  assert.match(ajustes, /mesclarSemDescartar\(company, companyBase, novoValor\)/)
})
