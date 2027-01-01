// Quantidade digitada + stepper com repetição ao segurar (auditoria UX
// 2026-12-31, rodada 2, item 12). Usado na Nova Venda (Caderneta) e ao
// editar pedido: 50 trufas não podem ser 50 toques.
//
// Regra de segurança: quantidade inválida ou zero (onde zero removeria o
// item) NUNCA apaga item em silêncio — quem chama avisa e mantém o valor.

export const QTD_MAXIMA = 999

/**
 * Interpreta o texto digitado no campo de quantidade.
 * Aceita só inteiro sem sinal ("50", " 7 "). Vazio, decimal, negativo,
 * letras, abaixo do mínimo ou acima do máximo voltam como erro nomeado.
 * @returns {{ok:true, qtd:number} | {ok:false, motivo:'vazia'|'invalida'|'abaixoMin'|'acimaMax'}}
 */
export function interpretarQuantidade(texto, { min = 0, max = QTD_MAXIMA } = {}) {
  const t = String(texto ?? '').trim()
  if (!t) return { ok: false, motivo: 'vazia' }
  if (!/^\d+$/.test(t)) return { ok: false, motivo: 'invalida' }
  const qtd = Number.parseInt(t, 10)
  if (qtd < min) return { ok: false, motivo: 'abaixoMin' }
  if (qtd > max) return { ok: false, motivo: 'acimaMax' }
  return { ok: true, qtd }
}

/**
 * Repetição ao segurar o botão −/+ do stepper.
 * - Toque rápido: a ação roda 1× (no pointerdown); o click que segue o
 *   toque é ignorado pra não contar dobrado — inclusive depois de segurar.
 * - Segurar: repete após `atraso` ms, depois a cada `intervalo` ms, até
 *   soltar/sair/cancelar ou a ação devolver `false` (chegou no limite,
 *   linha removida, abriu outro modal…).
 * - Teclado e leitor de tela: click sem pointerdown (detail 0) roda a ação.
 * Um controlador por tela: um segundo dedo não rouba a repetição do primeiro.
 */
export function criarRepeticaoSegurar({ atraso = 450, intervalo = 90 } = {}) {
  let timer = null
  let pointerAtivo = null
  let ignorarProximoClique = false

  function parar() {
    if (timer) clearTimeout(timer)
    timer = null
    pointerAtivo = null
  }

  function pressionar(ev, acao) {
    if (ev?.button != null && ev.button > 0) return // só toque/botão principal
    if (pointerAtivo !== null) return // já tem um dedo segurando um stepper
    pointerAtivo = ev?.pointerId ?? 'toque'
    ignorarProximoClique = true
    if (acao() === false) { parar(); return }
    const repetir = () => {
      if (pointerAtivo === null) return
      if (acao() === false) { parar(); return }
      timer = setTimeout(repetir, intervalo)
    }
    timer = setTimeout(repetir, atraso)
  }

  function soltar(ev) {
    if (ev?.pointerId != null && pointerAtivo !== null && ev.pointerId !== pointerAtivo) return
    parar()
  }

  function clicar(ev, acao) {
    // Click de toque/mouse já contou no pressionar; detail 0 é teclado/leitor.
    if (ev?.detail > 0 && ignorarProximoClique) { ignorarProximoClique = false; return }
    acao()
  }

  return { pressionar, soltar, clicar }
}
