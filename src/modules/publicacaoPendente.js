// Regra única da pendência de publicação: o que, ao mudar numa receita,
// deixa o cardápio publicado (site) desatualizado até tocar em Publicar.
// Espelha os campos que montarItensCardapio (useCardapio.js) lê da receita:
// nome, categoria, tamanho, descrição comercial, foto, preço, peso e a
// composição do kit (ingredientes viram a descrição "3x Tradicional…").
// Rendimento/unidade entram porque o peso exibido pode vir do total dos
// ingredientes ÷ rendimento. Custo, validade, conservação e mão de obra
// são internos: mudar só isso NÃO marca pendência (custo nunca vai pro
// cliente; no máximo mexeria na ordem dos destaques, que não vale um
// "Publicar" pendente a cada ajuste de insumo).
const CAMPOS_TEXTO = ['categoria', 'tamanho', 'descricao_comercial', 'foto', 'unidade_rendimento']
const CAMPOS_NUMERO = ['preco_sugerido', 'peso_unitario', 'rendimento']

const texto = (r, campo) => {
  const v = String(r?.[campo] || '').trim()
  return campo === 'categoria' && v === 'Nenhuma' ? '' : v
}

// Só id/tipo/quantidade: é o que aparece na descrição do kit e no peso.
const assinaturaIngredientes = (r) => JSON.stringify(
  (Array.isArray(r?.ingredientes) ? r.ingredientes : [])
    .map(i => [i?.id || '', i?.tipo || '', Number(i?.quantidade || 0)])
)

/**
 * true se salvar `nova` no lugar de `antiga` (ou excluir, nova = null)
 * muda o que o cliente vê no site. Receita nova elegível entra no
 * cardápio ao publicar, então também marca. Base/intermediária não
 * aparece no site — exceto o nome, que pode aparecer dentro da
 * descrição de um kit que a referencia.
 */
export function receitaAfetaSite(antiga, nova) {
  // Exemplo (P3) nunca entra no cardápio: criar/editar/apagar não marca pendência.
  if (antiga?.exemplo || nova?.exemplo) return false
  if (!nova) return !!antiga && !antiga.eh_intermediaria
  if (!antiga) return !nova.eh_intermediaria
  if (!!antiga.eh_intermediaria !== !!nova.eh_intermediaria) return true
  if (texto(antiga, 'nome') !== texto(nova, 'nome')) return true
  if (antiga.eh_intermediaria) return false
  if (!!antiga.eh_kit !== !!nova.eh_kit) return true
  if (CAMPOS_TEXTO.some(c => texto(antiga, c) !== texto(nova, c))) return true
  if (CAMPOS_NUMERO.some(c => Number(antiga[c] || 0) !== Number(nova[c] || 0))) return true
  return assinaturaIngredientes(antiga) !== assinaturaIngredientes(nova)
}
