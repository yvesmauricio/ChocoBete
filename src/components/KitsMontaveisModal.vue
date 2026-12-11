<template>
  <BaseModal title="Kits montáveis" @close="fechar">
    <div class="km-corpo">
      <div class="sheet-card sheet-body">
        <div class="fg">
          <span class="label">Imagem do bloco "Monte seu kit"</span>
          <p class="hint">Aparece como banner no cardápio do balcão, igual às outras categorias. Sem imagem, usa a foto de um sabor permitido.</p>
          <div class="km-capa" :class="{ 'km-capa--vazia': !capa }">
            <img v-if="capa" :src="capa" alt="" />
            <div v-else class="km-capa-vazio"><i class="fas fa-image"></i><span>Sem imagem escolhida</span></div>
            <div class="km-capa-titulo">🎁 Monte seu kit</div>
          </div>
          <div class="km-linha">
            <label class="btn btn-secondary btn-sm">
              <input type="file" accept="image/*" hidden @change="aoEscolherCapa" />
              <i class="fas fa-camera"></i> {{ capa ? 'Trocar imagem' : 'Escolher imagem' }}
            </label>
            <button v-if="capa" type="button" class="btn btn-secondary btn-sm" @click="capa = ''"><i class="fas fa-trash"></i> Remover</button>
          </div>
        </div>
      </div>

      <p class="hint">Cadastre cada tipo de caixa uma vez. No balcão, aparece "Monte seu kit": você escolhe os sabores com o cliente e o preço sai sozinho.</p>

      <div v-for="(f, i) in lista" :key="f.id" class="sheet-card sheet-body">
        <div class="fg">
          <span class="label">Nome do kit</span>
          <div class="km-linha">
            <input class="input km-flex" v-model="f.nome" placeholder="Ex.: Caixa 5 trufas 30g" />
            <button type="button" class="btn-icon danger km-x" title="Excluir formato" @click="lista.splice(i, 1)"><i class="fas fa-trash"></i></button>
          </div>
        </div>

        <div class="fg">
          <span class="label">Foto do kit</span>
          <div class="km-linha">
            <div class="km-foto" :class="{ 'km-foto--vazia': !f.foto }">
              <img v-if="f.foto" :src="f.foto" alt="" />
              <i v-else class="fas fa-gift"></i>
            </div>
            <label class="btn btn-secondary btn-sm">
              <input type="file" accept="image/*" hidden @change="e => aoEscolherFoto(f, e)" />
              <i class="fas fa-camera"></i> {{ f.foto ? 'Trocar' : 'Escolher foto' }}
            </label>
            <button v-if="f.foto" type="button" class="btn btn-secondary btn-sm" @click="f.foto = ''"><i class="fas fa-trash"></i> Remover</button>
          </div>
        </div>

        <label class="fg">
          <span class="label">Quantas unidades cabem</span>
          <input class="input" type="number" min="1" max="60" v-model.number="f.capacidade" />
        </label>

        <div class="fg">
          <span class="label">Quais categorias podem entrar</span>
          <div class="km-chips">
            <button v-for="c in categorias" :key="c" type="button" class="chip" :class="{ active: f.categorias.includes(c) }" @click="alternarCat(f, c)">{{ c === 'Festa' ? 'Trufas festa (19g)' : c }}</button>
          </div>
          <p v-if="!categorias.includes('Festa')" class="hint">Para usar trufas festa (19g), ative pelo menos uma no cardápio Festa.</p>
        </div>

        <label class="fg">
          <span class="label">Caixa (cadastro de embalagens)</span>
          <select class="input" v-model="f.caixa_uuid">
            <option value="">— nenhuma —</option>
            <option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option>
          </select>
        </label>

        <div class="fg">
          <span class="label">Laço / fita / etiqueta</span>
          <div v-for="(e, ei) in f.extras" :key="ei" class="km-linha">
            <select class="input km-flex" v-model="e.uuid"><option v-for="p in embalagens" :key="p.uuid" :value="p.uuid">{{ p.nome }}</option></select>
            <input class="input km-qtd" type="number" min="0" v-model.number="e.qtd" :title="'quantidade em ' + unidadeDe(e.uuid)" />
            <span class="hint">{{ unidadeDe(e.uuid) }}</span>
            <button type="button" class="btn-icon danger km-x" title="Remover extra" @click="f.extras.splice(ei, 1)"><i class="fas fa-xmark"></i></button>
          </div>
          <button type="button" class="btn-add-outline" @click="f.extras.push({ uuid: embalagens[0]?.uuid || '', qtd: 1 })" :disabled="!embalagens.length"><i class="fas fa-plus"></i> Adicionar extra</button>
        </div>

        <div class="fg">
          <span class="label">Como cobrar</span>
          <div class="km-chips">
            <button type="button" class="chip" :class="{ active: f.preco_modo === 'soma' }" @click="f.preco_modo = 'soma'">Soma dos sabores + adicional</button>
            <button type="button" class="chip" :class="{ active: f.preco_modo === 'fixo' }" @click="f.preco_modo = 'fixo'">Preço fechado</button>
          </div>
        </div>

        <label class="fg">
          <span class="label">{{ f.preco_modo === 'soma' ? 'Adicional (caixa, laço, montagem)' : 'Preço do kit' }}</span>
          <div class="input-with-prefix">
            <span class="input-prefix">R$</span>
            <CampoMoeda v-if="f.preco_modo === 'soma'" class="input input-prefixed" v-model="f.adicional" />
            <CampoMoeda v-else class="input input-prefixed" v-model="f.preco_fixo" />
          </div>
        </label>

        <div class="km-res" v-if="f.categorias.length">
          <div class="km-res-linha"><span>Preço típico</span><b>{{ R$(resumo(f).preco) }}</b></div>
          <div class="km-res-linha"><span>Custo estimado</span><b>{{ R$(resumo(f).custo) }}</b></div>
          <div class="km-res-linha"><span>Lucro estimado</span><b :class="resumo(f).lucro < 0 ? 'km-neg' : 'km-pos'">{{ R$(resumo(f).lucro) }}</b></div>
          <p class="hint">Usa a média dos sabores permitidos. O cliente não vê custo nem lucro.</p>
        </div>
      </div>

      <button type="button" class="btn btn-secondary btn-full" @click="lista.push(novo())"><i class="fas fa-plus"></i> Novo formato de kit</button>
    </div>

    <template #foot>
      <button type="button" class="btn btn-primary btn-full" @click="salvar"><i class="fas fa-check"></i> Salvar kits</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import CampoMoeda from './CampoMoeda.vue'
import { useStore } from '../store.js'
import { R$ } from '../utils.js'
import { redimensionarImagem } from '../composables/useCardapio.js'
import { carregarCapaKits, salvarCapaKits, carregarKits, salvarKits, normalizarFormato, FORMATO_DEFAULT, opcoesDoFormato, precoDoKit, custoDoKit } from '../modules/kitsMontaveis.js'

// itens = itens ativos do cardápio aberto ({ uuid, nome, categoria, preco })
const props = defineProps({ itens: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'salvo'])
const s = useStore()

const lista = ref([])
carregarKits().then(k => { lista.value = k })

// Imagem do banner (só grava no "Salvar kits")
const capa = ref('')
carregarCapaKits().then(c => { capa.value = c }).catch(() => {})
// Foto de cada kit: pequena (480px), pra não pesar no backup mesmo com vários kits
async function aoEscolherFoto(f, e) {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (!arquivo) return
  try { f.foto = await redimensionarImagem(arquivo, { maxLado: 480, qualidade: 0.75 }) }
  catch (err) { s.notify?.(err.message || 'Não foi possível usar essa foto.', 'error') }
}
async function aoEscolherCapa(e) {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (!arquivo) return
  try { capa.value = await redimensionarImagem(arquivo, { maxLado: 900, qualidade: 0.78 }) }
  catch (err) { s.notify?.(err.message || 'Não foi possível usar essa imagem.', 'error') }
}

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
  await salvarCapaKits(capa.value)
  s.notify?.('Kits salvos!', 'success')
  emit('salvo', ok, capa.value)
  emit('close')
}
const fechar = () => emit('close')
</script>

<style scoped>
/* Cores, campos e botões vêm do main.css; aqui só o espaçamento da tela. */
.km-corpo { display: flex; flex-direction: column; gap: 12px; padding: 16px 16px 24px; }
.km-corpo > * { flex-shrink: 0; }
.km-linha { display: flex; align-items: center; gap: 8px; }
.km-flex { flex: 1; min-width: 0; }
.km-qtd { width: 76px; flex-shrink: 0; }
.km-x { flex-shrink: 0; }
.km-capa { position: relative; height: 96px; border-radius: 14px; overflow: hidden; background: linear-gradient(135deg, #5a3016, #2a1504); }
.km-capa img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.km-capa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,10,3,.88), rgba(20,10,3,.28)); }
.km-capa-vazio { position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding-right: 16px; color: rgba(255,255,255,.5); font-size: .8rem; }
.km-capa-titulo { position: absolute; left: 14px; bottom: 12px; z-index: 1; color: #fff; font-weight: 800; font-size: 1rem; text-transform: uppercase; letter-spacing: .05em; }
.km-foto { width: 64px; height: 64px; border-radius: 12px; overflow: hidden; flex-shrink: 0; background: var(--gold-bg); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 1.3rem; }
.km-foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
.km-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.km-res { background: var(--gold-bg); border-radius: var(--r-sm); padding: 12px 14px; font-size: .85rem; display: flex; flex-direction: column; gap: 4px; }
.km-res-linha { display: flex; justify-content: space-between; gap: 8px; }
.km-pos { color: var(--green); }
.km-neg { color: var(--red); }
</style>
