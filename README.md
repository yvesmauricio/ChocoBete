# ChocoBete

PWA Vue de gestão de confeitaria: Painel, Pedidos e pré-pedidos,
cardápio público, Caderneta/fiado, financeiro (importação de extratos),
receitas e custos, insumos/estoque, produção, kits, etiquetas e
Inteligência (ações da semana). Pensado para celular (~360px,
Samsung A22/A14); o app é somente mobile e o cardápio público é
responsivo.

## Como rodar

```bash
npm ci
npm run dev           # desenvolvimento
npm run build         # produção (dist/)
npm test              # testes das regras (dinheiro, sync, CSV, custos…)
npm run lint          # ESLint (variáveis não usadas / código inalcançável)
npm run check:estilo  # trava do design system (tokens)
```

## Arquitetura em uma frase

Offline-first com **o servidor como verdade**: o aparelho guarda cache
+ fila de operações (Dexie/IndexedDB) e sincroniza com o Cloudflare
(Pages Functions + D1 + R2 no plano free); sem internet o app continua
vendendo e a fila sobe sozinha quando a rede volta — inclusive
publicando o cardápio online sem voltar na tela de edição.

- **Multi-tenant na fundação, uma loja só registrada** (a do Yves,
  tenant nº 1): `tenant_id` em tudo, login por usuário
  (`LOGIN_NOVO=1`, `SYNC_NOVO=1`), isolamento entre lojas testado.
  Cadastro público, cobrança e suporte são a etapa futura de produto
  (ver [`docs/plano-saas.md`](docs/plano-saas.md)).
- **Google Drive é só cópia manual opcional** (exportar/importar com
  travas anti-sobrescrita) — nada sincroniza por ele.
- **Fotos pelo servidor**: referência por hash, nunca base64 na fila;
  upload autenticado para a pasta da loja no R2 `chocobete-fotos`
  (binding `FOTOS`); aparelho novo recebe as fotos junto com os dados.
- **Pré-pedido sempre**: todo pedido do cardápio online grava
  pré-pedido no sistema, mesmo com o pedido direto pelo WhatsApp
  ligado; confirmar/cancelar em Pedidos, com motivo opcional.
- **Estilo "Morning Fold" único**: editorial quente
  (creme/caramelo/marrom-chocolate, títulos serifados), tokens em
  `src/assets/tokens.css`, guia em `docs/design-system.md`. O tema
  antigo foi removido por completo.
- **Perfis**: Admin (gestão completa, PIN local por aparelho) e
  Vendedor/Bete (Caderneta + encomendas pelo Cardápio, incluindo a
  formação de custos da encomenda; financeiro não desce para ela).
  Custo/margem nunca aparecem para o cliente.

## Documentação

- [`docs/manual-usuario.md`](docs/manual-usuario.md) — manual de uso
  para vendedora e Admin: primeiros passos, caderneta, encomendas,
  receitas, estoque, produção, financeiro e problemas comuns.
- [`docs/publicacao.md`](docs/publicacao.md) — passo a passo para
  publicar código novo (zip → Cloudflare → republicar cardápios),
  sem depender de memória. **Comece por aqui ao subir uma entrega.**
- [`docs/operacao.md`](docs/operacao.md) — chaves (`ADMIN_TOKEN`),
  Cloudflare Access, R2, D1/migrations, CSP e conserto dos problemas
  conhecidos. **Leia antes de trocar chaves ou mexer no servidor.**
- [`docs/arquitetura.md`](docs/arquitetura.md) — mapa do sistema,
  rotas do servidor, estrutura de pastas e arquivos grandes.
- [`docs/regras-de-negocio.md`](docs/regras-de-negocio.md) — regras que
  não podem mudar sem querer (preço no servidor, custo interno, kits,
  fiado, segredos).
- [`docs/design-system.md`](docs/design-system.md) — tokens e padrão visual.
- [`docs/decisoes.md`](docs/decisoes.md) — registro das decisões de
  produto/arquitetura e o porquê de cada uma, para não rediscutir.
- [`docs/plano-saas.md`](docs/plano-saas.md) — o que falta para virar
  produto vendável para outras confeitarias, em ordem e com custo.
- [`CHANGELOG.md`](CHANGELOG.md) — o que mudou em cada entrega.
