// Copia o CSS/JS compartilhado das páginas públicas pra public/ com nome
// versionado (cache longo + immutable no _headers). Fonte única:
// src/assets/cardapio-publico.css|js — o gerador embute o mesmo conteúdo
// no modo balcão/arquivo. Ao mudar o asset, suba a versão (v3 -> v4) aqui,
// no gerador (useCardapio.js) e no _headers, pra cache antigo não prender.
import { copyFileSync } from 'node:fs'
copyFileSync('src/assets/cardapio-publico.css', 'public/cardapio-publico-v3.css')
copyFileSync('src/assets/cardapio-publico.js', 'public/cardapio-publico-v3.js')
console.log('assets do cardápio público gerados (v3)')
