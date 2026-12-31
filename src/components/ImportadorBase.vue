<template>
  <div class="importador-wrap">
    <section class="sheet-card">
      <div class="sheet-body">
        <div class="fg">
          <label class="label">Conta de destino</label>
          <select 
            :value="contaId" 
            @change="$emit('update:contaId', $event.target.value)" 
            class="input" 
            :disabled="loading"
          >
            <option value="">Selecione uma conta {{ bankLabel }}</option>
            <option v-for="conta in contas" :key="conta.id" :value="conta.id">
              {{ conta.nome }} · {{ conta.titular || 'Sem titular' }}
            </option>
          </select>
        </div>

        <label class="upload-card" :class="{ busy: loading, disabled: !contaId, [bankKey]: true }">
          <input
            class="file-input"
            type="file"
            :accept="accept"
            :disabled="loading || !contaId"
            @change="$emit('file-change', $event)"
          />
          <div class="upload-icon">
            <i class="fas" :class="loading ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'"></i>
          </div>
          <div class="upload-copy">
            <strong>{{ loading ? 'Processando...' : `Escolher arquivo ${acceptLabel}` }}</strong>
            <span>{{ contaId ? (fileName || `Extrato ${bankLabel}`) : 'Selecione a conta acima primeiro' }}</span>
          </div>
          <i class="fas fa-chevron-right upload-chevron"></i>
        </label>

      </div>
    </section>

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

        <button v-if="resultado.importadosCount > 0" class="btn-desfazer" @click="$emit('desfazer')">
          <i class="fas fa-rotate-left"></i> Desfazer esta importação
        </button>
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
  resultado: Object
})

defineEmits(['file-change', 'update:contaId', 'desfazer'])
</script>

<style scoped>
.importador-wrap { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
/* position:relative é essencial: sem ele o .file-input (absolute inset:0)
   se ancora no .shell e cobre a tela inteira, travando a rolagem da aba. */
.upload-card { display: flex; align-items: center; gap: 12px; padding: 14px; border: 1.5px dashed var(--border2); border-radius: var(--r-md); background: var(--cream); position: relative; cursor: pointer; }
.upload-icon { width: 42px; height: 42px; border-radius: var(--r-md); background: var(--surface); color: var(--muted); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.upload-card.itau .upload-icon { color: var(--blue); }
.upload-card.bb .upload-icon { background: #eaf1ff; color: var(--blue); }
.upload-copy { min-width: 0; display: flex; flex-direction: column; }
.upload-copy strong { font-size: var(--fs-md); color: var(--brown-dark); }
.upload-copy span { font-size: var(--fs-sm); color: var(--muted); }
.file-input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.upload-card.disabled { opacity: .55; cursor: not-allowed; }
.upload-card.disabled .file-input { cursor: not-allowed; }
.result-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.result-item { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-md); padding: 10px; }
.result-item span { display: block; font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; margin-bottom: 4px; }
.result-item strong { font-family: var(--mono); font-size: var(--fs-lg); }

/* ── Feedback de Sucesso ── */
.result-section { border-top: 3px solid var(--green); }
.success-banner { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; padding: 12px; background: var(--green-bg); border-radius: var(--r-md); }
.success-banner.warning { background: var(--orange-bg); border-color: var(--gold-light); }
.success-banner.warning .success-icon-circle { background: var(--orange-bg); color: var(--orange); border: 2px solid var(--gold-light); }
.success-banner.warning .success-text h4 { color: var(--brown-dark); }

.success-icon-circle { width: 44px; height: 44px; background: var(--green); color: var(--surface); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: var(--fs-3xl); flex-shrink: 0; box-shadow: 0 4px 12px rgba(22, 163, 74, 0.2); }
.success-text h4 { margin: 0; font-size: var(--fs-xl); color: var(--green); font-weight: 800; }
.success-text p { margin: 4px 0 0; font-size: var(--fs-sm); color: var(--muted); line-height: 1.4; }


.btn-desfazer {
  width: 100%;
  margin-top: 14px;
  padding: 11px;
  border: 1px solid var(--border2);
  border-radius: var(--r-md);
  background: var(--surface);
  color: var(--muted);
  font-size: var(--fs-sm);
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all var(--t);
}
.btn-desfazer:hover { background: var(--red-bg); color: var(--red); border-color: var(--red); }

/* Animação de Entrada */
.fade-in-enter-active { transition: all 0.4s var(--t-spring); }
.fade-in-enter-from { opacity: 0; transform: translateY(10px) scale(0.98); }
</style>