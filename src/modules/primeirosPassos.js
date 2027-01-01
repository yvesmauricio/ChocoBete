// Checklist de primeiros passos (P2 da auditoria de telas vazias):
// progresso DERIVADO do estado real — nenhum passo é marcado à mão.
// Quem já opera (todos os passos essenciais feitos) nunca vê o cartão;
// o passo opcional (convidar vendedor) não segura o cartão sozinho.

const texto = (v) => String(v || '').trim()
const digitos = (v) => String(v || '').replace(/\D/g, '')

/**
 * estado: {
 *   empresa: { nome, whatsapp_pedidos }, pixPronto: bool,
 *   insumos, receitasComPreco, itemCardapioAtivo: bool,
 *   cardapioPublicado: bool, clientes, pedidos, lojas, clientesFiado,
 *   fiados, vendedorConvidado: bool, dispensado: bool
 * }
 */
export function montarPrimeirosPassos({ perfil = 'admin', estado = {} } = {}) {
  const e = estado
  const empresaPronta = !!texto(e.empresa?.nome)
    && digitos(e.empresa?.whatsapp_pedidos).length >= 10
    && !!e.pixPronto
  const temClienteOuPedido = Number(e.clientes || 0) > 0 || Number(e.pedidos || 0) > 0

  const passos = perfil === 'vendedor'
    ? [
        {
          id: 'produtos', icone: 'fas fa-cookie-bite',
          titulo: 'Produtos com preço prontos',
          descricao: 'As receitas que você vende no fiado e no cardápio.',
          feito: Number(e.receitasComPreco || 0) > 0,
          acaoRotulo: 'Pedir ao Admin',
        },
        {
          id: 'pix', icone: 'fas fa-qrcode',
          titulo: 'Pix de cobrança pronto',
          descricao: 'O QR que o cliente escaneia para pagar.',
          feito: !!e.pixPronto,
          acaoRotulo: 'Pedir ao Admin',
        },
        {
          id: 'loja', icone: 'fas fa-store',
          titulo: 'Cadastrar a primeira loja',
          descricao: 'Onde você vende e anota o fiado.',
          feito: Number(e.lojas || 0) > 0,
          acaoRotulo: 'Cadastrar loja',
        },
        {
          id: 'cliente', icone: 'fas fa-user-plus',
          titulo: 'Cadastrar o primeiro cliente',
          descricao: 'Quem compra fiado com você.',
          feito: Number(e.clientesFiado || 0) > 0,
          acaoRotulo: 'Cadastrar cliente',
        },
        {
          id: 'fiado', icone: 'fas fa-book-bookmark',
          titulo: 'Lançar o primeiro fiado',
          descricao: 'A primeira venda a prazo na caderneta.',
          feito: Number(e.fiados || 0) > 0,
          acaoRotulo: 'Lançar fiado',
        },
      ]
    : [
        {
          id: 'empresa', icone: 'fas fa-id-card',
          titulo: 'Nome, WhatsApp e Pix da loja',
          descricao: 'É o que aparece no cardápio e recebe o pagamento.',
          feito: empresaPronta,
          acaoRotulo: 'Preencher',
        },
        {
          id: 'insumo', icone: 'fas fa-box-open',
          titulo: 'Cadastrar o primeiro insumo',
          descricao: 'Chocolate, leite condensado… com o preço que você paga.',
          feito: Number(e.insumos || 0) > 0,
          acaoRotulo: 'Cadastrar insumo',
        },
        {
          id: 'receita', icone: 'fas fa-cookie-bite',
          titulo: 'Criar a primeira receita com preço',
          descricao: 'O custo sai dos insumos; o preço é o que o cliente paga.',
          feito: Number(e.receitasComPreco || 0) > 0,
          acaoRotulo: 'Nova receita',
        },
        {
          id: 'item-cardapio', icone: 'fas fa-utensils',
          titulo: 'Ativar um item no cardápio',
          descricao: 'Ligue pelo menos uma receita para o cliente ver.',
          feito: !!e.itemCardapioAtivo,
          acaoRotulo: 'Abrir cardápio',
        },
        {
          id: 'publicar', icone: 'fas fa-link',
          titulo: 'Publicar o cardápio',
          descricao: 'Gera o link para enviar aos clientes.',
          feito: !!e.cardapioPublicado,
          acaoRotulo: 'Publicar',
        },
        {
          id: 'cliente', icone: 'fas fa-user-plus',
          titulo: 'Primeiro cliente ou pedido',
          descricao: 'Cadastre um cliente ou receba o primeiro pedido.',
          feito: temClienteOuPedido,
          acaoRotulo: 'Novo cliente',
        },
        {
          id: 'vendedor', icone: 'fas fa-user-group',
          titulo: 'Convidar quem vende com você',
          descricao: 'Crie o usuário vendedor para o aparelho de vendas.',
          feito: !!e.vendedorConvidado,
          opcional: true,
          acaoRotulo: 'Convidar',
        },
      ]

  const feitos = passos.filter(p => p.feito).length
  const essenciaisPendentes = passos.filter(p => !p.opcional && !p.feito)
  const proximo = essenciaisPendentes[0] || passos.find(p => !p.feito) || null
  return {
    passos,
    feitos,
    total: passos.length,
    completo: essenciaisPendentes.length === 0,
    // Some quando os essenciais acabam (mesmo sem o opcional) ou quando
    // a pessoa dispensa. Quem já tem os dados completos nunca vê.
    visivel: !e.dispensado && essenciaisPendentes.length > 0,
    proximoId: proximo?.id || null,
  }
}
