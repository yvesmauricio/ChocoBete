<template>
  <BaseModal :title="item ? (item.nome || (item.tipo === 'forma' ? 'Nova forma' : 'Nova embalagem')) : 'Formas e Embalagens'" @close="voltar">
    <div>
      <!-- Lista (mesmo padrão das listas do sistema) -->
      <template v-if="!item">
        <div class="cf-topo">
          <div class="search-wrap">
            <i class="fas fa-search search-icon"></i>
            <input v-model="busca" class="search-input" type="search" placeholder="Buscar por código ou nome…" />
          </div>
          <div class="chips">
            <button v-for="a in ABAS" :key="a.id" type="button" class="chip" :class="{ active: aba === a.id }" @click="aba = a.id">{{ a.nome }} ({{ lista.filter(f => f.tipo === a.id).length }})</button>
          </div>
        </div>
        <div v-if="filtrados.length" class="sheet-card cf-cartao">
          <button v-for="f in filtrados" :key="f.id" type="button" class="list-row cf-linha" @click="abrirItem(f)">
            <img v-if="f.foto" :src="f.foto" alt="" class="cf-mini" />
            <span v-else class="recipe-icon badge-gold cf-mini"><i class="fas" :class="icone(f.tipo)"></i></span>
            <span class="row-info">
              <span class="row-name">{{ f.nome }}</span>
              <span v-if="f.codigo" class="row-sub">Código {{ f.codigo }}</span>
              <span v-if="resumo(f)" class="row-sub">{{ resumo(f) }}</span>
            </span>
            <i class="fas fa-chevron-right row-chevron"></i>
          </button>
        </div>
        <div v-else class="empty-mini">
          <i class="fas" :class="icone(aba)"></i>
          <span>{{ busca ? 'Nada encontrado.' : aba === 'forma' ? 'Cadastre sua primeira forma' : 'Cadastre sua primeira embalagem' }}</span>
        </div>
      </template>

      <!-- Consulta: cartões com respiro, um para a foto e outro para a ficha -->
      <div v-else-if="!editando" class="cf-detalhe">
        <div v-if="item.foto" class="sheet-card cf-foto"><img :src="item.foto" alt="" /></div>
        <div class="sheet-card cf-bloco">
          <div class="form-section-label"><i class="fas" :class="icone(item.tipo)"></i> Ficha técnica</div>
          <dl class="cf-ficha">
            <div v-if="item.codigo"><dt>Código de fábrica</dt><dd>{{ item.codigo }}</dd></div>
            <div v-for="l in ficha" :key="l.r"><dt>{{ l.r }}</dt><dd>{{ l.v }}</dd></div>
          </dl>
          <p v-if="!ficha.length && !item.codigo" class="hint">Ficha ainda sem informações.</p>
        </div>
      </div>

      <!-- Edição (mesmas seções do cadastro de receitas) -->
      <template v-else>
        <div class="form-section cf-sec">
          <div class="form-section-label"><i class="fas fa-tag"></i> Identificação</div>
          <label class="cf-foto cf-escolher">
            <input type="file" accept="image/*" hidden @change="escolherFoto" />
            <img v-if="item.foto" :src="item.foto" alt="" />
            <span v-else><i class="fas fa-image"></i> Escolher da galeria</span>
          </label>
          <label class="btn btn-secondary btn-sm mb-16">
              <input type="file" accept="image/*" capture="environment" hidden @change="escolherFoto" />
              <i class="fas fa-camera"></i> Tirar foto
            </label>
          <button v-if="item.foto" type="button" class="btn btn-secondary btn-sm mb-16" @click="fotoEmEdicao = item.foto"><i class="fas fa-crop-simple"></i> Recortar e ajustar</button>
          <label class="fg"><span class="label">Nome</span><input v-model="item.nome" class="input" :placeholder="item.tipo === 'forma' ? 'Ex.: Coração 3 partes' : 'Ex.: Caixa coração'" /></label>
          <label class="fg"><span class="label">Código de fábrica</span><input v-model="item.codigo" class="input" /></label>
          <label v-if="item.tipo === 'embalagem' && embalagens.length" class="fg">
            <span class="label">Item do estoque <span class="label-opt">(opcional)</span></span>
            <select v-model="item.produto_uuid" class="input">
              <option value="">Nenhum</option>
              <option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option>
            </select>
          </label>
        </div>
        <div v-for="g in blocos" :key="g.titulo" class="form-section cf-sec">
          <div class="form-section-label"><i class="fas" :class="g.titulo === 'Medidas' ? 'fa-ruler-combined' : 'fa-screwdriver-wrench'"></i> {{ g.titulo }}</div>
          <label v-for="c in g.campos" :key="c.k" class="fg"><span class="label">{{ c.r }}</span><input v-model="item[c.k]" class="input" :placeholder="c.ex" /></label>
        </div>
      </template>
    </div>

    <template #foot>
      <button v-if="!item" type="button" class="btn btn-primary" @click="novo(aba)"><i class="fas fa-plus"></i> {{ aba === 'forma' ? 'Nova forma' : 'Nova embalagem' }}</button>
      <button v-else-if="!editando" type="button" class="btn btn-primary" @click="editando = true"><i class="fas fa-pen"></i> Editar</button>
      <template v-else>
        <button v-if="salvo" type="button" class="btn btn-danger btn-icon-only" title="Excluir" @click="excluir"><i class="fas fa-trash"></i></button>
        <button type="button" class="btn btn-secondary" @click="voltar">Cancelar</button>
        <button type="button" class="btn btn-primary" :disabled="!item.nome?.trim()" @click="salvar">Salvar</button>
      </template>
    </template>
  </BaseModal>
  <EditorFoto v-if="fotoEmEdicao && item" :src="fotoEmEdicao" @cancelar="fotoEmEdicao = ''" @aplicar="foto => { item.foto = foto; fotoEmEdicao = '' }" />
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
import EditorFoto from './EditorFoto.vue'
import { useStore } from '../store.js'
import { useConfirm } from '../composables/useConfirm.js'
import { redimensionarImagem } from '../composables/useCardapio.js'
import { carregarCatalogo, salvarCatalogo, resumoDoItem as resumo } from '../modules/catalogoFormas.js'

const emit = defineEmits(['close', 'salvo'])
const s = useStore()
const confirm = useConfirm()
const lista = ref([])
const item = ref(null)
const busca = ref('')
const aba = ref('forma')
const editando = ref(false)
const ABAS = [{ id: 'forma', nome: 'Formas' }, { id: 'embalagem', nome: 'Embalagens' }]
const icone = (tipo) => tipo === 'forma' ? 'fa-shapes' : 'fa-box'
const CAMPOS = {
  forma: [
    { k: 'cavidades', r: 'Cavidades', ex: 'Ex.: 8' },
    { k: 'peso', r: 'Peso da peça', ex: 'Ex.: 100 g' },
    { k: 'partes', r: 'Partes da forma', ex: 'Ex.: 3 (acetato, silicone, tampa)' },
    { k: 'local', r: 'Onde fica guardada', ex: 'Ex.: Gaveta 2' },
    { k: 'obs', r: 'Observações de montagem', ex: '' }
  ],
  embalagem: [
    { k: 'medidas', r: 'Medidas', ex: 'Ex.: 20 x 20 x 5 cm' },
    { k: 'comporta', r: 'O que cabe dentro', ex: 'Ex.: 1 coração 100 g + 4 trufas' },
    { k: 'local', r: 'Onde fica guardada', ex: 'Ex.: Armário' },
    { k: 'obs', r: 'Observações de montagem', ex: '' }
  ]
}

onMounted(async () => { lista.value = await carregarCatalogo() })

const embalagens = computed(() => (s.produtos || []).filter(p => p.tipo === 'embalagem' && p.ativo !== false))
const filtrados = computed(() => {
  const t = busca.value.trim().toLowerCase()
  return lista.value
    .filter(f => f.tipo === aba.value && `${f.codigo || ''} ${f.nome}`.toLowerCase().includes(t))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
})

const salvo = computed(() => lista.value.find(f => f.id === item.value?.id))
const blocos = computed(() => {
  const campos = CAMPOS[item.value?.tipo] || []
  return [
    { titulo: 'Medidas', campos: campos.filter(c => !['local', 'obs'].includes(c.k)) },
    { titulo: 'Montagem', campos: campos.filter(c => ['local', 'obs'].includes(c.k)) }
  ]
})
const ficha = computed(() => {
  const linhas = (CAMPOS[item.value?.tipo] || []).map(c => ({ r: c.r, v: item.value[c.k] }))
  const estoque = embalagens.value.find(p => p.uuid === item.value?.produto_uuid)?.nome
  return [...linhas, { r: 'Item do estoque', v: estoque }].filter(l => l.v)
})

const abrirItem = (f) => { item.value = { ...f }; editando.value = false }
const novo = (tipo) => { item.value = { id: crypto.randomUUID(), tipo, nome: '', codigo: '', foto: '', produto_uuid: '' }; editando.value = true }
// Cancelar/voltar na edição de um item já salvo volta para a consulta, descartando o que mudou
function voltar() {
  if (!item.value) return emit('close')
  if (editando.value && salvo.value) abrirItem(salvo.value)
  else item.value = null
}

const fotoEmEdicao = ref('')
watch(() => item.value?.id, () => { fotoEmEdicao.value = '' })
async function escolherFoto(e) {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (!arquivo) return
  try { fotoEmEdicao.value = await redimensionarImagem(arquivo, { maxLado: 1600, qualidade: 0.9 }) }
  catch (err) { s.notify(err.message || 'Não foi possível usar essa foto.', 'error') }
}

async function gravar(nova) {
  if (!(await salvarCatalogo(nova))) return s.notify('Não foi possível salvar.', 'error')
  s.syncImediato()
  lista.value = nova
  const atual = nova.find(f => f.id === item.value?.id)
  if (atual) abrirItem(atual); else item.value = null
  emit('salvo', nova)
}
const salvar = () => gravar([...lista.value.filter(f => f.id !== item.value.id), { ...item.value, nome: item.value.nome.trim() }])
async function excluir() {
  if (!(await confirm.ask(`Excluir "${item.value.nome}" do catálogo?`))) return
  await gravar(lista.value.filter(f => f.id !== item.value.id))
}
</script>

<style scoped>
.cf-topo { padding: 12px 16px 8px; }
.cf-cartao { margin: 4px 16px 24px; }
.cf-linha { width: 100%; border-width: 0 0 1px; text-align: left; font: inherit; cursor: pointer; }
.cf-mini { width: 56px; height: 56px; border-radius: var(--r-md); object-fit: cover; flex-shrink: 0; }
.cf-sec { background: var(--surface); }
.cf-sec:last-of-type { margin-bottom: 0; }
.cf-foto { display: flex; align-items: center; justify-content: center; height: 220px; background: var(--surface); overflow: hidden; flex-shrink: 0; }
.cf-foto img { width: 100%; height: 100%; object-fit: contain; }
.cf-escolher { height: 170px; margin-bottom: 16px; border: 1.5px dashed var(--border2); border-radius: var(--r-md); background: var(--cream); color: var(--muted); cursor: pointer; }
.cf-detalhe { display: flex; flex-direction: column; gap: 12px; padding: 16px 16px 24px; }
.cf-detalhe > * { flex-shrink: 0; }
.cf-detalhe .cf-foto { padding: 12px; }
.cf-bloco { padding: 18px 18px 6px; }
.cf-ficha { margin: 0; }
.cf-ficha > div { padding: 10px 0; border-top: 1px solid var(--border); }
.cf-ficha dt { font-size: var(--fs-sm); color: var(--muted); }
.cf-ficha dd { margin: 2px 0 0; font-size: var(--fs-lg); font-weight: 700; color: var(--text); overflow-wrap: anywhere; }
</style>
