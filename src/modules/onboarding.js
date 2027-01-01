// Onboarding de negócio + dados de exemplo (P3 da auditoria de telas
// vazias): wizard curto só no primeiro acesso do Admin com banco zerado.
// Quem já tem dado real nunca vê; Bete (vendedor) não tem onboarding de
// negócio. Exemplo é marcado (`exemplo: true` + "Exemplo" no nome),
// apagável num toque e nunca entra em cardápio público, checklist nem
// relatório MEI (não gera lançamento financeiro nenhum).

export const CHAVE_ONBOARDING = 'onboarding_negocio'

const texto = (v) => String(v || '').trim()
const digitos = (v) => String(v || '').replace(/\D/g, '')

export const ehExemplo = (registro) => registro?.exemplo === true
export const semExemplos = (lista) => (lista || []).filter(r => !ehExemplo(r))
export const temExemplos = (...listas) => listas.some(l => (l || []).some(ehExemplo))

/**
 * Decide se o wizard aparece. estado: {
 *   papel: 'admin'|'vendedor', onboarding: {status} | null,
 *   empresa: {nome, whatsapp_pedidos, chave_pix}, contas: n,
 *   insumos, receitas, producoes, financeiro, clientes, pedidos,
 *   lojas, fiados — contagens de dado REAL (exemplo não conta)
 * }
 */
export function decidirOnboarding(estado = {}) {
  if (estado.papel !== 'admin') return { visivel: false, motivo: 'vendedor' }
  const status = estado.onboarding?.status
  if (status === 'concluido' || status === 'pulado') return { visivel: false, motivo: status }
  const empresa = estado.empresa || {}
  const temDadoReal = !!texto(empresa.nome)
    || digitos(empresa.whatsapp_pedidos).length >= 10
    || !!texto(empresa.chave_pix)
    || ['contas', 'insumos', 'receitas', 'producoes', 'financeiro', 'clientes', 'pedidos', 'lojas', 'fiados']
      .some(campo => Number(estado[campo] || 0) > 0)
  if (temDadoReal) return { visivel: false, motivo: 'ja-tem-dados' }
  return { visivel: true, motivo: 'primeiro-acesso' }
}

/** Valida o passo da loja: nome é o mínimo; WhatsApp/Pix podem ficar pra depois. */
export function validarLojaOnboarding({ nome, whatsapp } = {}) {
  if (!texto(nome)) return 'Dê um nome à sua loja para continuar — ou toque em Pular.'
  if (texto(whatsapp) && digitos(whatsapp).length < 10) {
    return 'WhatsApp incompleto: confira o DDD e o número, ou deixe vazio por agora.'
  }
  return ''
}

/**
 * Registros de exemplo prontos para gravar (ids gerados por quem chama).
 * 2 insumos, 1 receita que usa os dois e 1 cliente — todos marcados.
 * Nenhum lançamento financeiro: exemplo nunca vira receita MEI.
 */
export function montarExemplos({ idInsumo1, idInsumo2, idReceita, idCliente } = {}) {
  const insumos = [
    {
      uuid: idInsumo1, nome: 'Chocolate meio amargo (Exemplo)', exemplo: true,
      tipo: 'insumo', unidade_compra: 'kg', unidade_base: 'g',
      fator_conversao: 1000, custo_por_unidade: 45,
      estoque_atual: 1000, estoque_minimo: 200, validade: '', compra_por_valor: false,
    },
    {
      uuid: idInsumo2, nome: 'Leite condensado (Exemplo)', exemplo: true,
      tipo: 'insumo', unidade_compra: 'un', unidade_base: 'g',
      fator_conversao: 395, custo_por_unidade: 6.5,
      estoque_atual: 790, estoque_minimo: 395, validade: '', compra_por_valor: false,
    },
  ]
  const receita = {
    uuid: idReceita, nome: 'Trufa de chocolate (Exemplo)', exemplo: true,
    categoria: 'Trufa', tamanho: '', eh_intermediaria: 0, eh_kit: false,
    rendimento: 20, unidade_rendimento: 'un', peso_unitario: 30,
    preco_sugerido: 6, validade_dias: 7, conservacao: '', forma_id: '',
    foto: '', modo_preparo: 'Receita de exemplo para explorar o app. Apague os exemplos quando for cadastrar os seus produtos.',
    descricao_comercial: '', usar_em_etiquetas: false,
    ingredientes: [
      { id: idInsumo1, tipo: 'produto', quantidade: 400 },
      { id: idInsumo2, tipo: 'produto', quantidade: 200 },
    ],
  }
  const cliente = {
    uuid: idCliente, nome: 'Cliente Exemplo', exemplo: true,
    telefone: '', endereco: '', obs: 'Cliente de exemplo para explorar o app.', chaves: [],
  }
  return { insumos, receita, cliente }
}

/** Ids dos exemplos presentes numa lista (para apagar tudo num toque). */
export function idsExemplos(lista) {
  return (lista || []).filter(ehExemplo).map(r => r.uuid).filter(Boolean)
}
