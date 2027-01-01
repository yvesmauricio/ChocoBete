<template>
  <BaseModal :title="modoLote ? `Categorizar ${ids.length} itens` : 'Editar Lançamento'" @close="emit('close')">
    <div class="modal-inner-ext">
      <div v-if="!modoLote && lancamento" class="descricao-edit-box">
        <label class="label">Descrição</label>
        <input v-model="novaDescricao" type="text" class="input" maxlength="120" placeholder="Descrição do lançamento" />
        <p class="hint">Padronize o nome deste lançamento. Novas importações com a mesma descrição original do banco passarão a usar este nome automaticamente.</p>
      </div>

      <div v-if="!modoLote && lancamento" class="lancamento-info">
        <div class="info-row">
          <span>Data</span><strong>{{ formatarData(lancamento.data) }}</strong>
        </div>
        <div class="info-row">
          <span>Valor</span>
          <strong :class="lancamento.valor >= 0 ? 'c-green' : 'c-red'">
            {{ lancamento.valor >= 0 ? '+' : '' }}{{ R$(lancamento.valor) }}
          </strong>
        </div>
        <div class="info-row">
          <span>Conta</span>
          <strong :class="lancamento.banco === 'pagbank' ? 'badge-pb' : (lancamento.banco === 'bb' ? 'badge-bb' : 'badge-it')">
            {{ lancamento.conta_nome || (lancamento.banco === 'pagbank' ? 'PagBank' : (lancamento.banco === 'bb' ? 'Banco do Brasil' : 'Itaú')) }}
          </strong>
        </div>
      </div>

      <div class="modal-body-local">
        <!-- Busca só filtra a lista exibida: não mexe na categoria já
             escolhida nem no escopo (apenas este / mesma descrição). -->
        <div class="cat-busca">
          <i class="fas fa-magnifying-glass cat-busca-ico" aria-hidden="true"></i>
          <input v-model="buscaCategoria" type="search" class="cat-busca-input"
            placeholder="Buscar categoria…" aria-label="Buscar categoria" autocomplete="off" />
          <button v-if="buscaCategoria" type="button" class="cat-busca-limpar"
            aria-label="Limpar busca" @click="buscaCategoria = ''">
            <i class="fas fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <p v-if="categoriaForaDaBusca" class="cat-selecionada-fora">
          Selecionada: <strong>{{ novaCategoria }}</strong> (fora da busca — continua valendo ao salvar)
        </p>
        <div class="cat-list">
          <template v-for="grupo in gruposFiltrados" :key="grupo.nome">
            <div class="cat-list-grupo">
              <span class="grupo-natureza" :class="'nat-' + grupo.natureza"><i class="fas" :class="iconeNatureza(grupo.natureza)"></i> {{ labelNatureza(grupo.natureza) }}</span>
              <span v-if="normalizar(grupo.nome) !== normalizar(labelNatureza(grupo.natureza))">{{ grupo.nome }}</span>
            </div>
            <button v-for="cat in grupo.categorias" :key="cat.nome"
              class="cat-list-item" :class="{ active: novaCategoria === cat.nome }"
              @click="novaCategoria = cat.nome">
              <i class="fas cat-list-icon" :class="cat.icon"></i>
              <span>{{ cat.nome }}</span>
              <i v-if="novaCategoria === cat.nome" class="fas fa-check cat-list-check"></i>
            </button>
          </template>
          <div v-if="!gruposFiltrados.length" class="cat-vazia">
            <p>Nenhuma categoria com “{{ buscaCategoria.trim() }}”.</p>
            <button type="button" class="btn btn-secondary btn-sm" @click="buscaCategoria = ''">Limpar busca</button>
          </div>
        </div>

        <div v-if="!modoLote && mesmaDescricaoRelacionados.length > 1" class="escopo-box">
          <p class="escopo-label">Aplicar alteração em:</p>
          <div class="escopo-grid">
            <button class="escopo-btn" :class="{ selected: escopoEdicao === 'apenas-este' }" @click="escopoEdicao = 'apenas-este'">
              <i class="fas fa-file-circle-check"></i>
              <span>Apenas este lançamento</span>
            </button>
            <button class="escopo-btn" :class="{ selected: escopoEdicao === 'mesma-descricao' }" @click="escopoEdicao = 'mesma-descricao'">
              <i class="fas fa-layer-group"></i>
              <span>Todos com a mesma descrição ({{ mesmaDescricaoRelacionados.length }})</span>
            </button>
          </div>
          <p class="escopo-hint">Descrição: {{ lancamento?.descricao }}</p>
        </div>

        <div class="aprendizado-hint">
          <i class="fas fa-wand-magic-sparkles"></i>
          <span>A próxima vez que aparecer um lançamento com esta mesma descrição — inclusive em novas importações — será categorizado{{ !modoLote ? ' e nomeado' : '' }} automaticamente assim.</span>
        </div>
      </div>

    </div>
    <template #foot>
      <button class="btn btn-secondary" @click="emit('close')">Cancelar</button>
      <button class="btn btn-primary" :disabled="!novaCategoria || salvando" @click="salvar" style="flex: 2">
        <i class="fas" :class="salvando ? 'fa-spinner fa-spin' : 'fa-check'"></i>
        {{ salvando ? 'Salvando...' : (modoLote ? `Aplicar a ${ids.length}` : 'Salvar') }}
      </button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useStore } from '../store.js'
import { R$, normalizar, formatarData, labelNatureza, iconeNatureza } from '../utils.js'
import BaseModal from './BaseModal.vue'

const props = defineProps({
  lancamento: { type: Object, default: null },
  ids:        { type: Array,  default: () => [] }
})
const emit = defineEmits(['close', 'salvo'])

const s = useStore()
const novaCategoria = ref('')
const novaDescricao = ref('')
const salvando = ref(false)
const escopoEdicao = ref('apenas-este')
const buscaCategoria = ref('')

const modoLote = computed(() => props.ids.length > 0)

watch(() => props.lancamento, (l) => {
  if (l) {
    novaCategoria.value = l.categoria || ''
    novaDescricao.value = l.descricao || ''
    escopoEdicao.value = 'apenas-este'
    buscaCategoria.value = ''
  }
}, { immediate: true })

const mesmaDescricaoRelacionados = computed(() => {
  if (!props.lancamento?.descricao) return []
  const desc = normalizar(props.lancamento.descricao)
  return s.financeiro.filter(item => normalizar(item.descricao) === desc)
})

const gruposOrdenados = computed(() => {
  const map = new Map()
  for (const cat of s.categoriasFinanceiro) {
    if (!map.has(cat.grupo)) map.set(cat.grupo, { nome: cat.grupo, natureza: cat.natureza, categorias: [] })
    map.get(cat.grupo).categorias.push(cat)
  }
  return [...map.values()]
})

// Filtro da busca: sem acento e sem caixa (normalizar), pelo nome da
// categoria ou do grupo/natureza do cabeçalho. Grupo sem nenhuma
// categoria no resultado some da lista. Só exibição — novaCategoria e
// escopoEdicao ficam como estavam.
const gruposFiltrados = computed(() => {
  const termo = normalizar(buscaCategoria.value)
  if (!termo) return gruposOrdenados.value
  return gruposOrdenados.value
    .map(grupo => {
      const grupoCasa = normalizar(grupo.nome).includes(termo)
        || normalizar(labelNatureza(grupo.natureza)).includes(termo)
      return {
        ...grupo,
        categorias: grupoCasa
          ? grupo.categorias
          : grupo.categorias.filter(cat => normalizar(cat.nome).includes(termo)),
      }
    })
    .filter(grupo => grupo.categorias.length)
})

// Categoria escolhida escondida pelo filtro continua selecionada;
// o aviso evita a impressão de que a escolha se perdeu.
const categoriaForaDaBusca = computed(() =>
  !!buscaCategoria.value.trim() && !!novaCategoria.value
  && !gruposFiltrados.value.some(g => g.categorias.some(c => c.nome === novaCategoria.value)))

const descricaoMudou = computed(() =>
  !modoLote.value && novaDescricao.value.trim() && novaDescricao.value.trim() !== (props.lancamento?.descricao || '')
)

async function salvar() {
  if (!novaCategoria.value) return
  salvando.value = true
  try {
    const dados = { categoria: novaCategoria.value }
    if (descricaoMudou.value) dados.descricao = novaDescricao.value.trim()

    if (modoLote.value) {
      await s.atualizarLancamentosEmLote(props.ids, dados)
    } else if (escopoEdicao.value === 'mesma-descricao') {
      await s.atualizarLancamentosEmLote(
        mesmaDescricaoRelacionados.value.map(item => item.id),
        dados
      )
    } else {
      await s.atualizarLancamentoFinanceiro(props.lancamento.id, dados)
    }
    emit('salvo')
    emit('close')
  } catch (e) {
    console.error(e)
    s.notify('Erro ao salvar categoria.', 'error')
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
.modal-inner-ext { display: flex; flex-direction: column; height: 100%; }
.modal-sub-hdr { padding: 10px 16px; font-size: var(--fs-sm); color: var(--muted); background: var(--surface); border-bottom: 1px solid var(--border); }

.descricao-edit-box { padding: 12px 16px; background: var(--surface); border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; }
.descricao-edit-box .label { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .4px; color: var(--muted); }
.descricao-edit-box .hint { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

.lancamento-info { padding: 10px 16px; background: var(--cream); border-bottom: 1px solid var(--border); display: flex; gap: 16px; flex-shrink: 0; flex-wrap: wrap; }
.info-row { display: flex; flex-direction: column; gap: 2px; }
.info-row span { font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .4px; }
.info-row strong { font-size: var(--fs-sm); color: var(--text); }
.badge-pb { color: var(--gold-dark); }
.badge-it { color: var(--blue); }
.badge-bb { color: var(--blue); }

.modal-body-local { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; min-height: 0; }

/* Busca de categoria: fica grudada no topo enquanto a lista rola */
.cat-busca { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: var(--surface); border-bottom: 1px solid var(--border); }
.cat-busca-ico { color: var(--muted); font-size: var(--fs-sm); flex-shrink: 0; }
.cat-busca-input { flex: 1; min-width: 0; min-height: 40px; padding: 0 4px; border: 0; background: none; color: var(--text); font: inherit; font-size: var(--fs-md); outline: none; }
.cat-busca-limpar { width: 36px; height: 36px; flex-shrink: 0; border: 0; border-radius: 50%; background: var(--cream); color: var(--muted); cursor: pointer; }
.cat-selecionada-fora { margin: 0; padding: 8px 16px; background: var(--gold-bg); color: var(--brown-dark); font-size: var(--fs-sm); }
.cat-vazia { padding: 24px 16px; text-align: center; color: var(--muted); font-size: var(--fs-sm); }
.cat-vazia p { margin: 0 0 12px; }

/* Lista suspensa vertical — mesmo padrão do filtro */
.cat-list { display: flex; flex-direction: column; }
.cat-list-grupo {
  font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase;
  letter-spacing: .07em; color: var(--muted);
  padding: 8px 16px 4px;
  background: var(--cream);
  border-bottom: .5px solid var(--border);
  display: flex; align-items: center; gap: 6px;
}
.cat-list-item {
  display: flex; align-items: center; gap: 10px;
  padding: 12px 16px;
  border: none; border-bottom: .5px solid var(--border);
  background: var(--surface);
  color: var(--text);
  font-size: var(--fs-md); font-weight: 500;
  text-align: left; width: 100%;
  transition: background var(--t);
}
.cat-list-item:last-child { border-bottom: none; }
.cat-list-item:active { background: var(--gold-bg); }
.cat-list-item.active {
  background: var(--gold-bg);
  color: var(--brown-dark);
  border-left: 3px solid var(--brown);
  padding-left: 13px;
}
.cat-list-icon { width: 16px; text-align: center; color: var(--muted); font-size: var(--fs-sm); flex-shrink: 0; }
.cat-list-item.active .cat-list-icon { color: var(--brown-mid); }
.cat-list-item span { flex: 1; }
.cat-list-check { color: var(--brown); font-size: var(--fs-sm); }

.grupo-natureza { padding: 2px 7px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; }
.nat-entrada    { background: var(--green-bg);  color: var(--green); }
.nat-operacional{ background: var(--red-bg);    color: var(--red); }
.nat-pessoal    { background: var(--orange-bg); color: var(--orange); }
.nat-interna    { background: var(--blue-bg);   color: var(--blue); }

.escopo-box { margin: 14px 16px; padding: 14px; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--cream); }
.escopo-label { font-size: var(--fs-sm); font-weight: 700; color: var(--brown-dark); margin: 0 0 10px; }
.escopo-grid { display: flex; flex-direction: column; gap: 8px; }
.escopo-btn { display: flex; align-items: center; gap: 10px; padding: 11px 12px; border: 1.5px solid var(--border); border-radius: var(--r-md); background: var(--bg); color: var(--text); text-align: left; transition: all var(--t); }
.escopo-btn i { width: 18px; text-align: center; color: var(--muted); flex-shrink: 0; }
.escopo-btn span { flex: 1; font-size: var(--fs-sm); }
.escopo-btn.selected { border-color: var(--brown); background: var(--gold-bg); color: var(--brown-dark); }
.escopo-btn.selected i { color: var(--gold-dark); }
.escopo-hint { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); overflow-wrap: break-word; }

.aprendizado-hint { margin: 14px 16px 4px; padding: 10px 12px; border-radius: var(--r-md); background: var(--gold-bg); color: var(--brown-dark); font-size: var(--fs-sm); line-height: 1.45; display: flex; gap: 8px; align-items: flex-start; }
.aprendizado-hint i { color: var(--gold-dark); margin-top: 1px; flex-shrink: 0; }

</style>
