<template>
  <BaseModal title="Kits montáveis" @close="fechar">
    <p class="km-hint">Cadastre cada tipo de caixa uma vez. No balcão, aparece "Monte seu kit": você escolhe os sabores com o cliente e o preço sai sozinho.</p>

    <div v-for="(f, i) in lista" :key="f.id" class="km-card">
      <div class="km-linha">
        <input class="km-in km-nome" v-model="f.nome" placeholder="Ex.: Caixa 5 trufas 30g" />
        <button class="km-x" title="Excluir formato" @click="lista.splice(i, 1)"><i class="fas fa-trash"></i></button>
      </div>

      <label class="km-lbl">Quantas unidades cabem
        <input class="km-in" type="number" min="1" max="60" v-model.number="f.capacidade" />
      </label>

      <div class="km-lbl">Quais categorias podem entrar
        <div class="km-chips">
          <button v-for="c in categorias" :key="c" type="button" class="km-chip" :class="{ on: f.categorias.includes(c) }" @click="alternarCat(f, c)">{{ c }}</button>
        </div>
      </div>

      <label class="km-lbl">Caixa (cadastro de embalagens)
        <select class="km-in" v-model="f.caixa_uuid">
          <option value="">— nenhuma —</option>
          <option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option>
        </select>
      </label>

      <div class="km-lbl">Laço / fita / etiqueta
        <div v-for="(e, ei) in f.extras" :key="ei" class="km-linha">
          <select class="km-in" v-model="e.uuid"><option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option></select>
          <input class="km-in km-qtd" type="number" min="0" v-model.number="e.qtd" :title="'quantidade em ' + unidadeDe(e.uuid)" />
          <span class="km-un">{{ unidadeDe(e.uuid) }}</span>
          <button class="km-x" @click="f.extras.splice(ei, 1)"><i class="fas fa-xmark"></i></button>
        </div>
        <button type="button" class="km-add" @click="f.extras.push({ uuid: embalagens[0]?.uuid || '', qtd: 1 })" :disabled="!embalagens.length">+ adicionar extra</button>
      </div>

      <div class="km-lbl">Como cobrar
        <div class="km-chips">
          <button type="button" class="km-chip" :class="{ on: f.preco_modo === 'soma' }" @click="f.preco_modo = 'soma'">Soma dos sabores + adicional</button>
          <button type="button" class="km-chip" :class="{ on: f.preco_modo === 'fixo' }" @click="f.preco_modo = 'fixo'">Preço fechado</button>
        </div>
        <div v-if="f.preco_modo === 'soma'" class="km-linha"><span>Adicional (caixa, laço, montagem) R$</span><CampoMoeda class="km-in km-qtd" v-model="f.adicional" /></div>
        <div v-else class="km-linha"><span>Preço do kit R$</span><CampoMoeda class="km-in km-qtd" v-model="f.preco_fixo" /></div>
      </div>

      <div class="km-res" v-if="f.categorias.length">
        <div>Preço típico: <b>{{ R$(resumo(f).preco) }}</b></div>
        <div>Custo estimado: <b>{{ R$(resumo(f).custo) }}</b></div>
        <div :class="resumo(f).lucro < 0 ? 'km-neg' : 'km-pos'">Lucro estimado: <b>{{ R$(resumo(f).lucro) }}</b></div>
        <small>Usa a média dos sabores permitidos. O cliente não vê custo nem lucro.</small>
      </div>
    </div>

    <button type="button" class="km-novo" @click="lista.push(novo())"><i class="fas fa-plus"></i> Novo formato de kit</button>

    <template #foot>
      <button class="km-salvar" @click="salvar"><i class="fas fa-check"></i> Salvar kits</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import CampoMoeda from './CampoMoeda.vue'
import { useStore } from '../store.js'
import { R$ } from '../utils.js'
import { carregarKits, salvarKits, normalizarFormato, FORMATO_DEFAULT, opcoesDoFormato, precoDoKit, custoDoKit } from '../modules/kitsMontaveis.js'

// itens = itens ativos do cardápio aberto ({ uuid, nome, categoria, preco })
const props = defineProps({ itens: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'salvo'])
const s = useStore()

const lista = ref([])
carregarKits().then(k => { lista.value = k })

const categorias = computed(() => [...new Set(props.itens.map(i => i.categoria))])
const embalagens = computed(() => (s.produtos || []).filter(p => p.tipo === 'embalagem' && p.ativo !== false))
const unidadeDe = (uuid) => (s.produtos || []).find(p => p.uuid === uuid)?.unidade_base || ''
const novo = () => ({ ...FORMATO_DEFAULT(), nome: '' })

function alternarCat(f, c) {
  const i = f.categorias.indexOf(c)
  if (i >= 0) f.categorias.splice(i, 1); else f.categorias.push(c)
}

const custoSabor = (uuid) => {
  const r = (s.receitas || []).find(x => x.uuid === uuid)
  return r && r.rendimento ? s.getCustoTotal(r) / r.rendimento : 0
}
const custoProduto = (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(p => p.uuid === uuid)) || 0

function resumo(raw) {
  const f = normalizarFormato(raw)
  const opcoes = opcoesDoFormato(f, props.itens)
  const media = opcoes.length ? opcoes.reduce((t, o) => t + o.preco, 0) / opcoes.length : 0
  const preco = precoDoKit(f, [{ preco: media, qtd: f.capacidade }])
  const custo = custoDoKit(f, { opcoes, custoSabor, custoProduto })
  return { preco, custo, lucro: Math.round((preco - custo) * 100) / 100 }
}

async function salvar() {
  const ok = lista.value.map(normalizarFormato).filter(f => f.nome)
  await salvarKits(ok)
  s.notify?.('Kits salvos!', 'success')
  emit('salvo', ok)
  emit('close')
}
const fechar = () => emit('close')
</script>

<style scoped>
.km-hint { font-size: .85rem; opacity: .8; margin: 0 0 12px; }
.km-card { border: 1px solid var(--border, #ddd); border-radius: 14px; padding: 12px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 10px; }
.km-linha { display: flex; align-items: center; gap: 8px; }
.km-lbl { display: flex; flex-direction: column; gap: 6px; font-weight: 700; font-size: .85rem; }
.km-in { padding: 9px 10px; border: 1.5px solid var(--border, #ccc); border-radius: 10px; font: inherit; min-width: 0; }
.km-nome { flex: 1; font-weight: 700; } .km-qtd { width: 90px; } .km-un { font-weight: 500; }
.km-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.km-chip { padding: 7px 12px; border-radius: 999px; border: 1.5px solid var(--border, #ccc); background: transparent; font: inherit; font-size: .8rem; cursor: pointer; }
.km-chip.on { background: #5A2F3B; color: #fff; border-color: #5A2F3B; }
.km-x { border: none; background: none; color: #b3261e; cursor: pointer; padding: 8px; }
.km-add, .km-novo { padding: 10px; border: 1.5px dashed #999; border-radius: 12px; background: none; font: inherit; font-weight: 700; cursor: pointer; }
.km-res { background: rgba(0,0,0,.04); border-radius: 10px; padding: 10px; font-size: .85rem; display: flex; flex-direction: column; gap: 2px; }
.km-pos b { color: #1b7a3a; } .km-neg b { color: #b3261e; }
.km-salvar { width: 100%; padding: 14px; border: none; border-radius: 999px; background: #5A2F3B; color: #fff; font: inherit; font-weight: 800; cursor: pointer; }
</style>
