<template>
  <BaseModal :title="kitAberto ? kitAberto.nome || 'Novo kit' : 'Montar Kits'" @close="voltar">
    <div class="km-corpo">
      <p v-if="!kitAberto" class="hint">Toque em um kit para editar. Os preços de venda são sempre em reais inteiros.</p>

      <div v-for="(f, i) in lista" v-show="!kitAberto || aberto === f.id" :key="f.id" class="sheet-card km-kit">
        <button v-if="!kitAberto" type="button" class="km-cab" @click="abrir(f.id)">
          <span class="km-cab-txt">
            <strong>{{ f.nome || 'Novo kit' }}</strong>
            <small>{{ f.capacidade }} unidades · {{ analise(f).situacao }}</small>
          </span>
          <span class="km-ponto" :class="analise(f).cor"></span>
          <i class="fas fa-chevron-right"></i>
        </button>

        <div v-if="aberto === f.id" class="km-dentro">
          <div class="km-topo">
            <div class="km-abas" role="tablist">
              <button v-for="a in ABAS" :key="a.id" type="button" role="tab" :aria-selected="passo === a.id" :class="{ on: passo === a.id }" @click="passo = a.id">{{ a.nome }}</button>
            </div>
            <div class="km-placar">
              <span class="km-ponto" :class="analise(f).cor"></span>
              <span>Venda {{ R$(analise(f).preco) }}, lucro {{ R$(analise(f).lucro) }}<template v-if="analise(f).n !== Number(f.capacidade)"> (pior caso)</template></span>
            </div>
          </div>
          <div v-show="passo === 'caixa'" class="km-passo">
          <label class="fg"><span class="label">Nome do kit</span><input class="input" v-model="f.nome" placeholder="Ex.: Caixa 5 trufas 30g" /></label>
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


          </div>
          <div v-show="passo === 'embalagem'" class="km-passo">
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


          </div>
          <div v-show="passo === 'preco'" class="km-passo">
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

        <label class="fg"><span class="label">Lucro que você quer (% da venda)</span><input class="input" type="number" min="0" max="90" v-model.number="f.margem" /></label>
            <button v-if="analise(f).sabores.length" type="button" class="btn btn-secondary btn-full" @click="aplicar(f)">
              Usar {{ R$(analise(f).sugerido) }} {{ f.preco_modo === 'fixo' ? 'como preço' : 'de adicional' }} (garante {{ f.margem }}%)
            </button>

          </div>
          <div v-show="passo === 'testar'" class="km-passo">
          <p v-if="!analise(f).sabores.length" class="hint">Escolha uma categoria para ver custos e preços.</p>
          <template v-else>
            <p v-if="analise(f).semCusto.length" class="km-alerta">Sem custo cadastrado, a conta está incompleta: {{ analise(f).semCusto.join(', ') }}.</p>

            <div class="fg">
              <span class="label">Simular a caixa ({{ analise(f).n }} de {{ f.capacidade }})</span>
              <div v-for="o in analise(f).sabores" :key="o.uuid" class="km-sabor">
                <span class="km-flex">{{ o.nome }} <em v-if="o.caro">caro</em><small>custo {{ R$(o.custo) }}</small></span>
                <button type="button" :aria-label="'Tirar ' + o.nome" :disabled="!qtd(f, o.uuid)" @click="mudar(f, o.uuid, -1)">−</button>
                <b>{{ qtd(f, o.uuid) }}</b>
                <button type="button" :aria-label="'Adicionar ' + o.nome" :disabled="analise(f).n >= f.capacidade" @click="mudar(f, o.uuid, 1)">+</button>
              </div>
            </div>

            <div class="km-res">
              <p class="hint">{{ analise(f).n === f.capacidade ? 'Caixa que você montou' : 'Pior caso: caixa cheia do sabor que dá menos lucro' }}</p>
              <div class="km-res-linha"><span>Custo real</span><b>{{ R$(analise(f).custo) }}</b></div>
              <div class="km-res-linha"><span>Mínimo sem prejuízo (inteiro)</span><b>{{ R$(Math.ceil(analise(f).custo)) }}</b></div>
              <div class="km-res-linha"><span>Preço de venda</span><b>{{ R$(analise(f).preco) }}</b></div>
              <div class="km-res-linha"><span>Lucro</span><b :class="analise(f).lucro < 0 ? 'km-neg' : 'km-pos'">{{ R$(analise(f).lucro) }}</b></div>
            </div>
          </template>

          <div v-if="presente?.kit === f.id" class="km-res">
            <label class="fg"><span class="label">Nome do presente</span><input class="input" v-model="presente.nome" placeholder="Ex.: Caixa de Natal" /></label>
            <label class="fg"><span class="label">Preço de venda (R$)</span><CampoMoeda class="input" v-model="presente.preco" /></label>
            <button type="button" class="btn btn-secondary btn-full" :disabled="criando" @click="criarPresente(f)">Criar presente</button>
          </div>
          <template v-else>
            <button type="button" class="btn btn-secondary btn-full" :disabled="analise(f).n !== normalizarFormato(f).capacidade" @click="prepararPresente(f)"><i class="fas fa-gift"></i> Salvar como presente</button>
            <p v-if="analise(f).n !== normalizarFormato(f).capacidade" class="hint">Para salvar como presente, complete a caixa em "Simular a caixa".</p>
          </template>

          </div>

          <button v-show="passo === 'caixa'" type="button" class="km-excluir" @click="lista.splice(i, 1); aberto = null"><i class="fas fa-trash"></i> Excluir este kit</button>
        </div>
      </div>

      <button v-if="!kitAberto" type="button" class="btn btn-secondary btn-full" @click="adicionarKit"><i class="fas fa-plus"></i> Novo kit</button>

      <div v-if="!kitAberto" class="sheet-card sheet-body">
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
import { carregarCapaKits, salvarCapaKits, carregarKits, salvarKits, normalizarFormato, FORMATO_DEFAULT, opcoesDoFormato, precoDoKit, custoDoKit, valorSugerido } from '../modules/kitsMontaveis.js'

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

// Custo por unidade calculado uma vez (só refaz se receitas/insumos mudarem),
// e não a cada tecla digitada no cadastro do kit.
const custosSabor = computed(() => new Map((s.receitas || []).map(r => [r.uuid, r.rendimento ? s.getCustoTotal(r) / r.rendimento : 0])))
const custoSabor = (uuid) => custosSabor.value.get(uuid) || 0
const custoProduto = (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(p => p.uuid === uuid)) || 0

const aberto = ref(null)
const simulacao = ref({}) // { [kitId]: { [uuid]: qtd } } — só pra conferir, não é salvo
// Lista → um kit por vez, dividido em abas (sem formulário empilhado)
const ABAS = [{ id: 'caixa', nome: 'Caixa' }, { id: 'embalagem', nome: 'Embalagem' }, { id: 'preco', nome: 'Preço' }, { id: 'testar', nome: 'Sabores' }]
const passo = ref('caixa')
const kitAberto = computed(() => lista.value.find(k => k.id === aberto.value))
const abrir = (id) => { aberto.value = id; passo.value = 'caixa' }
function adicionarKit() { const k = novo(); lista.value.push(k); abrir(k.id) }
const voltar = () => { if (kitAberto.value) aberto.value = null; else fechar() }
const qtd = (f, uuid) => simulacao.value[f.id]?.[uuid] || 0
function mudar(f, uuid, d) {
  const atual = simulacao.value[f.id] || {}
  simulacao.value[f.id] = { ...atual, [uuid]: Math.max(0, (atual[uuid] || 0) + d) }
}

function calcular(raw) {
  const f = normalizarFormato(raw)
  const sabores = opcoesDoFormato(f, props.itens).map(o => ({ uuid: o.uuid, nome: o.nome, preco: Number(o.preco) || 0, custo: custoSabor(o.uuid) }))
  const media = sabores.reduce((t, o) => t + o.custo, 0) / (sabores.length || 1)
  sabores.forEach(o => { o.caro = o.custo > media * 1.2 })
  const fixo = custoDoKit(f, { custoSabor, custoProduto })
  const custoCaixa = (esc) => custoDoKit(f, { escolhas: esc, custoSabor, custoProduto })
  const escolhas = sabores.map(o => ({ ...o, qtd: qtd(raw, o.uuid) })).filter(o => o.qtd)
  const n = escolhas.reduce((t, e) => t + e.qtd, 0)
  // pior caso = menor lucro com a caixa cheia de um sabor só
  const piores = sabores.map(o => [{ ...o, qtd: f.capacidade }])
  const lucroDe = (esc) => precoDoKit(f, esc) - custoCaixa(esc)
  const pior = piores.sort((a, b) => lucroDe(a) - lucroDe(b))[0] || []
  const base = n === f.capacidade ? escolhas : pior
  const preco = precoDoKit(f, base), custo = base.length ? custoCaixa(base) : fixo
  const lucro = Math.round((preco - custo) * 100) / 100
  const semCusto = sabores.filter(o => !(o.custo > 0)).map(o => o.nome)
  for (const uuid of [f.caixa_uuid, ...f.extras.map(e => e.uuid)]) {
    if (uuid && !(custoProduto(uuid) > 0)) semCusto.push((s.produtos || []).find(p => p.uuid === uuid)?.nome || 'embalagem')
  }
  const lucroPior = pior.length ? lucroDe(pior) : 0
  const [cor, situacao] = !sabores.length ? ['', 'sem sabores']
    : semCusto.length ? ['amarelo', 'falta custo']
    : lucroPior < 0 ? ['vermelho', 'pode dar prejuízo']
    : lucroPior < preco * f.margem / 100 - 0.005 ? ['amarelo', 'lucro abaixo da meta']
    : ['verde', 'lucro garantido']
  return { sabores, n, preco, custo, lucro, semCusto, cor, situacao, sugerido: valorSugerido(f, sabores, fixo) }
}
// Uma conta por kit a cada mudança; a tela consulta várias vezes o mesmo resultado
const analises = computed(() => new Map(lista.value.map(f => [f.id, calcular(f)])))
const analise = (f) => analises.value.get(f.id)
function aplicar(f) { f[f.preco_modo === 'fixo' ? 'preco_fixo' : 'adicional'] = analise(f).sugerido }

// Presente fixo: vira uma receita em "Presentes" com a combinação da simulação
const presente = ref(null)
const criando = ref(false)
function prepararPresente(f) {
  presente.value = { kit: f.id, nome: f.nome, preco: analise(f).preco }
}
async function criarPresente(raw) {
  const f = normalizarFormato(raw)
  const { nome, preco } = presente.value
  if (analise(raw).n !== f.capacidade) return s.notify?.('Complete a caixa antes de salvar.', 'error')
  if (!(preco > 0)) return s.notify?.('Informe o preço de venda.', 'error')
  const sabores = opcoesDoFormato(f, props.itens).filter(o => qtd(raw, o.uuid)).map(o => {
    const r = s.receitas.find(x => x.uuid === o.uuid)
    const peso = r?.unidade_rendimento === 'g' ? Number(r.peso_unitario) || 1 : 1
    // sem_baixa: a trufa já foi baixada quando foi produzida
    return { tipo: 'receita', id: o.uuid, quantidade: qtd(raw, o.uuid) * peso, sem_baixa: true }
  })
  const embalagem = [...(f.caixa_uuid ? [{ uuid: f.caixa_uuid, qtd: 1 }] : []), ...f.extras]
    .map(e => ({ tipo: 'produto', id: e.uuid, quantidade: e.qtd }))
  criando.value = true
  try {
    await s.salvarReceita({
      nome, categoria: 'Presentes', eh_kit: true, eh_intermediaria: 0, usar_em_etiquetas: false,
      rendimento: 1, unidade_rendimento: 'un', preco_sugerido: preco, ingredientes: [...sabores, ...embalagem],
    })
    presente.value = null
  } catch (err) {
    s.notify?.(err.message || 'Não deu pra criar o presente.', 'error')
  } finally {
    criando.value = false
  }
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
.km-capa { position: relative; height: 96px; border-radius: 14px; overflow: hidden; background: linear-gradient(135deg, #7d3f42, #3f1c1e); }
.km-capa img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.km-capa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(32,15,16,.88), rgba(32,15,16,.28)); }
.km-capa-vazio { position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding-right: 16px; color: rgba(255,255,255,.5); font-size: var(--fs-mini); }
.km-capa-titulo { position: absolute; left: 14px; bottom: 12px; z-index: 1; color: #fff; font-weight: 800; font-size: 1rem; text-transform: uppercase; letter-spacing: .05em; }
.km-foto { width: 64px; height: 64px; border-radius: 12px; overflow: hidden; flex-shrink: 0; background: var(--gold-bg); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 1.3rem; }
.km-foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
.km-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.km-res { background: var(--gold-bg); border-radius: var(--r-sm); padding: 12px 14px; font-size: .85rem; display: flex; flex-direction: column; gap: 4px; }
.km-res-linha { display: flex; justify-content: space-between; gap: 8px; }
.km-kit { overflow: clip; }
.km-cab { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 12px 16px; border: 0; background: none; color: inherit; text-align: left; }
.km-cab-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.km-cab-txt small, .km-sabor small { color: var(--muted); font-size: var(--fs-mini); }
.km-ponto { width: 10px; height: 10px; border-radius: 50%; }
.km-ponto.verde { background: var(--green); } .km-ponto.amarelo { background: var(--gold); } .km-ponto.vermelho { background: var(--red); }
.km-dentro { display: flex; flex-direction: column; gap: 14px; padding: 0 16px 16px; }
.km-dentro h4 { margin: 6px 0 0; padding-top: 14px; border-top: 1px solid var(--border); color: var(--brown); font-size: .95rem; }
.km-sabor { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); }
.km-sabor small { display: block; }
.km-sabor em { margin-left: 4px; padding: 1px 7px; border-radius: 99px; background: var(--orange-bg); color: var(--orange); font-size: var(--fs-mini); font-style: normal; font-weight: 800; }
.km-sabor button { width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--border2); background: none; color: var(--brown); font-size: 1.1rem; }
.km-sabor button:disabled { opacity: .35; }
.km-sabor b { min-width: 20px; text-align: center; }
.km-alerta { padding: 10px 12px; border-radius: var(--r-sm); background: var(--orange-bg); color: var(--orange); font-size: .85rem; }
.km-passo { display: flex; flex-direction: column; gap: 14px; }
.km-topo { position: sticky; top: -16px; z-index: 2; background: var(--card, #fff); padding: 12px 0 8px; border-bottom: 1px solid var(--border); }
.km-abas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.km-abas button { min-height: 40px; border: 0; border-radius: 10px; background: var(--gold-bg); color: var(--brown); font-weight: 700; font-size: var(--fs-mini); }
.km-abas button.on { background: var(--brown); color: #fff; }
.km-placar { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: .85rem; font-weight: 700; }
.km-excluir { min-height: 44px; border: 0; background: none; color: var(--red); font-weight: 700; }
.km-pos { color: var(--green); }
.km-neg { color: var(--red); }
</style>
