// Link do cardápio digital que o cliente recebe: a página geral (/pedido), onde ele escolhe entre Dia a dia e Festas.
// Mesma regra da tela Cardápio: com o servidor (D1) ligado o link é o "limpo"; sem ele, o endereço publicado no GitHub.
import { carregarConfigPublicacao, urlPublicaFinal } from './githubPublish.js'
import { carregarConfigD1, d1Configurado } from './d1Publish.js'

export const LINK_PEDIDO_PADRAO = 'https://chocobete.pages.dev/pedido'

export async function obterLinkCardapio() {
  try {
    const cfg = await carregarConfigPublicacao()
    if (!cfg?.dominio) return LINK_PEDIDO_PADRAO
    const d1 = await carregarConfigD1().catch(() => null)
    const url = urlPublicaFinal({ ...cfg, caminho: 'public/pedido' })
    return d1Configurado(d1) ? url.replace(/\.html$/, '') : url
  } catch {
    return LINK_PEDIDO_PADRAO
  }
}
