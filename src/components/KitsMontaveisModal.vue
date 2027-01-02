<template>
  <BaseModal :title="kitAberto ? (kitAberto.nome || 'Novo kit') : 'Montar Kits'" @close="voltar">
    <div ref="corpoEl" class="km-corpo">
      <p v-if="!kitAberto" class="hint">Estes são os kits prontos. Toque em um para ver e ajustar, ou crie um novo no botão abaixo. O preço de venda é sempre em reais inteiros.</p>

      <div v-for="(f, i) in lista" v-show="!kitAberto || aberto === f.id" :key="f.id" class="sheet-card km-kit">
        <button v-if="!kitAberto" type="button" class="km-cab" @click="abrir(f.id)">
          <span class="km-cab-txt">
            <strong>{{ f.nome || 'Novo kit' }}</strong>
            <small>{{ unidades(f.capacidade) }}<template v-if="resumoMontagem(f)"> · sobra {{ rs(resumoMontagem(f).sobra) }} por kit</template></small>
          </span>
          <span class="km-cab-dir">
            <span v-if="analise(f).precoMin != null" class="km-preco">
              <small v-if="analise(f).precoMax > analise(f).precoMin">a partir de</small>
              <b>{{ rs(analise(f).precoMin) }}</b>
            </span>
            <span class="km-badge" :class="'km-badge--' + (analise(f).cor || 'neutro')">{{ ROTULO_BADGE[analise(f).situacao] }}</span>
          </span>
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>

        <div v-if="aberto === f.id" class="km-dentro">
          <div class="km-topo">
            <ol class="km-passos" aria-label="Passos da montagem do kit">
              <li v-for="(a, ai) in PASSOS" :key="a.id">
                <button type="button" :aria-current="passo === a.id ? 'step' : undefined" :class="{ on: passo === a.id, feito: ai < indicePasso }" @click="irParaPasso(a.id)">
                  <span class="km-passo-n"><i v-if="ai < indicePasso" class="fas fa-check" aria-hidden="true"></i><template v-else>{{ ai + 1 }}</template></span>
                  <span>{{ a.nome }}</span>
                </button>
              </li>
            </ol>
            <div class="km-placar">
              <span class="km-ponto" :class="analise(f).cor"></span>
              <span class="km-placar-txt">
                <b>{{ resumo(f).venda }}</b>
                <span v-if="resumo(f).detalhe" class="km-placar-det" :class="resumo(f).tom">• {{ resumo(f).detalhe }}</span>
              </span>
            </div>
          </div>
          <div v-show="passo === 'caixa'" class="km-passo">
          <div class="km-intro"><b>1 · A caixa</b><span>Como chama, quantas unidades cabem e o que pode entrar?</span></div>
          <CampoTexto :id="`km-nome-${f.id}`" v-model="f.nome" rotulo="Nome do kit" placeholder="Ex.: Caixa 5 trufas 30g" />
          <CampoNumero :id="`km-capacidade-${f.id}`" v-model="f.capacidade" rotulo="Quantas unidades cabem" min="1" max="60" />

          <!-- Categorias (seleção múltipla) e foto não migram: CampoSelecao/
               BuscaChips são seleção única e não há campo de foto único. -->

        <div class="fg">
          <span class="label">Quais categorias podem entrar</span>
          <div v-if="categorias.length" class="km-chips">
            <button v-for="c in categorias" :key="c" type="button" class="chip" :class="{ active: f.categorias.includes(c) }" @click="alternarCat(f, c)">{{ c === 'Festa' ? 'Trufas festa (19g)' : c }}</button>
          </div>
          <EstadoVazio v-else variante="mini" icone="fas fa-cookie-bite" titulo="Nenhuma categoria disponível ainda"
            texto="As categorias vêm das receitas ativas no cardápio. Cadastre uma receita com preço e ative no cardápio para montar o kit.">
            <button type="button" class="btn btn-primary btn-sm" @click="emit('cadastrar-receita')">
              <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar receita
            </button>
          </EstadoVazio>
          <p v-if="categorias.length && !f.categorias.length" class="km-alerta" role="status">Escolha pelo menos uma categoria: sem ela, o kit não aparece no balcão e não salva.</p>
          <p v-else-if="categorias.length && !categorias.includes('Festa')" class="hint">Para usar trufas festa (19g), ative pelo menos uma no cardápio Festa.</p>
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
          <div class="km-intro"><b>2 · Quanto custa embalar</b><span>É o seu gasto com caixa e laço. Não é o que o cliente paga — isso é o próximo passo.</span></div>

        <CampoNumero :id="`km-custo-embalagem-${f.id}`" v-model="f.custo_embalagem" prefixo="R$" moeda
          :rotulo="temItensEmbalagem(f) ? 'Outros custos de embalagem (R$/kit)' : 'Custo das embalagens (R$/kit)'"
          :dica="temItensEmbalagem(f)
            ? 'Soma com a caixa e os extras abaixo — use só pro que não está itemizado (ex.: um laço avulso).'
            : 'Valor fechado, sem detalhar item a item. Ex.: gasta uns R$ 2,00 de caixa e laço, lança 2,00 aqui e pronto.'" />

        <div v-if="resumoMontagem(f)" class="km-montagem">
          <span>Cobrado do cliente <b>{{ rs(resumoMontagem(f).cobrado) }}</b></span>
          <span>− custo das embalagens <b>{{ rs(resumoMontagem(f).custo) }}</b></span>
          <span>= sobra <b :class="resumoMontagem(f).sobra < 0 ? 'km-neg' : 'km-pos'">{{ rs(resumoMontagem(f).sobra) }}</b></span>
        </div>

        <CampoSelecao :id="`km-caixa-${f.id}`" v-model="f.caixa_uuid" rotulo="Caixa do cadastro (opcional, custo exato)" :opcoes="opcoesCaixa" />

        <div class="fg">
          <span class="label">Laço / fita / etiqueta (opcional, custo exato)</span>
          <div v-for="(e, ei) in f.extras" :key="ei" class="km-linha">
            <CampoSelecao v-model="e.uuid" class="km-flex km-extra-sel" :opcoes="opcoesEmbalagens" />
            <CampoNumero v-model="e.qtd" class="input km-qtd" min="0" :title="'quantidade em ' + unidadeDe(e.uuid)" />
            <span class="hint">{{ unidadeDe(e.uuid) }}</span>
            <button type="button" class="btn-icon danger km-x" title="Remover extra" @click="f.extras.splice(ei, 1)"><i class="fas fa-xmark"></i></button>
          </div>
          <button type="button" class="btn-add-outline" @click="f.extras.push({ uuid: embalagens[0]?.uuid || '', qtd: 1 })" :disabled="!embalagens.length"><i class="fas fa-plus"></i> Adicionar extra</button>
        </div>

        <CampoNumero :id="`km-montagem-${f.id}`" v-model="f.montagem" rotulo="Custo do tempo de montar (R$/kit, opcional)" prefixo="R$" moeda
          dica="Só se quiser contar seu tempo como custo. Se a sobra do adicional já paga esse trabalho, deixe zerado. A mão de obra dos sabores já entra no custo deles." />


          </div>
          <div v-show="passo === 'preco'" class="km-passo">
          <div class="km-intro"><b>3 · Quanto cobrar</b><span>O que o cliente paga pela montagem, além dos sabores.</span></div>
        <!-- "Como cobrar" fica em chips: o segmented do CampoSelecao
             tem outro visual, trocar mudaria a tela. -->
        <div class="fg">
          <span class="label">Como cobrar</span>
          <div class="km-chips">
            <button type="button" class="chip" :class="{ active: f.preco_modo === 'soma' }" @click="f.preco_modo = 'soma'">Soma dos sabores + adicional</button>
            <button type="button" class="chip" :class="{ active: f.preco_modo === 'fixo' }" @click="f.preco_modo = 'fixo'">Preço fechado</button>
          </div>
        </div>

        <CampoNumero v-if="f.preco_modo === 'soma'" :id="`km-adicional-${f.id}`" v-model="f.adicional" rotulo="Adicional cobrado do cliente (R$/kit)" prefixo="R$" moeda
          dica="Somado ao preço dos sabores. Ex.: 2 trufas de R$ 7,00 + R$ 5,00 de adicional = kit de R$ 19,00. O custo das embalagens fica no passo 2 (Embalagem)." />
        <CampoNumero v-else :id="`km-preco-fixo-${f.id}`" v-model="f.preco_fixo" rotulo="Preço do kit (R$)" prefixo="R$" moeda />

        <div v-if="resumoMontagem(f)" class="km-montagem">
          <span>Cobrado do cliente <b>{{ rs(resumoMontagem(f).cobrado) }}</b></span>
          <span>− custo das embalagens <b>{{ rs(resumoMontagem(f).custo) }}</b></span>
          <span>= sobra <b :class="resumoMontagem(f).sobra < 0 ? 'km-neg' : 'km-pos'">{{ rs(resumoMontagem(f).sobra) }}</b></span>
        </div>

        <CampoNumero :id="`km-margem-${f.id}`" v-model="f.margem" rotulo="Lucro que você quer (% da venda)" min="0" max="90"
          dica="Mesma régua da margem das Receitas (boa: 50–65%), mas aqui é a meta do kit inteiro, já com caixa e extras. No Preço Certo a “sobra” é menor porque desconta custos fixos e fiado." />
            <button v-if="analise(f).sabores.length" type="button" class="btn btn-secondary btn-full" @click="aplicar(f)">
              Usar {{ R$(analise(f).sugerido) }} {{ f.preco_modo === 'fixo' ? 'como preço' : 'de adicional' }} (garante {{ f.margem }}%)
            </button>

          </div>
          <div v-show="passo === 'testar'" class="km-passo">
          <div class="km-intro"><b>4 · Montar e conferir</b><span>Escolha os sabores como a cliente faria e veja custo, preço e lucro.</span></div>
          <p v-if="!analise(f).sabores.length" class="hint">{{ categorias.length ? 'Volte ao passo 1 e escolha quais categorias podem entrar na caixa.' : 'Ainda não há categoria disponível: cadastre uma receita com preço e ative no cardápio para o kit ter sabores.' }}</p>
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
              <div class="km-res-tit">
                <b v-if="analise(f).n === f.capacidade">Caixa que você montou</b>
                <template v-else>
                  <b>Simulação de segurança (cenário de maior custo)</b>
                  <small>Calculado como se toda a caixa fosse preenchida com o item que deixa menos lucro (em geral, o mais caro).</small>
                </template>
              </div>
              <div class="km-res-linha"><span>Custo real{{ analise(f).semCusto.length ? ' (parcial)' : '' }} <small>(reposição)</small></span><b>{{ R$(analise(f).custo) }}</b></div>
              <div v-if="analise(f).custoEmbalagem > 0 || analise(f).custoMontagem > 0" class="km-res-quebra">sabores {{ R$(analise(f).custoSabores) }}<template v-if="analise(f).custoEmbalagem > 0"> + embalagens {{ R$(analise(f).custoEmbalagem) }}</template><template v-if="analise(f).custoMontagem > 0"> + tempo de montar {{ R$(analise(f).custoMontagem) }}</template></div>
              <div class="km-res-linha"><span>Mínimo sem prejuízo (inteiro)</span><b>{{ R$(Math.ceil(analise(f).custo)) }}</b></div>
              <div class="km-res-linha"><span>Preço de venda</span><b>{{ R$(analise(f).preco) }}</b></div>
              <div class="km-res-linha"><span>Lucro</span><b :class="analise(f).lucro < 0 ? 'km-neg' : 'km-pos'">{{ R$(analise(f).lucro) }}</b></div>
            </div>
          </template>

          <div v-if="presente?.kit === f.id" class="km-res">
            <CampoTexto id="km-presente-nome" v-model="presente.nome" rotulo="Nome do presente" placeholder="Ex.: Caixa de Natal" />
            <CampoNumero id="km-presente-preco" v-model="presente.preco" rotulo="Preço de venda (R$)" moeda />
            <button type="button" class="btn btn-secondary btn-full" :disabled="criando" @click="criarPresente(f)">Criar presente</button>
          </div>
          <template v-else>
            <button type="button" class="btn btn-secondary btn-full" :disabled="analise(f).n !== normalizarFormato(f).capacidade" @click="prepararPresente(f)"><i class="fas fa-gift"></i> Salvar como presente</button>
            <p v-if="analise(f).n !== normalizarFormato(f).capacidade" class="hint">Complete a caixa em "Simular a caixa" ({{ analise(f).n }} de {{ normalizarFormato(f).capacidade }}) para liberar este botão.</p>
          </template>

          </div>

          <button v-show="passo === 'caixa'" type="button" class="km-excluir" @click="excluirKit(f)"><i class="fas fa-trash"></i> Excluir este kit</button>
        </div>
      </div>

      <EstadoVazio v-if="!kitAberto && !lista.length" variante="mini" class="sheet-card km-vazio"
        icone="fas fa-gift" titulo="Nenhum kit ainda"
        :texto="categorias.length ? 'Toque em &quot;Novo kit&quot; para criar a primeira caixa.' : 'O kit é montado com os sabores do cardápio. Cadastre uma receita com preço e ative no cardápio para criar o primeiro kit.'">
        <button v-if="!categorias.length" type="button" class="btn btn-primary btn-sm" @click="emit('cadastrar-receita')">
          <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar receita
        </button>
      </EstadoVazio>

      <div v-if="!kitAberto" class="sheet-card sheet-body">
        <div class="fg">
          <span class="label">Imagem do bloco "Monte seu kit"</span>
          <p class="hint">Banner do bloco no cardápio do balcão. Sem imagem, usa a foto de um sabor. A imagem é salva assim que você escolhe.</p>
          <div class="km-capa" :class="{ 'km-capa--vazia': !capa }">
            <img v-if="capa" :src="capa" alt="" />
            <div v-else class="km-capa-vazio"><i class="fas fa-image"></i><span>Sem imagem escolhida</span></div>
            <div class="km-capa-titulo">🎁 Monte seu kit</div>
          </div>
          <div class="km-linha">
            <label class="btn btn-secondary btn-sm" :class="{ 'km-off': salvandoCapa }">
              <input type="file" accept="image/*" hidden :disabled="salvandoCapa" @change="aoEscolherCapa" />
              <i class="fas fa-camera"></i> {{ capa ? 'Trocar imagem' : 'Escolher imagem' }}
            </label>
            <button v-if="capa" type="button" class="btn btn-secondary btn-sm" :disabled="salvandoCapa" @click="removerCapa"><i class="fas fa-trash"></i> Remover</button>
          </div>
        </div>
      </div>

    </div>

    <!-- Rodapé próprio, sem RodapeSalvar: é o passo a passo
         (Voltar/Salvar/Continuar), não Cancelar/Salvar/Excluir. -->
    <template #foot>
      <button v-if="!kitAberto" type="button" class="btn btn-primary btn-full" :disabled="!categorias.length"
        :title="!categorias.length ? 'Novo kit indisponível: nenhuma categoria ativa no cardápio ainda' : 'Novo kit'" @click="adicionarKit"><i class="fas fa-plus"></i> Novo kit</button>
      <template v-else>
        <button type="button" class="btn btn-secondary km-foot-voltar" @click="passoAnterior">Voltar</button>
        <button v-if="indicePasso < PASSOS.length - 1" type="button" class="btn btn-secondary km-foot-salvar" :disabled="salvando" @click="salvarEste(kitAberto)">Salvar</button>
        <button v-if="indicePasso < PASSOS.length - 1" type="button" class="btn btn-primary km-foot-seguir" @click="proximoPasso">Continuar</button>
        <button v-else type="button" class="btn btn-primary km-foot-seguir" :disabled="salvando" @click="salvarEste(kitAberto)"><i class="fas fa-check"></i> Salvar kit</button>
      </template>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref, computed } from 'vue'
import BaseModal from './BaseModal.vue'
import CampoTexto from './ui/CampoTexto.vue'
import CampoNumero from './ui/CampoNumero.vue'
import CampoSelecao from './ui/CampoSelecao.vue'
import EstadoVazio from './ui/EstadoVazio.vue'
import { useStore } from '../store.js'
import { R$ } from '../utils.js'
import { useConfirm } from '../composables/useConfirm.js'
import { redimensionarImagem } from '../composables/useCardapio.js'
import { carregarCapaKits, salvarCapaKits, carregarKits, salvarKits, normalizarFormato, FORMATO_DEFAULT, opcoesDoFormato, motivoKitOrfao, precoDoKit, custoDoKit, custoEmbalagemKit, custoFixoKit, valorSugerido } from '../modules/kitsMontaveis.js'

// itens = itens ativos do cardápio aberto ({ uuid, nome, categoria, preco })
const props = defineProps({ itens: { type: Array, default: () => [] } })
const emit = defineEmits(['close', 'salvo', 'cadastrar-receita'])
const s = useStore()

const confirmar = useConfirm()

// lista = cópias de trabalho; salvos = o que está gravado; baseline = foto de cada kit para saber se mudou
const lista = ref([])
const salvos = ref([])
const baseline = new Map()
const clonar = (k) => JSON.parse(JSON.stringify(k))
const jsonDe = (f) => JSON.stringify(normalizarFormato(f))
const ehSalvo = (id) => salvos.value.some(k => k.id === id)
const sujo = (f) => jsonDe(f) !== baseline.get(f.id)
const salvando = ref(false)
carregarKits().then(k => {
  salvos.value = k
  lista.value = clonar(k)
  k.forEach(x => baseline.set(x.id, jsonDe(x)))
})

// Imagem do banner: grava sozinha ao trocar ou remover
const capa = ref('')
const salvandoCapa = ref(false)
async function gravarCapa(aviso) {
  salvandoCapa.value = true
  try {
    await salvarCapaKits(capa.value)
    emit('salvo', salvos.value, capa.value)
    s.notify?.(aviso, 'success')
  } catch (err) {
    s.notify?.('Não deu para salvar a imagem.', 'error')
  } finally {
    salvandoCapa.value = false
  }
}
const removerCapa = () => { capa.value = ''; gravarCapa('Imagem removida.') }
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
  catch (err) { return s.notify?.(err.message || 'Não foi possível usar essa imagem.', 'error') }
  await gravarCapa('Imagem do banner salva!')
}

const categorias = computed(() => [...new Set(props.itens.map(i => i.categoria))])
const embalagens = computed(() => (s.produtos || []).filter(p => p.tipo === 'embalagem' && p.ativo !== false))
const opcoesEmbalagens = computed(() => embalagens.value.map(p => ({ valor: p.uuid, rotulo: p.nome })))
const opcoesCaixa = computed(() => [{ valor: '', rotulo: '— nenhuma —' }, ...opcoesEmbalagens.value])
const unidadeDe = (uuid) => (s.produtos || []).find(p => p.uuid === uuid)?.unidade_base || ''
const novo = () => ({ ...FORMATO_DEFAULT(), nome: '' })

function alternarCat(f, c) {
  const i = f.categorias.indexOf(c)
  if (i >= 0) f.categorias.splice(i, 1); else f.categorias.push(c)
}

// Custo por unidade calculado uma vez (só refaz se receitas/insumos mudarem),
// e não a cada tecla digitada no cadastro do kit.
const custosSabor = computed(() => new Map((s.receitas || []).map(r => [r.uuid, r.rendimento ? s.getCustoTotal(r) / r.rendimento : 0])))
const faltandoSabor = computed(() => new Map((s.receitas || []).map(r => [r.uuid, s.getCustoInfo(r).faltando])))
const custoSabor = (uuid) => custosSabor.value.get(uuid) || 0
const custoProduto = (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(p => p.uuid === uuid)) || 0

const aberto = ref(null)
const simulacao = ref({}) // { [kitId]: { [uuid]: qtd } } — só pra conferir, não é salvo
// Lista → um kit por vez, em passo a passo (1 caixa, 2 custo, 3 preço, 4 conferir).
// Dá pra tocar num passo pra pular direto, e Salvar fica à mão em qualquer passo.
const PASSOS = [{ id: 'caixa', nome: 'Caixa' }, { id: 'embalagem', nome: 'Embalagem' }, { id: 'preco', nome: 'Preço' }, { id: 'testar', nome: 'Sabores' }]
const passo = ref('caixa')
const indicePasso = computed(() => Math.max(0, PASSOS.findIndex(a => a.id === passo.value)))
const corpoEl = ref(null)
function irParaPasso(id) {
  passo.value = id
  corpoEl.value?.closest('.modal-body')?.scrollTo({ top: 0 })
}
function proximoPasso() {
  const f = kitAberto.value
  if (passo.value === 'caixa') {
    if (!String(f?.nome || '').trim()) return s.notify?.('Dê um nome ao kit para continuar.', 'error')
    if (!(Number(f?.capacidade) >= 1)) return s.notify?.('Diga quantas unidades cabem na caixa.', 'error')
    const motivo = motivoKitOrfao(f, props.itens)
    if (motivo) return s.notify?.(motivo, 'error')
  }
  irParaPasso(PASSOS[Math.min(PASSOS.length - 1, indicePasso.value + 1)].id)
}
function passoAnterior() {
  if (indicePasso.value === 0) return voltar()
  irParaPasso(PASSOS[indicePasso.value - 1].id)
}
const kitAberto = computed(() => lista.value.find(k => k.id === aberto.value))
const abrir = (id) => { aberto.value = id; passo.value = 'caixa' }
function adicionarKit() { const k = novo(); lista.value.push(k); baseline.set(k.id, jsonDe(k)); abrir(k.id) }
// Voltar da edição: se houver alteração não salva, pergunta antes de descartar
async function voltar() {
  const f = kitAberto.value
  if (!f) return fechar()
  if (sujo(f)) {
    const ok = await confirmar.ask('Este kit tem alterações que ainda não foram salvas. Sair sem salvar?', { title: 'Sair sem salvar?', type: 'warning', confirmLabel: 'Sair sem salvar' })
    if (!ok) return
  }
  descartar(f)
}
function descartar(f) {
  const i = lista.value.findIndex(k => k.id === f.id)
  const gravado = salvos.value.find(k => k.id === f.id)
  if (i >= 0) { if (gravado) lista.value[i] = clonar(gravado); else lista.value.splice(i, 1) }
  if (presente.value?.kit === f.id) presente.value = null
  aberto.value = null
}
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
  // Quebra do custo real pra tela mostrar de onde vem (embalagem já está dentro).
  const fixoKit = custoFixoKit(f, { custoProduto })
  const custoSabores = Math.round((custo - fixoKit.custo) * 100) / 100
  const semCusto = sabores.filter(o => !(o.custo > 0)).map(o => o.nome)
  // Sabor com custo parcial (ingrediente sem preço) também é conta incompleta.
  for (const o of sabores) for (const nome of faltandoSabor.value.get(o.uuid) || []) if (!semCusto.includes(nome)) semCusto.push(nome)
  for (const uuid of [f.caixa_uuid, ...f.extras.map(e => e.uuid)]) {
    if (uuid && !(custoProduto(uuid) > 0)) semCusto.push((s.produtos || []).find(p => p.uuid === uuid)?.nome || 'embalagem')
  }
  const lucroPior = pior.length ? lucroDe(pior) : 0
  const [cor, situacao] = !sabores.length ? ['', 'sem sabores']
    : semCusto.length ? ['amarelo', 'falta custo']
    : lucroPior < 0 ? ['vermelho', 'pode dar prejuízo']
    : lucroPior < preco * f.margem / 100 - 0.005 ? ['amarelo', 'lucro abaixo da meta']
    : ['verde', 'lucro garantido']
  // Faixa de preço sem simular: caixa cheia do sabor mais barato e do mais caro (preço fechado = valor único)
  const precoCheia = (p) => precoDoKit(f, [{ preco: p, qtd: f.capacidade }])
  const precos = sabores.map(o => o.preco)
  const [precoMin, precoMax] = f.preco_modo === 'fixo' ? [precoDoKit(f, []), precoDoKit(f, [])]
    : precos.length ? [precoCheia(Math.min(...precos)), precoCheia(Math.max(...precos))] : [null, null]
  return { sabores, n, preco, custo, custoSabores, custoEmbalagem: fixoKit.custoEmbalagem, custoMontagem: fixoKit.montagem, lucro, semCusto, cor, situacao, precoMin, precoMax, sugerido: valorSugerido(f, sabores, fixo) }
}
// Uma conta por kit a cada mudança; a tela consulta várias vezes o mesmo resultado
const analises = computed(() => new Map(lista.value.map(f => [f.id, calcular(f)])))
const analise = (f) => analises.value.get(f.id)
const rs = (v) => 'R$ ' + R$(v)
const unidades = (n) => Number(n) === 1 ? '1 unidade' : `${Number(n) || 0} unidades`
const ROTULO_BADGE = { 'lucro garantido': 'Lucro OK', 'lucro abaixo da meta': 'Lucro baixo', 'falta custo': 'Falta custo', 'pode dar prejuízo': 'Risco de prejuízo', 'sem sabores': 'Sem sabores' }
const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1)
// Barra de resumo das abas: estimativa logo que há categorias; valor exato quando a caixa é simulada cheia
function resumo(f) {
  const a = analise(f)
  const cheia = a.sabores.length && a.n === normalizarFormato(f).capacidade
  if (cheia) return { venda: `Caixa montada: venda ${rs(a.preco)}`, detalhe: `lucro ${rs(a.lucro)}`, tom: a.lucro < 0 ? 'km-neg' : 'km-pos' }
  if (a.precoMin == null) return { venda: 'Escolha as categorias para estimar o preço', detalhe: '', tom: '' }
  const fixo = f.preco_modo === 'fixo'
  const faixa = a.precoMin === a.precoMax ? rs(a.precoMin) : `${rs(a.precoMin)} a ${rs(a.precoMax)}`
  const detalhe = !a.sabores.length ? 'escolha as categorias para ver o lucro' : capitalizar(a.situacao)
  return { venda: fixo ? `Venda: ${faixa}` : `Venda est.: ${faixa}`, detalhe, tom: a.cor === 'verde' ? 'km-pos' : a.cor === 'vermelho' ? 'km-neg' : '' }
}
// Cobrado (adicional) × custo das embalagens (manual + itemizado) = sobra da montagem.
// Só aparece quando os dois lados foram lançados, pra não poluir a edição.
const temItensEmbalagem = (f) => custoEmbalagemKit(normalizarFormato(f), { custoProduto }).temItens
function resumoMontagem(f) {
  const formato = normalizarFormato(f)
  if (formato.preco_modo !== 'soma' || !(formato.adicional > 0)) return null
  const custo = custoEmbalagemKit(formato, { custoProduto }).total
  if (!(custo > 0)) return null
  return { cobrado: formato.adicional, custo, sobra: Math.round((formato.adicional - custo) * 100) / 100 }
}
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

// Grava só o kit em edição; os demais ficam como já estavam gravados
async function salvarEste(raw) {
  const f = normalizarFormato(raw)
  if (!f.nome) { passo.value = 'caixa'; return s.notify?.('Dê um nome ao kit antes de salvar.', 'error') }
  const motivoOrfao = motivoKitOrfao(f, props.itens)
  if (motivoOrfao) { passo.value = 'caixa'; return s.notify?.(motivoOrfao, 'error') }
  const nova = lista.value
    .filter(k => k.id === f.id || ehSalvo(k.id))
    .map(k => k.id === f.id ? f : salvos.value.find(x => x.id === k.id))
  salvando.value = true
  try {
    await salvarKits(nova)
  } catch (err) {
    salvando.value = false
    return s.notify?.('Não deu para salvar o kit.', 'error')
  }
  salvando.value = false
  salvos.value = nova
  Object.assign(raw, clonar(f))
  baseline.set(f.id, jsonDe(f))
  s.notify?.('Kit salvo!', 'success')
  emit('salvo', salvos.value, capa.value)
  aberto.value = null
}
async function excluirKit(f) {
  const ok = await confirmar.ask(`Excluir "${f.nome || 'este kit'}"? Não dá para desfazer.`, { title: 'Excluir kit?', confirmLabel: 'Excluir', type: 'danger' })
  if (!ok) return
  const gravado = ehSalvo(f.id)
  lista.value = lista.value.filter(k => k.id !== f.id)
  aberto.value = null
  if (!gravado) return
  const nova = salvos.value.filter(k => k.id !== f.id)
  try {
    await salvarKits(nova)
    salvos.value = nova
    emit('salvo', salvos.value, capa.value)
    s.notify?.('Kit excluído.', 'success')
  } catch (err) {
    s.notify?.('Não deu para excluir o kit.', 'error')
  }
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
/* Select do extra sem rótulo: a raiz .fg do CampoSelecao não pode
   empurrar a linha (a margem de campo é dos blocos com rótulo). */
.km-extra-sel { margin-bottom: 0; }
.km-x { flex-shrink: 0; }
.km-capa { position: relative; height: 96px; border-radius: var(--r-md); overflow: hidden; background: linear-gradient(135deg, #7d3f42, var(--brown-dark)); }
.km-capa img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.km-capa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(32,15,16,.88), rgba(32,15,16,.28)); }
.km-capa-vazio { position: absolute; inset: 0; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding-right: 16px; color: rgba(255,255,255,.5); font-size: var(--fs-sm); }
.km-capa-titulo { position: absolute; left: 14px; bottom: 12px; z-index: 1; color: var(--surface); font-weight: 800; font-size: var(--fs-xl); text-transform: uppercase; letter-spacing: .05em; }
.km-foto { width: 64px; height: 64px; border-radius: var(--r-md); overflow: hidden; flex-shrink: 0; background: var(--gold-bg); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: var(--fs-3xl); }
.km-foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
.km-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.km-res { background: var(--gold-bg); border-radius: var(--r-sm); padding: 12px 14px; font-size: var(--fs-md); display: flex; flex-direction: column; gap: 4px; }
.km-res-linha { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; }
.km-res-linha > span:first-child { flex: 1 1 140px; min-width: 0; }
.km-res-quebra { color: var(--muted); font-size: var(--fs-sm); text-align: right; margin-top: -2px; }
.km-kit { overflow: clip; }
.km-cab { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; width: 100%; min-height: 64px; padding: 12px 16px; border: 0; background: none; color: inherit; text-align: left; }
.km-cab-txt { flex: 1 1 120px; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.km-cab-txt small, .km-sabor small { color: var(--muted); font-size: var(--fs-sm); }
.km-cab > i { flex-shrink: 0; color: var(--muted); font-size: var(--fs-sm); }
.km-cab-txt strong { overflow-wrap: break-word; line-height: 1.25; }
.km-cab-dir { flex: 0 1 auto; margin-left: auto; max-width: 100%; display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
.km-montagem { display: flex; flex-wrap: wrap; gap: 4px 14px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--cream); font-size: var(--fs-sm); color: var(--muted); }
.km-montagem b { color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.km-preco { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.15; }
.km-preco small { font-size: var(--fs-2xs); color: var(--muted); }
.km-preco b { font-size: var(--fs-xl); color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.km-badge { max-width: 100%; padding: 2px 9px; border-radius: var(--r-full); font-size: var(--fs-xs); font-weight: 800; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; background: var(--gold-bg); color: var(--muted); }
.km-badge--verde { background: var(--green-bg); color: var(--green); }
.km-badge--amarelo { background: var(--orange-bg); color: var(--orange); }
.km-badge--vermelho { background: var(--red-bg); color: var(--red); }
/* Delta sobre o EstadoVazio mini: cartão do modal, ícone accent e
   título forte como sempre foram. */
.km-vazio.estado-vazio { gap: 4px; padding: 24px 16px; font-size: var(--fs-xl); }
.km-vazio.estado-vazio :deep(i) { font-size: var(--fs-5xl); color: var(--accent); opacity: 1; margin-bottom: 4px; }
.km-vazio.estado-vazio :deep(h3) { font-size: var(--fs-xl); color: var(--ink); }
.km-vazio.estado-vazio :deep(p) { font-size: .83em; }
.km-off { opacity: .5; pointer-events: none; }
.km-res-tit { display: flex; flex-direction: column; gap: 2px; margin-bottom: 4px; }
.km-res-tit b { color: var(--ink); }
.km-res-tit small { color: var(--muted); line-height: 1.4; }
.km-ponto { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.km-ponto.verde { background: var(--green); } .km-ponto.amarelo { background: var(--gold); } .km-ponto.vermelho { background: var(--red); }
.km-dentro { display: flex; flex-direction: column; gap: 14px; padding: 0 16px 16px; }
.km-sabor { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--border); }
.km-sabor small { display: block; }
.km-sabor em { margin-left: 4px; padding: 1px 7px; border-radius: var(--r-full); background: var(--orange-bg); color: var(--orange); font-size: var(--fs-sm); font-style: normal; font-weight: 800; }
.km-sabor button { width: 40px; height: 40px; border-radius: 50%; border: 1.5px solid var(--border2); background: none; color: var(--brown); font-size: var(--fs-2xl); }
.km-sabor button:disabled { opacity: .35; }
.km-sabor b { min-width: 20px; text-align: center; }
.km-alerta { padding: 10px 12px; border-radius: var(--r-sm); background: var(--orange-bg); color: var(--orange); font-size: var(--fs-md); }
.km-passo { display: flex; flex-direction: column; gap: 14px; }
.km-topo { position: sticky; top: -16px; z-index: 2; background: var(--surface); padding: 12px 0 8px; border-bottom: 1px solid var(--border); }
.km-passos { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; margin: 0; padding: 0; list-style: none; }
.km-passos button { display: flex; flex-direction: column; align-items: center; gap: 3px; width: 100%; min-width: 0; padding: 6px 2px; white-space: nowrap; border: 0; border-radius: var(--r-sm); background: none; color: var(--muted); font-weight: 700; font-size: var(--fs-xs); }
.km-passo-n { display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--border2); background: var(--surface); font-size: var(--fs-sm); }
.km-passos button.on { color: var(--brown-dark); }
.km-passos button.on .km-passo-n { background: var(--accent); border-color: var(--accent); color: var(--surface); }
.km-passos button.feito { color: var(--green); }
.km-passos button.feito .km-passo-n { background: var(--green-bg); border-color: var(--green); color: var(--green); font-size: var(--fs-xs); }
.km-intro { display: flex; flex-direction: column; gap: 2px; }
.km-intro b { color: var(--brown-dark); font-size: var(--fs-lg); }
.km-intro span { color: var(--muted); font-size: var(--fs-sm); line-height: 1.4; }
.km-foot-voltar { flex: 1; min-width: 0; padding-inline: 8px; }
.km-foot-salvar { flex: 1; min-width: 0; padding-inline: 8px; }
.km-foot-seguir { flex: 1.5; min-width: 0; padding-inline: 8px; }
.km-placar { display: flex; align-items: flex-start; gap: 8px; margin-top: 8px; font-size: var(--fs-md); font-weight: 700; line-height: 1.4; }
.km-placar .km-ponto { margin-top: 5px; }
.km-placar-txt { min-width: 0; display: flex; flex-wrap: wrap; gap: 0 6px; }
.km-placar-det { font-weight: 700; color: var(--muted); }
.km-placar-det.km-pos { color: var(--green); } .km-placar-det.km-neg { color: var(--red); }
.km-excluir { min-height: 44px; border: 0; background: none; color: var(--red); font-weight: 700; }
.km-pos { color: var(--green); }
.km-neg { color: var(--red); }
</style>
