// Gera os assets públicos do cardápio a partir da fonte única em src/assets/:
//   public/cardapio-publico-v12.css|js — o que a página publicada referencia
//     (nome versionado, cache longo + immutable no _headers).
// Tema único Morning Fold; não há camada de compatibilidade — página
// antiga é reescrita pro v12 ao servir (functions/_lib/servir.js).
// Não editar os gerados. Ao mudar o asset, suba a versão (v12 -> v13)
// aqui, no gerador (useCardapio.js), em functions/_lib/servir.js e no _headers.
import { copyFileSync } from 'node:fs'
copyFileSync('src/assets/cardapio-publico.css', 'public/cardapio-publico-v12.css')
copyFileSync('src/assets/cardapio-publico.js', 'public/cardapio-publico-v12.js')
console.log('assets do cardápio público gerados (v12)')
