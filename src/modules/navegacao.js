export const NAV_PRINCIPAL = [
  { id: 'painel',     icon: 'fas fa-chart-pie',           label: 'Painel' },
  { id: 'cozinha',    icon: 'fas fa-utensils',             label: 'Produzir' },
  { id: 'receitas',   icon: 'fas fa-book-open',            label: 'Receitas' },
  { id: 'insumos',    icon: 'fas fa-boxes',                label: 'Estoque' },
  { id: 'financeiro', icon: 'fas fa-money-check-dollar',   label: 'Financeiro' },
]

export const NAV_EXTRA = [
  { id: 'producao',     icon: 'fas fa-industry',           label: 'Produções' },
  { id: 'inteligencia', icon: 'fas fa-brain',              label: 'Inteligência' },
  { id: 'etiquetas',    icon: 'fas fa-tags',               label: 'Etiquetas' },
  { id: 'cardapio',     icon: 'fas fa-book-bookmark',      label: 'Cardápio' },
  { id: 'pedidos',      icon: 'fas fa-clipboard-list',     label: 'Pedidos' },
  { id: 'clientes',     icon: 'fas fa-address-book',       label: 'Clientes' },
  { id: 'kits',         icon: 'fas fa-gift',                label: 'Montar Kits' },
  { id: 'ajustes',      icon: 'fas fa-cog',                 label: 'Ajustes' },
]

export function obterNavExtraVisiveis(modulos) {
  return NAV_EXTRA.filter(n =>
    ['pedidos', 'kits', 'clientes'].includes(n.id)
      ? modulos.includes('cardapio')
      : modulos.includes(n.id)
  )
}

// ── Agrupamento da navegação (só organização visual: ids e permissões não mudam) ──
export const NAV_TODOS = [...NAV_PRINCIPAL, ...NAV_EXTRA]

// Pedidos, Clientes e Kits dependem do módulo 'cardapio' (mesma regra de obterNavExtraVisiveis).
const EXIGEM_CARDAPIO = ['pedidos', 'kits', 'clientes']

export function itemVisivel(id, modulos) {
  return EXIGEM_CARDAPIO.includes(id) ? modulos.includes('cardapio') : modulos.includes(id)
}

// "Compras" não é uma tela da NAV: é a segunda aba do Painel. Aparece nos grupos do Painel
// (abre a aba) e fica de fora do menu "Mais".
export const ITEM_COMPRAS = { id: 'compras', icon: 'fas fa-basket-shopping', label: 'Compras', local: true }

// Mapa único de áreas (Painel › Minhas áreas e menu "Mais"). Só agrupa ids que já existem.
export const NAV_GRUPOS = [
  { id: 'vender',   label: 'Vender',   icon: 'fas fa-bag-shopping', ids: ['pedidos', 'cardapio', 'clientes'] },
  { id: 'produzir', label: 'Produzir', icon: 'fas fa-industry',     ids: ['producao', 'kits', 'etiquetas'] },
  { id: 'dinheiro', label: 'Dinheiro', icon: 'fas fa-coins',        ids: ['financeiro', 'inteligencia'] },
  { id: 'cuidar',   label: 'Cuidar',   icon: 'fas fa-heart',        ids: ['insumos', 'compras', 'ajustes'] },
]

// Barra inferior do celular (o resto fica em "Mais").
export const NAV_BARRA_MOBILE = ['painel', 'cozinha', 'receitas', 'insumos']

// Telas sem item próprio na NAV acendem o item de onde são abertas.
export const ABA_PAI = { briefing: 'producao' }

const porId = (id) => (id === 'compras' ? ITEM_COMPRAS : NAV_TODOS.find(n => n.id === id))

export function obterBarraMobile(modulos) {
  return NAV_BARRA_MOBILE.filter(id => itemVisivel(id, modulos)).map(porId)
}

// Grupos com só os itens que o perfil pode ver.
// `excluir`: ids a tirar (ex.: os que já estão na barra). `comCompras`: inclui o atalho local de Compras.
export function obterGruposVisiveis(modulos, { excluir = [], comCompras = false } = {}) {
  const ok = (id) => !excluir.includes(id) && (id === 'compras' ? comCompras && modulos.includes('painel') : itemVisivel(id, modulos))
  return NAV_GRUPOS
    .map(g => ({ ...g, itens: g.ids.filter(ok).map(porId) }))
    .filter(g => g.itens.length)
}

// Painel › Acesso rápido: só atalhos que NÃO estão na barra de baixo (ver NAV_BARRA_MOBILE).
// 'compras' é local (abre a lista de compras dentro do próprio Painel).
export const ACESSO_RAPIDO = ['pedidos', 'cardapio', 'clientes', 'kits', 'etiquetas', 'compras']

export function obterAcessoRapido(modulos) {
  return ACESSO_RAPIDO
    .filter(id => id === 'compras' ? modulos.includes('painel') : itemVisivel(id, modulos))
    .map(porId)
}

export function grupoDaAba(aba) {
  const id = ABA_PAI[aba] || aba
  return NAV_GRUPOS.find(g => g.ids.includes(id))?.id || null
}

// ── Voltar das telas secundárias ──
// Telas-raiz: ficam na barra de baixo, não têm seta de voltar e zeram o histórico ao serem abertas.
export const ABAS_RAIZ = ['painel', 'cozinha', 'receitas', 'insumos', 'financeiro']

// "Abas" que na verdade são painéis (modais) dentro do Cardápio: a tela de origem continua
// aparecendo por baixo e a troca não tem animação de tela.
export const ABAS_PAINEL = ['kits', 'pedidos']
