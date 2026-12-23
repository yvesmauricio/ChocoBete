<template>
  <article class="pcc">
    <!-- Topo: quem · quantos pedidos · soma -->
    <header class="pcc-topo">
      <div class="pcc-quem">
        <b class="pcc-nome">{{ info.nome }}</b>
        <span class="pcc-qtd">{{ info.qtdTexto }}</span>
      </div>
      <b class="pcc-total" :class="{ 'pcc-total--zero': info.totalZero }">{{ info.total }}</b>
    </header>

    <!-- Pedidos do cliente: cada linha abre o detalhe individual -->
    <ul class="pcc-lista">
      <li v-for="p in info.pedidos" :key="p.uuid">
        <button
          type="button" class="pcc-linha"
          :class="{ 'pcc-linha--atraso': p.atrasado, 'pcc-linha--cancelado': p.cancelado }"
          @click="emit('abrir', p.uuid)"
        >
          <span class="pcc-txt">{{ p.quando }} • {{ p.tipo }}</span>
          <b class="pcc-valor">{{ p.valor }}</b>
          <i class="fas fa-chevron-right pcc-seta" aria-hidden="true"></i>
        </button>
      </li>
    </ul>

    <!-- Rodapé: resumo único no WhatsApp -->
    <footer class="pcc-rodape">
      <a v-if="info.zapHref" class="pcc-zap" :href="info.zapHref" target="_blank" rel="noopener">
        <i class="fab fa-whatsapp"></i> Enviar resumo no WhatsApp
      </a>
      <span v-else class="pcc-zap pcc-zap--off"><i class="fab fa-whatsapp"></i> Sem WhatsApp</span>
    </footer>
  </article>
</template>

<script setup>
// Card consolidado por cliente. Só apresenta: o agrupamento, as somas e o texto do
// WhatsApp são calculados em TabCardapio.vue e chegam prontos em `info`.
defineProps({
  info: { type: Object, required: true }
  // { nome, qtdTexto, total, totalZero, zapHref,
  //   pedidos: [{ uuid, quando, tipo, valor, atrasado, cancelado }] }
})
const emit = defineEmits(['abrir'])
</script>

<style scoped>
.pcc {
  --pcc-choc: #3E1F1B; --pcc-berry: #9E3B55;
  display: flex; flex-direction: column; min-width: 0;
  background: #fff; border: 1px solid var(--border); border-radius: 16px;
  box-shadow: var(--shadow-sm); overflow: hidden;
}

.pcc-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; padding: 12px 14px 10px; }
.pcc-quem { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.pcc-nome { min-width: 0; font-size: 1rem; font-weight: 800; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pcc-qtd {
  flex-shrink: 0; padding: 2px 9px; border-radius: var(--r-full); white-space: nowrap;
  font-size: .75rem; font-weight: 800; background: var(--gold-bg); color: var(--gold-dark);
}
.pcc-total { flex-shrink: 0; font-family: var(--mono); font-size: 1.125rem; font-weight: 800; color: var(--pcc-choc); white-space: nowrap; }
.pcc-total--zero { color: var(--muted); }

.pcc-lista { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border); }
.pcc-lista li + li { border-top: 1px solid var(--border); }
.pcc-linha {
  display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; min-height: 44px;
  padding: 0 14px; border: 0; background: transparent; cursor: pointer; text-align: left;
  font: inherit; font-size: .875rem; color: var(--text);
}
.pcc-linha:active { background: var(--cream-deep); }
.pcc-linha:focus-visible { outline: 3px solid var(--pcc-berry); outline-offset: -3px; }
.pcc-txt { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pcc-valor { flex-shrink: 0; font-family: var(--mono); font-size: .875rem; font-weight: 800; color: var(--pcc-choc); white-space: nowrap; }
.pcc-seta { flex-shrink: 0; font-size: .7rem; color: var(--text-faint); }
.pcc-linha--atraso .pcc-txt { color: var(--red); }
.pcc-linha--cancelado .pcc-txt, .pcc-linha--cancelado .pcc-valor { color: var(--muted); text-decoration: line-through; }

.pcc-rodape { border-top: 1px solid var(--border); padding: 0 14px; }
.pcc-zap {
  display: inline-flex; align-items: center; gap: 8px; min-height: 44px;
  font-size: .8125rem; font-weight: 800; color: var(--green); text-decoration: none; white-space: nowrap;
}
.pcc-zap i { font-size: 1.05rem; }
.pcc-zap:active { opacity: .6; }
.pcc-zap--off { color: var(--text-faint); }
</style>