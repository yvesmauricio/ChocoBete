<template>
  <div class="tab-financeiro">

    <!-- ── Cabeçalho ───────────────────────────────────── -->
    <TelaHeader titulo="Financeiro">
        <!-- ── Seletor de grupo (estilo seletor, igual ao Painel) ── -->
        <div v-if="temBaseFinanceira" ref="grupoStripEl" class="seg-control fin-grupo">
          <button v-for="g in grupos" :key="g.id" class="seg-btn"
            :ref="el => setGrupoRef(el, g.id)"
            :class="{ active: grupoAtivo === g.id }"
            @click="grupoAtivo = g.id">
            {{ g.label }}
          </button>
        </div>

      <!-- ── Navegação de abas ────────────────────────── -->
      <div v-if="temBaseFinanceira" ref="abaStripEl" class="aba-nav">
        <button v-for="aba in abasVisiveis" :key="aba.id" class="aba-btn"
          :ref="el => setAbaRef(el, aba.id)"
          :class="{ active: abaAtiva === aba.id }"
          :data-id="aba.id"
          @click="abaAtiva = aba.id">
          <i :class="aba.icon"></i> {{ aba.label }}
        </button>
      </div>
    </TelaHeader>

    <!-- ═══ ABA: IMPORTAR ═══ -->
    <template v-if="abaAtiva === 'importar'">
      <div class="relatorio-wrap im-pagina">

        <header class="im-cab">
          <h3 class="im-titulo">Importar extrato</h3>
        </header>

        <div v-if="!temAlgumBancoConfigurado" class="im-card im-vazio">
          <div class="im-vazio-icone"><i class="fas fa-building-columns"></i></div>
          <strong>Nenhuma conta cadastrada</strong>
          <span>Cadastre uma conta bancária para poder importar extratos e acompanhar entradas e saídas.</span>
          <button type="button" class="btn btn-primary btn-sm mt-12" @click="cadastrarConta">
            <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
          </button>
        </div>

        <template v-else>
          <!-- Passo 1: situação de cada banco (e escolha de qual importar) -->
          <section class="im-bloco">
            <div class="im-passo-cab">
              <span v-if="situacaoBancos.length > 1" class="im-passo">1</span>
              <h4>{{ situacaoBancos.length > 1 ? 'Escolha o banco' : 'Situação do extrato' }}</h4>
            </div>
            <div class="ib-lista" role="radiogroup" aria-label="Banco do extrato">
              <button v-for="b in situacaoBancos" :key="b.id" type="button" class="ib-banco" :class="['e-' + b.estado, { active: bancoImport === b.id }]"
                role="radio" :aria-checked="bancoImport === b.id" @click="bancoImport = b.id">
                <span class="ib-ico"><i class="fas" :class="b.icone"></i></span>
                <span class="ib-info">
                  <span class="ib-topo"><strong>{{ b.nome }}</strong><span class="ib-selo" :class="'e-' + b.estado">{{ b.selo }}</span></span>
                  <span v-if="b.total" class="ib-linha">Último lançamento em {{ b.ultimaBr }} · {{ b.total }} {{ b.total === 1 ? 'lançamento' : 'lançamentos' }}</span>
                  <span v-else class="ib-linha">Nada importado ainda. Envie o extrato em {{ b.formato }}.</span>
                  <span v-if="b.dica" class="ib-dica"><i class="fas fa-lightbulb"></i> {{ b.dica }}</span>
                </span>
                <i v-if="situacaoBancos.length > 1" class="fas ib-radio" :class="bancoImport === b.id ? 'fa-circle-dot' : 'fa-circle'"></i>
              </button>
            </div>
          </section>

          <!-- Lançamentos sem categoria: contam como despesa até serem classificados -->
          <section v-if="pendClassificar.qtd" class="im-bloco">
            <div class="im-card ib-pend">
              <i class="fas fa-circle-question ib-pend-ico"></i>
              <div class="ib-pend-txt">
                <strong>{{ pendClassificar.qtd }} {{ pendClassificar.qtd === 1 ? 'lançamento sem categoria' : 'lançamentos sem categoria' }}</strong>
                <span>Somam {{ Rs(pendClassificar.valor) }} e contam como despesa do negócio até você classificar.</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" @click="abrirAClassificar()">Classificar</button>
            </div>
          </section>


          <!-- Desfazer a última importação: fica na aba (não some ao trocar de banco) -->
          <section v-if="s.ultimaImportacao?.ids?.length" class="im-bloco">
            <div class="im-card ib-desfazer">
              <i class="fas fa-rotate-left ib-desfazer-ico"></i>
              <div class="ib-pend-txt">
                <strong>Última importação: {{ s.ultimaImportacao.ids.length }} {{ s.ultimaImportacao.ids.length === 1 ? 'lançamento' : 'lançamentos' }}<template v-if="nomeBancoImportacao(s.ultimaImportacao.banco)"> do {{ nomeBancoImportacao(s.ultimaImportacao.banco) }}</template></strong>
                <span>Importou na conta ou no arquivo errado? Dá para desfazer enquanto estiver nesta sessão.</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm ib-desfazer-btn" @click="desfazerUltimaImportacao">Desfazer importação</button>
            </div>
          </section>

          <!-- Passo 2: envio do arquivo (os importadores são componentes próprios, não mudam) -->
          <section class="im-bloco">
            <div class="im-passo-cab">
              <span v-if="situacaoBancos.length > 1" class="im-passo">2</span>
              <h4>{{ bancoImport === 'itau' ? 'Envie o PDF do Itaú' : bancoImport === 'bb' ? 'Envie o CSV do Banco do Brasil' : 'Envie o CSV do PagBank' }}</h4>
            </div>
            <p class="ib-obs">Repetidos são ignorados automaticamente.</p>
            <div class="im-card im-card--painel">
              <div class="importador-panel">
                <ImportadorExtrato v-if="bancoImport === 'pagbank'" @editar-lancamento="abrirModalEdicao" @classificar-agora="abrirAClassificar()" />
                <ImportadorItau v-else-if="bancoImport === 'itau'" @classificar-agora="abrirAClassificar()" />
                <ImportadorBancoBrasil v-else-if="bancoImport === 'bb'" @classificar-agora="abrirAClassificar()" />
              </div>
            </div>
          </section>
        </template>

        <!-- Gerenciar / excluir extratos: separado e em vermelho, por ser irreversível -->
        <section v-if="s.financeiro.length" class="im-bloco">
          <div class="im-card im-card--risco">
            <button class="im-admin-toggle" :aria-expanded="mostrarExcluirBanco" @click="mostrarExcluirBanco = !mostrarExcluirBanco">
              <span class="im-admin-icone"><i class="fas fa-trash-can"></i></span>
              <span class="im-admin-txt">
                <strong>Excluir extratos importados</strong>
                <small>{{ s.financeiro.length }} {{ s.financeiro.length === 1 ? 'lançamento guardado' : 'lançamentos guardados' }}</small>
              </span>
              <i class="fas im-admin-seta" :class="mostrarExcluirBanco ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <Transition name="fade-slide">
              <div v-if="mostrarExcluirBanco" class="im-excluir">
                <p class="im-excluir-aviso"><i class="fas fa-triangle-exclamation"></i> Excluir é permanente e não dá para desfazer. Antes de confirmar, o app pergunta de novo.</p>
                <button v-for="b in bancosComLancamentos" :key="b.id" class="im-excluir-btn" @click="handleExcluirPorBanco(b.id)">
                  <span class="im-excluir-nome">{{ b.label }}</span>
                  <span class="im-excluir-qtd">{{ b.count }} {{ b.count === 1 ? 'lançamento' : 'lançamentos' }}</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
                <button class="im-excluir-btn im-excluir-btn--todos" @click="handleExcluirPorBanco('todos')">
                  <span class="im-excluir-nome">Excluir tudo</span>
                  <span class="im-excluir-qtd">{{ s.financeiro.length }} {{ s.financeiro.length === 1 ? 'lançamento' : 'lançamentos' }}</span>
                  <i class="fas fa-chevron-right"></i>
                </button>
              </div>
            </Transition>
          </div>
        </section>
      </div>
    </template>

    <template v-else-if="abaAtiva === 'lancamentos'">

      <!-- ── Resumo do mês: navegação de mês + totais (rola junto com a lista) ── -->
      <div v-if="s.financeiro.length" class="mv-resumo">
        <div v-if="mesesDisponiveis.length" class="mv-mes">
          <button class="mv-mes-btn" :disabled="!temMesMaisAntigo" aria-label="Mês anterior" @click="irParaMesMaisAntigo"><i class="fas fa-chevron-left"></i></button>
          <div class="mv-mes-centro">
            <span>{{ rotuloMes(filtroMes) }}</span><i class="fas fa-chevron-down mv-mes-caret"></i>
            <select v-model="filtroMes" aria-label="Escolher mês">
              <option value="">Todos os períodos</option>
              <option v-for="m in mesesDisponiveis" :key="m" :value="m">{{ rotuloMes(m) }}</option>
            </select>
          </div>
          <button class="mv-mes-btn" :disabled="!temMesMaisNovo" aria-label="Próximo mês" @click="irParaMesMaisNovo"><i class="fas fa-chevron-right"></i></button>
        </div>
        <div class="mv-tot">
          <div><span>Entradas</span><b class="c-green">{{ Rs(totalEntradas) }}</b></div>
          <div><span>Saídas</span><b class="c-red">{{ Rs(totalSaidas) }}</b></div>
          <div><span>Saldo</span><b :class="saldoFiltrado >= 0 ? 'c-green' : 'c-red'">{{ Rs(saldoFiltrado) }}</b></div>
        </div>
      </div>

      <!-- ── Tipo de lançamento (atalho rápido) ── -->
      <div v-if="s.financeiro.length" class="mv-seg" role="group" aria-label="Tipo de lançamento">
        <button v-for="t in TIPOS_MOV" :key="t.id" type="button" class="mv-seg-btn" :class="{ ativo: filtroNatureza === t.id }" :aria-pressed="filtroNatureza === t.id" @click="escolherTipo(t.id)">{{ t.nome }}</button>
      </div>

      <!-- ── Busca + Filtros: única linha que fica fixa ao rolar ── -->
      <div v-if="s.financeiro.length" class="lancamentos-sticky">
        <div class="mv-bar">
          <label class="mv-busca">
            <i class="fas fa-search"></i>
            <input v-model.trim="buscaDescricao" type="search" inputmode="search" enterkeyhint="search" placeholder="Buscar lançamento" autocomplete="off" />
            <button v-if="buscaDescricao" type="button" class="mv-busca-x" aria-label="Limpar busca" @click.prevent="buscaDescricao = ''"><i class="fas fa-xmark"></i></button>
          </label>
          <button type="button" class="mv-btn-filtros" :class="{ ativo: nFiltrosPainel > 0 }" aria-label="Abrir filtros" @click="painelFiltros = true">
            <i class="fas fa-sliders"></i><span>Filtros</span>
            <span v-if="nFiltrosPainel" class="mv-badge">{{ nFiltrosPainel }}</span>
          </button>
        </div>

        <!-- Filtros aplicados: contagem + etiquetas removíveis -->
        <div v-if="filtrosAtivosCount" class="mv-ativos">
          <span class="mv-count">{{ lancamentosFiltrados.length }} {{ lancamentosFiltrados.length === 1 ? 'lançamento' : 'lançamentos' }}</span>
          <div class="mv-pills">
            <button v-if="filtroBanco" type="button" class="mv-pill" @click="filtroBanco = ''">{{ bancoAtivoLabel }} <i class="fas fa-xmark"></i></button>
            <button v-if="filtroCategoria" type="button" class="mv-pill" @click="filtroCategoria = ''">{{ filtroCategoria }} <i class="fas fa-xmark"></i></button>
          </div>
          <button type="button" class="mv-limpar" @click="limparFiltros">Limpar</button>
        </div>
      </div><!-- fim .lancamentos-sticky -->

      <!-- Dica de seleção (só quando NÃO está no modo seleção) -->
      <div v-if="!modoSelecao && lancamentosFiltrados.length" class="selecao-dica">
        <i class="fas fa-hand-pointer"></i> Segure um item para selecionar vários
      </div>

      <!-- Barra de seleção em lote (quando ativa) -->
      <div v-if="modoSelecao" class="selecao-bar">
        <button class="sel-all-btn" @click="toggleSelecionarTodos">
          <i :class="todosSelecionados ? 'fas fa-square-check' : 'far fa-square'"></i>
          {{ todosSelecionados ? 'Desmarcar' : `Todos (${lancamentosFiltrados.length})` }}
        </button>
        <span v-if="selecionados.size" class="sel-count">{{ selecionados.size }} sel.</span>
        <button class="sel-fechar-btn" aria-label="Sair da seleção" @click="toggleSelecao"><i class="fas fa-xmark"></i></button>
      </div>

      <!-- Transferências internas: linha discreta, não ocupa espaço grande -->
      <button v-if="transInternasCount && !filtroCategoria"
        class="trans-interna-hint"
        @click="selecionarCategoria('Transferência Interna')">
        <i class="fas fa-arrow-right-arrow-left"></i>
        {{ transInternasCount }} {{ transInternasCount === 1 ? 'transferência interna oculta' : 'transferências internas ocultas' }} · toque para ver
      </button>

      <!-- Vazio -->
      <EstadoVazio v-if="!lancamentosFiltrados.length" variante="cartao" icone="fas fa-inbox"
        titulo="Nenhum lançamento"
        :texto="!s.financeiro.length
          ? (temAlgumBancoConfigurado
            ? 'Sua conta já está cadastrada. Importe o primeiro extrato para ver entradas, saídas e saldo aqui.'
            : 'Cadastre uma conta bancária e importe o extrato para acompanhar entradas, saídas e saldo aqui.')
          : 'Nada com esses filtros. Ajuste a busca ou limpe os filtros para ver os lançamentos.'">
        <button v-if="!s.financeiro.length && !temAlgumBancoConfigurado" type="button" class="btn btn-primary btn-sm mt-12" @click="cadastrarConta">
          <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
        </button>
        <button v-else-if="!s.financeiro.length" type="button" class="btn btn-primary btn-sm mt-12" @click="abaAtiva = 'importar'">
          <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
        </button>
        <button v-else type="button" class="btn btn-secondary btn-sm mt-12" @click="limparFiltros">
          <i class="fas fa-rotate-left" aria-hidden="true"></i> Limpar filtros
        </button>
      </EstadoVazio>

      <!-- Lista simplificada -->
      <div v-else class="lancamentos-list">
        <FinanceListRow v-for="item in lancamentosFiltrados" :key="item.id"
          :variant="item.natureza"
          :selected="selecionados.has(item.id)"
          :muted="item.natureza === 'interna'"
          class="lancamento-row"
          :class="{
            'row-interna': item.natureza === 'interna',
            'row-operacional': item.natureza === 'operacional',
            'row-pessoal': item.natureza === 'pessoal',
            'row-entrada': item.natureza === 'entrada',
            'row-selected': selecionados.has(item.id),
            'modo-selecao': modoSelecao
          }"
          @click="modoSelecao ? toggleItem(item.id) : abrirModalEdicao(item)"
          @touchstart.passive="iniciarLongPress(item)"
          @touchend.passive="cancelarLongPress"
          @touchmove.passive="cancelarLongPress">

          <!-- Checkbox modo seleção -->
          <div v-if="modoSelecao" class="row-check">
            <i :class="selecionados.has(item.id) ? 'fas fa-square-check' : 'far fa-square'"></i>
          </div>

          <div class="row-left">
            <div class="row-title">{{ capitalizarDescricao(item.descricao) }}</div>
            <div class="row-subtitle">
              <span class="fl-data">{{ formatarData(item.data) }}</span>
              <span class="badge">{{ item.categoria }}</span>
              <span class="fl-banco" :title="item.banco === 'itau' ? 'Itaú' : item.banco === 'bb' ? 'Banco do Brasil' : 'PagBank'"><span class="fl-dot">·</span> <span class="fl-banco-nome">{{ item.banco === 'itau' ? 'Itaú' : item.banco === 'bb' ? 'BB' : 'PagBank' }}</span><span class="fl-banco-sigla">{{ item.banco === 'itau' ? 'IT' : item.banco === 'bb' ? 'BB' : 'PB' }}</span></span>
            </div>
          </div>
          <div class="row-right" :class="item.valor >= 0 ? 'green' : 'red'">
            {{ item.valor >= 0 ? '+' : '−' }}{{ R$(Math.abs(item.valor)) }}
          </div>
        </FinanceListRow>
      </div>

      <!-- ── Painel de filtros ── -->
      <BaseModal v-if="painelFiltros" title="Filtros" @close="painelFiltros = false">
        <div class="mv-painel">
          <div class="mv-sec">
            <div class="mv-sec-tit">Tipo</div>
            <div class="mv-chips">
              <button v-for="t in TIPOS_MOV" :key="t.id" type="button" class="mv-chip" :class="{ ativo: filtroNatureza === t.id }" @click="escolherTipo(t.id)">{{ t.nome }}</button>
            </div>
          </div>

          <div v-if="filtrosBanco.length > 2" class="mv-sec">
            <div class="mv-sec-tit">Banco</div>
            <div class="mv-chips">
              <button v-for="b in filtrosBanco" :key="b.id" type="button" class="mv-chip" :class="{ ativo: filtroBanco === b.id }" @click="filtroBanco = b.id">{{ b.label }}</button>
            </div>
          </div>

          <div class="mv-sec mv-sec--lista">
            <div class="mv-sec-tit">Categoria</div>
            <div class="cat-list mv-cats">
              <button class="cat-list-item" :class="{ active: !filtroCategoria }" @click="selecionarCategoria('')">
                <i class="fas fa-layer-group cat-list-icon"></i><span>Todas as categorias</span>
                <i v-if="!filtroCategoria" class="fas fa-check cat-list-check"></i>
              </button>
              <template v-for="grupo in gruposCategoriasFiltro" :key="grupo.nome">
                <div class="cat-list-grupo">{{ grupo.nome }}</div>
                <button v-for="cat in grupo.categorias" :key="cat.nome" class="cat-list-item" :class="{ active: filtroCategoria === cat.nome }" @click="selecionarCategoria(cat.nome)">
                  <i class="fas cat-list-icon" :class="cat.icon"></i><span>{{ cat.nome }}</span>
                  <i v-if="filtroCategoria === cat.nome" class="fas fa-check cat-list-check"></i>
                </button>
              </template>
            </div>
          </div>
        </div>
        <template #foot>
          <button type="button" class="btn btn-secondary" :disabled="!filtrosAtivosCount" @click="limparFiltros">Limpar</button>
          <button type="button" class="btn btn-primary mv-foot-ver" @click="painelFiltros = false">Ver {{ lancamentosFiltrados.length }} {{ lancamentosFiltrados.length === 1 ? 'lançamento' : 'lançamentos' }}</button>
        </template>
      </BaseModal>
    </template>

    <!-- ═══ ABA: MENSAL ═══ -->
    <!-- ═══ ABA: FIADO × À VISTA (conciliação do extrato com a Caderneta) ═══ -->
    <template v-else-if="abaAtiva === 'vendas'">
      <div class="relatorio-wrap">
        <ConciliacaoVendas @importar="abaAtiva = 'importar'" />
      </div>
    </template>

    <!-- ═══ ABA: CAIXA E CUSTOS (fôlego, DAS, custos fixos reais, custo real) ═══ -->
    <template v-else-if="abaAtiva === 'caixa'">
      <div class="relatorio-wrap">
        <SaudeFinanceira @importar="abaAtiva = 'importar'" />
      </div>
    </template>

    <template v-else-if="abaAtiva === 'mensal'">
      <div class="relatorio-wrap rs-pagina">

        <!-- ── Período (mês compartilhado com Movimentações) ── -->
        <div v-if="mesesDisponiveis.length" class="rs-periodo">
          <div class="rs-seg" role="group" aria-label="Tipo de período">
            <button type="button" class="rs-seg-btn" :class="{ ativo: modoMensal === 'mes' }" :aria-pressed="modoMensal === 'mes'" @click="modoMensal = 'mes'">Mês</button>
            <button type="button" class="rs-seg-btn" :class="{ ativo: modoMensal === 'ano' }" :aria-pressed="modoMensal === 'ano'" @click="modoMensal = 'ano'">Ano</button>
          </div>
          <div class="rs-nav">
            <button type="button" class="rs-nav-btn" :disabled="!temAnterior" aria-label="Período anterior" @click="periodoAnterior"><i class="fas fa-chevron-left"></i></button>
            <div class="rs-nav-centro">
              <span>{{ modoMensal === 'mes' ? rotuloMes(mesFiltroMensal) : anoFiltroMensal }}</span><i class="fas fa-chevron-down rs-nav-caret"></i>
              <select v-if="modoMensal === 'mes'" v-model="mesFiltroMensal" aria-label="Escolher mês">
                <option v-for="m in mesesDisponiveis" :key="m" :value="m">{{ rotuloMes(m) }}</option>
              </select>
              <select v-else v-model="anoFiltroMensal" aria-label="Escolher ano">
                <option v-for="a in anosDisponiveis" :key="a" :value="a">{{ a }}</option>
              </select>
            </div>
            <button type="button" class="rs-nav-btn" :disabled="!temProximo" aria-label="Próximo período" @click="periodoProximo"><i class="fas fa-chevron-right"></i></button>
          </div>
        </div>

        <div v-if="!resumo" class="rs-vazio">
          <i class="fas fa-inbox"></i>
          <b>{{ s.financeiro.length ? 'Sem lançamentos neste período' : 'Nenhum lançamento ainda' }}</b>
          <span>{{ s.financeiro.length
            ? `Importe um extrato ou escolha outro ${modoMensal === 'mes' ? 'mês' : 'ano'}.`
            : (temAlgumBancoConfigurado ? 'Importe o primeiro extrato para ver o resumo do mês aqui.' : 'Cadastre uma conta e importe o extrato para ver o resumo do mês aqui.') }}</span>
          <button v-if="!s.financeiro.length && !temAlgumBancoConfigurado" type="button" class="btn btn-primary btn-sm mt-12" @click="cadastrarConta">
            <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
          </button>
          <button v-else type="button" class="btn btn-primary btn-sm mt-12" @click="abaAtiva = 'importar'">
            <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
          </button>
        </div>

        <template v-else>
          <!-- ── Resultado em destaque ── -->
          <section class="rs-hero" :class="resumo.saldo_mes >= 0 ? 'ok' : 'neg'">
            <div class="rs-hero-rot">{{ resumo.saldo_mes >= 0 ? 'Sobrou' : 'Faltou' }} em {{ modoMensal === 'mes' ? nomeMesSozinho : anoFiltroMensal }}</div>
            <div class="rs-hero-val">{{ Rs(Math.abs(resumo.saldo_mes)) }}</div>
            <div v-if="variacao" class="rs-var" :class="variacao.pct >= 0 ? 'sobe' : 'desce'">
              <i class="fas" :class="variacao.pct >= 0 ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'"></i>
              Receita MEI {{ variacao.pct >= 0 ? '+' : '' }}{{ variacao.pct }}% em relação a {{ variacao.contra }}
            </div>
            <div v-else-if="emAndamento" class="rs-var neutro"><i class="fas fa-hourglass-half"></i> {{ modoMensal === 'mes' ? 'Mês em andamento' : 'Ano em andamento' }} — a comparação aparece quando fechar</div>
            <p class="rs-conta">Tudo que entrou no banco − despesas do negócio − despesas pessoais.</p>
          </section>

          <!-- ── Para onde foi o dinheiro ── -->
          <section class="rs-card">
            <div class="rs-linha">
              <div class="rs-linha-txt">
                <span><i class="rs-ponto verde"></i> Receita MEI</span>
                <small v-if="canalTexto">{{ canalTexto }}</small>
              </div>
              <b class="c-green">{{ Rs(resumo.receitas_mei) }}</b>
            </div>
            <div class="rs-linha">
              <div class="rs-linha-txt"><span><i class="rs-ponto vermelho"></i> Despesas do negócio</span><small v-if="uso">{{ uso.op }}% do que entrou</small></div>
              <b class="c-red">{{ Rs(resumo.saidas_operacionais) }}</b>
            </div>
            <div class="rs-linha">
              <div class="rs-linha-txt"><span><i class="rs-ponto vermelho"></i> Despesas pessoais</span><small v-if="uso">{{ uso.pes }}% do que entrou</small><small v-if="uso?.deficit" class="rs-deficit">Gastou mais do que entrou</small></div>
              <b class="c-red">{{ Rs(resumo.saidas_pessoais) }}</b>
            </div>

            <button type="button" class="rs-toggle" :aria-expanded="!!detalhesMensalAbertos[chaveDetalhe]" @click="toggleDetalhesMensal(chaveDetalhe)">
              {{ detalhesMensalAbertos[chaveDetalhe] ? 'Esconder' : 'Ver' }} a conta completa <i class="fas" :class="detalhesMensalAbertos[chaveDetalhe] ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <div v-if="detalhesMensalAbertos[chaveDetalhe]" class="rs-detalhe">
              <div class="rs-det-linha"><span>Entrou no banco</span><b>{{ Rs(resumo.entradas) }}</b></div>
              <div class="rs-det-linha sub"><span>Receita MEI</span><b>{{ Rs(resumo.receitas_mei) }}</b></div>
              <div v-if="resumo.rendimento_financeiro > 0" class="rs-det-linha sub"><span>Rendimento financeiro</span><b>{{ Rs(resumo.rendimento_financeiro) }}</b></div>
              <div v-if="resumo.outras_entradas_nao_mei > 0" class="rs-det-linha sub"><span>Outras entradas (não são do MEI)</span><b>{{ Rs(resumo.outras_entradas_nao_mei) }}</b></div>
              <div class="rs-det-linha"><span>− Despesas do negócio</span><b class="c-red">{{ Rs(resumo.saidas_operacionais) }}</b></div>
              <div class="rs-det-linha"><span>− Despesas pessoais</span><b class="c-red">{{ Rs(resumo.saidas_pessoais) }}</b></div>
              <div class="rs-det-linha total"><span>= {{ resumo.saldo_mes >= 0 ? 'Sobrou' : 'Faltou' }}</span><b :class="resumo.saldo_mes >= 0 ? 'c-green' : 'c-red'">{{ Rs(Math.abs(resumo.saldo_mes)) }}</b></div>
              <div class="rs-det-sep"></div>
              <div class="rs-det-linha"><span>Resultado do negócio</span><b :class="resumo.saldo_operacional >= 0 ? 'c-green' : 'c-red'">{{ Rs(resumo.saldo_operacional) }}</b></div>
              <p class="rs-det-nota">É só a Receita MEI menos as despesas do negócio, sem contar entradas e gastos pessoais. Mostra se as vendas pagam o negócio.</p>
            </div>
          </section>

          <!-- ── Ano: gráfico mês a mês ── -->
          <section v-if="modoMensal === 'ano' && grafico" class="rs-bloco">
            <div class="rs-bloco-tit">Mês a mês</div>
            <div class="rs-grafico-box">
              <svg :viewBox="`0 0 ${grafico.W} ${grafico.H}`" class="rs-grafico" role="img" aria-label="Receita MEI e despesas de cada mês do ano">
                <text class="max" x="4" y="10">{{ Rs(grafico.max) }}</text>
                <line class="base" x1="0" :x2="grafico.W" :y1="grafico.T + grafico.ch" :y2="grafico.T + grafico.ch" />
                <g v-for="g in grafico.barras" :key="g.m" class="col" :class="{ vazio: !g.tem }" @click="g.tem && irParaMes(g.ref)">
                  <rect class="hit" :x="g.slotX" y="0" :width="g.slot" :height="grafico.H" />
                  <rect class="b-rec" :x="g.rx" :y="g.base - g.rh" :width="g.w" :height="Math.max(g.rh, g.tem ? 1 : 0)" rx="2" />
                  <rect class="b-desp" :x="g.dx" :y="g.base - g.dh" :width="g.w" :height="Math.max(g.dh, g.tem ? 1 : 0)" rx="2" />
                  <text class="mes" :x="g.cx" :y="grafico.H - 6" text-anchor="middle">{{ g.letra }}</text>
                </g>
              </svg>
              <div class="rs-leg"><span><i class="b-rec"></i> Receita MEI</span><span><i class="b-desp"></i> Despesas</span><span class="dica">Toque num mês para abrir</span></div>
            </div>
            <div class="rs-meses">
              <button v-for="m in mesesDoAnoVisiveis" :key="m.ref" type="button" class="rs-mes" @click="irParaMes(m.ref)">
                <span class="rs-mes-nome">{{ m.nome }}</span>
                <span class="rs-mes-rec">{{ Rs(m.receita) }}</span>
                <span class="rs-mes-desp">{{ Rs(m.despesa) }}</span>
                <b class="rs-mes-sobra" :class="m.sobra >= 0 ? 'c-green' : 'c-red'">{{ m.sobra >= 0 ? '+' : '−' }}{{ Rs(Math.abs(m.sobra)) }}</b>
              </button>
            </div>
            <button v-if="mesesDoAno.length > 6" type="button" class="rs-mais" @click="verTodosMeses = !verTodosMeses">
              {{ verTodosMeses ? 'Mostrar menos' : `Ver todos os ${mesesDoAno.length} meses` }} <i class="fas" :class="verTodosMeses ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
          </section>
        </template>

        <!-- ── Categorias: maiores primeiro; toque abre as Movimentações filtradas ── -->
        <section v-if="resumo" class="rs-bloco">
          <div class="rs-bloco-cab">
            <div class="rs-bloco-tit">Por categoria</div>
            <div class="rs-seg rs-seg--mini" role="group" aria-label="Saídas ou entradas">
              <button type="button" class="rs-seg-btn" :class="{ ativo: catTipo === 'saidas' }" @click="catTipo = 'saidas'">Saídas</button>
              <button type="button" class="rs-seg-btn" :class="{ ativo: catTipo === 'entradas' }" @click="catTipo = 'entradas'">Entradas</button>
            </div>
          </div>
          <div v-if="!catLista.length" class="rs-nada">Nada neste grupo no período.</div>
          <div v-else class="rs-cats">
            <button v-for="c in catVisiveis" :key="c.categoria" type="button" class="rs-cat" @click="verMovimentacoes({ categoria: c.categoria })">
              <span class="rs-cat-info">
                <span class="rs-cat-nome">{{ c.categoria }}</span>
                <span class="rs-cat-sub">{{ c.quantidade }} {{ c.quantidade === 1 ? 'lançamento' : 'lançamentos' }} · {{ c.pct }}%</span>
              </span>
              <b class="rs-cat-valor">{{ Rs(c.total) }}</b>
              <i class="fas fa-chevron-right rs-cat-chev"></i>
              <span class="rs-cat-barra"><i :class="catTipo" :style="{ width: Math.max(c.pct, 2) + '%' }"></i></span>
            </button>
          </div>
          <button v-if="catLista.length > 5" type="button" class="rs-mais" @click="verTodasCats = !verTodasCats">
            {{ verTodasCats ? 'Mostrar menos' : `Ver todas (${catLista.length})` }} <i class="fas" :class="verTodasCats ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>
        </section>

        <!-- ── Por banco ── -->
        <section v-if="resumo && bancosResumo.length" class="rs-bloco">
          <div class="rs-bloco-tit">Por banco</div>
          <div class="rs-bancos">
            <button v-for="bk in bancosResumo" :key="bk.id" type="button" class="rs-banco" :class="'b-' + bk.id" @click="verMovimentacoes({ banco: bk.id })">
              <span class="rs-banco-nome"><i class="fas" :class="bk.icon"></i> {{ bk.nome }}</span>
              <b :class="bk.saldo >= 0 ? 'c-green' : 'c-red'">{{ Rs(bk.saldo) }}</b>
              <small>entrou {{ Rs(bk.receitas) }} · saiu {{ Rs(bk.saidas) }}</small>
            </button>
          </div>
        </section>

      </div>
    </template>

    <!-- ═══ ABA: META DE RETIRADA ═══ -->
    <template v-else-if="abaAtiva === 'mao-de-obra'">
      <div class="relatorio-wrap mt-pagina">

        <div v-if="!itemMeta" class="mo-vazio">
          <i class="fas fa-chart-simple"></i><strong>Nenhum dado financeiro ainda</strong>
          <span>{{ temAlgumBancoConfigurado ? 'Importe um extrato para ver aqui a retirada segura de cada mês.' : 'Cadastre uma conta e importe um extrato para ver aqui a retirada segura de cada mês.' }}</span>
          <button v-if="!temAlgumBancoConfigurado" type="button" class="btn btn-primary btn-sm mt-12" @click="cadastrarConta">
            <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
          </button>
          <button v-else type="button" class="btn btn-primary btn-sm mt-12" @click="abaAtiva = 'importar'">
            <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
          </button>
        </div>

        <template v-else>
          <!-- Mês (o mesmo das Movimentações e do Resumo) -->
          <div class="mt-nav">
            <button type="button" class="mt-nav-btn" :disabled="!temMetaAnterior" aria-label="Mês anterior" @click="metaAnterior"><i class="fas fa-chevron-left"></i></button>
            <div class="mt-nav-centro">
              <span>{{ rotuloMes(mesMeta) }}</span><i class="fas fa-chevron-down mt-nav-caret"></i>
              <select v-model="mesMeta" aria-label="Escolher mês">
                <option v-for="m in mesesMeta" :key="m" :value="m">{{ rotuloMes(m) }}</option>
              </select>
            </div>
            <button type="button" class="mt-nav-btn" :disabled="!temMetaProximo" aria-label="Próximo mês" @click="metaProximo"><i class="fas fa-chevron-right"></i></button>
          </div>

          <!-- Resultado do mês -->
          <section class="mt-hero" :class="'s-' + statusMeta">
            <div class="mt-hero-topo">
              <span class="mt-hero-rot">Retirada segura</span>
              <span class="mt-selo">{{ ROTULO_STATUS_META[statusMeta] }}</span>
            </div>
            <div class="mt-hero-val">{{ Rs(Math.max(0, seguraMes)) }}</div>
            <template v-if="metaDoMes > 0">
              <div class="mt-barra" role="img" :aria-label="`${pctMeta}% da meta`"><div class="mt-barra-fill" :style="{ width: pctMeta + '%' }"></div></div>
              <div class="mt-meta-linha">
                <span>{{ pctMeta }}% da meta de {{ Rs(metaDoMes) }}</span>
                <b v-if="seguraMes < metaDoMes">Falta {{ Rs(metaDoMes - Math.max(0, seguraMes)) }}</b>
                <b v-else>Meta batida</b>
              </div>
            </template>
            <div v-else class="mt-meta-linha"><span>Defina a meta para acompanhar o progresso.</span></div>
            <p class="mt-msg">{{ mensagemMeta }}</p>
            <div v-if="metaEmAndamento" class="mt-andamento"><i class="fas fa-hourglass-half"></i> Mês em andamento: o valor sobe conforme as vendas entram.</div>
          </section>

          <div v-if="retiradoMesSel > 0" class="mt-duo">
            <div><span>Já retirado</span><b>{{ Rs(retiradoMesSel) }}</b></div>
            <div><span>Ainda disponível</span><b :class="disponivelMes > 0 ? 'c-green' : 'c-red'">{{ Rs(Math.max(0, disponivelMes)) }}</b></div>
          </div>

          <div v-if="itemMeta.a_classificar_qtd > 0" class="mt-classif">
            <i class="fas fa-circle-question"></i>
            <span>{{ itemMeta.a_classificar_qtd }} {{ itemMeta.a_classificar_qtd === 1 ? 'lançamento' : 'lançamentos' }} ({{ Rs(itemMeta.a_classificar_valor) }}) em "A classificar": entradas ficam fora da receita MEI e saídas contam como despesa até você revisar. Se forem venda ou retirada, classifique (o app aprende a descrição).</span>
            <button type="button" class="btn btn-secondary btn-sm" @click="abrirAClassificar(mesMeta)">Classificar</button>
          </div>

          <!-- A conta, escondida até pedir -->
          <section class="mt-card">
            <button type="button" class="mt-toggle" :aria-expanded="!!detalhesAbertos[itemMeta.mes_ref]" @click="toggleDetalhesMes(itemMeta.mes_ref)">
              <span><i class="fas fa-calculator"></i> Ver como foi calculado</span>
              <i class="fas" :class="detalhesAbertos[itemMeta.mes_ref] ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <Transition name="fade-slide">
              <div v-if="detalhesAbertos[itemMeta.mes_ref]" class="mt-conta">
                <div class="mt-conta-linha"><span>Vendas</span><b class="c-green">{{ Rs(itemMeta.receitas_reais_banco) }}</b></div>
                <div class="mt-conta-linha sub"><span>− Despesas do negócio</span><b class="c-red">{{ Rs(itemMeta.despesas_reais_banco) }}</b></div>
                <div class="mt-conta-linha sub"><span>− Reserva (giro)</span><b class="c-orange">{{ Rs(s.reservaGiroEm(itemMeta.mes_ref)) }}</b></div>
                <div class="mt-conta-linha total"><span>= Retirada segura</span><b :class="seguraMes >= 0 ? 'c-green' : 'c-red'">{{ Rs(seguraMes) }}</b></div>
                <template v-if="retiradoMesSel > 0">
                  <div class="mt-conta-linha sub"><span>− Já retirado no mês</span><b class="c-orange">{{ Rs(retiradoMesSel) }}</b></div>
                  <div class="mt-conta-linha total"><span>= Ainda disponível</span><b :class="disponivelMes >= 0 ? 'c-green' : 'c-red'">{{ Rs(disponivelMes) }}</b></div>
                </template>
                <p class="mt-nota">A retirada segura não é o saldo do banco: é o que o negócio gerou no mês (vendas − despesas do negócio) menos a reserva para a próxima compra de insumos.</p>
              </div>
            </Transition>
          </section>

          <!-- Histórico: toque numa barra para abrir o mês -->
          <section v-if="graficoMeta" class="mt-bloco">
            <div class="mt-bloco-tit">Últimos meses</div>
            <div class="mt-grafico-box">
              <svg :viewBox="`0 0 ${graficoMeta.W} ${graficoMeta.H}`" class="mt-grafico" role="img" aria-label="Retirada segura de cada mês comparada com a meta">
                <text class="max" x="4" y="10">{{ Rs(graficoMeta.max) }}</text>
                <line class="base" x1="0" :x2="graficoMeta.W" :y1="graficoMeta.base" :y2="graficoMeta.base" />
                <g v-for="g in graficoMeta.barras" :key="g.ref" class="col" :class="{ sel: g.ref === mesMeta }" @click="mesMeta = g.ref">
                  <rect class="hit" :x="g.slotX" y="0" :width="g.slot" :height="graficoMeta.H" />
                  <rect class="bar" :class="'s-' + g.status" :x="g.x" :y="g.y" :width="g.w" :height="Math.max(g.h, 1)" rx="2" />
                  <line v-if="g.meta > 0" class="meta" :x1="g.x - 3" :x2="g.x + g.w + 3" :y1="g.yMeta" :y2="g.yMeta" />
                  <text class="mes" :x="g.cx" :y="graficoMeta.H - 6" text-anchor="middle">{{ g.rotulo }}</text>
                </g>
              </svg>
              <div class="mt-leg">
                <span><i class="b-ok"></i> Meta batida</span>
                <span><i class="b-parcial"></i> Abaixo da meta</span>
                <span><i class="tracinho"></i> Meta do mês</span>
              </div>
            </div>
            <p v-if="resumoHistorico" class="mt-hist">{{ resumoHistorico }}</p>
          </section>
        </template>

        <!-- Meta e giro: onde se ajusta (vale do mês atual em diante).
             Sem dado financeiro, o bloco zerado some: aparece com o
             primeiro extrato, junto da retirada segura. -->
        <section v-if="itemMeta" class="mt-bloco">
          <div class="mt-bloco-tit">Meta e reserva</div>
          <div class="mt-config">
            <div class="mt-cfg-linha">
              <div><span>Meta de retirada</span><small>Quanto você quer tirar por mês</small></div>
              <b>{{ Rs(s.company.meta_salario_mensal) }}</b>
            </div>
            <div class="mt-cfg-linha">
              <div><span>Giro de segurança</span><small>{{ giroTexto }}</small></div>
              <b class="c-orange">{{ Rs(giroValor) }}</b>
            </div>
            <button type="button" class="mt-cfg-btn" @click="abrirModalMeta"><i class="fas fa-pen"></i> Ajustar meta e giro</button>
          </div>
        </section>

      </div>

      <BaseModal v-if="modalMeta" title="Meta e giro" @close="modalMeta = false">
        <div class="mt-modal">
          <div class="mt-campo">
            <label for="mt-meta">Meta de retirada mensal</label>
            <div class="mt-input"><span>R$</span><CampoMoeda id="mt-meta" v-model="formMeta.meta" placeholder="0,00" /></div>
            <small>Quanto você quer tirar por mês. Vale do mês atual em diante: os meses passados continuam com o valor da época.</small>
          </div>
          <div class="mt-campo">
            <label for="mt-giro">Giro de segurança fixo <em>(opcional)</em></label>
            <div class="mt-input"><span>R$</span><CampoMoeda id="mt-giro" v-model="formMeta.giro" placeholder="0,00" /></div>
            <small>Valor reservado para a próxima compra de insumos. Deixe vazio para o app calcular pela média dos seus gastos com insumos. Mesma regra: vale de agora em diante.</small>
          </div>
        </div>
        <template #foot>
          <button type="button" class="btn btn-secondary" @click="modalMeta = false">Cancelar</button>
          <button type="button" class="btn btn-primary mt-foot-salvar" @click="salvarMeta"><i class="fas fa-check"></i> Salvar</button>
        </template>
      </BaseModal>
    </template>

    <!-- ═══ ABA: ANUAL ═══ -->
    <template v-else-if="abaAtiva === 'anual'">
      <div class="relatorio-wrap an-pagina">

        <header class="an-cab">
          <h3 class="an-titulo">Resumo do ano</h3>
          <p class="an-desc">Quanto entrou, quanto saiu e o que sobrou em cada ano.</p>
        </header>

        <!-- Seletor de ano -->
        <div v-if="relatorioAnualMeses.length" class="an-anos" role="radiogroup" aria-label="Ano">
          <button v-for="a in anosDisponiveis" :key="a" class="an-ano" :class="{ active: anoRelAnual === a }"
            role="radio" :aria-checked="anoRelAnual === a" @click="anoRelAnual = a">{{ a }}</button>
        </div>

        <!-- Resultado do ano em destaque -->
        <div v-if="relatorioAnualMeses.length" class="an-hero" :class="totalAnual.saldo >= 0 ? 'an-hero--ok' : 'an-hero--neg'">
          <span class="an-hero-lbl">{{ totalAnual.saldo >= 0 ? 'Sobrou em ' + anoRelAnual : 'Faltou em ' + anoRelAnual }}</span>
          <strong class="an-hero-valor">{{ R$(totalAnual.saldo) }}</strong>
          <span class="an-hero-sub">Receita MEI − despesas operacionais</span>
        </div>

        <!-- De onde veio e para onde foi -->
        <section v-if="relatorioAnualMeses.length" class="an-bloco">
          <header class="an-bloco-cab"><h4 class="an-bloco-titulo">Entradas e saídas</h4></header>
          <div class="an-card">
            <div class="an-linha">
              <span class="an-ponto an-ponto--verde"></span>
              <div class="an-linha-txt">
                <div class="an-linha-nome">Receita MEI</div>
                <div class="an-linha-sub">PIX de clientes (sem renda pessoal)</div>
              </div>
              <strong class="an-linha-valor c-green">{{ R$(totalAnual.receitas) }}</strong>
            </div>
            <div v-if="totalAnual.outras_entradas" class="an-linha">
              <span class="an-ponto an-ponto--roxo"></span>
              <div class="an-linha-txt">
                <div class="an-linha-nome">Entradas não-MEI</div>
                <div class="an-linha-sub">Renda pessoal e rendimentos. Não contam no faturamento MEI</div>
              </div>
              <strong class="an-linha-valor c-purple">{{ R$(totalAnual.outras_entradas) }}</strong>
            </div>
            <div class="an-linha">
              <span class="an-ponto an-ponto--vermelho"></span>
              <div class="an-linha-txt">
                <div class="an-linha-nome">Despesas operacionais</div>
                <div class="an-linha-sub">Insumos, mercado, serviços</div>
              </div>
              <strong class="an-linha-valor c-red">{{ R$(totalAnual.operacional) }}</strong>
            </div>
            <div class="an-linha">
              <span class="an-ponto"></span>
              <div class="an-linha-txt">
                <div class="an-linha-nome">Despesas pessoais</div>
                <div class="an-linha-sub">Moradia, transferências</div>
              </div>
              <strong class="an-linha-valor">{{ R$(totalAnual.pessoal) }}</strong>
            </div>
          </div>
        </section>

        <!-- Gráfico de barras (CSS) -->
        <section v-if="relatorioAnualMeses.length" class="an-bloco">
          <header class="an-bloco-cab"><h4 class="an-bloco-titulo">Evolução mensal</h4></header>
          <div class="an-card an-card--pad">
            <div class="an-legenda">
              <span class="an-leg an-leg--verde"><i></i> Receita MEI</span>
              <span class="an-leg an-leg--vermelho"><i></i> Saída operacional</span>
            </div>
            <div class="grafico-barras an-grafico">
              <div v-for="item in relatorioAnualMeses" :key="item.mes_ref" class="barra-grupo">
                <div class="barra-labels">
                  <div class="barra entrada" :style="{ height: barraAltura(item.receitas_mei) + 'px' }" :title="'Receita: ' + R$(item.receitas_mei)"></div>
                  <div class="barra saida" :style="{ height: barraAltura(item.saidas_operacionais) + 'px' }" :title="'Saída: ' + R$(item.saidas_operacionais)"></div>
                </div>
                <div class="barra-mes">{{ item.mes_ref.split('/')[0] }}/{{ item.mes_ref.split('/')[1].slice(2) }}</div>
              </div>
            </div>
          </div>
        </section>

        <!-- Tabela mensal -->
        <section v-if="relatorioAnualMeses.length" class="an-bloco">
          <header class="an-bloco-cab"><h4 class="an-bloco-titulo">Mês a mês</h4></header>
          <div class="an-card">
            <div class="an-tabela">
              <div class="an-th"><span>Mês</span><span>Receita MEI</span><span>Saldo</span></div>
              <div v-for="item in relatorioAnualMeses" :key="item.mes_ref" class="an-tr">
                <span class="an-td-mes">{{ item.mes_ref }}</span>
                <span class="c-green">{{ R$(item.receitas_mei) }}</span>
                <span :class="item.saldo_operacional >= 0 ? 'c-green' : 'c-red'">{{ R$(item.saldo_operacional) }}</span>
              </div>
            </div>
          </div>
        </section>

        <EstadoVazio v-if="!relatorioAnualMeses.length" variante="cartao" icone="fas fa-chart-bar"
          :titulo="s.financeiro.length ? '' : 'Nenhum lançamento ainda'"
          :texto="s.financeiro.length
            ? `Sem dados para ${anoRelAnual}. Importe um extrato desse ano ou escolha outro ano.`
            : (temAlgumBancoConfigurado ? 'Importe o primeiro extrato para ver o resumo do ano aqui.' : 'Cadastre uma conta e importe o extrato para ver o resumo do ano aqui.')">
          <button v-if="!s.financeiro.length && !temAlgumBancoConfigurado" type="button" class="btn btn-primary" @click="cadastrarConta">
            <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
          </button>
          <button v-else type="button" class="btn btn-primary" @click="abaAtiva = 'importar'">
            <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
          </button>
        </EstadoVazio>
      </div>
    </template>

    <template v-else-if="abaAtiva === 'relatorios'">
      <div class="relatorio-wrap rl-pagina">

        <header class="rl-cab">
          <h3 class="rl-titulo">Relatórios oficiais</h3>
          <p class="rl-desc">Livro Caixa do mês e Declaração Anual (DASN-SIMEI) do seu MEI, para conferir aqui e gerar em PDF.</p>
        </header>

        <!-- ── Seletor tipo relatório ── -->
        <div v-if="s.financeiro.length" class="rel-tipo-nav" role="radiogroup" aria-label="Tipo de relatório">
          <button class="rel-tipo-btn" :class="{ active: relTipo === 'mensal' }" role="radio" :aria-checked="relTipo === 'mensal'" @click="relTipo = 'mensal'">
            <i class="fas fa-calendar-days"></i> Livro Caixa mensal
          </button>
          <button class="rel-tipo-btn" :class="{ active: relTipo === 'anual' }" role="radio" :aria-checked="relTipo === 'anual'" @click="relTipo = 'anual'">
            <i class="fas fa-file-invoice-dollar"></i> Declaração anual
          </button>
        </div>

        <!-- ══ BARRA TETO MEI ════════════════════════════ -->
        <section v-if="s.financeiro.length" class="sheet-card teto-card">
          <div class="sheet-body">
            <div class="teto-header">
              <div>
                <div class="teto-titulo">Faturamento MEI · {{ anoRelatorioAtual }}</div>
                <div class="teto-sub">Limite anual: {{ R$(TETO_MEI_ANUAL) }}<template v-if="mesesAtividadeNoAno < 12"> · proporcional a {{ mesesAtividadeNoAno }} {{ mesesAtividadeNoAno === 1 ? 'mês' : 'meses' }} de atividade</template></div>
              </div>
              <div class="teto-valor-wrap">
                <div class="teto-valor" :class="percentualTeto >= 90 ? 'c-red' : percentualTeto >= 70 ? 'c-orange' : 'c-green'">
                  {{ R$(faturamentoAnoRel) }}
                </div>
                <div class="teto-pct">{{ percentualTeto.toFixed(1) }}% do teto</div>
              </div>
            </div>
            <div class="teto-barra-wrap">
              <div class="teto-barra-bg">
                <div class="teto-barra-fill"
                  :style="{ width: Math.min(100, percentualTeto) + '%' }"
                  :class="percentualTeto >= 90 ? 'danger' : percentualTeto >= 70 ? 'warning' : 'ok'">
                </div>
                <div class="teto-barra-mark" v-if="percentualTeto < 100" :title="'Faltam ' + R$(TETO_MEI_ANUAL - faturamentoAnoRel)">
                  <span class="teto-falta">Faltam {{ R$(Math.max(0, TETO_MEI_ANUAL - faturamentoAnoRel)) }}</span>
                </div>
              </div>
            </div>
            <div class="teto-alertas" v-if="percentualTeto >= 70">
              <div class="teto-alerta" :class="percentualTeto >= 90 ? 'alerta-danger' : 'alerta-warning'">
                <i class="fas" :class="percentualTeto >= 90 ? 'fa-triangle-exclamation' : 'fa-circle-info'"></i>
                <span v-if="percentualTeto > 120">Passou de 20% acima do teto ({{ R$(faturamentoAnoRel - TETO_MEI_ANUAL) }} a mais). Pode haver desenquadramento do MEI com efeito retroativo. Procure seu contador com urgência.</span>
                <span v-else-if="percentualTeto >= 100">Teto ultrapassado em {{ R$(faturamentoAnoRel - TETO_MEI_ANUAL) }}, dentro da tolerância de 20% (até {{ R$(TETO_COM_TOLERANCIA) }}). O excedente gera DAS complementar e, acima da tolerância, há desenquadramento. Confirme com seu contador.</span>
                <span v-else-if="percentualTeto >= 90">Atenção: mais de 90% do teto atingido. Monitore os próximos recebimentos.</span>
                <span v-else>Mais de 70% do teto utilizado. Fique atento ao limite.</span>
              </div>
            </div>
          </div>
        </section>

        <!-- ══ RELATÓRIO MENSAL — LIVRO CAIXA ══════════════ -->
        <template v-if="relTipo === 'mensal'">
          <section class="sheet-card">
            <div class="sheet-body">
              <div class="section-head">
                <h4><i class="fas fa-calendar-days"></i> Livro Caixa MEI · Mensal</h4>
              </div>

              <div class="report-config-box">
                <div class="report-config-grid">
                  <div class="fg" style="margin:0">
                    <label class="label">Competência</label>
                    <select class="input sm" v-model="relMensalMesRef" :disabled="!mesesRelatorio.length">
                      <option v-if="!mesesRelatorio.length" value="" disabled>Sem dados ainda</option>
                      <option v-for="m in mesesRelatorio" :key="m.value" :value="m.value">{{ m.label }}</option>
                    </select>
                  </div>
                  <div class="fg rl-fg-switch" style="margin:0">
                    <label class="rl-switch-linha">
                      <span>Incluir rendas pessoais</span>
                      <input type="checkbox" role="switch" class="rl-switch" v-model="incluirRendasPessoais" />
                    </label>
                  </div>
                </div>
                <button class="btn-gerar-large" :disabled="!!motivoSemLivroCaixa" @click="gerarDocLivroCaixa">
                  <i class="fas fa-file-pdf"></i> Gerar Livro Caixa (PDF)
                </button>
                <p v-if="motivoSemLivroCaixa" class="rl-motivo">{{ motivoSemLivroCaixa }}</p>
              </div>

              <!-- Cabeçalho formal -->
              <div class="lc-cabecalho" v-if="dadosRelMensal">
                <div class="lc-cb-linha"><span>Contribuinte (MEI):</span><strong>{{ nomeContribuinte }}</strong></div>
                <div class="lc-cb-linha"><span>Competência:</span><strong>{{ relMensalMesRef }}</strong></div>
                <div class="lc-cb-linha"><span>Atividade:</span><strong>Produção e venda de alimentos artesanais</strong></div>
              </div>

              <div v-if="dadosRelMensal && dadosRelMensal.a_classificar_qtd > 0" class="fin-aviso">
                <i class="fas fa-circle-question"></i>
                <span>{{ dadosRelMensal.a_classificar_qtd }} {{ dadosRelMensal.a_classificar_qtd === 1 ? 'lançamento' : 'lançamentos' }} ({{ R$(dadosRelMensal.a_classificar_valor) }}) em <strong>A classificar</strong>: entradas ficam fora da receita MEI e saídas contam como despesa até você revisar. Se forem venda ou retirada, classifique (o app aprende a descrição).</span>
              </div>
              <EstadoVazio v-if="!dadosRelMensal" variante="mini"
                :texto="s.financeiro.length ? 'Sem dados para este mês.' : 'Nenhum lançamento ainda: os documentos nascem do extrato importado.'">
                <button v-if="!s.financeiro.length && !temAlgumBancoConfigurado" type="button" class="btn btn-primary btn-sm" @click="cadastrarConta">
                  <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar conta
                </button>
                <button v-else-if="!s.financeiro.length" type="button" class="btn btn-primary btn-sm" @click="abaAtiva = 'importar'">
                  <i class="fas fa-file-import" aria-hidden="true"></i> Importar extrato
                </button>
              </EstadoVazio>
              <template v-else>

                <!-- Tabela Receitas -->
                <div class="lc-section-label entrada">↑ RECEITAS / ENTRADAS</div>
                <div class="lc-tabela">
                  <FinanceListRow v-for="item in lancMensalEntradas" :key="item.id" class="lc-row entrada-row" variant="entrada" :interactive="false">
                    <div class="lc-col-top">
                      <span class="lc-badge lc-entrada">{{ item.categoria }}</span>
                      <span class="lc-col-val c-green">{{ R$(item.valor) }}</span>
                    </div>
                    <div class="lc-col-desc">{{ item.descricao }}</div>
                    <div class="lc-col-data">{{ formatarData(item.data) }}</div>
                  </FinanceListRow>
                  <div v-if="!lancMensalEntradas.length" class="lc-vazio">Nenhuma receita neste mês.</div>
                  <div v-if="dadosRelMensal.estornos_receita > 0" class="lc-estorno">
                    <span>Estornos e devoluções (já abatidos do faturamento)</span>
                    <strong class="c-red">− {{ R$(dadosRelMensal.estornos_receita) }}</strong>
                  </div>
                  <div class="lc-total">
                    <span class="lc-total-label">Total Receita MEI (faturamento)</span>
                    <strong class="c-green">{{ R$(dadosRelMensal.receitas_mei) }}</strong>
                  </div>
                </div>

                <!-- Entradas não-MEI (informativo) -->
                <template v-if="lancMensalNaoMei.length">
                  <div class="lc-section-label pessoal">↑ OUTRAS ENTRADAS (não compõem faturamento MEI)</div>
                  <div class="lc-tabela">
                    <FinanceListRow v-for="item in lancMensalNaoMei" :key="item.id" class="lc-row pessoal-row" variant="pessoal" :interactive="false">
                      <div class="lc-col-top">
                        <span class="lc-badge lc-pessoal">{{ item.categoria }}</span>
                        <span class="lc-col-val c-purple">{{ R$(item.valor) }}</span>
                      </div>
                      <div class="lc-col-desc">{{ item.descricao }}</div>
                      <div class="lc-col-data">{{ formatarData(item.data) }}</div>
                    </FinanceListRow>
                    <div class="lc-total pessoal-total">
                      <span class="lc-total-label">Total Outras Entradas</span>
                      <strong class="c-purple">{{ R$(dadosRelMensal.outras_entradas_nao_mei) }}</strong>
                    </div>
                  </div>
                </template>

                <!-- Tabela Despesas Operacionais -->
                <div class="lc-section-label saida">↓ DESPESAS OPERACIONAIS</div>
                <div class="lc-tabela">
                  <FinanceListRow v-for="item in lancMensalSaidasParaDoc" :key="item.id" class="lc-row saida-row" variant="saida" :interactive="false">
                    <div class="lc-col-top">
                      <span class="lc-badge lc-saida">{{ item.categoria }}</span>
                      <span class="lc-col-val c-red">{{ R$(Math.abs(item.valor)) }}</span>
                    </div>
                    <div class="lc-col-desc">{{ item.descricao }}</div>
                    <div class="lc-col-data">{{ formatarData(item.data) }}</div>
                  </FinanceListRow>
                  <div v-if="!lancMensalSaidasParaDoc.length" class="lc-vazio">Nenhuma despesa operacional.</div>
                  <div class="lc-total">
                    <span class="lc-total-label">Total Despesas Operacionais</span>
                    <strong class="c-red">{{ R$(dadosRelMensal.saidas_operacionais) }}</strong>
                  </div>
                </div>

                <!-- Resumo do mês -->
                <div class="lc-resumo">
                  <div class="lc-resumo-linha">
                    <span>Receita MEI bruta</span>
                    <strong class="c-green">{{ R$(dadosRelMensal.receitas_mei) }}</strong>
                  </div>
                  <div class="lc-resumo-linha" v-if="dadosRelMensal.outras_entradas_nao_mei">
                    <span>Outras entradas (não-MEI)</span>
                    <strong class="c-purple">{{ R$(dadosRelMensal.outras_entradas_nao_mei) }}</strong>
                  </div>
                  <div class="lc-resumo-linha">
                    <span>( − ) Despesas operacionais</span>
                    <strong class="c-red">{{ R$(dadosRelMensal.saidas_operacionais) }}</strong>
                  </div>
                  <div class="lc-resumo-linha destaque">
                    <span>= Resultado operacional MEI</span>
                    <strong :class="dadosRelMensal.saldo_operacional >= 0 ? 'c-green' : 'c-red'">
                      {{ R$(dadosRelMensal.saldo_operacional) }}
                    </strong>
                  </div>
                  <div class="lc-resumo-linha sub">
                    <span>Rendimentos financeiros</span>
                    <strong>{{ R$(dadosRelMensal.rendimento_financeiro) }}</strong>
                  </div>
                  <div class="lc-resumo-linha sub">
                    <span>Retiradas pessoais / Pró-labore</span>
                    <strong class="c-red">{{ R$(dadosRelMensal.saidas_pessoais) }}</strong>
                  </div>
                </div>

                <!-- Acumulado do ano -->
                <div class="lc-acumulado">
                  <div class="lc-acum-titulo">Acumulado {{ anoRelatorioAtual }} até {{ relMensalMesRef }}</div>
                  <div class="lc-acum-grid">
                    <div class="lc-acum-item">
                      <span>Faturamento MEI</span>
                      <strong class="c-green">{{ R$(acumuladoAteMes.receitas_mei) }}</strong>
                    </div>
                    <div class="lc-acum-item">
                      <span>Despesas operacionais</span>
                      <strong class="c-red">{{ R$(acumuladoAteMes.saidas_operacionais) }}</strong>
                    </div>
                    <div class="lc-acum-item">
                      <span>Resultado acumulado</span>
                      <strong :class="acumuladoAteMes.saldo_operacional >= 0 ? 'c-green' : 'c-red'">
                        {{ R$(acumuladoAteMes.saldo_operacional) }}
                      </strong>
                    </div>
                    <div class="lc-acum-item">
                      <span>% do teto MEI</span>
                      <strong :class="acumuladoAteMes.pct_teto >= 90 ? 'c-red' : acumuladoAteMes.pct_teto >= 70 ? 'c-orange' : 'c-green'">
                        {{ acumuladoAteMes.pct_teto.toFixed(1) }}%
                      </strong>
                    </div>
                  </div>
                </div>

              </template>
            </div>
          </section>
        </template>

        <!-- ══ RELATÓRIO ANUAL — DASN-SIMEI ═══════════════ -->
        <template v-if="relTipo === 'anual'">
          <section class="sheet-card">
            <div class="sheet-body">
              <div class="section-head">
                <h4><i class="fas fa-file-invoice-dollar"></i> Declaração Anual · DASN-SIMEI</h4>
              </div>

              <div class="report-config-box">
                <div class="report-config-grid">
                  <div class="fg" style="margin:0">
                    <label class="label">Ano-calendário</label>
                    <select class="input sm" v-model="anoRelAnual" :disabled="!anosDisponiveis.length">
                      <option v-if="!anosDisponiveis.length" :value="anoRelAnual" disabled>Sem dados ainda</option>
                      <option v-for="a in anosDisponiveis" :key="a" :value="a">{{ a }}</option>
                    </select>
                  </div>
                  <div class="fg rl-fg-switch" style="margin:0">
                    <label class="rl-switch-linha">
                      <span>Incluir rendas pessoais</span>
                      <input type="checkbox" role="switch" class="rl-switch" v-model="incluirRendasPessoais" />
                    </label>
                  </div>
                </div>
                <button class="btn-gerar-large" :disabled="!!motivoSemDASN" @click="gerarDocDASN">
                  <i class="fas fa-file-arrow-down"></i> Gerar DASN-SIMEI Oficial
                </button>
                <p v-if="motivoSemDASN" class="rl-motivo">{{ motivoSemDASN }}</p>
              </div>

              <div class="lc-cabecalho">
                <div class="lc-cb-linha"><span>Contribuinte (MEI):</span><strong>{{ nomeContribuinte }}</strong></div>
                <div class="lc-cb-linha"><span>Ano-calendário:</span><strong>{{ anoRelAnual }}</strong></div>
                <div class="lc-cb-linha"><span>Documento:</span><strong>DASN-SIMEI — Declaração Anual do Simples Nacional MEI</strong></div>
              </div>

              <!-- Quadro 1: Receita Bruta MEI -->
              <div class="lc-section-label entrada">QUADRO 1 — RECEITA BRUTA MEI</div>
              <div class="lc-quadro">
                <div class="lc-q-linha hdr">
                  <span>Mês</span>
                  <span>Receita MEI</span>
                  <span>Acumulado</span>
                </div>
                <div v-for="(item, idx) in relatorioAnualMeses" :key="item.mes_ref" class="lc-q-linha">
                  <span class="lc-q-mes">{{ item.mes_ref }}</span>
                  <span class="c-green">{{ R$(item.receitas_mei) }}</span>
                  <span class="c-green">{{ R$(relatorioAnualMeses.slice(0, idx+1).reduce((a,i)=>a+i.receitas_mei,0)) }}</span>
                </div>
                <div v-if="!relatorioAnualMeses.length" class="lc-vazio">Sem dados para o ano.</div>
                <div class="lc-q-linha total">
                  <span>TOTAL</span>
                  <span class="c-green fw700">{{ R$(totalAnual.receitas) }}</span>
                  <span class="c-green fw700">{{ R$(totalAnual.receitas) }}</span>
                </div>
              </div>

              <!-- Quadro 2: Outras entradas (informativo) -->
              <div class="lc-section-label pessoal" v-if="incluirRendasPessoais && totalAnual.outras_entradas">
                INFORMATIVO — ENTRADAS NÃO-MEI
              </div>
              <div class="lc-quadro" v-if="incluirRendasPessoais && totalAnual.outras_entradas">
                <div class="lc-q-linha hdr">
                  <span>Tipo</span>
                  <span>Total {{ anoRelAnual }}</span>
                </div>
                <div class="lc-q-linha">
                  <span class="lc-q-mes">Renda pessoal</span>
                  <span class="c-purple fw700">{{ R$(totalAnual.outras_entradas) }}</span>
                </div>
              </div>

              <!-- Quadro 3: Despesas operacionais -->
              <div class="lc-section-label saida">QUADRO 2 — DESPESAS DO EXERCÍCIO</div>
              <div class="lc-quadro">
                <div class="lc-q-linha hdr">
                  <span>Mês</span>
                  <span>Op.</span>
                  <span>Pessoal</span>
                </div>
                <div v-for="item in relatorioAnualMeses" :key="item.mes_ref" class="lc-q-linha">
                  <span class="lc-q-mes">{{ item.mes_ref }}</span>
                  <span class="c-red">{{ R$(item.saidas_operacionais) }}</span>
                  <span>{{ R$(item.saidas_pessoais) }}</span>
                </div>
                <div class="lc-q-linha total">
                  <span>TOTAL</span>
                  <span class="c-red fw700">{{ R$(totalAnual.operacional) }}</span>
                  <span class="fw700">{{ R$(totalAnual.pessoal) }}</span>
                </div>
              </div>

              <!-- Quadro resumo final -->
              <div class="lc-section-label">RESULTADO DO EXERCÍCIO {{ anoRelAnual }}</div>
              <div class="lc-resumo-anual">
                <div class="lra-linha">
                  <span>Receita Bruta MEI (faturamento tributável)</span>
                  <strong class="c-green">{{ R$(totalAnual.receitas) }}</strong>
                </div>
                <div class="lra-linha" v-if="incluirRendasPessoais && totalAnual.outras_entradas">
                  <span>Outras entradas não-MEI (informativo)</span>
                  <strong class="c-purple">{{ R$(totalAnual.outras_entradas) }}</strong>
                </div>
                <div class="lra-linha">
                  <span>( − ) Total de despesas operacionais</span>
                  <strong class="c-red">{{ R$(totalAnual.operacional) }}</strong>
                </div>
                <div class="lra-linha destaque">
                  <span>= Resultado líquido do negócio</span>
                  <strong :class="totalAnual.saldo >= 0 ? 'c-green' : 'c-red'">{{ R$(totalAnual.saldo) }}</strong>
                </div>
                <div class="lra-linha sub">
                  <span>Retiradas pessoais (Pró-labore)</span>
                  <strong>{{ R$(totalAnual.pessoal) }}</strong>
                </div>
                <div class="lra-verificacao">
                  <i class="fas" :class="totalAnual.receitas <= TETO_MEI_ANUAL ? 'fa-circle-check' : 'fa-triangle-exclamation'"></i>
                  <span v-if="totalAnual.receitas <= TETO_MEI_ANUAL">
                    Dentro do teto MEI ({{ R$(totalAnual.receitas) }} de {{ R$(TETO_MEI_ANUAL) }})
                  </span>
                  <span v-else>
                    Faturamento ACIMA do teto MEI — verificar obrigações com contador
                  </span>
                </div>
              </div>

            </div>
          </section>
        </template>

        <!-- Nota de rodapé -->
        <div class="rel-nota">
          <i class="fas fa-circle-info"></i>
          Teto MEI {{ anoRelatorioAtual }}: {{ R$(TETO_MEI_ANUAL) }}/ano · Dados gerados com base nos lançamentos importados.
          A DASN-SIMEI deve ser entregue até 31/05 do ano seguinte via portal gov.br/mei.
        </div>

      </div>
    </template>
    <!-- ── Barra flutuante de ações em lote ── -->
    <Transition name="barra-lote">
      <div v-if="modoSelecao && selecionados.size" class="barra-lote">
        <div class="barra-lote-info">
          <strong>{{ selecionados.size }}</strong>
          <span>selecionado{{ selecionados.size > 1 ? 's' : '' }}</span>
        </div>
        <button class="barra-btn cancel" @click="limparSelecao">
          <i class="fas fa-xmark"></i> Limpar
        </button>
        <button class="barra-btn primary" @click="abrirModalLote">
          <i class="fas fa-tag"></i> Categorizar
        </button>
      </div>
    </Transition>

    <!-- ── Modal edição unitária ── -->
    <EditarCategoriaModal
      v-if="lancamentoEmEdicao"
      :lancamento="lancamentoEmEdicao"
      @close="lancamentoEmEdicao = null"
      @salvo="lancamentoEmEdicao = null"
    />

    <!-- ── Modal edição em lote ── -->
    <EditarCategoriaModal
      v-if="modalLoteAberto"
      :ids="[...selecionados]"
      @close="modalLoteAberto = false"
      @salvo="onLoteSalvo"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, nextTick, onMounted, watch } from 'vue'
import ImportadorExtrato from '../components/ImportadorExtrato.vue'
import TelaHeader from '../components/TelaHeader.vue'
import ImportadorItau from '../components/ImportadorItau.vue'
import ImportadorBancoBrasil from '../components/ImportadorBancoBrasil.vue'

import FinanceListRow from '../components/FinanceListRow.vue'
import ConciliacaoVendas from '../components/ConciliacaoVendas.vue'
import SaudeFinanceira from '../components/SaudeFinanceira.vue'
import BaseModal from '../components/BaseModal.vue'
import CampoMoeda from '../components/CampoMoeda.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import { proximoHistorico } from '../modules/historicoValores.js'
import EditarCategoriaModal from '../components/EditarCategoriaModal.vue'
import { useStore } from '../store.js'
import { db, configGet } from '../db.js'
import { conciliar } from '../modules/conciliacao.js'
import { hoje } from '../composables/useCaderneta.js'
import { R$, formatarData, normalizar } from '../utils.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { gerarLivroCaixa, gerarDASNSIMEI } from '../composables/useGerarDocumento.js'
import { useTabScroll } from '../composables/useTabScroll.js'

const s = useStore()
const confirmar = useAppConfirm()
const lancamentoEmEdicao = ref(null)
const bancoImport = ref('pagbank')
const mostrarExcluirBanco = ref(false)

// Painel de filtros (tela cheia) e atalhos de tipo da aba Movimentações
const painelFiltros = ref(false)
const TIPOS_MOV = [
  { id: '',            nome: 'Todos' },
  { id: 'entrada',     nome: 'Receitas' },
  { id: 'operacional', nome: 'Custos' },
  { id: 'pessoal',     nome: 'Pessoal' },
]
function escolherTipo(id) {
  if (!id) { filtroNatureza.value = ''; return }
  if (filtroNatureza.value !== id) selecionarNatureza(id) // mesma regra de antes: limpa a categoria ao escolher um tipo
}
// Filtros que moram no painel (a busca tem campo próprio e o mês tem navegação própria)
const nFiltrosPainel = computed(() => (filtroBanco.value ? 1 : 0) + (filtroCategoria.value ? 1 : 0) + (filtroNatureza.value ? 1 : 0))
const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
function rotuloMes(ref) { // '11/2026' -> 'Novembro 2026'
  const [m, a] = String(ref || '').split('/')
  return NOMES_MES[Number(m) - 1] ? `${NOMES_MES[Number(m) - 1]} ${a}` : 'Todos os períodos'
}

const filtrosAtivosCount = computed(() => {
  let count = 0
  if (filtroBanco.value) count++
  if (filtroCategoria.value) count++
  if (filtroNatureza.value) count++
  if (buscaDescricao.value) count++
  return count
})

// ── Lógica de visibilidade dos importadores baseada em contas configuradas ──
const temContasPagbank = computed(() => s.getContasFinanceirasPorBanco('pagbank').length > 0)
const temContasItau = computed(() => s.getContasFinanceirasPorBanco('itau').length > 0)
const temContasBb = computed(() => s.getContasFinanceirasPorBanco('bb').length > 0)
const temAlgumBancoConfigurado = computed(() => temContasPagbank.value || temContasItau.value || temContasBb.value)
// Sem conta e sem lançamento não há o que navegar: grupos/abas somem e
// a tela é só o vazio com o próximo passo (cadastrar a conta).
const temBaseFinanceira = computed(() => s.financeiro.length > 0 || s.contasFinanceiras.length > 0)
function cadastrarConta() {
  s.navegar('ajustes', { modo: 'contas', origem: 'financeiro' })
}
const bancosImportacaoDisponiveis = computed(() => [
  { id: 'pagbank', tem: temContasPagbank.value },
  { id: 'itau', tem: temContasItau.value },
  { id: 'bb', tem: temContasBb.value }
].filter(b => b.tem))

function selecionarBancoImportacaoDisponivel() {
  const atualDisponivel = bancosImportacaoDisponiveis.value.some(b => b.id === bancoImport.value)
  if (!atualDisponivel && bancosImportacaoDisponiveis.value.length) {
    bancoImport.value = bancosImportacaoDisponiveis.value[0].id
  }
}

const grupos = [
  { id: 'diaadia', label: 'Dia a dia', icon: 'fas fa-calendar-day' },
  { id: 'mei',     label: 'MEI e Relatórios', icon: 'fas fa-file-invoice' }
]
const grupoAtivo = ref('diaadia')
const { stripEl: grupoStripEl, setTabRef: setGrupoRef } = useTabScroll(grupoAtivo)

const abas = [
  { id: 'importar',    label: 'Importar',       icon: 'fas fa-file-import',   grupo: 'diaadia' },
  { id: 'lancamentos', label: 'Movimentações', icon: 'fas fa-list',          grupo: 'diaadia' },
  { id: 'vendas',      label: 'Fiado × À vista', icon: 'fas fa-code-compare', grupo: 'diaadia' },
  { id: 'caixa',       label: 'Caixa e Custos',  icon: 'fas fa-heart-pulse',  grupo: 'diaadia' },
  { id: 'mensal',      label: 'Resumo Mensal',  icon: 'fas fa-calendar',      grupo: 'diaadia' },
  { id: 'mao-de-obra', label: 'Meta de Retirada', icon: 'fas fa-bullseye',    grupo: 'diaadia' },
  { id: 'anual',       label: 'Resumo Anual',   icon: 'fas fa-chart-bar',     grupo: 'mei' },
  { id: 'relatorios',  label: 'Documentos MEI', icon: 'fas fa-file-contract', grupo: 'mei' }
]
const abasVisiveis = computed(() => abas.filter(a => a.grupo === grupoAtivo.value))
const abaAtiva = ref('lancamentos')
const { stripEl: abaStripEl, setTabRef: setAbaRef } = useTabScroll(abaAtiva)

// Aba padrão de cada grupo — independe da ordem visual da tira de abas
// (ex.: "Importar" aparece antes na lista, mas "Movimentações" continua
// sendo a aba que abre por padrão).
const abaPadraoPorGrupo = { diaadia: 'lancamentos', mei: 'anual' }
watch(grupoAtivo, () => {
  abaAtiva.value = abaPadraoPorGrupo[grupoAtivo.value] || abasVisiveis.value[0]?.id
})

// "Importar extrato" vindo de outra tela vazia (Inteligência): cai direto
// na aba Importar. Sem conta cadastrada, ela mesma mostra o próximo passo.
watch(() => s.pedidoNavegacao, () => {
  if (!s.consumirPedidoNavegacao('financeiro', ['importar'])) return
  // Trocar o grupo dispara o watch que põe a aba padrão dele: a aba
  // Importar entra depois, senão o watch a sobrescreve.
  grupoAtivo.value = 'diaadia'
  nextTick(() => { abaAtiva.value = 'importar' })
}, { immediate: true })

watch([abaAtiva, bancosImportacaoDisponiveis], () => {
  if (abaAtiva.value === 'importar') selecionarBancoImportacaoDisponivel()
}, { immediate: true })

// ── Filtros ──
const filtroBanco     = ref('')
const filtroMes       = ref('')
const filtroNatureza  = ref('')
const filtroCategoria = ref('')
const buscaDescricao = ref('')
const buscaNoExtratoInteiro = ref(false)

const filtrosBanco = computed(() => {
  const bancos = [
    { id: '',        label: 'Todos' }
  ]
  if (temContasPagbank.value) bancos.push({ id: 'pagbank', label: 'PagBank' })
  if (temContasItau.value)    bancos.push({ id: 'itau',    label: 'Itaú' })
  if (temContasBb.value)      bancos.push({ id: 'bb',      label: 'BB' })
  return bancos
})

const bancoAtivoLabel = computed(() =>
  filtrosBanco.value.find(b => b.id === filtroBanco.value)?.label || 'Banco'
)


const gruposCategoriasFiltro = computed(() => {
  const map = new Map()
  s.categoriasFinanceiro.forEach(cat => {
    if (!map.has(cat.grupo)) map.set(cat.grupo, { nome: cat.grupo, categorias: [] })
    map.get(cat.grupo).categorias.push(cat)
  })
  return [...map.values()]
})

function capitalizarDescricao(txt) {
  if (!txt) return ''
  return txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase()
}

function limparFiltros() {
  filtroBanco.value = filtroCategoria.value = filtroNatureza.value = ''
  buscaDescricao.value = ''
  buscaNoExtratoInteiro.value = false
}

const mesNavegacaoInicializada = ref(false)

const lancamentosBaseFiltrados = computed(() =>
  s.financeiro.filter(item => {
    if (filtroBanco.value && (item.banco || 'pagbank') !== filtroBanco.value) return false
    if (filtroMes.value && (item.mes_ref || '') !== filtroMes.value) return false
    if (filtroCategoria.value && item.categoria !== filtroCategoria.value) return false
    if (filtroNatureza.value && item.natureza !== filtroNatureza.value) return false
    return true
  })
)

const lancamentosFiltrados = computed(() => {
  const buscaNormalizada = normalizar(buscaDescricao.value)
  const base = buscaNoExtratoInteiro.value && buscaNormalizada
    ? s.financeiro
    : lancamentosBaseFiltrados.value

  if (!buscaNormalizada) return base

  return base.filter(item => normalizar(item.descricao).includes(buscaNormalizada))
})

const transInternasCount = computed(() =>
  lancamentosFiltrados.value.filter(i => i.natureza === 'interna').length
)

// Definição única de caixa (igual no card por banco, na lista e no "saldo do mês"):
// entrou = valor positivo, saiu = valor negativo, sem transferências entre contas próprias.
function totaisCaixa(items) {
  let entradas = 0, saidas = 0
  for (const i of items) {
    if (i.natureza === 'interna') continue
    if (i.valor > 0) entradas += i.valor
    else saidas -= i.valor
  }
  return { entradas, saidas, saldo: entradas - saidas }
}

const totalEntradas  = computed(() => totaisCaixa(lancamentosFiltrados.value).entradas)
const totalSaidas    = computed(() => totaisCaixa(lancamentosFiltrados.value).saidas)

const saldoFiltrado  = computed(() =>
  lancamentosFiltrados.value
    .filter(i => i.natureza !== 'interna')
    .reduce((a, i) => a + i.valor, 0)
)

const mesesDisponiveis = computed(() => {
  const set = new Set(s.financeiro.map(i => i.mes_ref).filter(Boolean))
  return [...set].sort((a, b) => {
    const [ma, aa] = a.split('/'), [mb, ab] = b.split('/')
    return `${ab}${mb}`.localeCompare(`${aa}${ma}`)
  })
})

const indiceMesAtual = computed(() => mesesDisponiveis.value.indexOf(filtroMes.value))
const temMesMaisNovo = computed(() => indiceMesAtual.value > 0)
const temMesMaisAntigo = computed(() =>
  indiceMesAtual.value >= 0 && indiceMesAtual.value < (mesesDisponiveis.value.length - 1)
)

watch(mesesDisponiveis, (meses) => {
  if (!meses.length) return
  if (!mesNavegacaoInicializada.value) {
    filtroMes.value = meses[0]
    mesNavegacaoInicializada.value = true
    return
  }
  if (filtroMes.value && !meses.includes(filtroMes.value)) {
    filtroMes.value = meses[0]
  }
}, { immediate: true })

function irParaMesMaisNovo() {
  if (!temMesMaisNovo.value) return
  filtroMes.value = mesesDisponiveis.value[indiceMesAtual.value - 1]
}

function irParaMesMaisAntigo() {
  if (!temMesMaisAntigo.value) return
  filtroMes.value = mesesDisponiveis.value[indiceMesAtual.value + 1]
}

const anosDisponiveis = computed(() => {
  const set = new Set(s.financeiro.map(i => (i.data || '').slice(0, 4)).filter(Boolean))
  return [...set].sort((a, b) => b.localeCompare(a))
})

// ── Resumo Mensal ──
// O mês escolhido aqui é o MESMO filtro de mês da aba Movimentações: navegar numa aba vale na outra.
const modoMensal = ref('mes') // 'mes' | 'ano'
const anoFiltroMensal = ref(String(new Date().getFullYear()))
const mesFiltroMensal = computed({
  get: () => (modoMensal.value === 'mes' ? (filtroMes.value || mesesDisponiveis.value[0] || '') : ''),
  set: (v) => { if (v) { filtroMes.value = v; anoFiltroMensal.value = v.split('/')[1] } },
})
watch(filtroMes, (v) => { if (v) anoFiltroMensal.value = v.split('/')[1] }, { immediate: true })

const Rs = (v) => 'R$ ' + R$(v) // o R$ do app devolve só o número; aqui o símbolo ajuda no valor grande

const idxMesMensal = computed(() => mesesDisponiveis.value.indexOf(mesFiltroMensal.value))
const idxAnoMensal = computed(() => anosDisponiveis.value.indexOf(anoFiltroMensal.value))
const temAnterior = computed(() => modoMensal.value === 'mes'
  ? idxMesMensal.value >= 0 && idxMesMensal.value < mesesDisponiveis.value.length - 1
  : idxAnoMensal.value >= 0 && idxAnoMensal.value < anosDisponiveis.value.length - 1)
const temProximo = computed(() => (modoMensal.value === 'mes' ? idxMesMensal.value > 0 : idxAnoMensal.value > 0))
function periodoAnterior() {
  if (!temAnterior.value) return
  if (modoMensal.value === 'mes') mesFiltroMensal.value = mesesDisponiveis.value[idxMesMensal.value + 1]
  else anoFiltroMensal.value = anosDisponiveis.value[idxAnoMensal.value + 1]
}
function periodoProximo() {
  if (!temProximo.value) return
  if (modoMensal.value === 'mes') mesFiltroMensal.value = mesesDisponiveis.value[idxMesMensal.value - 1]
  else anoFiltroMensal.value = anosDisponiveis.value[idxAnoMensal.value - 1]
}
function irParaMes(ref) { modoMensal.value = 'mes'; mesFiltroMensal.value = ref }

const relatorioMensalFiltrado = computed(() => s.relatorioMensalMei.filter(item => item.mes_ref.endsWith(`/${anoFiltroMensal.value}`)))

const CAMPOS_SOMA = ['entradas', 'receitas_mei', 'outras_entradas_nao_mei', 'rendimento_financeiro', 'saidas_operacionais', 'saidas_pessoais', 'saldo_mes', 'saldo_operacional']
function somarItens(items) {
  if (!items.length) return null
  const r = {}
  for (const c of CAMPOS_SOMA) r[c] = items.reduce((a, i) => a + Number(i[c] || 0), 0)
  return r
}
const resumo = computed(() => (modoMensal.value === 'mes'
  ? (s.relatorioMensalMei.find(i => i.mes_ref === mesFiltroMensal.value) || null)
  : somarItens(relatorioMensalFiltrado.value)))
const nomeMesSozinho = computed(() => NOMES_MES[Number(String(mesFiltroMensal.value).split('/')[0]) - 1] || '')
const chaveDetalhe = computed(() => (modoMensal.value === 'mes' ? mesFiltroMensal.value : `ano-${anoFiltroMensal.value}`))

// Período ainda aberto: comparar com o anterior seria injusto (faltam dias)
const emAndamento = computed(() => {
  const agora = new Date()
  return modoMensal.value === 'mes'
    ? mesFiltroMensal.value === `${String(agora.getMonth() + 1).padStart(2, '0')}/${agora.getFullYear()}`
    : anoFiltroMensal.value === String(agora.getFullYear())
})
const variacao = computed(() => {
  if (!resumo.value || emAndamento.value) return null
  let anterior, contra
  if (modoMensal.value === 'mes') {
    const [m, a] = mesFiltroMensal.value.split('/').map(Number)
    const ref = m === 1 ? `12/${a - 1}` : `${String(m - 1).padStart(2, '0')}/${a}`
    anterior = s.relatorioMensalMei.find(i => i.mes_ref === ref) || null
    contra = rotuloMes(ref)
  } else {
    const ant = String(Number(anoFiltroMensal.value) - 1)
    anterior = somarItens(s.relatorioMensalMei.filter(i => i.mes_ref.endsWith(`/${ant}`)))
    contra = ant
  }
  const base = Number(anterior?.receitas_mei || 0)
  if (!(base > 0)) return null
  return { pct: Math.round(((Number(resumo.value.receitas_mei || 0) - base) / base) * 100), contra }
})

// Como a entrada foi usada: negócio × pessoal × o que sobrou
const uso = computed(() => {
  const r = resumo.value
  if (!r) return null
  const op = Number(r.saidas_operacionais || 0), pes = Number(r.saidas_pessoais || 0), sobra = Math.max(0, Number(r.saldo_mes || 0))
  const total = op + pes + sobra
  if (total <= 0) return null
  return { op: Math.round((op / total) * 100), pes: Math.round((pes / total) * 100), sobra: Math.round((sobra / total) * 100), deficit: Number(r.saldo_mes || 0) < 0 }
})

// ── Receita MEI: quanto foi fiado e quanto foi à vista (vem da conciliação do extrato) ──
const canaisPorMes = ref({}) // 'AAAA-MM' -> { fiado, provavel, avista }
async function carregarCanais() {
  try {
    const [f, c, ign] = await Promise.all([db.cad_fiados.toArray(), db.cad_clientes.toArray(), configGet('conciliacao_ignorados', [])])
    const entradas = s.financeiro.filter(e => e.categoria === 'Receita de Vendas' && Number(e.valor) > 0)
    const r = conciliar({ entradas, fiados: f, clientes: c, ignorados: Array.isArray(ign) ? ign : [], hoje: hoje() })
    canaisPorMes.value = Object.fromEntries(r.meses.map(m => [m.mes, m]))
  } catch (e) { console.error('Resumo mensal: não deu para separar fiado e à vista', e) }
}
watch(abaAtiva, (a) => { if (a === 'mensal') carregarCanais() }, { immediate: true })
const canalTexto = computed(() => {
  const meses = modoMensal.value === 'mes' ? [mesFiltroMensal.value] : mesesDisponiveis.value.filter(m => m.endsWith(`/${anoFiltroMensal.value}`))
  let fiado = 0, provavel = 0, avista = 0
  for (const m of meses) {
    const [mm, aa] = String(m).split('/')
    const c = canaisPorMes.value[`${aa}-${mm}`]
    if (c) { fiado += c.fiado; provavel += c.provavel; avista += c.avista }
  }
  if (fiado + provavel + avista <= 0) return ''
  const partes = []
  if (fiado > 0) partes.push(`fiado ${Rs(fiado)}`)
  if (avista > 0) partes.push(`à vista ${Rs(avista)}`)
  if (provavel > 0) partes.push(`talvez fiado ${Rs(provavel)}`)
  return partes.join(' · ')
})

// ── Ano: gráfico e lista compacta dos meses ──
const MESES_LETRA = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const grafico = computed(() => {
  if (modoMensal.value !== 'ano') return null
  const porMes = new Map(relatorioMensalFiltrado.value.map(i => [Number(i.mes_ref.split('/')[0]), i]))
  const W = 340, H = 150, L = 4, Rr = 4, T = 18, B = 22
  const slot = (W - L - Rr) / 12, bw = Math.min(10, slot / 2 - 1.5), ch = H - T - B
  const val = (i) => [Number(i?.receitas_mei || 0), Number(i?.saidas_operacionais || 0) + Number(i?.saidas_pessoais || 0)]
  const max = Math.max(1, ...[...porMes.values()].flatMap(val))
  const barras = []
  for (let m = 1; m <= 12; m++) {
    const i = porMes.get(m); const [r, d] = val(i); const cx = L + (m - 1) * slot + slot / 2
    barras.push({ m, ref: `${String(m).padStart(2, '0')}/${anoFiltroMensal.value}`, tem: !!i, letra: MESES_LETRA[m - 1], cx,
      rx: cx - bw - 1, dx: cx + 1, w: bw, rh: (r / max) * ch, dh: (d / max) * ch, base: T + ch, slotX: cx - slot / 2, slot })
  }
  return { W, H, T, ch, max, barras }
})
const verTodosMeses = ref(false)
const mesesDoAno = computed(() => [...relatorioMensalFiltrado.value]
  .sort((a, b) => Number(b.mes_ref.split('/')[0]) - Number(a.mes_ref.split('/')[0]))
  .map(i => ({ ref: i.mes_ref, nome: NOMES_MES[Number(i.mes_ref.split('/')[0]) - 1], receita: Number(i.receitas_mei || 0),
    despesa: Number(i.saidas_operacionais || 0) + Number(i.saidas_pessoais || 0), sobra: Number(i.saldo_mes || 0) })))
const mesesDoAnoVisiveis = computed(() => (verTodosMeses.value ? mesesDoAno.value : mesesDoAno.value.slice(0, 6)))

function resumoBancoPorPeriodo(banco, ano, mes = '') {
  const items = s.financeiro.filter(i => {
    const isBanco = (i.banco || 'pagbank') === banco
    const isAno = (i.data || '').startsWith(ano)
    const isMes = mes ? i.mes_ref === mes : true
    return isBanco && isAno && isMes
  })
  // Transferências entre contas próprias (natureza 'interna') ficam de fora,
  // igual em todo o resto do Financeiro — mover dinheiro do PagBank pro Itaú
  // não é receita nem despesa do negócio.
  const { entradas, saidas, saldo } = totaisCaixa(items)
  return { receitas: entradas, saidas, saldo }
}

// Bancos do período (só os configurados ou que tiveram movimento)
const BANCOS_RESUMO = [
  { id: 'pagbank', nome: 'PagBank', icon: 'fa-mobile-screen', tem: temContasPagbank },
  { id: 'itau', nome: 'Itaú', icon: 'fa-building-columns', tem: temContasItau },
  { id: 'bb', nome: 'Banco do Brasil', icon: 'fa-landmark', tem: temContasBb },
]
const bancosResumo = computed(() => BANCOS_RESUMO
  .map(b => ({ ...b, ...resumoBancoPorPeriodo(b.id, anoFiltroMensal.value, mesFiltroMensal.value) }))
  .filter(b => b.tem.value || b.receitas || b.saidas))

// ── Categorias do período (transferências entre contas próprias ficam de fora) ──
const catTipo = ref('saidas') // 'saidas' | 'entradas'
const verTodasCats = ref(false)
watch(catTipo, () => { verTodasCats.value = false })
const categoriasPorDirecao = computed(() => {
  const mapas = { entradas: new Map(), saidas: new Map() }
  s.financeiro.forEach(i => {
    if ((i.natureza || '') === 'interna') return
    if (!(i.data || '').startsWith(anoFiltroMensal.value)) return
    if (mesFiltroMensal.value && i.mes_ref !== mesFiltroMensal.value) return
    const mapa = Number(i.valor) >= 0 ? mapas.entradas : mapas.saidas
    const chave = i.categoria || 'Sem categoria'
    if (!mapa.has(chave)) mapa.set(chave, { categoria: chave, total: 0, quantidade: 0 })
    const a = mapa.get(chave); a.total += Math.abs(Number(i.valor)); a.quantidade += 1
  })
  const fechar = (m) => {
    const lista = [...m.values()].sort((a, b) => b.total - a.total)
    const soma = lista.reduce((x, c) => x + c.total, 0) || 1
    return lista.map(c => ({ ...c, pct: Math.round((c.total / soma) * 100) }))
  }
  return { entradas: fechar(mapas.entradas), saidas: fechar(mapas.saidas) }
})
const catLista = computed(() => categoriasPorDirecao.value[catTipo.value])
const catVisiveis = computed(() => (verTodasCats.value ? catLista.value : catLista.value.slice(0, 5)))

// Abre as Movimentações já filtradas (mesmo mês, e categoria ou banco tocado)
function verMovimentacoes({ categoria = '', banco = '' } = {}) {
  limparFiltros()
  filtroCategoria.value = categoria
  filtroBanco.value = banco
  filtroMes.value = modoMensal.value === 'mes' ? mesFiltroMensal.value : ''
  abaAtiva.value = 'lancamentos'
  nextTick(() => window.scrollTo?.({ top: 0 }))
}

// ── Anual ──
const anoRelAnual = ref(String(new Date().getFullYear()))

const relatorioAnualMeses = computed(() =>
  s.relatorioMensalMei
    .filter(i => i.mes_ref.endsWith(`/${anoRelAnual.value}`))
    .sort((a, b) => Number(a.mes_ref.split('/')[0]) - Number(b.mes_ref.split('/')[0]))
)

const totalAnual = computed(() => {
  const m = relatorioAnualMeses.value
  return {
    receitas:       m.reduce((a, i) => a + i.receitas_mei, 0),
    outras_entradas: m.reduce((a, i) => a + (i.outras_entradas_nao_mei || 0), 0),
    operacional:    m.reduce((a, i) => a + i.saidas_operacionais, 0),
    pessoal:        m.reduce((a, i) => a + i.saidas_pessoais, 0),
    saldo:          m.reduce((a, i) => a + i.saldo_operacional, 0)
  }
})

const maxBarraValor = computed(() =>
  Math.max(1, ...relatorioAnualMeses.value.flatMap(i => [i.receitas_mei, i.saidas_operacionais]))
)

function barraAltura(valor) {
  return Math.max(2, Math.round((valor / maxBarraValor.value) * 60))
}

function selecionarCategoria(categoria) {
  filtroCategoria.value = categoria
  filtroNatureza.value = '' // Limpa o filtro de natureza ao selecionar uma categoria específica
}

function selecionarNatureza(natureza) {
  filtroNatureza.value = filtroNatureza.value === natureza ? '' : natureza
  filtroCategoria.value = '' // Limpa o filtro de categoria ao selecionar uma natureza
}

// ── Multi-seleção ──
const modoSelecao    = ref(false)
const selecionados   = ref(new Set())

// Long press para ativar seleção (500ms)
let _longPressTimer = null
function iniciarLongPress(item) {
  _longPressTimer = setTimeout(() => {
    if (!modoSelecao.value) {
      modoSelecao.value = true
      if (navigator.vibrate) navigator.vibrate(30)
    }
    const novo = new Set(selecionados.value)
    novo.add(item.id)
    selecionados.value = novo
  }, 500)
}
function cancelarLongPress() {
  clearTimeout(_longPressTimer)
}
const modalLoteAberto = ref(false)

function toggleSelecao() {
  modoSelecao.value = !modoSelecao.value
  if (!modoSelecao.value) selecionados.value = new Set()
}

function toggleItem(id) {
  const novo = new Set(selecionados.value)
  novo.has(id) ? novo.delete(id) : novo.add(id)
  selecionados.value = novo
}

const todosSelecionados = computed(() =>
  lancamentosFiltrados.value.length > 0 &&
  lancamentosFiltrados.value.every(i => selecionados.value.has(i.id))
)

function toggleSelecionarTodos() {
  if (todosSelecionados.value) {
    selecionados.value = new Set()
  } else {
    selecionados.value = new Set(lancamentosFiltrados.value.map(i => i.id))
  }
}

function limparSelecao() { selecionados.value = new Set() }

function abrirModalLote() { modalLoteAberto.value = true }

function abrirModalEdicao(item) {
  lancamentoEmEdicao.value = item
}

function onLoteSalvo() {
  modalLoteAberto.value = false
  selecionados.value = new Set()
  modoSelecao.value = false
}

const bancosComLancamentos = computed(() => {
  const config = [
    { id: 'pagbank', label: 'PagBank' },
    { id: 'itau',    label: 'Itaú' },
    { id: 'bb',      label: 'BB' }
  ]
  return config
    .map(b => ({ ...b, count: s.financeiro.filter(i => (i.banco || 'pagbank') === b.id).length }))
    .filter(b => b.count > 0)
})

async function handleExcluirPorBanco(banco) {
  const labels = { pagbank: 'PagBank', itau: 'Itaú', bb: 'BB', todos: 'todos os bancos' }
  const count = banco === 'todos'
    ? s.financeiro.length
    : s.financeiro.filter(i => (i.banco || 'pagbank') === banco).length
  const ok = await confirmar.ask(
    `Isso irá apagar permanentemente ${count} lançamento(s) de ${labels[banco] || banco}. Deseja continuar?`,
    { title: 'Excluir Extrato', icon: 'fas fa-trash-can', confirmLabel: 'Excluir', type: 'danger' }
  )
  if (ok) {
    await s.limparFinanceiroPorBanco(banco)
    mostrarExcluirBanco.value = false
  }
}

// ── Helpers ──
// ── Relatórios ──────────────────────────────────────────────
const TETO_BASE_ANUAL = computed(() => s.company.teto_mei_anual || 81000)
// No ano de abertura o teto é proporcional: teto ÷ 12 × meses de atividade (mês da abertura conta inteiro).
const mesesAtividadeNoAno = computed(() => {
  const ab = String(s.company.mei_data_abertura || '')
  const [y, m] = ab.split('-').map(Number)
  if (!y || !m) return 12
  const ano = Number(anoRelAnual.value)
  if (y === ano) return Math.max(1, 13 - m)
  return y > ano ? 0 : 12
})
const TETO_MEI_ANUAL = computed(() => TETO_BASE_ANUAL.value / 12 * mesesAtividadeNoAno.value)
const TETO_COM_TOLERANCIA = computed(() => TETO_MEI_ANUAL.value * 1.2)   // excesso de até 20%
// Contribuinte vem do cadastro da empresa (Ajustes), nunca fixo no código.
const nomeContribuinte = computed(() =>
  s.company.razao_social || s.company.nome || 'Não informado — preencha em Ajustes')

const relTipo = ref('mensal')
const anoRelatorioAtual = computed(() => anoRelAnual.value)
const incluirRendasPessoais = ref(false)

// Meses disponíveis como { value, label } para o select do relatório mensal
const mesesRelatorio = computed(() =>
  mesesDisponiveis.value.map(m => ({ value: m, label: m }))
)

// Mês selecionado no relatório mensal (default: mês mais recente disponível)
const relMensalMesRef = ref('')
watch(mesesDisponiveis, (meses) => {
  if (meses.length && !relMensalMesRef.value) relMensalMesRef.value = meses[0]
}, { immediate: true })

// Dados do mês selecionado no relatório mensal
const dadosRelMensal = computed(() =>
  s.relatorioMensalMei.find(i => i.mes_ref === relMensalMesRef.value) || null
)

// Documento oficial não se gera zerado: sem competência/dado o botão
// desabilita e o motivo fica visível (nada de PDF oficial em branco).
const motivoSemLivroCaixa = computed(() => {
  if (!mesesRelatorio.value.length) return 'Ainda não há lançamentos: importe um extrato ou registre movimentações para gerar o Livro Caixa.'
  if (!relMensalMesRef.value || !dadosRelMensal.value) return 'Escolha uma competência com lançamentos para gerar o Livro Caixa.'
  return ''
})
const motivoSemDASN = computed(() => {
  if (!anosDisponiveis.value.length) return 'Ainda não há lançamentos: importe um extrato ou registre movimentações para gerar a DASN-SIMEI.'
  if (!relatorioAnualMeses.value.length) return `Sem lançamentos em ${anoRelAnual.value}: escolha um ano com dados para gerar a DASN-SIMEI.`
  return ''
})

// Lançamentos do mês selecionado — MEI (entradas)
const lancMensalEntradas = computed(() => {
  if (!relMensalMesRef.value) return []
  return s.financeiro.filter(i =>
    i.mes_ref === relMensalMesRef.value &&
    i.natureza === 'entrada' &&
    i.categoria !== 'Rendimento Financeiro' &&
    i.valor > 0
  )
})

// Lançamentos do mês — entradas não-MEI (pessoal positivo, ex: Renda Pessoal)
const lancMensalNaoMei = computed(() => {
  if (!relMensalMesRef.value) return []
  return s.financeiro.filter(i =>
    i.mes_ref === relMensalMesRef.value &&
    i.natureza === 'pessoal' &&
    i.valor > 0
  )
})

// Lançamentos do mês — despesas (operacionais + pessoais se solicitado)
const lancMensalSaidasParaDoc = computed(() => {
  if (!relMensalMesRef.value) return []
  return s.financeiro.filter(i =>
    i.mes_ref === relMensalMesRef.value &&
    (i.natureza === 'operacional' || (incluirRendasPessoais.value && i.natureza === 'pessoal' && i.valor < 0))
  )
})

// Faturamento MEI do ano do relatório
const faturamentoAnoRel = computed(() =>
  s.relatorioMensalMei
    .filter(i => i.mes_ref.endsWith(`/${anoRelAnual.value}`))
    .reduce((a, i) => a + (i.receitas_mei || 0), 0)
)

const percentualTeto = computed(() =>
  TETO_MEI_ANUAL.value > 0 ? (faturamentoAnoRel.value / TETO_MEI_ANUAL.value) * 100 : 0
)

// Acumulado do ano até o mês selecionado no relatório mensal
const acumuladoAteMes = computed(() => {
  const [mesAtual, anoAtual] = (relMensalMesRef.value || '').split('/')
  if (!mesAtual || !anoAtual) return { receitas_mei: 0, saidas_operacionais: 0, saldo_operacional: 0, pct_teto: 0 }
  const mesesDoAno = s.relatorioMensalMei.filter(i => {
    const [m, a] = i.mes_ref.split('/')
    return a === anoAtual && Number(m) <= Number(mesAtual)
  })
  const receitas_mei = mesesDoAno.reduce((a, i) => a + (i.receitas_mei || 0), 0)
  const saidas_operacionais = mesesDoAno.reduce((a, i) => a + (i.saidas_operacionais || 0), 0)
  return {
    receitas_mei,
    saidas_operacionais,
    saldo_operacional: receitas_mei - saidas_operacionais,
    pct_teto: TETO_MEI_ANUAL.value > 0 ? (receitas_mei / TETO_MEI_ANUAL.value) * 100 : 0
  }
})

// ── Geração de documentos oficiais ──────────────────────────────
function gerarDocLivroCaixa() {
  gerarLivroCaixa({
    mes_ref:  relMensalMesRef.value,
    empresa:  s.company,
    entradas: lancMensalEntradas.value,
    naoMei:   lancMensalNaoMei.value,
    saidas:   lancMensalSaidasParaDoc.value,
    totais:   dadosRelMensal.value || {},
    acumulado: acumuladoAteMes.value,
    incluirNaoMei: incluirRendasPessoais.value
  })
}

function gerarDocDASN() {
  gerarDASNSIMEI({
    ano:      anoRelAnual.value,
    empresa:  s.company,
    meses:    relatorioAnualMeses.value,
    totais:   totalAnual.value,
    tetoAnual: TETO_MEI_ANUAL.value,
    pctTeto:  percentualTeto.value,
    incluirNaoMei: incluirRendasPessoais.value
  })
}

function retirSegura(mes) {
  // "Retirada segura" = o que o negócio gerou no mês (receitas − despesas operacionais) menos a reserva de giro.
  // Não é saldo do banco.
  const geradoNoMes = mes.total_gerado_retirada || 0
  const reservaGiro = s.reservaGiroEm(mes.mes_ref) || 0
  return geradoNoMes - reservaGiro
}
// O que já saiu do negócio para o bolso no mês (Pró-labore + transferências da conta PJ para contas próprias)
const retiradoMes = (mes) => Number(mes.retirado_negocio || 0)

// ── Meta de Retirada: accordions (detalhe do cálculo por mês + explicação) ──
// Fechados por padrão para manter o card enxuto; o usuário abre só o que
// quer conferir.
const detalhesAbertos = reactive({})
function toggleDetalhesMes(mesRef) {
  detalhesAbertos[mesRef] = !detalhesAbertos[mesRef]
}

// ── Importar: situação de cada banco ─────────────────────────
const BANCOS_IMPORT = [
  { id: 'pagbank', nome: 'PagBank', formato: 'CSV', icone: 'fa-file-csv', tem: temContasPagbank },
  { id: 'itau',    nome: 'Itaú',    formato: 'PDF', icone: 'fa-file-pdf', tem: temContasItau },
  { id: 'bb',      nome: 'Banco do Brasil', formato: 'CSV', icone: 'fa-file-csv', tem: temContasBb },
]
const ISO_OK = /^\d{4}-\d{2}-\d{2}$/
const brDe = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const diasDesde = (iso) => Math.max(0, Math.round((Date.parse(`${hoje()}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86400000))
const situacaoBancos = computed(() => BANCOS_IMPORT.filter(b => b.tem.value).map(b => {
  const itens = s.financeiro.filter(i => (i.banco || 'pagbank') === b.id)
  const datas = itens.map(i => String(i.data || '').slice(0, 10)).filter(d => ISO_OK.test(d)).sort()
  const base = { id: b.id, nome: b.nome, formato: b.formato, icone: b.icone, total: itens.length }
  if (!datas.length) return { ...base, estado: 'vazio', selo: 'Sem dados', ultimaBr: '', dica: '' }
  const primeira = datas[0], ultima = datas[datas.length - 1], dias = diasDesde(ultima)
  // meses do meio do período sem nenhum lançamento (pode ser normal, mas vale conferir)
  const comLanc = new Set(datas.map(d => d.slice(0, 7)))
  const faltam = []
  let [a, m] = primeira.slice(0, 7).split('-').map(Number)
  const fim = ultima.slice(0, 7)
  for (let k = 0; k < 240; k++) {
    const ym = `${a}-${String(m).padStart(2, '0')}`
    if (ym > fim) break
    if (!comLanc.has(ym)) faltam.push(ym)
    if (++m > 12) { m = 1; a++ }
  }
  const estado = dias <= 7 ? 'em-dia' : dias <= 30 ? 'atencao' : 'defasado'
  let dica = ''
  if (dias > 7) dica = `Baixe o extrato a partir de ${brDe(ultima)}.`
  else if (faltam.length) dica = 'Há meses sem lançamentos no meio do período. Se faltou importar, envie o extrato desses meses.'
  return { ...base, estado, selo: estado === 'em-dia' ? 'Em dia' : `Há ${dias} dias`, ultimaBr: brDe(ultima), dica }
}))
// Lançamentos sem categoria (entrada fora da receita MEI; saída conta como despesa até classificar)
const pendClassificar = computed(() => {
  let qtd = 0, valor = 0
  for (const i of s.financeiro) if (i.categoria === 'A classificar') { qtd++; valor += Math.abs(Number(i.valor) || 0) }
  return { qtd, valor }
})
const NOMES_BANCO_IMPORTACAO = { pagbank: 'PagBank', itau: 'Itaú', bb: 'Banco do Brasil' }
function nomeBancoImportacao(banco) { return NOMES_BANCO_IMPORTACAO[banco] || '' }
async function desfazerUltimaImportacao() {
  const lote = s.ultimaImportacao
  if (!lote?.ids?.length) return
  const ok = await confirmar.ask(
    `Isso remove os ${lote.ids.length} lançamento(s) da última importação${nomeBancoImportacao(lote.banco) ? ` do ${nomeBancoImportacao(lote.banco)}` : ''}. Deseja continuar?`,
    { title: 'Desfazer importação', icon: 'fas fa-rotate-left', confirmLabel: 'Desfazer', type: 'danger' }
  )
  if (ok) await s.desfazerUltimaImportacao()
}
function abrirAClassificar(mes = '') {
  limparFiltros()
  filtroCategoria.value = 'A classificar'
  filtroMes.value = mes
  abaAtiva.value = 'lancamentos'
  nextTick(() => window.scrollTo?.({ top: 0 }))
}

// ── Meta de Retirada ─────────────────────────────────────────
const ROTULO_STATUS_META = { ok: 'Meta atingida', parcial: 'Abaixo da meta', baixo: 'Sem margem', 'sem-meta': 'Sem meta definida' }
const mesAtualRef = `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`
const mesesMeta = computed(() => s.resumoProducaoPorMes.map(m => m.mes_ref)) // mais recente primeiro
// O mês é o MESMO filtro de mês das Movimentações e do Resumo: navegar numa aba vale nas outras
const mesMeta = computed({
  get: () => (mesesMeta.value.includes(filtroMes.value) ? filtroMes.value : (mesesMeta.value[0] || '')),
  set: (v) => { if (v) filtroMes.value = v },
})
const itemMeta = computed(() => s.resumoProducaoPorMes.find(m => m.mes_ref === mesMeta.value) || null)
const idxMeta = computed(() => mesesMeta.value.indexOf(mesMeta.value))
const temMetaAnterior = computed(() => idxMeta.value >= 0 && idxMeta.value < mesesMeta.value.length - 1)
const temMetaProximo = computed(() => idxMeta.value > 0)
function metaAnterior() { if (temMetaAnterior.value) mesMeta.value = mesesMeta.value[idxMeta.value + 1] }
function metaProximo() { if (temMetaProximo.value) mesMeta.value = mesesMeta.value[idxMeta.value - 1] }

const metaDoMes = computed(() => (itemMeta.value ? Number(s.metaSalarioEm(itemMeta.value.mes_ref) || 0) : 0))
const seguraMes = computed(() => (itemMeta.value ? retirSegura(itemMeta.value) : 0))
const retiradoMesSel = computed(() => (itemMeta.value ? retiradoMes(itemMeta.value) : 0))
const disponivelMes = computed(() => seguraMes.value - retiradoMesSel.value)
const pctMeta = computed(() => (metaDoMes.value > 0 ? Math.round(Math.min(100, Math.max(0, seguraMes.value) / metaDoMes.value * 100)) : 0))
const statusMeta = computed(() => {
  if (!(metaDoMes.value > 0)) return 'sem-meta'
  return seguraMes.value >= metaDoMes.value ? 'ok' : seguraMes.value > 0 ? 'parcial' : 'baixo'
})
const metaEmAndamento = computed(() => mesMeta.value === mesAtualRef)
const mensagemMeta = computed(() => {
  if (!itemMeta.value) return ''
  const ret = retiradoMesSel.value
  if (seguraMes.value <= 0) return `Depois de separar a reserva, o negócio ainda não gerou margem para retirada neste mês.${ret > 0 ? ` Você já retirou ${Rs(ret)}.` : ''}`
  if (ret > seguraMes.value) return `Você já retirou ${Rs(ret - seguraMes.value)} a mais do que a retirada segura deste mês.`
  if (disponivelMes.value > 0) return `Ainda dá para retirar até ${Rs(disponivelMes.value)} sem faltar dinheiro para os insumos.`
  return 'Você já retirou tudo o que o mês permite.'
})

// Histórico dos últimos 12 meses: barra = retirada segura; traço = meta daquele mês
const graficoMeta = computed(() => {
  const lista = s.resumoProducaoPorMes.slice(0, 12).reverse()
  if (lista.length < 2) return null
  const W = 340, H = 150, Lm = 4, T = 18, B = 22, ch = H - T - B
  const dados = lista.map(m => ({ ref: m.mes_ref, segura: Math.max(0, retirSegura(m)), meta: Number(s.metaSalarioEm(m.mes_ref) || 0) }))
  const max = Math.max(1, ...dados.map(d => Math.max(d.segura, d.meta)))
  const slot = (W - 2 * Lm) / dados.length, bw = Math.min(20, slot - 6)
  const barras = dados.map((d, i) => {
    const cx = Lm + i * slot + slot / 2, h = (d.segura / max) * ch
    return {
      ref: d.ref, meta: d.meta, cx, slotX: cx - slot / 2, slot, w: bw, x: cx - bw / 2, h, y: T + ch - h,
      yMeta: T + ch - (d.meta / max) * ch, status: d.meta > 0 && d.segura >= d.meta ? 'ok' : 'parcial',
      rotulo: NOMES_MES[Number(d.ref.split('/')[0]) - 1].slice(0, 3),
    }
  })
  return { W, H, max, base: T + ch, barras }
})
const resumoHistorico = computed(() => {
  const fechados = s.resumoProducaoPorMes.filter(m => m.mes_ref !== mesAtualRef).slice(0, 6)
  if (!fechados.length) return ''
  const media = fechados.reduce((a, m) => a + Math.max(0, retirSegura(m)), 0) / fechados.length
  const comMeta = fechados.filter(m => Number(s.metaSalarioEm(m.mes_ref) || 0) > 0)
  const bateu = comMeta.filter(m => retirSegura(m) >= Number(s.metaSalarioEm(m.mes_ref))).length
  const plural = fechados.length === 1 ? 'mês fechado' : 'meses fechados'
  return comMeta.length
    ? `Meta batida em ${bateu} dos últimos ${fechados.length} ${plural} · retirada segura média de ${Rs(media)}.`
    : `Retirada segura média dos últimos ${fechados.length} ${plural}: ${Rs(media)}.`
})

// Meta e giro (versionados: mudar hoje não reescreve os meses passados)
const giroValor = computed(() => Number(s.reservaGiroEm(mesAtualRef) || 0))
const giroTexto = computed(() => (Number(s.company.reserva_operacional_fixa || 0) > 0
  ? 'Valor fixo definido por você'
  : 'Calculado pela média dos seus gastos com insumos'))
const modalMeta = ref(false)
const formMeta = reactive({ meta: 0, giro: 0 })
function abrirModalMeta() {
  formMeta.meta = Number(s.company.meta_salario_mensal || 0)
  formMeta.giro = Number(s.company.reserva_operacional_fixa || 0)
  modalMeta.value = true
}
function salvarMeta() {
  const meta = Number(formMeta.meta) || 0
  const giro = Number(formMeta.giro) || 0
  s.saveCompany({
    meta_salario_mensal: meta,
    meta_salario_historico: proximoHistorico(s.company.meta_salario_historico, s.company.meta_salario_mensal, meta, mesAtualRef),
    reserva_operacional_fixa: giro,
    reserva_operacional_historico: proximoHistorico(s.company.reserva_operacional_historico, s.company.reserva_operacional_fixa, giro, mesAtualRef),
  })
  modalMeta.value = false
  s.notify('Meta atualizada! Vale do mês atual em diante.')
}

// ── Resumo Mensal: accordion da composição de cada card de mês ──
// Mesmo princípio: o card mostra só o resultado (o que sobrou + 2
// indicadores-chave); a composição completa (receita/despesas linha a
// linha) fica escondida até o usuário pedir.
const detalhesMensalAbertos = reactive({})
function toggleDetalhesMensal(mesRef) {
  detalhesMensalAbertos[mesRef] = !detalhesMensalAbertos[mesRef]
}

onMounted(() => s.carregarFinanceiro())
</script>

<style scoped>
/* seletor de grupo agora usa .seg-control/.seg-btn globais (main.css) */
/* ── Painel excluir por banco ─────────────────────────────── */

/* Transição painel excluir */



/* ── Barra discreta de ações da lista ─── */
.lista-acoes-bar {
  display: flex;
  justify-content: flex-end;
  padding: 8px 16px 4px;
  background: transparent;
}
.btn-selecionar-sutil {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: var(--r-full);
  background: transparent;
  color: var(--muted);
  font-size: var(--fs-sm);
  font-weight: 700;
  transition: all var(--t);
}
.btn-selecionar-sutil:active {
  background: var(--cream-deep);
  color: var(--brown-mid);
  border-color: var(--brown-mid);
}
.btn-selecionar-sutil i { font-size: var(--fs-sm); }

/* ── Botão fechar seleção ─── */
.sel-fechar-btn { background: rgba(255,255,255,.14); border: none; color: rgba(255,255,255,.9); width: 44px; height: 44px; border-radius: var(--r-full); display: flex; align-items: center; justify-content: center; font-size: var(--fs-xl); flex-shrink: 0; margin-left: auto; }
.sel-fechar-btn:active { background: rgba(255,255,255,.22); }

/* ── Cabeçalho ─── */
/* Cabeçalho padrão (main.css); aqui só o respiro de baixo some,
   porque a navegação de abas é a última faixa do cabeçalho. */
.tab-financeiro .tab-hdr { padding-bottom: 0; }
.tab-financeiro .aba-btn { flex: 0 0 auto; padding-left: 12px; padding-right: 12px; }

/* ── Importadores ─── */
.importador-panel { margin: 0 -14px; border-top: 1px solid var(--border); background: var(--bg); }

.cat-list { display: flex; flex-direction: column; }
.cat-list-grupo { font-size: var(--fs-sm); font-weight: 800; color: var(--brown-mid); padding: 12px 16px 6px; background: var(--cream); border-bottom: .5px solid var(--border); }
.cat-list-item { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 10px 16px; border: none; border-bottom: .5px solid var(--border); background: var(--surface); color: var(--text); font-size: var(--fs-lg); font-weight: 600; text-align: left; width: 100%; transition: background var(--t); }
.cat-list-item:last-child { border-bottom: none; }
.cat-list-item:active { background: var(--gold-bg); }
.cat-list-item.active {
  background: var(--gold-bg);
  color: var(--brown-dark);
  border-left: 3px solid var(--brown);
  padding-left: 13px;
}
.cat-list-icon { width: 20px; text-align: center; color: var(--muted); font-size: var(--fs-lg); flex-shrink: 0; }
.cat-list-item.active .cat-list-icon { color: var(--brown-mid); }
.cat-list-item span { flex: 1; }
.cat-list-check { color: var(--brown); font-size: var(--fs-md); }
.grupo { margin-bottom: 4px; }
.grupo-titulo { font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; margin-bottom: 8px; display: flex; align-items: center; gap: 6px; }
.grupo-natureza { padding: 2px 7px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; }
.nat-entrada { background: var(--green-bg); color: var(--green); }
.nat-operacional { background: var(--red-bg); color: var(--red); }
.nat-pessoal { background: var(--gold-bg); color: var(--orange); }
.filtro-select { padding: 7px 10px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--bg); color: var(--text); font-size: var(--fs-sm); appearance: none; }
.filtro-select.sm { width: auto; min-width: 80px; }
.nat-interna { background: var(--blue-bg); color: var(--blue); }
.check-icon { color: var(--brown) !important; font-size: var(--fs-sm) !important; width: auto !important; }

/* ── Estilos Filtros Modernos Consolidados ── */
/* Filtros fixos ABAIXO do cabeçalho da tela (altura medida pelo
   TelaHeader), nunca por cima dele. */

.periodo-mini-nav { display: flex; align-items: center; gap: 8px; padding: 11px 16px; border-bottom: 1px solid var(--border); background: var(--surface); }






/* ── Barra de filtros compacta (Movimentações): uma linha de chips + popover ── */
































/* Transições */



/* ── Aviso transferência interna ─── */
.trans-interna-hint { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 10px 16px; background: none; border: none; border-top: 1px solid var(--border); font-size: var(--fs-sm); font-weight: 700; color: var(--gold-dark); cursor: pointer; text-align: left; }
.trans-interna-hint i { font-size: var(--fs-md); }

/* ── Barra de seleção em lote ─── */
.selecao-dica { font-size: var(--fs-sm); color: var(--muted); padding: 10px 16px 4px; display: flex; align-items: center; gap: 8px; }
.selecao-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 12px; background: var(--brown-dark); color: var(--surface); flex-shrink: 0; }
.sel-all-btn { background: none; border: none; min-height: 44px; padding: 0 6px; color: rgba(255,255,255,.92); font-size: var(--fs-md); font-weight: 700; display: flex; align-items: center; gap: 8px; }
.sel-all-btn i { font-size: var(--fs-xl); color: var(--gold-light); }
.sel-count { font-size: var(--fs-md); font-weight: 800; color: var(--gold-light); }

/* ── Lista ─── */
.lancamentos-list { padding-top: 8px; padding-bottom: max(96px, calc(72px + env(safe-area-inset-bottom))); touch-action: pan-y; }
.lancamento-row { margin: 0 16px 10px; min-height: 64px; }

.row-operacional { border-left-color: var(--red); }
.row-pessoal { border-left-color: var(--purple); }
.row-entrada { border-left-color: var(--green); }
.row-interna { opacity: .65; background: var(--gold-bg); border-left-color: var(--gold); }
.row-interna:active { background: var(--gold-bg); }

.row-selected { background: var(--gold-bg) !important; }

/* Checkbox de seleção */
.row-check { width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.row-check i { font-size: var(--fs-2xl); color: var(--muted); transition: color var(--t); }
.row-selected .row-check i { color: var(--brown); }

/* ── Barra flutuante de lote ─── */
.barra-lote {
  position: fixed;
  bottom: max(80px, calc(72px + env(safe-area-inset-bottom)));
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 448px;
  background: var(--brown-dark);
  border-radius: var(--r-xl);
  padding: 12px 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 32px rgba(43,21,22,.35);
  z-index: var(--z-overlay);
}
.barra-lote-info { display: flex; align-items: baseline; gap: 4px; flex: 1; }
.barra-lote-info strong { color: var(--gold-light); font-size: var(--fs-xl); font-weight: 800; }
.barra-lote-info span  { color: rgba(255,255,255,.65); font-size: var(--fs-sm); }

.barra-btn { padding: 8px 14px; border: none; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 700; display: flex; align-items: center; gap: 6px; transition: all var(--t); white-space: nowrap; }
.barra-btn.cancel  { background: rgba(255,255,255,.12); color: rgba(255,255,255,.8); }
.barra-btn.cancel:active  { background: rgba(255,255,255,.22); }
.barra-btn.primary { background: var(--gold); color: var(--brown-dark); }
.barra-btn.primary:active { background: var(--gold-light); }

/* Transição barra lote */
.barra-lote-enter-active, .barra-lote-leave-active { transition: all .22s var(--t-spring); }
.barra-lote-enter-from, .barra-lote-leave-to { opacity: 0; transform: translateX(-50%) translateY(16px) scale(.95); }
.row-banco-badge { width: 26px; height: 26px; border-radius: var(--r-s); font-size: var(--fs-sm); font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.row-banco-badge.pagbank { background: var(--gold-bg); color: var(--gold-dark); }
.row-banco-badge.itau    { background: var(--blue-bg); color: var(--blue); }
.row-banco-badge.bb      { background: var(--gold-bg); color: var(--blue); }
.row-left { flex: 1; min-width: 0; }
.row-title { font-size: var(--fs-lg); font-weight: 600; color: var(--text); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; line-height: 1.3; }
.row-subtitle { font-size: var(--fs-sm); color: var(--muted); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 3px; }

/* Vazios: EstadoVazio (ui/EstadoVazio.vue); mo/rs/im-vazio seguem próprios */

/* ── Relatório ─── */
.relatorio-wrap { padding: 14px 16px max(96px, calc(72px + env(safe-area-inset-bottom))); display: flex; flex-direction: column; gap: 14px; }

/* Anual */

/* Gráfico */
.grafico-barras { display: flex; align-items: flex-end; gap: 6px; height: 80px; padding-bottom: 4px; overflow-x: auto; }
.barra-grupo { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 36px; flex-shrink: 0; }
.barra-labels { display: flex; align-items: flex-end; gap: 2px; height: 64px; }
.barra { width: 14px; border-radius: var(--r-xs) var(--r-xs) 0 0; transition: height 0.4s ease; }
.barra.entrada { background: var(--green); }
.barra.saida   { background: var(--red); opacity: .75; }
.barra-mes { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; white-space: nowrap; }

/* Tabela anual */

.renda-pessoal { background: var(--purple-bg); border-radius: var(--r-xs); padding-left: 4px; padding-right: 4px; }

/* ── Aba Relatórios ─────────────────────────────────────── */
.rel-tipo-nav { display: flex; gap: 8px; padding: 0; }
.rel-tipo-btn { flex: 1; min-height: 52px; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); color: var(--brown-mid); font-size: var(--fs-md); font-weight: 800; line-height: 1.25; text-align: center; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; transition: all var(--t); }
.rel-tipo-btn.active {
  background: var(--brown);
  color: var(--surface);
  border-color: var(--brown);
}

/* ── Barra de teto ── */
.teto-card { border-left: 3px solid var(--brown); }
.teto-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 12px; gap: 8px; }
.teto-titulo { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); }
.teto-sub { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; }
.teto-valor-wrap { text-align: right; flex-shrink: 0; }
.teto-valor { font-family: var(--mono); font-size: var(--fs-2xl); font-weight: 800; }
.teto-pct { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; }

.teto-barra-wrap { margin-bottom: 6px; }
.teto-barra-bg {
  position: relative;
  height: 12px;
  background: var(--cream-deep);
  border-radius: var(--r-full);
  overflow: hidden;
}
.teto-barra-fill {
  height: 100%;
  border-radius: var(--r-full);
  transition: width .6s ease;
}
.teto-barra-fill.ok      { background: var(--green); }
.teto-barra-fill.warning { background: var(--orange); }
.teto-barra-fill.danger  { background: var(--red); }
.teto-barra-mark { margin-top: 5px; text-align: right; padding-right: 2px; }
.teto-falta { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; display: inline-block; }

.teto-alertas { margin-top: 4px; }
.teto-alerta {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--r-md);
  font-size: var(--fs-md);
  font-weight: 600;
}
.teto-alerta.alerta-warning { background: var(--orange-bg); color: var(--orange); }
.teto-alerta.alerta-danger  { background: var(--red-bg); color: var(--red); }
.teto-alerta i { flex-shrink: 0; margin-top: 1px; }

/* ── Livro Caixa ── */
.lc-cabecalho {
  background: var(--cream);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 8px 10px;
  margin-bottom: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lc-cb-linha {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: var(--fs-sm);
}
.lc-cb-linha span { color: var(--muted); font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .4px; }
.lc-cb-linha strong { color: var(--text); font-size: var(--fs-md); overflow-wrap: break-word; line-height: 1.3; }

.lc-section-label {
  font-size: var(--fs-sm);
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .6px;
  padding: 8px 10px;
  margin: 16px 0 8px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
}
.lc-section-label.entrada { background: var(--green-bg); color: var(--green); }
.lc-section-label.saida   { background: var(--red-bg); color: var(--red); }
.lc-section-label.pessoal { background: var(--purple-bg); color: var(--purple); }
.lc-section-label:not(.entrada):not(.saida):not(.pessoal) { background: var(--cream); color: var(--brown-mid); }

.lc-tabela {
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lc-hdr { display: none; } /* hidden — using card layout instead */
.lc-row { flex-direction: column; align-items: stretch; gap: 4px; }
/* top line: badge + valor */
.lc-row .lc-col-cat  { order: 1; }
.lc-row .lc-col-val  { order: 1; }
.lc-row .lc-col-desc { order: 2; color: var(--text); font-size: var(--fs-sm); overflow-wrap: break-word; line-height: 1.35; }
.lc-row .lc-col-data { order: 3; color: var(--muted); font-size: var(--fs-sm); font-weight: 600; }
/* use flexbox row for first line via pseudo wrapper — handle in template instead */
.lc-col-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.lc-col-data { color: var(--muted); font-size: var(--fs-sm); font-weight: 600; }
.lc-col-desc { color: var(--text); overflow-wrap: break-word; line-height: 1.35; font-size: var(--fs-sm); }
.lc-col-cat  { }
.lc-col-val  { font-family: var(--mono); font-size: var(--fs-md); font-weight: 700; flex-shrink: 0; }
.lc-badge {
  display: inline-block;
  padding: 2px 6px;
  border-radius: var(--r-xs);
  font-size: var(--fs-sm);
  font-weight: 700;
  white-space: nowrap;
}
.lc-entrada { background: var(--green-bg); color: var(--green); }
.lc-saida   { background: var(--red-bg); color: var(--red); }
.lc-pessoal { background: var(--purple-bg); color: var(--purple); }

.lc-vazio { font-size: var(--fs-md); color: var(--muted); padding: 8px 0; }

.lc-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--cream);
  font-size: var(--fs-sm);
  font-weight: 700;
}
.lc-total-label { color: var(--text); }
.lc-total strong { font-family: var(--mono); font-size: var(--fs-md); }
.pessoal-total { border-top-color: var(--purple-bg); }

/* Resumo do mês */
.lc-resumo {
  margin-top: 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  overflow: hidden;
}
.lc-resumo-linha {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: var(--fs-sm);
  border-bottom: 1px solid var(--border);
}
.lc-resumo-linha:last-child { border-bottom: none; }
.lc-resumo-linha span { color: var(--muted); }
.lc-resumo-linha strong { font-family: var(--mono); font-size: var(--fs-sm); }
.lc-resumo-linha.destaque { background: var(--cream); font-weight: 700; }
.lc-resumo-linha.destaque span { color: var(--text); font-weight: 700; }
.lc-resumo-linha.sub { background: var(--bg); opacity: .8; }

/* Acumulado */
.lc-acumulado {
  margin-top: 14px;
  background: var(--gold-bg);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: 10px 12px;
}
.lc-acum-titulo {
  font-size: var(--fs-sm);
  font-weight: 800;
  color: var(--brown-mid);
  text-transform: uppercase;
  letter-spacing: .5px;
  margin-bottom: 10px;
}
.lc-acum-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.lc-acum-item {
  background: var(--surface);
  border-radius: var(--r-sm);
  padding: 8px 10px;
  border: 1px solid var(--border);
}
.lc-acum-item span { display: block; font-size: var(--fs-sm); color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: .3px; margin-bottom: 4px; }
.lc-acum-item strong { font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; }

/* Quadro anual */
.lc-quadro {
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-x: auto;
}
.lc-q-linha {
  display: grid;
  grid-template-columns: 62px 1fr 1fr;
  gap: 8px;
  padding: 10px 12px;
  font-size: var(--fs-sm);
  border: 1px solid var(--border);
  border-left: 5px solid var(--brown-light);
  border-radius: var(--r-md);
  background: var(--surface);
  
  align-items: center;
}
.lc-q-linha.hdr {
  font-size: var(--fs-sm);
  font-weight: 800;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: .4px;
  border-left-color: transparent;
  box-shadow: none;
  background: transparent;
}
.lc-q-linha.total {
  font-weight: 700;
  border-color: var(--border);
  border-left-color: var(--gold);
  background: var(--cream);
}
.lc-q-mes { color: var(--text); font-weight: 600; }
.lc-q-linha span { font-family: var(--mono); }
.lc-q-linha span:first-child { font-family: var(--font); }

/* Resumo anual */
.lc-resumo-anual {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  overflow: hidden;
}
.lra-linha {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  font-size: var(--fs-sm);
  border-bottom: 1px solid var(--border);
}
.lra-linha span { color: var(--muted); }
.lra-linha strong { font-family: var(--mono); font-size: var(--fs-md); }
.lra-linha.destaque { background: var(--cream); font-weight: 700; }
.lra-linha.destaque span { color: var(--text); font-weight: 700; }
.lra-linha.sub { background: var(--bg); opacity: .8; font-size: var(--fs-sm); }
.lra-verificacao {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  font-size: var(--fs-sm);
  font-weight: 700;
  background: var(--green-bg);
  color: var(--green);
  border-top: 1px solid var(--border);
}
.lra-verificacao i { font-size: var(--fs-md); }

/* Nota rodapé */
.rel-nota {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: var(--fs-sm);
  color: var(--muted);
  line-height: 1.5;
  padding: 10px 4px 4px;
}
.rel-nota i { flex-shrink: 0; color: var(--brown-light); margin-top: 1px; }

/* ── Meta de Retirada (reorganizada: KPIs no topo, um número principal
   por card, detalhes do cálculo e explicação escondidos por padrão) ── */

/* Cabeçalho — duas métricas com o mesmo peso visual, empilhadas no
   celular estreito (padrão do app, ver .mei-grid) e lado a lado a
   partir de 420px. */














/* Mês + selo de status — dá pra escanear a lista inteira sem ler números */







/* Número principal do card — o que a pessoa realmente veio ver */














/* Detalhes do cálculo — escondido por padrão, abre em lista vertical
   (evita o wrap quebrado que operadores soltos causavam em telas estreitas) */












/* Explicação do tempo de produção — accordion, some do caminho até que
   a pessoa peça por ele */









@media (min-width: 420px) {
  .mei-grid { display: grid; grid-template-columns: repeat(2, 1fr); }
}

/* ════════════════════════════════════════════════════════════
   FIXES SAMSUNG A22 — tela estreita (≤ 380px)
   ════════════════════════════════════════════════════════════ */

/* 2 ── Livro Caixa: layout mobile — descrição + valor na linha 1, data + tipo na linha 2 */
@media (max-width: 380px) {
  .lc-hdr { display: none; }
  .lc-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 0;
    padding: 9px 0;
  }
  .lc-col-desc {
    order: 0;
    flex: 1 1 calc(100% - 76px);
    min-width: 0;
    font-size: var(--fs-md);
    font-weight: 600;
    color: var(--text);
    padding-right: 6px;
    overflow-wrap: break-word;
    line-height: 1.35;
  }
  .lc-col-val {
    order: 1;
    flex: 0 0 auto;
    min-width: 72px;
    font-size: var(--fs-md);
    text-align: right;
    padding-top: 0;
  }
  .lc-col-data {
    order: 2;
    flex: 0 0 auto;
    font-size: var(--fs-sm);
    color: var(--muted);
    padding-top: 3px;
    margin-right: 8px;
  }
  .lc-col-cat {
    order: 3;
    flex: 0 0 auto;
    padding-top: 3px;
  }
}


/* 4 ── Quadros DASN (Receita + Despesas): 3 colunas, sem scroll */
.lc-quadro {
  width: 100%;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
}
.lc-quadro::-webkit-scrollbar { display: none; }

/* Botão gerar documento oficial */
.btn-gerar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  background: var(--blue);
  color: var(--surface);
  border: none;
  border-radius: var(--r-sm);
  font-size: var(--fs-sm);
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--t), transform var(--t);
  flex-shrink: 0;
}
.btn-gerar:active { background: var(--brown-dark); transform: scale(.96); }

.incluir-pessoal-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-sm);
  color: var(--muted);
  cursor: pointer;
}

.report-config-box { background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 14px; margin-bottom: 16px; display: flex; flex-direction: column; gap: 12px; }
.report-config-grid { display: grid; grid-template-columns: 1fr; gap: 10px; align-items: end; }
.report-config-grid .fg { margin: 0; }
.incluir-pessoal-toggle-modern { display: flex; align-items: center; gap: 6px; font-size: var(--fs-sm); color: var(--muted); cursor: pointer; flex: 1; min-width: 0; }
.btn-gerar-large { width: 100%; min-height: 52px; padding: 10px; background: var(--blue); color: var(--surface); border: none; border-radius: var(--r-md); font-size: var(--fs-lg); font-weight: 800; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; transition: all var(--t); }
.btn-gerar-large:active { background: var(--brown-dark); transform: scale(0.98); }
.btn-gerar-large:disabled { opacity: .5; cursor: default; transform: none; }
.rl-motivo { margin: 0; font-size: var(--fs-sm); font-weight: 600; line-height: 1.45; color: var(--muted); }

/* ════════════════════════════════════════════════════════════
   @MEDIA PRINT — formatação para impressão
   ════════════════════════════════════════════════════════════ */
@media print {
  /* Esconder chrome do app */
  .hdr, .nav, .tab-hdr,
  .rel-tipo-nav,
  .teto-alertas, .ano-selector-inline,
  .btn-abrir-import { display: none !important; }

  /* Resetar container */
  body, html { height: auto !important; overflow: visible !important; font-size: var(--fs-lg); }
  .shell, .main, 
  .relatorio-wrap {
    padding: 0 !important;
    gap: 10pt !important;
  }

  /* Cards sem sombra, sem quebra interna */
  .sheet-card {
    box-shadow: none !important;
    border: 1px solid var(--border) !important;
    break-inside: avoid;
    margin-bottom: 8pt;
  }

  /* Tabelas: mostrar sem scroll */
  .lc-quadro, .tabela-anual {
    overflow: visible !important;
  }
  .lc-q-linha  { min-width: auto !important; }
  .ta-hdr, .ta-row { min-width: auto !important; }

  /* Livro Caixa: restaurar grid de 4 colunas no papel */
  .lc-hdr {
    display: grid !important;
    grid-template-columns: 56px 1fr 80px 64px !important;
  }
  .lc-row {
    display: grid !important;
    grid-template-columns: 56px 1fr 80px 64px !important;
    flex-wrap: unset !important;
  }
  .lc-col-data, .lc-col-desc, .lc-col-cat, .lc-col-val {
    order: unset !important;
    flex: unset !important;
    padding-top: 0 !important;
  }

  /* Barra de teto sem alertas visuais desnecessários */
  .teto-card { border-left: 2px solid var(--text) !important; }

  /* Garantir cores legíveis no papel */
  
  
  
}

/* ══════════════════════════════════════════════════════════════
   Financeiro › Mensal — visual novo (classes mn-*, só desta aba)
══════════════════════════════════════════════════════════════ */



/* Período */














/* Blocos */











/* Por banco */















/* Card do mês */
















/* Composição (aberta sob demanda) */












/* Por categoria */








/* ── Movimentações: valor da linha e conta por extenso ── */
.lancamentos-list .row-right { font-family: var(--mono); font-size: var(--fs-xl); font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
.lancamentos-list .row-right.green { color: var(--green); }
.lancamentos-list .row-right.red { color: var(--red); }
.lancamentos-list .fl-dot { display: none; }
.lancamentos-list .fl-banco-sigla { display: none; }


/* ══ Financeiro › Importar (classes im-*) ══ */
.im-pagina { gap: 14px; }
.im-cab { padding: 0 2px; }
.im-titulo { margin: 0; font-size: var(--fs-3xl); font-weight: 800; line-height: 1.2; color: var(--brown-dark); }
.im-bloco { display: flex; flex-direction: column; gap: 10px; }
.im-passo-cab { display: flex; align-items: center; gap: 10px; padding: 0 2px; }
.im-passo-cab h4 { margin: 0; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.im-passo { width: 26px; height: 26px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--brown); color: var(--surface); font-size: var(--fs-sm); font-weight: 800; }
.im-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);  overflow: hidden; }
.im-card--painel .importador-panel { margin: 0; border-top: none; background: var(--surface); }
.im-card--risco { border-color: var(--red-dim); background: #fffafa; }

.im-vazio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 28px 20px; text-align: center; }
.im-vazio-icone { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--cream); color: var(--muted); font-size: var(--fs-3xl); margin-bottom: 4px; }
.im-vazio strong { font-size: var(--fs-xl); color: var(--brown-dark); }
.im-vazio span { font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }

/* Escolha do banco */







.im-banco:focus-visible, .im-admin-toggle:focus-visible, .im-excluir-btn:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: -3px; }

/* Excluir extratos */
.im-admin-toggle { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 64px; padding: 12px 16px; background: none; border: none; text-align: left; cursor: pointer; }
.im-admin-icone { width: 40px; height: 40px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--red-bg); color: var(--red); }
.im-admin-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.im-admin-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--red); }
.im-admin-txt small { font-size: var(--fs-sm); color: var(--muted); }
.im-admin-seta { font-size: var(--fs-sm); color: var(--muted); }
.im-excluir { display: flex; flex-direction: column; gap: 8px; padding: 4px 16px 16px; border-top: 1px solid var(--red-dim); }
.im-excluir-aviso { margin: 8px 0 4px; font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); }
.im-excluir-aviso i { color: var(--red); margin-right: 4px; }
.im-excluir-btn { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 10px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); cursor: pointer; text-align: left; }
.im-excluir-btn:active { background: var(--red-bg); }
.im-excluir-nome { flex: 1; font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); }
.im-excluir-qtd { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.im-excluir-btn i { font-size: var(--fs-sm); color: var(--muted); }
.im-excluir-btn--todos { border-color: var(--red-dim); background: var(--red-bg); }
.im-excluir-btn--todos .im-excluir-nome, .im-excluir-btn--todos .im-excluir-qtd { color: var(--red); }

/* ══ Financeiro › Retirada e mão de obra (mo-*) ══ */

/* A barra de progresso usava var(--accent), que não existe: sem isso a barra aparecia vazia quando a meta não era atingida */





.mo-vazio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 28px 20px; text-align: center; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.mo-vazio i { font-size: var(--fs-5xl); color: var(--muted); margin-bottom: 4px; }
.mo-vazio strong { font-size: var(--fs-xl); color: var(--brown-dark); }
.mo-vazio span { font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }


/* ══ Financeiro › Anual (classes an-*) ══ */
.an-pagina { gap: 20px; }
.an-cab { padding: 0 2px; }
.an-titulo { margin: 0; font-size: var(--fs-3xl); font-weight: 800; line-height: 1.2; color: var(--brown-dark); }
.an-desc { margin: 4px 0 0; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }
.an-anos { display: flex; gap: 8px; flex-wrap: wrap; }
.an-ano { min-width: 76px; min-height: 46px; padding: 0 20px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--surface); color: var(--brown-mid); font-size: var(--fs-lg); font-weight: 800; cursor: pointer; transition: all var(--t); }
.an-ano.active { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.an-ano:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }
.an-hero { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 20px 16px; border-radius: var(--r-lg); text-align: center; }
.an-hero--ok { background: var(--green-bg); color: var(--green); border: 1px solid var(--green-dim); }
.an-hero--neg { background: var(--red-bg); color: var(--red); border: 1px solid var(--red-dim); }
.an-hero-lbl { font-size: var(--fs-md); font-weight: 700; }
.an-hero-valor { font-family: var(--mono); font-size: var(--fs-7xl); font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.an-hero-sub { font-size: var(--fs-sm); font-weight: 600; opacity: .85; }
.an-bloco { display: flex; flex-direction: column; gap: 10px; }
.an-bloco-cab { padding: 0 2px; }
.an-bloco-titulo { margin: 0; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.an-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);  overflow: hidden; }
.an-card--pad { padding: 16px; }
.an-linha { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-top: 1px solid var(--border); }
.an-linha:first-child { border-top: none; }
.an-ponto { width: 10px; height: 10px; flex-shrink: 0; border-radius: 50%; background: var(--border2); }
.an-ponto--verde { background: var(--green); }
.an-ponto--vermelho { background: var(--red); }
.an-ponto--roxo { background: var(--purple); }
.an-linha-txt { flex: 1; min-width: 0; }
.an-linha-nome { font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); }
.an-linha-sub { margin-top: 2px; font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); }
.an-linha-valor { flex-shrink: 0; font-family: var(--mono); font-size: var(--fs-xl); font-weight: 800; font-variant-numeric: tabular-nums; }

/* Gráfico: reaproveita as classes do script (barra-*), só maior e mais legível */
.an-legenda { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.an-leg { display: inline-flex; align-items: center; gap: 6px; }
.an-leg i { width: 12px; height: 12px; border-radius: var(--r-xs); }
.an-leg--verde i { background: var(--green); }
.an-leg--vermelho i { background: var(--red); opacity: .75; }
.an-grafico.grafico-barras { height: 132px; gap: 8px; padding-bottom: 4px; align-items: flex-end; }
.an-grafico .barra-grupo { min-width: 44px; gap: 6px; }
.an-grafico .barra-labels { height: 96px; gap: 3px; }
.an-grafico .barra { width: 18px; border-radius: var(--r-xs) var(--r-xs) 0 0; transform: scaleY(1.55); transform-origin: bottom; }
.an-grafico .barra-mes { font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid); }

/* Tabela mês a mês */
.an-tabela { display: flex; flex-direction: column; }
.an-th, .an-tr { display: grid; grid-template-columns: 64px 1fr 1fr; gap: 8px; align-items: center; padding: 0 16px; }
.an-th { min-height: 40px; background: var(--cream); font-size: var(--fs-sm); font-weight: 800; color: var(--muted); }
.an-th span:not(:first-child), .an-tr span:not(:first-child) { text-align: right; }
.an-tr { min-height: 48px; border-top: 1px solid var(--border); }
.an-tr span { font-family: var(--mono); font-size: var(--fs-md); font-weight: 700; font-variant-numeric: tabular-nums; }
.an-tr .an-td-mes { font-family: var(--font); font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); }

/* ══ Financeiro › Relatórios (rl-*) ══ */
.rl-pagina { gap: 16px; }
.rl-cab { padding: 0 2px; }
.rl-titulo { margin: 0; font-size: var(--fs-3xl); font-weight: 800; line-height: 1.2; color: var(--brown-dark); }
.rl-desc { margin: 4px 0 0; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }
.report-config-grid .input { min-height: 48px; font-size: var(--fs-xl); }
.rl-switch-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 0 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-sm); font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); cursor: pointer; }
.rl-switch { -webkit-appearance: none; appearance: none; position: relative; flex-shrink: 0; margin: 0; width: 50px; height: 30px; border-radius: var(--r-full); background: var(--border2); cursor: pointer; transition: background var(--t); }
.rl-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform var(--t); }
.rl-switch:checked { background: var(--green); }
.rl-switch:checked::after { transform: translateX(20px); }
.rl-switch:focus-visible, .rel-tipo-btn:focus-visible, .btn-gerar-large:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }
@media print { .rl-cab { display: none !important; } }

/* Relatórios: valores em reais nunca quebram em duas linhas; o rótulo é que quebra */
.lc-total, .lc-resumo-linha, .lra-linha { gap: 10px; }
.lc-total > span:first-child, .lc-resumo-linha > span:first-child, .lra-linha > span:first-child { flex: 1; min-width: 0; }
.lc-total strong, .lc-resumo-linha strong, .lra-linha strong, .lc-acum-item strong { white-space: nowrap; flex-shrink: 0; }
.lc-q-linha { grid-template-columns: 56px 1fr 1fr; gap: 6px; padding: 10px; }
.lc-q-linha span { font-size: var(--fs-sm); white-space: nowrap; }
.lc-q-linha span:not(:first-child) { text-align: right; }
.lc-q-linha span:first-child { white-space: normal; }
.lc-q-linha.hdr span { font-size: var(--fs-sm); }
.lc-q-linha .lc-q-mes { font-size: var(--fs-sm); }

/* Avisos e retirada já feita */
.fin-aviso { display: flex; gap: 10px; align-items: flex-start; margin: 10px 0; padding: 11px 13px; border-radius: var(--r-md); background: var(--orange-bg); color: var(--orange); font-size: var(--fs-sm); font-weight: 600; line-height: 1.4; }
.fin-aviso i { margin-top: 2px; }
.fin-aviso--mini { font-size: var(--fs-sm); padding: 9px 11px; }


.lc-estorno { display: flex; justify-content: space-between; gap: 10px; padding: 10px 14px; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }

/* Animação usada pelos blocos que abrem/fecham (Transition name="fade-slide") */
.fade-slide-enter-active, .fade-slide-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  max-height: 400px;
  overflow: hidden;
}
.fade-slide-enter-from, .fade-slide-leave-to {
  opacity: 0;
  max-height: 0;
  transform: translateY(-10px);
}

/* ───────── Movimentações ───────── */
.mv-resumo { margin: 12px 12px 0; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  overflow: hidden; }
.mv-mes { display: flex; align-items: center; padding: 4px 6px; border-bottom: 1px solid var(--border); }
.mv-mes-btn { flex-shrink: 0; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--brown-mid); font-size: var(--fs-md); cursor: pointer; }
.mv-mes-btn:active:not(:disabled) { background: var(--cream-deep); }
.mv-mes-btn:disabled { opacity: .25; cursor: default; }
.mv-mes-centro { position: relative; flex: 1; min-width: 0; height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.mv-mes-caret { font-size: var(--fs-sm); color: var(--muted); }
.mv-mes-centro select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: var(--fs-xl); }
.mv-tot { display: grid; grid-template-columns: repeat(3, 1fr); }
.mv-tot > div { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px 4px 11px; min-width: 0; }
.mv-tot > div + div { border-left: 1px solid var(--border); }
.mv-tot span { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
.mv-tot b { max-width: 100%; font-family: var(--mono); font-size: var(--fs-xl); font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.mv-seg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; margin: 10px 12px 0; padding: 4px; background: var(--cream-deep); border-radius: var(--r-full); }
.mv-seg-btn { min-height: 40px; padding: 0 4px; border: 0; border-radius: var(--r-full); background: transparent; font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--muted); cursor: pointer; white-space: nowrap; transition: background var(--t), color var(--t); }
.mv-seg-btn.ativo { background: var(--surface); color: var(--brown-dark); box-shadow: 0 1px 3px rgba(95,45,47,.12); }

.lancamentos-sticky { position: sticky; top: var(--altura-cabecalho, 0px); z-index: calc(var(--z-sticky) - 1); margin-top: 10px; background: var(--bg); box-shadow: 0 2px 8px rgba(95,45,47,.07); }
.mv-bar { display: flex; align-items: center; gap: 8px; padding: 8px 12px; background: var(--surface); border-bottom: 1px solid var(--border); }
.mv-busca { flex: 1; min-width: 0; position: relative; display: flex; align-items: center; margin: 0; }
.mv-busca > i { position: absolute; left: 13px; font-size: var(--fs-md); color: var(--muted); pointer-events: none; }
.mv-busca input { width: 100%; height: 44px; padding: 0 40px 0 38px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--bg); font-family: var(--font); font-size: var(--fs-xl); color: var(--brown-dark); outline: none; }
.mv-busca input:focus { border-color: var(--brown); background: var(--surface); }
.mv-busca-x { position: absolute; right: 6px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: transparent; color: var(--muted); font-size: var(--fs-sm); cursor: pointer; }
.mv-btn-filtros { position: relative; flex-shrink: 0; height: 44px; padding: 0 14px; display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--bg); color: var(--brown-mid); font-family: var(--font); font-size: var(--fs-md); font-weight: 800; cursor: pointer; }
.mv-btn-filtros.ativo { border-color: var(--brown); background: var(--gold-bg); color: var(--brown-dark); }
.mv-badge { min-width: 20px; height: 20px; padding: 0 6px; border-radius: var(--r-sm); background: var(--brown); color: var(--surface); font-size: var(--fs-2xs); display: inline-flex; align-items: center; justify-content: center; }
@media (max-width: 360px) { .mv-btn-filtros span:not(.mv-badge) { display: none; } .mv-btn-filtros { padding: 0 12px; } }

.mv-ativos { display: flex; align-items: center; gap: 8px; padding: 7px 12px; background: var(--cream); border-bottom: 1px solid var(--border); }
.mv-count { flex-shrink: 0; font-size: var(--fs-sm); font-weight: 800; color: var(--brown-mid); }
.mv-pills { flex: 1; min-width: 0; display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; }
.mv-pills::-webkit-scrollbar { display: none; }
.mv-pill { flex: 0 1 auto; max-width: 100%; display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 4px 10px; border: 1px solid var(--brown); border-radius: var(--r-full); background: var(--gold-bg); color: var(--brown-dark); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; cursor: pointer; }
.mv-pill i { font-size: var(--fs-sm); opacity: .7; }
.mv-limpar { flex-shrink: 0; min-height: 36px; padding: 0 4px; border: 0; background: none; font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--red); cursor: pointer; }

/* Painel de filtros */
.mv-painel { padding: 0 0 24px; }
.mv-sec { padding: 16px 16px 4px; }
.mv-sec--lista { padding-left: 0; padding-right: 0; }
.mv-sec--lista .mv-sec-tit { padding: 0 16px; }
.mv-sec-tit { margin-bottom: 10px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.mv-chips { display: flex; flex-wrap: wrap; gap: 8px; padding-bottom: 12px; }
.mv-chip { min-height: 44px; padding: 0 18px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--surface); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; color: var(--brown-mid); cursor: pointer; }
.mv-chip.ativo { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.mv-cats { border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
.mv-foot-ver { flex: 1; }

/* ───────── Resumo Mensal ───────── */
.rs-pagina { gap: 14px; }
.rs-periodo { display: flex; flex-direction: column; gap: 10px; }
.rs-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; background: var(--cream-deep); border-radius: var(--r-full); }
.rs-seg--mini { width: 168px; flex-shrink: 0; }
.rs-seg-btn { min-height: 40px; padding: 0 10px; border: 0; border-radius: var(--r-full); background: transparent; font-family: var(--font); font-size: var(--fs-md); font-weight: 700; color: var(--muted); cursor: pointer; transition: background var(--t), color var(--t); }
.rs-seg--mini .rs-seg-btn { min-height: 34px; font-size: var(--fs-sm); }
.rs-seg-btn.ativo { background: var(--surface); color: var(--brown-dark); box-shadow: 0 1px 3px rgba(95,45,47,.12); }
.rs-nav { display: flex; align-items: center; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  padding: 4px 6px; }
.rs-nav-btn { flex-shrink: 0; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--brown-mid); font-size: var(--fs-md); cursor: pointer; }
.rs-nav-btn:active:not(:disabled) { background: var(--cream-deep); }
.rs-nav-btn:disabled { opacity: .25; cursor: default; }
.rs-nav-centro { position: relative; flex: 1; min-width: 0; height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.rs-nav-caret { font-size: var(--fs-sm); color: var(--muted); }
.rs-nav-centro select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: var(--fs-xl); }

.rs-vazio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 32px 16px; text-align: center; color: var(--muted); background: var(--surface); border: 1px dashed var(--border); border-radius: var(--r-md); font-size: var(--fs-md); }
.rs-vazio i { font-size: var(--fs-6xl); color: var(--gold-dark); } .rs-vazio b { color: var(--brown-dark); font-size: var(--fs-lg); }

.rs-hero { padding: 16px; border-radius: var(--r-md); color: var(--surface);  background: linear-gradient(135deg, var(--green), #2f6b3e); }
.rs-hero.neg { background: linear-gradient(135deg, #b23b2e, var(--red)); }
.rs-hero-rot { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .08em; color: rgba(255,255,255,.8); }
.rs-hero-val { margin-top: 2px; font-family: var(--mono); font-size: var(--fs-7xl); font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.rs-var { display: inline-flex; align-items: center; gap: 6px; margin-top: 8px; padding: 4px 11px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; background: rgba(255,255,255,.18); }
.rs-var.neutro { font-weight: 600; background: rgba(0,0,0,.14); }
.rs-conta { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.4; color: rgba(255,255,255,.78); }

.rs-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  padding: 4px 14px 6px; }
.rs-linha { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--border); }
.rs-linha-txt { min-width: 0; display: flex; flex-direction: column; gap: 3px; font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); }
.rs-linha-txt small { font-size: var(--fs-sm); font-weight: 500; color: var(--muted); line-height: 1.35; }
.rs-linha b { flex-shrink: 0; font-family: var(--mono); font-size: var(--fs-xl); font-variant-numeric: tabular-nums; }
.rs-ponto { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 8px; }
.rs-ponto.verde { background: var(--green); } .rs-ponto.vermelho { background: var(--red); }
.rs-linha-txt small.rs-deficit { color: var(--red); font-weight: 800; }


.rs-toggle { width: 100%; min-height: 44px; margin-top: 4px; display: flex; align-items: center; justify-content: center; gap: 7px; border: 0; border-top: 1px solid var(--border); background: none; font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown); cursor: pointer; }
.rs-toggle i { font-size: var(--fs-sm); }
.rs-detalhe { padding: 4px 0 8px; }
.rs-det-linha { display: flex; justify-content: space-between; gap: 10px; padding: 7px 0; font-size: var(--fs-sm); color: var(--brown-dark); }
.rs-det-linha.sub { padding-left: 14px; font-size: var(--fs-sm); color: var(--muted); }
.rs-det-linha b { font-family: var(--mono); font-variant-numeric: tabular-nums; }
.rs-det-linha.total { margin-top: 2px; border-top: 1px dashed var(--border); font-weight: 800; }
.rs-det-sep { height: 1px; margin: 6px 0; background: var(--border); }
.rs-det-nota { margin: 4px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

.rs-bloco-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.rs-bloco-tit { padding: 0 2px; margin-bottom: 8px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .5px; color: var(--muted); }
.rs-bloco-cab .rs-bloco-tit { margin-bottom: 0; }
.rs-nada { padding: 16px; text-align: center; font-size: var(--fs-md); color: var(--muted); background: var(--surface); border: 1px dashed var(--border); border-radius: var(--r-md); }

.rs-grafico-box { padding: 10px 10px 8px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  }
.rs-grafico { display: block; width: 100%; height: auto; font-family: var(--font); }
.rs-grafico .max { font-size: var(--fs-sm); fill: var(--muted); font-family: var(--mono); }
.rs-grafico .base { stroke: var(--border); stroke-width: 1; }
.rs-grafico .mes { font-size: var(--fs-sm); font-weight: 700; fill: var(--muted); }
.rs-grafico .hit { fill: transparent; }
.rs-grafico .col:not(.vazio) { cursor: pointer; }
.rs-grafico .col.vazio .mes { opacity: .4; }
.rs-grafico .b-rec, .rs-leg i.b-rec { fill: var(--green); background: var(--green); }
.rs-grafico .b-desp, .rs-leg i.b-desp { fill: var(--red); background: var(--red); opacity: .85; }
.rs-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 6px; font-size: var(--fs-sm); color: var(--muted); }
.rs-leg span { display: inline-flex; align-items: center; gap: 5px; }
.rs-leg i { width: 9px; height: 9px; border-radius: var(--r-xs); display: inline-block; }
.rs-leg .dica { margin-left: auto; font-style: italic; }
.rs-meses { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.rs-mes { display: grid; grid-template-columns: 1fr auto; grid-template-areas: 'nome sobra' 'rec desp'; gap: 2px 10px; width: 100%; padding: 10px 12px; text-align: left; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); font-family: var(--font); cursor: pointer; }
.rs-mes:active { background: var(--cream); }
.rs-mes-nome { grid-area: nome; font-weight: 800; font-size: var(--fs-lg); color: var(--brown-dark); }
.rs-mes-sobra { grid-area: sobra; text-align: right; font-family: var(--mono); font-size: var(--fs-md); font-variant-numeric: tabular-nums; }
.rs-mes-rec { grid-area: rec; font-size: var(--fs-sm); color: var(--green); font-family: var(--mono); }
.rs-mes-desp { grid-area: desp; text-align: right; font-size: var(--fs-sm); color: var(--red); font-family: var(--mono); }

.rs-cats { display: flex; flex-direction: column; gap: 6px; }
.rs-cat { display: grid; grid-template-columns: minmax(140px, 1fr) auto 14px; grid-template-areas: 'info valor chev' 'barra barra barra'; align-items: center; gap: 6px 10px; width: 100%; padding: 11px 12px 10px; text-align: left; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); font-family: var(--font); cursor: pointer; }
.rs-cat:active { background: var(--cream); }
.rs-cat-info { grid-area: info; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.rs-cat-nome { font-weight: 800; font-size: var(--fs-md); color: var(--brown-dark); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.rs-cat-sub { font-size: var(--fs-sm); color: var(--muted); }
.rs-cat-valor { grid-area: valor; font-family: var(--mono); font-size: var(--fs-lg); color: var(--brown-dark); font-variant-numeric: tabular-nums; }
.rs-cat-chev { grid-area: chev; font-size: var(--fs-sm); color: var(--muted); }
.rs-cat-barra { grid-area: barra; display: block; height: 6px; border-radius: var(--r-full); background: var(--cream-deep); overflow: hidden; }
.rs-cat-barra i { display: block; height: 100%; border-radius: var(--r-full); }
.rs-cat-barra i.saidas { background: var(--red); opacity: .75; } .rs-cat-barra i.entradas { background: var(--green); }

.rs-mais { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; margin-top: 8px; padding: 11px; border: 1.5px dashed var(--border); border-radius: var(--r-md); background: transparent; font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--brown); cursor: pointer; }
.rs-mais i { font-size: var(--fs-sm); }

.rs-bancos { display: grid; grid-template-columns: 1fr; gap: 8px; }
@media (min-width: 420px) { .rs-bancos { grid-template-columns: 1fr 1fr; } }
.rs-banco { display: flex; flex-direction: column; gap: 3px; padding: 12px 14px; text-align: left; background: var(--surface); border: 1px solid var(--border); border-left-width: 4px; border-radius: var(--r-md); font-family: var(--font); cursor: pointer; }
.rs-banco:active { background: var(--cream); }
.rs-banco.b-pagbank { border-left-color: var(--green); } .rs-banco.b-itau { border-left-color: var(--orange); } .rs-banco.b-bb { border-left-color: var(--blue); }
.rs-banco-nome { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
.rs-banco-nome i { margin-right: 5px; }
.rs-banco b { font-family: var(--mono); font-size: var(--fs-2xl); font-variant-numeric: tabular-nums; }
.rs-banco small { font-size: var(--fs-sm); color: var(--muted); }

/* ───────── Importar: situação dos bancos ───────── */
.ib-lista { display: flex; flex-direction: column; gap: 8px; }
.ib-banco { display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px 14px; text-align: left; background: var(--surface); border: 1px solid var(--border); border-left-width: 4px; border-radius: var(--r-md);  font-family: var(--font); cursor: pointer; }
.ib-banco.e-em-dia { border-left-color: var(--green); } .ib-banco.e-atencao { border-left-color: var(--orange); } .ib-banco.e-defasado { border-left-color: var(--red); }
.ib-banco.active { border-top-color: var(--brown); border-right-color: var(--brown); border-bottom-color: var(--brown); background: var(--cream); }
.ib-ico { flex-shrink: 0; width: 40px; height: 40px; display: grid; place-items: center; border-radius: var(--r-md); background: var(--cream-deep); color: var(--brown-mid); font-size: var(--fs-2xl); }
.ib-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.ib-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ib-topo strong { font-size: var(--fs-xl); color: var(--brown-dark); }
.ib-selo { padding: 2px 10px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; white-space: nowrap; background: var(--cream-deep); color: var(--brown-mid); }
.ib-selo.e-em-dia { background: var(--green-bg); color: var(--green); } .ib-selo.e-atencao { background: var(--orange-bg); color: var(--orange); } .ib-selo.e-defasado { background: var(--red-soft); color: var(--red); }
.ib-linha { font-size: var(--fs-sm); color: var(--muted); line-height: 1.4; }
.ib-periodo { font-size: var(--fs-sm); }
.ib-dica { margin-top: 4px; padding: 6px 9px; border-radius: var(--r-sm); background: var(--cream-deep); font-size: var(--fs-sm); line-height: 1.4; color: var(--brown-dark); }
.ib-dica i { margin-right: 4px; color: var(--gold-dark); }
.ib-radio { flex-shrink: 0; align-self: center; font-size: var(--fs-2xl); color: var(--border); }
.ib-banco.active .ib-radio { color: var(--brown); }
.ib-pend { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-left: 4px solid var(--orange); }
.ib-desfazer { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-left: 4px solid var(--brown-mid); }
.ib-desfazer-ico { flex-shrink: 0; font-size: var(--fs-3xl); color: var(--brown-mid); }
.ib-desfazer-btn { flex-shrink: 0; min-height: 44px; color: var(--red); border-color: var(--red-dim); }
.ib-pend-ico { flex-shrink: 0; font-size: var(--fs-3xl); color: var(--orange); }
.ib-pend-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ib-pend-txt strong { font-size: var(--fs-md); color: var(--brown-dark); } .ib-pend-txt span { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); }
.ib-obs { margin: 0 2px 10px; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

/* ───────── Meta de Retirada ───────── */
.mt-pagina { gap: 14px; }
.mt-nav { display: flex; align-items: center; padding: 4px 6px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  }
.mt-nav-btn { flex-shrink: 0; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--brown-mid); font-size: var(--fs-md); cursor: pointer; }
.mt-nav-btn:active:not(:disabled) { background: var(--cream-deep); } .mt-nav-btn:disabled { opacity: .25; cursor: default; }
.mt-nav-centro { position: relative; flex: 1; min-width: 0; height: 44px; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.mt-nav-caret { font-size: var(--fs-sm); color: var(--muted); }
.mt-nav-centro select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: var(--fs-xl); }

.mt-hero { padding: 16px; border-radius: var(--r-md); color: var(--surface);  background: linear-gradient(135deg, var(--brown-dark), var(--brown)); }
.mt-hero.s-ok { background: linear-gradient(135deg, var(--green), #2f6b3e); }
.mt-hero.s-baixo { background: linear-gradient(135deg, #b23b2e, var(--red)); }
.mt-hero-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.mt-hero-rot { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .08em; color: rgba(255,255,255,.8); }
.mt-selo { padding: 3px 11px; border-radius: var(--r-full); background: rgba(255,255,255,.2); font-size: var(--fs-sm); font-weight: 800; white-space: nowrap; }
.mt-hero-val { margin-top: 2px; font-family: var(--mono); font-size: var(--fs-7xl); font-weight: 800; line-height: 1.15; font-variant-numeric: tabular-nums; }
.mt-barra { height: 10px; margin-top: 12px; border-radius: var(--r-full); background: rgba(255,255,255,.22); overflow: hidden; }
.mt-barra-fill { height: 100%; border-radius: var(--r-full); background: var(--surface); transition: width .4s; }
.mt-meta-linha { display: flex; justify-content: space-between; gap: 8px; margin-top: 6px; font-size: var(--fs-sm); color: rgba(255,255,255,.85); }
.mt-meta-linha b { color: var(--surface); }
.mt-msg { margin: 10px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: rgba(255,255,255,.94); }
.mt-andamento { margin-top: 10px; padding: 6px 10px; border-radius: var(--r-sm); background: rgba(0,0,0,.16); font-size: var(--fs-sm); }
.mt-andamento i { margin-right: 5px; }

.mt-duo { display: grid; grid-template-columns: 1fr 1fr; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  }
.mt-duo > div { display: flex; flex-direction: column; gap: 2px; padding: 11px 14px; min-width: 0; }
.mt-duo > div + div { border-left: 1px solid var(--border); }
.mt-duo span { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
.mt-duo b { font-family: var(--mono); font-size: var(--fs-xl); font-variant-numeric: tabular-nums; }
.mt-classif { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: var(--r-md); background: var(--orange-bg); font-size: var(--fs-sm); line-height: 1.4; color: var(--brown-dark); }
.mt-classif > i { flex-shrink: 0; color: var(--orange); font-size: var(--fs-2xl); }
.mt-classif > span { flex: 1; min-width: 0; }

.mt-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  overflow: hidden; }
.mt-toggle { width: 100%; min-height: 48px; padding: 0 14px; display: flex; align-items: center; justify-content: space-between; gap: 8px; border: 0; background: none; font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--brown); cursor: pointer; }
.mt-toggle i:first-child, .mt-toggle span i { margin-right: 6px; color: var(--gold-dark); } .mt-toggle > i { font-size: var(--fs-sm); color: var(--muted); }
.mt-conta { padding: 0 14px 12px; border-top: 1px solid var(--border); }
.mt-conta-linha { display: flex; justify-content: space-between; gap: 10px; padding: 8px 0; font-size: var(--fs-md); color: var(--brown-dark); }
.mt-conta-linha.sub { padding-left: 12px; font-size: var(--fs-sm); color: var(--muted); }
.mt-conta-linha.total { border-top: 1px dashed var(--border); font-weight: 800; }
.mt-conta-linha b { font-family: var(--mono); font-variant-numeric: tabular-nums; }
.mt-nota { margin: 6px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

.mt-bloco-tit { padding: 0 2px; margin-bottom: 8px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .5px; color: var(--muted); }
.mt-grafico-box { padding: 10px 10px 8px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  }
.mt-grafico { display: block; width: 100%; height: auto; font-family: var(--font); }
.mt-grafico .max { font-size: var(--fs-sm); fill: var(--muted); font-family: var(--mono); }
.mt-grafico .base { stroke: var(--border); stroke-width: 1; }
.mt-grafico .mes { font-size: var(--fs-sm); font-weight: 700; fill: var(--muted); }
.mt-grafico .hit { fill: transparent; } .mt-grafico .col { cursor: pointer; }
.mt-grafico .bar.s-ok { fill: var(--green); } .mt-grafico .bar.s-parcial { fill: var(--orange); }
.mt-grafico .meta { stroke: var(--brown-dark); stroke-width: 1.6; stroke-linecap: round; }
.mt-grafico .col.sel .bar { stroke: var(--brown-dark); stroke-width: 2; } .mt-grafico .col.sel .mes { fill: var(--brown-dark); font-weight: 800; }
.mt-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 6px; font-size: var(--fs-sm); color: var(--muted); }
.mt-leg span { display: inline-flex; align-items: center; gap: 5px; }
.mt-leg i { width: 9px; height: 9px; border-radius: var(--r-xs); display: inline-block; }
.mt-leg i.b-ok { background: var(--green); } .mt-leg i.b-parcial { background: var(--orange); }
.mt-leg i.tracinho { width: 12px; height: 2px; border-radius: var(--r-xs); background: var(--brown-dark); }
.mt-hist { margin: 8px 2px 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--brown-dark); }

.mt-config { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  padding: 2px 14px 4px; }
.mt-cfg-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border); }
.mt-cfg-linha > div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mt-cfg-linha span { font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); } .mt-cfg-linha small { font-size: var(--fs-sm); color: var(--muted); line-height: 1.35; }
.mt-cfg-linha b { flex-shrink: 0; font-family: var(--mono); font-size: var(--fs-xl); font-variant-numeric: tabular-nums; }
.mt-cfg-btn { width: 100%; min-height: 46px; display: flex; align-items: center; justify-content: center; gap: 8px; border: 0; background: none; font-family: var(--font); font-size: var(--fs-md); font-weight: 800; color: var(--brown); cursor: pointer; }

.mt-modal { padding: 16px 16px 24px; display: flex; flex-direction: column; gap: 18px; }
.mt-campo { display: flex; flex-direction: column; gap: 6px; }
.mt-campo label { font-size: var(--fs-md); font-weight: 700; color: var(--brown-dark); } .mt-campo label em { font-style: normal; font-weight: 500; color: var(--muted); }
.mt-campo small { font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }
.mt-input { display: flex; align-items: stretch; border: 1px solid var(--border); border-radius: var(--r-sm); overflow: hidden; background: var(--surface); }
.mt-input:focus-within { border-color: var(--brown-mid); box-shadow: 0 0 0 3px rgba(138,72,76,.12); }
.mt-input span { display: flex; align-items: center; padding: 0 12px; background: var(--bg); border-right: 1px solid var(--border); font-weight: 800; color: var(--muted); }
.mt-input input { flex: 1; min-width: 0; height: 48px; padding: 0 12px; border: 0; outline: 0; background: transparent; font-family: var(--mono); font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.mt-foot-salvar { flex: 1; }

/* Cabeçalho em 360px: título em cima, seletor em largura total embaixo */
/* clip (não hidden): hidden cria contêiner de rolagem próprio e trava a rolagem da aba no celular */
.tab-financeiro { overflow-x: clip; }
.fin-grupo { width: 100%; }
.fin-grupo .seg-btn { flex: 1; min-width: 0; white-space: nowrap; }
.aba-nav { max-width: calc(100% + 32px); }
</style>