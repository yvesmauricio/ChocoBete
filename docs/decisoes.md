# Registro de decisões do ChocoBete

Por que o sistema é do jeito que é — para não rediscutir o que já foi
decidido, e para saber o que precisa de decisão nova do Yves antes de
mudar. Decisão nova entra aqui com data; decisão revertida fica
registrada como substituída, não apagada.

## Dados e sincronização

- **Servidor é a verdade** (etapa 4, 01/01/2027). Aparelho é cache +
  fila de operações; D1 guarda o estado. Offline continua vendendo;
  cancelar/corrigir sem internet é evento compensatório novo — nada é
  apagado nem reescrito, e conflito de dinheiro confirmado é decisão
  humana visível, nunca resolvido em silêncio.
- **Google Drive não sincroniza.** Depois do incidente de
  01/01/2027 (conta errada restaurando cópia antiga por cima), o
  Drive virou só exportação/importação manual com travas:
  comparação de números, segunda confirmação para cópia menor/antiga
  e bloqueio quando a conta difere da última usada.
- **Multi-tenant com só a loja do Yves registrada** (01/01/2027).
  Fundação pronta para outras lojas; cadastro público, cobrança e
  suporte só quando ele decidir vender (ver `plano-saas.md`).
- **PIN do Admin é trava local de cada aparelho** (etapa 4,
  substituindo a decisão anterior de PIN igual em todos): hash nunca
  sobe, nunca vai em backup; aparelho novo define o próprio.
- **Tokens e chaves são segredo**: nunca pedir, repetir ou guardar o
  valor; `ADMIN_TOKEN` é chave-mestra de bootstrap do dono da
  plataforma, não credencial de cliente nem de uso diário.
- **Correção não altera dado nem reescreve histórico** sem decisão
  explícita; campo novo é aditivo e tem fallback.

## Produto e perfis

- **Bete é o perfil vendedor**: abre a Caderneta, acessa
  encomendas pelo Cardápio e pode ver a formação detalhada de custos
  da encomenda. Financeiro não desce para o aparelho dela.
- **Custo, margem e lucro nunca aparecem para o cliente** — nem em
  WhatsApp, recibo, imagem, cardápio público ou etiqueta.
- **Kit tem dois lados que não se confundem**: "Adicional cobrado do
  cliente" × "Custo das embalagens". Custo fechado sem itemizar é
  válido; itemização é complemento e nunca duplica o custo manual.
- **Pré-pedido sempre** (01/01/2027): todo pedido do cardápio online
  grava pré-pedido no sistema, mesmo com pedido direto pelo WhatsApp
  ligado — o WhatsApp é a conversa informal, o registro fica no
  sistema. Cancelar pede motivo opcional em chips, sem engessar.
- **Produção nunca trava** por estoque zerado, negativo ou vencido:
  aviso discreto, confirmação e produção normal.
- **Pix em conta da empresa é só de cliente** e entra direto como
  Receita de Vendas; desconhecido em conta pessoal vai para
  "A classificar".
- **Cliente inativa** (parou de trabalhar na loja) sai das sugestões
  de reativar sem apagar histórico, e a marcação é reversível; se
  ainda deve, continua em Cobranças.
- **Conta financeira arquivável**: some do dia a dia sem perder
  histórico nem leitura do MEI dos meses passados; reversível.
- **Duplicado de importação é só do mesmo banco e da mesma conta**;
  registro antigo sem essa informação compara com todos. Na prévia,
  exceção é marcada item a item — o não marcado fica de fora.
- **Inteligência sugere, não cobra**: meta é bússola; ação da semana
  vem com impacto em R$ honesto e passo pequeno, e adiar/dispensar é
  escolha válida.

## Interface e navegação

- **App somente mobile** (31/12/2026): coluna única de até 430px;
  cardápio público continua responsivo, porque cliente também abre o
  link no computador.
- **Tema único Morning Fold** (01/01/2027): editorial quente,
  serifada nos títulos, respiro, chips/busca em pílula. Tema antigo
  (Atelier/legado) removido por completo, sem duplicação.
- **Cadastro abre direto editando** (01/01/2027, substituindo o modo
  leitura → Editar): sem pré-visualização e sem código morto dela.
- **Cardápio público mantém o layout clássico do Yves** (grade com
  foto, acordeão, Monte seu kit, Leve junto, barra de pedido), só
  com cores/fontes do tema atual. Barra de pedido mínimo vem
  desligada por padrão.
- **Herança entre cardápios**: mesmo produto herda descrição/foto/
  nome/emoji quando vazio num deles; **preço nunca herda**.
- **Sem truncamento**: nome quebra só entre palavras, nunca com
  reticências nem palavra partida; selo longo desce de linha (ou vai
  sob o nome) em vez de espremer a coluna.
- **Lista cartão é a anatomia única** das listas de cadastro
  (piloto aprovado em Receitas/Estoque); tela nova nasce nela, as
  demais migram ao serem mexidas — sem big bang.
- **Um caminho só por ação**: atalho duplicado sai (ex.: Editar
  cardápio mora no bloco Cardápio do Painel). Informação importante
  visível, detalhe recolhido sob demanda, sem duplicar o mesmo dado.
- Estoque com digitação direta, sem steppers −/+ (o −/+ do
  rendimento da receita fica). Trocar de aba volta a tela ao início.
  Lista de clientes sem foto do WhatsApp/manual nem importação em
  lote da agenda (30/12/2026).

## Infraestrutura e custo

- **Permanecer no plano free do Cloudflare/R2** (30/12/2026):
  melhoria de infraestrutura tem que caber nos limites gratuitos, e
  consumo estimado contra o limite é mostrado antes de propor algo
  que possa gerar cobrança. Para o uso atual, a margem é de sobra.
- **Publicação do cardápio é só pelo D1** (GitHub removido em
  01/01/2027); asset público é um só, versionado, e página antiga é
  reescrita para ele ao servir.
- **Sem script de CDN no app**: jsPDF, html2canvas e pdf.js
  empacotados e no precache — PDF e importação funcionam offline.
- **Fotos pelo servidor** (R2, pasta por loja, referência por hash):
  base64 nunca entra na fila de sincronização.
