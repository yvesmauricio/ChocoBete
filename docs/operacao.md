# Operação do ChocoBete

Manual de sobrevivência: como publicar, onde ficam as chaves e o que fazer
quando algo parar. Escrito a partir do código e dos problemas reais já
enfrentados (token recusado, Cloudflare Access barrando o cliente, botão
"Publicando…" travado).

## Publicar o cardápio

Há dois caminhos de publicação, e o app escolhe sozinho:

- **Servidor (D1)** — quando há token salvo em Ajustes › Publicação no
  servidor. O app manda o cardápio para a API (`PUT /api/admin/cardapio/:id`)
  e a página nova vale **em segundos**, na próxima abertura do link. Sem
  deploy, sem espera.
- **GitHub** — sem token, o app faz commit do HTML no repositório e é
  preciso esperar o deploy do Cloudflare Pages (minutos).

Botões que publicam: **Publicar** no topo de Receitas e o botão flutuante
do Cardápio. Os dois publicam **Festa + Dia a dia juntos** (o link do
cliente é um só, `/pedido`, onde ele escolhe). Cardápio sem nenhum item
ativo é pulado, para não apagar o que está no ar.

### Ordem ao subir código novo

Quando uma entrega muda o servidor ou os arquivos públicos (functions,
assets do cardápio, imagens no R2), a ordem importa:

1. **Primeiro o deploy do código** (subir o zip/projeto no Cloudflare Pages).
2. **Depois republicar os cardápios** pelo app.

Se inverter, nada quebra de forma grave — a página nova pode referenciar
arquivo que ainda não existe, ou as imagens ficam embutidas em base64
(reserva automática) — mas o ganho da entrega não aparece.

### O que o cliente baixa

- A página do cardápio é uma **casca fina** (dados: itens, preços, Pix),
  servida com `no-cache` — preço novo vale na hora.
- CSS/JS compartilhados (`/cardapio-publico-v7.css|js`; v1-v6 mantidos
  pras páginas antigas) têm nome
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
- **Onde colocar no app**: Ajustes › Publicação no servidor → "Chave de
  administrador" → salvar (o app testa a conexão na hora).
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

O token do GitHub é **outro** (começa com `github_pat_`, fica no cartão
vizinho dos Ajustes) e também não vai em backup.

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
- `/tema-atelier.css`
- `/api/pedido*` (envio do pedido pelo cliente)
- `/api/foto-publica/*` (fotos do cardápio no R2)
- `/privacidade.html`
- ícones, logo e capa (`/icon-*`, `/logo-*`, `/capa/*`)

O resto (o app em si) pode continuar atrás de login, se quiser. Depois
de ajustar, teste os links numa **janela anônima** — é a visão do cliente.

## R2 (fotos) — bucket `chocobete-fotos`, binding `FOTOS`

O bucket guarda fotos de insumos (internas, só com token), capa e fotos
públicas do cardápio. O código espera o binding com o nome **`FOTOS`**
ligado ao projeto Pages; sem ele, as rotas de foto respondem 501 e a
publicação mantém as imagens embutidas.

Plano gratuito do R2 (folga enorme para o uso atual):

- 10 GB de armazenamento/mês (classe **Standard** — a classe
  Infrequent Access cobra desde o primeiro byte, não usar)
- 1 milhão de escritas/mês, 10 milhões de leituras/mês
- Download (egress) sempre grátis

As fotos do cardápio são identificadas pelo conteúdo (hash): republicar
sem trocar foto gera **zero escritas**. Para garantir o zero na fatura,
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

No banco atual elas já rodaram; os arquivos ficam como histórico e como
roteiro para recriar o banco (ou instalar para outra confeitaria).
**Não apagar.**

## Problemas conhecidos e conserto

| Sintoma | Causa provável | Conserto |
|---|---|---|
| "Token não aceito pelo servidor" ao salvar | Valor do app ≠ `ADMIN_TOKEN` do Cloudflare; ou sem redeploy após trocar; ou token < 32 caracteres; ou espaço colado junto no painel; ou variável no ambiente Preview/outro projeto | Escolher um token, colar no Cloudflare (Production), redeploy, colar o mesmo no app |
| Botão "Publicando…" girando sem fim em Receitas | Ponte de publicação não concluída (corrigido em 2026-12-30; se voltar, é regressão) | Atualizar o app; se persistir, publicar pela tela do Cardápio e reportar |
| Cardápio sem estilo / erro de MIME no console | Cloudflare Access barrando os arquivos públicos | Bypass nos caminhos públicos (acima) e testar em janela anônima |
| Cliente vê preço antigo | Cache do navegador/PWA | As páginas públicas já são `no-cache`; pedir para fechar e reabrir o link |
| App não atualizou depois do deploy | Service worker segurando versão antiga | Fechar o app por completo e abrir de novo; o `version.json`/`sw.js` são servidos sem cache justamente para detectar atualização |
| Publicou mas foto não foi pro R2 | Deploy do código ainda não subiu, ou binding `FOTOS` ausente | Subir o código primeiro, republicar; conferir binding no projeto Pages |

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
