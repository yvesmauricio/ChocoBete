# Changelog

O que mudou em cada entrega, da mais recente para a mais antiga.
Formato: data, título curto e o que o usuário percebe (detalhe técnico
só quando importa para operação). Toda entrega nova entra aqui, no topo.

## 2026-12-30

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
