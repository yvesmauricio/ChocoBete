// Classificação de MARGEM de lucro — fonte única para toda a aplicação.
//
// Margem = (preço − custo) ÷ preço            (em %, sobre o PREÇO DE VENDA)
// Markup = preço ÷ custo                      (multiplicador sobre o CUSTO)
// São coisas diferentes: margem 50% equivale a markup 2,0x; margem 65% a ~2,86x.
//
// Faixas (decisão do negócio):
//   abaixo de 40%        → baixa
//   de 40% até < 50%     → atenção
//   de 50% até < 65%     → boa
//   a partir de 65%      → excelente
// Preço abaixo do custo (margem negativa) é tratado à parte, como 'prejuizo'.

export const MARGEM_LIMITES = Object.freeze({
  atencao: 40,    // a partir daqui deixa de ser "baixa"
  boa: 50,        // a partir daqui é "boa"
  excelente: 65,  // a partir daqui é "excelente"
})

export const MARGEM_NIVEIS = Object.freeze({
  prejuizo:  { id: 'prejuizo',  rotulo: 'Prejuízo' },
  baixa:     { id: 'baixa',     rotulo: 'Margem baixa' },
  atencao:   { id: 'atencao',   rotulo: 'Atenção' },
  boa:       { id: 'boa',       rotulo: 'Boa' },
  excelente: { id: 'excelente', rotulo: 'Excelente' },
})

// pct: margem em % (ex.: 42.5). Retorna o id do nível.
export function nivelMargem(pct) {
  const p = Number(pct)
  if (!Number.isFinite(p)) return 'baixa'
  if (p < 0) return 'prejuizo'
  if (p < MARGEM_LIMITES.atencao) return 'baixa'
  if (p < MARGEM_LIMITES.boa) return 'atencao'
  if (p < MARGEM_LIMITES.excelente) return 'boa'
  return 'excelente'
}

// Verdadeiro quando está abaixo do mínimo aceitável (baixa ou prejuízo).
export const margemAbaixoDoMinimo = pct => Number(pct) < MARGEM_LIMITES.atencao

// Preço (sem arredondar) para atingir uma margem-alvo sobre o custo unitário.
// Ex.: custo 2,00 e margem 50% → 4,00.
export function precoParaMargem(custoUnit, margemPct) {
  const c = Number(custoUnit)
  const m = Number(margemPct) / 100
  if (!(c > 0) || !(m >= 0) || m >= 1) return 0
  return c / (1 - m)
}

// Sugestões de preço oferecidas no cadastro: uma por faixa a partir de "atenção".
export const MARGEM_SUGESTOES = Object.freeze([
  { nivel: 'atencao',   margem: MARGEM_LIMITES.atencao,   rotulo: 'Mínimo' },
  { nivel: 'boa',       margem: MARGEM_LIMITES.boa,       rotulo: 'Boa' },
  { nivel: 'excelente', margem: MARGEM_LIMITES.excelente, rotulo: 'Excelente' },
])
