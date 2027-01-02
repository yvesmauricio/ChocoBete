<template>
  <div class="importador-wrap">
    <section class="importador-envio">
      <!-- Conta única já vem escolhida: mostra o destino sem pedir toque.
           Com mais de uma conta ativa do banco, a escolha continua aqui.
           Conta arquivada não aparece: ela sai do importar. -->
      <p v-if="contas?.length === 1" class="conta-unica">
        <span>Conta</span>
        <strong>{{ contas[0].nome }}<template v-if="contas[0].titular"> · {{ contas[0].titular }}</template></strong>
      </p>
      <div v-else class="fg">
        <label class="label">Conta de destino</label>
        <select
          :value="contaId"
          @change="$emit('update:contaId', $event.target.value)"
          class="input"
          :disabled="loading || !!previa"
        >
          <option value="">Selecione uma conta {{ bankLabel }}</option>
          <option v-for="conta in contas" :key="conta.id" :value="conta.id">
            {{ conta.nome }} · {{ conta.titular || 'Sem titular' }}
          </option>
        </select>
      </div>

      <label class="upload-card" :class="{ busy: loading, disabled: !contaId || !!previa }">
        <input
          class="file-input"
          type="file"
          :accept="accept"
          :disabled="loading || !contaId || !!previa"
          @change="$emit('file-change', $event)"
        />
        <span class="upload-icon" aria-hidden="true">
          <i class="fas" :class="loading ? 'fa-spinner fa-spin' : 'fa-arrow-up'"></i>
        </span>
        <strong>{{ loading ? 'Processando arquivo…' : `Escolher ${acceptLabel} do ${bankLabel}` }}</strong>
        <span class="upload-sub">{{ previa ? 'Confira a prévia abaixo para importar' : contaId ? (fileName || 'Toque para buscar o extrato') : 'Selecione a conta acima primeiro' }}</span>
      </label>
      <p class="upload-nota">Você confere antes de gravar. Repetido só entra se você marcar.</p>
    </section>

    <!-- Prévia: nada foi gravado ainda; repetido fora, salvo exceção marcada -->
    <Transition name="fade-in">
      <section v-if="previa" class="previa-section" aria-label="Prévia da importação">
        <div class="previa-cab">
          <i class="fas fa-eye" aria-hidden="true"></i>
          <div>
            <h4>Confira antes de importar</h4>
            <p>Nada foi gravado ainda. Repetidos ficam de fora, salvo os que você marcar como outra transação igual.</p>
          </div>
        </div>
        <dl class="previa-lista">
          <div><dt>Conta</dt><dd>{{ previa.contaNome }}<template v-if="previa.titular"> · {{ previa.titular }}</template></dd></div>
          <div><dt>Tipo / natureza</dt><dd>{{ previa.bancoLabel }} · {{ previa.naturezaLabel }}</dd></div>
          <div><dt>Lançamentos no arquivo</dt><dd>{{ previa.qtd }} ({{ previa.qtdEntradas }} {{ previa.qtdEntradas === 1 ? 'entrada' : 'entradas' }} · {{ previa.qtdSaidas }} {{ previa.qtdSaidas === 1 ? 'saída' : 'saídas' }})</dd></div>
          <div v-if="previa.periodoLabel"><dt>Período</dt><dd>{{ previa.periodoLabel }}</dd></div>
          <div><dt>Total de entradas</dt><dd class="c-green">{{ R$(previa.totalEntradas) }}</dd></div>
          <div><dt>Total de saídas</dt><dd class="c-red">{{ R$(previa.totalSaidas) }}</dd></div>
          <div class="previa-vai"><dt>Vai importar</dt><dd>{{ qtdImportar }} {{ qtdImportar === 1 ? 'lançamento' : 'lançamentos' }}</dd></div>
        </dl>

        <div v-for="grupo in gruposRepetidos" :key="grupo.id" class="repetidos-grupo">
          <button
            type="button"
            class="repetidos-toggle"
            :aria-expanded="gruposAbertos[grupo.id]"
            @click="gruposAbertos[grupo.id] = !gruposAbertos[grupo.id]"
          >
            <span>
              <strong>{{ grupo.titulo }}</strong>
              <small>{{ grupo.selecionados ? `${grupo.selecionados} marcado(s) para importar junto` : 'Toque para ver quais são' }}</small>
            </span>
            <i class="fas" :class="gruposAbertos[grupo.id] ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></i>
          </button>
          <div v-if="gruposAbertos[grupo.id]" class="repetidos-lista">
            <p class="repetidos-dica">Marque só se for uma transação diferente, por exemplo outro Pix igual no mesmo dia. O que não for marcado continua de fora.</p>
            <label
              v-for="item in grupo.itens"
              :key="item.chave"
              class="repetido-item"
              :class="{ selecionado: excecoesSelecionadas.includes(item.chave) }"
            >
              <input
                type="checkbox"
                :checked="excecoesSelecionadas.includes(item.chave)"
                :disabled="loading"
                @change="alternarExcecao(item.chave, $event.target.checked)"
              />
              <span class="repetido-txt">
                <strong>{{ item.descricao }}</strong>
                <small>{{ item.dataLabel }}<template v-if="item.tipoLancamento"> · {{ item.tipoLancamento }}</template></small>
                <small>{{ item.motivo }}</small>
                <small v-if="item.existenteConta || item.existenteCategoria">
                  No sistema<template v-if="item.existenteConta"> · {{ item.existenteConta }}</template><template v-if="item.existenteCategoria"> · {{ item.existenteCategoria }}</template>
                </small>
              </span>
              <strong class="repetido-valor" :class="item.valor < 0 ? 'c-red' : 'c-green'">{{ R$(item.valor) }}</strong>
            </label>
          </div>
        </div>

        <p class="previa-aviso"><i class="fas fa-circle-info" aria-hidden="true"></i> {{ previa.avisoNatureza }}</p>
        <div class="previa-acoes">
          <button type="button" class="btn btn-secondary" :disabled="loading" @click="$emit('cancelar-previa')">Cancelar</button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="loading || qtdImportar === 0"
            @click="$emit('confirmar-previa', [...excecoesSelecionadas])"
          >
            <i class="fas" :class="loading ? 'fa-spinner fa-spin' : 'fa-file-import'" aria-hidden="true"></i>
            {{ loading ? 'Importando…' : qtdImportar === 0 ? 'Nada novo' : `Importar ${qtdImportar} ${qtdImportar === 1 ? 'lançamento' : 'lançamentos'}` }}
          </button>
        </div>
      </section>
    </Transition>

    <Transition name="fade-in">
      <section v-if="resultado" class="result-section" aria-label="Resultado da importação">
        <div class="success-banner" :class="{ warning: resultado.importadosCount === 0 }">
          <div class="success-icon-circle">
            <i class="fas" :class="resultado.importadosCount > 0 ? 'fa-check' : 'fa-info'" aria-hidden="true"></i>
          </div>
          <div class="success-text">
            <h4>{{ resultado.importadosCount > 0 ? 'Importação concluída' : 'Nada novo para importar' }}</h4>
            <p v-if="resultado.importadosCount > 0">
              {{ resultado.importadosCount }} {{ resultado.importadosCount === 1 ? 'lançamento foi registrado' : 'lançamentos foram registrados' }}.
            </p>
            <p v-else>
              Os repetidos ficaram de fora. Se algum era outra transação igual, importe de novo e marque a exceção na prévia.
            </p>
            <p v-if="resultado.excecoesImportadas">
              {{ resultado.excecoesImportadas }} repetido(s) marcado(s) entrou(aram) como lançamento separado.
            </p>
            <p v-if="resultado.duplicados || resultado.gemeasNaoImportadas">
              {{ (resultado.duplicados || 0) + (resultado.gemeasNaoImportadas || 0) }} repetido(s) não marcado(s) ficou(aram) de fora.
            </p>
          </div>
        </div>

        <div class="result-grid">
          <div class="result-item"><span>Importados</span><strong class="c-green">{{ resultado.importadosCount }}</strong></div>
          <div class="result-item"><span>Já no sistema</span><strong>{{ resultado.duplicados }}</strong></div>
          <div v-if="resultado.gemeas" class="result-item"><span>Repetidos no arquivo</span><strong>{{ resultado.gemeas }}</strong></div>
          <div v-if="resultado.excecoesImportadas" class="result-item"><span>Exceções marcadas</span><strong>{{ resultado.excecoesImportadas }}</strong></div>
          <div class="result-item"><span>Receitas</span><strong class="c-green">{{ R$(resultado.receitasImportadas || 0) }}</strong></div>
          <div class="result-item"><span>Saídas</span><strong class="c-red">{{ R$(resultado.saidasImportadas || 0) }}</strong></div>
        </div>

        <button v-if="resultado.importadosCount > 0" type="button" class="btn btn-primary btn-classificar" @click="$emit('classificar-agora')">
          <i class="fas fa-tags" aria-hidden="true"></i> Classificar agora
        </button>
        <p v-if="resultado.importadosCount > 0" class="result-desfazer-nota">
          Errou a conta ou o arquivo? O botão para desfazer esta importação fica abaixo, mesmo se trocar de banco.
        </p>
      </section>
    </Transition>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { R$ } from '../utils.js'

const props = defineProps({
  bankLabel: String,
  accept: { type: String, default: '.csv' },
  acceptLabel: { type: String, default: 'CSV' },
  contas: Array,
  contaId: String,
  loading: Boolean,
  fileName: String,
  resultado: Object,
  previa: Object
})

defineEmits(['file-change', 'update:contaId', 'confirmar-previa', 'cancelar-previa', 'classificar-agora'])

const excecoesSelecionadas = ref([])
const gruposAbertos = reactive({ sistema: false, arquivo: false })

watch(() => props.previa, () => {
  excecoesSelecionadas.value = []
  gruposAbertos.sistema = false
  gruposAbertos.arquivo = false
})

const qtdImportar = computed(() =>
  (props.previa?.qtdNovos || 0) + excecoesSelecionadas.value.length)

const gruposRepetidos = computed(() => {
  if (!props.previa) return []
  return [
    {
      id: 'sistema',
      titulo: `${props.previa.qtdJaNoSistema} já no sistema`,
      itens: props.previa.jaNoSistema || []
    },
    {
      id: 'arquivo',
      titulo: `${props.previa.qtdRepetidosArquivo} repetidos neste arquivo`,
      itens: props.previa.repetidosArquivo || []
    }
  ]
    .filter(grupo => grupo.itens.length)
    .map(grupo => ({
      ...grupo,
      selecionados: grupo.itens.filter(item => excecoesSelecionadas.value.includes(item.chave)).length
    }))
})

function alternarExcecao(chave, marcada) {
  excecoesSelecionadas.value = marcada
    ? [...new Set([...excecoesSelecionadas.value, chave])]
    : excecoesSelecionadas.value.filter(c => c !== chave)
}
</script>

<style scoped>
.importador-wrap { display: flex; flex-direction: column; gap: 14px; }
.importador-envio { display: flex; flex-direction: column; gap: 12px; }
.conta-unica { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0; padding: 0 2px; font-size: var(--fs-md); color: var(--muted); }
.conta-unica span { font-size: var(--rotulo-tamanho); font-weight: var(--rotulo-peso); letter-spacing: var(--rotulo-espaco); text-transform: uppercase; }
.conta-unica strong { color: var(--ink); overflow-wrap: break-word; }

/* Upload da referência: área tracejada, ícone redondo e texto centrado.
   position:relative é essencial: sem ele o .file-input (absolute inset:0)
   se ancora no .shell e cobre a tela inteira, travando a rolagem da aba. */
.upload-card { display: flex; flex-direction: column; align-items: center; gap: 8px; min-height: 148px; padding: 24px 16px; border: 1.5px dashed var(--border2); border-radius: var(--r-md); background: var(--cream); color: var(--ink); text-align: center; position: relative; cursor: pointer; }
.upload-icon { width: 48px; height: 48px; border-radius: var(--r-full); background: var(--brown); color: var(--surface); display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: var(--fs-2xl); }
.upload-card > strong { font-size: var(--fs-lg); overflow-wrap: break-word; }
.upload-sub { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.file-input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.upload-card.disabled { opacity: .55; cursor: not-allowed; }
.upload-card.disabled .file-input { cursor: not-allowed; }
.upload-nota { margin: -4px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); text-align: center; }

/* Prévia e resultado são blocos dentro do cartão principal, sem cartão
   dentro de cartão. */
.previa-section, .result-section { padding: 14px; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--cream); }
.previa-cab { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.previa-cab > i { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-full); background: var(--surface); color: var(--accent); font-size: var(--fs-2xl); }
.previa-cab h4 { margin: 0; font-family: var(--titulo-secao-fonte); font-size: var(--titulo-secao-tamanho); font-weight: var(--titulo-secao-peso); color: var(--ink); }
.previa-cab p { margin: 3px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.previa-lista { display: flex; flex-direction: column; margin: 0; border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: var(--surface); }
.previa-lista > div { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 14px; padding: 10px 12px; border-top: 1px solid var(--border); }
.previa-lista > div:first-child { border-top: none; }
.previa-lista dt { flex: 1 1 120px; min-width: 0; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; color: var(--muted); overflow-wrap: break-word; }
.previa-lista dd { flex: 1 1 120px; min-width: 0; margin: 0; font-size: var(--fs-md); font-weight: 700; color: var(--brown-dark); text-align: right; overflow-wrap: break-word; }
.previa-lista .previa-vai { background: var(--green-bg); }
.previa-lista .previa-vai dd { color: var(--green); }
.previa-aviso { margin: 12px 0 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--surface); font-size: var(--fs-sm); line-height: 1.5; color: var(--brown-dark); }
.previa-acoes { display: grid; grid-template-columns: 1fr 1.6fr; gap: 8px; margin-top: 14px; }
.previa-acoes .btn { width: 100%; min-height: 52px; font-size: var(--fs-lg); }

/* Repetidos: resumo expansível e exceção marcada item a item. */
.repetidos-grupo { margin-top: 12px; border: 1px solid var(--border2); border-radius: var(--r-md); background: var(--surface); overflow: hidden; }
.repetidos-toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 56px; padding: 10px 12px; border: none; background: none; color: var(--ink); text-align: left; font-family: var(--font); cursor: pointer; }
.repetidos-toggle > span { flex: 1 1 150px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.repetidos-toggle strong { font-size: var(--fs-lg); overflow-wrap: break-word; }
.repetidos-toggle small { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.repetidos-toggle > i { flex-shrink: 0; color: var(--muted); font-size: var(--fs-sm); }
.repetidos-lista { display: flex; flex-direction: column; gap: 8px; padding: 0 12px 12px; }
.repetidos-dica { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.repetido-item { display: flex; align-items: flex-start; gap: 10px; min-height: 64px; padding: 12px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); cursor: pointer; }
.repetido-item.selecionado { border-color: var(--green-dim); background: var(--green-bg); }
.repetido-item input { width: 22px; height: 22px; margin: 1px 0 0; flex-shrink: 0; accent-color: var(--brown); }
.repetido-txt { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.repetido-txt strong { font-size: var(--fs-md); line-height: 1.4; color: var(--ink); overflow-wrap: break-word; }
.repetido-txt small { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.repetido-valor { flex: 0 1 auto; min-width: 0; font-size: var(--fs-md); text-align: right; overflow-wrap: break-word; }
.repetidos-toggle:focus-visible, .repetido-item input:focus-visible { outline: 3px solid var(--rose-border); outline-offset: 2px; }

/* Resultado */
.result-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.result-item { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px; min-width: 0; }
.result-item span { display: block; font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; margin-bottom: 4px; overflow-wrap: break-word; }
.result-item strong { font-family: var(--mono); font-size: var(--fs-lg); overflow-wrap: break-word; }
.success-banner { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px; padding: 12px; background: var(--green-bg); border-radius: var(--r-md); }
.success-banner.warning { background: var(--orange-bg); }
.success-banner.warning .success-icon-circle { background: var(--orange-bg); color: var(--orange); border: 2px solid var(--gold-light); }
.success-banner.warning .success-text h4 { color: var(--brown-dark); }
.success-icon-circle { width: 44px; height: 44px; background: var(--green); color: var(--surface); border-radius: var(--r-full); display: flex; align-items: center; justify-content: center; font-size: var(--fs-2xl); flex-shrink: 0; }
.success-text { flex: 1 1 150px; min-width: 0; }
.success-text h4 { margin: 0; font-size: var(--fs-xl); color: var(--green); font-weight: 800; overflow-wrap: break-word; }
.success-text p { margin: 4px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); overflow-wrap: break-word; }
.btn-classificar { width: 100%; min-height: 52px; margin-top: 14px; font-size: var(--fs-lg); }
.result-desfazer-nota { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); text-align: center; }

.fade-in-enter-active { transition: all .4s var(--t-spring); }
.fade-in-enter-from { opacity: 0; transform: translateY(10px) scale(.98); }
</style>
