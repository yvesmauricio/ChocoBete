# Operação do ChocoBete

Manual de sobrevivência: como publicar, onde ficam as chaves e o que fazer
quando algo parar. Escrito a partir do código e dos problemas reais já
enfrentados (token recusado, Cloudflare Access barrando o cliente, botão
"Publicando…" travado).

## Publicar o cardápio

Publicação é **só no servidor (D1)** — o caminho antigo de commit no
repositório foi removido. Com a chave salva em Ajustes › Modo avançado
do dono › Servidor do Cardápio (D1), o app manda o cardápio para a API
(`PUT /api/admin/cardapio/:id`) e a página nova vale **em segundos**, na
próxima abertura do link. Sem deploy, sem espera. **Sem a chave, não há
publicação nem link do cliente** — o app avisa onde configurar; o balcão
offline e o arquivo compartilhado continuam autossuficientes. Desconectar
a chave num aparelho não tira do ar o que já foi publicado.

Botões que publicam: **Publicar** no topo de Receitas e o botão flutuante
do Cardápio. Os dois publicam **Festa + Dia a dia juntos** (o link do
cliente é um só, `/pedido`, onde ele escolhe). Cardápio sem nenhum item
ativo é pulado, para não apagar o que está no ar.

### Ordem ao subir código novo

Quando uma entrega muda o servidor ou os arquivos públicos (functions,
assets do cardápio, imagens no R2), a ordem importa:

0. **Exceção — migration nova no D1 vem antes do código** (ver "D1 e
   migrations" abaixo): aplicar a migration primeiro, só depois subir o
   zip. É o caso da `0003` (fundação multi-tenant).
1. **Primeiro o deploy do código** (subir o zip/projeto no Cloudflare Pages).
2. **Depois republicar os cardápios** pelo app.

Se inverter, nada quebra de forma grave — a página nova pode referenciar
arquivo que ainda não existe, ou as imagens ficam embutidas em base64
(reserva automática) — mas o ganho da entrega não aparece.

### O que o cliente baixa

- A página do cardápio é uma **casca fina** (dados: itens, preços, Pix),
  servida com `no-cache` — preço novo vale na hora.
- CSS/JS compartilhados (`/cardapio-publico-v13.css|js`, único asset;
  página antiga guardada no D1 é reescrita pra ele ao servir) têm nome
  versionado e cache de 1 ano: baixam uma vez.
- As fotos vão para o R2 e são servidas por URL com cache de 1 ano
  (ver "R2" abaixo). Se o upload de uma foto falhar, ela continua
  embutida na página — nunca publica cardápio sem imagem.
- Modo balcão e arquivo compartilhado continuam **autossuficientes**
  (CSS, JS e imagens embutidos), para funcionar offline.

## ADMIN_TOKEN (chave de administrador do servidor)

É a senha que o app usa para falar com o servidor: publicar cardápio,
buscar pedidos do site e subir fotos. O servidor compara o que o app
manda com a variável `ADMIN_TOKEN` do Cloudflare, caractere a caractere.

- **Gerar**: `openssl rand -hex 32` no terminal (64 caracteres).
  O mínimo aceito é **32 caracteres** — abaixo disso o servidor recusa
  tudo, mesmo com o token igual dos dois lados (trava de segurança em
  `functions/_lib/util.js`).
- **Onde colocar no servidor**: Cloudflare → Workers & Pages → projeto
  do ChocoBete → Settings → Environment variables → `ADMIN_TOKEN`,
  ambiente **Production**. Salvar **não basta: é obrigatório fazer
  redeploy** depois (Deployments → ⋯ → Retry deployment), porque
  variável nova só vale no próximo deploy.
- **Onde colocar no app**: Ajustes › Sistema › Modo avançado do dono ›
  Servidor do Cardápio (D1) → "Chave de administrador" → salvar (o app
  testa a conexão na hora).
- **O token não vai em backup nem sincronização** — fica só no aparelho
  onde foi digitado (`d1_publish_config` em `src/db.js`, marcado como
  segredo). Trocou de celular ou restaurou backup: precisa digitar de
  novo. Guarde o valor num gerenciador de senhas.
- **Ao trocar o token**, o antigo para de valer na hora: cole o novo em
  **todos os aparelhos** que publicam ou buscam pedidos (inclusive o da
  Bete, se ela usar).
- Não cole o token em conversa, print ou documento. Ele não é
  recuperável pelo painel do Cloudflare — perdeu, gera outro e troca
  nos dois lados.

O domínio público do link vem de `VITE_DOMINIO_PUBLICO` no build
(`VITE_GH_DOMINIO` antigo ainda é aceito como reserva de transição —
renomear no Cloudflare quando for mexer nas variáveis).

## Cloudflare Access: bypass obrigatório nos caminhos públicos

Se o domínio `chocobete.pages.dev` estiver protegido pelo Cloudflare
Access (Zero Trust), o cliente cai numa **tela de login** em vez de ver
o cardápio. O sintoma no console do navegador é erro de MIME:
o CSS/JS é "bloqueado" porque o servidor respondeu a página de login
(HTML) no lugar do arquivo — endereço `*.cloudflareaccess.com/.../login/...`.

Conserto: Zero Trust → Access → Applications → aplicação do domínio →
criar política **Bypass (Everyone)** para os caminhos públicos:

- `/pedido*` (páginas do cardápio, com e sem `.html`)
- `/cardapio-publico-*` (CSS/JS compartilhados)
- `/api/pedido*` (envio do pedido pelo cliente)
- `/api/foto-publica/*` (fotos do cardápio no R2)
- `/privacidade.html`
- ícones, logo e capa (`/icon-*`, `/logo-*`, `/capa/*`)

O resto (o app em si) pode continuar atrás de login, se quiser. Depois
de ajustar, teste os links numa **janela anônima** — é a visão do cliente.

## R2 (fotos) — bucket `chocobete-fotos`, binding `FOTOS`

O bucket guarda as fotos de cada loja na pasta dela
(`tenants/<loja>/fotos/`, `publico/` e `insumos/`): foto de receita/
cardápio/kit sincroniza como referência e sobe antes do sync, foto de
insumo e capa idem, e o cardápio público serve da pasta pública. O
código espera o binding com o nome **`FOTOS`** ligado ao projeto Pages
(bucket `chocobete-fotos`, classe Standard); sem ele, as rotas de foto
respondem 501, a publicação mantém as imagens embutidas e o sync segue
sem foto (referência vira marcador, dado não trava).

Plano gratuito do R2 (folga enorme para o uso atual):

- 10 GB de armazenamento/mês (classe **Standard** — a classe
  Infrequent Access cobra desde o primeiro byte, não usar)
- 1 milhão de escritas/mês, 10 milhões de leituras/mês
- Download (egress) sempre grátis

As fotos são identificadas pelo conteúdo (hash): republicar ou
resincronizar sem trocar foto gera **zero escritas** (HEAD antes). Para garantir o zero na fatura,
ative um alerta de orçamento no Cloudflare (Billing → Notifications):
passar do limite não bloqueia o serviço, só começa a cobrar o excedente.

## D1 e migrations

O banco D1 guarda cardápios publicados, itens com preço em centavos e
pedidos do site. A estrutura nasce das migrations em `migrations/`,
rodadas em ordem num banco novo:

- `0001_cardapio.sql` — tabelas `cardapios`, `itens`, `pedidos`,
  `pedido_itens` (dinheiro sempre INTEGER em centavos, ids uuid em TEXT,
  exclusão lógica com `apagado_em`).
- `0002_remove_registros.sql` — remove tabela antiga nunca usada.
- `0003_fundacao_tenant.sql` — fundação multi-tenant (etapa 1, invisível):
  cria o tenant nº 1 (`id='1'`, slug `chocobete` — a confeitaria do Yves)
  e adiciona `tenant_id TEXT NOT NULL DEFAULT '1'` em `cardapios`,
  `itens`, `pedidos` e `pedido_itens`. Toda consulta do servidor já
  filtra por `tenant_id` e todo insert grava o tenant explicitamente
  (`functions/_lib/tenant.js`); como só existe o tenant nº 1, nada muda
  para quem usa.

**ORDEM ao publicar a etapa 1: aplicar a migration `0003` no D1 ANTES de
publicar o zip com este código.** O código novo consulta `tenant_id` em
toda leitura/escrita; se o zip subir antes da migration, essas consultas
falham (coluna inexistente) e cardápio/pedidos param. Com a migration
aplicada antes, o código antigo continua funcionando normalmente (a
coluna nova tem `DEFAULT '1'`), então não há janela de quebra: migration
primeiro, zip depois, republicar os cardápios por último, como sempre.

**Flag `LOGIN_NOVO`**: variável de ambiente do Pages (Settings →
Environment variables, Production; vale só após redeploy, como o
`ADMIN_TOKEN`). Com o valor `'1'`, liga o login novo; **sem a variável
(ou com outro valor), nada muda** — o acesso continua como hoje
(Cloudflare Access + `ADMIN_TOKEN`). Não ligar antes da hora: ela é a
chave de virada da etapa 1, não um ajuste do dia a dia.

No banco atual a `0001` e a `0002` já rodaram; a `0003` entra na ordem
acima, junto da publicação da etapa 1. Os arquivos ficam como histórico
e como roteiro para recriar o banco (ou instalar para outra
confeitaria). **Não apagar.**

- `0004_sync_servidor.sql` — sync offline-first (etapa 3, piloto): estado
  por tenant (`registros_sync`), conflitos para decisão humana
  (`conflitos_sync`) e cursor/baseline (`sync_estado`). Aplicar **depois da
  `0003`** e antes de ligar as flags do piloto. Com as flags desligadas,
  as tabelas ficam vazias e nada muda.

**Sync pelo servidor (etapas 3–4)** — só a loja do Yves (tenant nº 1), sem
cadastro público nem cobrança. Na etapa 4 o servidor é a verdade de vez:
o Drive virou só exportação/importação manual com travas (nada sincroniza
por ele), restaurar aparelho é pelo snapshot do servidor, o Admin revoga
aparelho em Ajustes › Dados › Aparelhos com acesso e o PIN é trava local
de cada aparelho (hash nunca sobe nem vai em backup). Ativação inicial:

1. Aplicar `0003` e depois `0004` no D1 (uma vez cada).
2. Publicar o zip com este código.
3. No Pages, ligar `LOGIN_NOVO=1` **e** `SYNC_NOVO=1` (vale após redeploy).
   Sem as duas, `/api/sync` responde 404 e o app segue como hoje.
4. Criar os usuários Admin e Vendedor sem comando: no aparelho Admin,
   Ajustes → Dados e backup → “Piloto: sincronização pelo servidor” →
   “Primeira vez? Criar os usuários do piloto”. Colar o `ADMIN_TOKEN`
   (campo de senha, usado só naquela chamada — não fica salvo no
   aparelho, no backup nem em operação, e some ao fechar o cartão),
   nome, e-mail, senha (mínimo 8) e tipo; criar o Admin e depois o
   Vendedor, um de cada vez. Erros vêm traduzidos na tela: e-mail
   duplicado (409, é só entrar), token que não confere (401) e login
   novo desligado (404, conferir flag + redeploy). Por baixo é o
   `POST /api/auth/usuarios` da etapa 1. Esse formulário só existe em
   Ajustes — na folha “Este aparelho” da Bete ele não aparece.
5. **Primeiro no aparelho Admin**: Ajustes → Dados e backup → “Piloto:
   sincronização pelo servidor” → entrar. Ele envia o snapshot inicial
   (baseline) uma única vez e depois a fila de operações.
6. **Depois no aparelho da Bete**: folha “Este aparelho” → mesmo piloto →
   entrar como Vendedor. Ela recebe o snapshot filtrado pelo papel (custo
   só na encomenda; financeiro não desce) e passa a enviar a fila dela.
7. Conflito (ex.: cancelar venda já recebida) não some em silêncio: fica
   registrado para decisão do Admin em Ajustes › Dados › Conflitos para
   decidir. Para desligar o servidor num aparelho, “Desligar servidor
   neste aparelho” no mesmo cartão; para desligar para todos, remover
   `SYNC_NOVO` no Pages e redeployar.

**Ativar a etapa 4** (migrations 0003+0004 já aplicadas, flags já ligadas):
publicar o zip mantendo `LOGIN_NOVO=1` e `SYNC_NOVO=1` — nenhuma migration
nova. Em cada aparelho, abrir o app com internet e conferir fila zerada em
Ajustes › Dados. Entrar de novo uma vez (desligar/ligar o servidor no
cartão) para o nome do aparelho aparecer na lista de aparelhos. Conferir
**Aparelhos com acesso** e revogar só aparelho velho/perdido, depois de
sincronizar os que ainda estão na mão. Definir o PIN local em cada
aparelho (o PIN que já existia continua valendo naquele aparelho).
Opcional: exportar uma cópia manual para o Drive. Testar **Restaurar pelo
servidor** primeiro num aparelho secundário/desktop.

## CSP (Content-Security-Policy)

Cada rota tem a sua CSP, em modo **enforcing** (bloqueia de verdade;
report-only sem coletor de relatórios não geraria sinal nenhum). A fonte
única é `functions/_lib/csp.js`, com o porquê de cada origem comentado;
`public/_headers` repete as mesmas strings pros arquivos estáticos, e
`tests/csp.test.mjs` trava os dois lados iguais. Lembrete: **`_headers`
não vale pra resposta de Function** — quem serve HTML pela Function
(cardápios via D1, capa `/pedido`, APIs) manda a CSP na própria resposta.

| Rota | Quem manda | Resumo |
|---|---|---|
| `/`, `/index.html` (app) | `_headers` | `default-src 'none'`; script da própria origem + Google Identity (`accounts.google.com`, backup Drive) + cdnjs (só pdf.js; jsPDF/html2canvas empacotados); connect pro Drive (`www.googleapis.com`), GIS e `chocobete.pages.dev` (fotos/API fora do domínio); img `data:`/`blob:` (foto base64 e `createObjectURL`); frame do GIS e do balcão `srcdoc` |
| `/sw.js` | `_headers` | CSP própria porque governa os `fetch` do Workbox: connect pra fontes do Google e cdnjs (runtime caching) |
| `/pedido-diaadia`, `/pedido-festa` | Function (`servir.js`) + `_headers` no fallback estático | Só própria origem + fontes do Google; img `'self'` (R2 via `/api/foto-publica`) e `data:` (reserva base64); connect `'self'` (POST `/api/pedido`). Sem `unsafe-eval` |
| `/pedido` (capa) | Function (`pedido.js`) + `_headers` | Sem JS próprio; img `'self'`/`data:` (fotos da capa em base64) |
| `/privacidade.html`, `/offline.html` | `_headers` | Texto puro: nenhum script liberado |
| `/api/*` | Functions (`util.js`, fotos) | `default-src 'none'; sandbox` — JSON/foto aberto direto no navegador não roda script na nossa origem |

Todas fecham `object-src 'none'`, `base-uri`, `form-action` e
`frame-ancestors`. Os `'unsafe-inline'` que restam são dívida conhecida e
documentada em `csp.js`: `onclick` inline dos cardápios, `onload`/`onerror`
da capa e do app, `style=""` em runtime, e o cardápio do balcão num
`<iframe srcdoc>` que herda a CSP do app. O `'unsafe-eval'` do app vem da
lib de QR Code rodada via `new Function`; some quando ela virar módulo.
Link pra WhatsApp/Instagram não é governado pela CSP (é navegação, não
fetch), nem o SVG inline do QR Pix. A CSP que o Cloudflare já injeta
(`default-src https: 'unsafe-inline'`) continua em paralelo: o navegador
aplica a interseção das duas, então a nossa só aperta.

### Diagnosticar bloqueio de CSP no console

Sintoma: algo parou de carregar (fonte, foto, botão morto, backup do
Drive falhando) logo depois de um deploy. Abra o DevTools do navegador
(F12) na página afetada, aba **Console**, e procure:

```
Refused to load ... because it violates the following Content Security
Policy directive: "script-src ..."
```

A mensagem diz a diretiva e a URL bloqueada. Confira:

1. A origem bloqueada é legítima e nova? (serviço novo, CDN trocada)
   Então ela entra **nomeada** na CSP daquela rota em
   `functions/_lib/csp.js` **e** na string igual do `public/_headers`,
   com comentário de quem usa — nunca curinga (`*`, `https:` solto).
   Rode `npm test` (o teste de CSP confere a igualdade) e faça deploy.
2. A origem é desconhecida? Não libere: pode ser injeção ou extensão do
   navegador. Teste em janela anônima sem extensões antes de mexer.
3. Bloqueio em `connect-src` no backup/publicação: confira se o serviço
   mudou de domínio (Drive) antes de liberar qualquer coisa.

No celular sem DevTools: reproduza no computador com a mesma URL — a CSP
é a mesma. Pra conferir o cabeçalho que chegou de verdade:
`curl -sI https://chocobete.pages.dev/pedido-diaadia | grep -i content-security`
(troque a rota; nas rotas de Function a CSP vem da Function, não do
`_headers`).

## Problemas conhecidos e conserto

| Sintoma | Causa provável | Conserto |
|---|---|---|
| "Token não aceito pelo servidor" ao salvar | Valor do app ≠ `ADMIN_TOKEN` do Cloudflare; ou sem redeploy após trocar; ou token < 32 caracteres; ou espaço colado junto no painel; ou variável no ambiente Preview/outro projeto | Escolher um token, colar no Cloudflare (Production), redeploy, colar o mesmo no app |
| Botão "Publicando…" girando sem fim em Receitas | Ponte de publicação não concluída (corrigido em 2026-12-30; se voltar, é regressão) | Atualizar o app; se persistir, publicar pela tela do Cardápio e reportar |
| Cardápio sem estilo / erro de MIME no console | Cloudflare Access barrando os arquivos públicos | Bypass nos caminhos públicos (acima) e testar em janela anônima |
| Cliente vê preço antigo | Cache do navegador/PWA | As páginas públicas já são `no-cache`; pedir para fechar e reabrir o link |
| App não atualizou depois do deploy | Service worker segurando versão antiga | Fechar o app por completo e abrir de novo; o `version.json`/`sw.js` são servidos sem cache justamente para detectar atualização |
| Publicou mas foto não foi pro R2 | Deploy do código ainda não subiu, ou binding `FOTOS` ausente | Subir o código primeiro, republicar; conferir binding no projeto Pages |
| Fonte/foto/botão/backup parou após deploy, console diz "Refused to load … Content Security Policy" | CSP bloqueando origem legítima (serviço novo ou domínio trocado) | Seção CSP acima: liberar a origem nomeada em `csp.js` + `_headers`, nunca curinga |

## Verificação antes de entregar código novo

```bash
npm test            # testes das regras (dinheiro, CSV, custos, Pix, fotos R2)
npm run lint        # ESLint: variável não usada / código inalcançável
npm run check:estilo # trava do design system (tokens)
npm run build       # produção em dist/
```

Depois do deploy: abrir os dois links do cardápio em janela anônima,
montar um pedido de teste até o fim (WhatsApp/Pix) e conferir o balcão
offline.
