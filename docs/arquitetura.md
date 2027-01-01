# Arquitetura do ChocoBete

Mapa do sistema para quem for mexer nele (pessoa ou IA) sem quebrar o
que já funciona. Detalhes de operação em `docs/operacao.md`, regras de
negócio em `docs/regras-de-negocio.md`, visual em `docs/design-system.md`.

## Visão geral

```
┌─────────────────────────────┐        ┌──────────────────────────────┐
│ App (PWA Vue)               │        │ Cloudflare Pages             │
│ · Dexie/IndexedDB (local)   │◄──────►│ · Functions (functions/)     │
│ · sync servidor (verdade)   │  token │ · D1: cardápios, itens,      │
│ · perfis Admin / Vendedor   │        │   pedidos (preço no servidor)│
└─────────────────────────────┘        │ · R2: fotos (binding FOTOS)  │
                                       └──────────────┬───────────────┘
┌─────────────────────────────┐                       │
│ Cliente (link do cardápio)  │◄──────────────────────┘
│ · casca fina + assets +     │   pedido validado no servidor
│   fotos por URL (cache)     │
└─────────────────────────────┘
```

- **App**: PWA em Vue 3 + Vite + Pinia, pensado para celular (~360px,
  Samsung A22/A14). Funciona offline; os dados moram no aparelho.
- **Dados locais**: Dexie sobre IndexedDB (`src/db.js`) — cache + fila de
  operações do aparelho. **O servidor (D1) é a verdade** (etapa 4, só a
  loja do Yves): sync por operações com delta/snapshot
  (`src/services/syncServidor.js`, `POST /api/sync`), conflitos para
  decisão do Admin e revogação de aparelho (`/api/auth/aparelhos`).
  Google Drive é só exportação/importação manual com travas
  (`src/services/googleDriveBackup.js`, `src/store/backup.js`): nada
  sincroniza por ele.
- **Servidor**: Cloudflare Pages Functions (`functions/`) + D1 (banco) +
  R2 (fotos): cardápio público, pedidos do site e a verdade dos dados da
  gestão. Offline o app continua vendendo; a fila sobe quando houver rede.
- **PIN do Admin**: trava local de cada aparelho (hash PBKDF2 em
  `admin_pin`, chave do aparelho): nunca sobe, nunca vai em backup.
- **Cardápio público**: páginas geradas pelo app
  (`gerarHtmlPedidoInterativo` em `src/composables/useCardapio.js`) e
  publicadas só no servidor (D1); sem a chave configurada, não há publicação nem link.

## Perfis

O aparelho diz quem é, e só abre o módulo dele (`src/App.vue`,
`src/store/aparelho.js`):

- **Admin** (Yves): gestão completa — Painel, Pedidos, Produção,
  Estoque, Receitas, Clientes, Cardápio, Financeiro, Caderneta,
  Etiquetas, Ajustes, Inteligência. Desbloqueio com PIN (hash PBKDF2).
- **Vendedor** (Bete): aparelho vendedor abre a **Caderneta** (fiado,
  cobranças, Pix) e enxerga as **encomendas** pelo Cardápio, incluindo
  a formação de custos de cada encomenda. No aparelho Admin, o perfil
  Bete é só consulta (Vendas somente leitura). Existe "modo Admin
  temporário" com PIN.

## Servidor (functions/)

| Rota | Quem chama | Para quê |
|---|---|---|
| `GET /pedido`, `/pedido-diaadia`, `/pedido-festa` | Cliente | Serve o HTML publicado no D1 (ou o arquivo estático, se nunca publicou) |
| `POST /api/pedido` | Cliente | Recebe o pedido; preço recalculado no servidor a partir da tabela `itens` |
| `PUT /api/admin/cardapio/:id` | App (token) | Publica cardápio (HTML + config + itens com preço) |
| `GET /api/admin/pedidos`, `/api/admin/pedidos/:uuid` | App (token) | Busca pedidos do site e atualiza status |
| `PUT/GET/HEAD /api/fotos/:hash` | App (sessão) | Foto do sync no R2, pasta `tenants/<loja>/fotos/` (`?publico=1` = pasta pública) |
| `PUT/GET/DELETE /api/admin/fotos/:uuid` | App (sessão ou token) | Fotos de insumos no R2, pasta `tenants/<loja>/insumos/` |
| `GET/PUT /api/admin/capa` | App (token) | Fotos dos cartões da tela inicial `/pedido` (foto no R2, lista no D1) |
| `PUT /api/admin/foto-publica/:hash` | App (token) | Sobe foto pública da loja nº 1 pro R2 (sem login do sync) |
| `GET/HEAD /api/foto-publica/:tenant/:hash` | Cliente | Serve a foto pública da loja com cache de 1 ano (`:hash` sozinho = loja nº 1, rota antiga) |
| `POST /api/auth/login` · `/refresh` · `/usuarios` | App | Login por usuário (tenant da sessão), atrás de `LOGIN_NOVO` |
| `GET/POST /api/auth/aparelhos` | App (Admin) | Lista aparelhos do tenant; revoga (soft) matando as sessões |
| `POST /api/sync` | App | Lote de operações + delta/snapshot, atrás de `LOGIN_NOVO`+`SYNC_NOVO` |
| `GET/POST /api/sync/conflitos` | App (Admin) | Conflitos pendentes e decisão registrada |

Proteções do servidor (`functions/_lib/`): token admin com comparação
em tempo constante e mínimo de 32 caracteres; preço decidido no
servidor em centavos inteiros (o navegador nunca manda preço); pedido
com uuid gerado na página, reenviar não duplica; limite por IP com hash
(não guarda o IP); validação de imagem por magic bytes e tamanho;
cabeçalhos de segurança em `public/_headers`.

## Cardápio público: casca fina + assets + R2

A página que o cliente abre tem três camadas:

1. **Casca** (HTML com dados: itens, preços, Pix) — muda a cada
   publicação, servida `no-cache`.
2. **CSS/JS compartilhados** — fonte única em
   `src/assets/cardapio-publico.css|js`, copiados para
   `public/cardapio-publico-v13.css|js` (único asset; versões antigas
   removidas, página antiga no D1 é reescrita pra v13 em `servir.js`) pelo script
   `scripts/gerar-assets-cardapio.mjs` (roda no `prebuild`/`predev`).
   Nome versionado + cache de 1 ano. Ao mudar o asset, subir a versão
   nos três lugares (script, gerador, `_headers`) — documentado no script.
   O estilo é um arquivo só consolidado; página antiga já publicada é
   reescrita pra ele ao servir, sem camada de compatibilidade.
3. **Fotos por URL** — ao publicar no servidor, as imagens embutidas
   (logo, banners, itens, kits) são extraídas, identificadas por hash e
   subidas ao R2 só se ainda não existirem, na pasta pública da loja
   (`src/services/fotosCardapioR2.js`). Falhou o upload, aquela imagem
   continua embutida em base64: nunca publica sem imagem.

**Foto no sync** segue o mesmo desenho: no aparelho a foto é dataURL
local; na fila e no estado do servidor ela é só a referência
`foto-r2:<sha256>` — base64 nunca entra na fila. Antes de sincronizar,
o aparelho sobe as fotos que faltam pra pasta da loja no R2
(`src/services/fotosServidor.js`, HEAD antes); ao aplicar
delta/snapshot, a referência baixa e volta a ser dataURL local.
Aparelho novo recebe as fotos junto com os dados; a Bete recebe foto
sem custo (o filtro por papel continua valendo) e outra loja não
alcança a pasta. Sem R2, a referência vira o marcador antigo e o sync
não trava por foto.

**Balcão/offline e arquivo compartilhado** geram a página
autossuficiente (CSS, JS, tema, QR e imagens embutidos), sem depender
de rede. É o mesmo gerador, sem o parâmetro `assetsExternos`.

## Estrutura de pastas

```
src/
  App.vue            shell, perfis, navegação, rolagem
  main.js            entrada; captura global de erros
  db.js              Dexie/IndexedDB, config, segredos fora do backup
  store.js           estado global (Pinia) e regras compartilhadas
  store/             custos, aparelho/PIN, perfis, backup, financeiro
  views/             telas (Tab*.vue)
  components/        componentes por área (painel, pedidos, receitas…)
  composables/       useCardapio (gerador da página pública), formulários…
  modules/           regras puras (kits, validade, itens de pedido…)
  services/          publicação D1, Drive, Pix, fotos R2, erros…
  assets/            tokens.css, main.css, cardapio-publico.css|js
functions/           API do servidor (Pages Functions)
migrations/          estrutura do D1, em ordem
public/              páginas públicas, tema, _headers, privacidade.html
scripts/             check-estilo, gerar assets do cardápio, ícones
tests/               testes das regras (node --test)
docs/                esta documentação
```

## Arquivos grandes conhecidos

Medição de 2026-12-30 (linhas). Não quebram nada hoje; o custo é
manutenção. Refatorar um por vez, com testes + build + conferência
visual entre etapas — nunca vários de uma vez.

| Arquivo | Linhas |
|---|---|
| `src/views/TabCaderneta.vue` | 6.001 |
| `src/views/TabCardapio.vue` | 4.345 |
| `src/views/TabFinanceiro.vue` | 3.150 |
| `src/views/TabReceitas.vue` | 2.756 |
| `src/store.js` | 2.277 |
| `src/composables/useCardapio.js` | 1.700 (era 3.836 antes da extração dos assets) |
| `src/views/TabAjustes.vue` | 1.659 |
| `src/views/TabInsumos.vue` | 1.317 |

## Decisões que não devem ser revertidas sem pensar

- Cadastro abre **direto editando** (decisão do Yves, 2027-01-01; o
  antigo modo leitura com botão Editar foi removido por completo).
  Cancelar/fechar com alteração não salva pergunta antes de descartar;
  item do Cardápio salva sozinho (autosave) e fecha com Concluído.
- Trocar de aba sempre volta a tela ao início.
- Listas em cartão com margem simétrica de 16px e respiro interno;
  nome de insumo/receita em até duas linhas, sem cortar com reticências.
- Informação importante sem exagero: essencial visível, detalhe
  recolhido sob demanda, sem duplicar o mesmo número na tela.
- Sem código morto: ESLint e `check:estilo` rodam no CI
  (`.github/workflows/ci.yml`: lint → estilo → testes → build).
