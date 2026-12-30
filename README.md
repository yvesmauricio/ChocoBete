# ChocoBete

PWA Vue de gestão de confeitaria: pedidos/cardápio público, caderneta/fiado,
financeiro (importação de extratos), receitas, insumos/estoque, produção e etiquetas.

## Como rodar

```bash
npm ci
npm run dev     # desenvolvimento
npm run build   # produção (dist/)
npm test        # testes das regras de dinheiro/CSV
npm run lint    # ESLint (variáveis não usadas / código inalcançável)
npm run check:estilo  # trava do design system (tokens)
```

## Arquitetura

- Dados locais em Dexie/IndexedDB; backup/sincronização via Google Drive.
- Backend Cloudflare Pages Functions + D1/R2 para pedidos do site (`functions/`, `migrations/`).
- Estilo "Atelier SaaS": tokens em `src/assets/tokens.css`, guia em `docs/design-system.md`.
- Perfis: Admin (gestão completa) e Vendedor/Bete (Caderneta + encomendas).

## Documentação

- [`docs/manual-usuario.md`](docs/manual-usuario.md) — manual de uso
  para vendedora e Admin: primeiros passos, caderneta, encomendas,
  receitas, estoque, produção, financeiro e problemas comuns.
- [`docs/operacao.md`](docs/operacao.md) — publicar, token, Cloudflare
  Access, R2, D1 e conserto dos problemas conhecidos. **Leia antes de
  publicar código novo ou trocar chaves.**
- [`docs/arquitetura.md`](docs/arquitetura.md) — mapa do sistema,
  rotas do servidor, estrutura de pastas e arquivos grandes.
- [`docs/regras-de-negocio.md`](docs/regras-de-negocio.md) — regras que
  não podem mudar sem querer (preço no servidor, custo interno, kits,
  fiado, segredos).
- [`docs/design-system.md`](docs/design-system.md) — tokens e padrão visual.
- [`CHANGELOG.md`](CHANGELOG.md) — o que mudou em cada entrega.
