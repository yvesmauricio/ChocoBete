<template>
  <div class="tab-insumos">
    <div class="tab-hdr est-hdr">
      <EstoqueTitulo :carregado="!s.loading" :qtd-repor="qtdRepor" :subtitulo="listaFiltrada.length + (listaFiltrada.length === 1 ? ' item' : ' itens')" @ver-repor="filtro = 'acabando'" />
      <EstoqueBusca v-model="busca" />
      <EstoqueChips :itens="chipsFiltro" :model-value="filtro" @alternar="alternarFiltro" />
    </div>

    <section class="tab-content lista-cartao">
      <div v-if="s.loading" class="loading-box"><div class="spinner spinner-sm"></div></div>

      <template v-else-if="listaFiltrada.length">
        <!-- Cabeçalho de colunas (só aparece no layout de desktop) -->
        <div class="tbl-head tbl-head--insumos" aria-hidden="true">
          <span class="th-main">Ingrediente</span>
          <span class="th-cols"><span>Compra</span><span>Estoque</span><span>Mínimo</span><span>Status</span></span>
        </div>
        <AppListRow
          v-for="p in listaFiltrada"
          :key="p.uuid"
          :id="p.uuid"
          @click="abrir(p)"
          @mousedown="lpStart($event, p)"
          @mouseup="lpCancel"
          @mouseleave="lpCancel"
          @touchstart="lpStart($event, p)"
          @touchend="lpCancel"
          @touchmove="lpCancel"
          :chevron="false"
          :titulo="p.nome"
        >
          <template #icon>
            <FotoInsumo
              :uuid="p.uuid"
              :v="p.foto_v || 0"
              :class="{ 'estoque-foto-preview': p.foto_v }"
              :role="p.foto_v ? 'button' : undefined"
              :tabindex="p.foto_v ? 0 : undefined"
              :aria-label="p.foto_v ? 'Ampliar foto de ' + p.nome : undefined"
              @click="abrirFotoProduto(p, $event)"
              @keydown.enter="abrirFotoProduto(p, $event)"
              @keydown.space="abrirFotoProduto(p, $event)"
              @mousedown="pararGestosFotoProduto(p, $event)"
              @touchstart="pararGestosFotoProduto(p, $event)"
            >
              <div class="ing-icon" :class="p.tipo === 'embalagem' ? 'badge-orange' : 'badge-muted'">
                <i :class="p.tipo === 'embalagem' ? 'fas fa-box' : 'fas fa-mortar-pestle'"></i>
              </div>
            </FotoInsumo>
          </template>
          <template #title>{{ p.nome }}</template>
          <template #sub>
            <span class="ing-preco">{{ RS(p.custo_por_unidade || 0) }}</span>
            <button
              v-if="statusValidade(p)"
              type="button"
              class="est-alerta-validade"
              :class="statusValidade(p).nivel === 'vencido' ? 'vencido' : 'aviso'"
              :aria-label="statusValidade(p).texto + ' — ver validade de ' + p.nome"
              :title="statusValidade(p).texto"
              @click.stop="abrir(p)"
              @mousedown.stop
              @touchstart.stop
            ><i class="fas fa-exclamation" aria-hidden="true"></i></button>
          </template>
          <!-- Direita: quantidade no celular; no desktop, as colunas da tabela. -->
          <template #right>
            <span class="est-qtd" :class="{ 'c-red': precisaRepor(p) }">{{ fmtQ(p.estoque_atual, p.unidade_base) }}</span>
            <div class="row-cols row-cols--insumos">
              <span class="rc rc-num">{{ RS(p.custo_por_unidade || 0) }}</span>
              <span class="rc rc-num">{{ fmtQ(p.estoque_atual, p.unidade_base) }}</span>
              <span class="rc rc-num rc-muted">{{ fmtQ(p.estoque_minimo || 0, p.unidade_base) }}</span>
              <span class="rc">
                <button
                  v-if="precisaRepor(p)"
                  type="button"
                  class="est-repor"
                  :aria-label="'Repor ' + p.nome"
                  @click.stop="repor(p)"
                  @mousedown.stop
                  @touchstart.stop
                ><i class="fas fa-plus" aria-hidden="true"></i> Repor</button>
                <span v-else class="badge badge-green"><i class="fas fa-check"></i> Ok</span>
                <span v-if="statusValidade(p)" class="badge" :class="statusValidade(p).nivel === 'vencido' ? 'badge-red' : 'badge-orange'" style="margin-left:4px">
                  <i class="fas fa-hourglass-end"></i> {{ statusValidade(p).texto }}
                </span>
              </span>
            </div>
          </template>
          <template #actions>
            <button class="swipe-btn edit" @click="abrir(p)">
              <i class="fas fa-pencil"></i>
              <span>Editar</span>
            </button>
            <button class="swipe-btn estornar" @click="abrirAjuste(p)">
              <i class="fas fa-sliders"></i>
              <span>Ajustar</span>
            </button>
            <button class="swipe-btn print" @click="abrirHistorico(p)">
              <i class="fas fa-chart-line"></i>
              <span>Histórico</span>
            </button>
            <button class="swipe-btn festa" @click="abrirSimulador(p)">
              <i class="fas fa-calculator"></i>
              <span>Simular</span>
            </button>
            <button class="swipe-btn copy" @click="duplicar(p)">
              <i class="fas fa-copy"></i>
              <span>Duplicar</span>
            </button>
            <button class="swipe-btn del" @click="excluir(p)">
              <i class="fas fa-trash"></i>
              <span>Excluir</span>
            </button>
          </template>
        </AppListRow>
      </template>

      <div v-else-if="filtrosAtivos" class="empty">
        <i class="fas fa-filter-circle-xmark"></i>
        <h3>Nada neste filtro</h3>
        <button class="btn btn-secondary mt-12" @click="limparFiltros">
          <i class="fas fa-rotate-left"></i> Limpar filtros
        </button>
      </div>

      <div v-else class="empty">
        <i class="fas fa-box-open"></i>
        <h3>Nenhum item no estoque</h3>
        <button class="btn btn-primary mt-12" @click="abrir(null)">
          <i class="fas fa-plus"></i> Novo Ingrediente
        </button>
      </div>
    </section>

    <!-- Modal Detalhe/Edição -->
    <BaseModal v-if="modal === 'detalhe'" :title="!form.uuid ? 'Novo item' : (form.nome || 'Item')" :eyebrow="!form.uuid ? 'Estoque · Novo item' : (editando ? 'Estoque · Editando item' : 'Estoque · Item')" @close="fecharDetalhe">
      <template #acao>
        <span v-if="foiAlterado" class="badge badge-orange selo-nao-salvo" role="status">Não salvo</span>
      </template>
      <!-- Topo fixo: só o que se calcula ou exige atenção -->
      <div class="item-fixo">
        <dl class="item-resumo">
          <div><dt>Custo/{{ custoPor100 ? '100 ' : '' }}{{ form.unidade_base }}</dt><dd>{{ fmtCustoUn(custoPor100 || custoUnitario) }}</dd></div>
          <div :class="{ alerta: abaixoDoMinimo }"><dt>{{ abaixoDoMinimo ? 'Repor' : 'Em estoque' }}</dt><dd>{{ fmtQ(form.estoque_atual || 0) }} {{ form.unidade_base }}</dd></div>
          <div v-if="form.validade" :class="{ alerta: form.validade < new Date().toLocaleDateString('sv-SE') }"><dt>Validade</dt><dd>{{ form.validade.split('-').reverse().join('/') }}</dd></div>
        </dl>
      </div>

      <div v-if="!editando && statusValidade(form)" class="banner-validade" :class="statusValidade(form).nivel">
        <i class="fas fa-triangle-exclamation" aria-hidden="true"></i>
        <span><strong>{{ statusValidade(form).texto }}</strong> · validade {{ formatarDataBR(form.validade) }}<template v-if="statusValidade(form).nivel === 'vencido'"> · o alerta fica até o saldo vencido zerar, mesmo comprando de novo</template></span>
      </div>
      <div v-if="editando" class="banner-edicao"><i class="fas fa-pen" aria-hidden="true"></i> {{ form.uuid ? 'Você está editando' : 'Novo item' }} — nada salva até tocar em Salvar.</div>
      <!-- Ordem de preenchimento: o que é → como se compra → quanto tem -->
      <fieldset class="ficha-campos" :disabled="!editando">
      <div class="item-blocos" :class="{ 'modo-leitura': !editando }">
        <div class="form-section bloco-ident">
          <div class="form-section-label"><i class="fas fa-tag"></i> Identificação</div>
          <div class="ident-linha">
          <button type="button" class="item-foto" aria-label="Foto do item" @click="menuFoto = !menuFoto">
            <img v-if="fotoPrevia" :src="fotoPrevia" alt="Foto do item" />
            <FotoInsumo v-else-if="form.uuid && form.foto_v && !fotoRemover" :uuid="form.uuid" :v="form.foto_v" :tamanho="56">
              <i class="fas fa-camera"></i>
            </FotoInsumo>
            <i v-else class="fas fa-camera"></i>
          </button>
          <div class="fg ident-nome">
            <label class="label label-req" for="est-nome">Nome</label>
            <input id="est-nome" v-model="form.nome" class="input" :class="{ 'input-erro': erroNome, 'input-tremer': tremer }" :aria-invalid="erroNome" :aria-describedby="erroNome ? 'est-nome-erro' : undefined" @input="limparErro" @animationend="tremer = false" placeholder="Ex: Chocolate Meio Amargo" autocomplete="off" />
          </div>
          </div>
          <p v-if="erroNome" id="est-nome-erro" class="erro-campo" role="alert">Informe o nome do item</p>
        <div v-show="menuFoto" class="item-foto-menu">
          <!-- capture="environment": no celular abre direto a câmera traseira -->
          <input ref="inputCamera" type="file" accept="image/*" capture="environment" hidden @change="aoEscolherFoto" />
          <input ref="inputGaleria" type="file" accept="image/*" hidden @change="aoEscolherFoto" />
          <button type="button" class="btn btn-secondary btn-sm" :disabled="processandoFoto" @click="inputCamera.click()">
            <i class="fas fa-camera"></i> Câmera
          </button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="processandoFoto" @click="inputGaleria.click()">
            <i class="fas fa-image"></i> Galeria
          </button>
          <button v-if="temFotoNaTela" type="button" class="btn btn-secondary btn-sm" :disabled="processandoFoto" @click="editarFotoAtual">
            <i class="fas fa-crop-simple"></i> Editar
          </button>
          <button v-if="temFotoNaTela" type="button" class="btn btn-ghost btn-sm" @click="removerFotoDoForm">Remover</button>
        </div>
        <p v-if="processandoFoto" class="hint item-foto-info">Preparando a foto…</p>
        <p v-else-if="fotoInfo" class="hint item-foto-info">{{ fotoInfo }}</p>
          <div class="fg">
            <span class="label">Tipo</span>
            <div class="tipo-seg" role="group" aria-label="Tipo do item">
              <button type="button" :class="{ on: form.tipo === 'insumo' }" :aria-pressed="form.tipo === 'insumo'" @click="form.tipo = 'insumo'">Ingrediente</button>
              <button type="button" :class="{ on: form.tipo === 'embalagem' }" :aria-pressed="form.tipo === 'embalagem'" @click="form.tipo = 'embalagem'">Embalagem</button>
            </div>
          </div>
        </div>
        <div class="form-section bloco-custos">
          <div class="form-section-label"><i class="fas fa-balance-scale"></i> Compra</div>
          <div class="compra-grid">
            <div class="fg">
              <label class="label" for="est-preco">Paguei</label>
              <div class="input-with-prefix">
                <span class="input-prefix">R$</span>
                <input id="est-preco" :value="maskMoney(form.custo_por_unidade)" @input="e => form.custo_por_unidade = parseMoney(e.target.value)" inputmode="numeric" class="input input-prefixed" />
              </div>
            </div>
            <div class="fg">
              <label class="label" for="est-fator">Por</label>
              <input id="est-fator" v-model.number="form.fator_conversao" @input="fatorEditado = true" @change="inteirar('fator_conversao')" class="input" type="number" inputmode="numeric" step="any" aria-label="Quantidade na embalagem" />
            </div>
            <div class="fg">
              <label class="label" for="est-unidade">Unidade</label>
              <select id="est-unidade" v-model="form.unidade_base" class="input" aria-label="Unidade base">
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="un">un</option>
                <option value="cm">cm</option>
                <option value="kg">kg</option>
              </select>
            </div>
          </div>
          <p v-if="editando" class="custo-resultado">{{ textoCustoCalculado }} <small>(custo de reposição: preço da última compra)</small></p>
          <p v-if="editando && form.uuid" class="hint">Trocar a unidade de um item com estoque ou usado em receitas é bloqueado ao salvar, para não multiplicar custo e baixa sem converter.</p>
          <div class="custo-card valor-hint" v-if="form.unidade_base === 'cm'">
            <i class="fas fa-ruler custo-ico"></i>
            <span>Informe o rolo em centímetros: 10 m = <strong>1000</strong>.</span>
          </div>
        </div>

        <div class="form-section bloco-gestao">
          <div class="form-section-label">
            <i class="fas fa-warehouse"></i> Estoque
            <CampoAjuda>O estoque é baixado automaticamente ao finalizar produções na tela Produzir. Aumentar o saldo aqui conta como compra no histórico de preços; para corrigir o saldo sem lançar compra, use Ajustar estoque.</CampoAjuda>
          </div>
            <div class="fg">
              <label class="label" for="est-atual">Estoque atual</label>
              <div class="input-with-suffix"><input id="est-atual" v-model.number="form.estoque_atual" @change="inteirar('estoque_atual')" class="input" type="number" min="0" inputmode="numeric" step="any" /><span class="input-suffix">{{ form.unidade_base }}</span></div>
            </div>
          <button v-if="form.uuid" type="button" class="btn btn-secondary btn-ajustar" @click="ajustarDoFormulario">Ajustar estoque sem lançar compra</button>

          <div id="est-mais">
            <div class="mais-grid">
              <div class="fg">
                <label class="label" for="est-min">Mínimo ideal</label>
                <div class="input-with-suffix"><input id="est-min" v-model.number="form.estoque_minimo" @change="inteirar('estoque_minimo')" class="input" type="number" min="0" inputmode="numeric" step="any" /><span class="input-suffix">{{ form.unidade_base }}</span></div>
              </div>
              <div v-if="editando || form.validade" class="fg">
                <label class="label" for="est-validade">Validade <span class="label-opt">(opcional)</span></label>
                <input id="est-validade" v-model="form.validade" class="input" type="date" />
              </div>
            </div>
          <button v-if="editando || form.compra_por_valor" type="button" class="valor-toggle" :class="{ active: form.compra_por_valor }" @click="form.compra_por_valor = !form.compra_por_valor">
            <div class="valor-toggle-txt">
              <strong>Eu peço por valor</strong>
              <span>Na lista de compras sai como "~R$", não em peso</span>
            </div>
            <span class="switch"><span class="switch-knob"></span></span>
          </button>
          </div>
        </div>

      </div>
      </fieldset>

      <template #foot>
        <button v-if="form.uuid && editando" class="btn btn-danger btn-icon-only" aria-label="Excluir item" @click="excluir(form)"><i class="fas fa-trash"></i></button>
        <template v-if="!editando">
          <button class="btn btn-secondary" @click="fecharDetalhe">Fechar</button>
          <button class="btn btn-accent" @click="editando = true"><i class="fas fa-pen" aria-hidden="true"></i> Editar</button>
        </template>
        <template v-else>
          <button class="btn btn-secondary" @click="cancelarEdicao">Cancelar</button>
          <button class="btn btn-primary" @click="salvar">Salvar</button>
        </template>
      </template>
    </BaseModal>
    <EditorFoto v-if="fotoEmEdicao && modal === 'detalhe'" :src="fotoEmEdicao" :saida="640" @cancelar="fotoEmEdicao = ''" @aplicar="aplicarFotoEditada" />

    <!-- ─── Modal Ajustar estoque (sem compra, sem efeito financeiro) ─── -->
    <Teleport to="body">
      <div v-if="modalAjuste" class="bottom-sheet-overlay" @click.self="fecharAjuste">
        <div class="lc-modal aj-modal">
          <div class="lc-modal-hdr">
            <span class="lc-modal-titulo">
              <button v-if="ajPasso === 2" type="button" class="lc-modal-close" aria-label="Voltar" @click="ajPasso = 1"><i class="fas fa-arrow-left"></i></button>
              <i v-else class="fas fa-sliders"></i>
              {{ ajPasso === 1 ? 'Ajustar estoque' : tipoAjusteAtual.label }}
              <CampoAjuda :key="ajPasso + ajTipo">
                <template v-if="ajPasso === 1">Corrige só o saldo. Não vira compra nem mexe no financeiro, no histórico de preços ou no custo das produções.</template>
                <template v-else>{{ tipoAjusteAtual.ajuda }}</template>
              </CampoAjuda>
            </span>
            <button class="lc-modal-close" @click="fecharAjuste"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="lc-modal-body">
            <div class="aj-saldo">
              <strong>{{ modalAjuste.nome }}</strong>
              <span>Saldo no sistema: <b>{{ fmtQ(modalAjuste.estoque_atual || 0, modalAjuste.unidade_base) }}</b></span>
            </div>

            <div v-if="ajPasso === 1" class="option-grid">
              <button v-for="t in TIPOS_AJUSTE" :key="t.id" type="button" class="option-card" @click="escolherTipoAjuste(t.id)">
                <i class="fas option-ico" :class="t.icone"></i>
                <span class="option-label">{{ t.label }}</span>
              </button>
            </div>

            <template v-else>
            <div class="fg">
              <label class="label">{{ tipoAjusteAtual.pergunta }}</label>
              <div class="input-with-suffix">
                <input v-model.number="ajValor" @change="inteirarAjuste" class="input" type="number" inputmode="numeric" min="0" step="any" />
                <span class="input-suffix">{{ modalAjuste.unidade_base }}</span>
              </div>
            </div>

            <div v-if="ajTipo === 'retirada'" class="fg">
              <span class="label">Motivo</span>
              <div class="option-grid option-grid-2">
                <button
                  v-for="m in MOTIVOS_RETIRADA"
                  :key="m"
                  type="button"
                  class="option-card"
                  :class="{ active: ajMotivo === m }"
                  :aria-pressed="ajMotivo === m"
                  @click="ajMotivo = m"
                >
                  <span class="option-label">{{ m }}</span>
                </button>
              </div>
            </div>

            <div class="fg">
              <label class="label">Observação (opcional)</label>
              <input v-model="ajObs" class="input" maxlength="120" placeholder="Ex.: meu filho pegou um punhado" />
            </div>

            <div v-if="ajPrev.valido" class="aj-prev">
              <div><span>Saldo</span><strong>{{ fmtQ(modalAjuste.estoque_atual || 0, modalAjuste.unidade_base) }} → {{ fmtQ(ajPrev.saldoDepois, modalAjuste.unidade_base) }}</strong></div>
              <div v-if="ajPrev.delta < 0"><span>Valor estimado que saiu</span><strong>{{ R$(ajPrev.custo) }}</strong></div>
              <small v-if="ajPrev.limitado">Você informou mais do que o saldo; o estoque fica em zero.</small>
            </div>

            <button class="btn btn-primary" :disabled="!ajPrev.valido || ajSalvando" @click="confirmarAjuste">
              <i class="fas fa-check"></i> Confirmar ajuste
            </button>
            </template>

            <details v-if="ajPasso === 1 && ajHistorico.length" class="aj-hist">
              <summary class="aj-hist-tit">
                Ajustes anteriores ({{ ajHistorico.length }})
                <small v-if="perdasMesAjuste > 0">Saiu neste mês (estimado): {{ R$(perdasMesAjuste) }}</small>
              </summary>
              <div v-for="a in ajHistorico.slice(0, 10)" :key="a.id" class="lc-hist-row aj-hist-row">
                <span class="lc-hist-data">{{ new Date(a.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' }) }}</span>
                <span class="aj-delta" :class="a.delta < 0 ? 'aj-neg' : 'aj-pos'">{{ a.delta > 0 ? '+' : '−' }}{{ fmtQ(Math.abs(a.delta), a.unidade) }}</span>
                <span class="aj-hist-sub">{{ a.motivo }}<template v-if="a.obs"> · {{ a.obs }}</template><template v-if="a.delta < 0 && a.valor_estimado"> · ≈ {{ R$(Math.abs(a.valor_estimado)) }}</template></span>
              </div>
            </details>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ─── Modal Histórico de Preços ──────────────────────────── -->
    <Teleport to="body">
      <div v-if="modalHistorico" class="bottom-sheet-overlay" @click.self="modalHistorico = null">
        <div class="lc-modal">
          <div class="lc-modal-hdr">
            <span class="lc-modal-titulo"><i class="fas fa-chart-line"></i> {{ modalHistorico.nome }}</span>
            <button class="lc-modal-close" @click="modalHistorico = null"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="lc-modal-body">
            <div v-if="loadingHistorico" class="loading-box"><div class="spinner spinner-sm"></div></div>
            <template v-else-if="historicoPrecos.length === 0">
              <div class="lc-hist-empty">
                <i class="fas fa-clock-rotate-left"></i>
                <p>Nenhum registro ainda.<br>O histórico é criado a cada compra (entrada de estoque) ou alteração de preço.</p>
              </div>
            </template>
            <template v-else>
              <div class="lc-hist-resumo">
                <div class="lc-hist-kpi">
                  <span class="lc-hist-kpi-lbl">Atual</span>
                  <span class="lc-hist-kpi-val">{{ fmtPrecoBase(pbHist(historicoPrecos[historicoPrecos.length-1]), modalHistorico.unidade_base) }}</span>
                </div>
                <div class="lc-hist-kpi" v-if="historicoPrecos.length > 1">
                  <span class="lc-hist-kpi-lbl">Variação</span>
                  <span class="lc-hist-kpi-val" :class="variacaoPreco >= 0 ? 'c-red' : 'c-green'">
                    {{ variacaoPreco >= 0 ? '+' : '' }}{{ variacaoPreco.toFixed(1) }}%
                  </span>
                </div>
              </div>
              <div class="lc-hist-chart-wrap">
                <svg class="lc-hist-svg" viewBox="0 0 300 90" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="barGradIns" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="var(--brown)" stop-opacity="0.9"/>
                      <stop offset="100%" stop-color="var(--brown)" stop-opacity="0.3"/>
                    </linearGradient>
                  </defs>
                  <template v-for="(h, idx) in historicoPrecos" :key="idx">
                    <rect
                      :x="idx * (300 / historicoPrecos.length) + 3"
                      :y="90 - (pbHist(h) / maxPrecoHist * 75)"
                      :width="(300 / historicoPrecos.length) - 6"
                      :height="(pbHist(h) / maxPrecoHist * 75)"
                      rx="3" fill="url(#barGradIns)"
                    />
                  </template>
                </svg>
              </div>
              <div class="lc-hist-tabela">
                <div v-for="(h, idx) in [...historicoPrecos].reverse()" :key="idx" class="lc-hist-row" style="flex-wrap:wrap;row-gap:3px">
                  <span class="lc-hist-data">{{ new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' }) }}</span>
                  <span class="lc-hist-qtd" v-if="h.quantidade_comprada">+{{ fmtQ(h.quantidade_comprada, modalHistorico?.unidade_base) }}</span>
                  <span class="lc-hist-preco">{{ fmtPrecoBase(pbHist(h), modalHistorico?.unidade_base) }}</span>
                  <span style="flex-basis:100%;font-size: var(--fs-sm);color:var(--muted)">
                    <template v-if="h.valor_pago > 0">Pago {{ R$(h.valor_pago) }}<template v-if="h.estoque_apos != null"> · </template></template>
                    <template v-if="h.estoque_apos != null">Estoque ficou {{ fmtQ(h.estoque_apos, modalHistorico?.unidade_base) }}</template>
                    <template v-if="h.validade"><template v-if="h.valor_pago > 0 || h.estoque_apos != null"> · </template>Validade {{ formatarDataBR(h.validade) }}</template>
                  </span>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ─── Modal "Quanto dá pra fazer?" ───────────────────────── -->
    <Teleport to="body">
      <div v-if="modalSimulador" class="bottom-sheet-overlay" @click.self="fecharSimulador">
        <div class="lc-modal">
          <div class="lc-modal-hdr">
            <span class="lc-modal-titulo"><i class="fas fa-calculator"></i> Quanto dá pra fazer?</span>
            <button class="lc-modal-close" @click="fecharSimulador"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="lc-modal-body">
            <div class="fg">
              <label class="label">Quanto de {{ modalSimulador.nome }} eu tenho?</label>
              <div class="input-with-suffix">
                <input v-model.number="simQtd" @change="simQtd = arredondar(simQtd, casasEstoque(modalSimulador.unidade_base))" class="input" type="number" inputmode="numeric" min="0" step="any" />
                <span class="input-suffix">{{ modalSimulador.unidade_base }}</span>
              </div>
            </div>

            <div class="fg mt-14">
              <label class="label">Com qual receita?</label>
              <div class="search-wrap">
                <i class="fas fa-search search-icon"></i>
                <input v-model="simBusca" class="search-input" type="search" placeholder="Buscar receita..." />
              </div>
            </div>

            <div class="picker-list mt-10 sim-picker-list">
              <div
                v-for="item in simReceitasFiltradas"
                :key="item.receita.uuid"
                class="picker-row"
                :class="{ active: simReceitaSelecionada?.uuid === item.receita.uuid }"
                @click="simReceitaSelecionada = item.receita"
              >
                <i class="fas fa-mortar-pestle picker-tipo-badge"></i>
                <div class="picker-row-info">
                  <div class="picker-row-nome">{{ item.receita.nome }}</div>
                  <div class="picker-row-sub">
                    {{ item.uso > 0 ? `Usa ${fmtQ(item.uso, modalSimulador.unidade_base)} de ${modalSimulador.nome} por un.` : `Não usa ${modalSimulador.nome}` }}
                  </div>
                </div>
                <i v-if="simReceitaSelecionada?.uuid === item.receita.uuid" class="fas fa-check-circle c-gold"></i>
              </div>
              <div v-if="!simReceitasFiltradas.length" class="picker-vazio">Nenhuma receita encontrada</div>
            </div>

            <!-- Escopo: só faz sentido perguntar se a receita tem algum ingrediente marcado como Casca -->
            <div v-if="simReceitaSelecionada && simPapelDisponivel" class="fg mt-14">
              <label class="label">Contar {{ modalSimulador.nome }} só na...</label>
              <div class="option-grid sim-escopo-grid">
                <button type="button" class="option-card" :class="{ active: simPapel === 'casca' }" @click="simPapel = 'casca'">
                  <i class="fas fa-cookie option-ico"></i>
                  <span class="option-label">Casca</span>
                </button>
                <button type="button" class="option-card" :class="{ active: simPapel === 'recheio' }" @click="simPapel = 'recheio'">
                  <i class="fas fa-heart option-ico"></i>
                  <span class="option-label">Recheio</span>
                </button>
                <button type="button" class="option-card" :class="{ active: simPapel === 'inteira' }" @click="simPapel = 'inteira'">
                  <i class="fas fa-layer-group option-ico"></i>
                  <span class="option-label">Receita toda</span>
                </button>
              </div>
            </div>

            <!-- Resultado -->
            <div v-if="simReceitaSelecionada" class="sim-resultado">
              <template v-if="simUsoPorUnidade > 0">
                <div class="sim-resultado-num">{{ simUnidadesPossiveis }}</div>
                <div class="sim-resultado-label">
                  {{ simPapel === 'casca' ? 'casca(s)/cobertura(s)' : simPapel === 'recheio' ? 'recheio(s)' : (simUnidadesPossiveis === 1 ? 'unidade' : 'unidades') }} de {{ simReceitaSelecionada.nome }}
                </div>
                <div class="sim-resultado-sobra" v-if="simSobra > 0">
                  Sobra {{ fmtQ(simSobra, modalSimulador.unidade_base) }} de {{ modalSimulador.nome }}
                </div>

                <!-- Complemento: pra rechear (ou pra cobrir, se o escopo foi recheio) essas unidades -->
                <div v-if="simNecessidadesComplementares.length" class="sim-complemento">
                  <div class="sim-complemento-titulo">
                    Pra {{ simPapel === 'casca' ? 'rechear' : 'cobrir' }} essas {{ simUnidadesPossiveis }}, vai precisar de:
                  </div>
                  <div v-for="item in simNecessidadesComplementares" :key="item.id" class="sim-complemento-item">
                    <span>{{ item.nome }}</span>
                    <span class="fw700">{{ fmtQ(item.total, item.unidade) }}</span>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="sim-resultado-vazio">
                  <i class="fas fa-circle-info"></i>
                  {{ simReceitaSelecionada.nome }} não usa {{ modalSimulador.nome }}{{ simPapel !== 'inteira' ? ` n${simPapel === 'casca' ? 'a casca' : 'o recheio'}` : ' (nem em bases/recheios)' }} — não dá pra calcular.
                </div>
              </template>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <ModalCompra
      :modal-preco="modalPreco"
      :fechar-modal-preco="fecharModalPreco"
      :on-preco-emb-input="onPrecoEmbInput"
      :on-frac-valor-input="onFracValorInput"
      :bloquear-letras="bloquearLetras"
      :calc-fracionado="calcFracionado"
      :confirmar-preco-emb="confirmarPrecoEmb"
      :confirmar-preco-frac="confirmarPrecoFrac"
      v-model:modo-preco="modoPreco"
      v-model:preco-emb-input="precoEmbInput"
      v-model:preco-emb-calculado="precoEmbCalculado"
      v-model:frac-valor="fracValor"
      v-model:frac-qtd="fracQtd"
      v-model:frac-resultado="fracResultado"
      v-model:qtd-entrada-input="qtdEntradaInput"
    />

    <Teleport to="body">
      <div v-if="fotoAmpliada" class="estoque-foto-overlay" @click.self="fotoAmpliada = null">
        <div class="estoque-foto-visualizador" role="dialog" aria-modal="true" aria-label="Foto ampliada do item">
          <button type="button" class="estoque-foto-fechar" aria-label="Fechar imagem" @click="fotoAmpliada = null">
            <i class="fas fa-xmark"></i>
          </button>
          <img :src="fotoAmpliada.src" :alt="fotoAmpliada.alt" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { precisaRepor } from '../modules/painelSugestoes.js'
import { ref, computed, reactive, onMounted, inject, watch } from 'vue'
import { useStore } from '../store.js'
import { R$, normalizar, maskMoney, parseMoney, fmtQtd as fmtQ, precoBaseHistorico, fmtPrecoBase, arredondar, casasEstoque } from '../utils.js'
import BaseModal from '../components/BaseModal.vue'
import AppListRow from '../components/AppListRow.vue'
import EstoqueTitulo from '../components/estoque/EstoqueTitulo.vue'
import EstoqueBusca from '../components/estoque/EstoqueBusca.vue'
import EstoqueChips from '../components/estoque/EstoqueChips.vue'
import CampoAjuda from '../components/receitas/CampoAjuda.vue'
import { useModalStack } from '../composables/useModalStack.js'
import { useFormProtegido, historicoAssentar } from '../composables/useFormProtegido.js'
import { useConfirm } from '../composables/useConfirm.js'
import ModalCompra from '../components/ModalCompra.vue'
import FotoInsumo from '../components/FotoInsumo.vue'
import EditorFoto from '../components/EditorFoto.vue'
import { redimensionarImagem } from '../composables/useCardapio.js'
import { comprimirFoto, salvarFoto, removerFoto, enviarFotosPendentes, limparFotosOrfas, urlDaFoto } from '../services/fotosInsumos.js'
import { useModalCompra } from '../composables/useModalCompra.js'
import { statusValidade, formatarDataBR } from '../modules/validade.js'
import { TIPOS_AJUSTE, MOTIVOS_RETIRADA, calcularAjuste, lerAjustes, registrarAjuste, totalPerdasMes } from '../composables/useAjusteEstoque.js'

const s = useStore()

// ── FAB ─────────────────────────────────────────────────────
const registerFab   = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const _fabConfig = { icon: 'fas fa-plus', label: 'Novo Insumo', action: () => abrir(null) }
onMounted(() => { if (s.tab === 'insumos') registerFab?.(_fabConfig, 'insumos') })
watch(() => s.tab, (tab) => {
  if (tab === 'insumos') registerFab?.(_fabConfig, 'insumos')
  else unregisterFab?.('insumos')
})
const { modal, abrirModal, fecharModal } = useModalStack()
const menuFoto = ref(false)
watch(() => modal.value, () => { menuFoto.value = false; fotoEmEdicao.value = '' })
const confirm = useConfirm()
const {
  modalPreco,
  modoPreco,
  precoEmbInput,
  precoEmbCalculado,
  fracValor,
  fracQtd,
  fracResultado,
  qtdEntradaInput,
  abrirModalPreco,
  fecharModalPreco,
  onPrecoEmbInput,
  onFracValorInput,
  bloquearLetras,
  calcFracionado,
  confirmarPrecoEmb,
  confirmarPrecoFrac,
} = useModalCompra()

const busca = ref('')
const filtro = ref('todos')   // todos | acabando | vencendo | insumo | embalagem

// Moeda com o prefixo (R$() devolve só o número) e custo unitário com precisão:
// R$ 3,95 por 1.000 g = R$ 0,00395/g, que aparecia como "0,00" com 2 casas.
const RS = (v) => 'R$\u00a0' + R$(v)
const fmtCustoUn = (v) => {
  const n = Number(v) || 0
  const dec = n > 0 && n < 1 ? 4 : 2
  return 'R$\u00a0' + n.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
}
const custoUnitario = computed(() => s.getPrecoUnitarioInsumo(form))
const custoPor100 = computed(() =>
  ['g', 'ml'].includes(form.unidade_base) && custoUnitario.value > 0 ? custoUnitario.value * 100 : 0
)
// Frase de custo calculado da edição, igual ao mockup aprovado
const textoCustoCalculado = computed(() => {
  const porUn = custoUnitario.value
  if (!(porUn > 0)) return 'Digite quanto pagou e a quantidade para calcular o custo.'
  if (form.unidade_base === 'g') return `Custo calculado: ${fmtCustoUn(porUn * 1000)} por kg · ${fmtCustoUn(porUn * 100)} a cada 100 g`
  if (form.unidade_base === 'ml') return `Custo calculado: ${fmtCustoUn(porUn * 1000)} por litro · ${fmtCustoUn(porUn * 100)} a cada 100 ml`
  return `Custo calculado: ${fmtCustoUn(porUn)} por ${form.unidade_base}`
})

const FILTROS = [
  { valor: 'todos',     rotulo: 'Todos',        ok: () => true },
  { valor: 'acabando',  rotulo: 'Acabando',     ok: precisaRepor, tom: 'alerta' },
  { valor: 'vencendo',  rotulo: 'Vencendo',     ok: p => !!statusValidade(p), tom: 'aviso' },
  { valor: 'insumo',    rotulo: 'Ingredientes', ok: p => p.tipo !== 'embalagem' },
  { valor: 'embalagem', rotulo: 'Embalagens',   ok: p => p.tipo === 'embalagem' },
]

const porBusca = computed(() => {
  const q = normalizar(busca.value.trim())
  return q ? s.produtos.filter(p => normalizar(p.nome).includes(q)) : s.produtos
})

// Contadores respeitam a busca; chip vazio some, exceto o que está selecionado.
const chipsFiltro = computed(() =>
  FILTROS
    .map(f => ({ valor: f.valor, rotulo: f.rotulo, tom: f.tom, total: porBusca.value.filter(f.ok).length }))
    .filter(c => c.valor === 'todos' || c.total > 0 || c.valor === filtro.value)
)

const listaFiltrada = computed(() => {
  const ok = (FILTROS.find(f => f.valor === filtro.value) || FILTROS[0]).ok
  return porBusca.value.filter(ok).slice().sort((a, b) => a.nome.localeCompare(b.nome))
})

const qtdRepor = computed(() => s.produtos.filter(precisaRepor).length)
const filtrosAtivos = computed(() => !!busca.value.trim() || filtro.value !== 'todos')

function alternarFiltro(valor) { filtro.value = filtro.value === valor ? 'todos' : valor }
function limparFiltros() { busca.value = ''; filtro.value = 'todos' }

// "+ Repor": abre a entrada de compra (a mesma do toque longo na linha)
function repor(p) {
  lpCancel()
  modalHistorico.value = null
  modalSimulador.value = null
  modalAjuste.value = null
  if (modal.value === 'detalhe') fecharModal()
  abrirModalPreco(p)
}

const formVazio = () => ({ uuid: null, nome: '', tipo: 'insumo', unidade_compra: 'kg', unidade_base: 'g', fator_conversao: 1000, custo_por_unidade: 0, estoque_atual: 0, estoque_minimo: 0, validade: '', compra_por_valor: false, foto_v: null })
const form = reactive(formVazio())

// ── Fator de conversão acompanha a unidade base ─────────────
let carregandoForm = false   // preencher o formulário não conta como troca de unidade
let fatorEditado = false     // digitou a quantidade: o valor é da pessoa
const FATOR_PADRAO = { un: 1, kg: 1, g: 1000, ml: 1000 }
watch(() => form.unidade_base, (unidade) => {
  if (carregandoForm || fatorEditado) return
  if (FATOR_PADRAO[unidade]) form.fator_conversao = FATOR_PADRAO[unidade]
}, { flush: 'sync' })


function inteirar(campo) {
  if (form[campo] === '' || form[campo] == null) return
  form[campo] = Math.max(0, arredondar(form[campo], casasEstoque(form.unidade_base)))
}
const abaixoDoMinimo = computed(() =>
  Number(form.estoque_minimo) > 0 && Number(form.estoque_atual) <= Number(form.estoque_minimo)
)


// ── Foto do item ────────────────────────────────────────────
// A foto só é gravada no "Salvar" (como o resto do formulário); "Cancelar" descarta.
const inputCamera = ref(null)
const inputGaleria = ref(null)
const fotoNova = ref(null)        // Blob já comprimido, ainda não salvo
const fotoPrevia = ref('')        // URL de prévia da foto nova
const fotoRemover = ref(false)    // true = tirar a foto que o item já tinha
const processandoFoto = ref(false)
const fotoInfo = ref('')
const fotoAmpliada = ref(null)
const fotoEmEdicao = ref('')       // imagem aberta no editor (enquadrar, girar, brilho…)
const temFotoNaTela = computed(() => !!fotoPrevia.value || (!!form.foto_v && !fotoRemover.value))

function pararGestosFotoProduto(produto, event) {
  if (produto.foto_v) event.stopPropagation()
}

async function abrirFotoProduto(produto, event) {
  if (!produto.foto_v) return
  event.stopPropagation()
  if (event.type === 'keydown') event.preventDefault()
  try {
    const src = await urlDaFoto(produto.uuid, produto.foto_v || 0)
    if (!src) {
      s.notify(`A foto de ${produto.nome} não está disponível.`, 'error')
      return
    }
    fotoAmpliada.value = { src, alt: `Foto de ${produto.nome}` }
  } catch (err) {
    s.notify(err?.message || 'Não foi possível abrir a foto do item.', 'error')
  }
}

function limparFotoPendente() {
  if (fotoPrevia.value) URL.revokeObjectURL(fotoPrevia.value)
  fotoNova.value = null
  fotoPrevia.value = ''
  fotoRemover.value = false
  fotoInfo.value = ''
  fotoEmEdicao.value = ''
}

// Escolheu câmera/galeria → abre direto o editor (mesmo fluxo da tela de Receitas)
async function aoEscolherFoto(e) {
  const arquivo = e.target.files?.[0]
  e.target.value = '' // permite escolher a mesma foto de novo
  if (!arquivo) return
  processandoFoto.value = true
  fotoInfo.value = ''
  try { fotoEmEdicao.value = await redimensionarImagem(arquivo, { maxLado: 1600, qualidade: 0.9 }) }
  catch (err) { s.notify(err?.message || 'Não foi possível usar essa foto.', 'error') }
  finally { processandoFoto.value = false }
}

// "Editar": reabre no editor a foto que está na tela (a nova ainda não salva, ou a que o item já tem)
async function editarFotoAtual() {
  if (fotoPrevia.value) { fotoEmEdicao.value = fotoPrevia.value; return }
  if (!form.uuid || !form.foto_v) return
  processandoFoto.value = true
  try {
    const src = await urlDaFoto(form.uuid, form.foto_v)
    if (!src) { s.notify('A foto deste item não está disponível para editar.', 'error'); return }
    fotoEmEdicao.value = src
  } catch (err) {
    s.notify(err?.message || 'Não foi possível abrir a foto.', 'error')
  } finally { processandoFoto.value = false }
}

// "Usar foto" no editor: devolve um JPEG (data URL) → comprime pro tamanho leve do estoque
async function aplicarFotoEditada(dataUrl) {
  fotoEmEdicao.value = ''
  processandoFoto.value = true
  try {
    const original = await (await fetch(dataUrl)).blob()
    const blob = await comprimirFoto(original)
    if (fotoPrevia.value) URL.revokeObjectURL(fotoPrevia.value)
    fotoNova.value = blob
    fotoPrevia.value = URL.createObjectURL(blob)
    fotoRemover.value = false
    fotoInfo.value = `Foto pronta (${Math.max(1, Math.round(blob.size / 1024))} KB). Toque em Salvar para guardar.`
  } catch (err) {
    s.notify(err?.message || 'Não foi possível usar essa foto.', 'error')
  } finally {
    processandoFoto.value = false
  }
}

function removerFotoDoForm() {
  if (fotoPrevia.value) URL.revokeObjectURL(fotoPrevia.value)
  fotoNova.value = null
  fotoPrevia.value = ''
  fotoRemover.value = true
  fotoInfo.value = ''
  fotoEmEdicao.value = ''
}

// Reenvia pra nuvem fotos que ficaram sem internet
onMounted(() => { enviarFotosPendentes() })
// Depois que os produtos carregam, tira deste aparelho as fotos de itens que já não têm foto
let _limpouFotos = false
watch(() => s.produtos.length, (n) => {
  if (_limpouFotos || !n) return
  _limpouFotos = true
  limparFotosOrfas(new Map(s.produtos.filter(p => p.foto_v).map(p => [p.uuid, p.foto_v])))
}, { immediate: true })
watch(modal, (m) => { if (m !== 'detalhe') limparFotoPendente() })

let _lpTimer = null
let _lpOpened = false
function lpStart(e, produto) {
  // Toque nos botões do swipe (Editar, Histórico...) nunca é "toque longo" da linha.
  if (e?.target?.closest?.('.swipe-btns')) return
  lpCancel()
  _lpOpened = false
  _lpTimer = setTimeout(() => {
    _lpTimer = null
    _lpOpened = true
    // Se o botão do mouse for solto sobre a janela que acabou de abrir, o lpCancel
    // da linha nunca roda: sem isto o flag ficava preso e o "Editar" ficava bloqueado.
    setTimeout(() => { _lpOpened = false }, 1200)
    // Fecha histórico/edição/simulador antes de abrir a entrada, para nunca
    // termos dois modais sobrepostos (mesmo z-index) ao mesmo tempo.
    modalHistorico.value = null
    modalSimulador.value = null
    modalAjuste.value = null
    if (modal.value === 'detalhe') fecharModal()
    abrirModalPreco(produto)
  }, 500)
}
function lpCancel() {
  if (_lpTimer) {
    clearTimeout(_lpTimer)
    _lpTimer = null
  }
  if (_lpOpened) {
    setTimeout(() => { _lpOpened = false }, 250)
  }
}

// ── Histórico de Preços ──
const modalHistorico = ref(null)
const historicoPrecos = ref([])
const loadingHistorico = ref(false)
// Preço por unidade-base (R$/g → exibido como R$/kg) — comparável entre compras
const pbHist = (h) => precoBaseHistorico(h, modalHistorico.value)
const maxPrecoHist = computed(() => Math.max(...historicoPrecos.value.map(pbHist), 0.000001))
const variacaoPreco = computed(() => {
  if (historicoPrecos.value.length < 2) return 0
  const p = pbHist(historicoPrecos.value[0])
  const u = pbHist(historicoPrecos.value[historicoPrecos.value.length - 1])
  return p > 0 ? ((u - p) / p) * 100 : 0
})

async function abrirHistorico(item) {
  // Garante que nenhum outro modal (entrada/edição/simulador) fique aberto
  // por baixo, senão ele acaba renderizado por cima do histórico (mesmo z-index).
  lpCancel()
  fecharModalPreco()
  if (modal.value === 'detalhe') fecharModal()
  modalSimulador.value = null
  modalAjuste.value = null

  modalHistorico.value = item
  loadingHistorico.value = true
  try {
    historicoPrecos.value = await s.historicoPrecoProduto(item.uuid)
  } finally {
    loadingHistorico.value = false
  }
}

function abrir(p = null) {
  if (_lpOpened) return
  modalHistorico.value = null
  modalSimulador.value = null
  modalAjuste.value = null
  fecharModalPreco()
  limparFotoPendente()
  carregandoForm = true
  // Os padrões entram primeiro: campo ausente no item não herda o do item aberto antes
  Object.assign(form, formVazio(), p ? JSON.parse(JSON.stringify(p)) : {})
  carregandoForm = false
  fatorEditado = false
  // Item existente abre em leitura; novo (ou cópia) já abre editando
  editando.value = !form.uuid
  formInicial = JSON.parse(JSON.stringify(form))
  abrirModal('detalhe', guarda)
  marcarInicial()
}

const editando = ref(false)
let formInicial = null
async function cancelarEdicao() {
  if (!form.uuid) return fecharDetalhe()
  if (!(await podeDescartar())) return
  Object.assign(form, formVazio(), formInicial ? JSON.parse(JSON.stringify(formInicial)) : {})
  limparFotoPendente()
  menuFoto.value = false
  editando.value = false
  marcarInicial()
}

// ── Alterações não salvas e nome obrigatório ────────────────
const {
  foiAlterado, marcarInicial, podeDescartar, fecharProtegido: fecharDetalhe, guarda,
  erro: erroNome, tremer, limparErro, avisarCampo,
} = useFormProtegido({
  aberto: () => modal.value === 'detalhe',
  estado: () => [form, !!fotoNova.value, fotoRemover.value && !!form.foto_v],
  fechar: fecharModal,
  camada: () => fotoEmEdicao.value ? () => { fotoEmEdicao.value = '' } : null,
})

async function salvar() {
  if (!String(form.nome || '').trim()) return avisarCampo('est-nome')
  const uuid = form.uuid || crypto.randomUUID()
  let foto_v = form.foto_v || null
  if (fotoNova.value) foto_v = Date.now()      // número novo = outros aparelhos sabem que há foto nova
  else if (fotoRemover.value) foto_v = null

  // A foto nova vai pro IndexedDB local ANTES do cadastro com o foto_v novo: quando a lista re-renderiza,
  // a miniatura já acha a foto aqui. (Antes era depois, e a tela corria até a nuvem atrás de uma foto
  // que ainda não existia → 404 em /api/admin/fotos/... e miniatura vazia.)
  if (fotoNova.value) await salvarFoto(uuid, fotoNova.value, foto_v)

  try {
    await s.salvarProduto({ ...form, uuid, foto_v, validade: form.validade || null })
  } catch (e) {
    if (!e?.validation) console.error(e) // validação já avisou no toast; modal continua aberto
    return
  }

  // Remoção só depois que o cadastro salvou sem erro
  if (!fotoNova.value && fotoRemover.value) await removerFoto(uuid)
  fecharModal()
}

async function excluir(p) {
  const ok = await confirm.ask(`Excluir permanentemente ${p.nome}?`, { type: 'danger' })
  if (ok) {
    await historicoAssentar()
    await s.excluirProduto(p.uuid)
    removerFoto(p.uuid)
    fecharModal()
  }
}

function duplicar(p) {
  const clone = JSON.parse(JSON.stringify(p))
  clone.uuid = null
  clone.foto_v = null // a cópia começa sem foto
  clone.nome += ' (Cópia)'
  abrir(clone)
}

// ── Simulador "Quanto dá pra fazer?" ──────────────────────────────
// Dado um insumo e uma quantidade dele (por padrão, o estoque atual,
// mas editável — pode ser uma quantidade hipotética), calcula quantas
// unidades de uma receita escolhida dá pra produzir. Usa expandirIngredientes
// (já existente na store) pra resolver o consumo mesmo quando o insumo
// está "escondido" dentro de uma base/recheio (sub-receita), não só
// quando ele é ingrediente direto da receita final.
const modalSimulador = ref(null)      // produto (insumo) sendo simulado
const simQtd = ref(0)
const simBusca = ref('')
const simReceitaSelecionada = ref(null)
const simPapel = ref('inteira')       // 'casca' | 'recheio' | 'inteira'

// Convenção já usada no resto do app (ver TabReceitas.vue): "casca" é só
// o que está explicitamente marcado como tal; "recheio" é tudo o mais
// (inclusive ingredientes sem papel definido).
function ingredientesDoEscopo(receita, escopo) {
  const ings = receita?.ingredientes || []
  if (escopo === 'casca')   return ings.filter(i => i.papel === 'casca')
  if (escopo === 'recheio') return ings.filter(i => i.papel !== 'casca')
  return ings // 'inteira'
}

function usoInsumoPorUnidade(receita, insumoUuid, escopo = 'inteira') {
  if (!receita || !Number(receita.rendimento)) return 0
  const subset = ingredientesDoEscopo(receita, escopo)
  if (!subset.length) return 0
  const mapa = s.expandirIngredientes(subset, 1 / receita.rendimento)
  return mapa[insumoUuid]?.total || 0
}

// Só oferece o seletor de escopo se a receita realmente diferencia
// casca de recheio (algum ingrediente marcado com papel === 'casca').
const simPapelDisponivel = computed(() =>
  (simReceitaSelecionada.value?.ingredientes || []).some(i => i.papel === 'casca')
)

// Ao trocar de receita, escolhe um escopo padrão sensato: se a receita
// distingue casca/recheio, parte para "casca" (é o caso mais comum —
// cobertura de chocolate); senão, considera a receita inteira.
watch(simReceitaSelecionada, (r) => {
  if (!r) return
  simPapel.value = (r.ingredientes || []).some(i => i.papel === 'casca') ? 'casca' : 'inteira'
})

const simReceitasFiltradas = computed(() => {
  if (!modalSimulador.value) return []
  const insumoUuid = modalSimulador.value.uuid
  const q = normalizar(simBusca.value)
  return s.receitas
    .filter(r => Number(r.rendimento) > 0 && (!q || normalizar(r.nome).includes(q)))
    .map(r => ({ receita: r, uso: usoInsumoPorUnidade(r, insumoUuid, 'inteira') }))
    .sort((a, b) => {
      // receitas que realmente usam o insumo aparecem primeiro
      if ((b.uso > 0) !== (a.uso > 0)) return (b.uso > 0) ? 1 : -1
      return a.receita.nome.localeCompare(b.receita.nome)
    })
})

const simUsoPorUnidade = computed(() =>
  simReceitaSelecionada.value && modalSimulador.value
    ? usoInsumoPorUnidade(simReceitaSelecionada.value, modalSimulador.value.uuid, simPapel.value)
    : 0
)
const simUnidadesPossiveis = computed(() => {
  if (simUsoPorUnidade.value <= 0) return 0
  return Math.floor((Number(simQtd.value) || 0) / simUsoPorUnidade.value)
})
const simSobra = computed(() => {
  if (simUsoPorUnidade.value <= 0) return 0
  return Math.max(0, (Number(simQtd.value) || 0) - simUnidadesPossiveis.value * simUsoPorUnidade.value)
})

// Se o cálculo principal foi restrito a "casca" ou "recheio", mostra o que
// vai ser necessário do OUTRO lado (recheio ou casca) pra completar as
// unidades que vão dar pra fazer.
const simNecessidadesComplementares = computed(() => {
  const r = simReceitaSelecionada.value
  const unidades = simUnidadesPossiveis.value
  if (!r || !unidades) return []
  const escopoComplementar = simPapel.value === 'casca' ? 'recheio' : simPapel.value === 'recheio' ? 'casca' : null
  if (!escopoComplementar) return []
  const subset = ingredientesDoEscopo(r, escopoComplementar)
  if (!subset.length) return []
  const mapaPorUnidade = s.expandirIngredientes(subset, 1 / r.rendimento)
  return Object.values(mapaPorUnidade)
    .map(item => ({ ...item, total: item.total * unidades }))
    .sort((a, b) => b.total - a.total)
})

function abrirSimulador(p) {
  lpCancel()
  fecharModalPreco()
  if (modal.value === 'detalhe') fecharModal()
  modalHistorico.value = null
  modalAjuste.value = null
  modalSimulador.value = p
  simQtd.value = p.estoque_atual || 0
  simBusca.value = ''
  simReceitaSelecionada.value = null
  simPapel.value = 'inteira'
}
function fecharSimulador() {
  modalSimulador.value = null
  simReceitaSelecionada.value = null
}

// ── Ajustar estoque (sem compra, sem efeito financeiro) ──
const modalAjuste = ref(null)          // insumo sendo ajustado
const ajTipo = ref('retirada')
const ajValor = ref(null)
const ajPasso = ref(1)
const ajMotivo = ref(MOTIVOS_RETIRADA[0])
const ajObs = ref('')
const ajSalvando = ref(false)
const ajHistorico = ref([])

const tipoAjusteAtual = computed(() => TIPOS_AJUSTE.find(t => t.id === ajTipo.value) || TIPOS_AJUSTE[0])
const ajPrev = computed(() => {
  const p = modalAjuste.value
  if (!p) return { valido: false }
  const r = calcularAjuste({ tipo: ajTipo.value, valor: ajValor.value, saldo: p.estoque_atual })
  return { ...r, custo: Math.abs(r.delta) * s.getPrecoUnitarioInsumo(p) }
})
function escolherTipoAjuste(id) {
  if (id !== ajTipo.value) ajValor.value = null // o número muda de sentido entre os tipos
  ajTipo.value = id
  ajPasso.value = 2
}
function inteirarAjuste() {
  if (ajValor.value === '' || ajValor.value == null) return
  ajValor.value = Math.max(0, arredondar(ajValor.value, casasEstoque(modalAjuste.value?.unidade_base)))
}
const perdasMesAjuste = computed(() => {
  const hoje = new Date()
  return totalPerdasMes(ajHistorico.value, hoje.getFullYear(), hoje.getMonth())
})

async function abrirAjuste(p) {
  lpCancel()
  fecharModalPreco()
  if (modal.value === 'detalhe') fecharModal()
  modalHistorico.value = null
  modalSimulador.value = null
  ajPasso.value = 1
  ajTipo.value = 'retirada'
  ajValor.value = null
  ajMotivo.value = MOTIVOS_RETIRADA[0]
  ajObs.value = ''
  ajHistorico.value = []
  modalAjuste.value = p
  ajHistorico.value = await lerAjustes(p.uuid)
}
function fecharAjuste() {
  modalAjuste.value = null
}
async function ajustarDoFormulario() {
  // Ir para o ajuste fecha o cadastro: pergunta antes de perder o que foi digitado
  if (!(await podeDescartar())) return
  const p = s.produtos.find(x => x.uuid === form.uuid)
  if (p) abrirAjuste(p)
}
async function confirmarAjuste() {
  const p = modalAjuste.value
  if (!p || !ajPrev.value.valido || ajSalvando.value) return
  ajSalvando.value = true
  try {
    await registrarAjuste(s, p, { tipo: ajTipo.value, valor: ajValor.value, motivo: ajMotivo.value, obs: ajObs.value })
    s.notify('Estoque ajustado!')
    fecharAjuste()
  } catch (e) {
    s.notify(e?.message || 'Não foi possível ajustar o estoque', 'error')
  } finally {
    ajSalvando.value = false
  }
}
</script>

<style scoped>
/* Nome do insumo inteiro, em até duas linhas */
:deep(.row-name) { white-space: normal; overflow-wrap: anywhere; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.foto-campo { display: flex; gap: 14px; align-items: center; }
.foto-campo-previa { width: 96px; height: 96px; border-radius: var(--r-md); overflow: hidden; flex-shrink: 0; background: var(--gold-bg); border: 1px dashed var(--border); display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: var(--fs-5xl); }
.foto-campo-previa img { width: 100%; height: 100%; object-fit: cover; display: block; }
.foto-campo-acoes { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }

/* ── Cabeçalho da lista (tokens do ChocoBete, mesmos de Receitas) ── */
.est-hdr {
  padding: 4px 0 0;
  background: var(--paper);
}

/* Atalho "+ Repor" */
.est-repor {
  position: relative; display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0;
  height: 32px; padding: 0 12px; border: 1.5px solid var(--rose-border); border-radius: var(--r-full);
  background: var(--accent-soft); color: var(--accent);
  font: inherit; font-size: var(--fs-sm); font-weight: 800; white-space: nowrap; cursor: pointer;
  transition: transform var(--t), background var(--t);
}
.est-repor::after { content: ''; position: absolute; inset: -6px -2px; }   /* alvo de toque de 44px */
.est-repor i { font-size: var(--fs-2xs); }
.est-repor:active { transform: scale(.95); background: var(--accent-soft); }
.est-repor:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }

.input-with-suffix { display:flex; align-items:stretch; border:1px solid var(--border); border-radius:var(--r-md); background:var(--surface); overflow:hidden; transition:border-color var(--t); }
.input-with-suffix:focus-within { border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-soft); }
.input-with-suffix .input { border:none; box-shadow:none; flex:1; min-width:0; }
.input-suffix { display:flex; align-items:center; padding:0 13px; color:var(--muted); font-size:var(--fs-md); font-weight:700; white-space:nowrap; flex-shrink:0; }

.sim-picker-list { max-height: 240px; overflow-y: auto; }
.picker-row.active { border-color: var(--gold-dark); background: var(--gold-bg); }

.sim-escopo-grid { grid-template-columns: repeat(3, 1fr); }
.sim-escopo-grid .option-card { flex-direction: column; gap: 4px; padding: 10px 6px; min-height: unset; }
.sim-escopo-grid .option-label { font-size: var(--fs-sm); text-align: center; }

.sim-resultado { margin-top: 18px; padding: 16px; border-radius: var(--r-md); background: var(--cream-deep); text-align: center; }
.sim-resultado-num { font-size: var(--fs-7xl); font-weight: 800; color: var(--brown); line-height: 1; }
.sim-resultado-label { font-size: var(--fs-md); color: var(--brown-mid); font-weight: 600; margin-top: 4px; }
.sim-resultado-sobra { font-size: var(--fs-sm); color: var(--muted); margin-top: 8px; }
.sim-resultado-vazio { font-size: var(--fs-md); color: var(--muted); display: flex; align-items: center; gap: 8px; justify-content: center; padding: 8px 0; }

.sim-complemento { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--border); text-align: left; }
.sim-complemento-titulo { font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid); margin-bottom: 6px; }
.sim-complemento-item { display: flex; justify-content: space-between; font-size: var(--fs-md); color: var(--text); padding: 4px 0; }

.cp-check { display: flex; align-items: center; gap: 9px; margin-top: 9px; color: var(--text); font-size: var(--fs-sm); font-weight: 600; }
.cp-check input { width: 16px; height: 16px; accent-color: var(--brown); flex-shrink: 0; }

/* ── Toggle "compra por valor" ── */
.valor-toggle {
  width: 100%; display: flex; align-items: center; gap: 12px;
  margin-top: 2px; padding: 12px 0 2px;
  background: transparent; border: 0;
  cursor: pointer; text-align: left; transition: border-color var(--t), background var(--t);
}

.valor-toggle.active .valor-toggle-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.valor-toggle-txt strong { font-size: var(--fs-lg); color: var(--ink); }
.valor-toggle-txt span { font-size: var(--fs-sm); color: var(--muted); line-height: 1.3; }
.switch {
  width: 52px; height: 30px; border-radius: var(--r-xl); flex-shrink: 0;
  background: var(--border2); position: relative; transition: background var(--t); border-radius: var(--r-full);
}
.valor-toggle.active .switch { background: var(--accent); }
.switch-knob {
  position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%;
  background: var(--surface); box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: left var(--t);
}
.valor-toggle.active .switch-knob { left: 25px; }
.valor-hint { margin-top: 8px; align-items: flex-start; }
.valor-hint strong { color: var(--brown-dark); }

/* Ajustar estoque */
.aj-saldo { display:flex; flex-direction:column; gap:2px; padding:12px 14px; background:var(--bg); border:1px solid var(--border); border-radius:var(--r-md); font-size:var(--fs-md); color:var(--brown-dark); }
.aj-saldo span { color:var(--muted); font-size:var(--fs-sm); }
.aj-hist > * + * { margin-top:6px; }
.aj-hist summary { cursor:pointer; }
.aj-hist summary::after { content:'Ver ▾'; font-size:var(--fs-sm); color:var(--muted); }
.aj-hist[open] summary::after { content:'Ocultar ▴'; }
/* sem isto o balão de ajuda (position: fixed) aparece fora do lugar dentro da folha */
.aj-modal { will-change:auto; }
.aj-prev { display:flex; flex-direction:column; gap:6px; padding:12px 14px; background:var(--gold-bg); border-radius:var(--r-md); }
.aj-prev > div { display:flex; justify-content:space-between; align-items:center; gap:12px; font-size:var(--fs-md); }
.aj-prev span { color:var(--muted); font-weight:700; }
.aj-prev strong { font-family:var(--mono); color:var(--brown-dark); font-variant-numeric:tabular-nums; }
.aj-prev small { color:var(--muted); font-size: var(--fs-sm); }
.aj-hist { display:flex; flex-direction:column; gap:6px; margin-top:4px; }
.aj-hist-tit { display:flex; flex-direction:column; gap:2px; font-size:var(--fs-sm); font-weight:800; color:var(--brown-dark); }
.aj-hist-tit small { font-weight:600; color:var(--muted); }
.aj-hist-row { flex-wrap:wrap; row-gap:3px; }
.aj-hist-sub { flex-basis:100%; font-size: var(--fs-sm); color:var(--muted); }
.aj-delta { font-size: var(--fs-sm); font-weight:800; font-family:var(--mono); }
.aj-neg { color:var(--red); }
.aj-pos { color:var(--green); }

/* Topo fixo do cadastro: fica visível enquanto o formulário rola */
.item-fixo { position: sticky; top: 0; z-index: 5; padding: 12px 16px 0; background: var(--paper); }
.item-foto { width: 56px; height: 56px; flex-shrink: 0; padding: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--cream); color: var(--muted); font-size: var(--fs-3xl); cursor: pointer; }
.item-foto img { width: 100%; height: 100%; object-fit: cover; }
.estoque-foto-preview { cursor: zoom-in; }
.estoque-foto-overlay { position: fixed; inset: 0; z-index: calc(var(--z-modal) + 10); display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(43,21,22,.58); }
.estoque-foto-visualizador { position: relative; display: flex; align-items: center; justify-content: center; max-width: 92vw; max-height: 86vh; padding: 10px; border-radius: var(--r-xl); background: var(--surface); box-shadow: var(--shadow-md); }
.estoque-foto-visualizador img { display: block; width: auto; height: auto; max-width: calc(92vw - 20px); max-height: calc(86vh - 20px); object-fit: contain; border-radius: var(--r-md); }
.estoque-foto-fechar { position: absolute; top: 14px; right: 14px; display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border: 1px solid var(--border); border-radius: 50%; background: rgba(255,255,255,.94); color: var(--brown-mid); box-shadow: var(--shadow-sm); font-size: var(--fs-xl); cursor: pointer; }
.item-foto-menu { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
.item-foto-info { margin: -8px 0 16px; }
.item-resumo { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); margin: 0; padding: 12px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.item-resumo > div { min-width: 0; }
.item-resumo dt { font-size: var(--fs-2xs); font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--text-faint); white-space: nowrap; }
.item-resumo dd { margin: 2px 0 0; font-size: var(--fs-resumo); font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.item-resumo .alerta dd { color: var(--red); }

/* ── Blocos do cadastro: ordem por frequência de uso ── */
.item-blocos { display: flex; flex-direction: column; padding-bottom: 16px; }
.item-blocos .form-section-label { flex-wrap: wrap; }
.item-blocos .grid-2 > .fg { min-width: 0; }
.item-blocos .input { max-width: 100%; }
/* Lista padrão: quantidade à direita, status em selo sem corte */
.est-qtd { display: inline-block; min-width: 64px; text-align: right; white-space: nowrap; font-size: var(--fs-xl); font-weight: 800; }
:deep(.row-sub) { column-gap: 10px; row-gap: 4px; align-items: center; }
:deep(.row-sub > *) { white-space: nowrap; }
/* Sem foto o ícone não informa nada: fica menor */
:deep(.row-icon-wrap .ing-icon) { width: 32px; height: 32px; font-size: var(--fs-md); }
/* Cartões com altura igual: cabe nome em 2 linhas + 1 linha de detalhes */
:deep(.list-row) { min-height: 68px; padding-block: 8px; }
:deep(.row-sub) { flex-wrap: nowrap; height: 1.625rem; margin-top: 2px; column-gap: 6px; }
:deep(.row-sub .badge) { padding: 2px 8px; flex-shrink: 0; }
:deep(.row-sub .badge i) { display: none; }



.option-card.active { background: var(--accent-soft); border-color: var(--accent); }
.option-card.active .option-ico,
.option-card.active .option-label { color: var(--ink); }

.ident-linha { display: flex; gap: 12px; align-items: flex-end; margin-bottom: 14px; }
.ident-nome { flex: 1; min-width: 0; margin: 0; }


.selo-nao-salvo { align-self: center; margin-right: 4px; white-space: nowrap; }

.erro-campo { margin: -10px 0 16px 66px; }
/* Ficha em leitura: sem botões de edição, valor como texto */
.modo-leitura .input-with-suffix { border-color: transparent; background: transparent; }
.modo-leitura .btn-secondary { display: none; }
.modo-leitura .valor-toggle .switch { display: none; }
.modo-leitura .input-with-suffix .input { text-align: left; padding-inline: 0; }
.modo-leitura .input-suffix { background: transparent; border-left: 0; padding-left: 4px; }
.modo-leitura .input-with-suffix .input { flex: 0 0 auto; width: 7ch; }
.modo-leitura .valor-toggle { border-color: transparent; background: transparent; padding: 0; }
.modo-leitura .valor-toggle-txt span { display: none; }
.modo-leitura .ident-linha { margin-bottom: 12px; }
.modo-leitura .ident-nome .label { display: none; }
.modo-leitura .ident-nome .input { font-size: var(--fs-2xl); font-weight: 800; }
.modo-leitura .label { color: var(--text-faint); }
.modo-leitura .fg { margin-bottom: 12px; }
.modo-leitura .item-foto { width: 44px; height: 44px; font-size: var(--fs-xl); }

/* Componentes da ficha no desenho do mockup aprovado */
.tipo-seg { display: flex; gap: 4px; padding: 3px; background: var(--paper); border: 1px solid var(--border); border-radius: var(--r-full); }
.tipo-seg button { flex: 1; min-height: 44px; border: 0; border-radius: var(--r-full); background: transparent; font-size: var(--fs-md); font-weight: 800; color: var(--muted); cursor: pointer; white-space: nowrap; }
.tipo-seg button.on { background: var(--ink); color: var(--surface); }
.modo-leitura .tipo-seg { border: 0; background: transparent; padding: 0; }
.modo-leitura .tipo-seg button { display: none; }
.modo-leitura .tipo-seg button.on { display: block; flex: 0 0 auto; min-height: 0; padding: 1px 0; background: transparent; color: var(--ink); font-size: var(--fs-lg); font-weight: 700; text-align: left; }
.compra-grid { display: grid; grid-template-columns: 1.15fr .85fr .62fr; gap: 10px; }
.compra-grid .fg { margin-bottom: 0; min-width: 0; }
.custo-resultado { margin: 12px 0 0; padding: 11px 13px; border-radius: var(--r-md); background: var(--cream); font-size: var(--fs-md); font-weight: 600; color: var(--brown); }
.btn-ajustar { width: 100%; min-height: 48px; margin-top: 14px; }
.mais-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
.mais-grid .fg { margin-bottom: 0; min-width: 0; }
.item-blocos .input { min-height: 52px; }

/* Alerta de validade na lista: só a exclamação, sem texto cortado */
.est-alerta-validade { width: 26px; height: 26px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 50%; cursor: pointer; font-size: var(--fs-sm); }
.est-alerta-validade.aviso { background: var(--amber-bg); color: var(--amber-ink); }
.est-alerta-validade.vencido { background: var(--red-bg); color: var(--red); }
.banner-validade { display: flex; align-items: center; gap: 8px; margin: 12px 16px 0; padding: 11px 13px; border-radius: var(--r-md); font-size: var(--fs-sm); font-weight: 700; }
.banner-validade.aviso { background: var(--amber-bg); color: var(--amber-ink); }
.banner-validade.vencido { background: var(--red-bg); color: var(--red); }
</style>