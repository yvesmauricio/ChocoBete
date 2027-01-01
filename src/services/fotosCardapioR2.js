// services/fotosCardapioR2.js
// Ao publicar no servidor, as imagens do cardápio (logo, banners de categoria,
// fotos de itens/kits) deixam de ir embutidas em base64 no HTML e passam a ser
// servidas por URL do R2 na pasta pública da loja
// (/api/foto-publica/<tenant>/<sha256>), com cache eterno no celular do
// cliente. A chave é o hash do conteúdo: republicar sem trocar foto não
// sobe nada de novo (HEAD antes; PUT só do que falta — plano free agradece).
// Sobe com a sessão da loja; sem login do sync, cai no token do servidor
// e na URL antiga sem tenant (loja nº 1).
//
// Reserva: qualquer falha numa imagem (sem R2, sem rede, formato estranho)
// mantém aquela imagem em base64 no HTML. Nunca publica cardápio sem imagem.
// Balcão e arquivo compartilhado NÃO passam por aqui: continuam
// autossuficientes, com as imagens embutidas como sempre.

// Mesmo padrão do d1Publish/fotosInsumos: em dev o Vite repassa; em produção
// pode apontar pro domínio público via .env.
import { baseServidor } from './dominioPublico.js'

export const RE_IMAGEM_EMBUTIDA = /data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+/g

/** data-URL → { tipo, bytes } ou null se não for imagem embutida reconhecida. */
export function decodificarDataUrl(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''))
  if (!m) return null
  try {
    const binario = atob(m[2])
    const bytes = new Uint8Array(binario.length)
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
    return { tipo: m[1], bytes }
  } catch { return null }
}

export async function hashConteudo(bytes) {
  const h = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/** Troca no HTML cada imagem embutida que tiver URL no mapa; o resto fica como está. */
export function substituirImagens(html, urlsPorDataUrl) {
  return html.replace(RE_IMAGEM_EMBUTIDA, (dataUrl) => urlsPorDataUrl.get(dataUrl) ?? dataUrl)
}

async function subirSeFaltar(dataUrl, acesso) {
  const decodificada = decodificarDataUrl(dataUrl)
  if (!decodificada) return null
  const hash = await hashConteudo(decodificada.bytes)
  // Logado no sync: pasta pública da própria loja. Sem login: token do
  // servidor e URL antiga da loja nº 1.
  const urlPublica = acesso.tenant_id
    ? `/api/foto-publica/${acesso.tenant_id}/${hash}`
    : `/api/foto-publica/${hash}`
  const urlUpload = acesso.tenant_id
    ? `${baseServidor()}/api/fotos/${hash}?publico=1`
    : `${baseServidor()}/api/admin/foto-publica/${hash}`
  // Já está no R2? HEAD é leitura barata e evita reenviar a foto a cada publicação.
  const jaTem = await fetch(baseServidor() + urlPublica, { method: 'HEAD' })
    .then(r => r.ok).catch(() => false)
  if (jaTem) return urlPublica
  const resp = await fetch(urlUpload, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${acesso.token}`, 'Content-Type': decodificada.tipo },
    body: decodificada.bytes,
  })
  return resp.ok ? urlPublica : null
}

/**
 * Devolve o HTML com as imagens externalizadas pro R2 (as que deram certo).
 * Sem token do servidor ou sem imagens embutidas, devolve o HTML intacto.
 */
export async function externalizarImagensCardapio(html) {
  const imagens = [...new Set(html.match(RE_IMAGEM_EMBUTIDA) || [])]
  if (!imagens.length) return html
  // Import tardio: mantém os ajudantes puros acima testáveis fora do navegador.
  const { tokenAcessoServidor } = await import('./syncServidor.js')
  let acesso = await tokenAcessoServidor().catch(() => null)
  if (!acesso?.token) {
    const { carregarConfigD1, d1Configurado } = await import('./d1Publish.js')
    const config = await carregarConfigD1().catch(() => null)
    if (!d1Configurado(config)) return html
    acesso = { token: config.token, tenant_id: null }
  }

  const urls = new Map()
  const fila = [...imagens]
  // No máximo 3 subidas ao mesmo tempo: publicar não vira enxurrada no celular.
  async function trabalhador() {
    while (fila.length) {
      const dataUrl = fila.shift()
      const url = await subirSeFaltar(dataUrl, acesso).catch(() => null)
      if (url) urls.set(dataUrl, url) // falhou = fica em base64 (reserva)
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, imagens.length) }, trabalhador))
  return substituirImagens(html, urls)
}
