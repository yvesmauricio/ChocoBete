<template>
  <BaseModal :title="item ? (item.nome || (item.tipo === 'forma' ? 'Nova forma' : 'Nova embalagem')) : 'Formas e Embalagens'" @close="voltar">
    <div class="cf-corpo">
      <!-- Galeria -->
      <template v-if="!item">
        <div class="cf-abas">
          <button v-for="a in ABAS" :key="a.id" type="button" class="chip" :class="{ active: aba === a.id }" @click="aba = a.id">{{ a.nome }} ({{ lista.filter(f => f.tipo === a.id).length }})</button>
        </div>
        <input v-model="busca" class="input" type="search" placeholder="Buscar por código ou nome…" />
        <div v-if="filtrados.length" class="cf-grade">
          <button v-for="f in filtrados" :key="f.id" type="button" class="sheet-card cf-card" @click="abrirItem(f)">
            <span class="cf-quadro"><img v-if="f.foto" :src="f.foto" alt="" /><i v-else class="fas" :class="icone(f.tipo)"></i></span>
            <b v-if="f.codigo">{{ f.codigo }}</b>
            <span>{{ f.nome }}</span>
          </button>
        </div>
        <div v-else class="cf-vazio">
          <i class="fas" :class="icone(aba)"></i>
          <p>{{ busca ? 'Nada encontrado.' : aba === 'forma' ? 'Cadastre sua primeira forma' : 'Cadastre sua primeira embalagem' }}</p>
        </div>
      </template>

      <!-- Consulta -->
      <template v-else-if="!editando">
        <div class="cf-quadro cf-grande"><img v-if="item.foto" :src="item.foto" alt="" /><i v-else class="fas" :class="icone(item.tipo)"></i></div>
        <strong v-if="item.codigo" class="cf-codigo">{{ item.codigo }}</strong>
        <dl class="sheet-card cf-ficha">
          <template v-for="l in ficha" :key="l.r"><dt>{{ l.r }}</dt><dd>{{ l.v }}</dd></template>
          <p v-if="!ficha.length" class="hint">Ficha ainda sem informações.</p>
        </dl>
      </template>

      <!-- Edição -->
      <template v-else>
        <label class="cf-quadro cf-grande cf-escolher">
          <input type="file" accept="image/*" hidden @change="escolherFoto" />
          <img v-if="item.foto" :src="item.foto" alt="" />
          <span v-else><i class="fas fa-camera"></i> Toque para escolher a foto</span>
        </label>
        <h4 class="cf-bloco">Identificação</h4>
        <label class="fg"><span class="label">Código de fábrica</span><input v-model="item.codigo" class="input" /></label>
        <label class="fg"><span class="label">Nome</span><input v-model="item.nome" class="input" :placeholder="item.tipo === 'forma' ? 'Ex.: Coração 3 partes' : 'Ex.: Caixa coração'" /></label>
        <label v-if="item.tipo === 'embalagem' && embalagens.length" class="fg">
          <span class="label">Item do estoque (opcional)</span>
          <select v-model="item.produto_uuid" class="input">
            <option value="">Nenhum</option>
            <option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option>
          </select>
        </label>
        <template v-for="g in blocos" :key="g.titulo">
          <h4 class="cf-bloco">{{ g.titulo }}</h4>
          <label v-for="c in g.campos" :key="c.k" class="fg"><span class="label">{{ c.r }}</span><input v-model="item[c.k]" class="input" :placeholder="c.ex" /></label>
        </template>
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
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import BaseModal from './BaseModal.vue'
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

async function escolherFoto(e) {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (!arquivo) return
  try { item.value.foto = await redimensionarImagem(arquivo, { maxLado: 640, qualidade: 0.75 }) }
  catch (err) { s.notify(err.message || 'Não foi possível usar essa foto.', 'error') }
}

async function gravar(nova) {
  if (!(await salvarCatalogo(nova))) return s.notify('Não foi possível salvar.', 'error')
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
.cf-corpo { display: flex; flex-direction: column; gap: 12px; padding: 16px 16px 24px; }
.cf-corpo > * { flex-shrink: 0; }
.cf-abas { display: flex; gap: 8px; }
.cf-grade { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.cf-card { display: flex; flex-direction: column; gap: 4px; padding: 8px; text-align: left; min-width: 0; overflow-wrap: anywhere; }
.cf-quadro { display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 1; border-radius: 12px; overflow: hidden; background: var(--gold-bg); color: var(--muted); font-size: 2rem; }
.cf-quadro img { width: 100%; height: 100%; object-fit: contain; }
.cf-grande { aspect-ratio: 4 / 3; }
.cf-escolher { cursor: pointer; }
.cf-escolher span { font-size: .9rem; }
.cf-codigo { font-size: 1.5rem; text-align: center; }
.cf-ficha { margin: 0; padding: 14px; }
.cf-ficha dt { font-size: .75rem; color: var(--muted); text-transform: uppercase; }
.cf-ficha dd { margin: 0 0 10px; overflow-wrap: anywhere; }
.cf-bloco { margin: 6px 0 0; }
.cf-vazio { text-align: center; color: var(--muted); padding: 40px 0; }
.cf-vazio i { font-size: 2.4rem; }
</style>
