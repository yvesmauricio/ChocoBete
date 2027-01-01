// Serve o cardápio publicado no D1 (único caminho de publicação). Se ainda
// não há versão no D1, cai no arquivo estático que acompanha o deploy.
//
// Tema único: Morning Fold (src/assets/tokens.css no app; o cardápio
// público espelha os tokens em src/assets/cardapio-publico.css, asset
// /cardapio-publico-v12.css|js). Não há segundo tema.
//
// Compatibilidade (não é tema duplicado): página antiga já publicada
// continua abrindo sem republicar —
//   1. referência a asset versionado antigo (v1–v10, removidos do repo)
//      é reescrita aqui para o v12, o único que existe;
//   2. página sem asset versionado (HTML com <style> embutido e classes
//      que o gerador atual não emite: .ip-capa/.ip-passos/.vitrine…)
//      recebe o <link> de /tema-atelier.css, gerado do mesmo CSS
//      consolidado + camada legada (src/assets/cardapio-legado.css).
//      O <link> entra DEPOIS do <style> inline e prevalece. Os arquivos
//      estáticos de reserva (public/pedido-diaadia.html e
//      pedido-festa.html) linkam o tema pelo mesmo motivo.
// Só dá pra apagar tema/legado quando os dois cardápios forem
// republicados no gerador atual E os estáticos de reserva forem
// regenerados — até lá, remover quebraria o link que o cliente abre.
import { CSP_CARDAPIO } from './csp.js'
import { TENANT_PADRAO } from './tenant.js'

const LINK_TEMA = '<link rel="stylesheet" href="/tema-atelier.css">'
const ASSET_ATUAL = 'v12'

export function injetarTema(html) {
  // Asset antigo não existe mais no deploy: aponta pro atual (mesma
  // família de markup; o JS/CSS evoluiu sem trocar os ganchos).
  const atualizado = html.replace(/\/cardapio-publico-v\d+\.(css|js)/g,
    (trecho, ext) => trecho.includes(`-${ASSET_ATUAL}.`) ? trecho : `/cardapio-publico-${ASSET_ATUAL}.${ext}`)
  if (atualizado.includes('/tema-atelier.css') || /\/cardapio-publico-v\d+\.css/.test(atualizado)) return atualizado
  const i = atualizado.lastIndexOf('</head>')
  if (i === -1) return atualizado
  return atualizado.slice(0, i) + LINK_TEMA + '\n' + atualizado.slice(i)
}

export async function servirCardapio(id, { env, next }) {
  let row = null
  try { row = await env.DB.prepare('SELECT html FROM cardapios WHERE tenant_id = ? AND id = ?').bind(TENANT_PADRAO, id).first() } catch { /* D1 fora do ar: usa o estático */ }
  // _headers não vale pra resposta de Function: a CSP vai aqui, na mão.
  // No fallback (next) o arquivo estático já traz a CSP do _headers, mas
  // garantimos mesmo assim — se um dia a regra sair de lá, a página do
  // cliente não fica sem proteção em silêncio.
  if (!row?.html) {
    const resp = await next()
    if (resp.headers.has('content-security-policy')) return resp
    const headers = new Headers(resp.headers)
    headers.set('content-security-policy', CSP_CARDAPIO)
    return new Response(resp.body, { status: resp.status, headers })
  }
  return new Response(injetarTema(row.html), { headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache, must-revalidate',   // mesma regra do seu _headers atual
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'content-security-policy': CSP_CARDAPIO,
  } })
}
