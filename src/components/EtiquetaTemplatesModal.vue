<template>
  <BaseModal :title="`Modelos · ${usoNome}`" @close="emit('close')">
    <div class="tm">
      <p class="hint tm-intro">
        O modelo diz o que sai em cada etiqueta: textos, logo, QR code, linhas… Escolha um, edite ou crie o seu.
      </p>

      <div class="tm-lista" role="radiogroup" aria-label="Modelo da etiqueta">
        <div v-for="t in templates" :key="t.id" class="tm-card" :class="{ 'is-ativa': t.id === atualId }">
          <button type="button" class="tm-main" role="radio" :aria-checked="t.id === atualId" :aria-label="`Usar o modelo ${t.nome}`" @click="escolher(t.id)">
            <span class="tm-ico"><EtqMiniModelo :template="t" :folha="folha" /></span>
            <span class="tm-txt">
              <span class="tm-nome">{{ t.nome }}</span>
              <span class="tm-desc">{{ inicial(t) ? 'Nome e contato • modelo inicial' : descreverTemplate(t) }}</span>
              <span v-if="t.id === atualId" class="tm-tag">Em uso</span>
            </span>
          </button>
          <div class="tm-acoes">
            <button type="button" class="btn btn-secondary btn-sm tm-editar" @click="emit('editar', t)">Editar</button>
            <button v-if="!inicial(t)" type="button" class="tm-mais" :aria-label="`Mais ações do modelo ${t.nome}`" aria-haspopup="dialog" @click="menuAlvo = t">
              <i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>

      <div class="tm-prontos">
        <span class="label">Começar de um modelo pronto</span>
        <p class="hint">Já vem montado para o tamanho da folha em uso; depois você ajusta no editor.</p>
        <div class="tm-prontos-grade">
          <button v-for="t in TIPOS_PRESET" :key="t.id" type="button" class="tm-pronto" @click="emit('preset', t.id)">
            <i :class="t.icone" aria-hidden="true"></i>
            <span class="tm-pronto-nome">{{ t.nome }}</span>
            <span class="tm-pronto-desc">{{ t.descricao }}</span>
          </button>
        </div>
      </div>

      <div class="tm-novos">
        <button type="button" class="btn btn-primary" @click="emit('editar', null)">
          <i class="fas fa-plus"></i> Novo modelo
        </button>
      </div>
      <div class="tm-producao fg">
        <label class="label" for="tm-prod">Etiqueta da produção (tela Produzir)</label>
        <select id="tm-prod" class="input" :value="idProducao" @change="escolherProducao($event.target.value)">
          <option value="">Modelo inicial: sabor e quantidade</option>
          <option v-for="t in proprios" :key="t.id" :value="t.id">{{ t.nome }}</option>
        </select>
        <p class="hint">Cada tipo de etiqueta guarda o seu modelo. Aqui você escolhe o das etiquetas de controle da produção.</p>
      </div>
    </div>

    <MenuAcoes
      :aberto="!!menuAlvo" :titulo="menuAlvo?.nome || ''" :subtitulo="menuAlvo ? descreverTemplate(menuAlvo) : ''"
      :acoes="ACOES_MODELO" @fechar="menuAlvo = null" @escolher="escolherAcao"
    />
  </BaseModal>
</template>

<script setup>
import { computed, ref } from 'vue'
import BaseModal from './BaseModal.vue'
import MenuAcoes from './MenuAcoes.vue'
import EtqMiniModelo from './etiquetas/EtqMiniModelo.vue'
import { useStore } from '../store.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import {
  templatesPersonalizados, modelosDaLoja, ehModeloInicial, patchEscolherTemplate, patchRemoverTemplate, patchSalvarTemplate, descreverTemplate, idDoUso
} from '../composables/etiquetasTemplate.js'
import { TIPOS_PRESET } from '../composables/etiquetasPresets.js'

const props = defineProps({
  atualId: { type: String, default: '' },
  uso: { type: String, default: 'produto' },      // tipo de etiqueta que está sendo configurado
  usoNome: { type: String, default: 'Produto' },
  folha: { type: Object, default: null }          // folha em uso: dá a proporção dos mini-diagramas
})
const emit = defineEmits(['close', 'editar', 'preset'])

const s = useStore()
const confirmar = useAppConfirm()
const templates = computed(() => modelosDaLoja(s.company)) // os da loja; sem nenhum, o modelo inicial
const proprios = computed(() => templatesPersonalizados(s.company)) // só os salvos (a produção tem o seu modelo inicial à parte)
const inicial = (t) => ehModeloInicial(s.company, t)

function escolher(id) {
  s.saveCompany(patchEscolherTemplate(id, props.uso, s.company))
  emit('close')
}

// Menu "⋮" do modelo: Duplicar e Apagar
const menuAlvo = ref(null)
const ACOES_MODELO = [
  { id: 'duplicar', rotulo: 'Duplicar', icone: 'far fa-clone' },
  { id: 'apagar', rotulo: 'Apagar', icone: 'fas fa-trash', perigo: true },
]
function escolherAcao(id) {
  const t = menuAlvo.value
  menuAlvo.value = null
  if (!t) return
  if (id === 'duplicar') copiar(t)
  else if (id === 'apagar') apagar(t)
}

const idProducao = computed(() => idDoUso(s.company, 'producao'))
function escolherProducao(id) {
  s.saveCompany(patchEscolherTemplate(id, 'producao', s.company))
  s.notify(id ? 'Modelo da produção definido.' : 'Produção volta para o modelo inicial.')
}

function copiar(t) {
  const r = patchSalvarTemplate(s.company, { ...t, id: undefined, nome: `${t.nome} (cópia)`.slice(0, 60) }, props.uso)
  if (r.erro) { s.notify(r.erro, 'error'); return }
  s.saveCompany(r.patch)
  s.notify('Modelo duplicado e em uso.')
}

async function apagar(t) {
  const ok = await confirmar.ask(`Apagar o modelo “${t.nome}”?`, {
    title: 'Apagar modelo', icon: 'fas fa-trash', type: 'danger', confirmLabel: 'Apagar'
  })
  if (!ok) return
  s.saveCompany(patchRemoverTemplate(s.company, t.id))
  s.notify('Modelo apagado.')
}
</script>

<style scoped>
.tm { padding: 0 16px 24px; }
.tm-intro { margin: 4px 0 10px; }
.tm-dica { margin: 12px 0 0; }
.tm-lista { display: flex; flex-direction: column; gap: 8px; }
.tm-card { display: flex; align-items: center; border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; transition: border-color var(--t), background var(--t); }
.tm-card.is-ativa { border-color: var(--ink); background: var(--accent-soft); }
.tm-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 8px 4px 8px 10px; border: none; background: transparent; text-align: left; cursor: pointer; min-height: 60px; }
.tm-ico { width: 52px; height: 40px; flex-shrink: 0; padding: 3px; border-radius: var(--r-s); background: var(--bg); display: flex; align-items: center; justify-content: center; }
.tm-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tm-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--ink); line-height: 1.2; overflow-wrap: break-word; }
.tm-desc { font-size: var(--fs-xs); line-height: 1.3; color: var(--muted); }
.tm-tag { align-self: flex-start; margin-top: 2px; font-size: var(--fs-2xs); font-weight: 800; color: var(--accent); background: var(--surface); border: 1px solid var(--rose-border); border-radius: var(--r-full); padding: 0 8px; }
.tm-acoes { flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding: 0 6px 0 0; }
.tm-editar { min-height: 40px; padding: 0 12px; }
.tm-mais { width: 40px; height: 40px; border: 0; border-radius: 50%; background: transparent; color: var(--ink); font-size: var(--fs-xl); cursor: pointer; }
.tm-mais:active { background: var(--accent-soft); }
.tm-mais:focus-visible, .tm-main:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; }
.tm-prontos { margin-top: 14px; }
.tm-prontos-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.tm-pronto { text-align: left; display: flex; flex-direction: column; gap: 3px; padding: 10px 12px; border: 1.5px solid var(--border2); border-radius: var(--r-md); background: var(--surface); cursor: pointer; min-height: 88px; color: var(--accent); }
.tm-pronto:active { background: var(--gold-bg); }
.tm-pronto-nome { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); }
.tm-pronto-desc { font-size: var(--fs-xs); color: var(--muted); line-height: 1.3; }
.tm-producao { margin-top: 18px; }
.tm-novos { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
</style>
