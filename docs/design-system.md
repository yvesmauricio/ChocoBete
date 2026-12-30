# Design system do ChocoBete

Guia rápido para qualquer tela nova (ou revisada) sair com a mesma cara
do resto do sistema — sem copiar hex de outra tela.

## Onde mora cada coisa

| Arquivo | O que vai nele |
|---|---|
| `src/assets/tokens.css` | **Fonte única** de cor, fonte, tamanho, espaçamento, raio, sombra, movimento e camadas (variáveis `--*`). |
| `src/assets/main.css` | Base, shell e componentes globais reusados: `.btn`, `.chip`, `.input`, `.badge`, `.list-row`, `.app-empty`, `.cad-empty`, `.c-green`… |
| `<style scoped>` da tela/componente | Só o que é exclusivo daquela tela, sempre usando tokens. |
| `public/tema-atelier.css` | Tema do cardápio do cliente (documento standalone, fora deste sistema). |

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
- Restam ~120 cores de uso único (gráficos, categorias, impressão de
  etiquetas) — são exceção consciente, não padrão para copiar.

## Estilo "Atelier SaaS" (29/12/2026)

SaaS limpo com alma de confeitaria, desenhado para 360px (Galaxy A22/A14):

- **80/15/5 de cor**: 80% neutro quente (`--bg` papel, `--surface`,
  `--border`), 15% chocolate (`--brown` ação principal, `--ink` texto
  forte), 5% framboesa (`--accent`: salvar, alerta, aba ativa).
  `--caramel` só para gráfico/destaque quente.
- **Hierarquia sempre igual**: rótulo `--fs-xs` caixa-alta → título
  serifado (`--font-display`) → seção → texto `--fs-md`/`--fs-lg` →
  secundário `--fs-sm` em `--muted`. Valor à direita, número tabular.
- **Plano, sem sombra pesada**: cartão branco, borda fina, raio
  `--r-lg`; campo raio `--r-md`, altura 50px; toque mínimo 48px.
- **Sem quebra de linha desnecessária**: título com `text-wrap: balance`,
  texto com `text-wrap: pretty`, botão/selo/valor numa linha só
  (reticências se não couber), campo curto dois por linha (`.grid-2`).

### Ficha de cadastro: leitura primeiro

Cadastro existente **abre em modo leitura** — tocar num campo não edita
nada. O padrão (Receitas, Insumos, Clientes e item do Cardápio):

```html
<div v-if="editando && form.uuid" class="banner-edicao">…</div>
<fieldset class="ficha-campos" :disabled="!editando">
  <div :class="{ 'modo-leitura': !editando }"> …campos… </div>
</fieldset>
<!-- rodapé: leitura = Fechar/Editar · edição = Cancelar/Salvar -->
```

Cadastro novo abre já editando. Cancelar a edição restaura a foto do
formulário tirada na abertura e volta para leitura; excluir só aparece
em modo edição. No item do Cardápio (salva sozinho a cada mudança) a
faixa avisa isso, e o rodapé vira Fechar/Editar → Concluído.

### Composição em todas as telas

- **Cabeçalho**: contexto pequeno em caixa-alta framboesa (`contexto` do
  `TelaHeader`, ex.: Cadastros, Cozinha, Gestão, Vender) → título serifado
  → resumo numa linha com número real (ex.: "48 receitas", "3 lotes a
  produzir"). Ícone do título em framboesa, pequeno.
- **Lista**: um cartão branco com linhas densas de ~62–68px, divisória
  fina, nome e detalhe em uma linha cada (reticências), valor à direita
  com número tabular. Foto/ícone em bloco de 40–48px.
- **KPI**: cartão branco, rótulo pequeno em caixa-alta, número serifado;
  alerta em fundo suave (vermelho/âmbar claro), nunca bloco saturado.
  Sem gradiente marrom e sem sombra em cartão — sombra só em flutuante.
- **Busca** em pílula branca com foco framboesa; **abas** internas em
  texto com traço framboesa; **segmentado** em pílula com ativo cacau.
