import { ref } from 'vue'
import { useStore } from '../store.js'
import { maskMoney, parseMoney, arredondar, casasEstoque } from '../utils.js'
import { hojeLocal, dataCompraISO, validadeValida, proximaValidade } from '../modules/validade.js'

// Campos extras da tela de compra. Ficam fora da função para a ModalCompra.vue
// poder usá-los direto, sem mudar quem a chama (Insumos e Painel).
export const dataCompraInput = ref(hojeLocal())
export const validadeCompraInput = ref('')

export function montarItemLista(prod, qtdSug = null, origem = 'manual', mediaMensal = 0, store = null) {
  const unidadeBase = prod?.unidade_base || 'un'
  const fatorConv = Number(prod?.fator_conversao || 0)
  const custoPorEmbalagem = Number(prod?.custo_por_unidade || 0)
  const unidCompra = prod?.unidade_compra || prod?.unidade_base || unidadeBase
  const qtd = qtdSug == null ? (fatorConv || 1) : Number(qtdSug || 0)

  const nomeEmbMap = {
    kg: ['pacote', 'pacotes'], g: ['pacote', 'pacotes'],
    L: ['frasco', 'frascos'], l: ['frasco', 'frascos'], ml: ['frasco', 'frascos'],
    cx: ['caixa', 'caixas'], pct: ['pacote', 'pacotes'],
    dz: ['duzia', 'duzias'], un: ['unidade', 'unidades'],
  }
  const [nomeEmbDefault, nomeEmbPluralDefault] = nomeEmbMap[unidCompra] || ['unid.', 'unid.']
  const precoUnitario = store?.getPrecoUnitarioInsumo ? store.getPrecoUnitarioInsumo(prod) : 0

  let embalagens = 0
  let nomeEmb = nomeEmbDefault
  let nomeEmbPlural = nomeEmbPluralDefault
  let custo = 0

  if (unidadeBase === 'un') {
    embalagens = Math.ceil(qtd) || 1
    nomeEmb = 'unidade'
    nomeEmbPlural = 'unidades'
    if (fatorConv > 1) {
      embalagens = Math.ceil(qtd / fatorConv) || 1
      nomeEmb = nomeEmbDefault
      nomeEmbPlural = nomeEmbPluralDefault
    }
    custo = custoPorEmbalagem > 0 ? embalagens * custoPorEmbalagem : precoUnitario * qtd
  } else if (fatorConv > 0) {
    embalagens = Math.ceil(qtd / fatorConv) || 1
    custo = custoPorEmbalagem > 0 ? embalagens * custoPorEmbalagem : precoUnitario * qtd
  } else {
    embalagens = 1
    custo = precoUnitario * qtd
  }

  return {
    id: prod.uuid,
    nome: prod.nome,
    unidade: unidadeBase,
    mediaMensal,
    qtdSugerida: qtd,
    custoEstimado: custo,
    embalagens,
    embalagensFinal: embalagens || 1,
    nomeEmb,
    nomeEmbPlural,
    fatorConv,
    custoPorEmbalagem,
    // Itens comprados "por valor" (ex.: "R$ 30 de banana passa" no balcão) —
    // a lista mostra quanto pedir em reais em vez de gramas, usando o mesmo
    // custo estimado já calculado acima.
    compraPorValor: !!prod?.compra_por_valor,
    checked: false,
    origem
  }
}

export function useModalCompra(options = {}) {
  const s = useStore()
  const modalPreco = ref(null)
  const modoPreco = ref('embalagem')
  const precoEmbInput = ref('')
  const precoEmbCalculado = ref(0)
  const fracValor = ref('')
  const fracQtd = ref('')
  const fracResultado = ref(0)
  const qtdEntradaInput = ref('')

  function abrirModalPreco(itemOuProduto) {
    const item = itemOuProduto?.uuid
      ? montarItemLista(itemOuProduto, itemOuProduto.fator_conversao || 1, 'manual', 0, s)
      : itemOuProduto

    modalPreco.value = item
    // Itens "compra por valor" (ex.: banana passa, amendoim) sempre abrem em
    // "Compra a granel" — porque pra calcular o preço por kg de verdade é
    // preciso o peso que veio, não só o valor pago (R$ sozinho não dá pra
    // achar R$/kg). Pré-preenche com o valor que a lista já sugeriu, só falta
    // digitar o peso que veio na etiqueta/nota.
    modoPreco.value = item.compraPorValor ? 'fracionado' : (item.fatorConv > 1 ? 'embalagem' : 'fracionado')
    precoEmbInput.value = item.custoPorEmbalagem > 0 ? maskMoney(item.custoPorEmbalagem) : ''
    precoEmbCalculado.value = item.custoPorEmbalagem > 0 && item.fatorConv > 0 ? item.custoPorEmbalagem / item.fatorConv : 0
    fracValor.value = item.compraPorValor && item.custoEstimado > 0 ? maskMoney(item.custoEstimado) : ''
    fracQtd.value = ''
    fracResultado.value = 0
    qtdEntradaInput.value = item.embalagensFinal > 0 ? String(item.embalagensFinal) : '1'
    dataCompraInput.value = hojeLocal()
    validadeCompraInput.value = ''
  }

  function fecharModalPreco() {
    modalPreco.value = null
  }

  function onPrecoEmbInput(e) {
    const raw = e.target.value.replace(/\D/g, '')
    const num = parseInt(raw || '0') / 100
    precoEmbInput.value = num > 0 ? maskMoney(num) : ''
    const fator = modalPreco.value?.fatorConv || 1
    precoEmbCalculado.value = num > 0 && fator > 0 ? num / fator : 0
  }

  function onFracValorInput(e) {
    const raw = e.target.value.replace(/\D/g, '')
    const num = parseInt(raw || '0') / 100
    fracValor.value = num > 0 ? maskMoney(num) : ''
    calcFracionado()
  }

  function bloquearLetras(e) {
    const permitidas = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']
    if (permitidas.includes(e.key)) return
    if (!/^\d$/.test(e.key)) e.preventDefault()
  }

  function calcFracionado() {
    const valor = parseMoney(fracValor.value)
    const qtd = parseFloat(String(fracQtd.value).replace(',', '.'))
    fracResultado.value = (valor > 0 && qtd > 0) ? valor / qtd : 0
  }

  // opts.qtdBase / opts.valorPago: usados na compra fracionada, onde o que entra
  // no estoque é a quantidade DIGITADA (ex.: 290 g) e não "N embalagens".
  async function confirmarCompra(item, custoPorEmbalagem, opts = {}) {
    const prod = s.produtos.find(p => p.uuid === item.id)
    if (!prod) {
      s.notify('Produto nao encontrado', 'error')
      return false
    }

    const fator = Number(prod.fator_conversao) > 0 ? Number(prod.fator_conversao) : 1
    let qtdBase, valorPago
    if (Number(opts.qtdBase) > 0) {
      qtdBase = Number(opts.qtdBase)
      valorPago = Number(opts.valorPago) || 0
    } else {
      const qtdEmbInput = parseFloat(qtdEntradaInput.value) || 1
      qtdBase = qtdEmbInput * fator
      valorPago = custoPorEmbalagem * qtdEmbInput
    }
    qtdBase = arredondar(qtdBase, casasEstoque(prod.unidade_base))
    if (qtdBase <= 0) { s.notify('Informe uma quantidade inteira maior que zero.', 'error'); return false }
    const qtdEmb = qtdBase / fator
    const novoEstoque = Math.max(0, Number(prod.estoque_atual) || 0) + qtdBase

    // Data da compra (null = hoje, usa o instante real) e validade (opcional)
    const dataISO = dataCompraISO(dataCompraInput.value)
    const validadeCompra = validadeValida(validadeCompraInput.value)
    const meta = { quantidade_comprada: qtdBase, valor_pago: valorPago }
    let custoCadastro = custoPorEmbalagem
    if (dataISO) {
      meta.data_compra = dataISO
      // Compra esquecida de antes de outra mais nova: entra no histórico na data
      // certa, mas NÃO sobrescreve o preço atual do insumo (que é o da mais recente).
      const hist = await s.historicoPrecoProduto(prod.uuid)
      const maisNova = hist.length ? hist[hist.length - 1].data : null
      if (maisNova && maisNova > dataISO) {
        meta.custo_embalagem_compra = custoPorEmbalagem
        custoCadastro = prod.custo_por_unidade
      }
    }
    if (validadeCompra) meta.validade_compra = validadeCompra

    try {
      await s.salvarProduto({
        ...prod,
        fator_conversao: fator,
        custo_por_unidade: custoCadastro,
        estoque_atual: novoEstoque,
        validade: proximaValidade({
          atual: prod.validade,
          estoqueAntes: Math.max(0, Number(prod.estoque_atual) || 0),
          nova: validadeCompra
        })
      }, meta)
      options.onCompraConfirmada?.({ item, produto: prod, qtdEmb, fator, novoEstoque, custoPorEmbalagem })
      return true
    } catch (e) {
      s.notify(e?.message || 'Erro ao salvar produto', 'error')
      return false
    }
  }

  async function confirmarPrecoEmb() {
    const val = parseMoney(precoEmbInput.value)
    if (isNaN(val) || val <= 0 || !modalPreco.value) return
    if (await confirmarCompra(modalPreco.value, val)) fecharModalPreco()
  }

  async function confirmarPrecoFrac() {
    const item = modalPreco.value
    const prod = s.produtos.find(p => p.uuid === item?.id)
    if (!prod || fracResultado.value <= 0) return
    const novoCustoPorEmb = fracResultado.value * (prod.fator_conversao || 1)
    const qtdBase = parseFloat(String(fracQtd.value).replace(',', '.')) || 0
    const valorPago = parseMoney(fracValor.value) || 0
    if (await confirmarCompra(item, novoCustoPorEmb, { qtdBase, valorPago })) fecharModalPreco()
  }

  return {
    modalPreco,
    modoPreco,
    precoEmbInput,
    precoEmbCalculado,
    fracValor,
    fracQtd,
    fracResultado,
    qtdEntradaInput,
    abrirModalPreco,
    fecharModalPreco,
    onPrecoEmbInput,
    onFracValorInput,
    bloquearLetras,
    calcFracionado,
    confirmarPrecoEmb,
    confirmarPrecoFrac,
  }
}