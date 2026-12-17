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
