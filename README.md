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
