// Content-Security-Policy (CSP) nossa, por rota — fonte única da verdade.
//
// Quem serve HTML precisa mandar este cabeçalho na própria resposta:
// o public/_headers só vale pra arquivo estático, NÃO pra resposta de
// Function. Por isso as constantes vivem aqui (Functions importam) e o
// _headers repete as mesmas strings pros arquivos estáticos — o teste
// tests/csp.test.mjs trava os dois lados iguais pra não divergirem.
//
// Todas são "enforcing" (Content-Security-Policy, não Report-Only):
// report-only sem um coletor de relatórios não gera sinal nenhum, só
// finge proteção. As origens abaixo foram inventariadas no código, e os
// 'unsafe-inline'/'unsafe-eval' inevitáveis foram mantidos de propósito
// (motivo em cada rota), então nada que funciona hoje deve quebrar.
// A CSP externa que o Cloudflare já injeta (default-src https:
// 'unsafe-inline') continua valendo em paralelo: o navegador aplica a
// INTERSEÇÃO das duas, ou seja, a nossa só aperta, nunca afrouxa.
//
// O que a CSP NÃO governa (não precisa liberar): navegação comum —
// link/botão pra wa.me e instagram.com abre outra página, não é fetch;
// SVG inline (QR Pix, ícones) faz parte do próprio HTML.

// App PWA (/ e /index.html). É a rota mais larga porque o app fala com
// vários serviços; cada origem tem um dono no código:
// - script-src accounts.google.com: Google Identity Services do backup
//   no Drive (src/services/googleDriveBackup.js carrega gsi/client);
//   cdnjs.cloudflare.com: só o pdf.js (pdfService) sob demanda —
//   jsPDF/html2canvas vêm empacotados no build (useCardapio).
// - 'unsafe-inline' (script): onload da fonte no index.html e, principalmente,
//   o cardápio do balcão roda num <iframe srcdoc> que HERDA a CSP do
//   app — ele tem <script> inline e onclick inline.
// - 'unsafe-eval': a lib de QR Code roda via new Function
//   (qrCodeService/useCardapio). Some quando a lib virar módulo normal.
// - style-src 'unsafe-inline': <style> da tela de abertura, style=""
//   que o Vue aplica em runtime e o documento gerado pra impressão.
// - img-src data:/blob:: foto base64 de reserva e URL.createObjectURL
//   das fotos de insumo/capa; chocobete.pages.dev: fotos/API quando o
//   app roda fora do domínio do servidor (VITE_DOMINIO_PUBLICO).
// - connect-src: www.googleapis.com = Drive; accounts.google.com =
//   renovação de token do GIS; publicação é só no próprio servidor (D1);
//   data:/blob: = fetch(dataUrl) ao comprimir foto.
// - worker-src cdnjs: worker do pdf.js; blob: = worker empacotado.
// - frame-src accounts.google.com: iframe invisível do GIS;
//   'self': iframe srcdoc do balcão.
export const CSP_APP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https://chocobete.pages.dev",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' data: blob: https://chocobete.pages.dev https://www.googleapis.com https://accounts.google.com",
  "worker-src 'self' blob: https://cdnjs.cloudflare.com",
  "frame-src 'self' https://accounts.google.com",
  "manifest-src 'self'",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

// Service worker (/sw.js): a CSP da resposta do sw.js governa o próprio
// SW, inclusive os fetch() de runtime caching do Workbox (fontes do
// Google e Font Awesome do cdnjs). Sem connect-src próprio, o cache
// offline dessas origens quebraria mesmo com a página liberada.
export const CSP_SW = [
  "default-src 'none'",
  "script-src 'self'",
  "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://cdnjs.cloudflare.com",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

// Cardápios públicos (/pedido-diaadia, /pedido-festa) — a página que o
// cliente abre. 'unsafe-inline' em script é inevitável hoje: dezenas de
// onclick inline e, nas páginas antigas já publicadas, <script> inline
// com os dados. style inline idem. O resto é fechado: só a própria
// origem, fonte do Google, foto do R2 via /api/foto-publica ('self') ou
// base64 de reserva (data:), e POST do pedido em /api/pedido ('self').
// Sem 'unsafe-eval': o QR Pix do cardápio não usa eval.
export const CSP_CARDAPIO = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data:",
  "font-src 'self' https://fonts.gstatic.com",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ')

// Capa (/pedido): página estática sem JS próprio — só os handlers inline
// onload (fonte) e onerror (foto do mosaico), daí script-src só com
// 'unsafe-inline' e sem 'self'. img-src data: = fotos escolhidas no app
// que a Function injeta em base64.
export const CSP_CAPA = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data:",
  "font-src https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ')

// Privacidade (/privacidade.html): texto puro, nenhum script. A mais
// fechada de todas — só o <style> inline e o favicon.
export const CSP_PRIVACIDADE = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ')

// Página offline do PWA (/offline.html): só <style> inline.
export const CSP_OFFLINE = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ')

// APIs (/api/*): JSON e foto não são documento; se alguém abrir a URL
// direto no navegador, sandbox + default-src 'none' impedem que um
// conteúdo farejado como HTML rode script na nossa origem.
export const CSP_API = [
  "default-src 'none'",
  'sandbox',
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')
