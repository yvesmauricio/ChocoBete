<template>
  <BaseModal :title="`Template · ${usoNome}`" @close="emit('close')">
    <div class="tm">
      <p class="hint tm-intro">
        O template diz o que sai em cada etiqueta: textos, logo, QR code, linhas… A etiqueta clássica
        (sabor e contato) continua disponível e segue o “Estilo da etiqueta”.
      </p>

      <div class="tm-lista" role="radiogroup" aria-label="Template da etiqueta">
        <div class="tm-card" :class="{ 'is-ativa': !atualId }">
          <button type="button" class="tm-main" role="radio" :aria-checked="!atualId" @click="escolher('')">
            <span class="tm-ico"><i class="fas fa-tag" aria-hidden="true"></i></span>
            <span class="tm-txt">
              <span class="tm-nome">Clássica: sabor e contato</span>
              <span class="tm-desc">O que o app sempre fez. Muda em “Estilo da etiqueta”.</span>
            </span>
            <span class="tm-radio" aria-hidden="true"></span>
          </button>
        </div>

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
        <span class="label">Começar de um modelo pronto</span>
        <p class="hint">Já vem montado para o tamanho da folha em uso; depois você ajusta no editor.</p>
        <div class="tm-prontos-grade">
          <button v-for="t in TIPOS_ETIQUETA" :key="t.id" type="button" class="tm-pronto" @click="emit('preset', t.id)">
            <i :class="t.icone" aria-hidden="true"></i>
            <span class="tm-pronto-nome">{{ t.nome }}</span>
            <span class="tm-pronto-desc">{{ t.descricao }}</span>
          </button>
        </div>
      </div>

      <div class="tm-novos">
        <button type="button" class="btn btn-primary" @click="emit('editar', null)">
          <i class="fas fa-plus"></i> Novo template livre
        </button>
        <button type="button" class="btn btn-secondary" @click="emit('novo-pilha')">
          <i class="fas fa-layer-group"></i> Novo em pilha (a partir da clássica)
        </button>
      </div>
      <div class="tm-producao fg">
        <label class="label" for="tm-prod">Etiqueta da produção (tela Produzir)</label>
        <select id="tm-prod" class="input" :value="idProducao" @change="escolherProducao($event.target.value)">
          <option value="">Clássica: sabor e quantidade</option>
          <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.nome }}</option>
        </select>
        <p class="hint">Cada tipo de etiqueta guarda o seu template. Aqui você escolhe o das etiquetas de controle da produção.</p>
      </div>
      <p class="hint tm-dica">
        <strong>Livre:</strong> você posiciona cada bloco onde quiser (logo, QR, textos, linhas).
        <strong>Pilha:</strong> textos um embaixo do outro, centralizados, que encolhem juntos.
      </p>
    </div>
  </BaseModal>
</template>

<script setup>
import { computed } from 'vue'
import BaseModal from './BaseModal.vue'
import { useStore } from '../store.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import {
  templatesPersonalizados, patchEscolherTemplate, patchRemoverTemplate, patchSalvarTemplate, descreverTemplate, idDoUso
} from '../composables/etiquetasTemplate.js'
import { TIPOS_ETIQUETA } from '../composables/etiquetasPresets.js'

const props = defineProps({
  atualId: { type: String, default: '' },
  uso: { type: String, default: 'produto' },      // tipo de etiqueta que está sendo configurado
  usoNome: { type: String, default: 'Produto' }
})
const emit = defineEmits(['close', 'editar', 'novo-pilha', 'preset'])

const s = useStore()
const confirmar = useAppConfirm()
const templates = computed(() => templatesPersonalizados(s.company))

function escolher(id) {
  s.saveCompany(patchEscolherTemplate(id, props.uso, s.company))
  emit('close')
}

const idProducao = computed(() => idDoUso(s.company, 'producao'))
function escolherProducao(id) {
  s.saveCompany(patchEscolherTemplate(id, 'producao', s.company))
  s.notify(id ? 'Template da produção definido.' : 'Produção volta para a etiqueta clássica.')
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
.tm { padding: 0 16px 24px; }
.tm-intro { margin: 4px 0 12px; }
.tm-dica { margin: 12px 0 0; }
.tm-lista { display: flex; flex-direction: column; gap: 10px; }
.tm-card { border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--surface); overflow: hidden; transition: border-color .15s, background .15s; }
.tm-card.is-ativa { border-color: var(--brown); background: var(--gold-bg); }
.tm-main { width: 100%; display: flex; align-items: center; gap: 12px; padding: 12px; border: none; background: transparent; text-align: left; cursor: pointer; min-height: 64px; }
.tm-ico { width: 40px; height: 40px; flex-shrink: 0; border-radius: var(--r-sm); background: var(--bg); display: flex; align-items: center; justify-content: center; color: var(--gold-dark); }
.tm-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.tm-nome { font-size: .92rem; font-weight: 800; color: var(--brown-dark); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tm-desc { font-size: .74rem; color: var(--muted); }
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
