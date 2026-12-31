// Medidas de layout do app (só celular).

// ── Altura do cabeçalho fixo da aba ativa (--tab-hdr-h) ──────────────────
// Blocos que precisam "grudar" logo abaixo do cabeçalho (resumo/filtros do
// Financeiro, passos das Etiquetas, painel do lote em Produzir) usam essa
// variável como `top`, em vez de 0 — assim empilham em vez de se cobrirem.
let _hdrH = -1
function medirCabecalho() {
  const el = [...document.querySelectorAll('.main .tab-hdr')].find(e => e.offsetParent !== null)
  const h = el ? Math.round(el.getBoundingClientRect().height) : 0
  if (h !== _hdrH) {
    _hdrH = h
    document.documentElement.style.setProperty('--tab-hdr-h', h + 'px')
  }
}
let _raf = 0
function agendarMedicao() {
  if (_raf) return
  _raf = requestAnimationFrame(() => { _raf = 0; medirCabecalho() })
}
function observarCabecalho() {
  window.addEventListener('resize', agendarMedicao)
  const main = document.querySelector('.main')
  const ligar = (alvo) => {
    new MutationObserver(agendarMedicao).observe(alvo, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'],
    })
  }
  if (main) ligar(main)
  else {
    // .main só existe depois que o app monta e o perfil é escolhido
    const espera = new MutationObserver(() => {
      const m = document.querySelector('.main')
      if (m) { espera.disconnect(); ligar(m); agendarMedicao() }
    })
    espera.observe(document.body, { childList: true, subtree: true })
  }
  agendarMedicao()
}

// Chamar uma vez no main.js, antes de montar o app.
let iniciado = false
export function iniciarLayoutMode() {
  if (iniciado || typeof window === 'undefined') return
  iniciado = true
  observarCabecalho()
}
