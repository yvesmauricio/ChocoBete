# Guia de publicação do ChocoBete

Passo a passo para subir uma entrega nova sem depender de memória.
Detalhes de chaves, Access, R2, D1 e CSP ficam em
[`operacao.md`](operacao.md); aqui é só a **ordem das operações**.

## Resumo da ordem

```
1. (só se houver) migration nova no D1
2. zip definitivo no Cloudflare Pages
3. conferir nos aparelhos (fila zerada)
4. republicar os cardápios pelo app
5. conferir como cliente (janela anônima)
```

A ordem importa: código novo pode esperar arquivo/migration que ainda
não existe. Invertendo, nada quebra de forma grave — a página pode
referenciar asset ausente ou a foto fica embutida em base64 (reserva
automática) — mas o ganho da entrega não aparece, e migration atrasada
pode derrubar cardápio/pedidos (coluna inexistente).

## 0. Antes de começar

- Use **só o zip definitivo mais recente** da entrega. Cada zip acumula
  todos os anteriores; publicar um antigo desfaz correções. Se houver
  vários zips do mesmo dia, o nome/data do definitivo é o que vale.
- O zip de código **nunca** leva dados do Yves, backup, token ou PIN —
  só código. Se um zip contiver `.env`, `node_modules/`, `dist/` ou
  `.wrangler/`, ele está sujo: não publique, peça um limpo.
- Confira se a entrega pede migration nova ou mudança de variável no
  Cloudflare. Se não pede, não mexa em nada lá: flags `LOGIN_NOVO=1` e
  `SYNC_NOVO=1` já estão ligadas e continuam.

## 1. Migration nova no D1 (só quando a entrega disser)

Migration vem **antes** do código:

1. Cloudflare → Workers & Pages → D1 → banco do ChocoBete → Console.
2. Cole o conteúdo do arquivo novo de `migrations/` (ex.:
   `0005_….sql`), na ordem numérica, um arquivo por vez.
3. Execute e confirme que não deu erro antes de seguir.

As migrations já aplicadas (`0001` a `0004`) não rodam de novo; os
arquivos ficam como histórico e roteiro para recriar o banco.

## 2. Publicar o zip no Cloudflare Pages

1. Cloudflare → Workers & Pages → projeto do ChocoBete →
   **Create deployment** (upload direto).
2. Envie o zip definitivo e aguarde o deploy terminar sem erro.
3. Se a entrega mudou variável de ambiente (ex.: `ADMIN_TOKEN`,
   flags), salvar a variável **não basta**: é obrigatório redeployar
   (Deployments → ⋯ → Retry deployment), porque variável nova só vale
   no próximo deploy.

## 3. Conferir nos aparelhos

1. Abra o app no celular Admin com internet, feche e reabra.
2. Em Ajustes › Dados e backup, confira **fila zerada** e última
   sincronização recente. O aviso de fila atualiza sozinho em todas
   as telas quando zera — não precisa reabrir a tela.
3. Repita no aparelho da Bete (perfil vendedor) e no desktop, se usar.
4. Confira a tela/fluxo que a entrega mudou, no aparelho real
   (~360px). Teste e build não substituem essa conferência.

Se algo der errado: **não importe cópia antiga do Drive por cima**.
Use "Restaurar pelo servidor" no cartão de sincronização ou pare e
peça ajuda antes de mexer nos dados.

## 4. Republicar os cardápios

Depois do deploy, abra o app como Admin e toque em **Publicar**
(Cardápio ou Receitas). Publica Festa + Dia a dia juntos no D1 e vale
em segundos no link do cliente — sem novo deploy.

Isso é necessário sempre que a entrega mexer em:

- asset do cardápio público (`cardapio-publico-v13.css|js` ou versão
  seguinte) — página antiga é reescrita para o asset atual ao servir,
  mas só republicando o cliente pega o visual/comportamento novo;
- fotos (URLs novas da pasta pública do R2);
- qualquer regra da página do cliente (pré-pedido, Pix, textos).

Editar o cardápio com internet publica sozinho após sincronizar;
republicar na mão é o passo de garantia depois de subir código novo.

## 5. Conferir como cliente

1. Abra `chocobete.pages.dev/pedido` numa **janela anônima** — é a
   visão do cliente, sem login. Capa, Dia a dia, Festa e Privacidade
   têm que abrir direto; tela de login = bypass do Cloudflare Access
   quebrado (ver `operacao.md`).
2. Monte um pedido de teste até o fim (pré-pedido gravado + WhatsApp)
   e confira que ele aparece em Pedidos para confirmar/cancelar.
3. Confira uma foto de produto carregando e o preço de um item
   conhecido.

## Checklist rápido

- [ ] Zip definitivo (o mais recente, limpo, sem dados/token)
- [ ] Migration nova aplicada antes, se a entrega pedir
- [ ] Deploy no Pages sem erro (+ redeploy se mudou variável)
- [ ] Admin e Bete sincronizados, fila zerada
- [ ] Cardápios republicados pelo app
- [ ] Link do cliente conferido em janela anônima
