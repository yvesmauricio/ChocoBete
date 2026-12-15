<template>
  <div>
    <div class="tab-hdr">
      <div class="tab-hdr-top">
        <h2 class="tab-title"><i class="fas fa-industry"></i> Produções</h2>
        <div class="tab-actions">
          <button
            class="btn-icon filtro-toggle-btn"
            :class="{ active: buscaAberta }"
            title="Buscar" aria-label="Buscar"
            @click="buscaAberta = !buscaAberta"
          >
            <i class="fas fa-filter"></i>
            <span v-if="busca.trim()" class="filtro-toggle-dot"></span>
          </button>
          <button class="btn-icon" @click="gerarRelatorio" title="Gerar Relatório de Produção" aria-label="Gerar relatório em PDF"><i class="fas fa-file-pdf"></i></button>
          <button class="btn btn-primary btn-sm" @click="s.setTab('cozinha')"><i class="fas fa-plus"></i> Produzir</button>
        </div>
      </div>
      <Transition name="slide-down">
        <div v-if="buscaAberta" class="search-wrap">
          <i class="fas fa-search search-icon"></i>
          <input v-model="busca" class="search-input" type="search" placeholder="Buscar por receita, categoria ou data..." />
        </div>
      </Transition>
      <div class="cat-filter-wrap">
        <div class="cal-header mes-nav-producao">
          <button class="cal-nav" :disabled="!podeVoltarMes" aria-label="Mês anterior" @click="mesAnterior"><i class="fas fa-chevron-left"></i></button>
          <span class="cal-titulo mes-nav-producao-titulo">{{ labelMesAtivo }}</span>
          <button class="cal-nav" :disabled="!podeAvancarMes" aria-label="Próximo mês" @click="mesProximo"><i class="fas fa-chevron-right"></i></button>
        </div>
      </div>
    </div>

    <!-- Insumos usados no período: soma de tudo que as produções consumiram (já abrindo as sub-receitas) -->
    <section v-if="!s.loading" class="pd-insumos">
      <button type="button" class="pd-insumos-head" :aria-expanded="insumosAberto" @click="insumosAberto = !insumosAberto">
        <span class="pd-insumos-tit"><i class="fas fa-weight-scale"></i> Insumos usados</span>
        <span class="pd-insumos-sub">{{ rotuloPeriodoInsumos }} · {{ insumosUsados.length }} {{ insumosUsados.length === 1 ? 'item' : 'itens' }}</span>
        <i class="fas pd-insumos-seta" :class="insumosAberto ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
      </button>

      <div v-if="insumosAberto" class="pd-insumos-corpo">
        <label class="pd-insumos-check">
          <input type="checkbox" v-model="periodoPersonalizado" />
          <span>Escolher outro período</span>
        </label>
        <div v-if="periodoPersonalizado" class="pd-insumos-datas">
          <label><span>De</span><input v-model="periodoDe" type="date" class="input" /></label>
          <label><span>Até</span><input v-model="periodoAte" type="date" class="input" /></label>
        </div>

        <div class="search-wrap pd-insumos-busca">
          <i class="fas fa-search search-icon"></i>
          <input v-model="insumosBusca" class="search-input" type="search" placeholder="Buscar insumo (ex.: chocolate ao leite)" />
        </div>

        <ul v-if="insumosFiltrados.length" class="pd-insumos-lista">
          <li v-for="i in insumosFiltrados" :key="i.id" class="pd-insumos-item">
            <span class="pd-insumos-nome">{{ i.nome }}</span>
            <span class="pd-insumos-qtd">
              <strong>{{ i.principal }}</strong>
              <small v-if="i.alt">{{ i.alt }}</small>
            </span>
          </li>
        </ul>
        <p v-else class="pd-insumos-vazio">
          {{ insumosUsados.length ? 'Nenhum insumo encontrado com esse nome.' : 'Nenhuma produção (já feita) neste período.' }}
        </p>

        <p class="pd-insumos-nota">
          Soma de {{ producoesInsumos.length }} {{ producoesInsumos.length === 1 ? 'produção' : 'produções' }}, com as sub-receitas abertas até o insumo. Lotes apenas agendados não entram.
        </p>
      </div>
    </section>

    <div v-if="s.loading" class="loading-box">
      <div class="spinner spinner-sm"></div>
    </div>

    <template v-else-if="gruposProducao.length">
      <!-- Resumo do mês: quanto produziu, quanto gastou e quanto deve render -->
      <section class="pd-resumo">
        <div class="pd-resumo-topo">
          <h3 class="pd-resumo-titulo">Resumo do mês</h3>
          <div class="pd-resumo-chips">
            <span class="pd-chip"><i class="fas fa-layer-group"></i> {{ resumoMesProducao.lotes }} {{ resumoMesProducao.lotes === 1 ? 'lote' : 'lotes' }}</span>
            <span v-if="resumoMesProducao.minutos > 0" class="pd-chip"><i class="fas fa-clock"></i> {{ fmtTime(resumoMesProducao.minutos) }}</span>
          </div>
        </div>
        <div class="pd-resumo-duo">
          <div class="pd-resumo-item"><span>Gasto para produzir</span><strong>{{ R$(resumoMesProducao.custo) }}</strong></div>
          <div class="pd-resumo-item"><span>Valor total produzido</span><strong>{{ R$(resumoMesProducao.venda) }}</strong></div>
          <div v-if="resumoMesProducao.encomendas > 0" class="pd-resumo-item"><span>Valor das vendas</span><strong>{{ R$(resumoMesProducao.encomendas) }}</strong></div>
        </div>
        <div class="pd-resumo-lucro" :class="resumoMesProducao.lucro >= 0 ? 'pd-resumo-lucro--ok' : 'pd-resumo-lucro--neg'">
          <div>
            <span class="pd-resumo-lucro-lbl">Lucro estimado</span>
            <small v-if="resumoMesProducao.venda > 0">{{ Math.round((resumoMesProducao.lucro / resumoMesProducao.venda) * 100) }}% de margem</small>
          </div>
          <strong>{{ R$(resumoMesProducao.lucro) }}</strong>
        </div>
      </section>

      <div class="production-groups">
        <!-- Cabeçalho de colunas (só aparece no layout de desktop) -->
        <div class="tbl-head tbl-head--lotes" aria-hidden="true">
          <span class="th-main">Lote</span>
          <span class="th-cols"><span>Quantidade</span><span>Custo</span><span>Valor total</span><span>Lucro</span></span>
          <span class="th-acts"></span>
        </div>
        <div v-for="grupo in gruposProducao" :key="grupo.id" class="production-card"
          :class="{ 'card-agendado': grupo.agendado, 'card-locked': s.loteOriginalEmEdicao === grupo.id }">

          <!-- Cabeçalho do lote -->
          <SwipeRow v-if="s.loteOriginalEmEdicao !== grupo.id" :row-id="'lote-' + grupo.id" :titulo="'Lote de ' + dataHoraBR(grupo.data)" class="lote-swipe">
            <div class="lote-hdr-row">
              <div class="lote-hdr" @click="toggleGrupo(grupo.id)">
                <div class="lote-dot"
                  :class="s.timer.activeLoteId === grupo.id ? 'dot-running' : grupo.duracaoMinutos > 0 ? 'dot-done' : grupo.agendado ? 'dot-scheduled' : 'dot-pending'">
                </div>
                <div class="lote-info">
                  <div class="lote-titulo">{{ dataHoraBR(grupo.data) }}<span class="pd-lote-desc"> · {{ grupo.descricao_lote }}</span></div>
                  <div v-if="grupo.valor_encomenda" class="pd-lote-enc">Venda: <b>{{ R$(grupo.valor_encomenda) }}</b></div>
                  <div class="lote-meta">
                    <!-- Status / tempo -->
                    <!-- Só o contador: o estado (produzindo/pausado) fica no ícone, na cor e na bolinha -->
                    <span v-if="s.timer.activeLoteId === grupo.id" class="lbadge" :class="s.timer.isRunning ? 'lbadge-running' : 'lbadge-paused'"
                      :title="s.timer.isRunning ? 'Produzindo' : 'Pausado'" role="timer"
                      :aria-label="(s.timer.isRunning ? 'Produzindo: ' : 'Pausado: ') + s.timerDisplay">
                      <i class="fas" :class="s.timer.isRunning ? 'fa-stopwatch fa-beat-fade' : 'fa-pause'"></i>
                      <span class="lbadge-tempo">{{ s.timerDisplay }}</span>
                    </span>
                    <span v-else-if="grupo.duracaoMinutos > 0" class="lbadge lbadge-done">
                      <i class="fas fa-clock"></i> {{ fmtTime(grupo.duracaoMinutos) }}
                    </span>
                    <span v-else-if="grupo.agendado" class="lbadge lbadge-scheduled">
                      <i class="fas fa-calendar-check"></i> Agendado
                    </span>
                    <span v-else-if="tempoEstimadoGrupo[grupo.id] > 0" class="lbadge lbadge-est">
                      <i class="fas fa-hourglass-half"></i> ~{{ fmtTime(tempoEstimadoGrupo[grupo.id]) }}
                    </span>
                    <!-- Independente da cadeia acima: pode aparecer junto com o tempo já registrado -->
                    <span v-if="grupo.temTempoSuspeito" class="lbadge lbadge-warning"
                      title="Tempo cronometrado bem acima do padrão da receita — provável cronômetro esquecido ligado. O custo deste lote usou o tempo padrão da receita. Se o tempo real estiver correto, edite o horário de início/fim.">
                      <i class="fas fa-triangle-exclamation"></i> Tempo revisado
                    </span>
                    <span class="lbadge-sep" v-if="grupo.itens.length">·</span>
                    <span class="lbadge-info">{{ grupo.itens.length }} {{ grupo.itens.length === 1 ? 'item' : 'itens' }}</span>
                  </div>
                </div>
                <!-- Colunas da tabela (desktop) -->
                <div class="row-cols row-cols--lotes">
                  <span class="rc rc-num">{{ grupo.quantidadeTotalNum }} {{ grupo.unidadeResumo }}</span>
                  <span class="rc rc-num">{{ R$(grupo.custoTotal) }}</span>
                  <span class="rc rc-num">{{ R$(grupo.vendaTotal) }}</span>
                  <span class="rc rc-num" :class="{ 'c-red': grupo.vendaTotal - grupo.custoTotal < 0 }">{{ R$(grupo.vendaTotal - grupo.custoTotal) }}</span>
                </div>
              </div>

              <!-- Ações fixas: timer precisa de acesso imediato, não fica no swipe -->
              <div class="lote-acts" @click.stop>
                <!-- Timer -->
                <template v-if="!grupo.duracaoMinutos || s.timer.activeLoteId === grupo.id">
                  <button v-if="s.timer.activeLoteId === grupo.id && s.timer.isRunning"
                    class="lote-act-btn act-pause" @click="s.pauseTimer" title="Pausar" aria-label="Pausar o cronômetro">
                    <i class="fas fa-pause"></i>
                  </button>
                  <button v-else-if="s.timer.activeLoteId === grupo.id && !s.timer.isRunning"
                    class="lote-act-btn act-play" @click="s.startTimer(grupo.id)" title="Retomar" aria-label="Retomar o cronômetro">
                    <i class="fas fa-play"></i>
                  </button>
                  <button v-else
                    class="lote-act-btn act-play" @click="s.startTimer(grupo.id)" title="Iniciar timer" aria-label="Iniciar o cronômetro">
                    <i class="fas fa-play"></i>
                  </button>
                  <button v-if="s.timer.activeLoteId === grupo.id"
                    class="lote-act-btn act-stop" @click="confirmStopTimer" title="Parar timer" aria-label="Parar o cronômetro">
                    <i class="fas fa-stop"></i>
                  </button>
                </template>
                <button class="lote-act-btn" @click="abrirModalInfoLote(grupo)" title="Descrição e valor da encomenda" aria-label="Editar a descrição e o valor da encomenda">
                  <i class="fas fa-pen-to-square"></i>
                </button>
                <!-- Retomar em Produzir -->
                <button class="lote-act-btn act-retomar" @click="handleRetomar(grupo)" title="Editar em Produzir" aria-label="Editar este lote na tela Produzir">
                  <i class="fas fa-utensils"></i>
                </button>
                <!-- Painel de pesagem consolidado -->
                <button class="lote-act-btn act-pesar" @click="abrirPainelPesagem(grupo)" title="Ver total para pesar" aria-label="Ver o total para pesar">
                  <i class="fas fa-scale-balanced"></i>
                </button>
              </div>
            </div>

            <template #actions>
              <button class="swipe-btn edit" @click="abrirModalEdicaoLote(grupo)">
                <i class="fas fa-calendar-alt"></i>
                <span>Data</span>
              </button>
              <button v-if="grupo.agendado" class="swipe-btn gift" @click="togglePresenteLote(grupo)">
                <i :class="isGrupoPresente(grupo) ? 'fas fa-rotate-left' : 'fas fa-gift'"></i>
                <span>{{ isGrupoPresente(grupo) ? 'Reverter' : 'Presentear' }}</span>
              </button>
              <button class="swipe-btn print" @click="irParaEtiquetas(agruparPorSabor(grupo.itens || []))">
                <i class="fas fa-tags"></i>
                <span>Etiquetas</span>
              </button>
              <button class="swipe-btn print" @click="imprimirProducao(grupo.itens || [])">
                <i class="fas fa-clipboard-list"></i>
                <span>Etiquetas da produção</span>
              </button>
              <!-- 'Enviar' button removed to give more space for 'Presentear' -->
            </template>
          </SwipeRow>

          <!-- Números do lote no celular (no computador já aparecem nas colunas) -->
          <div v-if="s.loteOriginalEmEdicao !== grupo.id" class="pd-lote-nums" @click="toggleGrupo(grupo.id)">
            <span><small>Custo</small><b>{{ R$(grupo.custoTotal) }}</b></span>
            <span><small>Valor total</small><b>{{ R$(grupo.vendaTotal) }}</b></span>
            <span><small>Lucro</small><b :class="grupo.vendaTotal - grupo.custoTotal < 0 ? 'c-red' : 'c-green'">{{ R$(grupo.vendaTotal - grupo.custoTotal) }}</b></span>
          </div>

          <!-- Lote travado (em edição em Produzir): sem swipe, só status + retomar -->
          <div v-else class="lote-hdr-row">
            <div class="lote-hdr" @click="toggleGrupo(grupo.id)">
              <div class="lote-dot" :class="s.timer.activeLoteId === grupo.id ? 'dot-running' : grupo.duracaoMinutos > 0 ? 'dot-done' : grupo.agendado ? 'dot-scheduled' : 'dot-pending'"></div>
              <div class="lote-info">
                <div class="lote-titulo">{{ dataHoraBR(grupo.data) }}<span class="pd-lote-desc"> · {{ grupo.descricao_lote }}</span></div>
                <div class="lote-meta">
                  <span class="lbadge lbadge-scheduled"><i class="fas fa-pencil"></i> Editando em Produzir...</span>
                  <span class="lbadge-sep" v-if="grupo.itens.length">·</span>
                  <span class="lbadge-info">{{ grupo.itens.length }} {{ grupo.itens.length === 1 ? 'item' : 'itens' }}</span>
                </div>
              </div>
            </div>
            <div class="lote-acts" @click.stop>
              <button class="lote-act-btn act-retomar" @click="continuarEdicao" title="Continuar editando em Produzir" aria-label="Continuar editando na tela Produzir">
                <i class="fas fa-utensils"></i>
              </button>
              <button class="lote-act-btn act-cancelar" @click="cancelarEdicao" title="Cancelar edição" aria-label="Cancelar a edição">
                <i class="fas fa-xmark"></i>
              </button>
            </div>
          </div>

          <!-- Itens do lote -->
          <div v-if="isGrupoAberto(grupo.id)" class="lote-body">
            <template v-if="s.loteOriginalEmEdicao !== grupo.id">
              <SwipeRow v-for="p in grupo.itens" :key="p.uuid || p.id" :row-id="'item-' + (p.uuid || p.id)" :titulo="limpar(p.nome_receita || p.receita_nome)" class="item-swipe">
                <div class="item-linha">
                  <div class="item-icon" :class="p.eh_intermediaria ? 'ic-blue' : 'ic-gold'">
                    <i :class="p.eh_intermediaria ? 'fas fa-blender' : 'fas fa-cookie-bite'"></i>
                  </div>
                  <div class="item-info">
                    <span class="item-nome">{{ limpar(p.nome_receita || p.receita_nome) }}</span>
                  </div>
                  <div class="item-qtd" v-if="!itemEditando || itemEditando !== (p.uuid || p.id)">
                    {{ p.quantidade_produzida || p.quantidade }} <small>{{ p.unidade_rendimento || 'un' }}</small>
                  </div>
                  <!-- Edição inline de quantidade -->
                  <div v-else class="item-edit-inline" @click.stop>
                    <input type="number" class="item-qty-input" v-model.number="editQtd"
                      inputmode="decimal" @keyup.enter="salvarEdicaoItem(p)" @blur="cancelarEdicaoItem" />
                    <button class="item-edit-ok" @mousedown.prevent="salvarEdicaoItem(p)">
                      <i class="fas fa-check"></i>
                    </button>
                  </div>
                </div>
                <template #actions>
                  <button class="swipe-btn edit" @click="iniciarEdicaoItem(p)">
                    <i class="fas fa-pencil"></i>
                    <span>Editar</span>
                  </button>
                  <button class="swipe-btn print" @click="imprimirEtiqueta(p)">
                    <i class="fas fa-tag"></i>
                    <span>Etiqueta</span>
                  </button>
                  <button class="swipe-btn print" @click="imprimirProducao([p])">
                    <i class="fas fa-clipboard-list"></i>
                    <span>Etiqueta da produção</span>
                  </button>
                  <button class="swipe-btn info" @click="abrirDetalheCusto(p)">
                    <i class="fas fa-info-circle"></i>
                    <span>Custo</span>
                  </button>
                  <button class="swipe-btn del" @click="estornar(p)">
                    <i class="fas fa-trash"></i>
                    <span>Excluir</span>
                  </button>
                </template>
              </SwipeRow>
            </template>
            <template v-else>
              <div v-for="p in grupo.itens" :key="p.uuid || p.id" class="item-linha">
                <div class="item-icon" :class="p.eh_intermediaria ? 'ic-blue' : 'ic-gold'">
                  <i :class="p.eh_intermediaria ? 'fas fa-blender' : 'fas fa-cookie-bite'"></i>
                </div>
                <div class="item-info">
                  <span class="item-nome">{{ limpar(p.nome_receita || p.receita_nome) }}</span>
                </div>
                <div class="item-qtd">
                  {{ p.quantidade_produzida || p.quantidade }} <small>{{ p.unidade_rendimento || 'un' }}</small>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </template>

    <div v-else-if="!s.loading" class="empty">
      <i class="fas fa-industry"></i>
      <h3>Nenhuma produção no período</h3>
      <button class="btn btn-primary mt-12" @click="s.setTab('cozinha')"><i class="fas fa-plus"></i> Iniciar Lote</button>
    </div>

    <!-- ─── Modal Editar Datas do Lote ──────────────────────── -->
    <BaseModal v-if="currentModal === 'edicao-lote'" title="Editar Lote" @close="fecharModal">
      <div class="form-section">
        <div class="form-section-label"><i class="fas fa-fingerprint"></i> Data de registro</div>
        <div v-if="loteDosPedidos" class="fg">
          <label class="label">Dia da produção</label>
          <input v-model="formEdicaoLote.dia_pedidos" type="date" class="input" />
          <div class="hint"><i class="fas fa-info-circle"></i> Este lote foi agendado pelos pedidos. Ao mudar o dia, a data de entrega dos pedidos em aberto também muda (sempre 1 dia depois da produção).</div>
        </div>
        <div v-else class="fg">
          <label class="label">Quando o lote foi feito</label>
          <input v-model="formEdicaoLote.data_producao" type="datetime-local" class="input" />
          <div class="hint"><i class="fas fa-info-circle"></i> Altere se o lote foi registrado no dia errado.</div>
        </div>
      </div>

      <div v-if="!loteDosPedidos" class="form-section">
        <div class="form-section-label"><i class="fas fa-stopwatch"></i> Tempo de execução</div>
        <div class="fg">
            <label class="label"><i class="fas fa-play c-green" style="font-size:.7rem"></i> Início da execução</label>
            <input v-model="formEdicaoLote.data_inicio" type="datetime-local" class="input" />
          </div>
          <div class="fg">
            <label class="label"><i class="fas fa-stop c-red" style="font-size:.7rem"></i> Fim da execução</label>
            <input v-model="formEdicaoLote.data_fim" type="datetime-local" class="input" />
          </div>
        <div v-if="duracaoEdicaoLote > 0" class="duracao-pill">
          <i class="fas fa-clock"></i> {{ fmtTime(duracaoEdicaoLote) }} registrado
        </div>
        <div v-else-if="formEdicaoLote.data_inicio && formEdicaoLote.data_fim" class="hint-error mt-8">
          <i class="fas fa-circle-exclamation"></i> O fim deve ser posterior ao início.
        </div>
      </div>

      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Cancelar</button>
        <button class="btn btn-primary" @click="salvarEdicaoLote">
          <i v-if="saving" class="fas fa-spinner fa-spin"></i>
          <span v-else>Salvar</span>
        </button>
      </template>
    </BaseModal>

    <BaseModal v-if="currentModal === 'info-lote'" title="Identificar lote" @close="fecharModal">
      <div class="form-section">
        <div class="form-section-label"><i class="fas fa-pen-to-square"></i> Identificação</div>
        <div class="fg">
          <label class="label" for="pd-desc">Descrição (para quem ou o que é)</label>
          <input id="pd-desc" v-model="formInfo.descricao_lote" type="text" class="input" maxlength="120" placeholder="Ex.: Encomenda da Maria, aniversário" />
        </div>
        <div class="fg">
          <label class="label" for="pd-valor">Valor da venda</label>
          <CampoMoeda id="pd-valor" v-model="formInfo.valor_encomenda" class="input" placeholder="0,00" />
        </div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Cancelar</button>
        <button class="btn btn-primary" @click="salvarInfo">Salvar</button>
      </template>
    </BaseModal>

    <!-- Modal: Detalhamento de Custo por Item -->
    <BaseModal v-if="currentModal === 'detalhe-custo'" title="Detalhamento de Custo" @close="fecharModal">
      <div class="form-section">
        <div v-if="detalheItem">
          <div class="form-section-label">{{ limpar(detalheItem.nome_receita || detalheItem.receita_nome) }}</div>
          <div class="fg">
            <label class="label">Quantidade</label>
            <div>{{ detalheItem.quantidade_produzida || detalheItem.quantidade }} {{ detalheItem.unidade_rendimento || 'un' }}</div>
          </div>
          <div class="form-section-label">Ingredientes</div>
          <div class="tabela-wrap">
          <table class="tabela">
            <thead>
              <tr><th>Insumo</th><th class="cen">Qtd</th><th class="cen">Un</th><th class="num">Preço unit.</th><th class="num">Custo</th></tr>
            </thead>
            <tbody>
              <tr v-for="ing in detalheBreakdown.ingredientes" :key="ing.id">
                <td>{{ ing.nome }}</td>
                <td class="cen">{{ fmtQ(ing.total, ing.unidade) }}</td>
                <td class="cen">{{ ing.unidade }}</td>
                <td class="num">{{ R$(ing.unitPrice || 0) }}</td>
                <td class="num">{{ R$(ing.cost || 0) }}</td>
              </tr>
              <tr class="total">
                <td colspan="4" style="text-align:right">Mão-de-obra</td>
                <td class="num">{{ R$(detalheBreakdown.maoDeObra || 0) }}</td>
              </tr>
              <tr class="total">
                <td colspan="4" style="text-align:right">Total estimado</td>
                <td class="num">{{ R$(detalheBreakdown.total || 0) }}</td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>
        <div v-else class="cen">Nenhum item selecionado.</div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Fechar</button>
      </template>
    </BaseModal>

    <!-- Painel de pesagem consolidado do lote — somente leitura (componente compartilhado com Produzir) -->
    <PainelPesagem
      :aberto="painelPesagemAberto"
      :receitas="receitasPainel"
      :resumo="resumoPainel"
      :ingredientes="ingredientesPesagemLote"
      :timer-display="timerPainel"
      :timer-rodando="!!s.timer.isRunning"
      vazio="Nenhum ingrediente encontrado para este lote."
      @fechar="fecharPainelPesagem"
    />

  </div>
</template>

<script setup>
import { resumoDoLote } from '../modules/etiquetasProducao.js'
import '../assets/checklist.css'
import { ref, computed, reactive, onMounted, watch } from 'vue'
import { useStore } from '../store.js';
import { R$, dataHoraBR, fmtQtd as fmtQ, getNowLocal, normalizar, textoEtiquetaReceita, limparApenasSabor } from '../utils.js'; // Corrected import
import BaseModal from '../components/BaseModal.vue'
import PainelPesagem from '../components/PainelPesagem.vue'
import { ordenarParaPesagem } from '../modules/ordemPesagem.js'
import AppListRow from '../components/AppListRow.vue'
import SwipeRow from '../components/SwipeRow.vue'
import { useSwipe } from '../composables/useSwipe.js'
import { useModalStack } from '../composables/useModalStack.js'
import { infoDoLote, descricaoAutomatica } from '../modules/loteInfo.js'
import { ehLoteDosPedidos, moverProducaoDosPedidos } from '../services/producaoAgendada.js'
import CampoMoeda from '../components/CampoMoeda.vue'
import { useConfirm } from '../composables/useConfirm.js'
import { useListFilter } from '../composables/useListFilter.js'
import { gerarRelatorioProducao } from '../composables/useGerarDocumento.js'
import { imprimirEtiquetasProducao } from '../composables/useEtiquetasProducao.js'

const s = useStore()
const { closeAll } = useSwipe()
const { modal: currentModal, abrirModal, fecharModal } = useModalStack()
const confirm = useConfirm()

const formEdicaoLote = reactive({ data_producao_original: '', data_producao: '', dia_pedidos: '', data_inicio: '', data_fim: '' })
const loteDosPedidos = ref(false) // lote agendado automaticamente pelos pedidos: o dia dele segue a entrega dos pedidos

const detalheItem = ref(null)
const detalheBreakdown = ref({ ingredientes: [], maoDeObra: 0, total: 0 })

function abrirDetalheCusto(p) {
  detalheItem.value = p
  detalheBreakdown.value = calcularBreakdown(p)
  abrirModal('detalhe-custo')
}

function calcularBreakdown(p) {
  const receita = s.receitas.find(r => r.uuid === p.receita_id) || (p.receita_snapshot && p.receita_snapshot)
  const qtd = Number(p.quantidade_produzida || p.quantidade || 0)
  if (!receita || qtd <= 0) return { ingredientes: [], maoDeObra: 0, total: 0 }

  const rendimento = Number(receita.rendimento || 1) || 1
  const fator = qtd / rendimento
  const pseudoRecipe = { ingredientes: p.ingredientes_snapshot || receita.ingredientes || [] }
  const mapa = s.getProductionIngredients(pseudoRecipe, fator)

  const ingredientes = []
  let custoInsumos = 0

  for (const key in mapa) {
    const entry = mapa[key]
    if (entry.tipo === 'produto') {
      const prod = s.produtos.find(x => x.uuid === entry.id)
      const unitPrice = prod ? s.getPrecoUnitarioInsumo(prod) : 0
      const cost = unitPrice * (entry.total || 0)
      ingredientes.push({ id: entry.id, nome: entry.nome, total: entry.total, unidade: entry.unidade, unitPrice, cost })
      custoInsumos += cost
      if (entry.subIngredientes?.length) {
        entry.subIngredientes.forEach(sub => {
          const prod2 = s.produtos.find(x => x.uuid === sub.id)
          const up = prod2 ? s.getPrecoUnitarioInsumo(prod2) : 0
          const c = up * (sub.total || 0)
          ingredientes.push({ id: sub.id, nome: sub.nome, total: sub.total, unidade: sub.unidade, unitPrice: up, cost: c })
          custoInsumos += c
        })
      }
    } else if (entry.tipo === 'receita') {
      // sub-recipe: its direct subIngredientes already provided
      entry.subIngredientes.forEach(sub => {
        const prod2 = s.produtos.find(x => x.uuid === sub.id)
        const up = prod2 ? s.getPrecoUnitarioInsumo(prod2) : 0
        const c = up * (sub.total || 0)
        ingredientes.push({ id: sub.id, nome: sub.nome, total: sub.total, unidade: sub.unidade, unitPrice: up, cost: c })
        custoInsumos += c
      })
    }
  }

  // Mão-de-obra
  const maoDeObra = (p.tempo_real_min != null && p.tempo_real_min !== undefined)
    ? s.getCustoMaoDeObra(receita, p.tempo_real_min)
    : (s.getCustoMaoDeObra(receita) * fator)

  const total = custoInsumos + (maoDeObra || 0)
  return { ingredientes, maoDeObra, total }
}

// Converte ISO UTC para string datetime-local (YYYY-MM-DDTHH:MM) no fuso local
function isoParaLocal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso.slice(0, 16)
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
         'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

// Converte string datetime-local (YYYY-MM-DDTHH:MM, horário local) para ISO UTC
function localParaISO(local) {
  if (!local) return ''
  return new Date(local).toISOString()
}
const saving = ref(false)

async function confirmStopTimer() {
  const ok = await confirm.ask('Deseja finalizar o cronômetro e registrar o tempo neste lote?', {
    title: 'Finalizar Tempo',
    confirmLabel: 'Finalizar',
    type: 'primary'
  })
  if (ok) {
    await s.stopTimer()
  }
}

// ── Painel de pesagem consolidado (somente leitura) ─────────
const loteParaPesar = ref(null)
const painelPesagemAberto = ref(false)

// formasParaItem logic intentionally removed from TabProducao — kept only in TabCozinha pesagem panel

function abrirPainelPesagem(grupo) {
  loteParaPesar.value = grupo
  painelPesagemAberto.value = true
}

function fecharPainelPesagem() {
  painelPesagemAberto.value = false
  loteParaPesar.value = null
}

// Dados do painel de pesagem (componente compartilhado)
const resumoPainel = computed(() => resumoDoLote(loteParaPesar.value?.itens || [], s.receitas))
const receitasPainel = computed(() => (loteParaPesar.value?.itens || []).map(item => ({
  id: item.uuid || item.receita_id,
  nome: limpar(item.nome_receita || item.receita_nome),
  qtd: item.quantidade_produzida || item.quantidade
})))
const timerPainel = computed(() =>
  loteParaPesar.value && s.timer.activeLoteId === loteParaPesar.value.id ? (s.timerDisplay || '') : '')

const ingredientesPesagemLote = computed(() => {
  const grupo = loteParaPesar.value
  if (!grupo) return []

  const acumulador = {}
  grupo.itens.forEach(item => {
    const receita = s.receitas.find(r => r.uuid === item.receita_id)
    const rendimento = receita?.rendimento || 1
    const qtd = item.quantidade_produzida || item.quantidade || 0
    const fator = qtd / rendimento
    const pseudoRecipe = { ingredientes: item.ingredientes_snapshot || receita?.ingredientes || [] }
    const prodIngredients = s.getProductionIngredients(pseudoRecipe, fator)

    for (const key in prodIngredients) {
      const ing = prodIngredients[key]
      if (ing.oculto) continue

      if (!acumulador[key]) {
        acumulador[key] = {
          ...ing,
          total: 0,
          subIngredientes: []
        }
      }
      acumulador[key].total += ing.total

      if (ing.subIngredientes?.length) {
        ing.subIngredientes.forEach(sub => {
          const existingSub = acumulador[key].subIngredientes.find(x => x.id === sub.id)
          if (existingSub) {
            existingSub.total += sub.total
          } else {
            acumulador[key].subIngredientes.push({ ...sub })
          }
        })
      }
    }
  })

  return ordenarParaPesagem(
    Object.values(acumulador).map(ing => {
      if (ing.unidade === 'un') ing.total = Math.ceil(ing.total - 0.001)
      return ing
    })
  )
})

function fmtTime(minutos) {
  if (!minutos) return ''
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return h > 0 ? `${h}h${m > 0 ? ' ' + m + 'min' : ''}` : `${m}min`
}

const duracaoEdicaoLote = computed(() => {
  if (!formEdicaoLote.data_inicio || !formEdicaoLote.data_fim) return 0
  const start = new Date(formEdicaoLote.data_inicio)
  const end = new Date(formEdicaoLote.data_fim)
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0
  return Math.max(0, Math.round((end - start) / 60000))
})

const gruposAbertos = ref({})

// ── Filtros e Busca ───────────────────────────────────────────
// Cabeçalho colapsável: busca oculta por padrão (navegação de mês fica sempre visível)
const buscaAberta = ref(false)
const { busca, listaFiltrada } = useListFilter(
  computed(() => s.producoes.map(p => ({
    ...p,
    // a busca acha pelo sabor ou pela descrição do lote
    nome: `${p.nome_receita || p.receita_nome} ${p.descricao_lote || ''}`
  }))),
  {},
  'Todas'
)

watch(busca, (val) => s.producaoBusca = val)
watch(busca, val => { if (val.trim()) buscaAberta.value = true }, { immediate: true })

// ── Navegação mensal ──────────────────────────────────────────
const hoje = new Date()
const mesAtualBase = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
const mesAtivo = ref(new Date(mesAtualBase))

const mesesDisponiveis = computed(() => {
  const set = new Set()
  s.producoes.forEach(p => {
    if (!p.data_producao) return
    const d = new Date(p.data_producao)
    if (isNaN(d.getTime())) return
    set.add(d.getFullYear() + '-' + d.getMonth())
  })
  set.add(mesAtualBase.getFullYear() + '-' + mesAtualBase.getMonth())
  return [...set]
    .map(chave => {
      const [ano, mes] = chave.split('-').map(Number)
      return new Date(ano, mes, 1)
    })
    .sort((a, b) => a - b)
})

const mesMaisAntigo = computed(() => mesesDisponiveis.value[0] || mesAtualBase)

const podeVoltarMes = computed(() => mesAtivo.value > mesMaisAntigo.value)
const podeAvancarMes = computed(() => mesAtivo.value < mesAtualBase)

const labelMesAtivo = computed(() => {
  const txt = mesAtivo.value.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return txt.charAt(0).toUpperCase() + txt.slice(1)
})

function mesAnterior() {
  if (!podeVoltarMes.value) return
  mesAtivo.value = new Date(mesAtivo.value.getFullYear(), mesAtivo.value.getMonth() - 1, 1)
}

function mesProximo() {
  if (!podeAvancarMes.value) return
  mesAtivo.value = new Date(mesAtivo.value.getFullYear(), mesAtivo.value.getMonth() + 1, 1)
}

// ── Computados ────────────────────────────────────────────────
const listaPeriodo = computed(() => {
  const ano = mesAtivo.value.getFullYear()
  const mes = mesAtivo.value.getMonth()
  return listaFiltrada.value
    .filter(p => {
      if (!p.data_producao) return false
      const d = new Date(p.data_producao)
      return d.getFullYear() === ano && d.getMonth() === mes
    })
    .sort((a, b) => (b.data_producao || '').localeCompare(a.data_producao || ''))
})

// Descrição e valor do lote: o que foi digitado vale; o que ficou vazio é calculado sozinho
function automatico(itens) {
  const presente = itens.every(i => i.gerar_financeiro === false)
  return {
    descricao_lote: descricaoAutomatica(itens, s.receitas),
    valor_encomenda: presente ? 0 : Math.round(itens.reduce((t, i) => t + getVendaProducao(i), 0) * 100) / 100,
  }
}
function identificacao(itens) {
  const digitado = infoDoLote(itens), auto = automatico(itens)
  return {
    descricao_lote: digitado.descricao_lote || auto.descricao_lote,
    valor_encomenda: digitado.valor_encomenda || auto.valor_encomenda,
  }
}

const gruposProducao = computed(() => {
  const mapa = new Map()

  for (const item of listaPeriodo.value) {
    const key = item.data_producao || 'sem-data'
    if (!mapa.has(key)) {
      mapa.set(key, {
        id: key,
        data: item.data_producao,
        itens: [],
        data_inicio: item.data_inicio,
        data_fim: item.data_fim,
        duracaoMinutos: 0, // Será calculado abaixo
        custoTotal: 0,
        vendaTotal: 0,
        quantidadeTotalNum: 0,
        unidadeResumo: item.unidade_rendimento || 'un',
        temBase: false,
        temFinal: false,
        temTempoSuspeito: false
      })
    }

    const grupo = mapa.get(key)
    grupo.itens.push(item)
    if (item.tempo_suspeito) grupo.temTempoSuspeito = true
    grupo.custoTotal += getCustoProducao(item)
    grupo.vendaTotal += getVendaProducao(item) // Isso pode ser ajustado para usar o preço de venda do snapshot se houver
    grupo.quantidadeTotalNum += Number(item.quantidade_produzida || item.quantidade || 0)
    grupo.agendado = grupo.agendado || Boolean(item.agendado)
    if (item.eh_intermediaria) grupo.temBase = true
    else grupo.temFinal = true
  }

  // Calcular duração para cada grupo
  mapa.forEach(grupo => {
    if (grupo.data_inicio && grupo.data_fim) {
      const start = new Date(grupo.data_inicio)
      const end = new Date(grupo.data_fim)
      grupo.duracaoMinutos = Math.max(0, Math.round((end - start) / 60000))
    } else {
      grupo.duracaoMinutos = 0
    }
  })

  return Array.from(mapa.values()).map(grupo => ({
    ...grupo,
    ...identificacao(grupo.itens),
    lucroTotal: grupo.vendaTotal - grupo.custoTotal,
    quantidadeTotal: `${fmtQ(grupo.quantidadeTotalNum, grupo.unidadeResumo)} total`
  }))
})

const tempoEstimadoGrupo = computed(() => {
  const mapa = {}
  for (const grupo of gruposProducao.value) {
    let total = 0
    for (const item of grupo.itens) {
      const r = s.receitas.find(rec => rec.uuid === item.receita_id)
      if (!r) continue
      const qtd = item.quantidade_produzida || item.quantidade || 0
      const media = s.getMediaTempoReceita(item.receita_id)
      const base = media > 0 ? media : (r.tempo_preparo_min || 0)
      total += (qtd / (r.rendimento || 1)) * base
    }
    mapa[grupo.id] = Math.round(total)
  }
  return mapa
})

// ── Métodos ───────────────────────────────────────────────────
// Soma dos lotes do mês exibido (respeita a busca): serve só pra mostrar o resumo no topo
const resumoMesProducao = computed(() => {
  const g = gruposProducao.value
  const custo = g.reduce((a, x) => a + (x.custoTotal || 0), 0)
  const venda = g.reduce((a, x) => a + (x.vendaTotal || 0), 0)
  const minutos = g.reduce((a, x) => a + (x.duracaoMinutos || 0), 0)
  const encomendas = g.reduce((a, x) => a + (x.valor_encomenda || 0), 0)
  return { lotes: g.length, custo, venda, encomendas, lucro: venda - custo, minutos }
})

// ── Insumos usados no período ─────────────────────────────────
// Mesma conta que a Cozinha usa para dar baixa no estoque (e que o estorno usa
// para devolver): ingredientes da receita × (quantidade produzida ÷ rendimento),
// abrindo as sub-receitas até o insumo bruto. Usa o snapshot gravado na produção
// (a receita como era no dia); sem snapshot, cai na receita atual.
const insumosAberto = ref(false)
const insumosBusca = ref('')
const periodoPersonalizado = ref(false)
const periodoDe = ref('')
const periodoAte = ref('')

function chaveDiaLocal(iso) {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

// Ao ligar "outro período", começa preenchido com o mês que está na tela
watch(periodoPersonalizado, (on) => {
  if (!on || (periodoDe.value && periodoAte.value)) return
  const ano = mesAtivo.value.getFullYear()
  const mes = mesAtivo.value.getMonth()
  const pad = n => String(n).padStart(2, '0')
  const ultimo = new Date(ano, mes + 1, 0).getDate()
  periodoDe.value = `${ano}-${pad(mes + 1)}-01`
  periodoAte.value = `${ano}-${pad(mes + 1)}-${pad(ultimo)}`
})

const intervaloInsumos = computed(() => {
  if (!periodoPersonalizado.value) return null
  let de = periodoDe.value
  let ate = periodoAte.value
  if (!de || !ate) return { de: '', ate: '' }
  if (de > ate) [de, ate] = [ate, de]
  return { de, ate }
})

const rotuloPeriodoInsumos = computed(() => {
  const iv = intervaloInsumos.value
  if (!iv) return labelMesAtivo.value
  if (!iv.de) return 'Período'
  const br = k => k.split('-').reverse().join('/')
  return `${br(iv.de)} a ${br(iv.ate)}`
})

// Produções que realmente consumiram insumo (agendadas ainda não consumiram)
const producoesInsumos = computed(() => {
  const iv = intervaloInsumos.value
  const ano = mesAtivo.value.getFullYear()
  const mes = mesAtivo.value.getMonth()
  return s.producoes.filter(p => {
    if (!p.data_producao || p.agendado) return false
    if (iv) {
      if (!iv.de) return false
      const k = chaveDiaLocal(p.data_producao)
      return k >= iv.de && k <= iv.ate
    }
    const d = new Date(p.data_producao)
    return d.getFullYear() === ano && d.getMonth() === mes
  })
})

function fmtUsoInsumo(total, unidade) {
  const n = Number(total || 0)
  if (unidade === 'g' && n >= 1000) return { principal: fmtQ(n / 1000, 'kg'), alt: fmtQ(n, 'g') }
  if (unidade === 'ml' && n >= 1000) return { principal: fmtQ(n / 1000, 'L'), alt: fmtQ(n, 'ml') }
  return { principal: fmtQ(n, unidade || ''), alt: '' }
}

const insumosUsados = computed(() => {
  const mapa = {}
  for (const p of producoesInsumos.value) {
    const qtd = Number(p.quantidade_produzida || p.quantidade || 0)
    if (qtd <= 0) continue
    const r = s.receitas.find(rec => rec.uuid === p.receita_id)
    const ingredientes = p.ingredientes_snapshot?.length ? p.ingredientes_snapshot : (r?.ingredientes || [])
    const rendimentoBase = Number(p.rendimento_base) || Number(r?.rendimento) || 1
    s.expandirIngredientes(ingredientes, qtd / rendimentoBase, mapa)
  }
  return Object.values(mapa)
    .map(i => ({ ...i, ...fmtUsoInsumo(i.total, i.unidade) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }))
})

const insumosFiltrados = computed(() => {
  const q = normalizar(insumosBusca.value || '').trim()
  if (!q) return insumosUsados.value
  return insumosUsados.value.filter(i => normalizar(i.nome).includes(q))
})

function toggleGrupo(id) {
  gruposAbertos.value[id] = !gruposAbertos.value[id]
}

function isGrupoAberto(id) {
  if (busca.value.trim().length > 1) return true
  return gruposAbertos.value[id] ?? false
}

/**
 * Custo de uma produção histórica.
 * Usa snapshot salvo no registro (imune a reajustes futuros de preços).
 * Fallback dinâmico para registros antigos sem snapshot.
 */
function getCustoProducao(p) {
  const qtd = p.quantidade_produzida || p.quantidade || 0
  if (p.custo_snapshot_version >= 2 && p.custo_unitario_snapshot != null) return p.custo_unitario_snapshot * qtd

  // Fallback para registros antigos sem snapshot confiável.
  const tempoManual = p.tempo_real_min || null

  const r = s.receitas.find(rec => rec.uuid === p.receita_id)
  return r ? s.getCustoProducaoReceita(r, qtd, tempoManual) : 0
}

function getVendaProducao(p) {
  const qtd = p.quantidade_produzida || p.quantidade || 0
  if (p.preco_unitario_snapshot != null) return p.preco_unitario_snapshot * qtd

  const r = s.receitas.find(rec => rec.uuid === p.receita_id)
  return r ? (r.preco_sugerido || 0) * qtd : 0
}

function limpar(n) {
  return String(n || '').replace(/\s*[-–]\s*(base|final|intermediária|intermediaria)\s*$/i, '').replace(/\s*\(.*?\)\s*$/i, '').trim()
}

function getTextoEtiqueta(p) {
  const receita = s.receitas.find(rec => rec.uuid === p.receita_id)
  if (receita) return textoEtiquetaReceita(receita)
  // Fallback quando a receita original foi excluída: usa o nome salvo na produção
  return limparApenasSabor(p.nome_receita || p.receita_nome)
}

function agruparPorSabor(itens) {
  const mapa = new Map()
  for (const item of itens) {
    const texto = getTextoEtiqueta(item)
    const qtd = Number(item.quantidade_produzida || item.quantidade || 0)
    if (!texto || qtd <= 0) continue
    mapa.set(texto, (mapa.get(texto) || 0) + qtd)
  }
  return [...mapa.entries()].map(([texto, qtd]) => ({ texto, qtd }))
}

async function irParaEtiquetas(lista) {
  if (!lista.length) {
    s.notify('Nao ha etiquetas validas para gerar', 'error')
    return
  }
  const ok = await confirm.ask(
    `Ir para a tela de Etiquetas com ${lista.length} sabor${lista.length > 1 ? 'es' : ''} selecionado${lista.length > 1 ? 's' : ''}? Você sairá da tela Produções.`,
    { title: 'Imprimir Etiquetas', icon: 'fas fa-tags', confirmLabel: 'Ir para Etiquetas' }
  )
  if (!ok) return
  s.etiquetasPreSelecao = lista
  s.setTab('etiquetas')
}

// Etiqueta de CONTROLE da produção: trufa = 1 por forma (só o sabor); demais = sabor + quantidade.
async function imprimirProducao(itens) {
  closeAll()
  await imprimirEtiquetasProducao(s, confirm, itens)
}

async function imprimirEtiqueta(p) {
  await irParaEtiquetas(agruparPorSabor([p]))
}

async function estornar(p) {
  closeAll()
  const nome = limpar(p.nome_receita || p.receita_nome)
  const ok = await confirm.ask(
    `Deseja cancelar a produção de "${nome}"? O registro será removido do histórico.`,
    { title: 'Cancelar Produção', icon: 'fas fa-rotate-left', confirmLabel: 'Sim, cancelar' }
  )
  if (!ok) return
  const id = p.uuid || p.id
  if (!id) return s.notify('Erro: identificador não encontrado', 'error')
  await s.estornarProducao(id)
}

async function handleRetomar(grupo) {
  if (!grupo.agendado) {
    const ok = await confirm.ask(
      `Este lote foi finalizado em ${dataHoraBR(grupo.data)}. Deseja abri-lo na tela Produzir para correções? O estoque será recomposto e re-calculado apenas quando você finalizar a nova versão.`,
      { title: 'Corrigir Lote Realizado', icon: 'fas fa-wrench', confirmLabel: 'Abrir para correção', type: 'warning' }
    )
    if (!ok) return
  }
  s.retomarLoteNaCozinha(grupo.id)
}

function isGrupoPresente(grupo) {
  return Array.isArray(grupo.itens) && grupo.itens.every(item => item.origem === 'bete' && item.gerar_financeiro === false)
}

async function togglePresenteLote(grupo) {
  if (!grupo.agendado) return

  const marcado = isGrupoPresente(grupo)
  const titulo = marcado ? 'Reverter Produção de Presente' : 'Registrar Produção como Presente'
  const mensagem = marcado
    ? `Deseja reverter este lote de presente para produção normal? O histórico financeiro voltará a contar como produção comum.`
    : `Deseja marcar este lote agendado como produção de presente? O estoque continuará a ser baixado, mas ele não será registrado como financeiro.`

  const ok = await confirm.ask(mensagem, {
    title: titulo,
    icon: marcado ? 'fas fa-rotate-left' : 'fas fa-gift',
    confirmLabel: marcado ? 'Reverter' : 'Presentear',
    type: marcado ? 'secondary' : 'primary'
  })
  if (!ok) return

  await s.atualizarLoteFinanceiro(grupo.id, marcado ? true : false)
  s.notify(marcado ? 'Lote revertido para produção normal.' : 'Lote marcado como produção de presente.')
}

// Lote já está travado em edição: só volta pra Produzir, sem perguntar de novo
function continuarEdicao() {
  s.setTab('cozinha')
}

async function cancelarEdicao() {
  const ok = await confirm.ask(
    'Cancelar a edição deste lote? As alterações feitas na tela Produzir que ainda não foram salvas serão perdidas, e o lote volta ao estado original.',
    { title: 'Cancelar Edição', icon: 'fas fa-xmark', confirmLabel: 'Cancelar edição', type: 'warning' }
  )
  if (!ok) return
  s.cancelarEdicaoLote()
}

function abrirModalEdicaoLote(grupo) {
  loteDosPedidos.value = ehLoteDosPedidos(s.producoes.filter(p => p.data_producao === grupo.data))
  formEdicaoLote.data_producao_original = grupo.data || ''
  formEdicaoLote.dia_pedidos = String(grupo.data || '').slice(0, 10)
  formEdicaoLote.data_producao = isoParaLocal(grupo.data)
  formEdicaoLote.data_inicio = isoParaLocal(grupo.data_inicio)
  formEdicaoLote.data_fim = isoParaLocal(grupo.data_fim)
  abrirModal('edicao-lote')
}

const formInfo = reactive({ data: '', descricao_lote: '', valor_encomenda: 0 })

function abrirModalInfoLote(grupo) {
  // lê do lote inteiro: a busca pode estar mostrando só parte dos itens
  Object.assign(formInfo, { data: grupo.data, ...identificacao(s.producoes.filter(p => p.data_producao === grupo.data)) })
  abrirModal('info-lote')
}

async function salvarInfo() {
  const auto = automatico(s.producoes.filter(p => p.data_producao === formInfo.data))
  const descricao = formInfo.descricao_lote.trim()
  const valor = Number(formInfo.valor_encomenda) || 0
  // igual ao automático não é gravado, para continuar acompanhando as quantidades do lote
  await s.salvarInfoLote(formInfo.data, {
    descricao_lote: descricao === auto.descricao_lote ? '' : descricao,
    valor_encomenda: valor === auto.valor_encomenda ? 0 : valor,
  })
  fecharModal()
}

function gerarRelatorio() {
  const periodo = labelMesAtivo.value + (busca.value.trim() ? ' · Busca: ' + busca.value : '')
  
  const dadosGrupos = gruposProducao.value.map(g => ({
    data: dataHoraBR(g.data),
    duracao: g.duracaoMinutos > 0 ? fmtTime(g.duracaoMinutos) : '',
    itens: g.itens.map(p => ({
      nome: limpar(p.nome_receita || p.receita_nome),
      qtd: `${p.quantidade_produzida || p.quantidade} ${p.unidade_rendimento || 'un'}`,
      custo: getCustoProducao(p),
      venda: getVendaProducao(p),
      lucro: getVendaProducao(p) - getCustoProducao(p)
    })),
    custoTotal: g.custoTotal,
    vendaTotal: g.vendaTotal,
    lucroTotal: (g.vendaTotal || 0) - (g.custoTotal || 0)
  }))

  gerarRelatorioProducao({
    empresa: s.company,
    grupos: dadosGrupos,
    periodo
  })
}

// ── Edição inline de item ──────────────────────────────────────────────────
const itemEditando = ref(null)
const editQtd = ref(0)

function iniciarEdicaoItem(p) {
  closeAll()
  itemEditando.value = p.uuid || p.id
  editQtd.value = p.quantidade_produzida || p.quantidade || 0
}

function cancelarEdicaoItem() {
  itemEditando.value = null
}

async function salvarEdicaoItem(p) {
  if (editQtd.value <= 0) return
  await s.editarItemProducao(p.uuid || p.id, { quantidade_produzida: editQtd.value })
  itemEditando.value = null
}

// ── Edição de datas (atualizada para aceitar salvar sem fim) ───────────────
const diaBR = (iso) => { const [a, m, d] = String(iso).split('-'); return `${d}/${m}/${a}` }

// Lote criado pelos pedidos: mudar o dia = mudar a entrega dos pedidos em aberto (e o lote acompanha)
async function salvarEdicaoLoteDosPedidos() {
  const novoDia = formEdicaoLote.dia_pedidos
  const antigoDia = formEdicaoLote.data_producao_original.slice(0, 10)
  if (!novoDia || novoDia === antigoDia) { fecharModal(); return }
  const ok = await confirm.ask(
    `Produzir em ${diaBR(novoDia)} muda também a data de entrega dos pedidos em aberto deste lote. Continuar?`,
    { title: 'Mudar dia da produção', icon: 'fas fa-calendar-day', confirmLabel: 'Mudar', type: 'warning' }
  )
  if (!ok) return
  saving.value = true
  try {
    const { movidos } = await moverProducaoDosPedidos(s, formEdicaoLote.data_producao_original, novoDia)
    if (movidos) s.notify(movidos === 1 ? 'Pedido movido para a nova data.' : `${movidos} pedidos movidos para a nova data.`, 'success')
    else s.notify('Nenhum pedido em aberto neste lote para mover (os entregues não mudam).', 'warning')
    fecharModal()
  } finally { saving.value = false }
}

async function salvarEdicaoLote() {
  if (loteDosPedidos.value) return salvarEdicaoLoteDosPedidos()
  saving.value = true
  try {
    const dados = { data_producao_nova: formEdicaoLote.data_producao ? localParaISO(formEdicaoLote.data_producao) : undefined }
    if (formEdicaoLote.data_inicio && formEdicaoLote.data_fim && duracaoEdicaoLote.value > 0) {
      dados.data_inicio = localParaISO(formEdicaoLote.data_inicio)
      dados.data_fim = localParaISO(formEdicaoLote.data_fim)
      dados.tempo_real_min = duracaoEdicaoLote.value
    } else if (formEdicaoLote.data_inicio) {
      dados.data_inicio = localParaISO(formEdicaoLote.data_inicio)
    }
    await s.atualizarLoteProducao(formEdicaoLote.data_producao_original, dados)
    fecharModal()
  } finally { saving.value = false }
}

onMounted(() => {
  busca.value = s.producaoBusca
  s.carregarProducoes(0)
})
</script>

<style scoped>
/* Identificação do lote */
.pd-lote-desc { font-weight: 600; overflow-wrap: anywhere; white-space: normal; }
.pd-lote-enc { font-size: .82rem; }

/* ── Navegação mensal (mesmo padrão do cal-header em TabPainel) ── */
.cal-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 8px;
}
.cal-nav { width: 44px; height: 44px; border: none; background: transparent; color: var(--brown-mid); font-size: 1rem; border-radius: var(--r-md); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.cal-nav:active { background: var(--gold-bg); }
.cal-nav:disabled { opacity: .35; pointer-events: none; }
.cal-titulo {
  font-size: .82rem; font-weight: 700; color: var(--brown-dark);
  text-transform: capitalize;
}
.mes-nav-producao { padding: 0 16px; margin-bottom: 0; }
.mes-nav-producao-titulo { font-size: 1.05rem; text-transform: none; display: inline-block; }
.mes-nav-producao-titulo::first-letter { text-transform: uppercase; }

/* ── Cards de lote (nova UI) ── */
.production-groups { display: flex; flex-direction: column; gap: 12px; padding: 8px 0; }
.production-card { background: var(--surface); border: 1px solid var(--border); border-radius: 20px; margin: 0 12px; overflow: hidden; box-shadow: var(--shadow-sm); }
/* Agendado: o card continua branco como os demais (o cabeçalho e os itens já são brancos);
   o estado aparece na borda dourada + faixa lateral, em vez de pintar metade do card. */
.card-agendado { position: relative; border-color: var(--gold); }
.card-agendado::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 4px; background: var(--gold); z-index: 2; pointer-events: none; }

/* Cabeçalho do lote */
.lote-hdr-row { display:flex; align-items:center; width:100%; }
.lote-hdr { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 14px 4px 10px 14px; cursor: pointer; user-select: none; }
.lote-hdr:active { background:var(--bg); }

/* SwipeRow do cabeçalho do lote: remove o "cartão dentro do cartão",
   já que .production-card já fornece a borda/sombra externas */
:deep(.lote-swipe.swipe-wrap) {
  margin:0 !important; border:none !important; border-radius:0 !important;
  box-shadow:none !important; background:transparent !important;
}
.lote-dot { width: 11px; height: 11px; border-radius: 50%; flex-shrink: 0; margin-top: 1px; }
.dot-done      { background:var(--green); }
.dot-running   { background:var(--blue); animation:pulse-dot 1s infinite; }
.dot-scheduled { background:var(--gold-dark); }
.dot-pending   { background:var(--border2); }
@keyframes pulse-dot { 0%,100%{opacity:1} 50%{opacity:.3} }

.lote-info { flex:1; min-width:0; }
.lote-titulo { font-size: 1rem; font-weight: 800; color: var(--brown-dark); white-space: nowrap; }
.lote-meta { display: flex; align-items: center; gap: 6px; margin-top: 4px; flex-wrap: wrap; }
.lbadge { max-width: 100%; white-space: nowrap; font-size: .74rem; font-weight: 700; padding: 3px 9px; border-radius: var(--r-full); border: 1px solid transparent; display: inline-flex; align-items: center; gap: 4px; }
.lbadge-done      { background:var(--blue-bg); border-color:var(--blue-dim); color:var(--blue); }
.lbadge-running   { background:var(--blue-bg); border-color:var(--blue-dim); color:var(--blue); }
.lbadge-paused    { background:var(--gold-bg); border-color:var(--gold); color:var(--gold-dark); }
.lbadge-tempo     { font-family:var(--mono); font-weight:800; font-variant-numeric:tabular-nums; white-space:nowrap; letter-spacing:-.01em; }
.lbadge-scheduled { background:var(--gold-bg); border-color:var(--gold); color:var(--gold-dark); }
.lbadge-warning   { background:var(--orange-bg); border-color:var(--orange); color:var(--orange); cursor:help; }
.lbadge-est       { background:var(--cream); border-color:var(--border); color:var(--muted); }
.lbadge-sep       { color:var(--border2); font-size:.7rem; }
.lbadge-info { font-size: .78rem; color: var(--muted); font-weight: 600; }

/* Ações do lote (fixas, fora do swipe: timer precisa de acesso imediato) */
.lote-acts { display: flex; align-items: center; gap: 4px; flex-shrink: 0; padding-right: 10px; }
.lote-act-btn { width: 38px; height: 38px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); color: var(--muted); font-size: .9rem; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: all var(--t); }
.lote-act-btn:active { transform:scale(.9); }
.act-play  { background:var(--green-bg); color:var(--green); border-color:var(--green-dim); }
.act-pause { background:var(--blue-bg); color:var(--blue); border-color:var(--blue-dim); }
.act-stop  { background:var(--orange-bg); color:var(--orange); border-color:var(--orange-dim); }
.act-retomar { background:var(--gold-bg); color:var(--gold-dark); border-color:var(--gold); }
.act-cancelar { background:var(--red-bg, #FCEBEB); color:var(--red, #A32D2D); border-color:var(--red, #A32D2D); }
.act-pesar { background:var(--brown-bg, #F1E7DD); color:var(--brown-dark); border-color:var(--border); }

.card-locked { opacity: 0.8; border-style: dashed; }

/* Tabela de detalhamento de custo — alinhada ao padrão visual do app (cartão, cabeçalho creme) */
.tabela-wrap {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  overflow: hidden;
  background: var(--surface);
}
.tabela { width: 100%; border-collapse: collapse; font-size: .82rem; }
.tabela th {
  background: var(--cream);
  color: var(--brown-dark);
  font-size: .66rem; font-weight: 800; text-transform: uppercase; letter-spacing: .4px;
  padding: 10px 10px; text-align: left; border-bottom: 1px solid var(--border);
}
.tabela td {
  padding: 10px; color: var(--text); border-bottom: 1px solid var(--border); vertical-align: middle;
}
.tabela tbody tr:last-child td { border-bottom: none; }
.tabela .cen { text-align: center; }
.tabela .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tabela tr.total td {
  font-weight: 800; color: var(--brown-dark); background: var(--gold-bg); border-bottom: none;
}
.tabela tr.total:first-of-type td { border-top: 1px solid var(--border2); }

.insumo-tipo-ico { color:var(--gold-dark); font-size:.78em; }
.fade-enter-active, .fade-leave-active { transition: opacity .2s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }


/* Itens do lote */
.lote-body { border-top:1px solid var(--border); background:var(--bg); }
.item-linha { display: flex; align-items: center; gap: 10px; padding: 12px 14px; }
.lote-body > .item-linha { border-bottom:1px solid var(--border); }
.lote-body > .item-linha:last-child { border-bottom:none; }
.item-icon { width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: .88rem; }
.ic-gold { background:var(--gold-bg); color:var(--gold-dark); }
.ic-blue { background:var(--blue-bg); color:var(--blue); }
.item-info { flex:1; min-width:0; display:flex; flex-direction:column; gap:2px; }
.item-nome { font-size: .92rem; font-weight: 700; color: var(--brown-dark); }
.item-qtd { font-size: .95rem; font-weight: 800; font-family: var(--mono); color: var(--brown); flex-shrink: 0; padding-right: 14px; }
.item-qtd small { font-size: .74rem; font-weight: 600; }
.item-edit-inline { display:flex; align-items:center; gap:4px; flex-shrink:0; padding-right:14px; }
.item-qty-input { width: 64px; padding: 8px 6px; border-radius: var(--r-sm); border: 1.5px solid var(--blue); font-size: .95rem; font-weight: 800; font-family: var(--mono); text-align: center; background: var(--surface); }
.item-edit-ok { width: 40px; height: 40px; border-radius: var(--r-sm); background: var(--green); color: #fff; border: none; font-size: .9rem; display: flex; align-items: center; justify-content: center; cursor: pointer; }

/* SwipeRow do item: mesmo raciocínio do cabeçalho, sem cartão duplicado */
:deep(.item-swipe.swipe-wrap) {
  margin:0 !important; border:none !important; border-radius:0 !important; box-shadow:none !important; background:transparent !important;
}
/* Divisória na largura total da linha (swipe-content), não no item-linha,
   que fica comprimido pelo indicador de swipe e deixaria a linha cortada */
:deep(.item-swipe .swipe-content) { border-bottom:1px solid var(--border); }
:deep(.item-swipe:last-child .swipe-content) { border-bottom:none; }

/* Tela fullscreen adicionar ao lote */
.add-lote-screen {
  position: fixed; inset: 0; z-index: var(--z-overlay);
  background: var(--bg); display: flex; flex-direction: column;
}
.add-lote-screen .view-header {
  height: 56px; background: var(--brown-dark);
  display: flex; align-items: center; padding: 0 8px; flex-shrink: 0;
}
.add-lote-screen .view-header .view-back-btn,
.add-lote-screen .view-header .view-action-btn {
  width: 40px; height: 40px; border-radius: var(--r-md);
  background: transparent; border: none; color: #fff;
  font-size: 1rem; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.add-lote-screen .view-header .view-title {
  flex: 1; font-size: .95rem; font-weight: 800; color: #fff;
  display: flex; align-items: center; gap: 8px; padding: 0 4px;
}
.add-lote-screen .modal-filter-bar { flex-shrink: 0; }
.add-lote-screen .view-body { flex: 1; overflow-y: auto; padding-bottom: 40px; }

/* Edição de datas */
.duracao-pill {
  display:inline-flex; align-items:center; gap:6px; margin-top:8px;
  padding:5px 12px; background:var(--blue-bg); border:1px solid var(--blue-dim);
  border-radius:var(--r-full); font-size:.75rem; font-weight:700; color:var(--blue);
}

.row-cost { font-weight:700; color:var(--orange) }

/* ── Cabeçalho de pesagem ── */

.pesagem-stat          { font-size:.85rem; color:var(--muted) }
.pesagem-stat strong   { color:var(--brown); font-weight:800 }
.pesagem-stat.profit-highlight {
  margin-left: auto;
  background: var(--green-bg);
  padding: 4px 10px;
  border-radius: var(--r-md);
  border: 1px solid var(--green-dim);
  display: flex;
  align-items: center;
  gap: 5px;
}
.pesagem-stat.profit-highlight span { color: var(--green); font-size: 0.7rem; font-weight: 800; text-transform: uppercase; }
.pesagem-stat.profit-highlight strong { color: var(--green); font-size: 0.95rem; }

/* ── Card de preparo por receita ── */
.prep-card { background:var(--surface); border:1px solid var(--border); border-radius:var(--r-lg); overflow:hidden; margin-bottom:12px; box-shadow:var(--shadow-sm) }

.prep-card-head {
  width:100%; border:none; background:var(--surface); padding:16px 14px;
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  text-align:left; transition:background var(--t);
}
.prep-card-head:active { background:var(--gold-bg) }

.prep-card-summary { flex:1; min-width:0 }
.prep-card-summary .group-title { font-size:.92rem; font-weight:800; display:flex; align-items:center; gap:8px; flex-wrap:wrap }

.prep-badge { background:var(--cream); color:var(--brown-mid); border:1px solid var(--border); border-radius:var(--r-full); padding:4px 10px; font-size:.72rem; font-weight:700 }

.prep-meta  { display:flex; flex-wrap:wrap; gap:8px; margin-top:6px; font-size:.78rem; color:var(--muted); align-items:center }
.prep-chip  { background:var(--cream); color:var(--muted); border:1px solid var(--border); border-radius:var(--r-full); padding:5px 10px; font-size:.74rem; font-weight:700 }

.prep-chevron      { font-size:.88rem; color:var(--muted); transition:transform var(--t) }
.prep-chevron.open { transform:rotate(180deg) }

.prep-card-body { background:var(--cream); padding:12px 14px 16px; border-top:1px solid var(--border) }

.prep-ingredient-row          { padding:12px 0; border-bottom:1px solid var(--border) }
.prep-ingredient-row:last-child { border-bottom:none }
.prep-ingredient-main         { display:flex; align-items:center; justify-content:space-between; gap:16px }
.prep-ingredient-name         { font-size:.88rem; font-weight:700; color:var(--brown-dark); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex:1 }
.prep-ingredient-qty          { font-size:.88rem; font-weight:700; font-family:var(--mono); color:var(--brown) }

.prep-sublist { margin-top:8px; padding-left:16px; display:grid; gap:6px }
.prep-subitem { display:flex; justify-content:space-between; gap:10px; font-size:.82rem; color:var(--muted) }
.prep-subitem strong { color:var(--brown); font-family:var(--mono) }

/* ── Resumo global de insumos ── */
.global-summary { display:flex; flex-direction:column; gap:6px; padding:10px; background:var(--bg); border:1px solid var(--border); border-radius:var(--r-md); margin-top:4px }
.global-item    { display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:#fff; border-radius:var(--r-sm); border:1px solid var(--border) }
.global-item span   { font-size:.86rem; font-weight:700; color:var(--brown) }
.global-item strong { font-size:.95rem; font-weight:800; font-family:var(--mono); color:var(--gold-dark) }

/* ══════════════════════════════════════════════════════════════
   Produção › lotes (classes pd-*)
══════════════════════════════════════════════════════════════ */
/* Resumo do mês */
.pd-resumo { margin: 12px 12px 4px; padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 14px; }
.pd-resumo-topo { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.pd-resumo-titulo { margin: 0; font-size: 1rem; font-weight: 800; color: var(--brown-dark); }
.pd-resumo-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.pd-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: var(--r-full); background: var(--cream); color: var(--brown-mid); font-size: .76rem; font-weight: 700; white-space: nowrap; }
.pd-chip i { font-size: .7rem; color: var(--gold-dark); }
.pd-resumo-duo { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pd-resumo-item { display: flex; flex-direction: column; gap: 3px; padding: 12px; background: var(--bg); border-radius: 14px; min-width: 0; }
.pd-resumo-item span { font-size: .8rem; font-weight: 700; color: var(--muted); }
.pd-resumo-item strong { font-family: var(--mono); font-size: 1.05rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pd-resumo-lucro { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 16px; }
.pd-resumo-lucro--ok { background: var(--green-bg); color: var(--green); }
.pd-resumo-lucro--neg { background: var(--red-bg); color: var(--red); }
.pd-resumo-lucro > div { display: flex; flex-direction: column; }
.pd-resumo-lucro-lbl { font-size: .9rem; font-weight: 800; }
.pd-resumo-lucro small { font-size: .76rem; font-weight: 600; opacity: .85; }
.pd-resumo-lucro strong { flex-shrink: 0; white-space: nowrap; font-family: var(--mono); font-size: 1.3rem; font-weight: 800; font-variant-numeric: tabular-nums; }

/* Insumos usados no período */
.pd-insumos { margin: 12px 12px 4px; background: var(--surface); border: 1px solid var(--border); border-radius: 20px; box-shadow: var(--shadow-sm); overflow: hidden; }
.pd-insumos-head { width: 100%; display: grid; grid-template-columns: 1fr auto; grid-template-areas: "tit seta" "sub seta"; align-items: center; column-gap: 12px; row-gap: 2px; padding: 14px 16px; background: none; border: 0; text-align: left; cursor: pointer; color: inherit; font: inherit; }
.pd-insumos-tit { grid-area: tit; font-size: 1rem; font-weight: 800; color: var(--brown-dark); display: inline-flex; align-items: center; gap: 8px; }
.pd-insumos-tit i { font-size: .85rem; color: var(--gold-dark); }
.pd-insumos-sub { grid-area: sub; font-size: .78rem; font-weight: 600; color: var(--muted); }
.pd-insumos-seta { grid-area: seta; color: var(--muted); font-size: .8rem; }
.pd-insumos-corpo { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.pd-insumos-check { display: inline-flex; align-items: center; gap: 8px; font-size: .85rem; font-weight: 700; color: var(--brown-mid); cursor: pointer; }
.pd-insumos-check input { width: 18px; height: 18px; accent-color: var(--brown-mid); }
.pd-insumos-datas { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pd-insumos-datas label { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.pd-insumos-datas label span { font-size: .78rem; font-weight: 700; color: var(--muted); }
.pd-insumos-busca { margin: 0; }
.pd-insumos-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; max-height: 420px; overflow-y: auto; border: 1px solid var(--border); border-radius: 14px; }
.pd-insumos-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; }
.pd-insumos-item + .pd-insumos-item { border-top: 1px solid var(--border); }
.pd-insumos-nome { font-size: .9rem; font-weight: 700; color: var(--brown-dark); min-width: 0; overflow-wrap: anywhere; }
.pd-insumos-qtd { display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; }
.pd-insumos-qtd strong { font-family: var(--mono); font-size: .95rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; white-space: nowrap; }
.pd-insumos-qtd small { font-size: .72rem; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
.pd-insumos-vazio { margin: 0; padding: 14px 4px; text-align: center; font-size: .85rem; font-weight: 600; color: var(--muted); }
.pd-insumos-nota { margin: 0; font-size: .74rem; line-height: 1.4; color: var(--muted); }

/* Números do lote no celular (no computador já existem as colunas) */
.pd-lote-nums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 0 14px 12px; cursor: pointer; }
.pd-lote-nums span { display: flex; flex-direction: column; gap: 1px; padding: 7px 8px; background: var(--cream); border-radius: 10px; min-width: 0; }
.pd-lote-nums small { font-size: .7rem; font-weight: 700; color: var(--muted); }
.pd-lote-nums b { font-family: var(--mono); font-size: .8rem; font-weight: 800; color: var(--brown-dark); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pd-lote-nums b.c-red { color: var(--red); }
.pd-lote-nums b.c-green { color: var(--green); }
html.is-desktop .pd-lote-nums { display: none; }
@media (max-width: 340px) { .pd-lote-nums b { font-size: .74rem; } }
.lote-act-btn:focus-visible, .cal-nav:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }
</style>