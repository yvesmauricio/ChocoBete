<template>
  <div class="importador-wrap">
    <section class="importador-envio">
        <!-- Conta única já vem escolhida: mostra o destino sem pedir toque.
             Com mais de uma conta ativa do banco, a escolha continua aqui. -->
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

        <label class="upload-card" :class="{ busy: loading, disabled: !contaId || !!previa, [bankKey]: true }">
          <input
            class="file-input"
            type="file"
            :accept="accept"
            :disabled="loading || !contaId || !!previa"
            @change="$emit('file-change', $event)"
          />
          <div class="upload-icon">
            <i class="fas" :class="loading ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'"></i>
          </div>
          <div class="upload-copy">
            <strong>{{ loading ? 'Processando...' : `Escolher arquivo ${acceptLabel}` }}</strong>
            <span>{{ previa ? 'Confira a prévia abaixo para importar' : contaId ? (fileName || `Extrato ${bankLabel}`) : 'Selecione a conta acima primeiro' }}</span>
          </div>
          <i class="fas fa-chevron-right upload-chevron"></i>
        </label>
    </section>

    <!-- Prévia resumida: nada foi gravado ainda; só importa ao confirmar -->
    <Transition name="fade-in">
      <section v-if="previa" class="sheet-card previa-section" aria-label="Prévia da importação">
        <div class="sheet-body">
          <div class="previa-cab">
            <i class="fas fa-eye"></i>
            <div>
              <h4>Confira antes de importar</h4>
              <p>Nada foi gravado ainda. Repetidos são ignorados automaticamente.</p>
            </div>
          </div>
          <dl class="previa-lista">
            <div><dt>Conta</dt><dd>{{ previa.contaNome }}<template v-if="previa.titular"> · {{ previa.titular }}</template></dd></div>
            <div><dt>Tipo / natureza</dt><dd>{{ previa.bancoLabel }} · {{ previa.naturezaLabel }}</dd></div>
            <div><dt>Lançamentos no arquivo</dt><dd>{{ previa.qtd }} ({{ previa.qtdEntradas }} {{ previa.qtdEntradas === 1 ? 'entrada' : 'entradas' }} · {{ previa.qtdSaidas }} {{ previa.qtdSaidas === 1 ? 'saída' : 'saídas' }})</dd></div>
            <div v-if="previa.periodoLabel"><dt>Período</dt><dd>{{ previa.periodoLabel }}</dd></div>
            <div><dt>Total de entradas</dt><dd class="c-green">{{ R$(previa.totalEntradas) }}</dd></div>
            <div><dt>Total de saídas</dt><dd class="c-red">{{ R$(previa.totalSaidas) }}</dd></div>
          </dl>
          <p class="previa-aviso"><i class="fas fa-circle-info"></i> {{ previa.avisoNatureza }}</p>
          <div class="previa-acoes">
            <button type="button" class="btn btn-secondary" :disabled="loading" @click="$emit('cancelar-previa')">Cancelar</button>
            <button type="button" class="btn btn-primary" :disabled="loading" @click="$emit('confirmar-previa')">
              <i class="fas" :class="loading ? 'fa-spinner fa-spin' : 'fa-file-import'"></i>
              {{ loading ? 'Importando…' : `Importar ${previa.qtd} ${previa.qtd === 1 ? 'lançamento' : 'lançamentos'}` }}
            </button>
          </div>
        </div>
      </section>
    </Transition>

    <slot name="extra" />

    <Transition name="fade-in">
      <section v-if="resultado" class="sheet-card result-section">
        <div class="sheet-body">
          <div class="success-banner" :class="{ 'warning': resultado.importadosCount === 0 }">
            <div class="success-icon-circle">
              <i class="fas" :class="resultado.importadosCount > 0 ? 'fa-check' : 'fa-info'"></i>
            </div>
            <div class="success-text">
              <h4>{{ resultado.importadosCount > 0 ? 'Importação Concluída' : 'Nada para importar' }}</h4>
              <p v-if="resultado.importadosCount > 0">
                {{ resultado.importadosCount }} novos lançamentos foram registrados com sucesso.
              </p>
              <p v-else-if="resultado.gemeasNaoImportadas">
                Só entraram as primeiras de cada repetição — as {{ resultado.gemeasNaoImportadas }} possíveis gêmeas ficaram de fora, como você escolheu.
              </p>
              <p v-else>
                Todos os lançamentos deste arquivo já estavam registrados no sistema.
              </p>
              <p v-if="resultado.gemeasImportadas">
                Incluí as {{ resultado.gemeasImportadas }} possíveis gêmeas como lançamentos separados, como você confirmou.
              </p>
            </div>
          </div>

        <div class="result-grid">
          <div class="result-item"><span>Duplicadas</span><strong>{{ resultado.duplicados }}</strong></div>
          <div v-if="resultado.gemeas" class="result-item"><span>Possíveis gêmeas</span><strong>{{ resultado.gemeas }}</strong></div>
          <div class="result-item"><span>Importados</span><strong class="c-green">{{ resultado.importadosCount }}</strong></div>
          <div class="result-item"><span>Receitas</span><strong class="c-green">{{ R$(resultado.receitasImportadas || 0) }}</strong></div>
          <div class="result-item"><span>Saídas</span><strong class="c-red">{{ R$(resultado.saidasImportadas || 0) }}</strong></div>
        </div>

        <button v-if="resultado.importadosCount > 0" type="button" class="btn btn-primary btn-classificar" @click="$emit('classificar-agora')">
          <i class="fas fa-tags"></i> Classificar agora
        </button>
        <p v-if="resultado.importadosCount > 0" class="result-desfazer-nota">
          Errou a conta ou o arquivo? O botão para desfazer esta importação fica no topo da aba Importar, mesmo se trocar de banco.
        </p>
      </div>
    </section>
    </Transition>

    <slot name="footer" />
  </div>
</template>

<script setup>
import { R$ } from '../utils.js'

defineProps({
  bankKey: String,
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
</script>

<style scoped>
.importador-wrap { display: flex; flex-direction: column; gap: 14px; }
.importador-envio { display: flex; flex-direction: column; gap: 12px; }
.conta-unica { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0; font-size: var(--fs-md); color: var(--muted); }
.conta-unica span { font-size: var(--rotulo-tamanho); font-weight: var(--rotulo-peso); letter-spacing: var(--rotulo-espaco); text-transform: uppercase; }
.conta-unica strong { color: var(--ink); overflow-wrap: break-word; }
/* position:relative é essencial: sem ele o .file-input (absolute inset:0)
   se ancora no .shell e cobre a tela inteira, travando a rolagem da aba. */
.upload-card { display: flex; align-items: center; gap: 12px; min-height: 72px; padding: 16px; border: 1.5px dashed var(--border2); border-radius: var(--r-lg); background: var(--cream); position: relative; cursor: pointer; }
.upload-icon { width: 42px; height: 42px; border-radius: var(--r-md); background: var(--surface); color: var(--muted); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.upload-card.itau .upload-icon { color: var(--blue); }
.upload-card.bb .upload-icon { background: #eaf1ff; color: var(--blue); }
.upload-copy { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.upload-copy strong { font-size: var(--fs-lg); color: var(--ink); overflow-wrap: break-word; }
.upload-copy span { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.file-input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.upload-card.disabled { opacity: .55; cursor: not-allowed; }
.upload-card.disabled .file-input { cursor: not-allowed; }
.result-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.result-item { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px; }
.result-item span { display: block; font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; margin-bottom: 4px; }
.result-item strong { font-family: var(--mono); font-size: var(--fs-lg); }

/* ── Feedback de Sucesso ── */
.result-section { border-color: var(--green-dim); }
.success-banner { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; padding: 12px; background: var(--green-bg); border-radius: var(--r-md); }
.success-banner.warning { background: var(--orange-bg); border-color: var(--gold-light); }
.success-banner.warning .success-icon-circle { background: var(--orange-bg); color: var(--orange); border: 2px solid var(--gold-light); }
.success-banner.warning .success-text h4 { color: var(--brown-dark); }

.success-icon-circle { width: 44px; height: 44px; background: var(--green); color: var(--surface); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: var(--fs-3xl); flex-shrink: 0; box-shadow: 0 4px 12px rgba(22, 163, 74, 0.2); }
.success-text h4 { margin: 0; font-size: var(--fs-xl); color: var(--green); font-weight: 800; }
.success-text p { margin: 4px 0 0; font-size: var(--fs-sm); color: var(--muted); line-height: 1.4; }


.btn-classificar { width: 100%; min-height: 52px; margin-top: 14px; font-size: var(--fs-lg); }
.result-desfazer-nota { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); text-align: center; }

/* ── Prévia antes de gravar ── */
.previa-section { border-color: var(--rose-border); }
.previa-cab { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
.previa-cab > i { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--gold-bg); color: var(--gold-dark); font-size: var(--fs-2xl); }
.previa-cab h4 { margin: 0; font-family: var(--titulo-secao-fonte); font-size: var(--titulo-secao-tamanho); font-weight: var(--titulo-secao-peso); color: var(--ink); }
.previa-cab p { margin: 3px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.previa-lista { display: flex; flex-direction: column; margin: 0; border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; }
.previa-lista > div { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 10px 12px; background: var(--bg); border-top: 1px solid var(--border); }
.previa-lista > div:first-child { border-top: none; }
.previa-lista dt { flex-shrink: 0; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; color: var(--muted); }
.previa-lista dd { margin: 0; font-size: var(--fs-md); font-weight: 700; color: var(--brown-dark); text-align: right; overflow-wrap: break-word; }
.previa-aviso { margin: 12px 0 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--cream); font-size: var(--fs-sm); line-height: 1.5; color: var(--brown-dark); }
.previa-acoes { display: grid; grid-template-columns: 1fr 1.6fr; gap: 8px; margin-top: 14px; }
.previa-acoes .btn { width: 100%; min-height: 52px; font-size: var(--fs-lg); }

/* Animação de Entrada */
.fade-in-enter-active { transition: all 0.4s var(--t-spring); }
.fade-in-enter-from { opacity: 0; transform: translateY(10px) scale(0.98); }
</style>