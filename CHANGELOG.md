# Changelog

O que mudou em cada entrega, da mais recente para a mais antiga.
Formato: data, título curto e o que o usuário percebe (detalhe técnico
só quando importa para operação). Toda entrega nova entra aqui, no topo.

## 2026-12-31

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
