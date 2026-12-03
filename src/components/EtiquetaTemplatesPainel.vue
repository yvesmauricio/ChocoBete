<template>
  <div class="tm">
    <div class="tm-lista" role="radiogroup" :aria-label="`Template da etiqueta de ${usoNome}`">
      <!-- Padrão do sistema -->
      <div class="tm-card" :class="{ 'is-ativa': !atualId }">
        <button type="button" class="tm-main" role="radio" :aria-checked="!atualId" @click="escolher('')">
          <span class="tm-ico"><i class="fas fa-tag" aria-hidden="true"></i></span>
          <span class="tm-txt">
            <span class="tm-nome">Padrão do sistema</span>
            <span class="tm-desc">Sabor em destaque e contato embaixo. Segue o “Estilo” (fonte, cor, tamanho).</span>
            <span class="tm-tag tm-tag--sis">Já vem pronto</span>
          </span>
          <span class="tm-radio" aria-hidden="true"></span>
        </button>
        <div class="tm-acoes">
          <button type="button" class="btn btn-secondary btn-sm" @click="emit('estilo')"><i class="fas fa-palette"></i> Personalizar estilo</button>
        </div>
      </div>

      <!-- Templates da loja -->
      <div v-for="t in templates" :key="t.id" class="tm-card" :class="{ 'is-ativa': t.id === atualId }">
        <button type="button" class="tm-main" role="radio" :aria-checked="t.id === atualId" @click="escolher(t.id)">
          <span class="tm-ico"><i class="fas fa-object-group" aria-hidden="true"></i></span>
          <span class="tm-txt">
            <span class="tm-nome">{{ t.nome }}</span>
            <span class="tm-desc">{{ descreverTemplate(t) }}</span>
            <span class="tm-tag">Da sua loja</span>
          </span>
          <span class="tm-radio" aria-hidden="true"></span>
        </button>
        <div class="tm-acoes">
          <button type="button" class="btn btn-secondary btn-sm" @click="emit('editar', t)"><i class="fas fa-pen"></i> Editar</button>
          <button type="button" class="btn btn-secondary btn-sm" @click="copiar(t)"><i class="far fa-clone"></i> Duplicar</button>
          <button type="button" class="btn btn-secondary btn-sm tm-apagar" @click="apagar(t)"><i class="fas fa-trash"></i> Apagar</button>
        </div>
      </div>
    </div>

    <div class="tm-prontos">
      <span class="label">Criar a partir de um modelo pronto</span>
      <p class="hint">Já vem montado para o tamanho da folha em uso; depois você ajusta no editor.</p>
      <div class="tm-prontos-grade">
        <button v-for="t in prontos" :key="t.id" type="button" class="tm-pronto" :class="{ 'tm-pronto--rec': t.id === uso }" @click="emit('preset', t.id)">
          <i :class="t.icone" aria-hidden="true"></i>
          <span class="tm-pronto-nome">{{ t.nome }}<span v-if="t.id === uso" class="tm-rec">Recomendado</span></span>
          <span class="tm-pronto-desc">{{ t.descricao }}</span>
        </button>
      </div>
    </div>

    <div class="tm-novos">
      <button type="button" class="btn btn-primary" @click="emit('editar', null)">
        <i class="fas fa-plus"></i> Novo template em branco
      </button>
      <button type="button" class="btn btn-secondary" @click="emit('novo-pilha')">
        <i class="fas fa-layer-group"></i> Novo em pilha (a partir do padrão)
      </button>
    </div>
    <p class="hint tm-dica">
      <strong>Livre:</strong> você posiciona cada bloco onde quiser (logo, QR, textos, linhas).
      <strong>Pilha:</strong> textos um embaixo do outro, centralizados, que encolhem juntos.
    </p>

    <div class="tm-producao fg">
      <label class="label" for="tm-prod">Etiqueta da produção (tela Produzir)</label>
      <select id="tm-prod" class="input" :value="idProducao" @change="escolherProducao($event.target.value)">
        <option value="">Padrão do sistema: sabor e quantidade</option>
        <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.nome }}</option>
      </select>
      <p class="hint">Cada tipo de etiqueta guarda o seu template; este é o das etiquetas de controle da produção.</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useStore } from '../store.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import {
  templatesPersonalizados, patchEscolherTemplate, patchRemoverTemplate, patchSalvarTemplate, descreverTemplate, idDoUso
} from '../composables/etiquetasTemplate.js'
import { TIPOS_ETIQUETA } from '../composables/etiquetasPresets.js'

// Seleção do template (e criação/edição) dentro do passo "Modelo" da tela de Etiquetas.
const props = defineProps({
  atualId: { type: String, default: '' },
  uso: { type: String, default: 'produto' },      // tipo de etiqueta que está sendo configurado
  usoNome: { type: String, default: 'Produto' }
})
const emit = defineEmits(['editar', 'novo-pilha', 'preset', 'estilo'])

const s = useStore()
const confirmar = useAppConfirm()
const templates = computed(() => templatesPersonalizados(s.company))
// o modelo pronto do tipo em uso vai primeiro
const prontos = computed(() => [...TIPOS_ETIQUETA].sort((a, b) => (b.id === props.uso) - (a.id === props.uso)))

function escolher(id) {
  s.saveCompany(patchEscolherTemplate(id, props.uso, s.company))
}

const idProducao = computed(() => idDoUso(s.company, 'producao'))
function escolherProducao(id) {
  s.saveCompany(patchEscolherTemplate(id, 'producao', s.company))
  s.notify(id ? 'Template da produção definido.' : 'Produção volta para o padrão do sistema.')
}

function copiar(t) {
  const r = patchSalvarTemplate(s.company, { ...t, id: undefined, nome: `${t.nome} (cópia)`.slice(0, 60) }, props.uso)
  if (r.erro) { s.notify(r.erro, 'error'); return }
  s.saveCompany(r.patch)
  s.notify('Template duplicado e em uso.')
}

async function apagar(t) {
  const ok = await confirmar.ask(`Apagar o template “${t.nome}”?`, {
    title: 'Apagar template', icon: 'fas fa-trash', type: 'danger', confirmLabel: 'Apagar'
  })
  if (!ok) return
  s.saveCompany(patchRemoverTemplate(s.company, t.id))
  s.notify('Template apagado.')
}
</script>

<style scoped>
.tm { padding: 0; }
.tm-intro { margin: 0 0 10px; }
.tm-dica { margin: 12px 0 0; }
.tm-lista { display: flex; flex-direction: column; gap: 10px; }
.tm-card { border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; transition: border-color .15s, background .15s; }
.tm-card.is-ativa { border-color: var(--brown); background: var(--gold-bg); }
.tm-main { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border: none; background: transparent; text-align: left; cursor: pointer; min-height: 64px; }
.tm-ico { width: 40px; height: 40px; flex-shrink: 0; border-radius: var(--r-sm); background: var(--bg); display: flex; align-items: center; justify-content: center; color: var(--gold-dark); }
.tm-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tm-nome { font-size: .92rem; font-weight: 800; color: var(--brown-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tm-desc { font-size: .74rem; color: var(--muted); }
.tm-tag--sis { color: var(--brown-mid); background: var(--bg); border-color: var(--border2); }
.tm-rec { display: inline-block; margin-left: 6px; font-size: .58rem; font-weight: 800; color: var(--gold-dark); background: var(--gold-bg); border: 1px solid var(--gold-dark); border-radius: 999px; padding: 0 6px; vertical-align: middle; }
.tm-pronto--rec { border-color: var(--gold-dark); }
.tm-tag { align-self: flex-start; margin-top: 2px; font-size: .62rem; font-weight: 800; color: var(--gold-dark); background: var(--gold-bg); border: 1px solid var(--gold-dark); border-radius: 999px; padding: 1px 8px; }
.tm-radio { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); position: relative; }
.tm-card.is-ativa .tm-radio { border-color: var(--brown); }
.tm-card.is-ativa .tm-radio::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; background: var(--brown); }
.tm-acoes { display: flex; gap: 8px; padding: 0 12px 12px; flex-wrap: wrap; }
.tm-apagar { color: var(--red); }
.tm-prontos { margin-top: 18px; }
.tm-prontos-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.tm-pronto { text-align: left; display: flex; flex-direction: column; gap: 3px; padding: 12px; border: 1.5px solid var(--border2); border-radius: var(--r-md); background: var(--surface); cursor: pointer; min-height: 96px; color: var(--gold-dark); }
.tm-pronto:active { background: var(--gold-bg); }
.tm-pronto-nome { font-size: .86rem; font-weight: 800; color: var(--brown-dark); }
.tm-pronto-desc { font-size: .68rem; color: var(--muted); line-height: 1.3; }
.tm-producao { margin-top: 18px; }
.tm-novos { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
</style>
