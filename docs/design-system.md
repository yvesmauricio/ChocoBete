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
