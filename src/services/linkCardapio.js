// Link do cardápio digital que o cliente recebe: a página geral (/pedido),
// onde ele escolhe entre Dia a dia e Festas. Só existe link quando ESTA
// confeitaria tem o servidor (D1) configurado neste aparelho ou sessão do
// servidor com o tenant dela. Sem isso devolve '' — nunca o endereço padrão
// do código, que é o cardápio de outra confeitaria (usuário novo enviando
// link alheio). Publicação é só no servidor; não há outro caminho.
import { carregarConfigD1, d1Configurado } from './d1Publish.js'
import { dominioPublico } from './dominioPublico.js'
import { configGet } from '../db.js'
import { CHAVE_SESSAO } from './syncServidor.js'

/**
 * Link público do cardápio desta confeitaria, ou '' sem servidor próprio.
 * `dominio` é o domínio público configurado no build; sem ele, a origem
 * onde o app está rodando (o servidor serve app e cardápio no mesmo site).
 */
export function linkDoCardapioProprio({ dominio = '', configD1 = null, sessao = null } = {}) {
  const proprio = d1Configurado(configD1) || !!sessao?.tenant?.slug
  const base = String(dominio || '').trim().replace(/\/+$/, '')
  if (!proprio || !base) return ''
  return `${base}/pedido`
}

export async function obterLinkCardapio() {
  try {
    const [d1, sessao] = await Promise.all([
      carregarConfigD1().catch(() => null),
      configGet(CHAVE_SESSAO, null).catch(() => null),
    ])
    const dominio = dominioPublico() || globalThis.location?.origin || ''
    return linkDoCardapioProprio({ dominio, configD1: d1, sessao })
  } catch {
    return ''
  }
}
