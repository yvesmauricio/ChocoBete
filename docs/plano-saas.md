# Plano SaaS do ChocoBete

Documento vivo do caminho entre o sistema de hoje e o produto
vendável para outras confeitarias. Estado conferido em 02/01/2027;
atualizar a cada etapa concluída ou decisão nova (registrar a decisão
em [`decisoes.md`](decisoes.md)).

## Onde estamos

Fundação multi-tenant pronta registrando **só a loja do Yves**
(tenant nº 1), por decisão dele em 01/01/2027 — vender é futuro, não
agora:

- `tenant_id` em tudo, tabelas `tenants`/`usuarios`/`aparelhos`/
  `sessoes`/`operacoes`, login por usuário atrás de `LOGIN_NOVO=1` e
  `SYNC_NOVO=1`, isolamento entre lojas testado (outra loja não
  acessa foto nem sabendo o hash).
- Servidor como verdade (etapa 4): sync offline-first por operações,
  conflito de dinheiro como decisão humana, revogação de aparelho,
  PIN local por aparelho, fotos pelo R2 na pasta da loja.
- Usuários Admin/Vendedor criados com `ADMIN_TOKEN` (chave-mestra de
  bootstrap, só do dono da plataforma — nunca de cliente).
- Três aparelhos em uso real desde 01/01/2027; plano free do
  Cloudflare/R2 com margem de sobra para uma loja.

## O que falta, em ordem

### 1. Cadastro de loja nova (o passo que destrava)

- Registro público criando tenant + usuário Admin da loja, sem
  `ADMIN_TOKEN`.
- Slug do cardápio público por loja (`chocobete.pages.dev/<loja>`),
  com a capa e os dois cardápios (Dia a dia/Festa) daquela loja.
- Convite de vendedor por e-mail/link, feito pelo Admin da loja.
- Onboarding de conta reaproveitando o wizard/checklist que já
  existem para banco zerado.
- Custo: cabe no plano free.

### 2. Regras por loja virando configuração

Hoje Pix, categorias, DAS, prazos, textos e identidade são os da loja
do Yves embutidos no código. Sem virar configuração por tenant, a
segunda loja herda regra errada:

- Pix e dados da loja, categorias do cardápio, prazos
  (antecedência, sinal, pedido mínimo), textos da página do cliente.
- Regras fiscais/financeiras pessoais (MEI/DAS, contas, natureza de
  lançamento) como configuração, não constante.
- Identidade visual da loja no cardápio público (logo, nome, cores
  dentro do tema Morning Fold).
- Custo: free. É trabalho de código, não de infraestrutura.

### 3. Cobrança e planos

- Planos, teste grátis, pagamento recorrente e suspensão por
  inadimplência **sem apagar dados** da loja.
- Sugestão registrada, **sem decisão do Yves**: Essencial
  R$ 49/mês, Completo R$ 89/mês, implantação assistida
  R$ 299–499 uma vez; começar com 2–3 confeitarias conhecidas a
  R$ 49/mês.
- Custo: taxa do meio de pagamento por transação — o primeiro custo
  real, só quando houver cliente pagante.

### 4. Operação de plataforma

- Painel do dono: lojas, planos, uso e estado de cada tenant.
- Backup do servidor (D1/R2) e restauração testada.
- Observabilidade: erros do servidor e do app visíveis para o dono,
  sem depender de captura do cliente.
- Suporte: canal e rotina; implantação assistida primeiro reduz a
  demanda.
- LGPD completa: exportar e apagar os dados de uma loja, retenção de
  operações antigas antes de podar, termos e privacidade por loja.
- Limites por plano e acompanhamento de consumo D1/R2 conforme as
  lojas entram (free no começo; observar antes de virar custo).

### 5. Prova antes de abrir

Recomendação registrada: **implantação assistida para 2–3
confeitarias conhecidas primeiro**, corrigir o que aparecer no uso
real, e só depois abrir cadastro público. Abrir para qualquer um
antes da prova transforma bug de fundação em suporte público.

## Decisões ainda abertas

- Login por e-mail/senha (atual) ou link mágico/WhatsApp.
- Fila de aparelho revogado: sobe após novo login ou é descartada
  com registro.
- Cifragem local dos dados no aparelho: já ou depois.
- Slug público basta ou domínio próprio vira item do plano pago.
- Preço e limites por plano (sugestão acima, sem decisão).
- Retenção de operações antigas antes de podar o livro-caixa.

## Custo

Nenhuma etapa exige plano pago para começar. O primeiro custo real é
a taxa de cobrança com cliente pagante; D1/R2 só viram custo se o
número de lojas crescer além da margem do free — acompanhar o
consumo contra os limites antes de propor qualquer upgrade.
