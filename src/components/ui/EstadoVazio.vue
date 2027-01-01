<template>
  <div class="estado-vazio" :class="`estado-vazio--${variante}`">
    <i v-if="icone" :class="icone" aria-hidden="true"></i>
    <h3 v-if="titulo">{{ titulo }}</h3>
    <p v-if="texto">{{ texto }}</p>
    <slot />
  </div>
</template>

<script setup>
// Estado vazio único (componentes únicos, etapa 5): ícone + título +
// texto + ação no slot. A tela manda nos textos e no botão; o desenho
// mora aqui. Variantes são os desenhos que já existiam:
// - cartao: cartão tracejado das listas (antigo .app-empty/.empty)
// - destaque: ícone dourado grande (Financeiro/Inteligência)
// - simples: texto centrado sem cartão (Cozinha/Produção/Vendas)
// - mini: compacto dentro de cartão/modal (antigo .empty-mini)
// - convite: Compras — ícone, frase e botões-pílula no slot
// - caderneta: antigo .cad-empty (lojas/clientes/cobranças da Bete)
// - consulta: antigo .vc-vazio, só texto (histórico da Caderneta)
defineProps({
  icone: { type: String, default: '' },
  titulo: { type: String, default: '' },
  texto: { type: String, default: '' },
  variante: { type: String, default: 'cartao' },
})
</script>

<style scoped>
.estado-vazio {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; color: var(--muted);
}
.estado-vazio h3, .estado-vazio p { margin: 0; }
.estado-vazio p { line-height: 1.5; }

.estado-vazio--cartao {
  gap: 10px; margin: 16px; padding: 32px 24px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);
}
.estado-vazio--cartao i { font-size: var(--fs-7xl); opacity: .2; color: var(--brown-mid); margin-bottom: 2px; }
.estado-vazio--cartao h3 { font-size: var(--fs-md); font-weight: 700; color: var(--muted); }
.estado-vazio--cartao p { font-size: var(--fs-sm); max-width: 220px; }

.estado-vazio--destaque { gap: 0; padding: 36px 20px; }
.estado-vazio--destaque i { font-size: var(--fs-7xl); color: var(--gold-dark); margin-bottom: 10px; }
.estado-vazio--destaque h3 { color: var(--brown-dark); font-size: var(--fs-xl); margin-bottom: 6px; }
.estado-vazio--destaque p { font-size: var(--fs-md); }

.estado-vazio--simples { gap: 8px; padding: 28px 12px; font-size: var(--fs-md); }
.estado-vazio--simples i { font-size: var(--fs-6xl); opacity: .5; margin-bottom: 2px; }
.estado-vazio--simples h3 { font-size: var(--fs-md); font-weight: 700; }
.estado-vazio--simples p { font-size: var(--fs-sm); max-width: 320px; }

.estado-vazio--mini { gap: 8px; padding: 32px 16px; font-size: var(--fs-sm); line-height: 1.5; }
.estado-vazio--mini i { font-size: var(--fs-7xl); opacity: .2; }
.estado-vazio--mini h3 { font-size: var(--fs-sm); font-weight: 700; }

.estado-vazio--convite { gap: 12px; padding: 36px 20px 24px; }
.estado-vazio--convite i { font-size: var(--fs-7xl); color: var(--brown-light); }
.estado-vazio--convite p { max-width: 30ch; font-size: var(--fs-lg); }

/* Caderneta (etapa 6): antigo .cad-empty global — ícone grande e frase */
.estado-vazio--caderneta { padding: 60px 20px; }
.estado-vazio--caderneta i { font-size: var(--fs-8xl); margin-bottom: 10px; }

/* Consulta (etapa 6): antigo .vc-vazio — só a frase, sem ícone */
.estado-vazio--consulta { padding: 36px 16px; }
.estado-vazio--consulta p { font-size: var(--fs-md); font-weight: 700; }
</style>
