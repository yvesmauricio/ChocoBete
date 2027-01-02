# Design system do ChocoBete

Guia rápido para qualquer tela nova (ou revisada) sair com a mesma cara
do resto do sistema — sem copiar hex de outra tela.

## Onde mora cada coisa

| Arquivo | O que vai nele |
|---|---|
| `src/assets/tokens.css` | **Fonte única** de cor, fonte, tamanho, espaçamento, raio, sombra, movimento e camadas (variáveis `--*`). |
| `src/assets/main.css` | Base, shell e componentes globais reusados: `.btn`, `.chip`, `.input`, `.badge`, `.list-row`, `.app-empty`, `.cad-empty`, `.c-green`… |
| `<style scoped>` da tela/componente | Só o que é exclusivo daquela tela, sempre usando tokens. |
| `src/assets/cardapio-publico.css` | Estilo **único** do cardápio do cliente (standalone): layout clássico + tokens espelhando `tokens.css` (asset `v13`, o único). Página antiga já publicada é reescrita pra esse asset ao servir (ver `functions/_lib/servir.js`); os estáticos de reserva já foram regenerados no gerador atual. Não há camada de compatibilidade. |

## Regras

1. **Nada de hex solto em componente.** Use `var(--accent)`, `var(--ink)`…
   Se a cor não existe nos tokens, ou ela entra em `tokens.css` com nome
   semântico e comentário do motivo, ou não entra.
2. **Fonte só pela escala** `--fs-3xs` (10px, só selo) → `--fs-8xl` (40px).
   Texto de leitura: `--fs-md` (14px) para cima; `--fs-sm` (13px) é o mínimo.
3. **Raio só pela escala** `--r-xs` (4) · `--r-s` (8) · `--r-sm` (10) ·
   `--r-md` (12) · `--r-lg` (16) · `--r-xl` (22) · `--r-full` (pílula).
   Círculo continua `50%`.
4. **Espaçamento na grade de 4px**: `--sp-1`…`--sp-8` para valores novos.
5. **Um vermelho só**: `--red` para perigo/erro, `--red-bg`/`--red-soft`
   para fundo, `--red-border` para borda. Não inventar outro tom.
6. **Sem token local duplicado** (`--pn-choc`, `--rc-berry`…). Token de
   tela só se for variante de verdade (ex.: `--tint`/`--cor` por categoria
   na Cozinha), e sempre apontando para um token global.
7. **Sem fallback em token global**: `var(--red, #f00)` é código morto —
   o token sempre existe. Fallback só para variável dinâmica
   (ex.: `--cp-seg-count`, definida via `:style`).
8. **Componente que já existe não se recria**: botão é `.btn`/`.btn-primary`/
   `.btn-secondary`/`.btn-danger`/`.btn-sm`/`.btn-icon`; campo é `.input`
   com `.label`/`.hint`; filtro é `.chip`; estado vazio é `.app-empty`
   (com cartão) ou `.cad-empty` (simples); cor de texto é `.c-green`,
   `.c-red` etc. Se precisar de variante, adicione ao `main.css`, não copie
   a regra para o scoped.
9. **Movimento**: `transition: <prop> var(--t)`. Animação mais longa e
   deliberada pode ter duração própria, com comentário.
10. **Camadas**: `--z-sticky` < `--z-header` < `--z-fab` < `--z-overlay` <
    `--z-modal` < `--z-popover` < `--z-toast` < `--z-critical`.
    `z-index` pequeno (1–5) é empilhamento local e pode ficar literal.

## Papéis das cores principais

- `--ink` — texto forte das telas revisadas; `--accent` — ação principal
  e destaque delas; `--accent-soft` — fundo suave do accent; `--paper` —
  fundo dessas telas.
- `--brown` / `--brown-dark` / `--gold*` — identidade clássica (header,
  botões primários, destaques rosados). Não misturar os dois conjuntos na
  mesma tela sem motivo.
- `--muted` — texto secundário; `--border`/`--border2` — bordas;
  `--surface` — cartão/folha; `--cream` — superfície quente suave.

## Trava automática

```bash
npm run check:estilo
```

Falha se aparecer hex igual a um token, `font-size`/`border-radius`
literal ou fallback em token global. Rode antes de publicar; o ideal é
ligar no CI junto com lint/testes/build.

## O que foi unificado em 29/12/2026

- Tokens saíram do `main.css` para `tokens.css`, com escala completa de
  fonte, espaçamento e camadas; famílias duplicadas (`--txt-*`,
  `--radius-*`, `--card`, `--fs-mini`) foram aposentadas.
- ~600 cores hardcoded viraram token; vermelhos quase iguais
  (`#dc2626`, `#c0392b`, `#b3261e`, `#ef4444`) viraram o `--red` único.
- ~1.000 tamanhos de fonte soltos (90 valores distintos!) foram
  encaixados na escala `--fs-*`; raios soltos, na escala `--r-*`.
- Tokens locais duplicados por tela (`--pn-*`, `--rc-*`, `--pd-*`,
  `--cd-*`, `--mais-*`, `--pc-*`) foram removidos.
- `.cad-empty` (copiado em 3 telas) e `.c-green`/`.c-red` viraram
  globais únicos; 38 regras mortas saíram do `main.css`.
- Restam cores de uso único em telas (gráficos, categorias, impressão
  de etiquetas) — exceção consciente, não padrão para copiar. No
  `main.css`/`checklist.css` não há hex solto: é tudo token.

## Estilo "Morning Fold" (01/01/2027, aprovado pelo Yves)

Editorial quente de confeitaria premium, desenhado para 360px (Galaxy A22/A14), aplicado via tokens/componentes no app inteiro:

- **Creme/caramelo/marrom**: fundo creme (`--bg` #f7efe4), cartão
  `#fffaf2`, bordas caramelo (`--border`/`--border2`), marrom-chocolate
  escuro (`--brown`/`--ink` #2e1a0f) como ação principal e framboesa
  (`--accent` #a13d5c) com parcimônia — eyebrow, aba ativa, alerta.
  Produto/foto é o elemento colorido; interface é neutra quente.
- **Hierarquia editorial**: título de tela, modal e folha é um só —
  tokens `--titulo-*` (serifada `--font-display`, `--fs-5xl`/26px,
  peso 400, sem negrito sintetizado); seção/cartão é o segundo nível
  único (`--titulo-secao-*`, serifada 18px/400). Rótulo/eyebrow em
  caixa alta espaçada (`--rotulo-espaco`). Depois: texto
  `--fs-md`/`--fs-lg` → secundário `--fs-sm` em `--muted`. Valor à
  direita, número tabular.
- **Respiro e um assunto por cartão**: margem de tela 18px, cartão
  creme claro com borda caramelo fina e raio `--r-lg` (18px), sombra
  quente quase invisível; botão e chip em **pílula** (selecionado =
  marrom escuro, texto creme), campo raio `--r-lg`, altura 50px,
  busca em pílula de 48px; toque mínimo 48px.
- **Sem quebra dentro da palavra**: título, botão, tag, chip,
  segmented e aba usam `overflow-wrap/word-break: normal` e
  `hyphens: none` — quebra só entre palavras, e o vizinho (badge)
  desce de linha antes de partir "Configurações" ou "Compras".
  `overflow-wrap: anywhere` é proibido no app (encolhe o
  min-content a 1 letra e flex/grid parte a palavra); nome de
  pessoa/produto usa `break-word` e nunca corta com reticências.
  Título com `text-wrap: balance`, texto com `text-wrap: pretty`,
  campo curto dois por linha (`.grid-2`).

### Ficha de cadastro: abre editando

Cadastro **abre direto editando** (decisão do Yves, 2027-01-01) — sem
pré-visualização/modo leitura, sem botão Editar para habilitar os
campos e sem faixa "você está editando". O padrão (Receitas, Insumos,
Clientes, formas/embalagens e item do Cardápio): mesmo formulário para
novo e existente, rodapé **Cancelar/Salvar**, e fechar/cancelar com
alteração não salva pergunta antes de descartar (`useFormProtegido`
em Receitas/Insumos; confirmação própria em Clientes e no catálogo de
formas). Excluir pede confirmação. No item do Cardápio não há
Cancelar/Salvar: salva sozinho a cada mudança (selo Salvo no topo) e
o rodapé é só **Concluído**.

### Composição em todas as telas

- **Cabeçalho SaaS limpo** (`TelaHeader`): tela de trabalho diz o
  nome uma vez só — **título serifado 26px na margem de 18px**,
  alinhado ao conteúdo. Sem logo, sem contexto/eyebrow ("CADASTROS"),
  sem ícone ao lado do título e **sem subtítulo nenhum** — nem
  contagem ("48 receitas"), nem descrição da tela, nem selo/tag de
  status: número e estado vivem onde se age (filtro com contagem,
  item de menu, barra do lote). Esquerda: voltar nas telas
  secundárias; nas principais, nada. Direita: **no máximo uma ação
  essencial** da tela (só ícone com `aria-label`) **+ sync discreto**
  (`CabecalhoAcoes`): ícone pequeno sem caixa, âmbar pendente/salvando
  e vermelho erro/conflito, clicável nesses estados — **sincronizado,
  some**. **Perfil não entra no cabeçalho**: "Vendas da Bete"
  (consulta) e "Sair do Admin" são cartão de atalho no Painel.
  **Marca só na entrada**: logo + nome da empresa + saudação serifada
  no Painel; logo pequena + saudação na tela inicial da Bete.
  Fichas/modais usam o mesmo título único das telas.
  Etiquetas mantém os passos (são navegação). Telas
  embutidas/overlay não repetem o sync (`sem-acoes-globais`).
  **Ao rolar**, o cabeçalho fixo encolhe (título 22→20px, respiro
  menor) e ganha divisória suave — classe `.main--rolando` posta
  pelo `App.vue` no `<main>`, com histerese; trocar de aba volta ao
  topo e ao tamanho cheio. Em 360px nada corta: título inteiro e
  ação secundária vai pro menu ⋯.
- **Criar = FAB**: a ação primária de criar (nova receita, insumo,
  produção avulsa, pedido, novo cliente) é o botão flutuante `+`
  global (`registerFab`, tokens `--fab-*`), acima da barra inferior, com
  `aria-label` completo e respiro inferior na lista pra não cobrir o
  último item — nunca botão com texto disputando o cabeçalho.
- **Lista**: cada linha é um cartão (`LinhaLista` + `SwipeRow`), sem
  moldura em volta, margem de tela simétrica e 10px entre linhas.
  Nome inteiro quebrando entre palavras — nunca reticências nem
  palavra partida; selo/valor à direita não espreme o nome (direita
  larga desce de linha). **Variante cartão**
  (`LinhaLista variante="cartao"`): foto/
  ícone de 52px à esquerda, nome, sub embaixo, valor (+ margem/
  status) à direita e ⋯ no fim; respiro de 14px no cartão e 12px
  foto–texto, altura mínima de 80px. É a anatomia única pras listas
  de cadastro/consulta. Receitas e Estoque ficam nessa densidade
  aprovada; as listas migradas depois usam a mesma anatomia em
  densidade compacta (`lista-cartao--compacta`: ícone/avatar de
  44px, respiro de 10/12px, altura mínima de 68px e 8px entre
  cartões) — Clientes, Inteligência, consulta/cobranças, movimentos
  da Caderneta, formas/embalagens, aparelhos e cópias do Drive;
  lojas/clientes da Caderneta pela mesma anatomia compacta no
  `CadernetaSwipeItem`, com saldo e folha ⋯. Movimento do
  Financeiro segue a mesma altura compacta, com cor por natureza.
  Lista sem ação por linha usa `sem-acoes` (sem ⋯ inventado, respiro
  direito simétrico). Linha de domínio com anatomia própria (cartão
  de pedido, movimento do Financeiro com cor por natureza, item do
  editor de cardápio, grade do balcão, configurações) não é forçada
  nela — segue token + selo que desce.
- **KPI**: cartão branco, rótulo pequeno em caixa-alta, número serifado;
  alerta em fundo suave (vermelho/âmbar claro), nunca bloco saturado.
  Sem gradiente marrom e sem sombra em cartão — sombra só em flutuante.
- **Busca padrão** é a **segunda linha** de toda tela de lista, logo
  abaixo do título (filtros/chips/segmentado vêm depois): pílula
  branca de 44px, lupa à esquerda, foco framboesa com anel suave —
  `.search-wrap`/`.search-input` em `main.css` (ou o componente `BuscaChips`),
  mesmo formato e posição em Receitas, Estoque, Clientes, Cozinha,
  Cardápio, Pedidos, Vendas e Caderneta. **Abas** internas em texto
  com traço framboesa; **segmentado** em pílula com ativo cacau.
