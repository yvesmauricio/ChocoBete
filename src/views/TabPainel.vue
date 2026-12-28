<template>
  <div class="tab-painel">

    <PainelCabecalho :titulo="aba === 'lista' ? 'Compras' : 'Painel'" :voltar="aba === 'lista'" @voltar="aba = 'painel'" />

    <!-- ABA PAINEL -->
    <div v-if="aba === 'painel'" class="painel-content">
      <div v-if="s.loading" class="loading-box"><div class="spinner spinner-sm"></div></div>
      <div v-else class="pn-corpo">
        <!-- 1. O que pede ação agora (some quando não há pendência) -->
        <PainelAtencao :modulos="props.modulos" />

        <!-- 2. Atalho para marcar o que há para vender hoje -->
        <CartaoHoje v-if="props.modulos.includes('cardapio')" @abrir="abrirHoje" />

        <!-- Link do cardápio digital: copiar, enviar ou abrir -->
        <PainelLinkCardapio v-if="props.modulos.includes('cardapio')" />

        <!-- 3. Pedidos em aberto e atalho para a lista de compras -->
        <PainelResumo :modulos="props.modulos" @abrir-compras="abrirLista" />

      </div>
    </div>

    <!-- ABA LISTA DE COMPRAS -->
    <div v-else class="lista-wrap">
      <div v-if="loadingLista" class="loading-box"><div class="spinner spinner-sm"></div></div>
      <template v-else>

        <!-- Resumo do mercado: total, progresso e ações -->
        <section class="lc-resumo" aria-label="Resumo da lista de compras">
          <div class="lc-resumo-topo">
            <div v-if="totalEstimado > 0" class="lc-resumo-total">
              <span class="lc-resumo-lbl">{{ nChecked > 0 ? 'Selecionado' : 'Total estimado' }}</span>
              <strong class="lc-resumo-val" :class="{ 'lc-resumo-val--sel': nChecked > 0 }">
                {{ nChecked > 0 ? R$(totalSelecionado) : R$(totalEstimado) }}
              </strong>
            </div>
            <div v-else class="lc-resumo-total">
              <span class="lc-resumo-lbl">Lista de compras</span>
              <strong class="lc-resumo-val lc-resumo-val--vazio">{{ listaCompras.length ? listaCompras.length + (listaCompras.length === 1 ? ' item' : ' itens') : 'Vazia' }}</strong>
            </div>

            <div class="lc-resumo-acoes">
              <div class="lc-menu-wrap">
                <button class="lc-menu-btn" type="button" aria-label="Mais ações" :aria-expanded="menuCompras" @click="menuCompras = !menuCompras">
                  <i class="fas fa-ellipsis"></i>
                </button>
                <div v-if="menuCompras" class="lc-menu-fundo" @click="menuCompras = false"></div>
                <div v-if="menuCompras" class="lc-menu" role="menu">
                  <button type="button" role="menuitem" @click="menuCompras = false; atualizarSugestoes()">
                    <i class="fas fa-rotate"></i> Atualizar sugestões
                  </button>
                  <button type="button" role="menuitem" :disabled="!nChecked" @click="menuCompras = false; limparComprados()">
                    <i class="fas fa-broom"></i> Limpar comprados{{ nChecked ? ` (${nChecked})` : '' }}
                  </button>
                  <button type="button" role="menuitem" :disabled="!nChecked" @click="menuCompras = false; desmarcarTodos()">
                    <i class="fas fa-rotate-left"></i> Desmarcar todos
                  </button>
                </div>
              </div>
              <button class="btn-add-fab" type="button" @click="mostrarSeletorItem = true" title="Adicionar item" aria-label="Adicionar item">
                <i class="fas fa-plus"></i>
              </button>
            </div>
          </div>

          <div v-if="listaCompras.length" class="lc-progresso" role="progressbar" aria-label="Itens comprados"
            :aria-valuenow="nChecked" aria-valuemin="0" :aria-valuemax="listaCompras.length">
            <span class="lc-progresso-fill" :style="{ width: Math.round(nChecked / listaCompras.length * 100) + '%' }"></span>
          </div>

          <div class="lc-resumo-pe">
            <span v-if="listaCompras.length" class="lc-contador">{{ nChecked }} de {{ listaCompras.length }} comprados</span>
            <span v-else></span>
            <div class="proj-badge" title="Ajusta na hora a quantidade dos itens ainda não marcados — o que você já comprou ou adicionou à mão não muda">
              <i class="fas fa-calendar-check"></i>
              <div class="proj-body">
                <span class="proj-label">Previsão</span>
                <div class="proj-trigger">
                  <strong>{{ semanasProjecao === 4 ? '1 mês' : semanasProjecao + ' sem' }}</strong>
                  <i class="fas fa-chevron-down"></i>
                  <select v-model="semanasProjecao" class="proj-hidden-select" aria-label="Período da previsão">
                    <option :value="1">1 semana</option>
                    <option :value="2">2 semanas</option>
                    <option :value="4">1 mês (4 sem)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </section>

        <p v-if="mesesUsados < 2" class="lc-dica">
          Poucos dados ainda: registre mais produções para melhorar a previsão.
        </p>

        <div v-if="snapshotAntesSugestao" class="lc-desfazer">
          <i class="fas fa-clock-rotate-left"></i>
          <span>Sugestões atualizadas.</span>
          <button @click="desfazerAtualizacao">Desfazer</button>
        </div>

        <div v-if="!listaCompras.length" class="lc-vazio">
          <i class="fas fa-basket-shopping" aria-hidden="true"></i>
          <p>Lista vazia. Adicione um item ou puxe sugestões da sua produção recente.</p>
          <div class="lc-vazio-acoes">
            <button type="button" class="lc-vazio-btn lc-vazio-btn--pri" @click="mostrarSeletorItem = true"><i class="fas fa-plus"></i> Adicionar item</button>
            <button type="button" class="lc-vazio-btn" @click="atualizarSugestoes()"><i class="fas fa-rotate"></i> Atualizar sugestões</button>
          </div>
        </div>

        <!-- Lista com menu de ações (⋯) -->
        <div v-else class="lc-lista">
          <SwipeRow
            v-for="item in listaCompras"
            :key="item.id"
            :rowId="item.id"
            :titulo="item.nome"
          >
            <!-- Conteúdo principal -->
            <div
              class="lc-item" :class="{ 'lc-checked': item.checked, 'lc-item--critico': item.origem === 'critico' }"
              @click="toggleItemComprado(item)"
              @touchstart.passive="lpStart($event, item)"
              @touchend="lpCancel"
              @touchmove.passive="lpCancel"
              @contextmenu="abrirPrecoComMouse($event, item)"
              title="Botão direito do mouse (ou segurar o dedo) para ajustar o preço"
            >
              <i :class="item.checked ? 'fas fa-circle-check lc-ico-on' : 'far fa-circle lc-ico-off'"></i>

              <div class="lc-item-body">
                <div class="lc-nome-row">
                  <span class="lc-nome" :class="{ riscado: item.checked }">{{ item.nome }}</span>
                  <span v-if="item.origem === 'critico'" class="lc-tag lc-tag-critico" title="Estoque baixo"><i class="fas fa-circle-exclamation"></i></span>
                  <span v-else-if="item.origem === 'manual'" class="lc-tag lc-tag-manual" title="Adicionado manualmente"><i class="fas fa-hand"></i></span>
                </div>
                <span v-if="item.origem === 'auto'" class="lc-sub">sugestão · {{ fmtQ(item.mediaMensal, item.unidade) }}/mês</span>
                <span v-else-if="item.origem === 'critico'" class="lc-sub">estoque baixo · atual {{ fmtQ(item.estoqueAtual, item.unidade) }}</span>
                <span v-else class="lc-sub">adicionado manualmente</span>
              </div>

              <!-- Direita: stepper + custo -->
              <div class="lc-right" @click.stop @touchstart.stop @touchend.stop>
                <template v-if="itemCompraPorValor(item)">
                  <div class="lc-stepper">
                    <button class="lc-step-btn" @click="ajustarValorCompra(item, -5)" :disabled="item.custoEstimado <= 5"><i class="fas fa-minus"></i></button>
                    <span class="lc-step-val">
                      {{ R$(item.custoEstimado) }}
                      <small>peça assim</small>
                    </span>
                    <button class="lc-step-btn" @click="ajustarValorCompra(item, +5)"><i class="fas fa-plus"></i></button>
                  </div>
                </template>
                <template v-else>
                  <div class="lc-stepper">
                    <button class="lc-step-btn" @click="ajustarEmbalagens(item, -1)" :disabled="item.embalagensFinal <= 1"><i class="fas fa-minus"></i></button>
                    <span class="lc-step-val">
                      {{ item.embalagensFinal > 0 ? item.embalagensFinal : 1 }}
                      <small>{{ item.embalagensFinal === 1 ? item.nomeEmb : item.nomeEmbPlural }}</small>
                    </span>
                    <button class="lc-step-btn" @click="ajustarEmbalagens(item, +1)"><i class="fas fa-plus"></i></button>
                  </div>
                  <span v-if="item.custoEstimado > 0" class="lc-custo-label">{{ R$(item.custoEstimado) }}</span>
                </template>
              </div>
            </div>

            <!-- Ações da folha (⋯) -->
            <template #actions>
              <button v-if="item.origem === 'auto'" class="sw-btn sw-btn-ignore" @click.stop="ignorarSugestao(item)">
                <i class="fas fa-eye-slash"></i>
                <span>Ocultar</span>
              </button>
              <button class="sw-btn sw-btn-remove" @click.stop="removerItemDaLista(item)">
                <i class="fas fa-trash-alt"></i>
                <span>Remover</span>
              </button>
            </template>
          </SwipeRow>
        </div>


        <!-- Modal: adicionar item manualmente -->
        <Teleport to="body">
        <div v-if="mostrarSeletorItem" class="bottom-sheet-overlay" @click.self="mostrarSeletorItem = false">
          <div class="lc-modal">
            <div class="lc-modal-hdr">
              <span class="lc-modal-titulo"><i class="fas fa-plus"></i> Adicionar item</span>
              <button class="lc-modal-close" type="button" aria-label="Fechar" @click="mostrarSeletorItem = false"><i class="fas fa-xmark"></i></button>
            </div>
            <div class="lc-modal-body">
              <div class="seletor-busca">
                <i class="fas fa-search"></i>
                <input v-model="buscaSeletorItem" type="text" placeholder="Buscar insumo..." />
              </div>
              <div class="seletor-lista">
                <button v-for="p in produtosParaSeletor" :key="p.uuid" class="seletor-item" @click="adicionarItemNaLista(p)">
                  <span>{{ p.nome }}</span>
                  <i class="fas fa-plus"></i>
                </button>
                <p v-if="!produtosParaSeletor.length" class="hint seletor-vazio">Nenhum insumo encontrado.</p>
              </div>
            </div>
          </div>
        </div>
        </Teleport>
        <ModalCompra
          :modal-preco="modalPreco"
          :fechar-modal-preco="fecharModalPreco"
          :on-preco-emb-input="onPrecoEmbInput"
          :on-frac-valor-input="onFracValorInput"
          :bloquear-letras="bloquearLetras"
          :calc-fracionado="calcFracionado"
          :confirmar-preco-emb="confirmarPrecoEmb"
          :confirmar-preco-frac="confirmarPrecoFrac"
          v-model:modo-preco="modoPreco"
          v-model:preco-emb-input="precoEmbInput"
          v-model:preco-emb-calculado="precoEmbCalculado"
          v-model:frac-valor="fracValor"
          v-model:frac-qtd="fracQtd"
          v-model:frac-resultado="fracResultado"
          v-model:qtd-entrada-input="qtdEntradaInput"
        />

        <!-- Modal historico de precos -->
        <Teleport to="body">
        <div v-if="modalHistorico" class="bottom-sheet-overlay" @click.self="modalHistorico = null">
          <div class="lc-modal">
            <div class="lc-modal-hdr">
              <span class="lc-modal-titulo"><i class="fas fa-chart-line"></i> {{ modalHistorico.nome }}</span>
              <button class="lc-modal-close" type="button" aria-label="Fechar" @click="modalHistorico = null"><i class="fas fa-xmark"></i></button>
            </div>
            <div class="lc-modal-body">
              <div v-if="loadingHistorico" class="loading-box"><div class="spinner spinner-sm"></div></div>
              <template v-else-if="historicoPrecos.length === 0">
                <div class="lc-hist-empty">
                  <i class="fas fa-clock-rotate-left"></i>
                  <p>Nenhum registro ainda.<br>Edite o preço na lista de compras para começar a rastrear.</p>
                </div>
              </template>
              <template v-else>
                <!-- Resumo -->
                <div class="lc-hist-resumo">
                  <div class="lc-hist-kpi">
                    <span class="lc-hist-kpi-lbl">Atual</span>
                    <span class="lc-hist-kpi-val">{{ fmtPrecoBase(pbHist(historicoPrecos[historicoPrecos.length-1]), modalHistorico.unidade) }}</span>
                  </div>
                  <div class="lc-hist-kpi" v-if="historicoPrecos.length > 1">
                    <span class="lc-hist-kpi-lbl">Variação</span>
                    <span class="lc-hist-kpi-val" :class="variacaoPreco >= 0 ? 'c-red' : 'c-green'">
                      {{ variacaoPreco >= 0 ? '+' : '' }}{{ variacaoPreco.toFixed(1) }}%
                    </span>
                  </div>
                  <div class="lc-hist-kpi" v-if="historicoPrecos.length > 1">
                    <span class="lc-hist-kpi-lbl">Mínimo</span>
                    <span class="lc-hist-kpi-val">{{ fmtPrecoBase(Math.min(...historicoPrecos.map(pbHist)), modalHistorico.unidade) }}</span>
                  </div>
                  <div class="lc-hist-kpi" v-if="historicoPrecos.length > 1">
                    <span class="lc-hist-kpi-lbl">Máximo</span>
                    <span class="lc-hist-kpi-val">{{ fmtPrecoBase(Math.max(...historicoPrecos.map(pbHist)), modalHistorico.unidade) }}</span>
                  </div>
                </div>
                <!-- Gráfico de barras simples SVG -->
                <div class="lc-hist-chart-wrap">
                  <svg class="lc-hist-svg" viewBox="0 0 300 90" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="var(--brown)" stop-opacity="0.9"/>
                        <stop offset="100%" stop-color="var(--brown)" stop-opacity="0.3"/>
                      </linearGradient>
                    </defs>
                    <template v-for="(h, idx) in historicoPrecos" :key="idx">
                      <rect
                        :x="idx * (300 / historicoPrecos.length) + 3"
                        :y="90 - (pbHist(h) / maxPrecoHist) * 75"
                        :width="(300 / historicoPrecos.length) - 6"
                        :height="(pbHist(h) / maxPrecoHist) * 75"
                        rx="3" fill="url(#barGrad)"
                      />
                      <text
                        v-if="historicoPrecos.length <= 8 || idx % 2 === 0"
                        :x="idx * (300 / historicoPrecos.length) + (300 / historicoPrecos.length) / 2"
                        y="88"
                        text-anchor="middle"
                        font-size="10"
                        fill="var(--muted)"
                      >{{ fmtDataCurta(h.data) }}</text>
                    </template>
                  </svg>
                </div>
                <!-- Tabela -->
                <div class="lc-hist-tabela">
                  <div v-for="(h, idx) in [...historicoPrecos].reverse()" :key="idx" class="lc-hist-row">
                    <span class="lc-hist-data">{{ fmtDataHist(h.data) }}</span>
                    <span class="lc-hist-qtd" v-if="h.quantidade_comprada">+{{ fmtQ(h.quantidade_comprada, modalHistorico.unidade) }}</span>
                    <span class="lc-hist-preco">{{ fmtPrecoBase(pbHist(h), modalHistorico.unidade) }}</span>
                    <span v-if="idx < historicoPrecos.length - 1" class="lc-hist-delta"
                      :class="pbHist(historicoPrecos[historicoPrecos.length-1-idx]) > pbHist(historicoPrecos[historicoPrecos.length-2-idx]) ? 'c-red' : 'c-green'">
                      {{ pbHist(historicoPrecos[historicoPrecos.length-1-idx]) > pbHist(historicoPrecos[historicoPrecos.length-2-idx]) ? '▲' : '▼' }}
                    </span>
                    <span v-else class="lc-hist-delta lc-hist-delta--vazio">·</span>
                    <span class="lc-hist-extra">
                      <template v-if="h.valor_pago > 0">Pago {{ R$(h.valor_pago) }}<template v-if="h.estoque_apos != null"> · </template></template>
                      <template v-if="h.estoque_apos != null">Estoque ficou {{ fmtQ(h.estoque_apos, modalHistorico.unidade) }}</template>
                    </span>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>
        </Teleport>

      </template>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useStore } from '../store.js'
import { configGet, configSet } from '../db.js'
import { R$, fmtQtd as fmtQ, getMesRef, normalizar, precoBaseHistorico, fmtPrecoBase } from '../utils.js'
import SwipeRow from '../components/SwipeRow.vue'
import { useSwipe } from '../composables/useSwipe.js'
import ModalCompra from '../components/ModalCompra.vue'
import PainelCabecalho from '../components/painel/PainelCabecalho.vue'
import PainelAtencao from '../components/painel/PainelAtencao.vue'
import PainelResumo from '../components/painel/PainelResumo.vue'
import PainelAcessoRapido from '../components/painel/PainelAcessoRapido.vue'
import PainelLinkCardapio from '../components/painel/PainelLinkCardapio.vue'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import CartaoHoje from '../components/CartaoHoje.vue'
import { montarItemLista, useModalCompra } from '../composables/useModalCompra.js'

const props = defineProps({ modulos: { type: Array, default: () => [] } })
const s = useStore()

// "O que tenho hoje": abre o Cardápio (dia a dia) já na tela de marcar o que há para vender.
// Ao fechar, o Cardápio devolve a pessoa para o Painel (ver TabCardapio › fecharHoje).
function abrirHoje() {
  try { sessionStorage.setItem('cb_admin_abrir_hoje', '1') } catch { /* sem storage: abre o Cardápio normal */ }
  s.setTab('cardapio')
}
const { openSwipeId } = useSwipe()
const aba = ref('painel')
// "Voltar" do Android na lista de compras leva de volta ao Painel (a lista deixou de ter seletor no topo).
useVoltarAndroid(computed(() => aba.value === 'lista'), () => { aba.value = 'painel' })
const menuCompras = ref(false)
onMounted(() => s.carregarProducoes(0))
// Carrega a lista de compras salva assim que o Painel abre, em segundo
// plano, sem trocar de aba — é o que faz o número aparecer no seletor sem
// precisar clicar em "Compras" antes.
onMounted(carregarListaSalva)
// Atalho "Compras" da gaveta Mais áreas: abre a lista direto (também quando o Painel ainda nem tinha sido aberto).
function consumirAtalho() {
  if (s.atalhoAba !== 'compras') return
  s.atalhoAba = null
  abrirLista()
}
onMounted(consumirAtalho)
watch(() => s.atalhoAba, consumirAtalho)
onMounted(carregarIgnorados)

// Lista de Compras
const IGNORED_KEY = 'lc_ignored_ids'          // cópia local (legado / acesso rápido)
const IGNORED_CFG = 'lista_compras_ignorados'  // vai pro banco e sincroniza entre aparelhos
const IGNORED_MIGRADO = 'lc_ignored_migrado'
const ignoredIds = ref(new Set(JSON.parse(localStorage.getItem(IGNORED_KEY) || '[]')))

/** Grava os itens "já comprados / não sugerir" no navegador E no banco do
 *  sistema (objeto {id: true}, que o merge entre aparelhos combina por item). */
function salvarIgnorados() {
  const ids = [...ignoredIds.value]
  try { localStorage.setItem(IGNORED_KEY, JSON.stringify(ids)) } catch { /* sem localStorage */ }
  const mapa = {}
  ids.forEach(id => { mapa[id] = true })
  configSet(IGNORED_CFG, mapa)
  s.agendarSync?.()
}

/** Traz do banco os itens já comprados em QUALQUER aparelho. Na primeira vez
 *  neste aparelho, junta o que já estava guardado só no navegador. */
async function carregarIgnorados() {
  const mapa = await configGet(IGNORED_CFG, null)
  const doBanco = mapa && typeof mapa === 'object' ? Object.keys(mapa) : []
  const jaMigrou = localStorage.getItem(IGNORED_MIGRADO) === '1'
  if (!jaMigrou) {
    const juntos = new Set([...doBanco, ...ignoredIds.value])
    ignoredIds.value = juntos
    localStorage.setItem(IGNORED_MIGRADO, '1')
    if (juntos.size) salvarIgnorados()
    return
  }
  // Depois da migração o banco é a fonte da verdade (inclui o que outro aparelho liberou)
  ignoredIds.value = new Set(doBanco)
  try { localStorage.setItem(IGNORED_KEY, JSON.stringify(doBanco)) } catch { /* ok */ }
}

function ignorarSugestao(item) {
  openSwipeId.value = null
  ignoredIds.value.add(item.id)
  salvarIgnorados()
  listaCompras.value = listaCompras.value.filter(i => i.id !== item.id)
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  snapshotAntesSugestao.value = null
  persistirLista()
  s.notify(`"${item.nome}" não será mais sugerido`)
}

const loadingLista = ref(false)
const listaCompras = ref([])
const semanasProjecao = ref(2) // Default para 2 semanas, conforme sua estratégia
const mesesUsados = ref(0)
const totalEstimado = ref(0)
const nChecked = computed(() => listaCompras.value.filter(i => i.checked).length)
const totalSelecionado = computed(() => listaCompras.value.filter(i => i.checked).reduce((acc, i) => acc + i.custoEstimado, 0))

// ── Adicionar item manual / crítico à lista ───────────────────
const mostrarSeletorItem = ref(false)
const buscaSeletorItem = ref('')

const produtosParaSeletor = computed(() => {
  const idsNaLista = new Set(listaCompras.value.map(i => i.id))
  const termo = normalizar(buscaSeletorItem.value)
  return s.produtos
    .filter(p => !idsNaLista.has(p.uuid))
    .filter(p => !termo || normalizar(p.nome).includes(termo))
    .sort((a, b) => a.nome.localeCompare(b.nome))
})

function adicionarItemNaLista(prod, origem = 'manual') {
  if (listaCompras.value.some(i => i.id === prod.uuid)) return
  const item = montarItemLista(prod, prod.fator_conversao || 1, origem, 0, s)
  listaCompras.value = [item, ...listaCompras.value]
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  mostrarSeletorItem.value = false
  buscaSeletorItem.value = ''
  snapshotAntesSugestao.value = null
  persistirLista()
}

function removerItemDaLista(item) {
  openSwipeId.value = null
  listaCompras.value = listaCompras.value.filter(i => i.id !== item.id)
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  snapshotAntesSugestao.value = null
  persistirLista()
}

// A Previsão ajusta na hora a quantidade/custo dos itens automáticos que
// ainda não foram marcados — sem tocar no que você já marcou ou adicionou
// à mão, e sem recarregar nada do banco (por isso não usa "Atualizar
// sugestões" aqui: aquele botão é só pra trazer ingredientes novos que
// ainda não estão na lista).
watch(semanasProjecao, () => {
  let mudou = false
  listaCompras.value = listaCompras.value.map(item => {
    if (item.origem !== 'auto' || item.checked || !item.mediaMensal) return item
    const prod = s.produtos.find(p => p.uuid === item.id)
    if (!prod) return item
    const qtdPorSemana = item.mediaMensal / 4.3
    const qtdSug = (qtdPorSemana * semanasProjecao.value) * 1.1
    // No modo estoque a quantidade é só o que falta; no modo lista o estoque é ignorado
    const emMaos = s.modoListaCompras === 'estoque' ? Math.max(0, Number(prod.estoque_atual || 0)) : 0
    const aComprar = qtdSug - emMaos
    if (aComprar <= 0) return item // o estoque já cobre: mantém o item como está
    mudou = true
    return montarItemLista(prod, aComprar, 'auto', item.mediaMensal, s)
  })
  if (mudou) {
    totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
    persistirLista()
  }
})

const {
  modalPreco,
  modoPreco,
  precoEmbInput,
  precoEmbCalculado,
  fracValor,
  fracQtd,
  fracResultado,
  qtdEntradaInput,
  abrirModalPreco,
  fecharModalPreco,
  onPrecoEmbInput,
  onFracValorInput,
  bloquearLetras,
  calcFracionado,
  confirmarPrecoEmb,
  confirmarPrecoFrac,
} = useModalCompra({
  onCompraConfirmada: ({ item }) => {
    listaCompras.value = listaCompras.value.filter(i => i.id !== item.id)
    totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
    ignoredIds.value.add(item.id)
    salvarIgnorados()
    snapshotAntesSugestao.value = null
    persistirLista()
  }
})

// ── Long press para abrir compra ─────────────────────────────
let _lpTimer = null

function abrirPrecoDoItem(item) {
  // Corrige na hora se o modo "compra por valor" do insumo mudou desde
  // que esse item entrou na lista (senão o modal abriria no modo errado).
  item.compraPorValor = itemCompraPorValor(item)
  persistirLista()
  abrirModalPreco(item)
}

let _ultimoToque = 0
function lpStart(e, item) {
  lpCancel()
  _ultimoToque = Date.now()
  _lpTimer = setTimeout(() => {
    _lpTimer = null
    abrirPrecoDoItem(item)
  }, 500)
}

// Desktop: botão direito faz o mesmo que o toque longo no celular. No
// Android, segurar o dedo também dispara "contextmenu" — por isso ignora se
// houve toque recente (o timer do toque longo já cuida desse caso).
function abrirPrecoComMouse(e, item) {
  if (Date.now() - _ultimoToque < 1500) return
  e.preventDefault()
  abrirPrecoDoItem(item)
}

function lpCancel() {
  if (_lpTimer) { clearTimeout(_lpTimer); _lpTimer = null }
}

async function abrirLista() {
  aba.value = 'lista'
  // Se nunca gerou nada ainda (lista salva vazia/inexistente), gera a
  // primeira sugestão automaticamente pra não abrir em branco.
  if (!listaCompras.value.length) await atualizarSugestoes()
}

/** Carrega a lista salva (rápido, sem recalcular sugestões) — usado no boot
 *  do Painel só pra alimentar o número do badge. */
/** Sempre confere no cadastro atual do insumo se ele é "por valor" — não
 *  confia só no que ficou gravado no item quando ele entrou na lista, pra
 *  que mudar o insumo depois (Estoque → editar) reflita na hora, mesmo pra
 *  quem já está salvo na lista. */
function itemCompraPorValor(item) {
  const prod = s.produtos.find(p => p.uuid === item.id)
  return prod ? !!prod.compra_por_valor : !!item.compraPorValor
}

function carregarListaSalva() {
  const salva = s.listaComprasSalva
  listaCompras.value = Array.isArray(salva) ? JSON.parse(JSON.stringify(salva)) : []
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
}

/** Persiste o estado atual da lista (chamado depois de qualquer alteração:
 *  marcar, remover, ajustar valor, etc). */
function persistirLista() {
  s.salvarListaComprasLocal(JSON.parse(JSON.stringify(listaCompras.value)))
}

function toggleItemComprado(item) {
  item.checked = !item.checked
  snapshotAntesSugestao.value = null
  persistirLista()
}

// Guarda como a lista estava um passo atrás de "Atualizar sugestões", pra
// dar pra desfazer. Some assim que você mexe em qualquer outra coisa na
// lista (marcar, remover, ajustar) — pra não arriscar desfazer edição por
// cima de edição sem querer.
const snapshotAntesSugestao = ref(null)

function desfazerAtualizacao() {
  if (!snapshotAntesSugestao.value) return
  listaCompras.value = snapshotAntesSugestao.value
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  persistirLista()
  snapshotAntesSugestao.value = null
  s.notify('Lista voltou ao que estava antes da atualização')
}

/** Recalcula as sugestões (com base na produção recente) e MESCLA na lista
 *  atual — sem apagar o que você já marcou ou ajustou. Isso é o que roda
 *  quando você clica em "Atualizar sugestões", e também na primeira vez que
 *  a lista é aberta (se ainda estiver vazia). */
async function atualizarSugestoes() {
  loadingLista.value = true
  const listaAntesDeAtualizar = JSON.parse(JSON.stringify(listaCompras.value))
  const modoEstoque = s.modoListaCompras === 'estoque'
  await carregarIgnorados() // pega o que foi comprado em outros aparelhos

  // Limpa ignoredIds: remove produtos deletados OU (só no modo estoque) cujo
  // estoque caiu novamente, para que reapareçam na lista. No modo lista quem
  // decide se o item some de vez é você, ao removê-lo — não tem estoque pra
  // "avisar" que acabou de novo.
  if (ignoredIds.value.size > 0) {
    let alterou = false
    for (const id of [...ignoredIds.value]) {
      const p = s.produtos.find(x => x.uuid === id)
      if (!p) { ignoredIds.value.delete(id); alterou = true; continue }
      if (!modoEstoque) continue
      const estoqueAtual = Number(p.estoque_atual || 0)
      const estoqueMinimo = Number(p.estoque_minimo || 0)
      // Libera se zerou ou se voltou abaixo/igual ao mínimo
      if (estoqueAtual <= 0 || (estoqueMinimo > 0 && estoqueAtual <= estoqueMinimo)) {
        ignoredIds.value.delete(id)
        alterou = true
      }
    }
    if (alterou) salvarIgnorados()
  }
  await s.carregarProducoes(0)
  const agora = new Date()
  const mesesAlvo = []
  for (let i = 1; i <= 3; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1)
    mesesAlvo.push(`${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`)
  }
  const prod3m = s.producoes.filter(p => mesesAlvo.includes(getMesRef(p.data_producao)))
  const mesesComDados = new Set(prod3m.map(p => getMesRef(p.data_producao)))
  mesesUsados.value = mesesComDados.size

  const mapMes = {}
  mesesComDados.forEach(m => { mapMes[m] = {} })
  prod3m.forEach(p => {
    const r = s.receitas.find(rec => rec.uuid === p.receita_id)
    if (!r) return
    const qtd = p.quantidade_produzida || p.quantidade || 0
    if (!qtd) return
    s.expandirIngredientes(r.ingredientes || [], qtd / (r.rendimento || 1), mapMes[getMesRef(p.data_producao)])
  })
  const mediaMap = {}
  Object.values(mapMes).forEach(mm => {
    Object.values(mm).forEach(ing => {
      if (!mediaMap[ing.id]) mediaMap[ing.id] = { ...ing, soma: 0 }
      mediaMap[ing.id].soma += ing.total
    })
  })

  // Itens que já estão na lista atual (salva) — pra não duplicar nem perder
  // o que já foi marcado/ajustado manualmente.
  const idsJaNaLista = new Set(listaCompras.value.map(i => i.id))

  const nM = mesesComDados.size || 1
  const listaAuto = Object.values(mediaMap).map(ing => {
    const mediaMensal = ing.soma / nM
    const qtdPorSemana = mediaMensal / 4.3
    const qtdSug = (qtdPorSemana * semanasProjecao.value) * 1.1
    const prod = s.produtos.find(p => p.uuid === ing.id)
    if (!prod) return null
    // Não sugere se já foi comprado/ignorado neste ciclo, nem se já está
    // na lista atual (evita sobrescrever o que você já ajustou)
    if (ignoredIds.value.has(prod.uuid)) return null
    if (idsJaNaLista.has(prod.uuid)) return null
    if (!modoEstoque) {
      // Modo lista (padrão): não depende de quantidade em mãos — mostra
      // sempre o que a produção recente consome, pra planejamento e custo.
      return montarItemLista(prod, qtdSug, 'auto', mediaMensal, s)
    }
    // Modo estoque: só sugere o que falta considerando o que já tem guardado
    const estoqueAtual = Number(prod.estoque_atual || 0)
    if (estoqueAtual <= 0) return montarItemLista(prod, qtdSug, 'auto', mediaMensal, s)
    if (estoqueAtual >= qtdSug) return null
    // Tem parte do necessário: sugere só o que FALTA, não a quantidade cheia
    return montarItemLista(prod, qtdSug - estoqueAtual, 'auto', mediaMensal, s)
  }).filter(Boolean)

  // Críticos: só existe no modo estoque (depende de estoque_atual/mínimo,
  // que no modo lista não é mantido em dia).
  const idsAuto = new Set(listaAuto.map(i => i.id))
  const criticos = !modoEstoque ? [] : s.produtos
    .filter(p => {
      if (idsJaNaLista.has(p.uuid)) return false
      const estoqueAtual = Number(p.estoque_atual || 0)
      const estoqueMinimo = Number(p.estoque_minimo || 0)
      const abaixoDoMinimo = estoqueMinimo > 0 && estoqueAtual <= estoqueMinimo
      const estouZerado  = estoqueAtual <= 0
      return (abaixoDoMinimo || estouZerado) &&
             !idsAuto.has(p.uuid) &&
             !ignoredIds.value.has(p.uuid)
    })
    .map(p => {
      const item = montarItemLista(p, p.estoque_minimo || 1, 'critico', 0, s)
      item.estoqueAtual = p.estoque_atual || 0
      item.estoqueMinimo = p.estoque_minimo || 0
      return item
    })

  // Mescla: mantém tudo que já estava salvo (marcado ou não) + acrescenta
  // as novas sugestões que ainda não estavam na lista.
  const lista = [...listaCompras.value, ...criticos, ...listaAuto]
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }))

  listaCompras.value = lista
  totalEstimado.value = lista.reduce((acc, i) => acc + i.custoEstimado, 0)
  loadingLista.value = false
  persistirLista()
  // Só oferece desfazer se a atualização realmente trouxe algo novo
  snapshotAntesSugestao.value = (criticos.length + listaAuto.length) > 0 ? listaAntesDeAtualizar : null
  s.notify('Sugestões atualizadas')
}

/** Remove da lista os itens já marcados como comprados — pra "fechar" a
 *  compra depois de voltar do mercado e começar a próxima do zero. */
function limparComprados() {
  const qtd = listaCompras.value.filter(i => i.checked).length
  if (!qtd) { s.notify('Nenhum item marcado ainda'); return }
  listaCompras.value = listaCompras.value.filter(i => !i.checked)
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  snapshotAntesSugestao.value = null
  persistirLista()
  s.notify(`${qtd} item(ns) comprado(s) removido(s) da lista`)
}

// Ajuste de quantidade de embalagens pelo stepper
function ajustarEmbalagens(item, delta) {
  const atual = item.embalagensFinal || item.embalagens || 1
  const novo = Math.max(1, atual + delta)
  item.embalagensFinal = novo
  // Recalcular custo com a nova quantidade
  if (item.custoPorEmbalagem > 0) {
    item.custoEstimado = novo * item.custoPorEmbalagem
  } else if (item.fatorConv > 0) {
    item.custoEstimado = (item.custoPorEmbalagem || 0) > 0
      ? novo * item.custoPorEmbalagem
      : item.custoEstimado * (novo / (item.embalagens || 1))
  }
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  snapshotAntesSugestao.value = null
  persistirLista()
}

// Ajuste pra itens "compra por valor" (ex.: "peça R$ 30 de banana passa") —
// aqui o que o usuário controla é o valor em reais, não a quantidade em
// gramas, então o stepper mexe direto no custoEstimado em passos de R$5.
function ajustarValorCompra(item, delta) {
  const novoValor = Math.max(5, Math.round((item.custoEstimado || 0) + delta))
  item.custoEstimado = novoValor
  totalEstimado.value = listaCompras.value.reduce((acc, i) => acc + i.custoEstimado, 0)
  snapshotAntesSugestao.value = null
  persistirLista()
}

// Histórico de preços
const modalHistorico = ref(null)
const historicoPrecos = ref([])
const loadingHistorico = ref(false)
// Preço por unidade-base (R$/g → exibido como R$/kg) — comparável entre compras
const pbHist = (h) => precoBaseHistorico(h, modalHistorico.value)
const variacaoPreco = computed(() => {
  if (historicoPrecos.value.length < 2) return 0
  const primeiro = pbHist(historicoPrecos.value[0])
  const ultimo = pbHist(historicoPrecos.value[historicoPrecos.value.length - 1])
  return primeiro > 0 ? ((ultimo - primeiro) / primeiro) * 100 : 0
})
const maxPrecoHist = computed(() =>
  Math.max(...historicoPrecos.value.map(pbHist), 0.000001)
)

async function abrirHistorico(item) {
  modalHistorico.value = item
  loadingHistorico.value = true
  historicoPrecos.value = []
  try {
    historicoPrecos.value = await s.historicoPrecoProduto(item.id)
  } finally {
    loadingHistorico.value = false
  }
}

function fmtDataHist(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })
}

function fmtDataCurta(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`
}

function desmarcarTodos() { listaCompras.value.forEach(i => { i.checked = false }) }
</script>

<style scoped>
.tab-painel {
  --pn-bg: #FAF7F5;     /* fundo off-white quente */
  --pn-choc: var(--ink);   /* textos e destaques */
  --pn-berry: var(--accent);  /* destaque secundário */
  display: flex; flex-direction: column; min-height: 100%; background: var(--pn-bg);
}
/* Título de seção dos blocos do Painel (os blocos são componentes filhos, por isso :deep) */
.tab-painel :deep(.pn-secao) { margin: 0; font: 400 1.1rem/1.2 var(--font-display); color: var(--pn-choc); font-synthesis: none; }

/* Título da tela: padrão único em main.css (.tab-title). */

/* ════════════ Painel › Resumo ════════════ */
.painel-content { padding: 0 0 110px; display: flex; flex-direction: column; }
.pn-corpo { display: flex; flex-direction: column; gap: 16px; padding: 12px 16px 0; }

/* ════════════ Painel › Compras ════════════ */
.lista-wrap { padding: 14px 16px 110px; display: flex; flex-direction: column; gap: 12px; }

/* Resumo do mercado: o ponto de destaque da tela */
.lc-resumo {
  display: flex; flex-direction: column; gap: 14px;
  padding: 18px 16px 14px;
  background: var(--brown-dark); color: var(--cream);
  border-radius: var(--r-xl); box-shadow: var(--shadow-md);
}
.lc-resumo-topo { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.lc-resumo-total { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.lc-resumo-lbl { font-size: .9rem; font-weight: 600; color: var(--brown-light); }
.lc-resumo-val {
  font: 400 2.1rem/1.1 var(--font-display); letter-spacing: -.01em; font-synthesis: none;
  font-variant-numeric: tabular-nums; color: var(--cream);
}
.lc-resumo-val--sel { color: var(--gold-light); }
.lc-resumo-val--vazio { font-size: 1.6rem; color: var(--brown-light); }
.lc-resumo-acoes { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

.lc-menu-wrap { position: relative; flex-shrink: 0; }
.lc-menu-btn {
  width: 44px; height: 44px; display: grid; place-items: center;
  border: 1px solid rgba(253, 247, 244, .28); border-radius: 50%;
  background: transparent; color: var(--cream); font-size: 1rem; cursor: pointer;
}
.lc-menu-btn:active { background: rgba(253, 247, 244, .12); }
.btn-add-fab {
  width: 44px; height: 44px; border-radius: 50%; border: none; flex-shrink: 0;
  background: var(--gold-light); color: var(--brown-dark);
  display: grid; place-items: center; font-size: 1rem; cursor: pointer;
  transition: transform var(--t), background var(--t);
}
.btn-add-fab:active { transform: scale(.94); background: var(--gold); }
.lc-menu-btn:focus-visible, .btn-add-fab:focus-visible, .lc-vazio-btn:focus-visible,
.lc-step-btn:focus-visible, .seletor-item:focus-visible { outline: 3px solid var(--gold-light); outline-offset: 2px; }

.lc-menu-fundo { position: fixed; inset: 0; z-index: 20; }
.lc-menu {
  position: absolute; right: 0; top: 52px; z-index: 21; min-width: 230px; padding: 6px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);
  box-shadow: var(--shadow-md);
}
.lc-menu button {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 0 12px;
  border: 0; border-radius: var(--r-sm); background: none; color: var(--brown-dark);
  font: 700 .9rem var(--font); text-align: left; cursor: pointer;
}
.lc-menu button:active:not(:disabled) { background: var(--cream); }
.lc-menu button:disabled { opacity: .45; cursor: default; }
.lc-menu i { width: 18px; color: var(--gold-dark); }

.lc-progresso { height: 8px; border-radius: var(--r-full); background: rgba(253, 247, 244, .16); overflow: hidden; }
.lc-progresso-fill { display: block; height: 100%; border-radius: inherit; background: var(--gold-light); transition: width .4s ease; }

.lc-resumo-pe { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.lc-contador { font-size: var(--fs-mini); font-weight: 700; color: var(--brown-light); }

/* Previsão (seletor com select invisível por cima) */
.proj-badge {
  display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 14px;
  background: rgba(253, 247, 244, .1); border: 1px solid rgba(253, 247, 244, .22);
  border-radius: var(--r-full); transition: background var(--t);
}
.proj-badge:active { background: rgba(253, 247, 244, .2); }
.proj-badge i:first-child { color: var(--gold-light); font-size: .95rem; }
.proj-body { display: flex; flex-direction: column; }
.proj-label { font-size: var(--fs-mini); font-weight: 600; color: var(--brown-light); line-height: 1.1; }
.proj-trigger { display: flex; align-items: center; gap: 6px; position: relative; }
.proj-trigger strong { font-size: .95rem; color: var(--cream); }
.proj-trigger .fa-chevron-down { font-size: .7rem; color: var(--brown-light); }
.proj-hidden-select { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }

.lc-dica { margin: 0 4px; font-size: var(--fs-mini); color: var(--muted); line-height: 1.45; }

.lc-desfazer {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 14px; background: var(--gold-bg); border: 1px solid #f3c9d5; border-radius: var(--r-md);
  font-size: .9rem; color: var(--brown-mid);
}
.lc-desfazer i { color: var(--gold-dark); flex-shrink: 0; }
.lc-desfazer span { flex: 1; }
.lc-desfazer button {
  min-height: 40px; padding: 0 8px; background: none; border: none; color: var(--brown-dark);
  font: 800 .9rem var(--font); text-decoration: underline; cursor: pointer; flex-shrink: 0;
}

/* Estado vazio: convite para agir */
.lc-vazio { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 36px 20px 24px; text-align: center; color: var(--muted); }
.lc-vazio > i { font-size: 2.2rem; color: var(--brown-light); }
.lc-vazio p { max-width: 30ch; font-size: .95rem; line-height: 1.5; }
.lc-vazio-acoes { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 4px; }
.lc-vazio-btn {
  display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 18px;
  border: 1.5px solid var(--border2); border-radius: var(--r-full); background: var(--surface);
  color: var(--brown-dark); font: 700 .9rem var(--font); cursor: pointer;
}
.lc-vazio-btn--pri { background: var(--brown-dark); border-color: var(--brown-dark); color: var(--cream); }
.lc-vazio-btn:focus-visible { outline-color: var(--gold-dark); }

/* ── Lista ── */
.lc-lista { display: flex; flex-direction: column; }
.lc-lista :deep(.swipe-wrap) { margin: 0 0 8px; border-radius: var(--r-lg); box-shadow: var(--shadow-sm); }

.lc-item {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 8px 12px 14px; min-height: 68px;
  background: var(--surface); cursor: pointer;
  border-left: 4px solid transparent;
  transition: background var(--t);
}
.lc-item:active { background: var(--gold-bg); }
.lc-item--critico { border-left-color: var(--red); }
.lc-checked { background: var(--cream); }
.lc-checked .lc-right { opacity: .6; }
.lc-ico-on { font-size: 1.5rem; color: var(--green); flex-shrink: 0; }
.lc-ico-off { font-size: 1.5rem; color: var(--border2); flex-shrink: 0; }

.lc-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.lc-nome-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.lc-nome {
  font-size: 1rem; font-weight: 700; line-height: 1.25; color: var(--brown-dark);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.lc-nome.riscado { text-decoration: line-through; color: var(--muted); }
.lc-sub {
  font-size: var(--fs-mini); line-height: 1.3; color: var(--muted);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.lc-item--critico .lc-sub { color: var(--red); font-weight: 600; }

/* Ícone de origem (sem texto: a linha de baixo já explica) */
.lc-tag { font-size: .85rem; flex-shrink: 0; line-height: 1; }
.lc-tag-critico { color: var(--red); }
.lc-tag-manual { color: var(--brown-light); }

/* Direita: stepper + custo */
.lc-right { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.lc-stepper {
  display: flex; align-items: center; gap: 2px; padding: 3px;
  background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md);
}
.lc-step-btn {
  width: 34px; height: 34px; border-radius: var(--r-sm); border: none; background: var(--surface);
  color: var(--brown); box-shadow: var(--shadow-sm); cursor: pointer;
  display: grid; place-items: center; font-size: .8rem;
}
.lc-step-btn:active { background: var(--brown); color: #fff; }
.lc-step-btn:disabled { opacity: .35; box-shadow: none; cursor: default; }
.lc-step-val {
  min-width: 54px; max-width: 76px; padding: 0 2px; text-align: center; line-height: 1.15;
  font-size: 1rem; font-weight: 800; font-family: var(--mono); color: var(--brown-dark);
}
.lc-step-val small {
  display: block; font-size: var(--fs-mini); font-weight: 500; color: var(--muted);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.lc-custo-label { font-size: .9rem; font-weight: 800; font-family: var(--mono); color: var(--green); text-align: right; }

/* Botões de swipe */
.sw-btn {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 4px; width: 72px; border: none; cursor: pointer; padding: 0;
  font-size: var(--fs-mini); font-weight: 700; color: #fff;
}
.sw-btn i { font-size: 1rem; }
.sw-btn-remove { background: var(--red); }
.sw-btn-ignore { background: var(--brown-mid); }
.sw-btn-remove:active { background: #9c1414; }
.sw-btn-ignore:active { background: var(--brown-dark); }

/* ── Sheets (adicionar item, histórico) ── */
.lc-modal {
  background: var(--surface); border-radius: 24px 24px 0 0; width: 100%; max-width: 520px;
  max-height: 82vh; overflow-y: auto; box-shadow: 0 -8px 40px rgba(63, 28, 30, .22);
}
.lc-modal-hdr {
  position: sticky; top: 0; z-index: 1; background: var(--surface);
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 18px 12px; border-bottom: 1px solid var(--border);
}
.lc-modal-titulo { font: 400 1.15rem/1.2 var(--font-display); color: var(--brown-dark); display: flex; align-items: center; gap: 10px; min-width: 0; }
.lc-modal-titulo i { color: var(--gold-dark); font-size: .95rem; }
.lc-modal-close {
  width: 44px; height: 44px; display: grid; place-items: center; flex-shrink: 0;
  background: var(--bg); border: none; border-radius: 50%; font-size: 1rem; color: var(--brown-mid); cursor: pointer;
}
.lc-modal-body { padding: 14px 18px 28px; display: flex; flex-direction: column; gap: 14px; }

.seletor-busca { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 14px; border: 1.5px solid var(--border2); border-radius: var(--r-lg); background: var(--bg); }
.seletor-busca:focus-within { border-color: var(--gold-dark); background: var(--surface); }
.seletor-busca i { color: var(--muted); font-size: .95rem; }
.seletor-busca input { border: none; outline: none; background: transparent; flex: 1; min-width: 0; font-size: 1rem; color: var(--text); }
.seletor-lista { display: flex; flex-direction: column; max-height: 50vh; overflow-y: auto; -webkit-overflow-scrolling: touch; }
.seletor-item {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  min-height: 52px; padding: 8px 4px; border: none; border-bottom: 1px solid var(--border);
  background: transparent; text-align: left; font: 600 1rem var(--font); color: var(--brown-dark); cursor: pointer;
}
.seletor-item:active { background: var(--gold-bg); }
.seletor-item i { color: var(--gold-dark); font-size: .9rem; flex-shrink: 0; }
.seletor-vazio { padding: 16px; }

/* Histórico de preços */
.lc-hist-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px 0; color: var(--muted); text-align: center; font-size: .95rem; }
.lc-hist-empty i { font-size: 2rem; opacity: .4; }
.lc-hist-resumo { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
.lc-hist-kpi { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px 12px; display: flex; flex-direction: column; gap: 2px; }
.lc-hist-kpi-lbl { font-size: var(--fs-mini); font-weight: 600; color: var(--muted); }
.lc-hist-kpi-val { font-size: 1.05rem; font-weight: 800; font-family: var(--mono); color: var(--brown-dark); }
.lc-hist-chart-wrap { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px; }
.lc-hist-svg { width: 100%; height: 110px; display: block; }
.lc-hist-tabela { display: flex; flex-direction: column; gap: 6px; }
.lc-hist-row { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 10px; padding: 10px 12px; background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md); }
.lc-hist-data { font-size: .9rem; color: var(--muted); flex: 1; }
.lc-hist-qtd { font-size: var(--fs-mini); color: var(--muted); }
.lc-hist-preco { font-size: 1rem; font-weight: 800; font-family: var(--mono); color: var(--brown-dark); }
.lc-hist-delta { font-size: .85rem; font-weight: 700; width: 16px; text-align: center; }
.lc-hist-delta--vazio { opacity: 0; }
.lc-hist-extra { flex-basis: 100%; font-size: var(--fs-mini); color: var(--muted); }

@media (prefers-reduced-motion: reduce) {
  .lc-progresso-fill, .btn-add-fab, .lc-item { transition: none; }
}
</style>