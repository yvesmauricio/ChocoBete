<template>
  <article
    class="pc" :class="{ 'pc--atraso': info.atrasado, 'pc--cancelado': info.status === 'cancelado' }"
    role="button" tabindex="0"
    @click="emit('abrir')" @keydown.enter.self.prevent="emit('abrir')" @keydown.space.self.prevent="emit('abrir')"
  >
    <!-- Linha 1: quem + tipo de recebimento · valor -->
    <div class="pc-l1">
      <div class="pc-quem">
        <b class="pc-nome">{{ info.nome }}</b>
        <span class="pc-tipo" :class="info.entrega ? 'pc-tipo--entrega' : 'pc-tipo--retirada'">
          <i class="fas" :class="info.entrega ? 'fa-motorcycle' : 'fa-bag-shopping'"></i>
          {{ info.entrega ? 'Entrega' : 'Retirada' }}
        </span>
      </div>
      <b class="pc-valor">{{ info.valor }}<small v-if="info.pagamento" class="pc-pg">{{ info.pagamento }}</small></b>
    </div>

    <!-- Linha 2: data/horário · status -->
    <div class="pc-l2">
      <span class="pc-quando" :class="{ 'pc-quando--vazio': info.semData, 'pc-quando--atraso': info.atrasado }">
        <i class="fas" :class="info.semData ? 'fa-calendar-xmark' : 'fa-calendar-day'"></i>
        <span>{{ info.quando }}</span>
      </span>
      <span class="pc-status" :class="'is-' + info.statusClasse">{{ info.statusRotulo }}</span>
    </div>

    <!-- Linha 3: resumo dos itens -->
    <p class="pc-itens">{{ info.itens || 'Sem itens' }}</p>
    <p v-if="info.junto" class="pc-junto"><i class="fas fa-link"></i> {{ info.junto }}</p>

    <!-- Rodapé: ação rápida · detalhe -->
    <div class="pc-rodape">
      <a
        v-if="info.zapHref"
        class="pc-zap" :href="info.zapHref" target="_blank" rel="noopener"
        @click.stop @keydown.enter.stop @keydown.space.stop
      ><i class="fab fa-whatsapp"></i> Enviar mensagem</a>
      <span v-else class="pc-zap pc-zap--off"><i class="fab fa-whatsapp"></i> Sem WhatsApp</span>
      <span class="pc-detalhe">{{ info.detalhe }}</span>
    </div>
  </article>
</template>

<script setup>
// Cartão de pedido da lista. Só apresenta: tudo que vem de regra de negócio
// (nome, atraso, status, link do WhatsApp…) é calculado em TabCardapio.vue
// e chega pronto em `info`, para a lógica existente continuar num lugar só.
defineProps({
  info: { type: Object, required: true }
  // { nome, entrega, valor, quando, semData, atrasado, status, statusClasse, statusRotulo,
  //   itens, zapHref, detalhe, junto }
})
const emit = defineEmits(['abrir'])
</script>

<style scoped>
.pc { display: flex; flex-direction: column; gap: 8px; min-width: 0;
  padding: 12px 14px 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);
   cursor: pointer; text-align: left;
  transition: transform .1s, border-color var(--t);
}
.pc:active { transform: scale(.985); border-color: var(--brown-light); }
.pc:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.pc--atraso { border-color: var(--red-dim); }
.pc--cancelado { opacity: .75; }

.pc-l1, .pc-l2 { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 6px 10px; min-width: 0; }
.pc-quem { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; flex: 1 1 150px; }
.pc-nome { flex: 1 1 110px; min-width: 0; font-size: var(--fs-xl); font-weight: 800; color: var(--text); line-height: 1.25; white-space: normal; overflow-wrap: break-word; }
.pc-valor { flex: 0 1 auto; margin-left: auto; font-family: var(--mono); font-size: var(--fs-xl); font-weight: 800; color: var(--ink); white-space: nowrap; }

.pc-pg { display: block; text-align: right; font-size: var(--fs-sm); font-weight: 700; color: var(--ink-soft); }
.pc-tipo {
  flex: 0 1 auto; max-width: 100%; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px;
  border-radius: var(--r-full); font-size: var(--fs-xs); font-weight: 800; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none;
}
.pc-tipo i { font-size: var(--fs-2xs); }
.pc-tipo--retirada { background: #E3F4EF; color: #1B6B5A; }
.pc-tipo--entrega  { background: var(--accent-soft); color: var(--accent); }

.pc-quando { display: inline-flex; align-items: center; gap: 6px; flex: 1 1 140px; min-width: 0; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pc-quando i { flex-shrink: 0; font-size: var(--fs-xs); opacity: .8; }
.pc-quando span { min-width: 0; line-height: 1.3; white-space: normal; overflow-wrap: break-word; }
.pc-quando--vazio { font-weight: 600; }
.pc-quando--atraso { color: var(--red); }

.pc-status {
  flex: 0 1 auto; margin-left: auto; max-width: 100%; padding: 2px 10px; border-radius: var(--r-full); white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center;
  font-size: var(--fs-xs); font-weight: 800; background: var(--gold-bg); color: var(--gold-dark);
}
.pc-status.is-agendado  { background: #E6EEFB; color: #2A55A8; }
.pc-status.is-pronto, .pc-status.is-entregue { background: var(--green-bg); color: var(--green); }
.pc-status.is-atrasado  { background: var(--red-bg); color: var(--red); }
.pc-status.is-cancelado { background: var(--cream-deep); color: var(--muted); }
.pc-status.is-pre_pedido { background: var(--orange-bg); color: var(--orange); }

.pc-junto { margin: 0; display: flex; align-items: center; gap: 6px; font-size: var(--fs-xs); font-weight: 800; color: var(--accent); line-height: 1.3; overflow-wrap: break-word; }
.pc-junto i { font-size: var(--fs-2xs); }

/* Resumo dos itens: inteiro, sem trava de linhas nem reticências */
.pc-itens {
  margin: 0; font-size: var(--fs-md); line-height: 1.35; font-weight: 600; color: var(--text);
  overflow-wrap: break-word; word-break: normal; hyphens: none;
}

.pc-rodape {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 10px; min-width: 0;
  margin: 2px -14px 0; padding: 0 14px; border-top: 1px solid var(--border);
}
.pc-zap {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; min-height: 44px;
  font-size: var(--fs-sm); font-weight: 800; color: var(--green); text-decoration: none; white-space: nowrap;
}
.pc-zap i { font-size: var(--fs-xl); }
.pc-zap:active { opacity: .6; }
.pc-zap--off { color: var(--text-faint); }
.pc-detalhe { flex: 1 1 120px; min-width: 0; font-size: var(--fs-xs); font-weight: 600; color: var(--muted); text-align: right; line-height: 1.3; white-space: normal; overflow-wrap: break-word; }
</style>
