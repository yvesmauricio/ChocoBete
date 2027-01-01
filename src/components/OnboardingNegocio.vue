<template>
  <!-- Onboarding de negócio (P3): wizard curto só no primeiro acesso do
       Admin com banco zerado. Pular é sempre uma saída; quem já tem
       dados nunca vê (decisão em modules/onboarding.js). -->
  <div class="ob-shell" role="dialog" aria-modal="true" aria-labelledby="ob-titulo">
    <div class="ob-conteudo">
      <div class="ob-topo">
        <img :src="s.logoMarca" alt="" class="ob-logo">
        <h1 id="ob-titulo" class="ob-titulo">Vamos montar sua confeitaria</h1>
        <p class="ob-sub">Três passos rápidos. Dá para pular e preencher depois nos Ajustes.</p>
        <div class="ob-progresso" role="progressbar" aria-label="Progresso"
          :aria-valuenow="passo" aria-valuemin="1" aria-valuemax="3">
          <span :style="{ width: (passo / 3 * 100) + '%' }"></span>
        </div>
        <p class="ob-passo-rotulo">Passo {{ passo }} de 3 — {{ titulos[passo - 1] }}</p>
      </div>

      <!-- Passo 1: loja -->
      <div v-if="passo === 1" class="ob-form">
        <CampoTexto id="ob-loja" v-model="form.nome" rotulo="Nome da loja" obrigatorio
          placeholder="Ex.: Doces da Ana" autocomplete="organization" :erro="erro" />
        <CampoTexto id="ob-whats" :model-value="maskTelefone(form.whatsapp)" rotulo="WhatsApp para pedidos"
          tipo="tel" inputmode="numeric" placeholder="Ex: (21) 99999-0000" opcional
          dica="É para este número que vão os pedidos do cardápio."
          @update:model-value="v => form.whatsapp = maskTelefone(v)" />
        <CampoSelecao id="ob-pix-tipo" v-model="form.pixTipo" rotulo="Tipo da chave Pix"
          :opcoes="TIPOS_CHAVE_PIX.map(t => ({ valor: t.id, rotulo: t.nome }))" />
        <CampoTexto id="ob-pix" v-model="form.pix" rotulo="Chave Pix para receber" opcional
          autocapitalize="none" autocorrect="off"
          :placeholder="TIPOS_CHAVE_PIX.find(t => t.id === form.pixTipo)?.dica || ''"
          dica="Opcional. Vazio = o QR Pix usa o WhatsApp acima como chave de telefone." />
      </div>

      <!-- Passo 2: conta -->
      <div v-else-if="passo === 2" class="ob-form">
        <p class="ob-nota">A conta onde você recebe e paga. Com ela cadastrada, importar o extrato já classifica as entradas.</p>
        <CampoTexto id="ob-conta-nome" v-model="form.contaNome" rotulo="Nome da conta" opcional
          placeholder="Ex.: Empresa" />
        <CampoTexto id="ob-conta-banco" v-model="form.contaBanco" rotulo="Banco" opcional
          placeholder="Ex.: PagBank, Itaú, Nubank" :erro="erro" />
        <CampoSelecao id="ob-conta-natureza" v-model="form.contaNatureza" rotulo="Tipo da conta"
          modo="segmented"
          :opcoes="[{ valor: 'empresarial', rotulo: 'Empresa' }, { valor: 'pessoal', rotulo: 'Pessoal' }]" />
      </div>

      <!-- Passo 3: primeira receita ou exemplos -->
      <div v-else class="ob-form">
        <div class="ob-opcoes" role="radiogroup" aria-label="Como começar">
          <button type="button" role="radio" :aria-checked="form.comeco === 'receita'"
            class="ob-opcao" :class="{ sel: form.comeco === 'receita' }" @click="form.comeco = 'receita'">
            <strong>Criar minha primeira receita</strong>
            <small>Um produto com ingrediente principal e preço — o custo já sai calculado.</small>
          </button>
          <button type="button" role="radio" :aria-checked="form.comeco === 'exemplos'"
            class="ob-opcao" :class="{ sel: form.comeco === 'exemplos' }" @click="form.comeco = 'exemplos'">
            <strong>Explorar com exemplos</strong>
            <small>2 insumos, 1 receita e 1 cliente marcados “Exemplo”. Apaga tudo num toque no Painel, sem misturar com seus dados nem com o MEI.</small>
          </button>
          <button type="button" role="radio" :aria-checked="form.comeco === 'depois'"
            class="ob-opcao" :class="{ sel: form.comeco === 'depois' }" @click="form.comeco = 'depois'">
            <strong>Cadastrar depois</strong>
            <small>Entra direto no app; o checklist de primeiros passos guia o resto.</small>
          </button>
        </div>

        <template v-if="form.comeco === 'receita'">
          <CampoTexto id="ob-rec-nome" v-model="form.receitaNome" rotulo="Nome do produto" obrigatorio
            placeholder="Ex.: Trufa de chocolate" :erro="erro" />
          <div class="ob-grade">
            <CampoNumero id="ob-rec-preco" v-model="form.receitaPreco" rotulo="Preço de venda" prefixo="R$" moeda mostrar-zero />
            <CampoNumero id="ob-rec-rendimento" v-model="form.receitaRendimento" rotulo="Rende" sufixo="un" />
          </div>
          <CampoTexto id="ob-ing-nome" v-model="form.insumoNome" rotulo="Ingrediente principal" obrigatorio
            placeholder="Ex.: Chocolate meio amargo" />
          <div class="ob-grade">
            <CampoNumero id="ob-ing-custo" v-model="form.insumoCusto" rotulo="Paguei no pacote" prefixo="R$" moeda mostrar-zero />
            <CampoNumero id="ob-ing-pacote" v-model="form.insumoPacote" rotulo="Pacote de" sufixo="g" />
            <CampoNumero id="ob-ing-uso" v-model="form.insumoUso" rotulo="Uso na receita" sufixo="g" />
          </div>
        </template>
      </div>

      <p v-if="erroGeral" class="ob-erro" role="alert">{{ erroGeral }}</p>

      <div class="ob-acoes">
        <button v-if="passo > 1" type="button" class="ob-voltar" :disabled="salvando" @click="passo--; erro = ''">
          Voltar
        </button>
        <button type="button" class="ob-continuar" :disabled="salvando" @click="continuar">
          {{ salvando ? 'Salvando…' : passo === 3 ? 'Concluir' : 'Continuar' }}
          <i class="fas fa-arrow-right" aria-hidden="true"></i>
        </button>
      </div>
      <button type="button" class="ob-pular" :disabled="salvando" @click="pular">
        Pular por agora
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { useStore } from '../store.js'
import CampoTexto from './ui/CampoTexto.vue'
import CampoNumero from './ui/CampoNumero.vue'
import CampoSelecao from './ui/CampoSelecao.vue'
import { maskTelefone } from '../utils.js'
import { TIPOS_CHAVE_PIX, normalizarChavePix } from '../services/pixService.js'
import { validarLojaOnboarding } from '../modules/onboarding.js'
import { marcarOnboarding, criarExemplos } from '../services/onboarding.js'

const emit = defineEmits(['pronto'])
const s = useStore()

const titulos = ['Sua loja', 'Conta do banco', 'Primeiro produto']
const passo = ref(1)
const salvando = ref(false)
const erro = ref('')
const erroGeral = ref('')
const form = reactive({
  nome: '', whatsapp: '', pixTipo: 'telefone', pix: '',
  contaNome: '', contaBanco: '', contaNatureza: 'empresarial',
  comeco: 'receita',
  receitaNome: '', receitaPreco: 0, receitaRendimento: 20,
  insumoNome: '', insumoCusto: 0, insumoPacote: 1000, insumoUso: 400,
})

function validarPasso() {
  erro.value = ''
  if (passo.value === 1) {
    erro.value = validarLojaOnboarding(form)
    if (!erro.value && form.pix.trim() && !normalizarChavePix(form.pixTipo, form.pix)) {
      erro.value = 'Chave Pix incompleta para o tipo escolhido — confira ou deixe vazia por agora.'
    }
  } else if (passo.value === 2) {
    if ((form.contaNome.trim() && !form.contaBanco.trim())
      || (!form.contaNome.trim() && form.contaBanco.trim())) {
      erro.value = 'Preencha nome e banco da conta, ou deixe os dois vazios para cadastrar depois.'
    }
  } else if (form.comeco === 'receita') {
    if (!form.receitaNome.trim()) erro.value = 'Dê um nome ao produto — ou escolha outra forma de começar.'
    else if (!(Number(form.receitaPreco) > 0)) erro.value = 'Informe o preço de venda do produto.'
    else if (!(Number(form.receitaRendimento) > 0)) erro.value = 'Informe quantas unidades a receita rende.'
    else if (!form.insumoNome.trim()) erro.value = 'Informe o ingrediente principal.'
    else if (!(Number(form.insumoPacote) > 0) || !(Number(form.insumoUso) > 0)) {
      erro.value = 'Informe o tamanho do pacote e quanto usa na receita.'
    }
  }
  return !erro.value
}

async function concluir() {
  salvando.value = true
  erroGeral.value = ''
  try {
    s.saveCompany({
      nome: form.nome.trim(),
      whatsapp_pedidos: form.whatsapp,
      chave_pix: form.pix.trim(),
      chave_pix_tipo: form.pixTipo,
    })
    if (form.contaNome.trim() && form.contaBanco.trim()) {
      s.saveContasFinanceiras([{
        nome: form.contaNome.trim(), banco: form.contaBanco.trim(),
        titular: form.nome.trim(), natureza: form.contaNatureza, papel: '',
      }])
    }
    if (form.comeco === 'exemplos') {
      await criarExemplos(s)
    } else if (form.comeco === 'receita') {
      const insumo = await s.salvarProduto({
        nome: form.insumoNome.trim(), tipo: 'insumo',
        unidade_compra: 'kg', unidade_base: 'g',
        fator_conversao: Number(form.insumoPacote),
        custo_por_unidade: Number(form.insumoCusto) || 0,
        estoque_atual: 0, estoque_minimo: 0, validade: '', compra_por_valor: false,
      })
      await s.salvarReceita({
        nome: form.receitaNome.trim(), categoria: '', tamanho: '',
        eh_intermediaria: 0, eh_kit: false,
        rendimento: Number(form.receitaRendimento), unidade_rendimento: 'un',
        peso_unitario: null, preco_sugerido: Number(form.receitaPreco),
        validade_dias: null, conservacao: '', forma_id: '', foto: '',
        modo_preparo: '', descricao_comercial: '',
        ingredientes: [{ id: insumo.uuid, tipo: 'produto', quantidade: Number(form.insumoUso) }],
      })
    }
    await marcarOnboarding('concluido')
    s.notify('Confeitaria montada! O checklist no Painel mostra o próximo passo.', 'success')
    emit('pronto')
  } catch (e) {
    console.error(e)
    erroGeral.value = e?.message || 'Não foi possível salvar. Confira os campos e tente de novo.'
  } finally {
    salvando.value = false
  }
}

function continuar() {
  if (salvando.value || !validarPasso()) return
  if (passo.value < 3) { passo.value++; return }
  concluir()
}

async function pular() {
  if (salvando.value) return
  salvando.value = true
  try { await marcarOnboarding('pulado') } catch { /* entra mesmo assim */ }
  salvando.value = false
  emit('pronto')
}
</script>

<style scoped>
.ob-shell {
  position: absolute; inset: 0; z-index: var(--z-overlay); overflow-y: auto;
  background: var(--bg); display: flex; justify-content: center; padding: 32px 24px;
  padding-bottom: max(32px, env(safe-area-inset-bottom)); font-family: var(--font);
}
.ob-conteudo { width: 100%; max-width: 400px; margin: auto 0; display: flex; flex-direction: column; }
.ob-topo { text-align: center; margin-bottom: 18px; }
.ob-logo { width: 64px; height: 64px; object-fit: contain; }
.ob-titulo { margin: 6px 0; font-size: var(--fs-3xl); font-weight: 900; letter-spacing: -.02em; color: var(--brown); overflow-wrap: break-word; }
.ob-sub { margin: 0; font-size: var(--fs-md); line-height: 1.45; color: var(--muted); }
.ob-progresso { height: 8px; margin-top: 16px; border-radius: var(--r-full); background: var(--accent-soft); overflow: hidden; }
.ob-progresso span { display: block; height: 100%; border-radius: inherit; background: var(--accent); transition: width .3s ease; }
.ob-passo-rotulo { margin: 8px 0 0; font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark); }
.ob-form { display: flex; flex-direction: column; gap: 12px; }
.ob-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ob-nota { margin: 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.ob-opcoes { display: flex; flex-direction: column; gap: 10px; }
.ob-opcao {
  display: flex; flex-direction: column; gap: 2px; width: 100%; min-height: 56px;
  padding: 12px 14px; text-align: left; cursor: pointer;
  background: var(--surface); border: 1.5px solid var(--border); border-radius: var(--r-md);
  box-shadow: var(--shadow); font-family: var(--font); color: var(--text);
}
.ob-opcao.sel { border-color: var(--brown); background: var(--cream); }
.ob-opcao strong { font-size: var(--fs-md); font-weight: 800; overflow-wrap: break-word; }
.ob-opcao small { font-size: var(--fs-sm); font-weight: 600; line-height: 1.4; color: var(--muted); overflow-wrap: break-word; }
.ob-erro { margin: 14px 0 0; font-size: var(--fs-sm); font-weight: 700; line-height: 1.45; color: var(--red); }
.ob-acoes { display: flex; gap: 10px; margin-top: 20px; }
.ob-voltar {
  min-height: 54px; padding: 0 18px; border: 1.5px solid var(--border); border-radius: var(--r-md);
  background: var(--surface); cursor: pointer; font-family: var(--font);
  font-size: var(--fs-md); font-weight: 800; color: var(--muted);
}
.ob-continuar {
  flex: 1; display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 54px;
  border: 0; border-radius: var(--r-md); cursor: pointer; background: var(--brown); color: var(--surface);
  font-family: var(--font); font-size: var(--fs-xl); font-weight: 800;
}
.ob-continuar:disabled, .ob-voltar:disabled { opacity: .45; cursor: default; }
.ob-pular {
  margin-top: 8px; min-height: 44px; border: 0; background: none; cursor: pointer;
  font-family: var(--font); font-size: var(--fs-md); font-weight: 700; color: var(--muted);
  text-decoration: underline;
}
@media (prefers-reduced-motion: reduce) {
  .ob-progresso span { transition: none; }
}
</style>
