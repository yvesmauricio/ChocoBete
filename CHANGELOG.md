# Changelog

O que mudou em cada entrega, da mais recente para a mais antiga.
Formato: data, título curto e o que o usuário percebe (detalhe técnico
só quando importa para operação). Toda entrega nova entra aqui, no topo.

## 2027-01-02

- **Editor de cardápio compacto e vendável.** Os cartões de item
  ficaram justos ao conteúdo (sem o vão morto embaixo da descrição):
  foto de 52px, nome com o ponto de situação, preço e margem à
  direita e as setas de ordem num trilho integrado à borda do
  cartão. **Publicar** saiu da pílula flutuante sobre a lista e virou
  barra inferior do editor, com o estado (publicado ou alterações
  pendentes) e o atalho de tela cheia ao lado. No detalhe do item, a
  prévia "como o cliente vê" não gruda mais sobre o conteúdo ao
  rolar. Margem e custo no editor aparecem só no Admin.

- **Listas como no código aprovado e navegação sem piscar.** As
  listas voltaram ao desenho anterior à migração para o padrão
  cartão (Estoque e Clientes como referência): cartão só em
  Receitas/Estoque, demais listas como estavam, botões flutuantes
  e rodapés intactos. No Estoque, a exclamação de validade não
  aumenta mais o cartão — todos ficam do mesmo tamanho. E abrir
  **Pedidos** ou **O que tenho hoje** não mostra mais o editor do
  cardápio antes: a tela certa já nasce aberta, nos dois perfis,
  na primeira vez e nas seguintes.

- **Faxina final de código solto.** Saíram 419 classes CSS sem uso
  (549 regras) conferidas uma a uma — a maior parte era resto de
  telas que mudaram de casa (Caderneta, Inteligência, Cardápio,
  Financeiro) —, duas funções mortas do store e exports que ninguém
  importava. Classes de transição, do cardápio público gerado e dos
  ícones foram conferidas e ficaram. Nada muda no uso.

- **Receitas e Estoque no padrão do mockup.** As duas listas viraram
  piloto da **variante cartão** da linha de lista: foto/ícone maior à
  esquerda, nome inteiro, custo/preço embaixo e valor com margem à
  direita, com os espaçamentos da foto e o tema Morning Fold. Os
  botões flutuantes continuam como antes; no Estoque, o atalho
  **+ Repor** saiu da linha (repor segue na folha ⋯ e no toque
  longo).

- **Listas sem moldura dupla e selo sob o nome.** Receitas e Estoque
  perderam o cartão em volta da lista — cada linha já é um cartão,
  então a moldura só apertava. Na Inteligência › Clientes, o selo
  ("Bom pagador · histórico curto") saiu da direita e foi para baixo
  do nome: à direita fica só o valor, e o nome não espreme mais.

## 2027-01-01

- **Editar cardápio dentro do bloco Cardápio do Painel.** O atalho
  saiu da grade de ações e virou linha do bloco **Cardápio**, junto
  de **O que tenho hoje** e do link digital — um caminho só, inclusive
  antes da primeira publicação (o botão duplicado **Montar meu
  cardápio** saiu). As ações principais ficaram **Compras** e
  **Vendas da Bete**, mais baixas, e **Pedidos em aberto** zerado
  não aparece mais em verde.

- **Importar extrato em PDF sem depender de internet.** O leitor de
  PDF da importação (pdf.js) agora vem empacotado no app, na versão
  instalada e com o worker junto no cache offline — antes carregava
  uma versão antiga de um CDN e nem abria sem conexão. Com isso, não
  sobrou nenhum script de CDN no app.

- **PDF do cardápio sem depender de internet.** O gerador de PDF
  (jsPDF) e o de imagem (html2canvas) agora vêm empacotados no app,
  na versão instalada — antes o PDF carregava uma versão antiga de
  um CDN e falhava sem conexão. Gerar o cardápio em PDF/imagem
  funciona offline. De quebra, saíram exports mortos do código
  (funções que ninguém chamava), sem mudar comportamento.

- **Importar no visual novo, repetido sob seu controle.** A aba
  **Financeiro › Importar** ganhou o cartão da referência: banco ativo
  em seletor segmentado com ponto colorido, situação resumida
  ("Atualizado até…", selo **Em dia**) e upload grande e centrado —
  conta arquivada continua fora do seletor, com **Gerenciar contas**
  no cartão. E repetido agora é só repetido **no mesmo banco e na
  mesma conta** (mesma data, valor e descrição): o mesmo Pix em outro
  banco ou outra conta entra normal. Registro antigo sem banco/conta
  continua comparado com todos. Na prévia, **"N já no sistema"** abre
  a lista dos repetidos; marque só o que for outra transação igual
  para importar junto — o não marcado fica de fora.

- **Conta arquivada + Importar mais leve.** Conta que você não usa mais
  (ex.: Itaú) pode ser **arquivada** em Ajustes › Financeiro › Contas:
  ela some do importar e das escolhas do dia a dia, mas o histórico e
  o MEI dos meses passados ficam intactos, e dá para **restaurar**
  quando quiser na seção recolhida **Contas arquivadas**. A aba
  **Financeiro › Importar** virou um fluxo só — **1 Conta, 2 Arquivo,
  3 Conferir** — com banco em chips (quando há mais de um), situação
  só do banco escolhido, conta única já mostrada sem precisar
  selecionar, pendências em linhas compactas e extratos guardados
  recolhidos no fim.

- **Ações da semana mais diretas.** Botões do cartão em **uma linha**
  (ação principal, **Adiar** e **Dispensar**) também em 360px, textos
  menores e objetivos, e o cartão de reativar não tem mais o botão
  **Chamar fulano no WhatsApp** — ele abre direto a lista de quem
  sumiu (**Ver lista**).

- **Listas sem texto espremido.** Na Inteligência/Clientes, selo longo
  ("Bom pagador · histórico curto") roubava a largura e o nome
  quebrava no meio da palavra. Agora, no app inteiro, a coluna de
  texto das listas tem largura mínima garantida e selo/valor
  **desce de linha** quando não cabe ao lado em 360px — nome quebra
  só entre palavras e nada corta com reticências (Caderneta,
  consulta de vendas, pedidos, financeiro, kits e demais listas
  irmãs no mesmo padrão).

- **Notificação de fila sempre atual.** O cardápio já atualizava
  sozinho quando a internet voltava, mas **Dados e backup** podia
  seguir exibindo "1 operação na fila" com a fila já zerada: o cartão
  guardava uma cópia do estado, relida só ao abrir a tela. Agora a
  fila tem uma fonte reativa única e **Painel, Mais, Ajustes/Dados e
  backup e o aparelho da Bete** mostram a mesma contagem, atualizando
  na hora em que a fila zera — sem fechar e reabrir nada. Vale também
  ao contrário: edição offline aparece como pendente em tudo, e falha
  no meio do sync relê a contagem (parte pode ter subido).

- **Cliente inativa + IA sem pressão.** Quem parou de trabalhar na loja
  (ou mudou) pode ser marcada **inativa** com motivo (Saiu da loja,
  Mudou, Outro) direto na lista **Sumiram** da Inteligência, na ficha
  dela ou no cadastro da Caderneta. Ela some de Sumiram e das ações
  de reativar, o histórico fica guardado, aparece no filtro
  **Inativas** e volta para ativa quando quiser. Os prompts da IA da
  Inteligência agora pedem **sugestão sem pressão**: meta como
  bússola (não obrigação), passo pequeno e concreto, impacto
  estimado em R$/mês com a conta resumida — e nunca reativar cliente
  marcada inativa.

- **Offline volta sozinho: sync e publicação automáticos.** Editar o
  cardápio sem internet e voltar a rede agora sincroniza a fila sem ir
  em **Dados e backup** (gatilhos de internet/foco/volta ao app/timer
  em todos os perfis + retry com espera crescente quando a primeira
  tentativa falha com a rede instável; fetch do sync ganhou timeout,
  que era o que podia travar todas as tentativas seguintes). Com a
  fila zerada, a **publicação pendente do cardápio online acontece
  sozinha** — sem voltar na edição e tocar em Publicar. Sem chave do
  servidor ou sem número neste aparelho, nada avisa em enxurrada: a
  pendência continua visível no botão Publicar.

- **Pré-pedido sempre registrado.** Todo pedido do cardápio online nasce
  **pré-pedido** no sistema, mesmo com **Pedido direto pelo WhatsApp**
  ligado: o cliente cai na conversa com o nº do pré-pedido e a loja
  confirma ou cancela em **Pedidos** (filtro Pré-pedidos, no topo da
  lista). Cancelar pede motivo **opcional** em chips rápidos (Preço,
  Prazo, Desistiu, Sem resposta, Outro) + detalhe livre — dá pra
  cancelar sem dizer nada. O histórico mostra a origem (WhatsApp ×
  sistema) e o motivo; pré-pedido não confirmado não entra no total a
  entregar nem no a receber. Asset do cardápio público subiu pra v13:
  depois de publicar, **republicar os cardápios uma vez** pra página
  nova registrar o pré-pedido também no modo WhatsApp.

- **Editar cardápio no perfil vendedor corrigido.** A tela não rolava
  (o corpo crescia além da tela e era cortado) e os botões flutuantes
  Publicar e tela cheia não apareciam. Agora a edição se contém em
  altura cheia com rolagem própria, cabeçalho fixo, abas Dia a
  dia/Festa grudadas no topo do corpo e os dois FABs visíveis, sem
  cobrir o fim da lista. Publicar sem a chave do servidor no aparelho
  avisa para pedir ao Admin, em vez de apontar para Ajustes.

- **Fotos pelo servidor (R2 por loja).** Foto de receita, item do
  cardápio, kit, banner e logo agora sincroniza entre aparelhos: na
  fila vai só a referência (`foto-r2:<hash>`), a imagem sobe pro bucket
  `chocobete-fotos` na pasta da loja antes do sync e o aparelho novo
  baixa junto com os dados — a Bete recebe as fotos sem nenhum custo e
  outra loja não alcança a pasta. Foto de insumo também passou a
  autenticar pela sessão da loja (antes só token do servidor, sem
  tenant), o cardápio público serve da pasta pública da loja e a capa
  da primeira tela guarda a foto no R2 em vez de base64 no D1. Sem R2,
  nada trava: a foto fica local e o sync segue. Republicar/resincronizar
  sem trocar foto não escreve nada (plano free).

- **Faxina de temas: Morning Fold único, sem resquício.** Assets antigos
  do cardápio público (v1–v10), o tema de compatibilidade
  (`tema-atelier.css`) e a camada legada removidos — só o v12 existe;
  página antiga guardada no servidor é reescrita pro v12 ao abrir, sem
  precisar republicar. Arquivos de reserva do cardápio regenerados no
  gerador atual e cardápio impresso (PDF/imagem) nas cores e fontes
  Morning Fold. Barra inferior e avisos do app usam as cores dos
  tokens, sem tom solto.
- **Visual Morning Fold no app inteiro** (amostras de Painel/Receitas
  aprovadas): editorial quente — fundo creme, bordas caramelo,
  marrom-chocolate, títulos serifados, rótulos espaçados, botões e
  chips em pílula, mais respiro e um assunto por cartão. Aplicado
  pelos tokens/componentes, sem mudar função; cardápio público mantém
  o layout clássico, só com a paleta nova (asset v12 — republicar os
  cardápios uma vez para o cliente pegar a cor nova).

- **Painel da Bete mais respirável**: mais espaço entre os blocos,
  atalhos agrupados num cartão só com divisórias, QR do Pix maior e
  barra inferior (Lançar fiado / Cobranças) mais clara. O Pix continua
  aberto por padrão e **não mostra mais o telefone/chave mascarada**
  com asterisco — nem no painel, nem no Pix da cobrança.
- **Painel Admin redesenhado**: menos congestionado e com cara de SaaS.
  Saudação menor, Pedidos/A receber num cartão só dividido, Compras /
  Editar cardápio / Vendas da Bete em grade compacta sem subtítulo
  repetido, Atenção hoje agrupada num cartão de linhas e Cardápio num
  bloco só (o que tenho hoje + link digital). Respiro inferior maior:
  o botão + não cobre mais Enviar/Copiar/Abrir no fim da tela.
- **Etapa 4: servidor é a verdade de vez** (só a loja do Yves, sem
  cadastro público nem cobrança). O Google Drive **não sincroniza
  mais**: virou cópia manual em Ajustes → Dados e backup —
  **Exportar cópia para o Drive** e **Importar cópia do Drive**, os
  dois com confirmação mostrando conta e números; exportar avisa se a
  cópia de lá mudou e importar é bloqueado com venda ainda não enviada
  ao servidor. Importação feita pelo Admin logado restabelece o
  servidor a partir do aparelho; sem Admin, fica o aviso “Importação
  ainda não vale no servidor”. Aparelho bagunçado se conserta com
  **Restaurar pelo servidor** (guarda cópia local antes, bloqueia com
  fila pendente e apaga o que só existe naquele aparelho). Novo
  **Aparelhos com acesso** (Ajustes → Dados, só Admin): lista quem está
  conectado e permite **Revogar** aparelho perdido/aposentado — ele não
  sincroniza mais. O **PIN do Admin virou trava de cada aparelho**: o
  PIN que já existia continua valendo naquele celular, aparelho novo
  define o próprio e o PIN nunca vai para o servidor nem para backup.
  Nenhuma migration nova; flags `LOGIN_NOVO`/`SYNC_NOVO` continuam
  ligadas.

- **Gerenciar cópias no Google Drive** (Ajustes → Sistema → Modo
  avançado do dono): conecta numa conta Google só para ver e excluir
  as cópias guardadas na área oculta do Drive — aquela que não aparece
  no site do Drive. Nada é baixado, mesclado ou sincronizado, a
  conexão normal do aparelho não é tocada e toda exclusão pede
  confirmação mostrando de qual conta é. Serve para limpar cópias
  velhas de uma conta conectada por engano.

- **Ajustes reorganizados**: “Erros recentes neste aparelho” saiu de
  Dados e backup para Sistema → Modo avançado do dono (diagnóstico,
  junto da infraestrutura); a aba Vendas virou **Operação**
  (“Vendas e operação”), porque também guarda a lista de compras.
  Nenhuma função mudou.

- **Área de decisão de conflitos (Admin)**: Ajustes → Dados e backup
  ganhou **Conflitos para decidir** — lista o que cada aparelho tentou
  fazer, quem/quando e como o registro está no servidor, em linguagem
  simples, sem precisar abrir o D1. O Admin decide **manter como está
  no servidor** ou **aplicar o que o aparelho tentou**; a decisão fica
  registrada no histórico do servidor, nada é apagado em silêncio e os
  outros aparelhos recebem o resultado no próximo sync. O aviso “Há
  conflito para decidir” cai direto nessa área; a Bete só vê que a
  decisão é do Admin (a lista é só do Admin).

- **Servidor é a proteção principal**: mensagens de segurança
  padronizadas (Painel/Mais, Ajustes, Caderneta e folha da Bete).
  Drive desconectado não alarma mais quando o servidor está
  sincronizado; aviso só com risco real — fila pendente há mais de um
  dia, conflito para decidir, mais de uma semana sem sincronizar ou
  mais de um mês sem baixar uma cópia de reserva. Drive virou cópia
  opcional nos Ajustes, abaixo do cartão do servidor.

- **Proteções anti-sobrescrita**: restaurar (arquivo, Drive, versão do
  histórico ou cópia local) mostra a comparação de números — clientes,
  fiados e financeiro do arquivo × deste aparelho — e pergunta se a
  Caderneta atual fica ou é trocada; arquivo menor ou mais antigo exige
  uma segunda confirmação explícita. A conta Google conectada mostra o
  e-mail e, se for diferente da última usada no aparelho, avisa antes de
  sincronizar/restaurar (sync automático pausa). No servidor, lote que
  apagaria muitos registros de uma vez vira conflito para o Admin
  decidir, baseline bem menor que o servidor é recusada, e o Admin tem
  **Restabelecer servidor a partir deste aparelho** (com os números na
  confirmação; nada é apagado sem registro).


- **Publicação pelo GitHub removida**: cardápio publica só no servidor
  (D1). Saíram o serviço de commit no repositório, o campo de token nos
  Ajustes e os caminhos reserva; sem a chave do servidor configurada, o
  app avisa onde configurar e não mostra link nenhum (nunca o de outra
  confeitaria). O token antigo guardado no aparelho é apagado na
  atualização e backup antigo não o traz de volta. Balcão offline e
  arquivo compartilhado continuam autossuficientes. Domínio público do
  build agora é `VITE_DOMINIO_PUBLICO` (o nome antigo ainda é aceito).


- **Onboarding de negócio + exemplos (telas vazias P3)**: primeiro
  acesso do Admin com banco zerado abre um wizard curto — nome da
  loja, WhatsApp e Pix, conta do banco e primeira receita guiada,
  com **Pular** sempre à mão; quem já tem dados nunca vê e a Bete não
  tem onboarding de negócio. Dá para explorar com dados de exemplo
  (2 insumos, 1 receita e 1 cliente marcados “Exemplo”), que não
  entram no cardápio, no checklist nem no MEI e somem num toque em
  **Apagar exemplos** no Painel, sem tocar em dado real.

- **Primeiros passos para quem está começando**: Painel (Admin) e
  dashboard da Bete ganham um checklist com progresso derivado dos
  dados reais — empresa/Pix, insumo, receita com preço, item ativo,
  publicar, primeiro cliente/pedido e convidar vendedor (opcional);
  na Bete, só os passos dela, sem custo. Cada passo abre o cadastro
  certo, o cartão some sozinho quando o essencial está feito (quem já
  opera nunca vê) e pode ser dispensado.

- **Inteligência vira ação**: a tela abre nas **Ações da semana** —
  3 a 5 cartões com valor estimado e botão (cobrar vencidos abrindo as
  cobranças, reativar quem sumiu pelo WhatsApp, preparar a Páscoa,
  registrar a produção de bolos da Bete e regularizar o DAS), com
  **Adiar** (7 dias) e **Dispensar** (30 dias). Correções da auditoria:
  Resumo na virada de mês/ano abre pelo último mês fechado; Investir em
  janeiro mostra o faturado do ano fechado anterior, nomeado; efeito de
  reajuste anterior ao início da Caderneta não aparece mais; meta de
  retirada acima do teto da fórmula do Preço Certo vira aviso visível
  com a falta em R$ e recomendação de volume; "bom pagador" com pouco
  histórico é rotulado como histórico curto.

- **Criar usuários do piloto sem comando**: no cartão “Piloto:
  sincronização pelo servidor” (Ajustes → Dados e backup), o trecho
  “Primeira vez? Criar os usuários do piloto” cria o Admin e o Vendedor
  colando o `ADMIN_TOKEN` num campo de senha — o token é usado só naquela
  chamada, não fica salvo no aparelho/backup e some ao fechar o cartão.
  Erros traduzidos na tela (e-mail duplicado, token que não confere,
  login novo desligado). Na folha “Este aparelho” da Bete o formulário
  não aparece.

- **Sync pelo servidor em piloto (offline-first, etapa 3)**: nasceu o
  `POST /api/sync` — o aparelho envia a fila de operações em ordem e recebe
  o delta do que o outro aparelho fez, com o servidor validando tenant,
  papel e regra (pagamento soma, cancelar venda já recebida vira conflito
  visível para o Admin, produção nunca trava por estoque). Aparelho novo
  recebe snapshot filtrado pelo papel: a Bete só vê custo na encomenda e
  financeiro não desce para ela. **Nada muda para quem usa** enquanto o
  piloto estiver desligado: ele exige as flags `LOGIN_NOVO` + `SYNC_NOVO`
  no servidor e login no cartão “Piloto: sincronização pelo servidor”
  (Ajustes → Dados e backup no Admin; folha “Este aparelho” na Bete), e o
  Drive continua em paralelo durante o piloto. Operação: aplicar a
  migration `0004` depois da `0003`, antes de ligar as flags (ver
  `docs/operacao.md`).

- **Fila local de operações (offline-first, etapa 2)**: cada escrita do
  app (cadastro, venda/fiado, pagamento, pedido, produção, estoque,
  financeiro, configuração) passou a registrar também uma operação
  nomeada numa fila interna do aparelho, na mesma gravação — se fechar
  no meio, ou os dois aconteceram ou nenhum. **Nada muda para quem
  usa**: telas, comportamento e sincronização pelo Drive continuam os
  mesmos; a fila não entra no backup (é de cada aparelho, para não
  duplicar) e serve para validar o modelo antes de o servidor virar a
  fonte da verdade (etapa 3). Banco local sobe para a versão 15
  (tabelas internas novas, sem tocar nos dados existentes).

- **Fundação invisível multi-tenant (etapa 1)**: o servidor passou a
  filtrar toda consulta ao banco pelo tenant (a confeitaria dona dos
  dados) e a gravar o tenant em cada registro novo. Hoje só existe um
  tenant — o do Yves, o nº 1 — então **nada muda para quem usa**: mesmo
  app, mesmo cardápio, mesmos pedidos, mesmo acesso. É só o alicerce
  para um dia atender outras confeitarias sem misturar os dados.
  Operação: aplicar a migration `0003` no D1 **antes** de publicar este
  código (ver `docs/operacao.md`); a flag `LOGIN_NOVO` continua desligada.

- **Caderneta nas peças padronizadas, só nas listas simples
  (componentes únicos, etapa 6 — final)**: busca de lojas/clientes,
  telas vazias (lojas, clientes, cobranças e histórico), quantidade
  −/+ do lançar fiado e do editar venda e a descrição de "outro
  valor" passaram a usar as peças padronizadas. Nada muda para quem
  usa: Pix continua aberto sem valor, Receber/Cobrar/Pix continuam
  visíveis no cartão recolhido, cadastrar loja/cliente continua
  avançando direto, quantidade continua digitável e segurar −/+
  continua repetindo (zero digitado continua avisando sem tirar o
  item, categoria sem preço continua abrindo Preços pelo +). Linhas
  com ⋯/saldo, cartão de cobranças, histórico e campos dos modais
  ficaram como estavam, de propósito: têm desenho próprio.

- **Stepper e estado vazio padronizados (componentes únicos,
  etapa 5)**: quantidade −/+ de Compras, Cozinha, Pedidos (prontas e
  produzir), editar pedido e Receitas (ingrediente e rendimento) e
  as telas vazias de Compras, Cozinha, Produção, Financeiro,
  Estoque, Receitas, Briefing, Kits e Inteligência passaram a usar
  as peças padronizadas. Nada muda para quem usa: digitar a
  quantidade continua valendo, segurar −/+ continua repetindo onde
  já repetia, zero continua avisando sem remover o item, o −/+ do
  rendimento continua e o Estoque continua sem stepper (digitação
  direta). Produção continua sem travar por estoque.

- **Ajustes nos componentes únicos (etapa 4a)**: dados do negócio,
  contato, perfis, metas, taxas, tokens e os cadastros de conta e
  categoria passaram a usar os campos padronizados. Nada muda para
  quem usa: o que salva na hora continua com o selo, o que é manual
  continua avisando alterações não salvas (ponto no menu e pergunta
  ao trocar de seção), PIN e tokens continuam sem aparecer, e a
  escolha Empresa/Pessoal da conta continua decidindo a
  classificação do Pix na importação.

- **Kits nos componentes únicos (etapa 4b)**: nome, capacidade,
  custo das embalagens, caixa e extras, tempo de montar, adicional
  cobrado do cliente (ou preço fechado), margem e presente passaram
  a usar os campos padronizados. Nada muda para quem usa: o passo a
  passo Caixa → Embalagem → Preço → Sabores continua igual, com o
  adicional cobrado separado do custo das embalagens
  (cobrado − custo = sobra), itemização opcional somando como
  complemento e custo só interno, nunca para o cliente.

- **Clientes nos componentes únicos (etapa 3)**: busca e campos
  nome/telefone/endereço passaram a usar as peças padronizadas.
  Nada muda para quem usa: busca varrendo todos, duplicado
  bloqueado, ficha e cadastro direto editando como antes.

- **Editor de item do Cardápio nos componentes únicos (etapa 3)**:
  preço, nome exibido e origem da descrição (Digital/PDF) passaram
  a usar os mesmos campos padronizados do Estoque. Nada muda para
  quem usa: o editor continua salvando sozinho a cada mudança, com
  **Concluído** no rodapé, herança entre cardápios (preço nunca
  herda), descrição até 140 caracteres e custo só interno.

- **Busca, filtros e linhas de lista padronizados (componentes
  únicos, etapa 2)**: a busca em pílula com chips de filtro e a
  linha de lista com folha ⋯ viraram peças únicas reaproveitadas
  por Estoque e Receitas — antes cada tela tinha a sua cópia.
  Nada muda para quem usa: filtros, contagens, ações da linha e
  o toque longo para repor continuam iguais.

- **Listas legíveis e barra de título firme ao rolar**: na lista de
  Compras o nome do item ficava espremido pelo stepper/preço
  ("Amen/Caran") — agora o nome ocupa a linha de cima inteiro e os
  controles ficam embaixo; no Estoque o **+ Repor** desceu para a
  linha do preço e o nome não corta mais ("Amendoi m…"). O mesmo
  fim de nome truncado vale para Receitas, Clientes, Financeiro,
  Cardápio, Cozinha e Produção. Ao rolar, a barra de título não
  muda mais de altura (era o deslocamento com o conteúdo saltando
  por baixo) e as barras de filtro/abas fixas grudam abaixo do
  cabeçalho, nunca por cima dele.

- **Cadastro abre direto editando**: saiu a pré-visualização/modo
  leitura de Receitas, Estoque, Clientes, item do Cardápio e
  formas/embalagens — sem botão **Editar** para habilitar os campos
  nem faixa "você está editando". Cancelar/Salvar continuam, fechar
  com alteração não salva pergunta antes de descartar, e o item do
  Cardápio continua salvando sozinho (Concluído no rodapé).

- **Título não quebra no meio da palavra**: "Configurações" no
  editor do Cardápio e "Compras" no Painel/Mais podiam partir em
  "Configura/ções" e "Compra/s". Título de tela, modal e folha
  agora é um só (mesma fonte, tamanho e peso em todo o app),
  título de seção/cartão idem, e botão/tag/chip/segmented nunca
  partem a palavra — quebram entre palavras ou o selo ao lado
  desce de linha. Nome de pessoa/produto continua sem reticências.

- **"Editar cardápio" abre a edição, não o balcão**: o atalho do
  Painel podia cair na tela cheia do cardápio em vez da edição
  quando a tela ainda estava carregando. Agora quem chega por
  atalho (Editar, O que tenho hoje) nunca vê o balcão no caminho,
  na primeira vez e nas seguintes, com "abrir sempre em tela
  cheia" ligado ou não; voltar continua retornando ao Painel.

## 2026-12-31

- **Clientes sem modo (interno)**: a tela de Clientes deixou de ter
  modos escondidos (Admin, embutido na Caderneta, somente leitura) e
  virou um miolo comum com dois invólucros finos — um pro Admin
  (sync no cabeçalho, "+ Pedido", botão Novo cliente, atalho do
  fiado) e um pra Caderneta da Bete (voltar pro painel dela). Nada
  muda no uso: mesma lista, busca, ficha, cadastro e fiado nos dois
  perfis.

- **Pedidos e Montar Kits são telas próprias (interno)**: no Admin,
  Pedidos e Montar Kits deixaram de ser painéis escondidos dentro do
  Cardápio e viraram telas da navegação, como as outras — abrir um
  deles não monta mais o editor do Cardápio por baixo, e o voltar
  segue o histórico comum (Kits volta pra tela de onde veio; Pedidos
  continua na barra de baixo). Nada muda no uso: mesmos menus, lista,
  janela de kits e atalhos da Bete.

- **Cardápio separado em telas próprias (interno)**: Balcão (tela
  cheia), Pedidos e Kits saíram do arquivo gigante do Cardápio e
  viraram componentes próprios que recebem parâmetros e avisam
  fechar/voltar — a edição ficou só edição. Nada muda no uso:
  mesmos fluxos, retornos, trava do balcão e custos só pra quem vende.

- **Atalho Editar cardápio na primeira abertura**: corrigido — na
  primeira vez o atalho caía na tela cheia de balcão e só abria a
  edição depois de voltar. Agora abre direto na edição já na primeira
  vez, sem piscar o balcão; visitas normais ao Cardápio continuam
  abrindo o balcão como antes.

- **Atalho Editar cardápio no Painel Admin**: linha de atalho junto ao
  atalho de perfil abre direto a edição do cardápio (itens, preços e
  fotos), sem passar pela tela cheia de balcão — mesmo com "abrir
  sempre em tela cheia" ligado — e voltar retorna ao Painel. O
  "Editar" miúdo do cartão do link saiu pra não duplicar o caminho;
  o cartão ficou só com Enviar/Copiar/Abrir.

- **Cardápio idêntico nos dois perfis**: edição e tela cheia do
  Cardápio perderam a identidade caderninho no perfil vendedor — mesmo
  cabeçalho, título na fonte padrão, cores do Padrão/Festa e botões
  Compartilhar/Editar no Admin e na Bete. E o botão voltar de barra de
  título é um só, sem borda, no app inteiro (modais, Painel, Etiquetas,
  Produção, Caderneta, Estoque e Vendas inclusive).

- **Voltar da edição no Admin + botão voltar padronizado**: no Admin o
  voltar da edição ainda caía no Painel (a tela cheia aberta pelo **+**
  do Painel não registrava a origem, e remontar a tela perdia o
  registro). Agora a origem fica guardada fora da tela e voltar sempre
  reabre o cardápio em tela cheia como estava. O botão voltar das
  barras de título é um só nos dois perfis e na tela cheia — mesmo
  tamanho (44px), ícone, cor e fundo ao tocar.

- **Voltar da edição retorna ao cardápio** (relato no aparelho): quem
  entra em **Editar** a partir do cardápio em tela cheia (balcão) e
  volta — seta do cabeçalho ou voltar do Android — reabre a tela cheia
  como estava, no mesmo Padrão/Festa e com a trava de volta, em vez de
  cair no Painel — nos dois perfis, Admin e vendedor. Edição aberta
  por outro caminho mantém o retorno de sempre.

- **Navegação do balcão corrigida** (relato no aparelho): trocar
  Padrão → Festa na tela cheia não destrava mais o **Editar** — “Abrir
  sempre em tela cheia” vale pros dois cardápios e ligar/desligar grava
  nos dois. **Editar** abre a edição do cardápio que está na tela,
  mesmo quando a tela cheia abriu pelo **+** do Painel ou de Pedidos
  (antes caía no Painel). Novo pedido guarda a origem: voltar sem
  finalizar retorna ao Painel ou à lista de Pedidos, conforme de onde
  chamou; finalizar continua caindo em Pedidos.

- **Cabeçalho do balcão em duas linhas**: linha 1 com voltar, título
  Cardápio, Compartilhar (44px) e Editar — iguais no Admin e na Bete;
  linha 2 com Padrão/Festa em largura total. No modo balcão travado o
  botão continua chamando Editar, com cadeado: segurar 1s destrava e
  abre a edição, toque curto só avisa “Segure 1s para editar” (saiu a
  pílula “Segure 1s” que congestionava a barra).

- **Rodada 3 da auditoria UX de fluxos (polimento)**: alvos de toque
  mínimos de 44px nas ações listadas e nomes sem reticências (cliente,
  itens do pedido, título de modal, itens do Mais); terminologia
  unificada (Lançar fiado, Receber/Registrar pagamento/Quitar dívida,
  Registrar recebido, Financeiro, Produção) no app e no manual, com
  dicas antes só em title virando texto visível; atalho da receita pro
  insumo sem preço, "O que tenho hoje" também na Festa e busca ao
  classificar lançamento; dica de PIN esquecido com caminho certo,
  conta nova exige escolher Empresa/Pessoal, desenho da categoria sem
  jargão, saldo da cliente ao escolher pra lançar fiado e formulário
  de cliente com opcionais marcados e "Mais detalhes" recolhido.

- **Rodada 2 da auditoria UX de fluxos**: voltar do Android fecha
  modais e folhas (uma camada por vez) e desce passo a passo nas
  Etiquetas; quantidade digitável na Nova Venda e no editar pedido,
  com stepper que repete ao segurar; Ajustes com selo "salva na hora"
  e botão que mostra alterações não salvas, sem descartar edição;
  importar extrato mostra prévia (conta, natureza, quantidade,
  período e totais) antes de gravar, com "Classificar agora" e
  desfazer que não some ao trocar de banco; ação principal do pedido
  fixa no rodapé da folha, fiado resolvido dentro do editor de
  entrega e cadastro de loja no próprio fiado; Etiquetas com trava
  ao gerar e seleção mantida até conferir o alinhamento; Clientes
  bloqueia/mescla duplicado ao salvar e a busca varre todos; badge
  de urgência no botão Mais e KPI "A receber" abre o filtro Fiado.

- **Rodada 1 da auditoria UX de fluxos**: Repor também na folha ⋯ do
  estoque; pendência de publicação global (editar receita ou preço no
  item marca Publicar, toast lembra publicar); Cobranças com
  Quitar/Cobrar/Pix visíveis e com rótulo no cartão recolhido; Pix com
  valor da falta no Pagamento do pedido e Pix da cobrança mesmo sem
  telefone (QR presencial); diálogos de escolha com saída neutra
  (tocar fora não grava); confirmação nomeando a ação em limpar lote,
  desligar categoria, preço em massa, menor preço e limpar
  recebido/tirar do fiado; faixa fixa "Modo Admin temporário — Sair";
  toast de erro mais longo e nunca verde, sucesso de pedido com toast
  curto; FAB do Painel abre novo pedido direto e volta a Pedidos;
  cadastrar loja/cliente no meio da venda avança ao próximo passo.

- **App somente mobile**: removido o layout desktop do app (colunas de
  tabela, resumo lateral de etiquetas, folhas centradas em tela larga);
  o app é uma coluna única de até 430px, centralizada com fundo neutro
  em tela maior. O botão "+ Repor" do estoque, que só existia na coluna
  de desktop escondida no celular, agora aparece na linha quando o
  insumo precisa repor. Cardápio público continua responsivo.

- **Herança entre cardápios**: produto que está no Dia a dia e em Festas
  herda descrição, foto, nome exibido e emoji quando o campo está vazio
  num deles; preenchido continua valendo só naquele cardápio. Preço
  nunca herda. Peso (da receita) e "mostrar peso" valem nos dois. O
  editor indica quando o valor é herdado e o aviso de cadastro
  incompleto não acusa o que herda. Republicar os cardápios pra valer
  na página do cliente.

## 2026-12-30

- **Cardápio público: toque, placeholder e cadastro incompleto**:
  título e descrição do item agora abrem o detalhe (antes só o ícone
  de ampliar foto); item sem foto sai do rosa e fica em creme do tema
  com losango discreto; espaço garantido em "Encomendas com 2 dias de
  antecedência". No app, Cardápios mostra aviso recolhível com
  contagem e nomes dos itens ativos sem descrição e sem foto do
  cardápio aberto. Asset público **v10**: publicar e republicar os
  cardápios.

- **CSP própria + auditoria de escape**: escapes corrigidos nos
  geradores de HTML (texto do sinal, categoria no aviso de mínimo,
  fotos em atributo, JSON em script, documentos) com testes de
  payload malicioso; CSP enforcing por rota (app, cardápios, capa,
  privacidade, APIs) em `_headers` e nas Functions, origens fechadas
  e unsafe inevitáveis documentados em `docs/operacao.md`. Asset
  público subiu pra **v9**: publicar o código e **republicar os
  cardápios**; conferir no console Drive, PDF e publicação.

- **Sem imagem embutida em data URI nas páginas públicas**: uma CSP
  restrita (`default-src https:`, sem `img-src data:`) bloqueava a
  divisória e a seta da capa /pedido, que eram fundos `data:` — viraram
  SVG inline, mesmo visual. Os ícones do cardápio (máscaras `data:`)
  viraram sprite SVG inline no HTML gerado e a seta do select do app
  virou gradiente CSS, pelo mesmo motivo. Asset público subiu pra
  **v8** (anteriores mantidos): publicar o código e **republicar os
  cardápios**. A CSP não é nossa (não há `Content-Security-Policy` no
  `_headers`); a correção é não depender de `data:`.

- **Capa /pedido na pele do sistema**: a página inicial do cliente
  manteve o layout e o logotipo, mas trocou o rosa e as fontes antigas
  pelas cores e fontes do sistema (Young Serif + Plus Jakarta Sans),
  ganhou o link **Privacidade** no rodapé e ficou leve: logotipo e
  miniaturas viraram arquivos com cache em vez de imagens embutidas
  (427 KB → 9 KB de página). Publicar o código já vale; não precisa
  republicar os cardápios.

- **Estilo dos cardápios consolidado**: o visual do cardápio do cliente
  virou **um arquivo só** (layout clássico + cores e fontes do sistema),
  sem camada de tema por cima, sem cor/fonte antiga e sem regra morta.
  O visual não mudou. Asset público subiu pra **v7** (anteriores
  mantidos): publicar o código e **republicar os cardápios**. Página
  antiga já publicada continua com a cara atual pelo tema de
  compatibilidade, sem precisar republicar.

- **Fontes do Monte seu kit proporcionais**: nome do formato, janela
  de sabores e preço do kit voltaram pra escala do resto do cardápio
  (estavam enormes); títulos de categoria, chips e janelas também
  enxugaram um degrau. Asset público subiu pra **v6**: publicar o
  código e **republicar os cardápios**.

- **Cardápio no layout clássico, com a pele do sistema**: voltou a
  estrutura anterior dos cardápios (grade de itens, categorias em
  acordeão, **Monte seu kit** como categoria, barra de pedido como
  era), agora com as **cores e fontes do app** — papel quente,
  chocolate, framboesa, Young Serif + Plus Jakarta Sans. A opção
  **Barra de progresso do mínimo** continua em **Cardápios →
  Exibição**, desligada por padrão. Asset público subiu pra **v5**
  (anteriores mantidos): publicar o código e **republicar os
  cardápios**.

- **Cardápio corrigido em lista**: os itens voltaram pra **lista de
  1 coluna** (cartão largura total, foto à esquerda, nome inteiro em
  até 2 linhas, selos em linha própria sem cobrir o botão **+**) —
  a grade de 2 colunas espremia o nome no celular. O **Monte seu
  kit** virou cartão compacto: os tamanhos são botões-pílula e a
  montagem acontece na janela. Asset público subiu pra **v4**
  (anteriores mantidos): publicar o código e **republicar os
  cardápios**.

- **Cardápio público no padrão do sistema**: o link do cliente agora
  usa o mesmo visual Atelier do app — papel quente, cartões brancos
  de borda fina, foto à esquerda, preço framboesa e botão **+**
  redondo que vira **− quantidade +** no lugar. As categorias viraram
  pílulas fixas no topo que acompanham a rolagem (todas as seções
  abertas, sem acordeão), o **Monte seu kit** virou cartão escuro de
  destaque com barra de progresso dos sabores, e a barra fixa de
  baixo mostra itens + total sempre, com o botão de enviar. O
  **"Leve junto?"** aparece só na revisão do pedido, com uma sugestão.
  Nova opção em **Cardápios → Exibição**: **Barra de progresso do
  mínimo**, **desligada por padrão** — ligada, o cliente vê quanto
  falta pro pedido mínimo com uma sugestão barata ("que tal mais
  2× Trufa de brigadeiro?"); desligada, vale o aviso de sempre.
  Asset público subiu pra **v3** (v1/v2 mantidos pras páginas
  antigas): publicar o código e **republicar os cardápios**.

- **Painel enxuto**: saiu a contagem sob a saudação ("N entregas
  hoje") e a seção **Próximas entregas** inteira — Pedidos em aberto,
  Próximas entregas e Novo pedido levavam à mesma tela. Agora é um
  caminho só pra ver pedidos (o cartão **Pedidos em aberto**) e o
  **Novo pedido virou o botão flutuante +**, na mesma posição dos
  outros. Pedido atrasado, para hoje ou sem data continua aparecendo
  em **Atenção hoje** (agora todos, sem exceção).

- **Cabeçalhos no padrão SaaS limpo**: tela de trabalho agora é só o
  título — sans 22px semibold na margem de 16px, alinhado ao
  conteúdo. Saíram logo, contexto ("CADASTROS", "GESTÃO"…) e ícone
  ao lado do título de todas as telas (Receitas, Estoque, Produzir,
  Financeiro, Clientes, Produções, Ajustes, Inteligência, Cardápio,
  Pedidos, Etiquetas, Vendas e telas internas da Caderneta). A marca
  ficou onde ela aparece: logo + nome da empresa + saudação serifada
  no Painel, logo pequena + saudação na tela inicial da Bete, e
  título serifado nas fichas. O **sync ficou discreto**: ícone
  pequeno âmbar quando há alteração pendente/salvando e vermelho em
  erro/conflito (clicável), e **some quando está tudo sincronizado**
  — vale pro Admin e pra Bete. Ao **rolar a lista**, o cabeçalho
  fixo encolhe um pouco e ganha uma divisória suave; trocar de aba
  volta ao topo. A **busca virou a segunda linha padrão** de toda
  lista (pílula branca de 44px, foco framboesa, mesmo lugar em
  Receitas, Estoque, Clientes — onde ela subiu pra cima do filtro —,
  Cozinha, Cardápio, Pedidos, Vendas e Caderneta).

- **Novo cliente virou botão flutuante**: o "+" saiu do cabeçalho de
  Clientes e virou o FAB **+** na mesma posição de Receitas, Estoque e
  Produções. Só aparece na tela principal de Clientes do Admin (não na
  Caderneta embutida nem em somente leitura); o estado vazio continua
  com o botão "Novo cliente" com texto.

- **Cabeçalhos padronizados, sem subtítulo nem selo**: toda tela agora
  tem o mesmo cabeçalho — voltar/logo, contexto pequeno, título e no
  máximo sync/ação essencial. Saíram as contagens ("48 receitas",
  "32 itens", "N clientes"), as descrições ("Lotes agendados e
  histórico", "Marca, pedidos, financeiro e backup") e os selos
  (repor do Estoque, alertas de Receitas, "Modo Vendas",
  "Somente leitura"). Nada se perdeu: repor continua no filtro
  **Acabando** (com contagem), a análise de receitas virou item do
  menu Ferramentas (com a contagem de alertas) e o lote da Cozinha
  continua no chip "No lote" e na barra fixa.

- **Cabeçalhos sem corte em 360px**: o botão de perfil saiu dos
  cabeçalhos (disputava com título, resumo e selos) e virou cartão de
  atalho no Painel — **Vendas da Bete** no aparelho Admin e **Sair do
  Admin** no modo temporário. No cabeçalho ficou só o sync. O
  "+ Avulsa" de Produções virou o botão flutuante **+** (igual ao de
  Receitas/Estoque). Selos de Receitas/Estoque ganharam linha própria
  sob o título, a Cozinha agrupou pesagem/produções/limpar lote no
  menu ⋯, "Novo cliente" virou só ícone no cabeçalho e o selo
  "Modo Vendas" da vendedora desceu pra linha da data. Resumo de tela
  agora quebra de linha em vez de cortar com reticências.

- **PIN do Admin não fica mais "inválido" depois de trocar de perfil**:
  o PIN recém-criado podia ser substituído pela cópia antiga do Drive
  na sincronização ao entrar como Vendedor. Agora criar/trocar/remover
  o PIN grava um carimbo, sobe na hora e o sync nunca regride o PIN
  pra uma versão mais velha.

- **Cabeçalho único no app inteiro**: acabou o cabeçalho duplo (barra de
  logo + título da janela). Agora é uma linha só: voltar ou logo
  pequena à esquerda, contexto/título/resumo no centro e ações da tela
  + sync/perfil à direita. O nome da empresa aparece só no Painel. Na
  tela da vendedora, logo pequena ao lado da saudação, com sync e
  engrenagem à direita como já era. O conteúdo sobe cerca de 60px em
  todas as telas do Admin.

- **Tela da vendedora**: atalho **Montar kit** oculto por enquanto (o
  passo a passo continua em Cardápio → Kits) e o **Pix já abre
  expandido**, com o QR pronto pra escanear mesmo sem valor definido —
  o cliente digita o valor no banco dele.

- **Kit em passo a passo, com atalho pra vendedora**: a montagem/edição
  de kits virou assistente de 4 passos — 1 Caixa, 2 Embalagem (quanto
  gasta), 3 Preço (quanto cobra, com cobrado − gasto = sobra) e
  4 Sabores (montar e conferir custo/preço/lucro) — com indicador de
  passo, Voltar/Continuar, resumo sempre visível e Salvar à mão em
  qualquer passo. A lista de kits mostra nome, capacidade, preço a
  partir de e sobra por kit. Na Caderneta da vendedora, o atalho
  **Montar kit** abre direto essa tela (mesma permissão de edição que
  ela já tinha pelo Cardápio) e fechar volta pra Caderneta.

- **Simulação do kit mostra a quebra do custo**: em Sabores, sob o
  "Custo real" aparece de onde ele vem quando há embalagem ou tempo de
  montar lançados (ex.: "sabores R$ X + embalagens R$ 2,00"), pra ficar
  claro que a embalagem já está contabilizada. Sem custo de embalagem,
  nada muda na tela.

- **Kit: cobrado × custo das embalagens, sem precisar itemizar**: na
  edição do kit, a aba Preço agora diz "Adicional cobrado do cliente
  (R$/kit)" e a aba Embalagem ganhou "Custo das embalagens (R$/kit)" —
  valor fechado digitado (ex.: cobra R$ 5,00, gasta R$ 2,00), que entra
  no custo e na formação de custos sem precisar cadastrar caixa/laço
  item a item. Se houver caixa/extras itemizados, o campo vira "Outros
  custos de embalagem" e soma como complemento. Com os dois lados
  lançados, a edição mostra cobrado − custo = sobra. "Montagem" virou
  "Custo do tempo de montar (opcional)". Kits antigos não mudam.

- **"Não foi possível abrir esta tela" sem beco sem saída**: logo após
  atualizar, o app antigo podia pedir uma tela com nome antigo, já apagada
  do servidor, e "Recarregar o app" devolvia a mesma cópia guardada,
  repetindo o erro. Agora o botão aplica a versão nova ou força a
  atualização completa (sem apagar dados), com "Recarregando…" e aviso
  honesto se estiver sem internet. O mesmo caminho aparece em aviso
  quando o erro acontece fora de uma aba.
- **Rolagem da aba Importar corrigida**: o seletor do cartão de upload
  estava quebrado e o campo de arquivo invisível cobria a tela inteira,
  capturando o toque e travando a rolagem. Agora ele fica só sobre o
  cartão "Escolher arquivo" e a aba rola normalmente.
- **Pix na conta da empresa é de cliente**: Pix recebido novo na conta
  marcada como empresarial entra direto como Receita de Vendas, sem ir
  para "A classificar" (transferência de conta própria continua
  interna). Na conta pessoal, Pix desconhecido continua a classificar.
  Histórico já importado não muda.
- **Correções da auditoria de lógica de negócio**: entrega conjunta não
  cobra taxa dobrada; formação de custos do kit inclui caixa/extras/
  montagem e marca custo parcial/incompleto; custo e quebra do kit
  gravados no pedido na venda; estoque nunca trava produção (só avisa
  falta/vencido e produz após confirmar), baixa transacional e aviso
  de troca de unidade; fiado quitado não trava o pedido e fiado de
  pedido é só-leitura na Caderneta; receber/quitar relê o banco;
  mínimo do cardápio é valor OU quantidade; item sem preço não
  publica; backup manual passa pelo sync e snapshot que falha aborta;
  Pix novo desconhecido na conta pessoal vai para "A classificar" e
  transações gêmeas
  pedem confirmação; histórico financeiro não é reclassificado a cada
  abertura; lucro médio inclui meses ruins. Nenhuma correção altera
  dados existentes nem reescreve histórico.
- **Manual de uso**: `docs/manual-usuario.md` em português simples,
  por perfil (vendedora e Admin) e por tarefa — primeiros passos,
  PIN, caderneta, encomendas e formação de custos, publicar cardápio,
  receitas, estoque, produção, clientes, financeiro, etiquetas,
  inteligência, backup/erros e perguntas frequentes. README linka.
- **PIN definível no aparelho Vendedor**: se ainda não existe PIN, a
  Área do Admin no aparelho da Bete mostra "Definir PIN agora" e cria o
  PIN ali mesmo, sem precisar trocar o aparelho para Admin e voltar.
  Com PIN existente, nada muda.
- **Testes de backup e da API de pedidos**: 17 testes novos (35 no total)
  cobrindo ida-e-volta do backup, segredos fora do arquivo, recusa de
  arquivo inválido sem apagar dados, preço decidido no servidor,
  idempotência, limite por IP e token do admin. A restauração ganhou uma
  trava na entrada: arquivo que não parece backup é recusado antes de
  tocar em qualquer dado.
- **Privacidade no cardápio + tela de erros**: rodapé discreto
  "Privacidade" nas páginas públicas online (balcão/offline sem link,
  para não apontar para fora do aparelho); Ajustes ganhou o cartão
  recolhível "Erros recentes neste aparelho", com copiar relatório e
  limpar.
- **Documentação essencial**: `docs/operacao.md`, `docs/arquitetura.md`,
  `docs/regras-de-negocio.md` e este changelog.
- **Restinhos de código morto**: removida a lista `CORES` das etiquetas,
  que nada usava. Tokens CSS de reserva (escala de espaçamento etc.)
  mantidos de propósito, documentados no design system.
- **Imagens do cardápio no R2**: ao publicar no servidor, as fotos sobem
  para o bucket `chocobete-fotos` (uma vez só, pela identidade do
  conteúdo) e a página referencia URL com cache de 1 ano. Se o upload
  falhar, a foto continua embutida. Página pública cai de ~285–390 KB
  para a casca de ~30–45 KB. Balcão/offline segue autossuficiente.
- **Publicar pelas Receitas corrigido**: o botão ficava em
  "Publicando…" para sempre porque a conclusão da ponte de publicação
  nunca era chamada. Agora publica Festa + Dia a dia e confirma.
- **Cardápio público com assets compartilhados**: CSS/JS saíram de
  dentro das páginas para arquivos versionados com cache de 1 ano
  (`cardapio-publico-v1.css|js`); a página virou casca fina com dados.
  `useCardapio.js` caiu de 3.836 para ~1.700 linhas.
- **Fase 1 de profissionalização completa**: 15 testes das regras
  críticas (dinheiro, CSV, custos, Pix), captura global de erros no
  aparelho, PIN migrado para PBKDF2 com sal e página de privacidade
  (LGPD) em `privacidade.html`.
- **Fase 1 fundação**: `package-lock.json`, README, `.gitignore`,
  ESLint, CI no GitHub (lint → estilo → testes → build) e cabeçalhos
  de segurança no Cloudflare.
- **Auditoria de exageros fechada**: tela da Bete enxuta (Pix e
  pagamentos do fiado recolhidos, Vendas sem blocos zerados), perfil
  Admin sem números duplicados (Painel, encomenda, Produções, Cozinha,
  Receita, Inteligência, Backup, Financeiro), aba Importar enxuta e
  rolando (`overflow-x: clip`), botões do fiado sem corte.
- **Encomenda com formação de custos**: Bete e Admin veem custo por
  item, insumos consumidos, mão de obra, lucro e margem no detalhe do
  pedido (recolhido, detalhe sob demanda). Kit mostra a quebra
  trufas + adicional por kit. Custo continua sem vazar para cliente,
  WhatsApp ou comprovante.
- **Listas sem cortes**: Estoque sem botão "Repor" no celular, validade
  como exclamação clicável com alerta na ficha, Receitas com venda e
  margem à direita e nome em até duas linhas, margem simétrica e
  respiro interno nas listas, trocar de aba sempre volta ao início.

## 2026-12-29

- **Atelier SaaS aplicado no app inteiro**: novo visual (neutro quente,
  chocolate, framboesa), cabeçalho contexto → título → resumo, listas
  densas em cartão, KPI branco, busca em pílula. Cadastros abrem em
  **modo leitura** com botão Editar (proteção contra edição acidental),
  ficha com textos alinhados à esquerda.
- **Estoque com digitação direta**: fora botões de valores rápidos e
  steppers da edição de estoque; adicionar e editar com o mesmo
  formulário, no padrão visual do mockup aprovado.
- **Estilo unificado por tokens**: `src/assets/tokens.css` como fonte
  única de cor/fonte/espaçamento, `docs/design-system.md` e trava
  `npm run check:estilo`.
- **Faxina de código morto**: 17 arquivos e ~4.800 linhas removidos,
  sistema funcional e sem código morto (relatório em
  `FAXINA-2026-12-29.md`).
