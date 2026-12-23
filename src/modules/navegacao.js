export const NAV_PRINCIPAL = [
  { id: 'painel',     icon: 'fas fa-chart-pie',           label: 'Painel' },
  { id: 'cozinha',    icon: 'fas fa-utensils',             label: 'Produzir' },
  { id: 'receitas',   icon: 'fas fa-book-open',            label: 'Receitas' },
  { id: 'insumos',    icon: 'fas fa-boxes',                label: 'Estoque' },
  { id: 'financeiro', icon: 'fas fa-money-check-dollar',   label: 'Financeiro', curto: 'Finanças' },
]

export const NAV_EXTRA = [
  { id: 'producao',     icon: 'fas fa-industry',           label: 'Produções', curto: 'Produção' },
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
export const ITEM_COMPRAS = { id: 'compras', icon: 'fas fa-basket-shopping', label: 'Compras', local: true, destino: 'painel', aba: 'compras' }

// Mapa único de áreas (Painel › Minhas áreas e menu "Mais"). Só agrupa ids que já existem.
export const NAV_GRUPOS = [
  { id: 'vender',   label: 'Vender',   icon: 'fas fa-bag-shopping', ids: ['pedidos', 'cardapio', 'clientes'] },
  { id: 'produzir', label: 'Produzir', icon: 'fas fa-industry',     ids: ['producao', 'kits', 'etiquetas'] },
  { id: 'dinheiro', label: 'Dinheiro', icon: 'fas fa-coins',        ids: ['financeiro', 'inteligencia'] },
  { id: 'cuidar',   label: 'Cuidar',   icon: 'fas fa-heart',        ids: ['insumos', 'compras', 'ajustes'] },
]

// "Backup" também não é uma tela: abre Ajustes direto na aba Backup.
export const ITEM_BACKUP = { id: 'backup', icon: 'fas fa-cloud-arrow-up', label: 'Backup', local: true, destino: 'ajustes', aba: 'backup' }

// Gaveta "Mais áreas" (celular): grades pares (2×2, 2×1, 2×2). O que está na barra não repete aqui.
// 'cozinha' só aparece para perfil sem Produções (nos demais, abre pelo "+ Avulsa").
export const NAV_GRUPOS_MAIS = [
  { id: 'vender',  label: 'Vender',  ids: ['cardapio', 'clientes', 'kits', 'etiquetas'] },
  { id: 'cozinha', label: 'Cozinha', ids: ['receitas', 'compras', 'cozinha'] },
  { id: 'gestao',  label: 'Gestão',  ids: ['financeiro', 'inteligencia', 'backup', 'ajustes'] },
]

// Barra inferior do celular (o resto fica em "Mais").
export const NAV_BARRA_MOBILE = ['painel', 'pedidos', 'producao', 'insumos']

// Telas sem item próprio na NAV acendem o item de onde são abertas.
export const ABA_PAI = { briefing: 'producao', cozinha: 'producao' }

const porId = (id) => (id === 'compras' ? ITEM_COMPRAS : id === 'backup' ? ITEM_BACKUP : NAV_TODOS.find(n => n.id === id))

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

// Itens locais da gaveta: Compras segue a permissão do Painel; Backup, a de Ajustes.
function itemMaisVisivel(id, modulos) {
  if (id === 'compras') return modulos.includes('painel')
  if (id === 'backup') return modulos.includes('ajustes')
  return itemVisivel(id, modulos)
}

export function obterGruposMais(modulos) {
  const naBarra = NAV_BARRA_MOBILE.filter(id => itemVisivel(id, modulos))
  const mostrar = (id) => !naBarra.includes(id)
    && !(id === 'cozinha' && naBarra.includes('producao'))
    && itemMaisVisivel(id, modulos)
  return NAV_GRUPOS_MAIS
    .map(g => ({ ...g, itens: g.ids.filter(mostrar).map(porId) }))
    .filter(g => g.itens.length)
}

// Painel › Acesso rápido: só atalhos que NÃO estão na barra de baixo (ver NAV_BARRA_MOBILE).
// 'compras' é local (abre a lista de compras dentro do próprio Painel).
export const ACESSO_RAPIDO = ['pedidos', 'producao', 'cardapio', 'kits', 'clientes', 'compras', 'etiquetas', 'inteligencia']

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
export const ABAS_RAIZ = ['painel', 'pedidos', 'producao', 'receitas', 'insumos', 'financeiro']

// "Abas" que na verdade são painéis (modais) dentro do Cardápio: a tela de origem continua
// aparecendo por baixo e a troca não tem animação de tela.
export const ABAS_PAINEL = ['kits', 'pedidos']