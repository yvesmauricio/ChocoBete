// Publicação do cardápio online (Festa + Dia a dia) fora da tela.
//
// Antes esta lógica vivia só no TabCardapio: editar offline e voltar a
// internet sincronizava a fila, mas o site continuava velho até a pessoa
// voltar na edição e tocar em Publicar. Como serviço, a store publica
// sozinha depois do sync (pendência persistida em 'publicacao_pendente')
// e a tela usa o MESMO caminho no botão manual — sem duplicar regra.
import {
  CARDAPIOS, CATEGORIA_19G_DIAADIA,
  carregarConfigCardapio, carregarConfigOutroCardapio, configExibicaoComHeranca,
  montarItensCardapio, agruparPorCategoria,
  gerarHtmlPedidoInterativo, dadosPixDoCardapio, extrairTelefoneDeTexto, pesoUnitarioDaReceita,
} from '../composables/useCardapio.js'
import { publicarCardapioD1 } from './d1Publish.js'
import { caberNoServidor } from './htmlLeve.js'
import { externalizarImagensCardapio } from './fotosCardapioR2.js'
import { logoLeve } from '../utils.js'

const ordemCategorias = ['Trufa', CATEGORIA_19G_DIAADIA, 'Cone', 'Barra', 'Bolo', 'Brownie']

export function ordenarGruposCardapio(grupos) {
  return [...grupos].sort((a, b) => {
    const indiceA = ordemCategorias.indexOf(a.categoria)
    const indiceB = ordemCategorias.indexOf(b.categoria)
    const posicaoA = indiceA === -1 ? ordemCategorias.length : indiceA
    const posicaoB = indiceB === -1 ? ordemCategorias.length : indiceB
    return posicaoA - posicaoB || a.categoria.localeCompare(b.categoria, 'pt-BR')
  })
}

/** Número que recebe pedido: WhatsApp de pedidos ou o contato da etiqueta. */
export function numeroPedidoDaEmpresa(company) {
  return company?.whatsapp_pedidos || extrairTelefoneDeTexto(company?.contato_etiqueta) || ''
}

/**
 * Monta o que precisa ser publicado de um cardápio. `configAberto`
 * ({ id, config }) é a edição aberta na tela, ainda não gravada; sem ele
 * (publicação automática), tudo é lido do banco — a edição já foi salva
 * e sincronizada antes de publicar.
 */
export async function dadosParaPublicar(id, { receitas, getPesoTotal, getCustoTotal, configAberto = null }) {
  const pesoDe = (r) => pesoUnitarioDaReceita(r, getPesoTotal)
  const custoDe = (r) => getCustoTotal(r) / (r.rendimento || 1)
  const cfg = configAberto?.id === id ? configAberto.config : await carregarConfigCardapio(id)
  const cfgOutro = await carregarConfigOutroCardapio(id).catch(() => null)
  const itens = montarItensCardapio(receitas, cfg, { apenasAtivos: true, pesoDe, custoDe, cardapioId: id, configOutro: cfgOutro })
  // Item ativo sem preço NÃO é publicado — quem publica é avisado.
  const semPreco = montarItensCardapio(receitas, cfg, { apenasAtivos: false, cardapioId: id, configOutro: cfgOutro })
    .filter(i => i.ativo && !(Number(i.preco) > 0))
    .map(i => i.nome)
  return { id, config: configExibicaoComHeranca(cfg, cfgOutro), itens, grupos: ordenarGruposCardapio(agruparPorCategoria(itens)), semPreco }
}

/** Publica UM cardápio no servidor (D1), único caminho de publicação. */
export async function publicarUmCardapio({ dados, empresaComNumero }) {
  const empresa = { ...empresaComNumero, logo: await logoLeve(empresaComNumero.logo) }
  const htmlServidor = gerarHtmlPedidoInterativo({
    config: dados.config, grupos: dados.grupos, empresa, cardapioId: dados.id, apiPedido: '/api/pedido', assetsExternos: true,
  })
  // Imagens vão pro R2 e a página referencia a URL (cache eterno no cliente);
  // o que não subir fica em base64 e o caberNoServidor reduz se precisar.
  const htmlComFotosNoR2 = await externalizarImagensCardapio(htmlServidor)
  await publicarCardapioD1({
    id: dados.id, html: await caberNoServidor(htmlComFotosNoR2), config: dados.config, grupos: dados.grupos,
    pix: dadosPixDoCardapio({ config: dados.config, empresa }),
  })
}

/**
 * Publica Festa E Dia a dia juntos (o link do cliente é um só).
 * Cardápio sem item ativo é pulado (publicar vazio apagaria o que está
 * no ar). Retorna { publicados, vazios, semPreco } (nomes), ou null se
 * não havia nada pra publicar. Falha no meio lança erro dizendo o que
 * já foi atualizado.
 */
export async function publicarTodosCardapios({
  receitas, empresaComNumero, getPesoTotal, getCustoTotal, configAberto = null,
  publicarUm = publicarUmCardapio,
}) {
  const todos = []
  for (const c of CARDAPIOS) {
    todos.push({ c, dados: await dadosParaPublicar(c.id, { receitas, getPesoTotal, getCustoTotal, configAberto }) })
  }
  const prontos = todos.filter(x => x.dados.itens.length)
  const vazios = todos.filter(x => !x.dados.itens.length).map(x => x.c.label)
  if (!prontos.length) return null
  const semPreco = [...new Set(prontos.flatMap(x => x.dados.semPreco || []))]
  const publicados = []
  for (const { c, dados } of prontos) {
    try {
      await publicarUm({ dados, empresaComNumero })
      publicados.push(c.label)
    } catch (err) {
      const jaFoi = publicados.length ? ` ${publicados.join(' e ')} já foi atualizado.` : ''
      throw new Error(`Não consegui publicar o ${c.label}: ${err.message || 'erro desconhecido'}.${jaFoi}`)
    }
  }
  return { publicados, vazios, semPreco }
}
