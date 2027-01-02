<template>
<Teleport to="body">
  <component :is="telaCheia ? TelaPedidos : BaseModal" title="Pedidos" @close="emit('fechar')">
    <template #acao>
      <button v-if="publicandoNoServidor" class="cp-pedidos-sync" :class="{ 'cp-girando': buscandoPedidosSite }" title="Buscar pedidos do site" aria-label="Buscar pedidos do site" :disabled="buscandoPedidosSite" @click="buscarPedidosDoSiteAgora(true)">
        <i class="fas fa-rotate"></i>
      </button>
    </template>
    <div class="cp-pedidos-corpo cp-pedidos-corpo--lista">
      <!-- KPI, abas, busca e filtros só existem com pelo menos 1 pedido:
           zerados, ocupavam metade da tela sobre o nada. -->
      <div v-if="pedidosSalvos.length" class="vc-topo">
        <!-- Números do momento (mesmo bloco da consulta de vendas e das Cobranças) -->
        <div class="vc-kpis">
          <div class="vc-kpi vc-kpi--main">
            <div class="vc-kpi-topo">
              <div>
                <div class="vc-kpi-rot">A entregar</div>
                <div class="vc-kpi-val">{{ R$(kpiPedidos.total) }}</div>
              </div>
              <div class="vc-kpi-pilulas">
                <span class="vc-kpi-pilula"><i class="fas fa-clipboard-list"></i><b>{{ kpiPedidos.qtd }}</b> {{ kpiPedidos.qtd === 1 ? 'pedido' : 'pedidos' }}</span>
                <span v-if="kpiPedidos.qtdPrePedidos > 0" class="vc-kpi-pilula"><i class="fas fa-hourglass-half"></i><b>{{ kpiPedidos.qtdPrePedidos }}</b> {{ kpiPedidos.qtdPrePedidos === 1 ? 'pré-pedido' : 'pré-pedidos' }} pra confirmar</span>
                <span v-if="kpiPedidos.qtdSemData > 0" class="vc-kpi-pilula"><i class="fas fa-calendar-xmark"></i><b>{{ kpiPedidos.qtdSemData }}</b> sem data</span>
              </div>
            </div>
            <div v-if="kpiPedidos.qtdAtrasados || kpiPedidos.qtdHoje" class="vc-kpi-sub">
              <div class="vc-kpi-sub-item vc-kpi-sub-item--vencido" :class="{ ativo: kpiPedidos.qtdAtrasados > 0 }">
                <div class="vc-kpi-sub-rot"><i class="fas fa-triangle-exclamation"></i> Atrasados</div>
                <div class="vc-kpi-sub-linha">
                  <b>{{ R$(kpiPedidos.totalAtrasados) }}</b>
                  <small>{{ kpiPedidos.qtdAtrasados }} {{ kpiPedidos.qtdAtrasados === 1 ? 'pedido' : 'pedidos' }}</small>
                </div>
              </div>
              <div class="vc-kpi-sub-item vc-kpi-sub-item--hoje" :class="{ ativo: kpiPedidos.qtdHoje > 0 }">
                <div class="vc-kpi-sub-rot"><i class="fas fa-calendar-day"></i> Para hoje</div>
                <div class="vc-kpi-sub-linha">
                  <b>{{ R$(kpiPedidos.totalHoje) }}</b>
                  <small>{{ kpiPedidos.qtdHoje }} {{ kpiPedidos.qtdHoje === 1 ? 'pedido' : 'pedidos' }}</small>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="ped-abas" role="tablist" aria-label="Pedidos">
          <button v-for="a in abasPedidos" :key="a.id" type="button" role="tab" :aria-selected="abaPedidos === a.id"
            class="ped-aba" :class="{ 'ped-aba--ativa': abaPedidos === a.id }" @click="abaPedidos = a.id">
            {{ a.nome }}<span v-if="a.id === 'abertos'" class="ped-aba-n"> ({{ kpiPedidos.qtd }})</span>
          </button>
        </div>

        <div class="vc-barra">
          <label class="vc-busca">
            <i class="fas fa-magnifying-glass"></i>
            <input v-model="buscaPedidos" type="search" placeholder="Buscar cliente, item ou nº..." aria-label="Buscar por cliente, item ou número do pedido" autocomplete="off">
            <button v-if="buscaPedidos" type="button" class="vc-busca-x" aria-label="Limpar busca" @click="buscaPedidos = ''"><i class="fas fa-xmark"></i></button>
          </label>
          <button
            type="button" class="vc-filtro-btn" :class="{ aberto: filtrosPedidosAbertos, ativo: filtroPedidosAtivo }"
            :aria-expanded="filtrosPedidosAbertos" aria-controls="vc-filtros-pedidos"
            :aria-label="filtroPedidosAtivo ? 'Filtros (um filtro ativo)' : 'Filtros'" @click="filtrosPedidosAbertos = !filtrosPedidosAbertos"
          >
            <i class="fas fa-sliders"></i>
            <span v-if="filtroPedidosAtivo" class="ped-filtro-badge" aria-hidden="true">1</span>
          </button>
        </div>

        <div id="vc-filtros-pedidos" class="vc-painel" :class="{ aberto: filtrosPedidosAbertos }" :aria-hidden="!filtrosPedidosAbertos">
          <div class="vc-painel-inner">
            <div class="vc-painel-card">
              <div class="vc-painel-rot">{{ abaPedidos === 'historico' ? 'Mostrar pedidos' : 'Mostrar a entregar' }}</div>
              <div class="vc-seg" role="radiogroup">
                <button
                  v-for="f in filtrosListaPedidos" :key="f.id" type="button" role="radio" class="vc-seg-btn"
                  :aria-checked="filtroPedidosSel === f.id" :class="{ sel: filtroPedidosSel === f.id }"
                  :tabindex="filtrosPedidosAbertos ? 0 : -1" @click="escolherFiltroPedidos(f.id)"
                >
                  <span class="vc-seg-nome">{{ f.nome }}</span>
                  <span class="vc-seg-n">{{ f.n }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <button v-if="filtroPedidosAtivo && !filtrosPedidosAbertos" type="button" class="vc-filtro-ativo" @click="escolherFiltroPedidos('todos')">
          <i class="fas fa-filter"></i> {{ rotuloFiltroPedidos }} <i class="fas fa-xmark vc-filtro-ativo-x"></i>
        </button>
      </div>

      <EstadoVazio v-if="!pedidosSalvos.length" variante="simples" class="cp-pedidos-vazio"
        icone="fas fa-clipboard-list" titulo="Nenhum pedido ainda." :texto="textoVazioPedidos">
        <button v-if="semReceita && telaCheia" type="button" class="btn btn-primary" @click="emit('cadastrar-receita')">
          <i class="fas fa-plus" aria-hidden="true"></i> Cadastrar receita
        </button>
        <button v-else-if="semReceita" type="button" class="btn btn-primary" @click="emit('pedir-admin')">
          <i class="fas fa-copy" aria-hidden="true"></i> Copiar aviso para o Admin
        </button>
        <button v-else type="button" class="btn btn-primary" @click="emit('novo-pedido')">
          <i class="fas fa-plus" aria-hidden="true"></i> Novo pedido
        </button>
      </EstadoVazio>

      <template v-else>
        <div v-if="pedidosFiltrados.length" class="vc-lista ped-lista">
          <PedidoCard v-for="p in pedidosFiltrados" :key="p.uuid" :info="infoCardPedido(p)" @abrir="abrirPedidoDetalhe(p)" />
        </div>
        <div v-else class="vc-vazio">Nenhum pedido encontrado.</div>
        <p v-if="pedidosFiltrados.length && pedidosOrdenados.length > LIMITE_PEDIDOS && !buscaPedidos.trim()" class="vc-mais">Mostrando os {{ LIMITE_PEDIDOS }} mais recentes. Use a busca para achar os antigos.</p>
      </template>
    </div>

    <button v-if="pedidosSalvos.length" type="button" class="ped-fab" title="Novo pedido" aria-label="Novo pedido" @click="emit('novo-pedido')"><i class="fas fa-plus"></i></button>
  </component>

    <!-- Folha de detalhes do pedido (as ações ficam aqui, não na lista) -->
    <div v-if="pedidoDetalhe" class="vc-ov cp-ov-acima" @click.self="fecharPedidoDetalhe">
      <div class="vc-folha" role="dialog" aria-modal="true">
        <div class="vc-folha-topo">
          <div class="vc-folha-titulo">Pedido<template v-if="pedidoDetalhe.codigo"> nº {{ pedidoDetalhe.codigo }}</template></div>
          <button class="vc-folha-x" aria-label="Fechar" @click="fecharPedidoDetalhe"><i class="fas fa-xmark"></i></button>
        </div>

        <div class="vc-folha-corpo pd-corpo">
          <!-- Quem / situação -->
          <div class="pd-hero">
            <span class="vc-av pd-hero-av" :class="{ 'vc-av--pago': pedidoDetalhe.status === 'entregue', 'pd-av--atraso': pedidoAtrasado(pedidoDetalhe), 'pd-av--cancelado': pedidoDetalhe.status === 'cancelado' }">
              <i :class="pedidoDetalhe.status === 'entregue' ? 'fas fa-check' : pedidoDetalhe.status === 'cancelado' ? 'fas fa-ban' : canalDoPedido(pedidoDetalhe) === 'whatsapp' ? 'fab fa-whatsapp' : pedidoDetalhe.origem === 'site' ? 'fas fa-globe' : 'fas fa-store'"></i>
            </span>
            <div class="pd-hero-txt">
              <b>{{ nomePedido(pedidoDetalhe) }}</b>
              <span>{{ rotuloOrigemPedido(pedidoDetalhe) }}</span>
            </div>
            <span class="pd-chip pd-chip--grande" :class="'is-' + (pedidoAtrasado(pedidoDetalhe) ? 'atrasado' : pedidoDetalhe.status)">{{ rotuloStatusPedido(pedidoDetalhe) }}</span>
          </div>

          <PagamentoPedido
            :key="'pg-' + pedidoDetalhe.uuid"
            :pedido="pedidoDetalhe" :fiado="fiadosPorPedido[pedidoDetalhe.uuid] || null"
            :nome="nomePedido(pedidoDetalhe)" :telefone="telefoneDoCliente(pedidoDetalhe) || ''"
            @receber="v => salvarRecebidoComAviso(pedidoDetalhe, v)" @mudou="sincronizarDepois(true)"
          />

          <!-- Contato -->
          <div v-if="telefoneDoCliente(pedidoDetalhe)" class="pd-card pd-contato">
            <div class="pd-contato-info">
              <small>WhatsApp</small>
              <b>{{ telefoneBonito(telefoneDoCliente(pedidoDetalhe)) }}</b>
            </div>
            <a class="pd-zap" :href="linkWhatsAppCliente(pedidoDetalhe)" target="_blank" rel="noopener"><i class="fab fa-whatsapp"></i> Conversar</a>
          </div>

          <!-- Datas (registro do pedido, do combinado e da entrega) -->
          <div class="pd-card">
            <div class="pd-card-tit"><i class="fas fa-clock-rotate-left"></i> Datas</div>
            <div class="pd-linha"><span>Pedido feito</span><b>{{ formatarDataPedido(pedidoDetalhe.criadoEm) }}</b></div>
            <div class="pd-linha">
              <span>Combinado para</span>
              <b v-if="pedidoDetalhe.agendadoPara">{{ formatarDataAgendada(pedidoDetalhe.agendadoPara) }}<template v-if="pedidoDetalhe.horaAgendada"> às {{ pedidoDetalhe.horaAgendada }}</template></b>
              <b v-else class="pd-vazio">Sem data combinada</b>
            </div>
            <div v-if="pedidoDetalhe.status === 'entregue'" class="pd-linha pd-linha--destaque">
              <span>{{ isEntrega(pedidoDetalhe) ? 'Entregue em' : 'Retirado em' }}</span>
              <b v-if="pedidoDetalhe.entregueEm" class="pd-verde">{{ formatarDataHoraISO(pedidoDetalhe.entregueEm) }}</b>
              <b v-else class="pd-vazio">Data não registrada</b>
            </div>
            <div v-if="pedidoDetalhe.status === 'entregue' && prazoEntrega(pedidoDetalhe)" class="pd-linha">
              <span>Prazo</span>
              <span class="pd-prazo" :class="prazoEntrega(pedidoDetalhe).cls">{{ prazoEntrega(pedidoDetalhe).txt }}</span>
            </div>
            <div v-if="pedidoDetalhe.status === 'cancelado' && pedidoDetalhe.canceladoEm" class="pd-linha">
              <span>Cancelado em</span><b>{{ formatarDataHoraISO(pedidoDetalhe.canceladoEm) }}</b>
            </div>
            <div v-if="pedidoDetalhe.status === 'cancelado' && rotuloMotivoCancelamento(pedidoDetalhe)" class="pd-linha">
              <span>Motivo</span><b>{{ rotuloMotivoCancelamento(pedidoDetalhe) }}</b>
            </div>
            <div v-if="pedidoDetalhe.confirmadoEm" class="pd-linha">
              <span>Confirmado em</span><b>{{ formatarDataHoraISO(pedidoDetalhe.confirmadoEm) }}</b>
            </div>
          </div>

          <!-- Entrega: só com endereço (retirada sem conteúdo não vira cartão vazio) -->
          <div v-if="isEntrega(pedidoDetalhe) && pedidoDetalhe.endereco" class="pd-card">
            <div class="pd-card-tit"><i class="fas" :class="isEntrega(pedidoDetalhe) ? 'fa-motorcycle' : 'fa-bag-shopping'"></i> {{ isEntrega(pedidoDetalhe) ? 'Entrega' : 'Retirada' }}</div>
            <div class="pd-bloco">
              <small>Endereço</small>
              <span>{{ pedidoDetalhe.endereco }}</span>
            </div>
          </div>

          <!-- Itens -->
          <div class="pd-card">
            <div class="pd-card-tit"><i class="fas fa-basket-shopping"></i> Itens <em>{{ qtdTotalItens(pedidoDetalhe) }}</em></div>
            <div v-for="(item, idx) in pedidoDetalhe.itens" :key="item.nome + idx" class="pd-item">
              <span class="pd-item-qtd">{{ item.qtd }}×</span>
              <span class="pd-item-nome">
                {{ nomeExibicaoItemPedido(item) }}
                <small v-if="precoUnitItem(item) !== null">{{ R$(precoUnitItem(item)) }} cada</small>
                <small v-if="detalheKit(item, idx)" class="pd-item-kit">Trufas {{ R$(detalheKit(item, idx).trufasPorKit) }} + adicional {{ R$(detalheKit(item, idx).adicionalPorKit) }} por kit</small>
                <small v-if="prontasDoItem(item)" class="pd-item-pronta"><i class="fas fa-box-open"></i> {{ prontasDoItem(item) }} já {{ prontasDoItem(item) === 1 ? 'pronta' : 'prontas' }}, fora da produção</small>
                <span v-if="componentesKitPedido(item).length" class="pd-item-subitens">
                  <span v-for="(sub, subIdx) in componentesKitPedido(item)" :key="sub.nome + subIdx"><b>{{ sub.qtd }}×</b> {{ sub.nome }}<em v-if="prontasDoComponente(item, subIdx, sub.qtd)" class="pd-item-pronta"> · {{ prontasDoComponente(item, subIdx, sub.qtd) }} já prontas</em></span>
                </span>
              </span>
              <b class="pd-item-val">{{ R$(subtotalItem(item)) }}</b>
            </div>
          </div>

          <!-- Observação -->
          <div v-if="pedidoDetalhe.obs" class="pd-card">
            <div class="pd-card-tit"><i class="fas fa-comment"></i> Observação</div>
            <div class="pd-obs">{{ pedidoDetalhe.obs }}</div>
          </div>

          <!-- Valores -->
          <div class="pd-card pd-totais">
            <div class="pd-card-tit"><i class="fas fa-receipt"></i> Valores</div>
            <div class="pd-linha"><span>Itens</span><b>{{ R$(subtotalPedido(pedidoDetalhe)) }}</b></div>
            <div class="pd-linha"><span>Taxa de entrega</span><b>{{ R$(pedidoDetalhe.entregaValor) }}</b></div>
            <div class="pd-linha pd-linha--total"><span>Total</span><b>{{ R$(pedidoDetalhe.total) }}</b></div>
            <div v-if="pedidoDetalhe.valorPix" class="pd-linha"><span>{{ pedidoDetalhe.cobrarSinal ? 'Sinal pedido no site (Pix)' : 'Pix pedido no site' }}</span><b>{{ R$(pedidoDetalhe.valorPix) }}</b></div>
          </div>


          <!-- Formação de custos: detalhe pra quem vende (Bete) e pro Admin -->
          <div v-if="formacaoCustos" class="pd-card pd-custos">
            <button type="button" class="pd-prod-cab" :aria-expanded="custosAbertos" @click="custosAbertos = !custosAbertos">
              <i class="fas fa-calculator"></i> <span>Formação de custos</span>
              <em>custo {{ R$(formacaoCustos.custoTotal) }}{{ formacaoCustos.parcial ? ' (parcial)' : '' }} · margem {{ formacaoCustos.margemPct.toFixed(0) }}%{{ formacaoCustos.parcial ? '*' : '' }}</em>
              <i class="fas pd-prod-seta" :class="custosAbertos ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <div v-if="custosAbertos" class="pd-custos-corpo">
              <div v-for="(l, idx) in formacaoCustos.linhas" :key="l.nome + idx" class="pd-linha">
                <span>{{ l.qtd }}× {{ l.nome }}<small v-if="l.custoUnit !== null"> · custo {{ R$(l.custoUnit) }} cada</small><small v-else> · sem receita cadastrada</small></span>
                <b>{{ l.custo === null ? '—' : R$(l.custo) }}</b>
              </div>
              <template v-if="formacaoCustos.insumos.length">
                <button type="button" class="pd-custos-ver" :aria-expanded="insumosAbertos" @click="insumosAbertos = !insumosAbertos">
                  {{ insumosAbertos ? 'Esconder insumos consumidos' : 'Ver insumos e embalagens consumidos' }}
                  <i class="fas" :class="insumosAbertos ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
                </button>
                <template v-if="insumosAbertos">
                  <div v-for="i in formacaoCustos.insumos" :key="i.id" class="pd-linha pd-linha--insumo">
                    <span>{{ i.nome }}<small> · {{ fmtQtdCusto(i.total) }} {{ i.unidade }}</small></span>
                    <b>{{ R$(i.custo) }}</b>
                  </div>
                </template>
              </template>
              <div v-if="formacaoCustos.maoDeObra > 0.005" class="pd-linha"><span>Mão de obra</span><b>{{ R$(formacaoCustos.maoDeObra) }}</b></div>
              <div v-if="formacaoCustos.outros > 0.005" class="pd-linha"><span>Sub-receitas e outros custos</span><b>{{ R$(formacaoCustos.outros) }}</b></div>
              <div class="pd-linha pd-linha--total"><span>Custo total da encomenda{{ formacaoCustos.parcial ? ' (parcial)' : '' }}</span><b>{{ R$(formacaoCustos.custoTotal) }}</b></div>
              <div class="pd-linha"><span>Lucro bruto</span><b class="pd-verde">{{ R$(formacaoCustos.lucro) }} · {{ formacaoCustos.margemPct.toFixed(0) }}%</b></div>
              <p class="pd-vazio pd-prod-nota">{{ formacaoCustos.doSnapshot ? 'Custos gravados na venda (não mudam com reajuste de insumo ou preço).' : 'Custos calculados com os preços atuais dos insumos e das receitas.' }} A taxa de entrega não entra na margem.<template v-if="formacaoCustos.parcial"> Custo parcial: falta receita, caixa ou extra de algum item.</template></p>
            </div>
          </div>

          <!-- Entrega junto: acréscimos do mesmo cliente saem numa entrega só -->
          <div v-if="!ehPrePedido(pedidoDetalhe) && (grupoDetalhe.length > 1 || candidatosJuntar.length)" class="pd-card pd-junto">
            <div class="pd-card-tit"><i class="fas fa-link"></i> Entrega junto</div>
            <template v-if="grupoDetalhe.length > 1">
              <div v-for="m in grupoDetalhe" :key="m.uuid" class="pd-linha">
                <span>{{ m.uuid === raizDoGrupo(m) ? 'Pedido principal' : 'Acréscimo' }}<template v-if="m.codigo"> nº {{ m.codigo }}</template> · {{ rotuloStatusPedido(m) }}<small v-if="m.uuid === pedidoDetalhe.uuid"> (este)</small></span>
                <b>{{ R$(m.total) }}</b>
              </div>
              <div class="pd-linha pd-linha--total"><span>Total da entrega</span><b>{{ R$(soma(grupoDetalhe)) }}</b></div>
              <p class="pd-vazio pd-prod-nota">Uma só entrega: a taxa vale uma vez, a data e a hora andam juntas e "entregue" fecha todos.</p>
              <button type="button" class="cp-acao" @click="desfazerEntregaJunta(pedidoDetalhe)"><i class="fas fa-link-slash"></i> Desfazer entrega conjunta</button>
            </template>
            <template v-else>
              <p class="pd-vazio pd-prod-nota">Esse cliente tem outro pedido em aberto. Quer entregar tudo junto?</p>
              <button v-for="c in candidatosJuntar" :key="c.uuid" type="button" class="cp-acao" @click="juntarEntrega(pedidoDetalhe, c)"><i class="fas fa-link"></i> Juntar com {{ resumoCandidato(c) }}</button>
            </template>
          </div>

          <!-- Editor: cancelar com motivo opcional (chip rápido e/ou texto) -->
          <div v-if="cancelandoPedido === pedidoDetalhe.uuid" id="pd-editor-pedido" class="pd-card pd-editor">
            <div class="pd-card-tit"><i class="fas fa-ban"></i> Cancelar {{ ehPrePedido(pedidoDetalhe) ? 'pré-pedido' : 'pedido' }}</div>
            <p class="pd-vazio pd-prod-nota">Fica no histórico{{ canalDoPedido(pedidoDetalhe) ? ' como pedido pelo ' + (canalDoPedido(pedidoDetalhe) === 'whatsapp' ? 'WhatsApp' : 'sistema') + ' que não foi pra frente' : '' }}. Motivo é opcional — só pra você enxergar o padrão depois.</p>
            <div class="pd-motivos" role="radiogroup" aria-label="Motivo do cancelamento (opcional)">
              <button v-for="m in MOTIVOS_CANCELAMENTO" :key="m.id" type="button" role="radio" class="pd-motivo-chip"
                :aria-checked="motivoCancelamentoSel === m.id" :class="{ sel: motivoCancelamentoSel === m.id }"
                @click="motivoCancelamentoSel = motivoCancelamentoSel === m.id ? '' : m.id">{{ m.rotulo }}</button>
            </div>
            <label class="pd-motivo-texto"><span>Detalhe (opcional)</span>
              <input type="text" maxlength="200" v-model="motivoCancelamentoTexto" placeholder="Ex.: achou caro, queria pra hoje...">
            </label>
          </div>

          <!-- Editor: combinar data -->
          <!-- Produção: véspera (ou o próprio dia, se a entrega é hoje), somando todos os pedidos do mesmo dia -->
          <div v-if="pedidoEmAberto(pedidoDetalhe) && !ehPrePedido(pedidoDetalhe)" class="pd-card">
            <button type="button" class="pd-prod-cab" :aria-expanded="producaoAberta" @click="producaoAberta = !producaoAberta">
              <i class="fas fa-fire-burner"></i> <span>Produção</span>
              <em>{{ resumoProducao }}</em>
              <i class="fas pd-prod-seta" :class="producaoAberta ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <div v-if="producaoAberta" class="pd-prod-corpo">
              <div v-if="pedidoDetalhe.status !== 'pronto' && trufasDoPedido.length" class="pd-prontas">
                <div class="pd-prontas-tit"><i class="fas fa-box-open"></i> Trufas que já tenho prontas <small>(some o pedido todo por sabor)</small></div>
                <div v-for="t in trufasDoPedido" :key="t.chave" class="pd-pronta-linha">
                  <span>{{ t.nome }}<small>{{ t.detalhe }}</small></span>
                  <Stepper :model-value="t.pronta" variante="compacto" :min="0" :max="t.max" rotulo="uma"
                    @change="(novo, { delta }) => ajustarProntas(t, delta)">
                    <template #menos><i class="fas fa-minus"></i></template>
                    <template #mais><i class="fas fa-plus"></i></template>
                  </Stepper>
                </div>
                <p v-if="trufasDoPedido.some(t => t.pronta)" class="pd-aviso-prontas"><i class="fas fa-triangle-exclamation"></i> As trufas marcadas aqui (inclusive as de dentro dos kits) ficam registradas no pedido, mas não entram na produção nem na pesagem. Confira se elas estão mesmo prontas.</p>
              </div>
              <p v-if="pedidoDetalhe.status === 'pronto'" class="pd-pronto-nota"><i class="fas fa-circle-check"></i> Produção deste pedido já feita. Mudar a data da entrega não cria nova produção.</p>
              <p v-else-if="!planoDoDia" class="pd-vazio">Agende a data do pedido pra ver o que produzir.</p>
              <template v-else>
                <div class="pd-linha"><span>Produzir em</span><b>{{ formatarDataAgendada(planoDoDia.dia) }}</b></div>
                <p class="pd-vazio pd-prod-nota">Você pode produzir a mais, nunca menos que o pedido; sem mexer, o sistema fecha a forma inteira. {{ planoDoDia.pedidos === 1 ? 'Só este pedido.' : 'Soma dos ' + planoDoDia.pedidos + ' pedidos desse dia.' }}</p>
                <div v-for="l in planoDoDia.linhas" :key="l.uuid" class="pd-linha pd-prod-linha">
                  <span>{{ l.nome }}<small>pedido {{ l.pedido }}<template v-if="l.sobra > 0">, sobra {{ l.sobra }}</template><template v-else-if="l.sobra < 0">, <strong class="pd-falta">faltam {{ -l.sobra }}</strong></template><template v-if="l.formas"> · {{ l.formas }} {{ l.formas === 1 ? 'forma' : 'formas' }}</template></small></span>
                  <!-- max bem alto: produzir a mais não tinha teto; o mínimo
                       trava o − e digitar abaixo avisa e crava no mínimo -->
                  <Stepper :model-value="l.produzir" variante="compacto" editavel="inteiro"
                    :min="l.minimo" :max="999999999" :rotulo="'Quantas ' + l.nome + ' produzir'"
                    @change="novo => definirProduzir(l, novo)"
                    @invalido="({ texto }) => produzirInvalido(l, texto)">
                    <template #menos><i class="fas fa-minus"></i></template>
                    <template #mais><i class="fas fa-plus"></i></template>
                  </Stepper>
                  <button v-if="l.manual" type="button" class="pd-auto-btn" @click="definirProduzir(l, l.automatico)">voltar ao automático ({{ l.automatico }})</button>
                </div>
                <p v-if="planoDoDia.semReceita.length" class="pd-vazio pd-prod-nota">Sem receita encontrada: {{ planoDoDia.semReceita.join(', ') }}</p>
                <div v-if="pedidoDetalhe.status !== 'pronto'" class="pd-prod-acoes">
                  <button type="button" class="cp-acao cp-acao--principal" @click="atualizarProducaoDoPedido"><i class="fas fa-fire-burner"></i> Atualizar produção</button>
                  <button type="button" class="cp-acao" aria-label="Colocar no calendário" @click="agendarProducao"><i class="fas fa-calendar-plus"></i> Calendário</button>
                </div>
              </template>
            </div>
          </div>

          <!-- Editores: os botões de confirmar/cancelar ficam no rodapé fixo da folha -->
          <div v-if="pedidoAgendando === pedidoDetalhe.uuid" id="pd-editor-pedido" class="pd-card pd-editor">
            <div class="pd-card-tit"><i class="fas fa-calendar-days"></i> Combinar com o cliente</div>
            <div class="pd-editor-campos">
              <label><span>Data</span><input type="date" class="cp-pedido-agenda-input" v-model="dataAgendamentoEdicao"></label>
              <label><span>Hora <em>(opcional)</em></span><input type="time" class="cp-pedido-agenda-input" v-model="horaAgendamentoEdicao"></label>
            </div>
          </div>

          <!-- Editor: registrar data da entrega -->
          <div v-else-if="entregaEditando === pedidoDetalhe.uuid" id="pd-editor-pedido" class="pd-card pd-editor">
            <div class="pd-card-tit"><i class="fas fa-circle-check"></i> {{ isEntrega(pedidoDetalhe) ? 'Quando foi entregue?' : 'Quando foi retirado?' }}</div>
            <div class="pd-editor-campos">
              <label><span>Data</span><input type="date" class="cp-pedido-agenda-input" v-model="dataEntregaEdicao" :max="hojeISO()"></label>
              <label><span>Hora</span><input type="time" class="cp-pedido-agenda-input" v-model="horaEntregaEdicao"></label>
            </div>
            <fieldset v-if="faltaNaEntrega(pedidoDetalhe) > 0 && pedidoEmAberto(pedidoDetalhe)" class="pd-receber">
              <legend>Falta receber {{ R$(faltaNaEntrega(pedidoDetalhe)) }}</legend>
              <label><input type="radio" value="recebi" v-model="pagamentoNaEntrega"> Recebi agora</label>
              <label><input type="radio" value="fiado" v-model="pagamentoNaEntrega"> Fiado</label>
              <label><input type="radio" value="depois" v-model="pagamentoNaEntrega"> Ainda vou receber</label>
              <!-- Fiado resolvido aqui mesmo, sem voltar ao topo da folha -->
              <template v-if="pagamentoNaEntrega === 'fiado'">
                <PagamentoPedido v-if="!fiadosPorPedido[pedidoDetalhe.uuid]"
                  :key="'pg-fiado-' + pedidoDetalhe.uuid" somente-fiado
                  :pedido="pedidoDetalhe" :fiado="null"
                  :nome="nomePedido(pedidoDetalhe)" :telefone="telefoneDoCliente(pedidoDetalhe) || ''"
                  @mudou="sincronizarDepois(true)" @voltar="pagamentoNaEntrega = ''"
                />
                <p v-else class="pd-vazio">Este pedido já está no fiado. O que ainda falta é do outro pedido da mesma entrega: escolha "Recebi agora" ou "Ainda vou receber" pra fechar.</p>
              </template>
            </fieldset>
          </div>

          <p v-else-if="pedidoDetalhe.status === 'pronto'" class="pd-pronto-nota">{{ notaPronto(pedidoDetalhe) }}</p>
          <EditarPedido v-if="editandoPedido" :pedido="pedidoDetalhe" :fiado="fiadosPorPedido[pedidoDetalhe.uuid] || null"
            @fechar="editandoPedido = false" @salvar="c => salvarEdicao(pedidoDetalhe, c)" />
          <MenuAcoes :aberto="menuPedido" titulo="Mais ações" :acoes="acoesDoPedido(pedidoDetalhe)" @fechar="menuPedido = false" @escolher="acaoDoPedido" />
        </div>

        <!-- Rodapé fixo: a ação principal do pedido sempre à mão, sem rolar a folha
             (combinar data → marcar pronto → entregar, conforme o estado). Com um
             editor aberto, o rodapé vira o confirmar/cancelar dele. -->
        <div class="pd-rodape">
          <template v-if="cancelandoPedido === pedidoDetalhe.uuid">
            <button type="button" class="cp-acao pd-rodape-btn pd-rodape-btn--principal pd-rodape-btn--perigo" @click="confirmarCancelamento(pedidoDetalhe)"><i class="fas fa-ban" aria-hidden="true"></i> Cancelar {{ ehPrePedido(pedidoDetalhe) ? 'pré-pedido' : 'pedido' }}</button>
            <button type="button" class="cp-acao pd-rodape-btn pd-rodape-btn--cancelar" @click="fecharCancelamento">Manter</button>
          </template>
          <template v-else-if="pedidoAgendando === pedidoDetalhe.uuid">
            <button type="button" class="cp-acao cp-acao--principal pd-rodape-btn pd-rodape-btn--principal" :disabled="!dataAgendamentoEdicao" @click="confirmarAgendamento(pedidoDetalhe)"><i class="fas fa-check" aria-hidden="true"></i> Confirmar data</button>
            <button type="button" class="cp-acao pd-rodape-btn pd-rodape-btn--cancelar" @click="cancelarEdicaoAgendamento">Cancelar</button>
          </template>
          <template v-else-if="entregaEditando === pedidoDetalhe.uuid">
            <button type="button" class="cp-acao cp-acao--entregue pd-rodape-btn pd-rodape-btn--principal" :disabled="!dataEntregaEdicao || !horaEntregaEdicao || (pedidoEmAberto(pedidoDetalhe) && faltaNaEntrega(pedidoDetalhe) > 0 && ['', 'fiado'].includes(pagamentoNaEntrega))" @click="confirmarEntrega(pedidoDetalhe)"><i class="fas fa-check" aria-hidden="true"></i> Salvar {{ isEntrega(pedidoDetalhe) ? 'entrega' : 'retirada' }}</button>
            <button type="button" class="cp-acao pd-rodape-btn pd-rodape-btn--cancelar" @click="cancelarEdicaoEntrega">Cancelar</button>
          </template>
          <template v-else>
            <button type="button" class="cp-acao cp-acao--principal pd-rodape-btn pd-rodape-btn--principal" @click="acaoDoPedido(acaoPrincipal(pedidoDetalhe).id)">
              <i :class="acaoPrincipal(pedidoDetalhe).icone" aria-hidden="true"></i> {{ acaoPrincipal(pedidoDetalhe).rotulo }}
            </button>
            <button v-if="ehPrePedido(pedidoDetalhe)" type="button" class="cp-acao pd-rodape-btn" @click="iniciarCancelamento(pedidoDetalhe)">
              <i class="fas fa-ban" aria-hidden="true"></i> Cancelar
            </button>
            <button v-else-if="pedidoEmAberto(pedidoDetalhe) && acaoPrincipal(pedidoDetalhe).id !== 'entregar'" type="button" class="cp-acao pd-rodape-btn" @click="iniciarEntrega(pedidoDetalhe)">
              <i class="fas fa-circle-check" aria-hidden="true"></i> {{ rotuloEntregar(pedidoDetalhe) }}
            </button>
            <button type="button" class="cp-acao pd-rodape-btn pd-rodape-btn--mais" aria-haspopup="dialog" aria-label="Mais ações" @click="menuPedido = true">
              <i class="fas fa-ellipsis" aria-hidden="true"></i><span>Mais</span>
            </button>
          </template>
        </div>
      </div>
    </div>
</Teleport>
</template>

<script setup>
// Pedidos do Cardápio: lista, detalhe, ações, pagamento/fiado, custos da
// encomenda, entrega conjunta, agendamento, produção do dia e edição do
// pedido. Recebe parâmetros por props e emite fechar/novo-pedido/
// ver-producao/sincronizar — quem decide como montar (aba Pedidos do
// Admin em tela cheia × janela sobre o Cardápio/Bete), origem/retorno e
// navegação é o pai (TabCardapio). Não lê aba ativa nem perfil de
// montagem. Dados vêm direto da store/db/modules. Custo é interno:
// nunca vai pro cliente, WhatsApp nem recibo.
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { liveQuery } from 'dexie'
import { useStore } from '../../store.js'
import { normalizar } from '../../utils.js'
import { numeroWhatsAppFormatado, compartilharArquivo } from '../../composables/useCardapio.js'
import { db, listarPedidosCardapio, atualizarStatusPedidoCardapio, excluirPedidoCardapio, configGet, configSet } from '../../db.js'
import { importarPedidosDoSite, apagarPedidoNoServidor, atualizarPedidoNoServidor, editarPedidoNoServidor } from '../../services/pedidosSite.js'
import { sincronizarProducaoAgendada } from '../../services/producaoAgendada.js'
import { montarClientes } from '../../modules/clientesPedidos.js'
import { nomeExibicaoItemPedido, componentesKitPedido, componentesOriginaisKitPedido } from '../../modules/pedidoItens.js'
import { planoDeProducao, diaDeProducao, eventoDeProducao, ehLotePedido, acharReceita, cavidades, prontasDoItem, prontasDoComponente } from '../../modules/producaoPedidos.js'
import { estadoPagamento, fiadoQuitado, fiadoAberto, registroDestinoRecebido, desvincularFiadoQuitado } from '../../modules/pagamentoPedido.js'
import { montarSnapshotCustoPedido } from '../../modules/snapshotCustoPedido.js'
import { zerarTaxaComplemento, restaurarTaxaComplemento } from '../../modules/entregaConjunta.js'
import { gerarImagemComprovante } from '../../modules/comprovante.js'
import { MOTIVOS_CANCELAMENTO, ehPrePedido, canalDoPedido, rotuloOrigemPedido, rotuloMotivoCancelamento, normalizarMotivoCancelamento, statusAoConfirmar } from '../../modules/prePedido.js'
import { carregarKits, custoFixoKit, quebraPrecoKit } from '../../modules/kitsMontaveis.js'
import { useConfirm } from '../../composables/useConfirm.js'
import { useVoltarAndroid } from '../../composables/useVoltarAndroid.js'
import BaseModal from '../BaseModal.vue'
import MenuAcoes from '../MenuAcoes.vue'
import PedidoCard from '../pedidos/PedidoCard.vue'
import PagamentoPedido from '../pedidos/PagamentoPedido.vue'
import TelaPedidos from '../pedidos/TelaPedidos.vue'
import EditarPedido from '../pedidos/EditarPedido.vue'
import Stepper from '../ui/Stepper.vue'
import EstadoVazio from '../ui/EstadoVazio.vue'
import '../../assets/lista-padrao.css'

const props = defineProps({
  telaCheia: { type: Boolean, default: false }, // tela Pedidos do Admin (TabPedidos) × janela (Bete)
  publicandoNoServidor: { type: Boolean, default: false }, // mostra o botão de buscar pedidos do site
  kits: { type: Array, default: () => [] }, // formatos de kit montável (custo/snapshot)
})
const emit = defineEmits(['fechar', 'novo-pedido', 'ver-producao', 'sincronizar', 'cadastrar-receita', 'pedir-admin'])

const s = useStore()
const R$ = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Sincronizar é do pai (o timer é compartilhado com as edições do
// cardápio): aqui só avisamos que gravamos algo.
const sincronizarDepois = () => emit('sincronizar')

// Snapshot de custo da edição de itens (o do balcão, ao finalizar, é do
// pai): custo congelado na venda, nunca pro cliente.
async function snapshotCusto(pedido) {
  try {
    const formatosKit = props.kits?.length ? props.kits : await carregarKits().catch(() => [])
    return montarSnapshotCustoPedido(pedido, {
      receitas: s.receitas || [],
      custoReceita: (r, qtd) => s.getCustoProducaoReceita(r, qtd),
      maoDeObraReceita: (r, qtd) => s.getCustoMaoDeObra(r) * (qtd / (Number(r.rendimento) || 1)),
      formatosKit,
      custoProduto: (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(x => x.uuid === uuid)) || 0,
    })
  } catch { return null }
}

const pedidosSalvos = ref([])
// Vazio de verdade: sem receita não há o que vender — o próximo passo é
// cadastrar (Admin) ou pedir ao Admin (Bete, janela sem tela cheia).
// Com receita, o passo é o primeiro pedido. Pedido do site só é
// prometido com o servidor ligado (publicandoNoServidor).
const semReceita = computed(() => !(s.receitas || []).some(r => !r.eh_intermediaria))
const textoVazioPedidos = computed(() => {
  if (semReceita.value) {
    return props.telaCheia
      ? 'Cadastre uma receita com preço para começar a vender: ela entra no cardápio e o pedido sai daqui.'
      : 'Ainda não há receita cadastrada para vender. Peça ao Admin para cadastrar as receitas e publicar o cardápio.'
  }
  return props.publicandoNoServidor
    ? 'Pedidos feitos no site chegam aqui sozinhos. Para vender no balcão, monte o pedido com o cliente e toque em "Finalizar pedido".'
    : 'Para vender no balcão, monte o pedido com o cliente e toque em "Finalizar pedido".'
})
// Fiados nascidos de pedidos (uuid do pedido → fiado); acompanha o que muda na Caderneta.
const fiadosPorPedido = ref({})
const assinaturaFiados = liveQuery(() => db.cad_fiados.filter(f => !!f.pedidoUuid).toArray())
  .subscribe({ next: l => { fiadosPorPedido.value = Object.fromEntries(l.map(f => [f.pedidoUuid, f])) }, error: () => {} })
onUnmounted(() => assinaturaFiados.unsubscribe())

// Cadastro de Clientes (nome/telefone corrigidos ou mesclados lá). O pedido guarda o que foi digitado
// na hora; aqui na tela de Pedidos mostramos o do cadastro, sem alterar o pedido em si.
const clientesSalvos = ref([])
async function carregarClientesSalvos() {
  try { clientesSalvos.value = await db.clientes_pedidos.toArray() } catch { clientesSalvos.value = [] }
}
// Quantidade a produzir escolhida à mão: { 'AAAA-MM-DD' (entrega): { receitaUuid: quantidade } }
const ajustesProducao = ref({})
async function carregarPedidosSalvos() {
  const [lista] = await Promise.all([listarPedidosCardapio(), carregarClientesSalvos()])
  pedidosSalvos.value = lista
  ajustesProducao.value = (await configGet('producao_ajustes', {})) || {}
}
// uuid do pedido → cadastro do cliente (só quem tem cadastro; o resto cai no que está no pedido)
const clientePorPedido = computed(() => {
  const mapa = new Map()
  if (!clientesSalvos.value.length) return mapa
  for (const c of montarClientes(pedidosSalvos.value, clientesSalvos.value)) {
    if (!c.salvo) continue
    for (const p of c.pedidos) mapa.set(p.uuid, c)
  }
  return mapa
})
const nomeDoCliente = (p) => clientePorPedido.value.get(p.uuid)?.nome || p.clienteNome || ''
const telefoneDoCliente = (p) => clientePorPedido.value.get(p.uuid)?.telefone || p.clienteTelefone || ''
// Sync trouxe dados novos (ex.: cadastro corrigido em Clientes): relê o
// cadastro sem mexer na lista de pedidos. Este componente só existe com
// o painel aberto, então não precisa saber a aba ativa.
watch(() => s.dadosVersao, () => carregarClientesSalvos())


// Pedidos do site: chegam sozinhos (monitor no App.vue); aqui só recarregamos a lista quando isso acontece
// e oferecemos o botão de atualizar na hora.
const buscandoPedidosSite = ref(false)
async function buscarPedidosDoSiteAgora(avisar = false) {
  if (buscandoPedidosSite.value) return
  buscandoPedidosSite.value = true
  try {
    const r = await importarPedidosDoSite()
    if (r.novos > 0 || r.atualizados > 0 || r.removidos > 0) {
      await carregarPedidosSalvos()
      if (avisar && r.novos > 0) s.notify?.(r.novos === 1 ? '1 pedido novo do site.' : `${r.novos} pedidos novos do site.`, 'success')
      else if (avisar) s.notify?.('Lista de pedidos atualizada.', 'success')
      sincronizarDepois(true)
    } else if (avisar) {
      s.notify?.(
        r.erro ? `Não consegui buscar agora: ${r.erro}` : r.ativo ? 'Nenhum pedido novo do site.' : 'Ligue o servidor em Ajustes para receber pedidos do site.',
        r.erro ? 'error' : r.ativo ? 'success' : 'warning'
      )
    }
  } finally {
    buscandoPedidosSite.value = false
  }
}
const aoChegarPedidosSite = () => carregarPedidosSalvos()
window.addEventListener('pedidos-site:novos', aoChegarPedidosSite)
window.addEventListener('pedidos:atualizados', aoChegarPedidosSite)
onUnmounted(() => {
  window.removeEventListener('pedidos-site:novos', aoChegarPedidosSite)
  window.removeEventListener('pedidos:atualizados', aoChegarPedidosSite)
})

// O pai monta este componente ao abrir (aba Pedidos do Admin ou janela
// da Bete): carrega a lista e busca os pedidos do site em segundo
// plano. atualizarLista() é só reler o banco (pedido do balcão salvo
// com a lista aberta).
async function recarregar() {
  await carregarPedidosSalvos()
  buscarPedidosDoSiteAgora() // em segundo plano: mostra o que já tem e traz o que chegou
}
onMounted(recarregar)
defineExpose({ recarregar, atualizarLista: carregarPedidosSalvos })

// Sucesso de ação do pedido: toast curto (2 s) — confirma sem ficar na tela.
function avisarPedido(msg) { s.notify?.(msg, 'success', 2000) }

// ── Agendamento e entrega do pedido do balcão ──
// A data aqui é o COMBINADO COM O CLIENTE; a produção é outra coisa (aba Produção).
// Status possíveis:
//   'pre_pedido' → pedido online aguardando a loja confirmar (WhatsApp ou sistema)
//   'pendente'  → confirmado, ainda sem data combinada
//   'agendado'  → tem data (e opcionalmente hora) combinada com o cliente
//   'pronto'    → o produto já foi feito (lote concluído em Produção, produção da Cozinha ou marcado à mão).
//                 Mudar a data ou limpá-la NÃO mexe na produção feita nem no estoque.
//   'entregue'  → já foi retirado/entregue (fim de linha)
//   'cancelado'
// Pedidos do mesmo cliente podem sair numa entrega só: o complemento aponta para o principal em
// `entregaJuntoCom` (a taxa e o endereço ficam no principal).
const pedidoAgendando = ref(null) // uuid do pedido com o editor de data/hora aberto agora, ou null
const dataAgendamentoEdicao = ref('')
const horaAgendamentoEdicao = ref('')

function hojeISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// O editor abre no fim da folha longa: rola até ele (o confirmar fica no
// rodapé fixo, sempre visível).
function rolarAteEditorPedido() {
  nextTick(() => document.getElementById('pd-editor-pedido')?.scrollIntoView({ behavior: 'smooth', block: 'end' }))
}

function iniciarAgendamento(pedido) {
  pedidoAgendando.value = pedido.uuid
  dataAgendamentoEdicao.value = pedido.agendadoPara || hojeISO()
  horaAgendamentoEdicao.value = pedido.horaAgendada || ''
  rolarAteEditorPedido()
}

function cancelarEdicaoAgendamento() {
  pedidoAgendando.value = null
  dataAgendamentoEdicao.value = ''
  horaAgendamentoEdicao.value = ''
}

async function confirmarAgendamento(pedido) {
  if (!dataAgendamentoEdicao.value) return
  const data = dataAgendamentoEdicao.value
  const hora = horaAgendamentoEdicao.value || null
  const datas = new Set()
  // Pedidos da mesma entrega andam juntos. Pronto continua pronto: só o combinado muda.
  for (const m of membrosAbertosDoGrupo(pedido)) {
    const novoStatus = m.status === 'pronto' ? 'pronto' : 'agendado'
    if (m.status !== 'pronto') { if (m.agendadoPara) datas.add(m.agendadoPara); datas.add(data) }
    m.status = novoStatus // otimista — atualiza a tela na hora
    m.agendadoPara = data
    m.horaAgendada = hora
    await atualizarStatusPedidoCardapio(m.uuid, novoStatus, { agendadoPara: data, horaAgendada: hora })
    if (m.origem === 'site') atualizarPedidoNoServidor(m.uuid, novoStatus, { agendadoPara: data, horaAgendada: hora })
  }
  sincronizarDepois(true)
  cancelarEdicaoAgendamento()
  avisarPedido(`Data combinada: ${formatarDataAgendada(data)}${hora ? ` às ${hora}` : ''}.`)
  if (datas.size) await atualizarProducaoNaCozinha(...datas)
}

// "Sem data": agendado volta para pendente; pronto continua pronto (só perde a data combinada).
async function desmarcarAgendamento(pedido) {
  const datas = new Set()
  for (const m of membrosAbertosDoGrupo(pedido)) {
    const novoStatus = m.status === 'pronto' ? 'pronto' : 'pendente'
    if (m.status !== 'pronto' && m.agendadoPara) datas.add(m.agendadoPara)
    m.status = novoStatus // otimista
    m.agendadoPara = null
    m.horaAgendada = null
    await atualizarStatusPedidoCardapio(m.uuid, novoStatus, { agendadoPara: null, horaAgendada: null })
    if (m.origem === 'site') atualizarPedidoNoServidor(m.uuid, novoStatus)
  }
  sincronizarDepois(true)
  avisarPedido('Data removida do pedido.')
  if (datas.size) await atualizarProducaoNaCozinha(...datas)
}

// Marca à mão que o pedido está pronto (produção feita fora do fluxo, pedido sem data...).
// Não mexe em estoque: só diz que o produto existe. Sai do plano de produção.
async function marcarPronto(pedido) {
  const dataAnterior = pedido.agendadoPara
  const prontoEm = new Date().toISOString()
  pedido.status = 'pronto' // otimista
  pedido.prontoEm = prontoEm
  await atualizarStatusPedidoCardapio(pedido.uuid, 'pronto', { prontoEm })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, 'pronto', pedido)
  sincronizarDepois(true)
  avisarPedido('Pedido marcado como pronto.')
  if (dataAnterior) await atualizarProducaoNaCozinha(dataAnterior)
}

// Desfaz um "pronto" marcado à mão. Pronto vindo de lote só se desfaz estornando o lote em Produção.
async function desfazerPronto(pedido) {
  if (ehLotePedido(pedido.producaoData)) {
    s.notify?.('Este pedido ficou pronto pelo lote de produção. Para desfazer, estorne o lote em Produção.', 'error')
    return
  }
  const novoStatus = pedido.agendadoPara ? 'agendado' : 'pendente'
  pedido.status = novoStatus // otimista
  pedido.prontoEm = null
  pedido.producaoData = null
  await atualizarStatusPedidoCardapio(pedido.uuid, novoStatus, { prontoEm: null, producaoData: null })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, novoStatus, { ...pedido, producaoData: null })
  sincronizarDepois(true)
  avisarPedido('Pronto desfeito.')
  if (pedido.agendadoPara) await atualizarProducaoNaCozinha(pedido.agendadoPara)
}

// Marca como entregue/retirado — não mexe na data/hora combinada, só no
// status, então o histórico de quando ficou combinado continua salvo.
async function marcarEntregue(pedido, entregueEm = new Date().toISOString()) {
  pedido.status = 'entregue' // otimista
  pedido.entregueEm = entregueEm
  await atualizarStatusPedidoCardapio(pedido.uuid, 'entregue', { entregueEm })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, 'entregue', pedido)
  sincronizarDepois(true)
}

// Confirma o pré-pedido online: vira pedido normal (pendente, ou agendado
// se já tinha data) e entra no fluxo de produção/entrega.
async function confirmarPrePedido(pedido) {
  const confirmadoEm = new Date().toISOString()
  const novoStatus = statusAoConfirmar(pedido)
  pedido.status = novoStatus // otimista
  pedido.confirmadoEm = confirmadoEm
  await atualizarStatusPedidoCardapio(pedido.uuid, novoStatus, { confirmadoEm })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, novoStatus, pedido)
  sincronizarDepois(true)
  avisarPedido('Pré-pedido confirmado.')
  if (pedido.agendadoPara) await atualizarProducaoNaCozinha(pedido.agendadoPara)
}

// Reabre um pedido marcado como entregue por engano — volta pra "agendado"
// se já tinha data combinada, senão volta pra "pendente".
async function reabrirPedido(pedido) {
  // Já foi produzido (lote ou marcado pronto)? Reabrir devolve para "Pronto", sem mexer na produção.
  const estavaPronto = !!pedido.producaoData || !!pedido.prontoEm
  // Pré-pedido cancelado e nunca confirmado volta a ser pré-pedido.
  const eraPrePedido = pedido.status === 'cancelado' && !pedido.confirmadoEm && !!canalDoPedido(pedido)
  const novoStatus = eraPrePedido ? 'pre_pedido' : estavaPronto ? 'pronto' : (pedido.agendadoPara ? 'agendado' : 'pendente')
  pedido.status = novoStatus // otimista
  pedido.entregueEm = null
  pedido.canceladoEm = null
  pedido.motivoCancelamento = null
  pedido.motivoCancelamentoTexto = null
  await atualizarStatusPedidoCardapio(pedido.uuid, novoStatus, { entregueEm: null, canceladoEm: null, motivoCancelamento: null, motivoCancelamentoTexto: null })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, novoStatus, pedido)
  sincronizarDepois(true)
  avisarPedido('Pedido reaberto.')
  if (novoStatus !== 'pronto') await atualizarProducaoNaCozinha(pedido.agendadoPara) // pedido reaberto volta para o lote do dia
}

const menuPedido = ref(false)
const confirmar = useConfirm()
const editandoPedido = ref(false)
useVoltarAndroid(editandoPedido, () => { editandoPedido.value = false })
// (o editor é fechado ao abrir outro pedido, em abrirPedidoDetalhe)
async function salvarEdicao(pedido, campos) {
  campos.editadoEm = new Date().toISOString()
  const fiado = fiadosPorPedido.value[pedido.uuid]
  const mudouValor = campos.total != null && Math.abs(Number(campos.total) - Number(pedido.total || 0)) > 0.005
  if (mudouValor && fiadoQuitado(fiado)) {
    // Fiado quitado não trava a edição (P3): desvincula mantendo o histórico
    // na Caderneta e o já recebido vira pagoValor (excedente fica registrado).
    const recebidoAntes = Number(pedido.total) || 0
    const pagoValor = Math.min(recebidoAntes, Number(campos.total) || 0)
    campos.pagoValor = pagoValor
    campos.edicaoAposFiadoQuitado = {
      em: campos.editadoEm, totalAnterior: recebidoAntes, totalNovo: Number(campos.total) || 0,
      excedente: Math.max(0, Math.round((recebidoAntes - (Number(campos.total) || 0)) * 100) / 100),
    }
    try { await desvincularFiadoQuitado(pedido.uuid, { pagoValor }) } catch { /* segue: fiado quitado não bloqueia */ }
  }
  if (campos.itens) {
    // Itens mudaram: snapshot de custo novo, guardando o anterior (aditivo).
    const snap = await snapshotCusto({ ...pedido, ...campos })
    if (snap) {
      if (pedido.custoSnapshot) campos.custoSnapshotAnterior = pedido.custoSnapshot
      campos.custoSnapshot = snap
    }
  }
  Object.assign(pedido, campos)
  editandoPedido.value = false
  await atualizarStatusPedidoCardapio(pedido.uuid, pedido.status, campos)
  if (pedido.origem === 'site') {
    await atualizarPedidoNoServidor(pedido.uuid, pedido.status, pedido) // status em dia antes de a edição carimbar o pedido
    // Custo é interno: snapshot nunca sobe pro servidor.
    const camposServidor = { ...campos }
    delete camposServidor.custoSnapshot
    delete camposServidor.custoSnapshotAnterior
    editarPedidoNoServidor(pedido.uuid, camposServidor)
  }
  sincronizarDepois(true)
  if (campos.itens && pedido.agendadoPara) await atualizarProducaoNaCozinha(pedido.agendadoPara)
  avisarPedido('Pedido atualizado.')
}
// Ação principal do rodapé fixo, conforme o estado: combinar data →
// já está pronto → entregar/retirado (reabrir no histórico). "Ver produção"
// continua no cartão Produção da folha e em Mais ações.
function acaoPrincipal(p) {
  if (ehPrePedido(p)) return { id: 'confirmar', rotulo: 'Confirmar pedido', icone: 'fas fa-check' }
  if (p.status === 'entregue' || p.status === 'cancelado') return { id: 'reabrir', rotulo: 'Reabrir pedido', icone: 'fas fa-rotate-left' }
  if (p.status === 'pronto') return { id: 'entregar', rotulo: rotuloEntregar(p), icone: 'fas fa-circle-check' }
  if (!p.agendadoPara) return { id: 'agendar', rotulo: 'Combinar data', icone: 'fas fa-calendar-plus' }
  return { id: 'pronto', rotulo: 'Já está pronto', icone: 'fas fa-box-open' }
}
function acoesDoPedido(p) {
  const aberto = p.status !== 'entregue' && p.status !== 'cancelado'
  const item = (id, rotulo, icone, perigo) => ({ id, rotulo, icone, perigo })
  if (ehPrePedido(p)) return [
    item('confirmar', 'Confirmar pedido', 'fas fa-check'),
    item('resumo', 'Enviar resumo pra cliente confirmar', 'fab fa-whatsapp'),
    item('cancelar', 'Cancelar pré-pedido (fica no histórico)', 'fas fa-ban', true),
    item('excluir', 'Excluir (apaga de vez)', 'fas fa-trash', true),
  ]
  return [
    aberto && item('editar', 'Editar pedido', 'fas fa-pen-to-square'),
    aberto && item('resumo', 'Enviar resumo pra cliente confirmar', 'fab fa-whatsapp'),
    p.status !== 'cancelado' && item('comprovante', 'Enviar comprovante em imagem', 'fas fa-receipt'),
    aberto && p.agendadoPara && item('agendar', 'Alterar data', 'fas fa-calendar'),
    aberto && p.agendadoPara && item('semData', 'Tirar a data', 'fas fa-calendar-xmark'),
    aberto && p.agendadoPara && p.status !== 'pronto' && item('producao', 'Ver produção', 'fas fa-industry'),
    aberto && p.status !== 'pronto' && item('pronto', 'Já estava pronto (não baixa estoque)', 'fas fa-box-open'),
    p.status === 'pronto' && !ehLotePedido(p.producaoData) && item('desfazerPronto', 'Desfazer pronto', 'fas fa-box'),
    p.status === 'entregue' && item('corrigirEntrega', 'Corrigir data da entrega', 'fas fa-pen'),
    aberto && item('cancelar', 'Cancelar pedido (fica no histórico)', 'fas fa-ban', true),
    item('excluir', 'Excluir (apaga de vez)', 'fas fa-trash', true),
  ].filter(Boolean)
}
function acaoDoPedido(id) {
  menuPedido.value = false
  const p = pedidoDetalhe.value
  if (!p) return
  const acoes = {
    confirmar: () => confirmarPrePedido(p),
    editar: () => { editandoPedido.value = true },
    entregar: () => iniciarEntrega(p),
    corrigirEntrega: () => iniciarEntrega(p, true),
    agendar: () => iniciarAgendamento(p),
    semData: () => desmarcarAgendamento(p),
    pronto: () => marcarPronto(p),
    desfazerPronto: () => desfazerPronto(p),
    reabrir: () => reabrirPedido(p),
    cancelar: () => iniciarCancelamento(p),
    excluir: () => removerPedido(p),
    resumo: () => window.open(linkNotaPedido(p), '_blank', 'noopener'),
    comprovante: () => enviarComprovante(p),
    producao: () => {
      fecharPedidoDetalhe()
      emit('ver-producao') // fechar o painel e trocar de tela é do pai
    },
  }
  acoes[id]?.()
}
// Só fiado ABERTO trava cancelar/excluir; quitado é histórico e não trava (P3).
function temFiadoAberto(p) {
  if (!fiadoAberto(fiadosPorPedido.value[p.uuid])) return false
  s.notify('Este pedido tem fiado em aberto. Receba ou tire do fiado antes de cancelar ou excluir.', 'error')
  return true
}

// Cancelar abre o editor de motivo (opcional) na própria folha; o rodapé
// confirma. Sem motivo nenhum também cancela — nada de engessar.
const cancelandoPedido = ref(null)
const motivoCancelamentoSel = ref('')
const motivoCancelamentoTexto = ref('')
function iniciarCancelamento(pedido) {
  if (temFiadoAberto(pedido)) return
  cancelandoPedido.value = pedido.uuid
  motivoCancelamentoSel.value = ''
  motivoCancelamentoTexto.value = ''
  rolarAteEditorPedido()
}
function fecharCancelamento() {
  cancelandoPedido.value = null
  motivoCancelamentoSel.value = ''
  motivoCancelamentoTexto.value = ''
}
async function confirmarCancelamento(pedido) {
  if (temFiadoAberto(pedido)) return
  const fiado = fiadosPorPedido.value[pedido.uuid]
  const recebido = estadoPagamento(pedido, fiado).recebido
  if (pedido.status === 'pronto' || recebido > 0) {
    const avisoPronto = pedido.status === 'pronto' ? '\n\nO pedido já está pronto: o produto continua feito e vira sobra (venda avulsa, doação ou perda).' : ''
    const avisoRecebido = recebido > 0 ? `\n\nJá foram recebidos ${R$(recebido)}${fiadoQuitado(fiado) ? ' (fiado quitado — o histórico fica na Caderneta)' : ''}.` : ''
    const ok = await confirmar.ask(`Cancelar o pedido ${pedido.codigo ? `nº ${pedido.codigo}` : ''} de ${nomeDoCliente(pedido) || 'cliente'}? Ele continua no histórico.${avisoPronto}${avisoRecebido}`,
      { title: 'Cancelar pedido', confirmLabel: 'Cancelar pedido', cancelLabel: 'Manter' })
    if (!ok) return
  }
  // Destino do valor recebido: só registro aditivo no pedido, sem mexer no fiado.
  let destino = 'sem_recebimento'
  if (recebido > 0) {
    const destinoEscolhido = await confirmar.ask(`O que foi feito com os ${R$(recebido)} já recebidos? Isso fica registrado no pedido cancelado.\n\nSe ainda não sabe, toque em “Agora não”: o pedido continua como está.`,
      { title: 'Destino do valor recebido', confirmLabel: 'Devolvido ao cliente', alternativaLabel: 'Ficou retido / crédito', cancelLabel: 'Agora não' })
    if (!destinoEscolhido) return // saída neutra: não cancela nem registra destino
    destino = destinoEscolhido === true ? 'devolvido' : 'retido_credito'
  }
  const canceladoEm = new Date().toISOString()
  const cancelamentoDestino = registroDestinoRecebido(pedido, fiado, destino, canceladoEm)
  const motivo = normalizarMotivoCancelamento({ motivo: motivoCancelamentoSel.value, texto: motivoCancelamentoTexto.value })
  pedido.status = 'cancelado'
  pedido.canceladoEm = canceladoEm
  pedido.cancelamentoDestino = cancelamentoDestino
  pedido.motivoCancelamento = motivo.motivoCancelamento
  pedido.motivoCancelamentoTexto = motivo.motivoCancelamentoTexto
  await atualizarStatusPedidoCardapio(pedido.uuid, 'cancelado', { canceladoEm, cancelamentoDestino, ...motivo })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, 'cancelado', pedido)
  fecharCancelamento()
  sincronizarDepois(true)
  avisarPedido('Pedido cancelado.')
  await atualizarProducaoNaCozinha(pedido.agendadoPara)
}

async function removerPedido(pedido) {
  if (temFiadoAberto(pedido)) return
  const avisoFiado = fiadoQuitado(fiadosPorPedido.value[pedido.uuid])
    ? ' O fiado quitado continua no histórico da Caderneta.' : ''
  const ok = await confirmar.ask(`Excluir o pedido de ${nomeDoCliente(pedido) || (pedido.origem === 'site' ? 'site' : 'balcão')}? Ele é apagado de vez.${avisoFiado}`,
    { title: 'Excluir pedido', confirmLabel: 'Excluir', cancelLabel: 'Manter' })
  if (!ok) return
  await excluirPedidoCardapio(pedido.uuid)
  if (pedido.origem === 'site') apagarPedidoNoServidor(pedido.uuid) // tira do servidor também (com retentativa se estiver sem internet)
  sincronizarDepois(true)
  pedidosSalvos.value = pedidosSalvos.value.filter(p => p.uuid !== pedido.uuid)
  avisarPedido('Pedido excluído.')
  if (pedidoEmAberto(pedido)) await atualizarProducaoNaCozinha(pedido.agendadoPara)
}

// Produção AGENDADA na Cozinha (sem baixar estoque) na véspera de cada entrega.
// O horário fixo identifica o lote criado pelos pedidos, pra atualizar sem duplicar.
async function atualizarProducaoNaCozinha(...datas) {
  await sincronizarProducaoAgendada(s, datas, { pedidos: pedidosSalvos.value, nomeDe: nomeDoCliente })
}

// Badge do atalho "Pedidos": conta o que ainda está em aberto (não
// entregue ainda) — inclui pendente e agendado, já que os dois ainda
// precisam de alguma ação da Bete.

// ── Lista de Pedidos: mesmo padrão da consulta de vendas / Cobranças ──
const LIMITE_PEDIDOS = 200
const abasPedidos = [
  { id: 'abertos',   nome: 'A entregar' },
  { id: 'historico', nome: 'Histórico' }
]
const abaPedidos = ref('abertos')
const buscaPedidos = ref('')
const filtrosPedidosAbertos = ref(false)
const filtroPedidosAbertosSel = ref('todos')   // A entregar: 'todos' | 'semdata' | 'agendados'
const filtroPedidosHistSel = ref('todos')      // Histórico: 'todos' | 'entregues' | 'cancelados'
const pedidoDetalheUuid = ref(null)

const pedidoEmAberto = (p) => p.status !== 'entregue' && p.status !== 'cancelado'
const pedidoAtrasado = (p) => (p.status === 'agendado' || p.status === 'pronto') && !!p.agendadoPara && p.agendadoPara < hojeISO()
const pedidoTotal = (p) => Number(p.total) || 0
const soma = (l) => l.reduce((t, p) => t + pedidoTotal(p), 0)

const kpiPedidos = computed(() => {
  const hj = hojeISO()
  const abertos = pedidosSalvos.value.filter(p => pedidoEmAberto(p) && !ehPrePedido(p))
  const atrasados = abertos.filter(pedidoAtrasado)
  const hoje = abertos.filter(p => (p.status === 'agendado' || p.status === 'pronto') && p.agendadoPara === hj)
  return {
    total: soma(abertos), qtd: abertos.length,
    qtdPrePedidos: pedidosSalvos.value.filter(ehPrePedido).length,
    qtdSemData: abertos.filter(p => p.status === 'pendente').length,
    totalAtrasados: soma(atrasados), qtdAtrasados: atrasados.length,
    totalHoje: soma(hoje), qtdHoje: hoje.length
  }
})

const termoPedidos = computed(() => normalizar(buscaPedidos.value.trim()))
const casaPedido = (p) => !termoPedidos.value || normalizar([
  p.clienteNome, p.clienteTelefone, nomeDoCliente(p), telefoneDoCliente(p), p.codigo, p.obs, p.endereco, (p.itens || []).map(i => i.nome).join(' ')
].join(' ')).includes(termoPedidos.value)

// A entregar: agendados primeiro (data mais próxima/atrasada no topo), depois os sem data (mais recentes primeiro).
const pedidosAbertosOrdenados = computed(() => {
  const chave = (p) => ehPrePedido(p) ? `-1${p.criadoEm || ''}` : ['agendado', 'pronto'].includes(p.status) && p.agendadoPara ? `0${p.agendadoPara || ''}${p.horaAgendada || '00:00'}` : null
  return pedidosSalvos.value.filter(pedidoEmAberto).sort((a, b) => {
    const ka = chave(a), kb = chave(b)
    if (ka && kb) return ka.localeCompare(kb)
    if (ka) return -1
    if (kb) return 1
    return String(b.criadoEm).localeCompare(String(a.criadoEm))
  })
})
const pedidosOrdenados = computed(() => abaPedidos.value === 'historico'
  ? pedidosSalvos.value.filter(p => !pedidoEmAberto(p)).sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))
  : pedidosAbertosOrdenados.value)

const pedidosFiltrados = computed(() => {
  const hist = abaPedidos.value === 'historico'
  const sel = hist ? filtroPedidosHistSel.value : filtroPedidosAbertosSel.value
  const lista = pedidosOrdenados.value.filter(p => {
    if (!casaPedido(p)) return false
    if (sel === 'todos') return true
    if (hist) return sel === 'entregues' ? p.status === 'entregue' : p.status === 'cancelado'
    return sel === 'pre_pedidos' ? ehPrePedido(p) : sel === 'agendados' ? p.status === 'agendado' : sel === 'prontos' ? p.status === 'pronto' : p.status === 'pendente'
  })
  return termoPedidos.value ? lista : lista.slice(0, LIMITE_PEDIDOS)
})

const filtrosListaPedidos = computed(() => {
  const t = pedidosSalvos.value
  if (abaPedidos.value === 'historico') return [
    { id: 'todos',      nome: 'Todos',      n: t.length },
    { id: 'entregues',  nome: 'Entregues',  n: t.filter(p => p.status === 'entregue').length },
    { id: 'cancelados', nome: 'Cancelados', n: t.filter(p => p.status === 'cancelado').length }
  ]
  const ab = t.filter(pedidoEmAberto)
  return [
    { id: 'todos',     nome: 'Todos',     n: ab.length },
    { id: 'pre_pedidos', nome: 'Pré-pedidos', n: ab.filter(ehPrePedido).length },
    { id: 'semdata',   nome: 'Sem data',  n: ab.filter(p => p.status === 'pendente').length },
    { id: 'prontos',   nome: 'Prontos',   n: ab.filter(p => p.status === 'pronto').length },
    { id: 'agendados', nome: 'Agendados', n: ab.filter(p => p.status === 'agendado').length }
  ]
})
const filtroPedidosSel = computed(() => abaPedidos.value === 'historico' ? filtroPedidosHistSel.value : filtroPedidosAbertosSel.value)
const filtroPedidosAtivo = computed(() => filtroPedidosSel.value !== 'todos')
const rotuloFiltroPedidos = computed(() => filtrosListaPedidos.value.find(f => f.id === filtroPedidosSel.value)?.nome || '')
function escolherFiltroPedidos(id) {
  if (abaPedidos.value === 'historico') filtroPedidosHistSel.value = id
  else filtroPedidosAbertosSel.value = id
}
watch(abaPedidos, () => { buscaPedidos.value = ''; filtrosPedidosAbertos.value = false })

// Dados prontos para o PedidoCard (a regra de negócio continua aqui).
function dataCurtaPedido(iso) {   // "2026-12-21" → "Seg., 21 dez"
  const [a, m, d] = String(iso || '').split('-').map(Number)
  const dt = new Date(a, (m || 1) - 1, d || 1)
  if (Number.isNaN(dt.getTime())) return ''
  const sem = dt.toLocaleDateString('pt-BR', { weekday: 'short' })
  const mes = dt.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
  return `${sem.charAt(0).toUpperCase()}${sem.slice(1)}, ${String(d).padStart(2, '0')} ${mes}`
}
function quandoPedido(p) {
  if (p.status === 'entregue' || p.status === 'cancelado') {
    const iso = p.status === 'entregue' ? p.entregueEm : p.canceladoEm
    const d = iso ? new Date(iso) : null
    if (d && !Number.isNaN(d.getTime())) return `${p.status === 'entregue' ? (isEntrega(p) ? 'Entregue' : 'Retirado') : 'Cancelado'} ${d.toLocaleDateString('pt-BR')}`
    return p.status === 'entregue' ? 'Entregue' : 'Cancelado'
  }
  if (ehPrePedido(p)) return rotuloOrigemPedido(p)
  if (!p.agendadoPara) return 'Sem data combinada'
  return dataCurtaPedido(p.agendadoPara) + (p.horaAgendada ? ` • ${p.horaAgendada}` : '')
}
function resumoItensPedido(p) {
  return (p.itens || []).map(i => `${i.qtd}x ${nomeExibicaoItemPedido(i)}`).join(' + ')
}
function detalheRapidoPedido(p) {
  if (!isEntrega(p)) return '' // o selo "Retirada" do cartão já informa
  const taxa = Number(p.entregaValor) > 0 ? `Taxa ${R$(p.entregaValor)}` : ''
  const fim = String(p.endereco || '').split(/[,\n-]/)[0].trim()
  return [fim, taxa].filter(Boolean).join(' • ') || 'Entrega'
}
function rotuloPagamentoLista(p) {
  if (p.status === 'cancelado' || ehPrePedido(p)) return ''
  const e = estadoPagamento(p, fiadosPorPedido.value[p.uuid])
  return { pago: 'Pago', receber: `Receber ${R$(e.falta)}`, fiado: `Fiado ${R$(e.falta)}`, indefinido: '' }[e.id]
}
function infoCardPedido(p) {
  const atrasado = pedidoAtrasado(p)
  const tel = telefoneDoCliente(p)
  return {
    nome: nomePedido(p), entrega: isEntrega(p), valor: R$(p.total),
    quando: quandoPedido(p), semData: pedidoEmAberto(p) && !p.agendadoPara, atrasado,
    status: p.status, statusClasse: atrasado ? 'atrasado' : p.status, statusRotulo: rotuloStatusPedido(p),
    itens: resumoItensPedido(p), zapHref: tel ? linkWhatsAppCliente(p) : '', detalhe: detalheRapidoPedido(p),
    junto: textoEntregaJunto(p),
    pagamento: rotuloPagamentoLista(p)
  }
}


const nomePedido = (p) => nomeDoCliente(p) || (p.origem === 'site' ? 'Pedido do site' : 'Venda de balcão')
function rotuloStatusPedido(p) {
  if (pedidoAtrasado(p)) return p.status === 'pronto' ? 'Pronto · atrasado' : 'Atrasado'
  return ehPrePedido(p) ? 'Pré-pedido' : p.status === 'pronto' ? 'Pronto' : p.status === 'agendado' ? 'Agendado' : p.status === 'entregue' ? 'Entregue' : p.status === 'cancelado' ? 'Cancelado' : 'Sem data'
}

// ── Entrega conjunta: mais de um pedido do mesmo cliente na mesma entrega ──
function raizDoGrupo(p) {
  return pedidosSalvos.value.some(x => x.uuid === p.entregaJuntoCom) ? p.entregaJuntoCom : p.uuid
}
function membrosDoGrupo(p) {
  const raiz = raizDoGrupo(p)
  return pedidosSalvos.value.filter(x => x.uuid === raiz || x.entregaJuntoCom === raiz)
}
// Pedidos em aberto que saem juntos com este (só ele, se já foi entregue/cancelado)
const membrosAbertosDoGrupo = (p) => pedidoEmAberto(p) ? membrosDoGrupo(p).filter(pedidoEmAberto) : [p]
// Principal primeiro, depois os acréscimos na ordem em que chegaram
function membrosOrdenados(p) {
  const raiz = raizDoGrupo(p)
  return [...membrosAbertosDoGrupo(p)].sort((a, b) => (b.uuid === raiz) - (a.uuid === raiz) || String(a.criadoEm).localeCompare(String(b.criadoEm)))
}
function textoEntregaJunto(p) {
  if (!pedidoEmAberto(p)) return ''
  const m = membrosAbertosDoGrupo(p)
  if (m.length < 2) return ''
  const prontos = m.filter(x => x.status === 'pronto').length
  return `Entrega junto: ${m.length} pedidos · ${R$(soma(m))}` + (prontos && prontos < m.length ? ` · ${prontos} de ${m.length} prontos` : '')
}
function candidatosParaJuntar(p) {
  if (!pedidoEmAberto(p)) return []
  const nome = normalizar(nomeDoCliente(p) || '')
  const fone = (x) => String(telefoneDoCliente(x) || '').replace(/\D/g, '')
  const meuFone = fone(p)
  const meus = new Set(membrosAbertosDoGrupo(p).map(x => x.uuid))
  return pedidosSalvos.value.filter(x => pedidoEmAberto(x) && !meus.has(x.uuid) && (
    (meuFone.length >= 8 && fone(x).length >= 8 && fone(x).slice(-8) === meuFone.slice(-8)) ||
    (nome && normalizar(nomeDoCliente(x) || '') === nome)
  ))
}
const grupoDetalhe = computed(() => pedidoDetalhe.value && pedidoEmAberto(pedidoDetalhe.value) ? membrosOrdenados(pedidoDetalhe.value) : [])
const candidatosJuntar = computed(() => pedidoDetalhe.value ? candidatosParaJuntar(pedidoDetalhe.value) : [])
const resumoCandidato = (c) => `${R$(c.total)} · ${c.agendadoPara ? dataCurtaPedido(c.agendadoPara) : 'sem data'} · ${resumoItensPedido(c).slice(0, 38)}`

// Junta os pedidos numa entrega só. O principal é o que já tem a taxa (ou é entrega); os outros herdam
// tipo de recebimento, endereço, data e hora e deixam de cobrar taxa.
const semUndefined = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o }
async function juntarEntrega(pedido, alvo) {
  const todos = [...new Map([...membrosAbertosDoGrupo(pedido), ...membrosAbertosDoGrupo(alvo)].map(x => [x.uuid, x])).values()]
  const raiz = todos.find(x => Number(x.entregaValor) > 0) || todos.find(isEntrega) || todos.find(x => x.uuid === raizDoGrupo(alvo)) || todos[0]
  const complementos = todos.filter(x => x.uuid !== raiz.uuid)
  // Zerar a taxa do complemento desencontraria fiado (saldo continua com a
  // taxa) ou pagamento já feito acima do novo total: nesses casos não junta.
  for (const m of complementos) {
    if (Number(m.entregaValor) > 0 && fiadosPorPedido.value[m.uuid]) {
      s.notify?.('Um dos pedidos tem fiado com a taxa incluída. Ajuste o fiado na Caderneta antes de juntar a entrega.', 'error')
      return
    }
    const novoTotal = zerarTaxaComplemento(m).total
    if (m.pagoValor != null && Number(m.pagoValor) > novoTotal + 0.005) {
      s.notify?.('Um dos pedidos já foi pago acima do total sem a taxa. Confira o recebimento antes de juntar a entrega.', 'error')
      return
    }
  }
  const comData = raiz.agendadoPara ? raiz : todos.find(x => x.agendadoPara)
  const datas = new Set()
  if (raiz.entregaJuntoCom) {
    // Principal que era acréscimo volta a cobrar a taxa guardada.
    const camposRaiz = semUndefined({ entregaJuntoCom: null, ...restaurarTaxaComplemento(raiz) })
    Object.assign(raiz, camposRaiz)
    await atualizarStatusPedidoCardapio(raiz.uuid, raiz.status, camposRaiz)
    if (raiz.origem === 'site') editarPedidoNoServidor(raiz.uuid, { entregaValor: camposRaiz.entregaValor, total: camposRaiz.total, valorRestante: camposRaiz.valorRestante })
  }
  for (const m of complementos) {
    const data = comData?.agendadoPara || null
    const hora = comData?.horaAgendada || null
    const novoStatus = m.status === 'pendente' && data ? 'agendado' : m.status
    if (m.status !== 'pronto') { if (m.agendadoPara) datas.add(m.agendadoPara); if (data) datas.add(data) }
    const campos = semUndefined({
      entregaJuntoCom: raiz.uuid, recebimento: isEntrega(raiz) ? 'entrega' : (m.recebimento || null),
      endereco: raiz.endereco || m.endereco || '', agendadoPara: data, horaAgendada: hora,
      // Taxa uma vez só: complemento zera e guarda a original pra desfazer.
      ...zerarTaxaComplemento(m)
    })
    Object.assign(m, { status: novoStatus }, campos)
    await atualizarStatusPedidoCardapio(m.uuid, novoStatus, campos)
    if (m.origem === 'site') {
      atualizarPedidoNoServidor(m.uuid, novoStatus, { agendadoPara: data, horaAgendada: hora })
      editarPedidoNoServidor(m.uuid, { entregaValor: campos.entregaValor, total: campos.total, valorRestante: campos.valorRestante })
    }
  }
  sincronizarDepois(true)
  if (datas.size) await atualizarProducaoNaCozinha(...datas)
  avisarPedido('Pedidos ligados: saem na mesma entrega, com a taxa cobrada uma vez só.')
}

async function desfazerEntregaJunta(pedido) {
  for (const m of membrosDoGrupo(pedido)) {
    if (!m.entregaJuntoCom) continue
    // Restaura a taxa guardada ao juntar; pedido juntado antes da regra não
    // tem a original guardada e fica como está (sem reescrever histórico).
    const campos = semUndefined({ entregaJuntoCom: null, ...restaurarTaxaComplemento(m) })
    Object.assign(m, campos)
    await atualizarStatusPedidoCardapio(m.uuid, m.status, campos)
    if (m.origem === 'site') editarPedidoNoServidor(m.uuid, { entregaValor: campos.entregaValor, total: campos.total, valorRestante: campos.valorRestante })
  }
  sincronizarDepois(true)
  avisarPedido('Entrega conjunta desfeita.')
}

const rotuloEntregar = (p) => {
  const base = isEntrega(p) ? 'Marcar como entregue' : 'Marcar como retirado'
  const n = membrosAbertosDoGrupo(p).length
  return n > 1 ? `${base} (${n} pedidos juntos)` : base
}
function notaPronto(p) {
  const desde = p.prontoEm && !Number.isNaN(new Date(p.prontoEm).getTime()) ? ' desde ' + new Date(p.prontoEm).toLocaleDateString('pt-BR') : ''
  return `Pronto para ${isEntrega(p) ? 'entrega' : 'retirada'}${desde}. Mudar ou limpar a data não mexe na produção já feita.`
    + (ehLotePedido(p.producaoData) ? ' Para desfazer o pronto, estorne o lote em Produção.' : '')
}

// A folha lê o pedido da lista (não uma cópia): marcar entregue/agendar atualiza na hora; se for removido, fecha sozinha.
const pedidoDetalhe = computed(() => pedidosSalvos.value.find(p => p.uuid === pedidoDetalheUuid.value) || null)
function abrirPedidoDetalhe(p) { editandoPedido.value = false; custosAbertos.value = false; insumosAbertos.value = false; pedidoDetalheUuid.value = p.uuid }
function fecharPedidoDetalhe() { pedidoDetalheUuid.value = null; cancelarEdicaoAgendamento(); cancelarEdicaoEntrega(); fecharCancelamento() }
// "Voltar" do Android fecha só a folha de detalhes e deixa a lista de Pedidos aberta.
useVoltarAndroid(computed(() => !!pedidoDetalhe.value), fecharPedidoDetalhe)

// ── Registro da entrega: data e hora em que foi entregue/retirado ──
const entregaEditando = ref(null)       // uuid do pedido com o editor da data de entrega aberto
const dataEntregaEdicao = ref('')
const horaEntregaEdicao = ref('')
const dataISODe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const horaDe = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
function iniciarEntrega(pedido, corrigindo = false) {
  const base = corrigindo && pedido.entregueEm ? new Date(pedido.entregueEm) : new Date()
  const d = Number.isNaN(base.getTime()) ? new Date() : base
  entregaEditando.value = pedido.uuid
  pagamentoNaEntrega.value = ''
  dataEntregaEdicao.value = dataISODe(d)
  horaEntregaEdicao.value = horaDe(d)
  rolarAteEditorPedido()
}
function cancelarEdicaoEntrega() { entregaEditando.value = null }
const pagamentoNaEntrega = ref('')
const faltaNaEntrega = (p) => Math.round(membrosAbertosDoGrupo(p)
  .reduce((t, m) => t + (fiadosPorPedido.value[m.uuid] ? 0 : estadoPagamento(m).falta), 0) * 100) / 100

async function salvarRecebido(pedido, valor) {
  pedido.pagoValor = valor
  await atualizarStatusPedidoCardapio(pedido.uuid, pedido.status, { pagoValor: valor })
  sincronizarDepois(true)
}

// Recebido informado/limpo pelo quadro Pagamento: confirma curto.
// (Na entrega, quem avisa é confirmarEntrega — sem toast dobrado.)
async function salvarRecebidoComAviso(pedido, valor) {
  await salvarRecebido(pedido, valor)
  avisarPedido(valor == null ? 'Recebido limpo.' : `Recebido registrado: ${R$(valor)}.`)
}

async function confirmarEntrega(pedido) {
  if (!dataEntregaEdicao.value || !horaEntregaEdicao.value) return
  const quando = new Date(`${dataEntregaEdicao.value}T${horaEntregaEdicao.value}`)
  if (Number.isNaN(quando.getTime())) return
  const quandoISO = quando.toISOString()
  // Entrega conjunta: um "entregue" fecha todos os pedidos da mesma entrega
  for (const m of membrosAbertosDoGrupo(pedido)) {
    if (pagamentoNaEntrega.value === 'recebi' && !fiadosPorPedido.value[m.uuid]) await salvarRecebido(m, Number(m.total) || 0)
    if (pagamentoNaEntrega.value === 'depois' && m.pagoValor == null && !fiadosPorPedido.value[m.uuid]) await salvarRecebido(m, 0)
    await marcarEntregue(m, quandoISO)
  }
  cancelarEdicaoEntrega()
  avisarPedido(isEntrega(pedido) ? 'Pedido entregue.' : 'Pedido retirado.')
}

// ── Dados exibidos no detalhe ──
const isEntrega = (p) => p.recebimento === 'entrega' || Number(p.entregaValor) > 0
const subtotalItem = (i) => i.subtotal != null ? Number(i.subtotal) : (Number(i.preco) || 0) * (Number(i.qtd) || 0)
const precoUnitItem = (i) => i.preco != null ? Number(i.preco) : (Number(i.qtd) > 0 && i.subtotal != null ? Number(i.subtotal) / Number(i.qtd) : null)
const subtotalPedido = (p) => p.itensTotal != null ? Number(p.itensTotal) : (p.itens || []).reduce((t, i) => t + subtotalItem(i), 0)

// ── Formação de custos da encomenda (detalhe visível também no perfil vendedor) ──
const custosAbertos = ref(false)
const insumosAbertos = ref(false)
const fmtQtdCusto = (v) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })

// Quebra do preço do kit: quanto foi cobrado pelas trufas (preço de venda de
// cada sabor) e quanto é o adicional (caixa, laço, montagem), por kit e no total.
function detalheKit(item, idx) {
  const comps = componentesOriginaisKitPedido(item)
  if (!comps.length) return null
  // Quebra gravada na venda vale mais que o preço atual dos sabores.
  const gravado = pedidoDetalhe.value?.custoSnapshot?.itens?.[idx]?.kit
  if (gravado && gravado.trufasPorKit != null && gravado.adicionalPorKit != null && gravado.adicionalPorKit >= 0) return gravado
  // Sem snapshot: sabor não achado ou adicional negativo (preço atual acima
  // do cobrado) esconde a quebra em vez de mostrar número que confunde.
  const qtdKits = Number(item.qtd) || 1
  return quebraPrecoKit({
    precoKit: subtotalItem(item) / qtdKits,
    componentes: comps.map(c => {
      const r = acharReceita(c, s.receitas || [])
      return { precoUnit: r ? Number(r.preco_sugerido) || 0 : null, qtd: Number(c.qtd) || 0 }
    }),
  })
}

const formacaoCustos = computed(() => {
  const ped = pedidoDetalhe.value
  if (!ped?.itens?.length) return null
  // Snapshot da venda: custo congelado (inclui caixa/extras do kit).
  // Pedido antigo sem snapshot cai no cálculo atual abaixo.
  const snap = ped.custoSnapshot
  if (snap?.itens?.length) {
    const vendaSnap = subtotalPedido(ped)
    const lucroSnap = vendaSnap - (Number(snap.custoTotal) || 0)
    return {
      linhas: snap.itens, insumos: [], maoDeObra: Number(snap.maoDeObra) || 0,
      custoTotal: Number(snap.custoTotal) || 0, venda: vendaSnap, lucro: lucroSnap,
      outros: Math.max(0, (Number(snap.custoTotal) || 0) - (Number(snap.maoDeObra) || 0)),
      margemPct: vendaSnap > 0 ? (lucroSnap / vendaSnap) * 100 : 0,
      doSnapshot: true, parcial: !!snap.parcial,
    }
  }
  const linhas = [], mapaInsumos = {}
  let custoTotal = 0, maoDeObra = 0, parcial = false
  const somarReceita = (r, qtd) => {
    if (!r || !(qtd > 0)) { parcial = true; return null }
    if (!s.getCustoInfo(r).completo) parcial = true
    const custo = s.getCustoProducaoReceita(r, qtd)
    custoTotal += custo
    maoDeObra += s.getCustoMaoDeObra(r) * (qtd / (Number(r.rendimento) || 1))
    s.expandirIngredientes(r.ingredientes || [], qtd / (Number(r.rendimento) || 1), mapaInsumos)
    return custo
  }
  for (const item of ped.itens) {
    const comps = componentesKitPedido(item)
    if (comps.length) {
      let custoKit = 0, achou = false
      for (const c of comps) {
        const custo = somarReceita(acharReceita(c, s.receitas || []), c.qtd)
        if (custo !== null) { custoKit += custo; achou = true }
      }
      // C1: caixa + extras + montagem do formato entram no custo do kit.
      // Formato não achado (kit antigo/excluído) marca custo parcial.
      const formato = (props.kits || []).find(k => k.id === item.kit?.formatoId)
      const qtdKits = Number(item.qtd) || 1
      if (formato) {
        const fixo = custoFixoKit(formato, {
          custoProduto: (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(x => x.uuid === uuid)) || 0,
          existeProduto: (uuid) => (s.produtos || []).some(x => x.uuid === uuid),
        })
        if (fixo.faltando.length) parcial = true
        custoKit += fixo.custo * qtdKits
        custoTotal += fixo.custo * qtdKits
        maoDeObra += fixo.montagem * qtdKits
        for (const e of [...(formato.caixa_uuid ? [{ uuid: formato.caixa_uuid, qtd: 1 }] : []), ...(formato.extras || [])]) {
          const prod = (s.produtos || []).find(x => x.uuid === e.uuid)
          if (!prod) continue
          if (!mapaInsumos[prod.uuid]) mapaInsumos[prod.uuid] = { id: prod.uuid, nome: prod.nome, total: 0, unidade: prod.unidade_base }
          mapaInsumos[prod.uuid].total += (Number(e.qtd) || 0) * qtdKits
        }
      } else {
        parcial = true
      }
      linhas.push({ nome: nomeExibicaoItemPedido(item), qtd: item.qtd, custo: achou ? custoKit : null, custoUnit: achou && item.qtd ? custoKit / item.qtd : null })
    } else {
      const custo = somarReceita(acharReceita(item, s.receitas || []), Number(item.qtd) || 0)
      linhas.push({ nome: nomeExibicaoItemPedido(item), qtd: item.qtd, custo, custoUnit: custo !== null && item.qtd ? custo / item.qtd : null })
    }
  }
  const insumos = Object.values(mapaInsumos).map(i => {
    const prod = (s.produtos || []).find(x => x.uuid === i.id)
    return { ...i, custo: s.getPrecoUnitarioInsumo(prod) * i.total }
  }).filter(i => i.custo > 0.0005).sort((a, b) => b.custo - a.custo)
  const custoInsumos = insumos.reduce((t, i) => t + i.custo, 0)
  const venda = subtotalPedido(ped)
  const lucro = venda - custoTotal
  return {
    linhas, insumos, maoDeObra, custoTotal, venda, lucro, parcial,
    outros: Math.max(0, custoTotal - custoInsumos - maoDeObra),
    margemPct: venda > 0 ? (lucro / venda) * 100 : 0
  }
})

function qtdTotalItens(p) { const n = (p.itens || []).reduce((t, i) => t + (Number(i.qtd) || 0), 0); return n + (n === 1 ? ' item' : ' itens') }
function formatarDataHoraISO(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR') + ' às ' + horaDe(d)
}
// Entrega em relação ao combinado: no prazo, adiantada ou atrasada (só quando havia data combinada e a entrega foi registrada).
function prazoEntrega(p) {
  if (!p.entregueEm || !p.agendadoPara) return null
  const e = new Date(p.entregueEm); if (Number.isNaN(e.getTime())) return null
  const t = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) }
  const dias = Math.round((t(dataISODe(e)) - t(p.agendadoPara)) / 86400000)
  if (dias === 0) return { txt: 'No dia combinado', cls: 'ok' }
  if (dias > 0) return { txt: `${dias} ${dias === 1 ? 'dia' : 'dias'} depois do combinado`, cls: 'atraso' }
  return { txt: `${-dias} ${-dias === 1 ? 'dia' : 'dias'} antes do combinado`, cls: 'ok' }
}

function formatarDataPedido(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// pedido.agendadoPara vem de <input type="date"> no formato "YYYY-MM-DD".
// Monta a data local "na unha" (em vez de `new Date(string)`) pra não
// correr risco do fuso horário empurrar um dia pra trás/frente.
function formatarDataAgendada(dataStr) {
  if (!dataStr) return ''
  const [ano, mes, dia] = dataStr.split('-').map(Number)
  const d = new Date(ano, (mes || 1) - 1, dia || 1)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
}

// 21999430023 → (21) 99943-0023 (aceita com 55 na frente)
function telefoneBonito(t) {
  let d = String(t || '').replace(/\D/g, '')
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return String(t || '')
}

// Resumo do pedido (itens e valores de venda) pra cliente conferir e confirmar.
// Sem telefone no pedido, o WhatsApp abre pedindo pra escolher o contato.
function linkNotaPedido(p) {
  const ps = membrosOrdenados(p)
  const varios = ps.length > 1
  const raiz = raizDoGrupo(p)
  const linhasItens = ps.flatMap((m, idx) => [
    ...(varios ? [`*Pedido ${idx + 1}${m.uuid === raiz ? '' : ' (acréscimo)'}:*`] : []),
    ...(m.itens || []).flatMap(i => [
      `• ${i.qtd}× ${nomeExibicaoItemPedido(i)} — ${R$(subtotalItem(i))}`,
      ...componentesKitPedido(i).map(c => `   ↳ ${c.qtd}× ${c.nome}`),
    ]),
  ])
  const somar = (f) => ps.reduce((t, m) => t + (Number(f(m)) || 0), 0)
  const taxa = somar(m => m.entregaValor)
  const linhas = [
    `Olá${nomeDoCliente(p) ? ', ' + nomeDoCliente(p) : ''}! Segue o resumo do seu pedido${s.company.nome ? ' na ' + s.company.nome : ''}:`,
    '',
    varios ? '*Itens da entrega:*' : '*Itens do pedido:*',
    ...linhasItens,
    '',
    `Itens: ${R$(somar(m => subtotalPedido(m)))}`,
  ]
  if (taxa > 0) linhas.push(`Taxa de entrega: ${R$(taxa)}`)
  linhas.push(`*Total: ${R$(somar(m => m.total))}*`)
  const sinal = ps.filter(m => m.cobrarSinal && Number(m.valorPix) > 0)
  if (sinal.length) {
    linhas.push(`Sinal para confirmar: ${R$(sinal.reduce((t, m) => t + Number(m.valorPix), 0))}`, `Restante: ${R$(sinal.reduce((t, m) => t + Number(m.valorRestante || 0), 0))}`)
  }
  if (p.agendadoPara) linhas.push('', `${isEntrega(p) ? 'Entrega' : 'Retirada'}: ${formatarDataAgendada(p.agendadoPara)}${p.horaAgendada ? ' às ' + p.horaAgendada : ''}`)
  const obs = [...new Set(ps.map(m => m.obs).filter(Boolean))]
  if (obs.length) linhas.push(`Observação: ${obs.join(' / ')}`)
  linhas.push('', 'Está tudo certo? Responda *CONFIRMO* para fecharmos o pedido. 🍫')
  return `https://wa.me/${numeroWhatsAppFormatado(telefoneDoCliente(p)) || ''}?text=${encodeURIComponent(linhas.join('\n'))}`
}

async function enviarComprovante(p) {
  const ps = membrosOrdenados(p)
  const somar = (f) => ps.reduce((t, m) => t + (Number(f(m)) || 0), 0)
  const itens = ps.flatMap(m => (m.itens || []).map(i => ({
    qtd: i.qtd, nome: nomeExibicaoItemPedido(i), subitens: componentesKitPedido(i), total: R$(subtotalItem(i)),
    unit: R$(precoUnitItem(i) ?? 0),
  })))
  const totais = [['Itens', R$(somar(m => subtotalPedido(m)))]]
  if (somar(m => m.entregaValor) > 0) totais.push(['Taxa de entrega', R$(somar(m => m.entregaValor))])
  const sinal = ps.filter(m => m.cobrarSinal && Number(m.valorPix) > 0)
  const extras = sinal.length
    ? [['Sinal', R$(sinal.reduce((t, m) => t + Number(m.valorPix), 0))], ['Restante', R$(sinal.reduce((t, m) => t + Number(m.valorRestante || 0), 0))]] : []
  if (p.agendadoPara) extras.push([isEntrega(p) ? 'Entrega' : 'Retirada', formatarDataAgendada(p.agendadoPara) + (p.horaAgendada ? ' ' + p.horaAgendada : '')])
  const obs = [...new Set(ps.map(m => m.obs).filter(Boolean))].join(' / ')
  try {
    const blob = await gerarImagemComprovante({
      loja: s.company.nome, logo: s.logoMarca, mostrarNome: s.company.mostrar_nome_logo, cnpj: s.company.cnpj,
      pix: s.company.chave_pix || s.company.whatsapp_pedidos, telefone: s.company.whatsapp_pedidos, data: formatarDataPedido(p.criadoEm),
      cliente: nomeDoCliente(p), itens, totais, total: R$(somar(m => m.total)), extras, obs,
    })
    const r = await compartilharArquivo(blob, { nomeArquivo: 'comprovante-pedido.png', tipo: 'image/png', titulo: 'Comprovante do pedido' })
    if (r === 'baixado') s.notify?.('Imagem salva nos downloads. Anexe na conversa do WhatsApp.', 'success')
  } catch (err) {
    s.notify?.(err.message || 'Não deu pra gerar o comprovante.', 'error')
  }
}

// Card "Produção" do detalhe do pedido: começa fechado (a folha é longa); a barra já mostra o resumo.
const producaoAberta = ref(false)
const resumoProducao = computed(() => {
  const pl = planoDoDia.value
  if (!pl) return 'sem data'
  const n = pl.linhas.length
  return `${formatarDataAgendada(pl.dia)} · ${n} ${n === 1 ? 'item' : 'itens'}`
})
const planoDoDia = computed(() => {
  const data = pedidoDetalhe.value?.agendadoPara
  if (!data) return null
  const doDia = pedidosSalvos.value.filter(p => pedidoEmAberto(p) && p.status !== 'pronto' && p.agendadoPara === data)
  return { dia: diaDeProducao(data, hojeISO()), pedidos: doDia.length, ...planoDeProducao(doDia, s.receitas, ajustesProducao.value[data] || {}) }
})
// Trufas do pedido que podem já estar prontas (sobra de outra produção): ficam no pedido, fora da produção.
// Uma linha por SABOR: soma o que o pedido todo precisa daquela trufa (avulsa e dentro de kits).
const trufasDoPedido = computed(() => {
  const ped = pedidoDetalhe.value
  if (!ped) return []
  const grupos = new Map()
  const juntar = (r, nome, linha, origem) => {
    if (!grupos.has(r.uuid)) grupos.set(r.uuid, { chave: r.uuid, nome, max: 0, pronta: 0, linhas: [], origens: [] })
    const g = grupos.get(r.uuid)
    g.max += linha.max
    g.pronta += linha.pronta
    g.linhas.push(linha)
    g.origens.push(`${linha.max} ${origem}`)
  }
  ;(ped.itens || []).forEach((item, idx) => {
    const comps = componentesKitPedido(item)
    if (comps.length) {
      comps.forEach((c, i) => {
        const base = ped.cardapioId === 'festa' && !c.uuid && !c.categoria ? { ...c, categoria: 'Festa' } : c
        const r = acharReceita(base, s.receitas || [])
        if (!r || !cavidades(r)) return
        juntar(r, c.nome, { idx, comp: i, max: Number(c.qtd) || 0, pronta: prontasDoComponente(item, i, c.qtd) }, `no ${nomeExibicaoItemPedido(item)}`)
      })
      return
    }
    const r = acharReceita(item, s.receitas || [])
    if (!r || !cavidades(r)) return
    juntar(r, nomeExibicaoItemPedido(item), { idx, comp: null, max: Number(item.qtd) || 0, pronta: prontasDoItem(item) }, 'avulsas')
  })
  return [...grupos.values()].map(g => ({ ...g, detalhe: `${g.max} no pedido todo (${g.origens.join(' + ')})` }))
})
// Muda a quantidade pronta do sabor e reparte entre os itens do pedido, na ordem em que aparecem.
async function ajustarProntas(grupo, delta) {
  const ped = pedidoDetalhe.value
  if (!ped) return
  let resta = Math.max(0, Math.min(grupo.max, grupo.pronta + delta))
  const itens = JSON.parse(JSON.stringify(ped.itens || []))
  for (const l of grupo.linhas) {
    const q = Math.min(l.max, resta)
    resta -= q
    const alvo = itens[l.idx]
    if (l.comp === null) {
      if (q) alvo.qtdPronta = q; else delete alvo.qtdPronta
    } else {
      alvo.prontasKit = { ...(alvo.prontasKit || {}), [l.comp]: q }
      if (!q) delete alvo.prontasKit[l.comp]
      if (!Object.keys(alvo.prontasKit).length) delete alvo.prontasKit
    }
  }
  ped.itens = itens // atualiza a tela na hora (otimista), como as outras ações do pedido
  await atualizarStatusPedidoCardapio(ped.uuid, ped.status, { itens: JSON.parse(JSON.stringify(itens)) })
  sincronizarDepois(true)
  if (ped.agendadoPara) await atualizarProducaoNaCozinha(ped.agendadoPara)
}
// Define quantas unidades produzir de um sabor naquele dia (valor igual ao automático volta ao automático).
// Digitado fora do inteiro válido (abaixo do mínimo, vazio, decimal…):
// mesmo desfecho de antes — avisa se falta pro pedido e crava no mínimo
// (decimal continua valendo pelo piso, como no campo number antigo).
function produzirInvalido(l, texto) {
  const n = Math.floor(Number(texto) || 0)
  if (n < l.minimo) s.notify(`Os pedidos precisam de ${l.minimo} de ${l.nome}.`, 'error')
  definirProduzir(l, Math.max(l.minimo, n))
}
async function definirProduzir(l, valor) {
  const data = pedidoDetalhe.value?.agendadoPara
  if (!data) return
  const n = Math.max(l.minimo, Math.floor(Number(valor) || 0))
  const todos = JSON.parse(JSON.stringify(ajustesProducao.value || {}))
  const dia = { ...(todos[data] || {}) }
  if (!Number.isFinite(n) || n < 0 || n === l.automatico) delete dia[l.uuid]
  else dia[l.uuid] = n
  if (Object.keys(dia).length) todos[data] = dia; else delete todos[data]
  ajustesProducao.value = todos
  await configSet('producao_ajustes', todos)
  sincronizarDepois(true)
  await atualizarProducaoNaCozinha(data)
}
async function atualizarProducaoDoPedido() {
  await atualizarProducaoNaCozinha(pedidoDetalhe.value?.agendadoPara)
  avisarPedido('Produção atualizada.')
}

async function agendarProducao() {
  const { dia, linhas } = planoDoDia.value
  const blob = new Blob([eventoDeProducao(dia, linhas)], { type: 'text/calendar' })
  const r = await compartilharArquivo(blob, { nomeArquivo: `producao-${dia}.ics`, tipo: 'text/calendar', titulo: 'Produção' })
  if (r === 'baixado') s.notify?.('Arquivo salvo. Abra-o para adicionar ao calendário.', 'success')
}

function linkWhatsAppCliente(pedido) {
  const numero = numeroWhatsAppFormatado(telefoneDoCliente(pedido))
  return numero ? `https://wa.me/${numero}` : '#'
}

</script>

<style scoped src="./acao-cardapio.css"></style>
<style scoped>
.pd-receber { display: flex; flex-direction: column; gap: 2px; margin: 12px 0 0; border: 0; padding: 0; }
.pd-receber legend { font-weight: 800; margin-bottom: 4px; }
.pd-receber label { display: flex; align-items: center; gap: 10px; min-height: 44px; }

/* Pedidos agora é um modal padrão (BaseModal); a folha de detalhes sobe acima dele */
.cp-ov-acima { z-index: var(--z-popover); }
.pd-nota { display: flex; align-items: center; justify-content: center; gap: 8px; text-decoration: none; }
.cp-pedidos-sync {
  width: 44px; height: 44px; border-radius: 50%; border: none; background: transparent;
  color: rgba(255,255,255,.85); font-size: var(--fs-xl); padding: 0;
  display: flex; align-items: center; justify-content: center;
}
.cp-pedidos-sync:active { background: rgba(255,255,255,.12); }
.cp-pedidos-sync:disabled { opacity: .5; }
.tab-actions .cp-pedidos-sync { color: var(--brown-dark); }
.cp-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px;
  border-radius: var(--r-full); background: var(--red); color: var(--surface); font-size: var(--fs-2xs); font-weight: 700; padding: 0 5px; margin-left: 4px;
}

.cp-pedidos-titulo { font-weight: 700; font-size: var(--fs-md); color: var(--brown-dark); }
.cp-pedidos-corpo { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 12px; }

/* Delta do EstadoVazio simples: respiro maior e texto sem teto de largura */
.cp-pedidos-vazio.estado-vazio { padding: 60px 24px; font-size: var(--fs-sm); line-height: 1.6; }
.cp-pedidos-vazio.estado-vazio :deep(p) { max-width: none; font-size: var(--fs-sm); }

.cp-pedido-card { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); padding: 12px 14px; transition: opacity var(--t); }
.cp-pedido-card.is-agendado { border-color: var(--blue); border-left-width: 3px; }
.cp-pedido-card.is-entregue { opacity: .62; }
.cp-pedido-topo { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.cp-pedido-cliente { display: flex; flex-direction: column; }
.cp-pedido-cliente strong { font-size: var(--fs-md); color: var(--brown-dark); }
.cp-pedido-data { font-size: var(--fs-sm); color: var(--muted); }
.cp-pedido-site { display: inline-flex; align-items: center; gap: 4px; margin-left: 6px; padding: 1px 7px; border-radius: var(--r-full); background: var(--cream); color: var(--brown-dark); font-weight: 700; }
.cp-pedido-site i { font-size: var(--fs-sm); }
.cp-pedido-extra { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; }
.cp-pedido-extra i { width: 14px; text-align: center; }
.cp-girando i { animation: cp-giro 1s linear infinite; }
@keyframes cp-giro { to { transform: rotate(360deg); } }
.cp-pedido-status {
  display: inline-flex; align-items: center; gap: 5px; font-size: var(--fs-sm); font-weight: 700;
  padding: 4px 9px; border-radius: var(--r-full); white-space: nowrap; flex-shrink: 0;
}
.cp-pedido-status i { font-size: var(--fs-sm); }
.cp-pedido-status.is-pendente { background: var(--orange-bg); color: var(--orange); }
.cp-pedido-status.is-agendado { background: var(--blue-bg); color: var(--blue); }
.cp-pedido-status.is-entregue { background: var(--green-bg); color: var(--green); }
.cp-pedido-status.is-cancelado { background: var(--red-bg); color: var(--red); }
.cp-pedido-itens { font-size: var(--fs-sm); color: var(--brown-mid); margin-top: 8px; line-height: 1.6; }
.cp-pedido-pagamento { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: var(--fs-sm); color: var(--muted); margin-top: 8px; }
.cp-pedido-acoes { display: flex; gap: 8px; margin-top: 10px; }
.cp-pedido-acoes .cp-acao { flex: 1; justify-content: center; padding: 8px 10px; font-size: var(--fs-sm); }
.cp-pedido-acoes--secundarias .cp-acao { background: transparent; }
.cp-acao--perigo { color: var(--red); border-color: var(--red-dim); }
.cp-pedido-acoes .cp-acao--icone { flex: 0 0 auto !important; width: 38px; padding: 8px; }
.cp-acao--entregue { background: var(--green) !important; border-color: var(--green) !important; color: var(--surface) !important; font-weight: 700; }
.cp-acao--entregue:active { background: #145c35 !important; }

/* ── Agendamento do pedido — data/hora combinada com o cliente (não tem
     relação nenhuma com produção, é só "pra quando ficou combinado"). ── */
.cp-pedido-agenda-info {
  display: flex; align-items: center; gap: 7px; margin-top: 10px; font-size: var(--fs-sm);
  color: var(--blue); background: var(--blue-bg); border-radius: var(--r-sm);
  padding: 9px 11px;
}
.cp-pedido-agenda-info i { font-size: var(--fs-sm); flex-shrink: 0; }
.cp-pedido-agenda-editor {
  margin-top: 10px; padding: 12px; border-radius: var(--r-sm); background: var(--blue-bg);
  border: 1px solid #cfe0fb;
}
.cp-pedido-agenda-editor-titulo {
  display: flex; align-items: center; gap: 6px; font-size: var(--fs-sm); font-weight: 700;
  color: var(--blue); margin-bottom: 10px;
}
.cp-pedido-agenda-editor-campos { display: flex; gap: 8px; }
.cp-pedido-agenda-campo { display: flex; flex-direction: column; gap: 4px; flex: 1.3; font-size: var(--fs-sm); color: var(--muted); font-weight: 700; }
.cp-pedido-agenda-campo--hora { flex: 1; }
.cp-pedido-agenda-campo em { font-weight: 500; font-style: normal; opacity: .75; }
.cp-pedido-agenda-input {
  width: 100%; padding: 9px 10px; border: 1px solid var(--border); border-radius: var(--r-sm);
  font-size: var(--fs-md); font-family: var(--font); color: var(--text); background: var(--surface);
}
.cp-pedido-agenda-input:focus { outline: none; border-color: var(--blue); }
.cp-pedido-agenda-editor-acoes { display: flex; gap: 8px; margin-top: 10px; }
.cp-pedido-agenda-editor-acoes .cp-acao { flex: 1; justify-content: center; padding: 9px 14px; font-size: var(--fs-sm); }
.cp-pedido-agenda-editor-acoes .cp-acao--principal { flex: 1.4; }

/* Pedidos: abas sublinhadas (mesmo padrão de Receitas), badge do filtro, FAB */
.ped-abas { display: grid; grid-template-columns: 1fr 1fr; margin-bottom: 12px; border-bottom: 1px solid var(--border); }
.ped-aba {
  position: relative; min-height: 44px; padding: 0 4px; border: 0; background: transparent; cursor: pointer;
  font: inherit; font-size: var(--fs-md); font-weight: 700; color: var(--muted); white-space: nowrap; transition: color var(--t);
}
.ped-aba-n { font-weight: 600; opacity: .8; }
.ped-aba::after {
  content: ''; position: absolute; left: 12%; right: 12%; bottom: -1px; height: 2px; border-radius: var(--r-xs) var(--r-xs) 0 0;
  background: var(--ink); transform: scaleX(0); transition: transform var(--t);
}
.ped-aba--ativa { color: var(--ink); }
.ped-aba--ativa::after { transform: scaleX(1); }
.ped-aba:active { background: rgba(62, 31, 27, .05); }
.ped-aba:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; border-radius: var(--r-s); }
.ped-filtro-badge {
  position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: var(--r-s);
  display: grid; place-items: center; background: var(--accent); color: var(--surface); font-size: var(--fs-2xs); font-weight: 800; line-height: 1;
  border: 2px solid var(--bg);
}
.ped-lista { gap: 12px; padding-bottom: 80px; }   /* respiro para o FAB não cobrir o último card */
.ped-fab {
  position: fixed; bottom: calc(20px + env(safe-area-inset-bottom)); right: var(--fab-right);
  z-index: 5; width: var(--fab-size); height: var(--fab-size); border-radius: 50%; border: 0; cursor: pointer;
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-3xl);
  background: var(--accent); color: var(--surface); box-shadow: 0 4px 14px rgba(62, 31, 27, .25); transition: transform var(--t);
}
.tp-corpo .ped-fab { bottom: var(--fab-bottom); }
.ped-fab:active { transform: scale(.92); }
.ped-fab:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .ped-aba::after, .ped-fab { transition: none; } }

/* Pedidos: lista no padrão do sistema (o restante vem de assets/lista-padrao.css) */
.cp-pedidos-corpo--lista { display: block; padding: 14px 16px calc(24px + env(safe-area-inset-bottom)); }
.pd-dir { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.pd-chip { padding: 2px 9px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; background: var(--gold-bg); color: var(--gold-dark); white-space: nowrap; }
.pd-chip.is-agendado { background: var(--blue-bg); color: var(--blue); }
.pd-chip.is-pronto { background: var(--green-bg); color: var(--green); }
.pd-junto .cp-acao { width: 100%; margin-top: 8px; justify-content: center; text-align: left; }
.pd-pronto-nota { margin: 8px 0 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--green-bg); color: var(--green); font-size: var(--fs-sm); font-weight: 700; line-height: 1.45; }
.pd-chip.is-entregue { background: var(--green-bg); color: var(--green); }
.pd-chip.is-atrasado { background: var(--red-bg); color: var(--red); }
.pd-chip.is-cancelado { background: var(--cream-deep); color: var(--muted); }
.pd-chip.is-pre_pedido { background: var(--orange-bg); color: var(--orange); }
.pd-motivos { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
.pd-motivo-chip { min-height: 44px; padding: 8px 16px; border-radius: var(--r-full); border: 1px solid var(--border); background: var(--surface); color: var(--ink); font: inherit; font-weight: 700; cursor: pointer; }
.pd-motivo-chip.sel { background: var(--brown-dark); border-color: var(--brown-dark); color: var(--cream); }
.pd-motivo-texto { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pd-motivo-texto input { min-height: 44px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); color: var(--ink); font: inherit; }
.pd-rodape-btn--perigo { background: var(--red); color: var(--surface); }
.pd-av--atraso { background: var(--red-bg); color: var(--red); }
.pd-av--cancelado { background: var(--cream-deep); color: var(--muted); }
.pd-sub--atraso { color: var(--red); }

/* Detalhe do pedido */
.pd-corpo { padding: 2px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
.pd-hero { display: flex; align-items: center; gap: 12px; padding: 4px 2px 0; }
.pd-hero-av { width: 48px; height: 48px; font-size: var(--fs-3xl); flex-shrink: 0; }
.pd-hero-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pd-hero-txt b { font-size: var(--fs-3xl); font-weight: 900; color: var(--brown-dark); line-height: 1.2; overflow-wrap: break-word; }
.pd-hero-txt span { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.pd-chip--grande { padding: 5px 12px; font-size: var(--fs-sm); align-self: flex-start; }
.pd-card { padding: 14px 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); }
.pd-card-tit { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--brown-mid); }
.pd-card-tit em { margin-left: auto; font-style: normal; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--muted); }
.pd-contato { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.pd-contato-info { display: flex; flex-direction: column; gap: 1px; }
.pd-contato-info small { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pd-contato-info b { font-family: var(--mono); font-size: var(--fs-lg); color: var(--brown-dark); }
.pd-zap { display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: var(--r-full); background: var(--green-bg); color: var(--green); font-size: var(--fs-sm); font-weight: 800; text-decoration: none; white-space: nowrap; }
.pd-linha { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; padding: 9px 0; border-bottom: 1px dashed var(--border); font-size: var(--fs-md); font-weight: 600; color: var(--muted); }
.pd-linha:last-child { border-bottom: 0; padding-bottom: 2px; }
.pd-linha > b { font-weight: 800; color: var(--text); text-align: right; }
.pd-linha--destaque { background: var(--green-bg); margin: 2px -8px; padding: 10px 8px; border-radius: var(--r-sm); border-bottom: 0; }
.pd-linha--total { border-bottom: 0; padding-top: 12px; }
.pd-linha--total span { font-weight: 800; color: var(--brown-dark); }
.pd-linha--total b { font-family: var(--mono); font-size: var(--fs-3xl); color: var(--brown); }
.pd-totais .pd-linha > b { font-family: var(--mono); }
.pd-vazio { color: var(--muted) !important; font-weight: 600 !important; }
.pd-verde { color: var(--green) !important; }
.pd-prazo { font-size: var(--fs-sm); font-weight: 800; padding: 3px 10px; border-radius: var(--r-full); }
.pd-prazo.ok { background: var(--green-bg); color: var(--green); }
.pd-prazo.atraso { background: var(--red-bg); color: var(--red); }
.pd-bloco { display: flex; flex-direction: column; gap: 2px; padding-top: 10px; font-size: var(--fs-md); color: var(--text); }
.pd-bloco small { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pd-item { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 4px 10px; padding: 10px 0; border-bottom: 1px dashed var(--border); }
.pd-item:last-child { border-bottom: 0; padding-bottom: 2px; }
.pd-item-qtd { min-width: 30px; font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; color: var(--brown); }
.pd-item-nome { flex: 1 1 140px; min-width: 0; overflow-wrap: break-word; word-break: normal; hyphens: none; display: flex; flex-direction: column; gap: 1px; font-size: var(--fs-lg); font-weight: 800; color: var(--text); }
.pd-item-nome small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.pd-item-subitens { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 0 10px; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.pd-item-subitens b { margin-right: 4px; }
.pd-item-val { flex: 0 1 auto; margin-left: auto; font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); white-space: nowrap; }
.pd-obs { font-size: var(--fs-md); line-height: 1.45; color: var(--text); white-space: pre-wrap; overflow-wrap: break-word; }
.pd-editor-campos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pd-editor-campos label { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pd-editor-campos em { font-style: normal; font-weight: 600; }
/* Rodapé fixo da folha do pedido: ação principal sempre à mão (item 15) */
.pd-rodape {
  flex: 0 0 auto; display: flex; gap: 8px;
  padding: 10px 16px max(12px, env(safe-area-inset-bottom));
  background: var(--bg); border-top: 1px solid var(--border);
}
.pd-rodape .pd-rodape-btn {
  flex: 1 1 0; min-width: 0; min-height: 50px; padding: 6px 10px;
  font-size: var(--fs-md); line-height: 1.15; text-align: center;
}
.pd-rodape .pd-rodape-btn--principal { flex: 1.35 1 0; font-size: var(--fs-lg); font-weight: 800; }
.pd-rodape .pd-rodape-btn--cancelar { flex: 0 0 auto; }
.pd-rodape .pd-rodape-btn--mais { flex: 0 0 58px; flex-direction: column; gap: 1px; padding: 4px 2px; font-size: var(--fs-xs); }
.pd-rodape .pd-rodape-btn--mais i { font-size: var(--fs-xl); }
.pd-acoes-linha { display: flex; gap: 8px; }
.pd-prod-cab { display: flex; align-items: center; gap: 8px; width: 100%; margin: 0; padding: 0; background: none; border: 0; font: inherit; text-align: left; cursor: pointer; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--brown-mid); }
.pd-prod-cab em { margin-left: auto; min-width: 0; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; text-align: right; font-style: normal; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--muted); }
.pd-prod-seta { flex: 0 0 auto; font-size: var(--fs-sm); color: var(--muted); }
.pd-prod-corpo { margin-top: 10px; }
.pd-prod-nota { margin: 0 0 4px; font-size: var(--fs-sm); }
.pd-prod-acoes { display: flex; gap: 8px; margin-top: 12px; }
.pd-prod-linha { flex-wrap: wrap; align-items: center; }
.pd-prod-linha > span:first-child { flex: 1 1 140px; min-width: 0; color: var(--text); overflow-wrap: break-word; word-break: normal; hyphens: none; }
.pd-prod-linha small { display: block; font-size: var(--fs-xs); color: var(--muted); font-weight: 600; }
.pd-falta { color: var(--red); }
.pd-auto-btn { flex-basis: 100%; text-align: right; background: none; border: 0; padding: 2px 0 0; font-size: var(--fs-xs); font-weight: 700; color: var(--brown); text-decoration: underline; }

.pd-item-pronta { color: var(--green); font-weight: 700; }
.pd-prontas { margin-bottom: 12px; padding: 10px 12px; border-radius: var(--r-md); background: var(--green-bg); }
.pd-prontas-tit { font-size: var(--fs-sm); font-weight: 800; color: var(--green); margin-bottom: 4px; }
.pd-pronta-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; font-size: var(--fs-md); font-weight: 600; }
.pd-pronta-linha small { display: block; font-size: var(--fs-xs); color: var(--muted); font-weight: 600; }
.pd-aviso-prontas { margin: 8px 0 0; font-size: var(--fs-xs); font-weight: 700; line-height: 1.45; color: var(--brown-dark); }

.pd-prod-acoes .cp-acao { min-height: 46px; min-width: 0; font-size: var(--fs-md); white-space: nowrap; }
.pd-prod-acoes .cp-acao--principal { flex: 1.5; }
.pd-acoes-linha .cp-acao { flex: 1; justify-content: center; min-height: 44px; }
.pd-acoes-linha--perigo { margin-top: 4px; }

.pd-custos-corpo { margin-top: 6px; }
.pd-custos-sub { margin: 12px 0 2px; font-size: var(--fs-xs); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--accent); }
.pd-linha--insumo { font-size: var(--fs-sm); padding: 7px 0; }
.pd-custos .pd-linha small { font-weight: 600; color: var(--muted); }

.pd-item-kit { color: var(--accent) !important; font-weight: 700 !important; }

.pd-custos-ver { display: flex; align-items: center; gap: 6px; margin: 10px 0 2px; padding: 0; background: none; border: 0; font: inherit; font-size: var(--fs-sm); font-weight: 800; color: var(--accent); cursor: pointer; }
</style>
