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

export const GRUPOS_NAV = [
  { id: 'vender',   label: 'Vender',   icon: 'fas fa-bag-shopping', ids: ['pedidos', 'cardapio', 'clientes', 'kits'] },
  { id: 'produzir', label: 'Produzir', icon: 'fas fa-utensils',     ids: ['cozinha', 'producao', 'receitas', 'etiquetas'] },
  { id: 'gerir',    label: 'Gerir',    icon: 'fas fa-chart-line',   ids: ['insumos', 'financeiro', 'inteligencia'] },
]

// Barra inferior do celular (o resto fica em "Mais").
export const NAV_BARRA_MOBILE = ['painel', 'cozinha', 'receitas', 'insumos']

// Telas sem item próprio na NAV acendem o item de onde são abertas.
export const ABA_PAI = { briefing: 'producao' }

const porId = (id) => NAV_TODOS.find(n => n.id === id)

export function obterBarraMobile(modulos) {
  return NAV_BARRA_MOBILE.filter(id => itemVisivel(id, modulos)).map(porId)
}

// Grupos com só os itens que o perfil pode ver; `excluir` tira ids (ex.: os que já estão na barra).
export function obterGruposVisiveis(modulos, excluir = []) {
  return GRUPOS_NAV
    .map(g => ({ ...g, itens: g.ids.filter(id => !excluir.includes(id) && itemVisivel(id, modulos)).map(porId) }))
    .filter(g => g.itens.length)
}

export function grupoDaAba(aba) {
  const id = ABA_PAI[aba] || aba
  return GRUPOS_NAV.find(g => g.ids.includes(id))?.id || null
}