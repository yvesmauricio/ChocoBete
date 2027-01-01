# ChocoBete — Arquitetura offline-first com servidor como verdade

**Data:** 01/01/2027 · **Estado:** desenho (nenhum código alterado)
**Base lida:** `~/workspace/chocobete-limpo` — Dexie v14 (`src/db.js`),
backup/sync Google Drive (`src/services/googleDriveBackup.js`, `merge.js`),
D1 só cardápio/pedidos (`migrations/0001–0002`), R2 fotos, perfis
Admin/Bete (`src/store/perfis.js`, `aparelho.js`), regras em
`docs/regras-de-negocio.md` e `docs/arquitetura.md`.

## 1. A ideia em uma frase

O aparelho continua trabalhando **sem rede, na hora** (cache + fila local),
mas quem decide o estado final é o **servidor**: toda ação vira uma
**operação** com ID único, sobe em ordem quando há rede, é validada lá e
volta como delta pros outros aparelhos. Nada é apagado nem reescrito —
cancelar e corrigir são **eventos novos** (compensatórios), como o
histórico do ChocoBete já exige.

```
┌─ Aparelho (Admin ou Bete) ──────────────┐      ┌─ Cloudflare ───────────────┐
│ Telas Vue (iguais)                     │      │ Pages Functions (API)      │
│   │ lê/escreve                         │      │  auth · validação · tenant │
│ Dexie/IndexedDB                        │ sync │ D1: verdade (tenant_id)    │
│  · tabelas de negócio (cache)          │◄────►│  · registros + operações   │
│  · fila_operacoes (pendentes)          │delta │  · cursor por aparelho     │
│  · meta_sync (cursor, relógio)         │      │ R2: fotos por tenant/hash  │
└────────────────────────────────────────┘      └────────────┬───────────────┘
                                                Cliente: /loja/<slug>/pedido
                                                (preço sempre no servidor)
```

O que **não** muda: telas, componentes, regras de custo/kit/fiado,
produção que nunca trava, cardápio público leve, balcão offline
autossuficiente. Muda **onde o dado mora em definitivo** e **como ele
viaja** — sai o backup inteiro no Drive, entra operação + delta.

## 2. Modelo de dados com tenant

### 2.1 Princípios (herdados do D1 atual)

- IDs são **uuid gerados no aparelho** (criar offline sem colidir) —
  já é assim em produtos/receitas/produções/pedidos e, via `uid`, nas
  tabelas de ID numérico (`src/uids.js`). No modelo novo, **tudo** ganha
  uuid; o `++id` local vira detalhe interno ou some.
- Dinheiro no servidor é **INTEGER em centavos**, nunca float (regra
  atual do D1). Quantidades com fração (g, ml) vão em inteiro de
  milésimos ou texto decimal validado — nunca float binário em soma.
- Exclusão é **lógica** (`apagado_em`), nunca `DELETE` — o outro
  aparelho precisa saber que sumiu (convenção já escrita na migração 0001).
- `atualizado_em` e a ordem final são **carimbados pelo servidor**;
  relógio do aparelho é só referência de exibição.

### 2.2 Tabelas do servidor (D1)

Toda tabela de negócio carrega `tenant_id` e **toda** consulta filtra
por ele — sem exceção, inclusive relatórios e jobs. Chave primária
composta `(tenant_id, uuid)` impede colisão e vazamento por ID chutado.

| Grupo | Tabelas | Observação |
|---|---|---|
| Conta | `tenants`, `usuarios`, `aparelhos`, `sessoes` | §6 |
| Cadastros | `insumos`, `receitas`, `clientes`, `lojas_fiado`, `clientes_fiado`, `formas_embalagens`, `config_tenant` | estado atual + versão |
| Movimento | `vendas_fiado`, `pagamentos_fiado`, `pedidos`, `pedido_itens`, `producoes`, `estoque_movimentos`, `financeiro`, `historico_precos*` | eventos, nunca editados no lugar |
| Cardápio | `cardapios`, `itens` (atuais + `tenant_id`, `slug`) | preço no servidor, como hoje |
| Sync | `operacoes`, `conflitos`, `cursores` | §3–§5 |

Duas formas de guardar, por tipo de dado:

1. **Cadastro** (insumo, receita, cliente, config): linha de estado
   atual com `versao` inteira + `atualizado_em` + `apagado_em`. O
   histórico de quem mudou o quê vive em `operacoes`.
2. **Movimento** (venda, pagamento, produção, lançamento, movimento de
   estoque): linha imutável de evento. Corrigir = evento novo apontando
   pro original (`compensa_uuid`). Saldo é soma de eventos — fiado,
   estoque e caixa nunca dependem de um número editável.

`operacoes` é o livro-caixa do sistema:

```sql
CREATE TABLE operacoes (
  tenant_id    TEXT NOT NULL,
  seq          INTEGER NOT NULL,        -- ordem final, dada pelo servidor
  op_id        TEXT NOT NULL,           -- uuid gerado no aparelho (idempotência)
  aparelho_id  TEXT NOT NULL,
  usuario_id   TEXT NOT NULL,
  papel        TEXT NOT NULL,           -- admin | vendedor
  tipo         TEXT NOT NULL,           -- venda_fiado.criar, pedido.cancelar…
  entidade     TEXT NOT NULL,           -- tabela alvo
  entidade_uuid TEXT NOT NULL,
  base_versao  INTEGER,                 -- versão que o aparelho viu (conflito)
  payload      TEXT NOT NULL,           -- JSON da operação (sem custo pro cliente)
  relogio      TEXT NOT NULL,           -- HLC do aparelho (§3.2)
  criado_aparelho_em INTEGER NOT NULL,  -- quando aconteceu no aparelho
  recebido_em  INTEGER NOT NULL,        -- carimbo do servidor
  resultado    TEXT NOT NULL,           -- aplicada | recusada | conflito
  motivo       TEXT,
  PRIMARY KEY (tenant_id, seq),
  UNIQUE (tenant_id, op_id)
);
```

`seq` é monotônico por tenant: é o cursor do delta (§4). Operação
recusada também fica gravada (auditoria), mas não entra no delta de
estado — só volta pro aparelho que a enviou, com o motivo.

### 2.3 No aparelho (Dexie)

As tabelas atuais continuam como **cache de leitura** (a tela não
muda), acrescidas de três tabelas de sync:

- `fila_operacoes`: `op_id, tipo, entidade, entidade_uuid, payload,
  base_versao, relogio, criado_em, estado (pendente|enviando|recusada),
  tentativas, motivo_recusa`.
- `meta_sync`: `tenant_id, aparelho_id, cursor_seq, ultimo_sync_em,
  relogio_hlc`.
- `conflitos_pendentes`: o que o servidor devolveu pra decisão humana.

Cada registro de negócio ganha, localmente: `versao` (última conhecida
do servidor), `sujo` (tem operação pendente) e `apagado_em`. A tela pode
mostrar um ponto discreto de “ainda não subiu” — sem bloquear nada.

## 3. Operações: ID, relógio e fila local

### 3.1 Anatomia de uma operação

Toda escrita do app passa por um único funil `registrarOperacao(tipo,
entidade, uuid, payload)` que, **na mesma transação Dexie**: aplica a
mudança no cache local (a tela já reflete) e grava a operação na fila.
Se o app fechar no meio, ou os dois aconteceram ou nenhum.

Tipos nomeados por intenção, não por tabela crua — é o que permite
validar regra no servidor:

`insumo.criar/editar/apagar`, `receita.criar/editar/apagar`,
`cliente.*`, `loja_fiado.*`, `venda_fiado.criar/cancelar/corrigir`,
`pagamento_fiado.registrar/estornar`, `pedido.criar/agendar/pronto/
entregar/cancelar/corrigir/receber`, `producao.registrar/concluir/
cancelar`, `estoque.entrada/ajuste`, `financeiro.lancar/classificar/
estornar`, `cardapio.publicar`, `config.alterar`.

Payload carrega **o fato**, não a tela: itens com nome/preço da época,
snapshot de custo quando a regra manda (interno), valores em centavos.
Custo/margem/quebra **nunca** vão em payload destinado a cliente, e só
descem pro aparelho conforme o papel (§6.3).

### 3.2 Relógio: HLC, não hora do celular

Relógio de celular atrasa, adianta e muda de fuso. Cada operação leva
um **Hybrid Logical Clock**: `fisico_ms.contador.aparelho_id`
(ex.: `1798755404000.0003.a1b2`). Ele ordena operações do mesmo
aparelho sem depender do relógio estar certo e desempata entre
aparelhos de forma determinística. A **ordem final**, porém, é o `seq`
do servidor: HLC serve pra exibição (“aconteceu às 14h32 no aparelho da
Bete”) e pra regra de cadastro (§5), nunca pra reordenar o passado.

### 3.3 Fila e envio

- Envio em lotes (ex.: até 100 operações ou 256 KB por requisição),
  **na ordem da fila** — venda antes do cancelamento dela, sempre.
- Idempotência por `op_id`: reenviar o mesmo lote (rede caiu no meio)
  não duplica nada; o servidor responde o resultado já gravado.
- Backoff com jitter em falha de rede; fila nunca é descartada por
  erro — operação recusada por regra sai da fila pra
  `conflitos_pendentes` com motivo legível, sem travar as seguintes
  que não dependem dela. Dependência explícita (`depende_de: op_id`)
  segura só quem depende.
- Gatilhos de sync: abrir o app, voltar a rede (`online`), voltar do
  segundo plano, ação importante (venda/pagamento) e botão manual.
  Sem polling agressivo: no free, requisição é orçamento (§8).

## 4. Protocolo de sincronização (delta)

Um endpoint só, `POST /api/sync`, autenticado (§6):

```jsonc
// pedido
{ "aparelho_id": "…", "cursor": 12345, "operacoes": [ /* lote da fila */ ] }
// resposta
{ "resultados": [ { "op_id": "…", "resultado": "aplicada", "seq": 12346 },
                  { "op_id": "…", "resultado": "recusada", "motivo": "…" },
                  { "op_id": "…", "resultado": "conflito", "conflito_id": "…" } ],
  "delta": [ /* operações de outros aparelhos com seq > cursor */ ],
  "cursor": 12380, "servidor_em": 1798755405000 }
```

Regras do protocolo:

1. **Enviar e receber na mesma ida**: menos requisições, estado sempre
   convergindo. Delta paginado (ex.: 500 operações/página) com cursor
   novo a cada página; aparelho novo ou muito atrasado recebe
   **snapshot** (estado atual) + cursor, em vez de replay desde o zero.
2. Aplicar delta local é transacional e idempotente: operação já vista
   (`op_id` conhecido) é ignorada; o cache local é projeção das
   operações, nunca editado por fora do funil.
3. Operação própria que volta no delta apenas confirma (marca
   `versao`/`sujo=false`) — a tela não pisca nem duplica.
4. Versão do protocolo no cabeçalho (`sync_v: 1`): servidor aceita a
   versão anterior durante a transição de aparelhos desatualizados.
5. Compressão gzip do corpo; payload de foto **não** viaja aqui (§7).

Primeira entrada de um aparelho: login → snapshot do tenant filtrado
pelo papel → cursor → fila vazia. É o substituto do “restaurar backup”.

## 5. Validação no servidor e conflitos por tipo

O servidor **não confia** no aparelho: confere tenant da sessão (nunca
o `tenant_id` do corpo), papel pode fazer aquilo, entidade existe e é
do tenant, valores são inteiros/centavos dentro de faixa, e a regra de
negócio do tipo. Preço de pedido do site continua recalculado no
servidor, como hoje.

Conflito não é erro: é dois fatos verdadeiros que precisam de regra.
Por tipo:

| Tipo | Regra | Exemplo |
|---|---|---|
| Venda/fiado/pagamento | **Evento soma**; nunca conflita consigo | Bete vende offline, Admin vende online: as duas valem |
| Cancelamento/correção | Evento compensatório; vale se o original existe e não foi compensado antes | Cancelar venda já cancelada → recusada com motivo |
| Cancelar × já recebido | **Conflito humano**: não aplica sozinho | Bete cancela offline; Admin já recebeu o fiado → decisão do Admin (estornar recebimento ou manter venda), os dois eventos visíveis |
| Cadastro (insumo/receita/cliente) | Último a gravar vence **por campo** se `base_versao` divergir; histórico em `operacoes` permite desfazer | Admin muda preço, Bete muda nome do mesmo cliente: os dois ficam |
| Apagar × editar | Apagar vence, edição vira conflito recuperável (lixeira por 30 dias) | — |
| Estoque | **Movimento soma**; saldo pode ficar negativo sem travar (regra atual) e gera aviso | Produção offline consome o que a compra online repôs |
| Produção | Registrar/concluir são eventos; concluir o mesmo lote em 2 aparelhos = segundo vira duplicado detectado por `lote_uuid`, não dobra consumo | Pendência consciente atual, resolvida aqui |
| Financeiro | Lançamento é evento; importação mantém `hash_duplicidade` como chave natural — mesmo extrato em 2 aparelhos = mesmo lançamento; classificação é cadastro (último vence por campo); gêmeas continuam pedindo confirmação | Pix empresa → Receita de Vendas validado no servidor pela conta marcada |
| Pedido (site/balcão) | Transição de status validada por máquina de estados; entregar × cancelar = conflito humano; edição com `base_versao` velha = por campo | Taxa de entrega conjunta continua cobrada uma vez (regra no servidor) |
| Config/cardápio | Último vence; publicar é operação com versão — publicar por cima de publicação mais nova avisa antes | Pendência de publicação vira estado do servidor |

Princípio geral: **o que é fato soma; o que é cadastro, último vence
com histórico; o que mexe em dinheiro já confirmado pede humano.**
Nada some em silêncio: recusa e conflito sempre voltam com motivo e
ficam visíveis numa tela “Pendências de sincronização” (Admin decide;
Bete só vê que foi enviado pra decisão).

### O caso da Bete, passo a passo

1. 10h, sem rede: vende fiado → evento local + fila; tela mostra a venda.
2. 15h, ainda sem rede: cancela → evento compensatório local + fila,
   depois do original; fiado/estoque já refletem.
3. 18h, rede volta: fila sobe em ordem; servidor valida venda e
   cancelamento, aplica os dois, devolve confirmação e o delta do dia.
4. Se o Admin recebeu esse fiado às 12h: o cancelamento vira conflito
   na tela do Admin — estornar o recebimento ou manter a venda. A Bete
   não é bloqueada nem perde o registro do que fez.

## 6. Autenticação, papéis e revogação

### 6.1 Contas

- `tenants` (confeitaria), `usuarios` (pessoa, e-mail + senha com hash
  forte no servidor — Argon2id ou PBKDF2 com parâmetros atuais),
  `aparelhos` (nome, plataforma, último sync), `sessoes` (token de
  acesso curto, ~15 min, + refresh rotativo por aparelho).
- Login no aparelho uma vez; depois desbloqueio local por PIN/biometria
  (o PIN atual continua como trava local, não como identidade).
- **Revogação**: Admin lista aparelhos e revoga um — refresh morre,
  próximo sync recebe 401 e o app volta pra tela de login sem apagar a
  fila (operações pendentes de aparelho revogado só sobem após novo
  login autorizado; decisão em §10).
- Substitui: Cloudflare Access como porta do app, `ADMIN_TOKEN`
  digitado na mão e token do GitHub. Access pode continuar protegendo
  rotas internas de operação, não o produto.

### 6.2 Papéis (por tenant, não por aparelho)

- **Admin**: tudo, incluindo custo, financeiro, config, aparelhos,
  conflitos e cobrança da assinatura.
- **Vendedor** (Bete): Caderneta, encomendas, cardápio/balcão, kit —
  e a **formação de custos da encomenda**, como hoje.
- Papel viaja no token e é conferido **no servidor a cada operação**;
  esconder botão na tela é só conforto, não segurança.

### 6.3 Custo conforme o papel

- Snapshot/delta são **filtrados no servidor pelo papel**: aparelho
  vendedor recebe custo só onde a regra permite (detalhe da encomenda);
  financeiro, margem de receita e custo de insumo não descem.
- Cliente (cardápio público) nunca recebe custo/margem/quebra — a
  casca pública é gerada só com valores de venda, como hoje, e o
  payload de pedido do site é validado sem nenhum campo interno.
- WhatsApp/recibo/etiqueta continuam saindo do aparelho só com venda.

## 7. Cifragem local, fotos e cardápio público

- **Em repouso no aparelho**: IndexedDB não é cifrado por padrão.
  Opções, em ordem de custo/benefício: (a) confiar na trava do
  aparelho + PIN do app (estado atual, aceitável pra 1ª versão);
  (b) cifrar tabelas sensíveis (financeiro, fiado, clientes) com
  AES-GCM e chave derivada do PIN/senha via WebCrypto, chave só em
  memória após desbloqueio. (b) protege aparelho roubado desligado,
  mas complica busca local e recuperação de senha — decisão em §10.
- **Em trânsito**: HTTPS sempre; token nunca em URL; CSP atual mantida.
- **Fotos**: R2 com prefixo `tenants/<tenant_id>/…`; foto pública por
  hash de conteúdo como hoje (dedupe), foto interna só com sessão e
  papel. Upload é operação separada da fila (retomável, fora do sync),
  e o registro referencia a chave — sync nunca carrega binário.
- **Cardápio público**: `/loja/<slug>/pedido` (+ diaadia/festa) e
  domínio próprio como evolução; casca + assets versionados + fotos
  por URL, exatamente o desenho atual, agora gerado a partir do estado
  do servidor ao publicar. Balcão offline continua gerando a página
  autossuficiente no aparelho.

## 8. Limites do plano free Cloudflare (estimativa)

Limites conferidos em 01/01/2027 (fontes na época; confirmar antes de
comprometer): Workers/Pages Functions **100 mil requisições/dia** e
10 ms de CPU por requisição; D1 **5 milhões de linhas lidas/dia**,
**100 mil linhas escritas/dia**, **5 GB** total (500 MB por banco no
free); R2 **10 GB-mês**, 1 milhão de operações de escrita e 10 milhões
de leitura/mês, saída gratuita.

Estimativa por confeitaria ativa (2 aparelhos, dia movimentado):

| Item | Uso estimado/dia | Gargalo |
|---|---|---|
| Sync (lotes + delta) | 50–200 requisições | longe dos 100 mil até ~500 tenants |
| Operações escritas | 200–800 linhas (op + estado) | 100 mil/dia ≈ 125–500 tenants |
| Leituras D1 | delta indexado por `(tenant_id, seq)`: ~1 linha por operação recebida | folgado |
| Cardápio público | casca por visita; assets/fotos em cache | visita não é sync; cache segura |
| R2 fotos | dezenas de MB por tenant | 10 GB ≈ centenas de tenants |

Leitura honesta: o free aguenta a **implantação assistida e as
primeiras dezenas de confeitarias** com folga; o primeiro teto real é
**linhas escritas do D1** e **CPU de 10 ms** por requisição (validação
precisa ser enxuta, lote bem dimensionado). Passar disso é o plano pago
de entrada do Workers — custo pequeno perto de mensalidade de cliente,
mas é decisão de negócio, não surpresa: monitorar uso por tenant desde
o dia um e alertar a 70% do teto.

Cuidados de desenho pro free: delta sempre indexado (nunca varrer
tabela), snapshot só na primeira entrada, nada de polling, imagens
fora do D1, `operacoes` arquivável (snapshot + poda de operações
antigas já incorporadas, mantendo auditoria mínima).

## 9. Migração a partir do atual, sem big bang

Cada etapa entrega valor sozinha e mantém o app funcionando; Drive
continua como rede de segurança até a etapa 4.

1. **Fundação invisível**: tabelas `tenants/usuarios/aparelhos/sessoes/
   operacoes` no D1, `tenant_id` nas tabelas atuais de cardápio/pedido,
   login novo atrás de flag. App atual intacto; seu tenant é o nº 1.
2. **Fila local sem trocar o transporte**: funil `registrarOperacao` +
   `fila_operacoes` no Dexie gravando operações, ainda sincronizando
   pelo Drive. Valida o modelo de operação com risco zero — se a fila
   divergir do backup, aparece em teste, não em produção.
3. **Sync de verdade em paralelo**: `POST /api/sync` com validação e
   delta; seus dois aparelhos (Admin + Bete) como piloto, Drive ainda
   ligado como backup. Critério de saída: uma semana sem divergência
   entre servidor e backup.
4. **Servidor vira verdade**: Drive vira só exportação/backup manual;
   snapshot substitui restauração; revogação de aparelho ativa.
5. **Multi-tenant de produto**: slug do cardápio, onboarding, convite
   de vendedor, regras suas virando configuração, cobrança e LGPD.
   Só aqui entra a segunda confeitaria — idealmente assistida.
6. **Endurecimento**: cifragem local (se decidido), poda de operações,
   observabilidade, alertas de teto do free, testes de isolamento
   (tenant A nunca lê B) no CI.

Testes que nascem junto: idempotência de lote, ordem da fila,
cancelamento compensatório, conflito cancelar×recebido, delta
paginado, snapshot de aparelho novo, isolamento entre tenants, papel
vendedor sem custo fora da encomenda, produção offline com estoque
negativo sem travar.

## 10. Riscos e decisões do Yves

**Riscos principais**

- **Vazamento entre tenants**: mitigado por `tenant_id` em tudo,
  chave composta, filtro obrigatório e teste de isolamento — é o risco
  que não pode acontecer uma vez sequer.
- **Validação duplicada** (aparelho e servidor): regra escrita duas
  vezes diverge; mitigar compartilhando módulos puros (`src/modules/`)
  entre app e Functions sempre que possível.
- **CPU de 10 ms no free**: lote grande com validação pesada estoura;
  dimensionar lote e medir desde o piloto.
- **Aparelho perdido com fila pendente**: venda feita e nunca subida
  não existe pro servidor; mitigar com sync oportunista e aviso de
  pendência antiga na tela.
- **Você vira suporte e responsável pelo dado dos outros**: backup do
  servidor, exportação por tenant e processo de saída são produto, não
  detalhe.

**Decisões que são suas**

1. Login por e-mail/senha ou link mágico/WhatsApp? (vendedora sem
   e-mail é comum)
2. Aparelho revogado com fila pendente: operações sobem após novo
   login ou são descartadas com registro?
3. Cifragem local já na fundação ou depois dos primeiros clientes?
4. Slug público (`/loja/nome`) basta ou domínio próprio por cliente
   entra no plano pago?
5. Preço e limite por plano (aparelhos, fotos, pedidos) — define quando
   o free acaba e o pago começa.
6. Quanto tempo guardar operação antiga (auditoria) antes de podar?

## 11. Resumo da recomendação

Não é reescrever o ChocoBete: é trocar o **transporte e a verdade**
embaixo das mesmas telas. Fila de operações + delta + validação no
servidor resolve, de uma vez, o sync por backup inteiro, o conflito
entre aparelhos, a revogação e a fundação do multi-tenant — mantendo
offline de verdade pra Bete. Começar pela fundação invisível e pelo
piloto nos seus dois aparelhos; vender assistido antes de abrir
cadastro público.
