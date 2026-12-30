# ChocoBete — diagnóstico profissional (novo)

Data da análise: 30/12/2026 · Comparado com o diagnóstico de 29/12/2026
Método: auditoria somente leitura do código + `npm test`, `npm run lint`,
`npm run check:estilo` e build de produção executados nesta data.

## Veredito

Em um dia, o ChocoBete saiu de "sistema sério na mão do dono" para
**produto com fundação profissional**: testes rodando, lint e CI, lockfile,
headers de segurança, PIN forte, captura de erros, documentação de operação,
visual unificado (Atelier SaaS) em todas as telas e cardápio público leve
(casca fina + assets compartilhados + imagens no R2), com a publicação online
funcionando de verdade no aparelho do dono.

O que falta agora **não é mais fundação**. É, nesta ordem:
1. **Profundidade de testes** nos fluxos que não podem quebrar (backup/sync,
   API de pedidos, E2E) — hoje são 18 testes de regras puras.
2. **Arquivos gigantes** (Caderneta com 6.001 linhas) — custo de manutenção.
3. **Observabilidade de verdade** (erro no aparelho da Bete ainda é invisível
   para o dono; a captura local existe, mas ninguém lê).
4. Para vender (SaaS): **multi-tenant** — o buraco continua sendo esse, e é
   um projeto à parte (ver seção própria).

## Medições de hoje (30/12/2026)

- Testes: **18/18 passando** (dinheiro, CSV, custos, Pix, fotos R2).
- Lint: limpo. `check:estilo`: ok. Build: aprovado, precache de 94 itens
  (~3,1 MB), `dist` de 4,8 MB, 1 warning antigo de sintaxe CSS na minificação.
- Código: 180 arquivos Vue/JS em `src`; `src`+`functions` somam ~57,7 mil
  linhas. Chunk inicial `index.js` de 380 KB; maior chunk de tela:
  TabCardapio 160 KB, TabCaderneta 156 KB (abas async, carregam sob demanda).
- Página pública publicada: casca de ~30–45 KB + CSS/JS compartilhados
  (49+81 KB, cache de 1 ano) + fotos no R2 (cache de 1 ano). Antes:
  ~285–390 KB por abertura, tudo embutido.

## Antes × depois (29/12 → 30/12)

| Item | 29/12 | 30/12 |
|---|---|---|
| Testes automatizados | 0 (script quebrado) | **18 testes**, `npm test` verde |
| Lockfile / README / .gitignore | ausentes | presentes |
| ESLint | instalado, não rodava | configurado, `npm run lint` limpo |
| CI | inexistente | GitHub Actions: lint + estilo + testes + build |
| Código morto | ~3.900 linhas, duplicatas | zerado no que importa (17 arquivos fora; restinhos limpos) |
| Design system | 216 cores hardcoded | tokens únicos + trava `check:estilo`; Atelier SaaS em todas as telas |
| Modo leitura nos cadastros | inexistente | leitura → Editar → Cancelar/Salvar em Receitas, Insumos, Clientes, Cardápio |
| Headers de segurança | só cache | nosniff, Referrer, X-Frame, Permissions (falta CSP) |
| PIN do Admin | SHA-256 puro | PBKDF2 150 mil iterações, migração automática |
| Captura de erros | nenhuma | global, últimos 20 no aparelho (sem tela de leitura ainda) |
| LGPD | sem política | `privacidade.html` publicada (ainda sem link no cardápio) |
| Páginas públicas | ~1,1 MB standalone duplicado | casca fina + assets versionados + imagens R2 |
| Publicar cardápio online | quebrado (token/Access) | funcionando, segundos via D1, validado no aparelho |
| Documentação | nenhuma | operação, arquitetura, regras de negócio, design system, changelog |
| `useCardapio.js` | 3.861 linhas | 1.700 linhas |
| `innerHTML` | 42 usos | 24 usos (auditoria de escape ainda pendente) |

## Pontos fortes (manter)

- **Backend acima da média**: preço decidido no servidor em centavos, token
  com comparação em tempo constante e mínimo de 32 caracteres, rate limit
  por IP com hash, pedido idempotente e transacional, magic bytes em upload,
  hash de conteúdo conferido nas fotos públicas do R2.
- **Regra de negócio rica e coerente**: formação de custos da encomenda,
  kit trufas+adicional, caderneta/fiado, produção, financeiro com importação
  de extratos — e custo/margem nunca vazando para o cliente.
- **Offline de verdade** (PWA, Dexie, balcão autossuficiente) e backup no
  Drive com versões/snapshots.
- **Processo**: CI verde, changelog, docs de operação que registram as
  armadilhas reais (token fora do backup, bypass do Access, ordem de deploy).
- **Custo de operação zero**: tudo dentro do plano free do Cloudflare
  (Pages, D1, R2) com folga de ordens de magnitude.

## Lacunas restantes, priorizadas

### P0 — confiança
1. **Testes dos fluxos críticos** (esforço médio, risco alto se faltar):
   backup/restauração, merge/sync entre aparelhos, API de pedidos
   (preço, idempotência, rate limit) e 5–10 E2E (lançar fiado, receber,
   publicar, pedido do site). Hoje a rede cobre regras puras, não o sistema.
2. **Observabilidade**: mostrar os erros capturados numa tela de Ajustes e,
   idealmente, envio opcional de relatório. Sem isso, quebra no aparelho da
   Bete continua invisível. (Esforço baixo para a tela; médio para envio.)
3. **CSP + auditoria de escape**: faltam Content-Security-Policy e a revisão
   dos 8 `v-html` / 24 `innerHTML` restantes. (Esforço médio, risco médio.)

### P1 — manutenção
4. **Arquivos gigantes**: TabCaderneta 6.001, TabCardapio 4.345,
   TabFinanceiro 3.150, TabReceitas 2.756, store.js 2.277 linhas. Quebrar
   um por vez, começando pela Caderneta, com testes+build+conferência visual
   entre etapas. (Esforço alto, risco médio — fazer com calma.)
5. **Tipagem leve**: JSDoc `@typedef` nas entidades + validação de schema
   nas fronteiras (importar backup, sync, pedido). (Esforço médio.)
6. **Token por aparelho** revogável (hoje é único e compartilhado) e freio
   do PIN persistente (hoje zera ao recarregar). (Esforço médio.)
7. **Link da privacidade** no rodapé do cardápio público + retenção definida
   de pedidos antigos. (Esforço baixo.)

### P2 — produto
8. Notificação de pedido novo (push), confirmação automática de Pix via PSP,
   exportação CSV/Excel, trilha de auditoria de alterações, orçamento de
   performance no CI (precache de 3,1 MB merece teto).

## Prontidão SaaS (vender para outras confeitarias)

O sistema continua **single-tenant**: um negócio, token único, backup no
Drive do dono, dados locais como fonte da verdade. Para vender, falta de
verdade — em ordem de dependência:

1. **Isolamento multi-tenant no servidor** (empresa_id em tudo: D1, R2,
   token por empresa) — sem isso não há produto, há cópias manuais.
2. **Contas e autenticação** de verdade (hoje: PIN local + token único).
3. **Onboarding self-service**: criar conta → D1/migrations → cardápio no ar
   sem o dono do SaaS tocar em painel. O `docs/instalacao.md` (a criar) é o
   roteiro manual que depois vira automação.
4. **Cobrança/assinatura** (plano, trial, inadimplência, cancelamento).
5. **Sync servidor como fonte da verdade** (hoje o aparelho manda; com várias
   confeitarias, o servidor precisa mandar) — a decisão arquitetural maior.
6. **Termos de uso + LGPD completos**, suporte, status, manual da usuária.
7. **Custo por cliente**: hoje zero no free para um negócio; multi-tenant
   precisa de conta de custo por confeitaria antes de precificar.

Estimativa honesta: o polimento atual (P0/P1) é trabalho de dias; o SaaS é
um projeto de semanas a meses, e deve começar pelo isolamento + onboarding
manual assistido (vender para 2–3 confeitarias conhecidas antes de automatizar).

## Próximos passos recomendados, em ordem

1. Link da privacidade no cardápio + tela de erros capturados (rápido).
2. Testes de backup/restauração e da API de pedidos.
3. CSP + auditoria de `v-html`/`innerHTML`.
4. Quebrar a Caderneta (primeiro gigante), depois Cardápio e Financeiro.
5. E2E dos fluxos críticos.
6. Só então: desenho do multi-tenant e onboarding assistido para as
   primeiras confeitarias.

## Resumo em uma frase

A fundação profissional está pronta e validada em produção; agora o
ChocoBete precisa de **testes profundos, arquivos menores e olhos nos erros**
— e, para virar SaaS, de isolamento multi-tenant antes de qualquer feature.
