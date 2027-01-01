// Gera os assets públicos do cardápio a partir da fonte única em src/assets/:
//   public/cardapio-publico-v12.css|js — o que a página publicada referencia
//     (nome versionado, cache longo + immutable no _headers);
//   public/tema-atelier.css — compatibilidade das páginas antigas já
//     publicadas sem asset versionado (e dos estáticos de reserva): é o
//     CSS consolidado + a camada legada (capa/passos/vitrine), pra elas
//     ficarem com a cara atual sem precisar republicar. Não é um segundo
//     tema. Não editar os gerados. Ver functions/_lib/servir.js.
// Ao mudar o asset, suba a versão (v12 -> v13) aqui, no gerador
// (useCardapio.js), em functions/_lib/servir.js e no _headers.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
copyFileSync('src/assets/cardapio-publico.css', 'public/cardapio-publico-v12.css')
copyFileSync('src/assets/cardapio-publico.js', 'public/cardapio-publico-v12.js')
const consolidado = readFileSync('src/assets/cardapio-publico.css', 'utf8')
const legado = readFileSync('src/assets/cardapio-legado.css', 'utf8')
writeFileSync('public/tema-atelier.css',
  '/* GERADO por scripts/gerar-assets-cardapio.mjs — nao editar.\n' +
  '   Compatibilidade das paginas antigas sem asset versionado: CSS\n' +
  '   consolidado atual + camada legada. Fonte: src/assets/cardapio-publico.css\n' +
  '   e src/assets/cardapio-legado.css. */\n' + consolidado + '\n' + legado)
console.log('assets do cardápio público gerados (v12 + tema de compatibilidade)')
