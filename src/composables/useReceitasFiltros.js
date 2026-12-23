import { ref, computed, watch } from 'vue'
import { normalizar } from '../utils.js'

// ── Constantes de domínio (fáceis de ajustar em um só lugar) ──────────────

// Abas do Nível 1.
export const TIPOS_RECEITA = Object.freeze([
  { value: 'produtos', label: 'Produtos' },
  { value: 'bases',    label: 'Bases' },
  { value: 'kits',     label: 'Kits' },
])

// Nível 3: opções da variação (Linha).
export const VARIACOES = Object.freeze([
  { value: 'todos',  label: 'Todas' },
  { value: 'padrao', label: 'Padrão' },
  { value: 'festa',  label: 'Festa' },
])

// Só estas subcategorias têm variação Padrão/Festa. Para liberar a sub-barra
// em outra (ex.: 'Brownie'), basta incluí-la aqui.
export const CATEGORIAS_COM_VARIACAO = Object.freeze(['Trufa'])

// Rótulo do chip (plural) a partir do valor salvo na receita.
export const ROTULO_CATEGORIA = Object.freeze({
  Trufa: 'Trufas', Cone: 'Cones', Barra: 'Barras', Brownie: 'Brownies',
  Bolo: 'Bolos', 'Páscoa': 'Páscoa', Presentes: 'Presentes',
})

// Filtro avançado: níveis de margem (ids vêm de modules/margem.js + 'sempreco').
export const ORDEM_MARGEM = Object.freeze(['excelente', 'boa', 'atencao', 'baixa', 'prejuizo', 'sempreco'])

/**
 * Estado e derivados dos filtros da tela de Receitas.
 *
 * Hierarquia (revelação progressiva):
 *   Nível 1  tipoAtivo       Produtos | Bases | Kits
 *   Nível 2  categoriaAtiva  subcategoria (só Produtos) — null = sem filtro
 *   Nível 3  tamanhoAtivo    Todas | Padrão | Festa (só se a subcategoria tiver variação)
 *   Avançado margemAtiva     nível de margem — null = sem filtro
 *
 * @param {Ref<Array>} receitas  lista completa (ex.: computed(() => store.receitas))
 * @param {Object} opcoes
 *   tipoDe(r)      → 'produtos' | 'bases' | 'kits'
 *   ehFesta(r)     → boolean
 *   nivelDe(r)     → id do nível de margem (só chamado se o filtro estiver em uso ou o painel avançado aberto)
 *   categorias     → valores de categoria exibidos como chips
 */
export function useReceitasFiltros(receitas, { tipoDe, ehFesta, nivelDe, categorias }) {
  const busca = ref('')
  const tipoAtivo = ref('produtos')
  const categoriaAtiva = ref(null)
  const tamanhoAtivo = ref('todos')
  const margemAtiva = ref(null)

  // Trocar de aba zera os níveis 2 e 3; trocar de subcategoria zera o nível 3.
  watch(tipoAtivo, () => { categoriaAtiva.value = null; tamanhoAtivo.value = 'todos' })
  watch(categoriaAtiva, () => { tamanhoAtivo.value = 'todos' })

  // ── Contadores do Nível 1 (sempre o total do cadastro) ──
  const contagemPorTipo = computed(() => {
    const c = { produtos: 0, bases: 0, kits: 0 }
    for (const r of receitas.value) c[tipoDe(r)]++
    return c
  })

  // ── Cadeia de filtros: tipo → busca → [margem] → categoria → tamanho ──
  const doTipo = computed(() => receitas.value.filter(r => tipoDe(r) === tipoAtivo.value))

  const porBusca = computed(() => {
    const q = normalizar(busca.value.trim())
    return q ? doTipo.value.filter(r => normalizar(r.nome).includes(q)) : doTipo.value
  })

  const aplicarMargem    = lista => margemAtiva.value ? lista.filter(r => nivelDe(r) === margemAtiva.value) : lista
  const aplicarCategoria = lista => categoriaAtiva.value ? lista.filter(r => r.categoria === categoriaAtiva.value) : lista

  const variacaoDisponivel = computed(() =>
    tipoAtivo.value === 'produtos' && CATEGORIAS_COM_VARIACAO.includes(categoriaAtiva.value)
  )
  const variacaoAplicada = computed(() => variacaoDisponivel.value && tamanhoAtivo.value !== 'todos')
  const aplicarTamanho = lista => {
    if (!variacaoAplicada.value) return lista
    return tamanhoAtivo.value === 'festa' ? lista.filter(ehFesta) : lista.filter(r => !ehFesta(r))
  }

  // Nível 2: chips com contagem (respeita busca e margem; ignora a própria categoria).
  const baseCategorias = computed(() => aplicarMargem(porBusca.value))
  const categoriasChips = computed(() => {
    const cont = {}
    for (const r of baseCategorias.value) cont[r.categoria] = (cont[r.categoria] || 0) + 1
    return categorias
      .map(valor => ({ valor, rotulo: ROTULO_CATEGORIA[valor] || valor, total: cont[valor] || 0 }))
      // Categoria vazia não ocupa espaço no scroll — exceto a que está selecionada.
      .filter(c => c.total > 0 || c.valor === categoriaAtiva.value)
  })

  // Nível 3: contagem dentro da subcategoria escolhida.
  const doCategoria = computed(() => aplicarCategoria(baseCategorias.value))
  const contagemPorTamanho = computed(() => {
    const lista = doCategoria.value
    const festa = lista.filter(ehFesta).length
    return { todos: lista.length, festa, padrao: lista.length - festa }
  })

  // Filtro avançado: contagem por nível de margem (respeita tudo, menos a própria margem).
  const contagemPorMargem = computed(() => {
    const cont = {}
    for (const r of aplicarTamanho(aplicarCategoria(porBusca.value))) {
      const n = nivelDe(r)
      cont[n] = (cont[n] || 0) + 1
    }
    return cont
  })

  const listaFiltrada = computed(() =>
    [...aplicarTamanho(doCategoria.value)].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''))
  )

  // ── Resumo dos filtros ──
  // Badge do botão de filtro: subcategoria + variação + margem (a busca tem sua própria caixa).
  const filtrosAtivosQtd = computed(() =>
    (categoriaAtiva.value ? 1 : 0) + (variacaoAplicada.value ? 1 : 0) + (margemAtiva.value ? 1 : 0)
  )
  const filtrosAtivos = computed(() => !!busca.value.trim() || filtrosAtivosQtd.value > 0)

  // Clicar de novo no chip ativo desmarca.
  function alternarCategoria(valor) {
    categoriaAtiva.value = categoriaAtiva.value === valor ? null : valor
  }

  // Limpa busca e níveis 2/3/avançado; mantém a aba (tipo) escolhida.
  function limparFiltros() {
    busca.value = ''
    categoriaAtiva.value = null
    tamanhoAtivo.value = 'todos'
    margemAtiva.value = null
  }

  return {
    // estado
    busca, tipoAtivo, categoriaAtiva, tamanhoAtivo, margemAtiva,
    // derivados
    contagemPorTipo, categoriasChips, contagemPorTamanho, contagemPorMargem,
    variacaoDisponivel, listaFiltrada, filtrosAtivosQtd, filtrosAtivos,
    // ações
    alternarCategoria, limparFiltros,
  }
}
