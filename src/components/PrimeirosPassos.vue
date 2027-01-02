<template>
  <!-- Checklist de primeiros passos (P2): só aparece para quem ainda
       está começando; some sozinho quando os passos essenciais acabam
       ou quando a pessoa dispensa. Progresso derivado dos dados. -->
  <section v-if="checklist.visivel" class="pp" aria-labelledby="pp-titulo">
    <header class="pp-cab">
      <div class="pp-cab-txt">
        <h3 id="pp-titulo">Primeiros passos</h3>
        <p>{{ checklist.feitos }} de {{ checklist.total }} feitos — um de cada vez, na ordem.</p>
      </div>
      <button type="button" class="pp-dispensar" @click="dispensar">Dispensar</button>
    </header>
    <div class="pp-progresso" role="progressbar" aria-label="Progresso dos primeiros passos"
      :aria-valuenow="checklist.feitos" aria-valuemin="0" :aria-valuemax="checklist.total">
      <span :style="{ width: Math.round(checklist.feitos / checklist.total * 100) + '%' }"></span>
    </div>
    <ol class="pp-lista">
      <li v-for="passo in checklist.passos" :key="passo.id">
        <button v-if="!passo.feito" type="button" class="pp-passo"
          :class="{ 'pp-passo--proximo': passo.id === checklist.proximoId }"
          @click="emit('acao', passo.id)">
          <span class="pp-ico"><i :class="passo.icone" aria-hidden="true"></i></span>
          <span class="pp-txt">
            <strong>{{ passo.titulo }}<span v-if="passo.opcional" class="pp-opcional">opcional</span></strong>
            <small>{{ passo.descricao }}</small>
          </span>
          <span class="pp-acao">{{ passo.acaoRotulo }} <i class="fas fa-chevron-right" aria-hidden="true"></i></span>
        </button>
        <div v-else class="pp-passo pp-passo--feito" aria-label="Feito">
          <span class="pp-ico pp-ico--feito"><i class="fas fa-check" aria-hidden="true"></i></span>
          <span class="pp-txt">
            <strong>{{ passo.titulo }}</strong>
          </span>
        </div>
      </li>
    </ol>
  </section>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useStore } from '../store.js'
import { db, configGet, configSet } from '../db.js'
import { montarPrimeirosPassos } from '../modules/primeirosPassos.js'
import { semExemplos } from '../modules/onboarding.js'
import { resolverChavePixEmpresa } from '../services/pixService.js'
import { obterLinkCardapio } from '../services/linkCardapio.js'

const props = defineProps({
  perfil: { type: String, default: 'admin' }, // 'admin' | 'vendedor'
})
const emit = defineEmits(['acao'])

const s = useStore()
const CHAVE_DISPENSADO = `primeiros_passos_dispensado_${props.perfil}`

// Estado assíncrono (contagens fora da store + configs). Começa
// "carregando" sem mostrar o cartão: quem já opera não vê piscar.
const carregado = ref(false)
const dispensado = ref(true)
const contagens = ref({ clientes: 0, pedidos: 0, lojas: 0, clientesFiado: 0, fiados: 0 })
const itemCardapioAtivo = ref(false)
const cardapioPublicado = ref(false)
const vendedorConvidado = ref(false)

const estado = computed(() => ({
  empresa: s.company,
  pixPronto: !!resolverChavePixEmpresa(s.company),
  insumos: semExemplos(s.produtos).length,
  receitasComPreco: semExemplos(s.receitas).filter(r => !r.eh_intermediaria && Number(r.preco_sugerido || 0) > 0).length,
  itemCardapioAtivo: itemCardapioAtivo.value,
  cardapioPublicado: cardapioPublicado.value,
  vendedorConvidado: vendedorConvidado.value,
  dispensado: dispensado.value || !carregado.value,
  ...contagens.value,
}))
const checklist = computed(() => montarPrimeirosPassos({ perfil: props.perfil, estado: estado.value }))

async function carregar() {
  try {
    const [clientes, pedidos, lojas, clientesFiado, fiados, cfgFesta, cfgDia, link, publicadoEm, vendedor, disp] =
      await Promise.all([
        db.clientes_pedidos.toArray().then(l => semExemplos(l).length).catch(() => 0),
        db.cardapio_pedidos.count().catch(() => 0),
        db.cad_lojas.count().catch(() => 0),
        db.cad_clientes.count().catch(() => 0),
        db.cad_fiados.count().catch(() => 0),
        configGet('cardapio_config', null).catch(() => null),
        configGet('cardapio_config_diaadia', null).catch(() => null),
        obterLinkCardapio().catch(() => ''),
        configGet('cardapio_publicado_em', null).catch(() => null),
        configGet('vendedor_convidado', false).catch(() => false),
        configGet(CHAVE_DISPENSADO, false).catch(() => false),
      ])
    contagens.value = {
      clientes: clientes + clientesFiado,
      pedidos,
      lojas,
      clientesFiado,
      fiados,
    }
    // Item ativo: receita vendável com preço, ligada em algum cardápio
    // (o padrão de fábrica é ligado; desligado fica gravado como false).
    const elegiveis = semExemplos(s.receitas).filter(r => !r.eh_intermediaria && Number(r.preco_sugerido || 0) > 0)
    itemCardapioAtivo.value = elegiveis.some(r =>
      cfgFesta?.itens?.[r.uuid]?.ativo !== false || cfgDia?.itens?.[r.uuid]?.ativo !== false)
    // Publicado: marcador da publicação de verdade. Quem publicou antes
    // do marcador existir (link próprio + item ativo + já tem cliente/
    // pedido) conta como publicado — não volta a ver o checklist.
    cardapioPublicado.value = !!publicadoEm
      || (!!link && itemCardapioAtivo.value && (clientes + clientesFiado + pedidos) > 0)
    vendedorConvidado.value = !!vendedor
    dispensado.value = !!disp
  } catch {
    dispensado.value = true // sem leitura confiável, não inventa checklist
  } finally {
    carregado.value = true
  }
}

async function dispensar() {
  dispensado.value = true
  try { await configSet(CHAVE_DISPENSADO, true) } catch { /* some nesta visita */ }
}

onMounted(carregar)
// Volta ao Painel/dashboard ou dado novo do sync: progresso atualiza.
watch(() => [s.tab, s.dadosVersao, s.produtos.length, s.receitas.length], carregar)
</script>

<style scoped>
.pp {
  display: flex; flex-direction: column; gap: 10px;
  padding: 14px; background: var(--surface);
  border: 1px solid var(--border); border-radius: var(--r-lg);
}
.pp-cab { display: flex; align-items: flex-start; gap: 10px; }
.pp-cab-txt { flex: 1; min-width: 0; }
.pp-cab-txt h3 { margin: 0; font-size: var(--fs-lg); font-weight: 800; color: var(--ink); }
.pp-cab-txt p { margin: 2px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); line-height: 1.4; }
.pp-dispensar {
  flex-shrink: 0; min-height: 44px; padding: 0 6px;
  background: none; border: none; cursor: pointer;
  color: var(--muted); font: 700 var(--fs-sm) var(--font);
  text-decoration: underline;
}
.pp-progresso { height: 8px; border-radius: var(--r-full); background: var(--accent-soft); overflow: hidden; }
.pp-progresso span { display: block; height: 100%; border-radius: inherit; background: var(--accent); transition: width .4s ease; }
.pp-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.pp-passo {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; width: 100%;
  min-height: 56px; padding: 8px 10px; text-align: left;
  background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md);
  color: var(--ink); font: inherit; cursor: pointer;
}
.pp-passo--proximo { border-color: var(--accent); background: var(--accent-soft); }
.pp-passo--feito { cursor: default; opacity: .65; }
.pp-passo:focus-visible, .pp-dispensar:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.pp-ico {
  flex-shrink: 0; display: grid; place-items: center;
  width: 40px; height: 40px; border-radius: 50%;
  background: var(--surface); color: var(--accent); font-size: var(--fs-lg);
}
.pp-ico--feito { background: var(--green); color: var(--surface); }
.pp-txt { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.pp-txt strong {
  font-size: var(--fs-md); font-weight: 800; line-height: 1.3;
  overflow-wrap: break-word; word-break: normal; hyphens: none;
}
.pp-passo--feito .pp-txt strong { text-decoration: line-through; }
.pp-txt small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); line-height: 1.35; overflow-wrap: break-word; }
.pp-opcional {
  margin-left: 6px; padding: 1px 7px; border-radius: var(--r-full);
  background: var(--surface); color: var(--muted);
  font-size: var(--fs-2xs); font-weight: 800; text-transform: uppercase; letter-spacing: .04em;
  white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none;
}
.pp-acao {
  flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px;
  font-size: var(--fs-sm); font-weight: 800; color: var(--accent);
  white-space: nowrap;
}
@media (prefers-reduced-motion: reduce) {
  .pp-progresso span { transition: none; }
}
</style>
