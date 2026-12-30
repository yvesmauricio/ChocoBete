<template>
  <div>
    <Teleport to="body">
      <button
        v-if="s.tab === 'receitas'"
        type="button"
        class="rec-fab-publicar"
        :disabled="s.publicacaoCardapioEmAndamento"
        :aria-busy="s.publicacaoCardapioEmAndamento"
        :aria-label="s.publicacaoCardapioEmAndamento ? 'Publicando cardápio online' : 'Publicar cardápio online'"
        :title="s.publicacaoCardapioEmAndamento ? 'Publicando cardápio online' : 'Publicar cardápio online'"
        @click="s.solicitarPublicacaoCardapio"
      >
        <i class="fas" :class="s.publicacaoCardapioEmAndamento ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'" aria-hidden="true"></i>
        <span>{{ s.publicacaoCardapioEmAndamento ? 'Publicando…' : 'Publicar' }}</span>
      </button>
    </Teleport>
    <TelaHeader titulo="Receitas">
      <template #acoes>
        <button type="button" class="rec-menu" title="Ferramentas" aria-label="Ferramentas" @click="abrirModal('menu-receitas')">
          <i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>
        </button>
      </template>

      <ReceitasBusca v-model="busca" :filtros-ativos="filtrosAtivosQtd" @abrir-filtros="abrirModal('filtros-receitas')" />

      <!-- Nível 1: tipo de cadastro -->
      <ReceitasTipoTabs v-model="tipoAtivo" :tipos="TIPOS_RECEITA" :contagem="contagemPorTipo" />

      <!-- Nível 2: subcategorias (só Produtos) -->
      <ReceitasChips
        v-if="tipoAtivo === 'produtos'"
        :itens="categoriasChips"
        :model-value="categoriaAtiva"
        @alternar="alternarCategoria"
      />

      <!-- Nível 3: variação — só ocupa espaço quando a subcategoria tem variações -->
      <Transition name="rec-var">
        <div v-if="variacaoDisponivel" class="rec-var">
          <div class="rec-var-inner">
            <ReceitasVariacao v-model="tamanhoAtivo" :opcoes="VARIACOES" :contagem="contagemPorTamanho" />
          </div>
        </div>
      </Transition>
    </TelaHeader>

    <section class="tab-content lista-cartao">
      <div v-if="s.loading" class="loading-box"><div class="spinner spinner-sm"></div></div>

      <template v-else-if="listaFiltrada.length">
        <!-- Cabeçalho de colunas (só aparece no layout de desktop) -->
        <div class="tbl-head tbl-head--receitas" aria-hidden="true">
          <span class="th-main">Receita</span>
          <span class="th-cols"><span>Custo</span><span>Venda</span><span>Margem</span></span>
        </div>
        <AppListRow
          v-for="r in listaFiltrada"
          :key="r.uuid"
          :id="r.uuid"
          @click="abrir(r)"
          :chevron="false"
          :titulo="r.nome"
        >
          <template #icon>
            <button
              v-if="r.foto"
              type="button"
              class="receita-mini-preview"
              :aria-label="'Ampliar foto de ' + r.nome"
              @click.stop="fotoAmpliada = { src: r.foto, alt: 'Foto da receita ' + r.nome }"
            >
              <img :src="r.foto" alt="" class="recipe-icon receita-mini" />
            </button>
            <div v-else class="recipe-icon" :class="r.eh_intermediaria ? 'badge-blue' : 'badge-gold'">
              <i :class="r.eh_intermediaria ? 'fas fa-blender' : (r.eh_kit ? 'fas fa-gift' : 'fas fa-cookie-bite')"></i>
            </div>
          </template>
          <template #title>
            {{ r.nome }}
            <span v-if="r.tamanho" class="recipe-tamanho-badge">{{ r.tamanho }}<template v-if="r.peso_unitario"> · {{ r.peso_unitario }}g</template></span>
          </template>
          <template #sub>
            <span class="rec-sub-num">Custo R$ {{ R$(infoLinha(r).custo) }}<template v-if="infoLinha(r).incompleto"> · custo incompleto</template></span>
          </template>

          <!-- Colunas da tabela (desktop) -->
          <template #right>
            <span class="rec-direita">
              <span class="rec-venda">R$ {{ R$(infoLinha(r).venda) }}</span>
              <span class="rec-margem" :class="'margem-txt--' + infoLinha(r).nivel" :aria-label="'Margem ' + (infoLinha(r).semPreco ? 'sem preço' : infoLinha(r).pct.toFixed(0) + '%')">{{ infoLinha(r).semPreco ? '—' : infoLinha(r).pct.toFixed(0) + '%' + (infoLinha(r).incompleto ? '*' : '') }}</span>
            </span>
            <div class="row-cols row-cols--receitas">
              <span class="rc rc-num">R$ {{ R$(infoLinha(r).custo) }}</span>
              <span class="rc rc-num">R$ {{ R$(infoLinha(r).venda) }}</span>
              <span class="rc">
                <span class="badge" :class="'margem-bd--' + infoLinha(r).nivel" :title="infoLinha(r).incompleto ? 'Custo incompleto: falta preço de algum ingrediente' : (MARGEM_NIVEIS[infoLinha(r).nivel]?.rotulo || 'Sem preço de venda')">{{ infoLinha(r).semPreco ? '—' : infoLinha(r).pct.toFixed(0) + '%' + (infoLinha(r).incompleto ? '*' : '') }}</span>
              </span>
            </div>
          </template>

          <!-- Ações da linha (botão ⋯ abre a folha; no desktop aparecem ao passar o mouse) -->
          <template #actions>
            <button class="swipe-btn copy" @click="duplicarReceita(r)">
              <i class="fas fa-copy"></i>
              <span>Duplicar</span>
            </button>
            <button v-if="r.ingredientes?.length > 1" class="swipe-btn prop" @click="abrirProporcao(r)">
              <i class="fas fa-scale-balanced"></i>
              <span>Proporção</span>
            </button>
            <button v-if="ehTrufa(r)" class="swipe-btn festa" @click="duplicarComoTamanhoFesta(r)">
              <i class="fas fa-champagne-glasses"></i>
              <span>Festa</span>
            </button>
            <button class="swipe-btn share" @click="compartilharReceita(r)">
              <i class="fas fa-share-nodes"></i>
              <span>Compartilhar</span>
            </button>
            <button class="swipe-btn del" @click="excluirDireto(r)">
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
        <i class="fas fa-book-open"></i>
        <h3>{{ tipoAtivo === 'bases' ? 'Nenhuma base ainda' : tipoAtivo === 'kits' ? 'Nenhum kit ainda' : 'Nenhuma receita ainda' }}</h3>
        <button class="btn btn-primary mt-12" @click="abrir(null)">
          <i class="fas fa-plus"></i> Nova Receita
        </button>
      </div>
    </section>

    <!-- ─── Modal Receita ──────────────────────────────────────── -->
    <BaseModal v-if="modal === 'receita'" :title="form.uuid ? (form.nome || 'Receita') : 'Nova receita'" :eyebrow="!form.uuid ? 'Receitas · Nova receita' : (editando ? 'Receitas · Editando receita' : 'Receitas · Receita')" @close="fecharReceita">
      <template #title>
        {{ form.uuid ? (form.nome || 'Receita') : 'Nova receita' }}
        <span v-if="foiAlterado" class="badge badge-orange rec-nao-salvo" role="status">Não salvo</span>
      </template>
      <template v-if="form.uuid" #acao>
        <button type="button" class="btn-icon" aria-label="Mais ações da receita" title="Mais ações" @click="menuReceitaAberto = true"><i class="fas fa-ellipsis-vertical"></i></button>
      </template>

      <!-- ── Topo fixo: indicadores ao vivo + 4 abas (a barra ← título ⋮ e o rodapé são do BaseModal) ── -->
      <div ref="recFixoEl" class="rec-fixo">
        <dl class="rec-resumo">
          <div><dt>Custo/un</dt><dd>{{ s.getCustoTotal(form) > 0 ? 'R$ ' + R$(lucro.custoUnit) : '-' }}</dd></div>
          <div><dt>Venda</dt><dd>{{ form.preco_sugerido ? 'R$ ' + R$(form.preco_sugerido) : '-' }}</dd></div>
          <div><dt>Margem</dt><dd :class="'margem-txt--' + nivelForm">{{ form.preco_sugerido && s.getCustoTotal(form) > 0 ? lucro.percentual.toFixed(0) + '%' + (lucro.custoCompleto ? '' : '*') : '-' }}</dd></div>
        </dl>
        <ReceitaAbas :model-value="abaForm" :abas="ABAS_RECEITA" :alertas="abasComAlerta" @update:model-value="trocarAba" />
      </div>
      <div v-if="editando && form.uuid" class="banner-edicao"><i class="fas fa-pen" aria-hidden="true"></i> Você está editando — nada salva até tocar em Salvar.</div>
      <fieldset class="ficha-campos" :disabled="!editando">
      <div :class="{ 'modo-leitura': !editando }">

      <!-- ═══════════ Aba 1 · Básico: o que é e o tamanho padrão ═══════════ -->
      <div v-show="abaForm === 'basico'" id="rec-pane-basico" class="rec-pane" role="tabpanel">
        <div class="rec-topo">
          <button type="button" class="rec-foto" aria-label="Alterar foto da receita" @click="menuFoto = !menuFoto">
            <img v-if="form.foto" :src="form.foto" alt="" />
            <i v-else class="fas fa-camera"></i>
          </button>
          <div class="rec-nome">
            <strong>{{ form.nome || 'Nova receita' }}</strong>
            <span>{{ [form.categoria, form.tamanho, form.peso_unitario && form.peso_unitario + 'g'].filter(Boolean).join(' • ') || 'Toque na foto para alterar' }}</span>
          </div>
        </div>
        <div v-if="menuFoto" class="rec-foto-menu">
          <label class="btn btn-secondary btn-sm"><input type="file" accept="image/*" capture="environment" hidden @change="escolherFotoReceita" /><i class="fas fa-camera"></i> Câmera</label>
          <label class="btn btn-secondary btn-sm"><input type="file" accept="image/*" hidden @change="escolherFotoReceita" /><i class="fas fa-image"></i> Galeria</label>
          <button v-if="form.foto" type="button" class="btn btn-secondary btn-sm" @click="fotoEmEdicao = form.foto"><i class="fas fa-crop-simple"></i> Editar</button>
          <button v-if="form.foto" type="button" class="btn btn-ghost btn-sm" @click="form.foto = ''">Remover</button>
        </div>

        <div class="fg fg-nome">
          <label class="label label-req" for="rec-nome">Nome da receita</label>
          <input id="rec-nome" v-model="form.nome" class="input" :class="{ 'input-erro': erroNome, 'input-tremer': tremer }" :aria-invalid="erroNome" :aria-describedby="erroNome ? 'rec-nome-erro' : undefined" placeholder="Ex: Trufa Tradicional" autocomplete="off" @input="limparErro" @animationend="tremer = false" />
          <p v-if="erroNome" id="rec-nome-erro" class="erro-campo" role="alert">Informe o nome da receita</p>
        </div>

        <!-- Tipo → Categoria → Tamanho: a mesma hierarquia dos filtros da lista de receitas -->
        <div class="fg">
          <span class="label">Tipo</span>
          <div class="option-grid option-grid-3 rec-tipo">
            <button type="button" class="option-card" :class="{ active: Number(form.eh_intermediaria) === 0 && !form.eh_kit }" @click="definirTipoReceita(0)">
              <i class="fas fa-cookie-bite option-ico"></i>
              <span class="option-label">Produto Final</span>
            </button>
            <button type="button" class="option-card" :class="{ active: Number(form.eh_intermediaria) === 1 }" @click="definirTipoReceita(1)">
              <i class="fas fa-blender option-ico"></i>
              <span class="option-label">Base / Recheio</span>
            </button>
            <button type="button" class="option-card" :class="{ active: !!form.eh_kit }" @click="definirTipoReceita('kit')">
              <i class="fas fa-gift option-ico"></i>
              <span class="option-label">Kit / Caixa</span>
            </button>
          </div>
        </div>

        <div class="fg">
          <span class="label">Categoria <span class="label-opt">(opcional)</span></span>
          <div class="chips rec-chips">
            <button
              v-for="c in categoriasFiltro.filter(x => x !== 'Todas')"
              :key="c"
              type="button"
              class="chip"
              :class="{ active: form.categoria === c }"
              @click="form.categoria = form.categoria === c ? '' : c"
            >{{ c }}</button>
          </div>
        </div>

        <div class="fg">
          <div class="lbl">
            <span class="label">Tamanho / Linha <span class="label-opt">(opcional)</span></span>
            <CampoAjuda>Use quando o mesmo sabor tem tamanhos diferentes (Trufa 30 g “Padrão” e Trufa 19 g “Festa”). Eles são filtrados na lista e comparados separadamente na Análise de Receitas. Padrão = deixar vazio.</CampoAjuda>
          </div>
          <div class="chips rec-chips">
            <button
              v-for="t in TAMANHOS_RAPIDOS"
              :key="t.id"
              type="button"
              class="chip"
              :class="{ active: tamanhoChipAtivo(t) }"
              @click="escolherTamanho(t)"
            >{{ t.label }}</button>
          </div>
          <input
            v-if="tamanhoOutroAberto"
            v-model="form.tamanho"
            class="input mt-8"
            type="text"
            maxlength="20"
            placeholder="Ex: Gigante, Individual"
            aria-label="Outro tamanho"
          />
        </div>

        <!-- Padrão físico: rendimento + unidade, depois o peso de cada peça -->
        <div class="rec-fisico">
          <div class="fg">
            <label class="label" for="rec-rend">Rendimento</label>
            <div class="rec-passo">
              <button type="button" aria-label="Diminuir rendimento" :disabled="!(form.rendimento > 1)" @click="form.rendimento = Math.max(1, +((Number(form.rendimento) || 0) - 1).toFixed(3))">−</button>
              <input id="rec-rend" v-model.number="form.rendimento" @change="form.rendimento && (form.rendimento = arredondar(form.rendimento, casasEstoque(form.unidade_rendimento)))" class="input" type="number" min="0" step="any" placeholder="1" inputmode="decimal" />
              <button type="button" aria-label="Aumentar rendimento" @click="form.rendimento = +((Number(form.rendimento) || 0) + 1).toFixed(3)">+</button>
            </div>
          </div>
          <div class="fg">
            <span class="label">Unidade</span>
            <div class="rec-unidades" role="group" aria-label="Unidade do rendimento">
              <button v-for="u in ['un','g','kg','pct','cx']"
                :key="u" type="button" class="unit-pill"
                :class="{ active: form.unidade_rendimento === u }"
                @click="form.unidade_rendimento = u">{{ u }}</button>
            </div>
          </div>
        </div>
        <div class="fg">
          <label class="label" for="rec-peso">Peso de cada unidade (g)</label>
          <input id="rec-peso" v-model.number="form.peso_unitario" @change="form.peso_unitario && (form.peso_unitario = arredondar(form.peso_unitario))" class="input" type="number" inputmode="decimal" placeholder="Ex: 30" />
        </div>

        <!-- Forma: define peso e formato da peça -->
        <div v-if="formas.length && (editando || formaSelecionada)" class="fg fg-forma">
          <span class="label">Forma <span class="label-opt">(opcional)</span></span>
          <div v-if="formaSelecionada" class="forma-linha">
            <button v-if="formaSelecionada.foto" type="button" class="forma-foto-btn" aria-label="Ampliar foto da forma" @click.stop="fotoAmpliada = { src: formaSelecionada.foto, alt: 'Foto da forma ' + formaSelecionada.nome }">
              <img :src="formaSelecionada.foto" :alt="'Foto da forma ' + formaSelecionada.nome" />
            </button>
            <button type="button" class="forma-linha-info" :aria-expanded="formaAmpliada" @click="formaAmpliada = !formaAmpliada">
              <span><strong>{{ formaSelecionada.codigo || formaSelecionada.nome }}</strong><small>{{ formaSelecionada.nome }}</small></span>
              <i class="fas" :class="formaAmpliada ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
          </div>
          <div v-if="formaSelecionada && formaAmpliada" class="forma-aberta">
            <p class="hint">{{ resumoDoItem(formaSelecionada) }}<br v-if="formaSelecionada.obs" />{{ formaSelecionada.obs }}</p>
          </div>
          <select v-if="!formaSelecionada || formaAmpliada" v-model="form.forma_id" class="input forma-select" aria-label="Forma usada">
            <option value="">{{ formaSelecionada ? 'Nenhuma' : 'Escolher a forma desta receita' }}</option>
            <option v-for="f in formas" :key="f.id" :value="f.id">{{ f.codigo ? f.codigo + ' · ' : '' }}{{ f.nome }}</option>
          </select>
        </div>
      </div>

      <!-- ═══════════ Aba 2 · Ingredientes: ficha técnica e modo de fazer ═══════════ -->
      <div v-show="abaForm === 'ingredientes'" id="rec-pane-ingredientes" class="rec-pane" role="tabpanel">
        <div v-if="!form.eh_intermediaria && pesoEsperado && totalIngredientesG > 0" class="rec-peso" :class="{ 'rec-peso--alerta': Math.abs(diferencaPeso) > PESO_TOLERANCIA_G }">
          <i class="fas" :class="Math.abs(diferencaPeso) > PESO_TOLERANCIA_G ? 'fa-triangle-exclamation' : 'fa-circle-check'"></i>
          <span>Ingredientes somam {{ totalIngredientesG.toFixed(0) }}g • esperado {{ pesoEsperado.toFixed(0) }}g<template v-if="Math.abs(diferencaPeso) > PESO_TOLERANCIA_G"> ({{ diferencaPeso > 0 ? '+' : '' }}{{ diferencaPeso.toFixed(0) }}g)</template></span>
          <CampoAjuda v-if="Math.abs(diferencaPeso) > PESO_TOLERANCIA_G">A diferença passou da tolerância: o app vai pedir confirmação ao salvar.</CampoAjuda>
        </div>

        <div v-if="!form.ingredientes.length" class="ing-empty-state">
          <i class="fas fa-plus-circle"></i>
          <span>Toque em <strong>+ Adicionar</strong> para incluir ingredientes ou bases de outras receitas</span>
        </div>

        <TransitionGroup v-if="form.ingredientes.length" tag="div" name="ing-drag" class="ing-list-card">
          <div
            v-for="(ing, i) in form.ingredientes"
            :key="ing._key"
            :ref="el => setRowRef(el, i)"
            class="ing-row-slim"
            :class="{ 'is-dragging': dragIndex === i }"
            :style="dragRowStyle(i)"
          >
            <!-- Duas linhas: nome completo em cima; etapa + quantidade + opções embaixo -->
            <div
              class="ing-row-content"
              :class="{
                'is-recipe': ing.tipo === 'receita',
                'is-invalid': ingredienteIncompleto(ing),
                'is-duplicate': ingredienteDuplicado(ing, i),
                'sem-alca': form.ingredientes.length < 2
              }"
            >
              <button
                type="button"
                class="ing-drag-handle"
                v-if="form.ingredientes.length > 1"
                title="Arraste para reordenar"
                @pointerdown="onHandleDown(i, $event)"
                @pointermove="onHandleMove"
                @pointerup="onHandleUp"
                @pointercancel="onHandleUp"
                @touchstart.stop
                @click.stop
              >
                <span class="ing-drag-dots"><i class="fas fa-grip-vertical"></i></span>
              </button>

              <button
                class="ing-btn-name"
                :title="getNomeIng(ing)"
                @click="handleNomeClick(ing, i)"
                @touchstart.passive="iniciarTooltip(ing, $event)"
                @touchend="cancelarTooltip"
                @touchmove="cancelarTooltip"
              >
                <i class="fas ing-ico-sm" :class="ing.tipo === 'receita' ? 'fa-mortar-pestle' : 'fa-box'"></i>
                <span class="ing-name-txt">{{ getNomeIng(ing) || 'Selecionar…' }}</span>
              </button>

              <div class="ing-l2">
                <span class="ing-tags">
                  <span v-if="form.eh_kit && ing.tipo === 'receita' && ing.sem_baixa" class="ing-papel-chip chip-recheio" style="background:#0f766e">Já produzida</span>
                  <span v-if="ing.papel" class="ing-papel-chip" :class="`chip-${ing.papel}`">{{ ing.papel === 'casca' ? 'Casca' : 'Recheio' }}</span>
                </span>

                <div class="ing-qty-stepper">
                  <button type="button" class="ing-qty-btn" aria-label="Diminuir quantidade" @click.stop="stepQty(ing, -1)">−</button>
                  <input
                    :id="'ing-qty-' + i"
                    v-model.number="ing.quantidade"
                    @change="ing.quantidade && (ing.quantidade = arredondar(ing.quantidade, casasReceita(getUnidade(ing))))"
                    type="number"
                    inputmode="decimal"
                    class="ing-input-slim"
                    placeholder="0"
                    aria-label="Quantidade"
                    @focus="$event.target.select()" />
                  <span class="ing-unit-slim">{{ getUnidade(ing) }}</span>
                  <button type="button" class="ing-qty-btn" aria-label="Aumentar quantidade" @click.stop="stepQty(ing, +1)">+</button>
                </div>

                <button type="button" class="ing-mais-btn" :class="{ tem: temOpcaoEspecial(ing) }" aria-label="Opções do ingrediente" title="Opções do ingrediente"
                  @click.stop="abrirOpcoesIng(ing)" @pointerdown.stop @touchstart.stop>
                  <i class="fas fa-ellipsis"></i>
                </button>
              </div>
            </div>
            <div class="ing-row-meta" v-if="ingredienteIncompleto(ing) || ingredienteDuplicado(ing,i) || ingredienteConflitaComProduto(ing) || ingredienteDeveriaSerReceita(ing)">
              <span v-if="ingredienteIncompleto(ing)" class="ing-meta-chip warn">Selecione o item e informe a quantidade</span>
              <span v-else-if="ingredienteDuplicado(ing, i)" class="ing-meta-chip warn">Ingrediente repetido na receita</span>
              <span v-else-if="ingredienteConflitaComProduto(ing)" class="ing-meta-chip warn"><i class="fas fa-triangle-exclamation"></i> Esta sub-receita também existe como produto no estoque — pode gerar desconto em duplicidade na produção</span>
              <span v-else-if="ingredienteDeveriaSerReceita(ing)" class="ing-meta-chip warn"><i class="fas fa-triangle-exclamation"></i> Existe uma receita com este nome — considere usar a sub-receita para o sistema expandir os ingredientes corretamente</span>
            </div>
          </div>
        </TransitionGroup><!-- /ing-list-card -->

        <button class="btn-add-ing" @click="addNovoItem">
          <i class="fas fa-plus"></i> Adicionar ingrediente
        </button>
        <button v-if="form.ingredientes.length" class="btn-ing-detail" @click="abrirModal('ingredientes-detalhes')">
          <i class="fas fa-table"></i> Ver custo detalhado
        </button>

        <div class="bloco-sep"></div>

        <div class="fg">
          <label class="label" for="rec-preparo">Modo de preparo</label>
          <textarea id="rec-preparo" v-model="form.modo_preparo" class="input textarea-preparo" rows="5" placeholder="Descreva o passo a passo da receita…"></textarea>
        </div>
        <div class="fg">
          <div class="lbl">
            <label class="label" for="rec-tempo">Tempo de preparo <span class="label-opt">(minutos)</span></label>
            <CampoAjuda>Some preparo, espera e limpeza (150 = 2h30). É só uma referência para organizar o dia; não altera o custo da receita.</CampoAjuda>
          </div>
          <input id="rec-tempo" v-model.number="form.tempo_preparo_min" @change="form.tempo_preparo_min && (form.tempo_preparo_min = arredondar(form.tempo_preparo_min))" class="input" type="number" inputmode="numeric" placeholder="Ex: 150" />
        </div>
      </div>

      <!-- ═══════════ Aba 3 · Preço: custos e formação de preço ═══════════ -->
      <div v-show="abaForm === 'preco'" id="rec-pane-preco" class="rec-pane" role="tabpanel">
        <div v-if="!lucro.custoCompleto && s.getCustoTotal(form) > 0" class="rec-aviso" role="alert">
          <i class="fas fa-triangle-exclamation"></i>
          <span><strong>Custo incompleto:</strong> falta preço de {{ lucro.faltandoCusto.join(', ') }}. A margem e as sugestões abaixo estão otimistas até cadastrar.</span>
        </div>
        <div v-if="!(s.getCustoTotal(form) > 0)" class="rec-aviso">
          <i class="fas fa-circle-info"></i>
          <span>Adicione os ingredientes para ver o custo e as sugestões de preço.</span>
          <button type="button" class="rec-aviso-btn" @click="trocarAba('ingredientes')">Ir para Ingredientes</button>
        </div>

        <div class="fg">
          <div class="lbl">
            <label class="label" for="rec-mo">Mão de obra fixa por receita</label>
            <CampoAjuda>Valor para o rendimento padrão; escala junto com a quantidade produzida (meia forma = metade da mão de obra, sem custo fixo de preparo). O tempo de preparo não altera o custo.</CampoAjuda>
          </div>
          <div class="input-with-prefix">
            <span class="input-prefix">R$</span>
            <input id="rec-mo" v-model.number="form.mao_de_obra_fixa" @change="form.mao_de_obra_fixa && (form.mao_de_obra_fixa = arredondarCima(form.mao_de_obra_fixa))" class="input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0,00" />
          </div>
        </div>

        <div class="fg" v-if="s.getCustoTotal(form) > 0">
          <div class="lbl">
            <span class="label">Qual preço cobrar?</span>
            <CampoAjuda>Toque numa sugestão para preencher o preço de venda, ou digite o seu no campo abaixo.</CampoAjuda>
          </div>
          <div class="markup-grid">
            <button
              v-for="sg in MARGEM_SUGESTOES"
              :key="sg.nivel"
              type="button"
              class="markup-btn"
              :class="{ highlight: sg.nivel === 'boa' }"
              :title="`Preço para ${sg.margem}% de margem (${sg.rotulo.toLowerCase()})`"
              @click="form.preco_sugerido = precoPorMargem(sg.margem)"
            >
              <span>R$ {{ R$(precoPorMargem(sg.margem)) }}</span>
              <small>{{ sg.rotulo }}</small>
              <small>{{ sg.margem }}% margem</small>
            </button>
          </div>
        </div>

        <div class="fg">
          <div class="lbl lbl--entre">
            <label class="label" for="rec-preco">Preço de venda</label>
            <button v-if="form.uuid" type="button" class="hist-preco-btn" title="Ver histórico de preços" @click="abrirHistorico(form)">
              <i class="fas fa-clock-rotate-left"></i> Histórico
            </button>
          </div>
          <div class="input-with-prefix">
            <span class="input-prefix">R$</span>
            <input
              id="rec-preco"
              :value="maskMoney(form.preco_sugerido)"
              @input="e => form.preco_sugerido = parseMoney(e.target.value)"
              @focus="e => e.target.select()"
              class="input input-prefixed" type="text" inputmode="numeric" placeholder="0,00"
            />
          </div>
        </div>

        <!-- Por unidade à vista; por lote + markup atrás de "Ver conta completa" -->
        <div v-if="s.getCustoTotal(form) > 0" class="profit-panel">
          <div class="profit-grupo">Por unidade</div>
          <div class="profit-row">
            <span class="profit-label">Ingredientes / {{ form.unidade_rendimento }} <small>(custo de reposição)</small></span>
            <span class="profit-val cost">R$ {{ R$((s.getCustoTotal(form) - custoMaoDeObraTotal) / (form.rendimento || 1)) }}</span>
          </div>
          <div class="profit-row">
            <span class="profit-label">Custo / {{ form.unidade_rendimento }}</span>
            <span class="profit-val" style="color: var(--text)">R$ {{ R$(lucro.custoUnit) }}</span>
          </div>
          <template v-if="form.preco_sugerido">
            <div class="profit-row profit-row-total">
              <span class="profit-label">Lucro / {{ form.unidade_rendimento }}</span>
              <span class="profit-val" :class="lucro.valor >= 0 ? 'gain' : 'loss'">R$ {{ R$(lucro.valor) }}</span>
            </div>
            <div class="profit-row">
              <span class="profit-label">Margem <small>(sobre a venda, sem custos fixos nem fiado — o Preço Certo desconta isso e chama de “sobra”)</small></span>
              <span class="profit-val" :class="'margem-txt--' + nivelForm">{{ lucro.percentual.toFixed(0) }}% · {{ MARGEM_NIVEIS[nivelForm]?.rotulo }}</span>
            </div>
          </template>
          <details class="profit-conta">
            <summary>Ver conta completa</summary>
            <div class="profit-grupo">Por lote <small>(rende {{ form.rendimento || 1 }} {{ form.unidade_rendimento }})</small></div>
            <div class="profit-row">
              <span class="profit-label">Ingredientes</span>
              <span class="profit-val cost">R$ {{ R$(s.getCustoTotal(form) - custoMaoDeObraTotal) }}</span>
            </div>
            <div class="profit-row" v-if="custoMaoDeObraTotal > 0">
              <span class="profit-label">Mão de obra fixa</span>
              <span class="profit-val">R$ {{ R$(custoMaoDeObraTotal) }}</span>
            </div>
            <div class="profit-row" v-if="custoMaoDeObraTotal > 0">
              <span class="profit-label">Custo total do lote</span>
              <span class="profit-val" style="color: var(--text)">R$ {{ R$(s.getCustoTotal(form)) }}</span>
            </div>
            <div v-if="totalIngredientesG > 0" class="profit-row">
              <span class="profit-label">Peso dos ingredientes</span>
              <span class="profit-val">{{ totalIngredientesG.toFixed(0) }} g</span>
            </div>
            <div v-if="form.preco_sugerido" class="profit-row">
              <span class="profit-label">Markup <small>(sobre o custo)</small></span>
              <span class="profit-val">{{ markupReal.toFixed(1).replace('.', ',') }}x</span>
            </div>
          </details>
        </div>
      </div>

      <!-- ═══════════ Aba 4 · Venda & Rótulo: o que vai para o cliente ═══════════ -->
      <div v-show="abaForm === 'venda'" id="rec-pane-venda" class="rec-pane" role="tabpanel">
        <div class="fg">
          <div class="lbl lbl--entre">
            <span class="lbl-esq">
              <label class="label" for="rec-desc">Descrição comercial</label>
              <CampoAjuda>Campo opcional. Máximo de 80 caracteres; o Cardápio exibe em uma linha. Vazia, o Cardápio usa este texto; uma descrição própria lá tem prioridade. “Gerar com IA” copia um pedido pronto: cole numa IA e traga a sugestão para este campo.</CampoAjuda>
            </span>
            <button type="button" class="btn btn-secondary btn-sm rec-ia" @click="copiarPromptDescricaoComercial">
              <i class="fas fa-wand-magic-sparkles"></i> Gerar com IA
            </button>
          </div>
          <textarea
            id="rec-desc"
            v-model="form.descricao_comercial"
            class="input"
            rows="2"
            maxlength="80"
            placeholder="Ex: Amarula: o sabor que faz a diferença"
          ></textarea>
          <span class="rec-contador">{{ (form.descricao_comercial || '').length }}/80</span>
        </div>

        <div class="fg">
          <label class="label" for="rec-validade">Validade <span class="label-opt">(dias)</span></label>
          <div class="rec-validade">
            <input id="rec-validade" v-model.number="form.validade_dias" class="input" type="number" inputmode="numeric" min="1" step="1" placeholder="Ex: 5" />
            <button v-if="sugestaoForm" type="button" class="btn btn-secondary" @click="usarSugestao">Usar sugestão: {{ sugestaoForm }} dias</button>
          </div>
        </div>
        <div class="fg">
          <label class="label" for="rec-conserv">Conservação</label>
          <input id="rec-conserv" v-model="form.conservacao" class="input" type="text" :placeholder="'Ex: ' + CONSERVACAO_PADRAO" />
        </div>

        <div class="bloco-sep"></div>

        <div class="fg">
          <div class="lbl">
            <label class="label" for="rec-etiq">Texto da etiqueta <span class="label-opt">(opcional)</span></label>
            <CampoAjuda>Se ficar vazio, a etiqueta usa o nome da receita sem a categoria.</CampoAjuda>
          </div>
          <input id="rec-etiq" v-model="form.nome_etiqueta" class="input" placeholder="Ex: Amarula" autocomplete="off" />
        </div>

        <label class="receita-toggle-line">
          <input type="checkbox" v-model="form.usar_em_etiquetas" />
          <span>
            <strong>Usar em etiquetas</strong>
            <small>Mostra esta receita na tela de impressão de etiquetas.</small>
          </span>
        </label>
      </div>
      </div>
      </fieldset>

      <template #foot>
        <button v-if="form.uuid" class="btn btn-secondary btn-icon-only" @click="compartilharReceita(form)" title="Compartilhar">
          <i class="fas fa-share-nodes"></i>
        </button>
        <div class="spacer"></div>
        <template v-if="!editando">
          <button class="btn btn-secondary" @click="fecharReceita">Fechar</button>
          <button class="btn btn-accent" @click="editando = true"><i class="fas fa-pen" aria-hidden="true"></i> Editar</button>
        </template>
        <template v-else>
          <button class="btn btn-secondary" @click="cancelarEdicao">Cancelar</button>
          <button class="btn btn-primary" :disabled="saving" @click="salvar">
            <i v-if="saving" class="fas fa-spinner fa-spin"></i>
            <span v-else>{{ form.uuid ? 'Salvar' : 'Criar' }}</span>
          </button>
        </template>
      </template>
    </BaseModal>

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
              <p>Nenhum registro ainda.<br>O histórico é criado quando você altera o preço.</p>
            </div>
          </template>
          <template v-else>
            <div class="lc-hist-resumo">
              <div class="lc-hist-kpi">
                <span class="lc-hist-kpi-lbl">Atual</span>
                <span class="lc-hist-kpi-val">R$ {{ R$(historicoPrecos[historicoPrecos.length-1].preco) }}</span>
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
                <template v-for="(h, idx) in historicoPrecos" :key="idx">
                  <rect
                    :x="idx * (300 / historicoPrecos.length) + 3"
                    :y="90 - (h.preco / maxPrecoHist * 75)"
                    :width="(300 / historicoPrecos.length) - 6"
                    :height="(h.preco / maxPrecoHist * 75)"
                    rx="3" fill="var(--brown)" opacity="0.8"
                  />
                </template>
              </svg>
            </div>
            <div class="lc-hist-tabela">
              <div v-for="(h, idx) in [...historicoPrecos].reverse()" :key="idx" class="lc-hist-row">
                <span class="lc-hist-data">{{ new Date(h.data).toLocaleDateString('pt-BR') }}</span>
                <span class="lc-hist-preco">R$ {{ R$(h.preco) }}</span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
    </Teleport>

    <!-- ─── Opções do ingrediente (folha independente: não desmonta o modal da receita) ─── -->
    <Teleport to="body">
      <div v-if="ingOpcoes" class="bottom-sheet-overlay" @click.self="fecharOpcoesIng">
        <div class="lc-modal">
          <div class="lc-modal-hdr">
            <span class="lc-modal-titulo"><i class="fas" :class="ingOpcoes.tipo === 'receita' ? 'fa-mortar-pestle' : 'fa-box'"></i> {{ getNomeIng(ingOpcoes) || 'Ingrediente' }}</span>
            <button class="lc-modal-close" aria-label="Fechar" @click="fecharOpcoesIng"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="lc-modal-body ing-op-body">
            <button type="button" class="ing-op-linha" role="switch" :aria-checked="ingOpcoes.gera_peso !== false" @click="ingOpcoes.gera_peso = ingOpcoes.gera_peso === false ? true : false">
              <span class="ing-op-txt">
                <strong>Conta no peso da receita</strong>
                <small>Ligado: entra no peso total. Desligue para o que não faz parte do peso final.</small>
              </span>
              <span class="ing-op-switch" :class="{ on: ingOpcoes.gera_peso !== false }"><span></span></span>
            </button>

            <div class="ing-op-grupo">
              <strong>Faz parte da…</strong>
              <small>Ajuda a duplicar a receita em outros tamanhos com precisão.</small>
              <div class="ing-op-seg" role="radiogroup">
                <button type="button" role="radio" :aria-checked="!ingOpcoes.papel" :class="{ sel: !ingOpcoes.papel }" @click="ingOpcoes.papel = ''">Nenhuma</button>
                <button type="button" role="radio" :aria-checked="ingOpcoes.papel === 'casca'" :class="{ sel: ingOpcoes.papel === 'casca' }" @click="ingOpcoes.papel = 'casca'">Casca</button>
                <button type="button" role="radio" :aria-checked="ingOpcoes.papel === 'recheio'" :class="{ sel: ingOpcoes.papel === 'recheio' }" @click="ingOpcoes.papel = 'recheio'">Recheio</button>
              </div>
            </div>

            <button v-if="form.eh_kit && ingOpcoes.tipo === 'receita'" type="button" class="ing-op-linha" role="switch" :aria-checked="!ingOpcoes.sem_baixa" @click="ingOpcoes.sem_baixa = !ingOpcoes.sem_baixa">
              <span class="ing-op-txt">
                <strong>Descontar do estoque ao montar o kit</strong>
                <small>Desligue se essa receita já foi produzida à parte, para não descontar os insumos de novo.</small>
              </span>
              <span class="ing-op-switch" :class="{ on: !ingOpcoes.sem_baixa }"><span></span></span>
            </button>

            <button type="button" class="btn btn-secondary ing-op-pronto" @click="fecharOpcoesIng">Pronto</button>
            <button type="button" class="ing-op-remover" @click="removerDaFolha"><i class="fas fa-trash"></i> Remover da receita</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- ─── Modal Picker de Ingredientes ──────────────────────── -->
    <!-- showPicker é independente do modal stack para não desmontar o modal de receita -->
    <BaseModal v-if="showPicker" title="Adicionar Ingrediente" @close="fecharPicker">
      <div class="modal-inner">
      <div class="search-wrap mt-8">
        <i class="fas fa-search search-icon"></i>
        <input v-model="pickerSearch" class="search-input" type="search" placeholder="Buscar ou digitar para criar…" autofocus />
      </div>
      <div class="chips mt-10">
        <button v-for="t in pickerTabs" :key="t.v" class="chip" :class="{ active: pickerTab === t.v }" @click="pickerTab = t.v"><i v-if="t.ico" class="fas" :class="t.ico"></i> {{ t.l }}</button>
      </div>
      <div class="picker-list mt-10">
        <div v-if="podeCriarNovo" class="picker-row picker-criar" @click="criarNovoInsumo">
          <span class="picker-criar-icon"><i class="fas fa-plus"></i></span>
          <div class="picker-row-info">
            <div class="picker-row-nome">Criar "{{ pickerSearch.trim() }}" como ingrediente</div>
            <div class="picker-row-sub">Será cadastrado em gramas automaticamente</div>
          </div>
        </div>
        <template v-if="pickerTab !== 'insumos' && pickerBases.length">
          <div class="picker-grupo-label"><i class="fas fa-mortar-pestle"></i> Bases/Recheios (de outra receita)</div>
          <div v-for="item in pickerBases" :key="item.key" class="picker-row picker-row-base" @click="selecionarItem(item)">
            <i class="fas fa-mortar-pestle picker-tipo-badge"></i>
            <div class="picker-row-info">
              <div class="picker-row-nome">{{ item.nome }}</div>
              <div class="picker-row-sub">Rende {{ item.rendimento }} {{ item.unidade }} • Base/Recheio</div>
            </div>
            <i class="fas fa-plus c-gold"></i>
          </div>
        </template>
        <template v-if="pickerTab !== 'bases' && pickerInsumos.length">
          <div class="picker-grupo-label"><i class="fas fa-box"></i> Ingredientes</div>
          <div v-for="item in pickerInsumos" :key="item.key" class="picker-row" @click="selecionarItem(item)">
            <i class="fas fa-box picker-tipo-badge"></i>
            <div class="picker-row-info">
              <div class="picker-row-nome">{{ item.nome }}</div>
              <div class="picker-row-sub">{{ item.unidade }} • Ingrediente</div>
            </div>
            <i class="fas fa-plus c-gold"></i>
          </div>
        </template>
        <div v-if="!pickerBases.length && !pickerInsumos.length && !podeCriarNovo" class="picker-vazio">
          Nenhum item encontrado
        </div>
      </div>
      </div>
    </BaseModal>

    <ReceitasFiltroAvancado
      v-if="modal === 'filtros-receitas'"
      v-model:margem="margemAtiva"
      :contagem="contagemPorMargem"
      :total="listaFiltrada.length"
      :tem-filtro="filtrosAtivosQtd > 0"
      @limpar="limparFiltros"
      @close="fecharModal"
    />

    <BaseModal v-if="modal === 'menu-receitas'" title="Ferramentas" @close="fecharModal">
      <div class="sheet-card" style="margin:16px">
        <button type="button" class="list-row menu-linha" @click="abrirModal('catalogo-formas')">
          <span class="recipe-icon badge-gold"><i class="fas fa-shapes"></i></span>
          <span class="row-info"><span class="row-name">Formas e embalagens</span><span class="row-sub">Catálogo com fotos</span></span>
        </button>
        <button type="button" class="list-row menu-linha" @click="rodarAnaliseReceitas">
          <span class="recipe-icon badge-gold"><i class="fas fa-triangle-exclamation"></i></span>
          <span class="row-info"><span class="row-name">Análise de receitas</span><span class="row-sub">{{ analiseCarregada ? (alertasAnalise.length ? alertasAnalise.length + (alertasAnalise.length === 1 ? ' alerta para revisar' : ' alertas para revisar') : 'Sem alertas') : 'Comparar com a categoria' }}</span></span>
        </button>
        <button type="button" class="list-row menu-linha" @click="abrirModal('relatorio')">
          <span class="recipe-icon badge-gold"><i class="fas fa-file-lines"></i></span>
          <span class="row-info"><span class="row-name">Relatório</span><span class="row-sub">PDF ou Markdown</span></span>
        </button>
      </div>
      <div class="menu-grupo-titulo">Manutenção</div>
      <div class="sheet-card" style="margin:0 16px 16px">
        <button type="button" class="list-row menu-linha" @click="preencherValidades">
          <span class="recipe-icon badge-gold"><i class="fas fa-calendar-check"></i></span>
          <span class="row-info"><span class="row-name">Preencher validades</span><span class="row-sub">Trufas sem validade</span></span>
        </button>
      </div>
    </BaseModal>

    <BaseModal v-if="modal === 'relatorio'" title="Relatório de Receitas" @close="fecharModal">
      <div class="sheet-card" style="margin:16px">
        <button type="button" class="list-row" style="width:100%;border-width:0 0 1px;text-align:left;font:inherit" @click="gerarRelatorio(); fecharModal()">
          <span class="recipe-icon badge-gold"><i class="fas fa-file-pdf"></i></span>
          <span class="row-info"><span class="row-name">PDF</span><span class="row-sub">Para imprimir ou enviar</span></span>
          <i class="fas fa-chevron-right row-chevron"></i>
        </button>
        <button type="button" class="list-row" style="width:100%;border-width:0 0 1px;text-align:left;font:inherit" @click="gerarRelatorioMd(); fecharModal()">
          <span class="recipe-icon badge-gold"><i class="fab fa-markdown"></i></span>
          <span class="row-info"><span class="row-name">Markdown</span><span class="row-sub">Para editar ou analisar</span></span>
          <i class="fas fa-chevron-right row-chevron"></i>
        </button>
      </div>
    </BaseModal>

    <MenuAcoes
      :aberto="menuReceitaAberto && modal === 'receita'"
      :titulo="form.nome || 'Receita'"
      :acoes="[{ id: 'excluir', rotulo: 'Excluir receita', icone: 'fas fa-trash', perigo: true }]"
      @fechar="menuReceitaAberto = false"
      @escolher="id => { menuReceitaAberto = false; if (id === 'excluir') excluir() }"
    />

    <EditorFoto v-if="fotoEmEdicao && modal" :src="fotoEmEdicao" :saida="480" @cancelar="fotoEmEdicao = ''" @aplicar="foto => { form.foto = foto; fotoEmEdicao = '' }" />

    <CatalogoFormasModal v-if="modal === 'catalogo-formas'" @close="fecharModal" @salvo="lista => catalogo = lista" />

    <BaseModal v-if="modal === 'analise-receitas'" title="Análise de Receitas por Categoria" @close="fecharModal">
      <div class="lc-modal-body analise-receitas">
        <template v-if="!alertasAnalise.length && !alertasOcultos.length">
          <div class="analise-vazia">
            <i class="fas fa-circle-check"></i>
            <span>Nenhuma discrepância encontrada — pesos e custos das receitas estão coerentes dentro de cada categoria.</span>
          </div>
        </template>

        <template v-else>
          <div class="analise-topo">
            <p class="analise-resumo">
              {{ alertasAnalise.length }} ponto(s) para revisar, comparando cada receita com as demais da mesma categoria.
            </p>
            <button v-if="alertasOcultos.length" class="btn btn-ghost btn-sm" @click="mostrarOcultos = !mostrarOcultos">
              {{ mostrarOcultos ? 'Ocultar ocultos' : `Ver ocultados (${alertasOcultos.length})` }}
            </button>
          </div>

          <div v-if="alertasAnalise.length" class="analise-lista">
            <div
              v-for="a in alertasAnalise"
              :key="a.receitaId + a.tipo + a.titulo"
              class="analise-item"
              :class="`gravidade-${a.gravidade}`"
              @click="abrirReceitaDaAnalise(a.receitaId)"
            >
              <div class="analise-item-hdr">
                <span class="analise-badge" :class="`badge-${a.gravidade}`">
                  {{ a.gravidade === 'alta' ? 'Atenção' : 'Verificar' }}
                </span>
                <span class="analise-categoria">{{ a.categoria }}</span>
                <button class="btn btn-ghost btn-sm" @click.stop="desconsiderarAviso(a)">Ocultar</button>
              </div>
              <div class="analise-item-titulo">{{ a.nome }} — {{ a.titulo }}</div>
              <div class="analise-item-msg">{{ a.mensagem }}</div>
            </div>
          </div>

          <div v-else class="analise-vazia analise-vazia-suave">
            <i class="fas fa-eye-slash"></i>
            <span>Todas as discrepâncias desta análise estão ocultas no momento.</span>
          </div>

          <div v-if="mostrarOcultos && alertasOcultos.length" class="analise-secao-oculta">
            <div class="analise-secao-titulo">Mensagens ocultas</div>
            <div
              v-for="a in alertasOcultos"
              :key="a.receitaId + a.tipo + a.titulo + '-oculto'"
              class="analise-item analise-item-oculta"
              @click="abrirReceitaDaAnalise(a.receitaId)"
            >
              <div class="analise-item-hdr">
                <span class="analise-badge badge-oculta">Oculto</span>
                <span class="analise-categoria">{{ a.categoria }}</span>
                <button class="btn btn-secondary btn-sm" @click.stop="restaurarAviso(a)">Mostrar de novo</button>
              </div>
              <div class="analise-item-titulo">{{ a.nome }} — {{ a.titulo }}</div>
              <div class="analise-item-msg">{{ a.mensagem }}</div>
            </div>
          </div>
        </template>
      </div>
    </BaseModal>

    <!-- ─── Calculadora de Proporção ───────────────────────────── -->
    <BaseModal v-if="modal === 'proporcao'" title="Calculadora de Proporção" @close="fecharModal">
      <div class="lc-modal-body prop-modal-body">
        <div class="prop-receita-nome">{{ receitaProporcao?.nome }}</div>
        <p class="prop-hint">Digite quanto você tem de um ingrediente — os demais se ajustam sozinhos, na mesma proporção da receita.</p>

        <div class="sheet-card prop-card">
          <div v-for="(l, idx) in propLinhas" :key="idx" class="prop-linha">
            <div class="prop-linha-icone">
              <i class="fas" :class="l.tipo === 'receita' ? 'fa-blender' : 'fa-mortar-pestle'"></i>
            </div>
            <span class="prop-linha-nome">{{ l.nome }}</span>
            <div class="input-with-suffix prop-linha-input">
              <input
                v-model.number="l.valor"
                @input="ajustarProporcao(idx)"
                class="input"
                type="number" inputmode="decimal" min="0" step="any"
              />
              <span class="input-suffix">{{ l.unidade }}</span>
            </div>
          </div>
        </div>

        <div v-if="receitaProporcao?.rendimento" class="prop-resultado">
          <div class="prop-resultado-icone"><i class="fas fa-layer-group"></i></div>
          <div class="prop-resultado-texto">
            <span class="prop-resultado-label">Rendimento total</span>
            <span class="prop-resultado-valor">
              {{ fmtQtd(rendimentoProporcao, receitaProporcao.unidade_rendimento) }}<template v-if="receitaProporcao.unidade_rendimento === 'un'"> de {{ receitaProporcao.nome }}</template>
            </span>
          </div>
        </div>

        <button class="btn btn-ghost prop-btn-reset" @click="resetarProporcao">
          <i class="fas fa-rotate-left"></i> Voltar ao original
        </button>
      </div>
    </BaseModal>

    <BaseModal v-if="modal === 'ingredientes-detalhes'" title="Detalhes dos Ingredientes" @close="fecharModal">
      <div class="modal-inner modal-inner-padded">
      <div v-if="detalhesIngredientes.length" class="details-list">
        <div v-for="item in detalhesIngredientes" :key="item.key" class="details-row">
          <div class="details-main">
            <div class="details-name">{{ item.nome }}</div>
            <div class="details-sub">{{ item.quantidade }}</div>
          </div>
          <div class="details-value">{{ item.custo }}</div>
        </div>
        
        <!-- Mão de Obra no detalhamento -->
        <div v-if="custoMaoDeObraTotal > 0" class="details-row" style="border-color: var(--blue-bg); background: var(--blue-bg)">
          <div class="details-main">
            <div class="details-name">Mão de obra fixa</div>
            <div class="details-sub">Por rendimento padrão</div>
          </div>
          <div class="details-value">R$ {{ R$(custoMaoDeObraTotal) }}</div>
        </div>
      </div>
      <div v-else class="picker-vazio">Nenhum ingrediente adicionado</div>

      <div v-if="detalhesIngredientes.length" class="details-total">
        <span>Total Ingredientes</span>
        <strong>R$ {{ R$(s.getCustoTotal(form) - custoMaoDeObraTotal) }}</strong>
      </div>
      <div v-if="custoMaoDeObraTotal > 0" class="details-total" style="margin-top: 6px; background: var(--surface)">
        <span>Custo Final (com M.O)</span>
        <strong>R$ {{ R$(s.getCustoTotal(form)) }}</strong>
      </div>

      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="fecharModal">Fechar</button>
      </template>
    </BaseModal>

    <!-- Tooltip de nome completo (toque longo) -->
    <Teleport to="body">
      <Transition name="tooltip-fade">
        <div
          v-if="tooltip.visivel"
          class="ing-tooltip-flutuante"
          :style="{ top: tooltip.y + 'px', left: tooltip.x + 'px' }"
        >
          <i class="fas ing-tooltip-ico" :class="tooltip.ico"></i>
          <span class="ing-tooltip-txt">{{ tooltip.nome }}</span>
        </div>
      </Transition>
    </Teleport>

    <Teleport to="body">
      <div v-if="fotoAmpliada" class="forma-foto-overlay" @click.self="fotoAmpliada = null">
        <div class="forma-foto-visualizador" role="dialog" aria-modal="true" aria-label="Foto ampliada">
          <button type="button" class="forma-foto-fechar" aria-label="Fechar imagem" @click="fotoAmpliada = null">
            <i class="fas fa-xmark"></i>
          </button>
          <img :src="fotoAmpliada.src" :alt="fotoAmpliada.alt" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, reactive, watch, nextTick, onMounted, onUnmounted, inject } from 'vue'
import { useStore } from '../store.js';
import { R$, normalizar, maskMoney, parseMoney, isProdutoEmbalagem, fmtQtd, arredondar, arredondarCima, casasEstoque, casasReceita } from '../utils.js';
import BaseModal from '../components/BaseModal.vue'
import { redimensionarImagem } from '../composables/useCardapio.js'
import EditorFoto from '../components/EditorFoto.vue'
import CatalogoFormasModal from '../components/CatalogoFormasModal.vue'
import { carregarCatalogo, resumoDoItem } from '../modules/catalogoFormas.js'
import AppListRow from '../components/AppListRow.vue'
import MenuAcoes from '../components/MenuAcoes.vue'
import TelaHeader from '../components/TelaHeader.vue'
import ReceitasBusca from '../components/receitas/ReceitasBusca.vue'
import ReceitasTipoTabs from '../components/receitas/ReceitasTipoTabs.vue'
import ReceitasChips from '../components/receitas/ReceitasChips.vue'
import ReceitasVariacao from '../components/receitas/ReceitasVariacao.vue'
import ReceitasFiltroAvancado from '../components/receitas/ReceitasFiltroAvancado.vue'
import ReceitaAbas from '../components/receitas/ReceitaAbas.vue'
import CampoAjuda from '../components/receitas/CampoAjuda.vue'
import { useModalStack } from '../composables/useModalStack.js'
import { useFormProtegido } from '../composables/useFormProtegido.js'
import { useConfirm } from '../composables/useConfirm.js'
import { useDeleteConfirm } from '../composables/useDeleteConfirm.js'
import { useSwipe } from '../composables/useSwipe.js'
import { useReceitasFiltros, TIPOS_RECEITA, VARIACOES } from '../composables/useReceitasFiltros.js'
import { gerarRelatorioReceitas, gerarRelatorioReceitasMd } from '../composables/useGerarDocumento.js'
import { analisarReceitas } from '../composables/useAnaliseReceitas.js'
import { nivelMargem, MARGEM_NIVEIS, MARGEM_SUGESTOES, precoParaMargem } from '../modules/margem.js'

const s = useStore()
const { modal, abrirModal, fecharModal } = useModalStack()
const confirm = useConfirm()
const { confirmarExclusao } = useDeleteConfirm()
const { openSwipeId } = useSwipe()

// ── FAB ─────────────────────────────────────────────────────
const registerFab   = inject('registerFab', null)
const unregisterFab = inject('unregisterFab', null)
const _fabConfig = { icon: 'fas fa-plus', label: 'Nova Receita', action: () => abrir(null) }
onMounted(() => { if (s.tab === 'receitas') registerFab?.(_fabConfig, 'receitas') })
watch(() => s.tab, (tab) => {
  if (tab === 'receitas') registerFab?.(_fabConfig, 'receitas')
  else unregisterFab?.('receitas')
})

const saving = ref(false)

// ── Histórico de Preços (venda) ──
const modalHistorico = ref(null)
const historicoPrecos = ref([])
const loadingHistorico = ref(false)
const maxPrecoHist = computed(() => Math.max(...historicoPrecos.value.map(h => h.preco), 0.01))
const variacaoPreco = computed(() => {
  if (historicoPrecos.value.length < 2) return 0
  const p = historicoPrecos.value[0].preco
  const u = historicoPrecos.value[historicoPrecos.value.length - 1].preco
  return p ? ((u - p) / p) * 100 : 0
})

async function abrirHistorico(item) {
  modalHistorico.value = item
  loadingHistorico.value = true
  try {
    historicoPrecos.value = await s.historicoPrecoVenda(item.uuid)
  } finally {
    loadingHistorico.value = false
  }
}

// ── Abas do formulário de receita ───────────────────────────────
// Básico (o que é) → Ingredientes (ficha técnica + preparo) → Preço → Venda & Rótulo
const ABAS_RECEITA = [
  { id: 'basico',       label: 'Básico' },
  { id: 'ingredientes', label: 'Ingredientes' },
  { id: 'preco',        label: 'Preço' },
  { id: 'venda',        label: 'Venda & Rótulo' },
]
const abaForm = ref('basico')
const recFixoEl = ref(null)
const menuReceitaAberto = ref(false)

function trocarAba(id) {
  abaForm.value = id
  // O conteúdo muda de altura: volta ao topo para não ficar no meio de uma aba mais curta
  nextTick(() => recFixoEl.value?.closest('.modal-body')?.scrollTo({ top: 0 }))
}
// Toda abertura do formulário começa em "Básico" (voltar de "Ver custo detalhado" não passa por aqui)
function resetarAbaForm() {
  abaForm.value = 'basico'
  tamanhoOutroManual.value = false
}
// Ponto de atenção nas abas: nome faltando, ingrediente incompleto/repetido ou peso fora da tolerância
const abasComAlerta = computed(() => ({
  basico: !form.nome,
  ingredientes:
    form.ingredientes.some((ing, i) => ingredienteIncompleto(ing) || ingredienteDuplicado(ing, i)) ||
    (!form.eh_intermediaria && !!pesoEsperado.value && totalIngredientesG.value > 0 && Math.abs(diferencaPeso.value) > PESO_TOLERANCIA_G),
}))

// Tamanho / Linha: "Padrão" = campo vazio (como a lista de receitas já trata); Festa e Mini são atalhos;
// "Outro" abre um campo livre. O valor continua em form.tamanho.
const TAMANHOS_RAPIDOS = [
  { id: 'padrao', label: 'Padrão', valor: '' },
  { id: 'festa',  label: 'Festa',  valor: 'Festa' },
  { id: 'mini',   label: 'Mini',   valor: 'Mini' },
  { id: 'outro',  label: 'Outro',  valor: null },
]
const tamanhoOutroManual = ref(false)
const tamanhoNorm = computed(() => normalizar(form.tamanho || '').trim())
const tamanhoOutroAberto = computed(() =>
  tamanhoOutroManual.value || !['', 'festa', 'mini'].includes(tamanhoNorm.value)
)
function tamanhoChipAtivo(t) {
  if (t.id === 'outro') return tamanhoOutroAberto.value
  if (tamanhoOutroAberto.value) return false
  return t.id === 'padrao' ? !tamanhoNorm.value : tamanhoNorm.value === t.id
}
function escolherTamanho(t) {
  if (t.id === 'outro') { tamanhoOutroManual.value = true; return }
  tamanhoOutroManual.value = false
  form.tamanho = t.valor
}

// Passo do stepper por unidade
function stepQty(ing, dir) {
  const u = getUnidade(ing)
  const step = (u === 'g' || u === 'ml' || u === 'cm') ? 5 : (u === 'kg' || u === 'L') ? 0.1 : 1
  const atual = Number(ing.quantidade || 0)
  ing.quantidade = Math.max(0, Math.round((atual + dir * step) * 1000) / 1000)
}

// ── Teclado Android: scroll automático do campo focado ─────────
function handleViewportResize() {
  const vv = window.visualViewport
  if (!vv) return
  const keyboardH = window.innerHeight - vv.height - vv.offsetTop
  // Adiciona padding no modal para o conteúdo não ficar atrás do teclado
  const body = document.querySelector('.modal-body')
  if (body) {
    body.style.paddingBottom = keyboardH > 80 ? `${keyboardH + 12}px` : ''
    if (keyboardH > 80) {
      const el = document.activeElement
      if (el && el !== document.body) {
        setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 80)
      }
    }
  }
}
onMounted(() => window.visualViewport?.addEventListener('resize', handleViewportResize))
onUnmounted(() => window.visualViewport?.removeEventListener('resize', handleViewportResize))

const pickerSearch = ref('')
const pickerTab    = ref('todos')
const pickerIndex  = ref(null)
const showPicker   = ref(false)
const pickerTabs   = [{ v:'todos', l:'Tudo', ico:null }, { v:'insumos', l:'Ingredientes', ico:'fa-box' }, { v:'bases', l:'Bases', ico:'fa-mortar-pestle' }]
const categoriasFiltro = ['Todas', 'Trufa', 'Cone', 'Barra', 'Brownie', 'Bolo', 'Páscoa', 'Base', 'Presentes']

// Tipo da receita (um só critério): Base e Kit têm aba própria; o resto é Produto.
function tipoDe(r) {
  if (Number(r.eh_intermediaria) === 1) return 'bases'
  if (r.eh_kit) return 'kits'
  return 'produtos'
}
// Filtros da tela (hierarquia: tipo → subcategoria → variação, + margem no painel avançado).
// A lógica e os contadores ficam em composables/useReceitasFiltros.js.
function ehFesta(r) {
  return normalizar(r.tamanho) === 'festa'
}
const {
  busca, tipoAtivo, categoriaAtiva, tamanhoAtivo, margemAtiva,
  contagemPorTipo, categoriasChips, contagemPorTamanho, contagemPorMargem,
  variacaoDisponivel, listaFiltrada, filtrosAtivosQtd, filtrosAtivos,
  alternarCategoria, limparFiltros,
} = useReceitasFiltros(computed(() => s.receitas), {
  tipoDe,
  ehFesta,
  nivelDe: r => infoLinha(r).nivel,
  // "Base" tem aba própria; "Todas" deixou de existir (desmarcar o chip já limpa).
  categorias: categoriasFiltro.filter(c => c !== 'Todas' && c !== 'Base'),
})

// Dados de uma linha da lista (custo, venda, margem e nível), calculados pela
// mesma getLucroInfo de sempre; a classificação vem de modules/margem.js.
function infoLinha(r) {
  const l = s.getLucroInfo(r)
  const venda = Number(r.preco_sugerido || 0)
  const semPreco = !(venda > 0)
  return { custo: l.custoUnit, venda, pct: l.percentual, semPreco, nivel: semPreco ? 'sempreco' : nivelMargem(l.percentual), incompleto: !l.custoCompleto, faltando: l.faltandoCusto }
}

const getEmptyForm = () => ({
  uuid: null,
  mao_de_obra_fixa: 0,
  tempo_preparo_min: 0,
  nome: '',
  nome_etiqueta: '',
  usar_em_etiquetas: true,
  categoria: '',
  tamanho: '',
  eh_intermediaria: 0,
  eh_kit: false,
  rendimento: null,
  unidade_rendimento: 'un',
  peso_unitario: null,
  preco_sugerido: null,
  validade_dias: null,
  conservacao: '',
  forma_id: '',
  foto: '',
  modo_preparo: '',
  descricao_comercial: '',
  ingredientes: []
})

function compartilharReceita(r) {
  const ingredientes = (r.ingredientes || []).map(ing => {
    const alvo = ing.tipo === 'receita' 
      ? s.receitas.find(x => x.uuid === ing.id) 
      : s.produtos.find(x => x.uuid === ing.id)
    const nome = alvo?.nome || 'Item removido'
    const unidade = ing.tipo === 'receita' ? alvo?.unidade_rendimento : alvo?.unidade_base
    return `• ${nome}: ${Number(ing.quantidade || 0).toLocaleString('pt-BR')} ${unidade || ''}`
  }).join('\n')

  const msg = `📖 *FICHA TÉCNICA: ${r.nome.toUpperCase()}*\n` +
              `--------------------------------\n` +
              `*Categoria:* ${r.categoria || 'Geral'}\n` +
              `*Rendimento:* ${r.rendimento || '-'} ${r.unidade_rendimento || ''}\n` +
              (r.peso_unitario ? `*Peso Unit:* ${r.peso_unitario}g\n` : '') +
              `--------------------------------\n` +
              `*Ingredientes:*\n${ingredientes}\n` +
              `--------------------------------\n` +
              (r.modo_preparo ? `*Modo de Preparo:*\n${r.modo_preparo}\n` : '') +
              (s.company.nome ? `\n_Gerado por ${s.company.nome}_` : '')

  if (navigator.share) {
    navigator.share({ title: `Receita: ${r.nome}`, text: msg }).catch(() => {})
  } else {
    navigator.clipboard.writeText(msg)
    s.notify('Texto da receita copiado!')
  }
}

// Peso-alvo padrão para a variante "Festa" de trufas (12 cavidades por forma).
// Ajuste aqui se um dia precisar de outro tamanho-alvo por padrão.
const TAMANHO_FESTA_PESO = 19
const TAMANHO_FESTA_LABEL = 'Festa'

// Folha de opções do ingrediente (alternativa visível ao deslizar a linha)
const ingOpcoesKey = ref(null)
const ingOpcoes = computed(() => form.ingredientes.find(i => i._key === ingOpcoesKey.value) || null)
const temOpcaoEspecial = (ing) => ing.gera_peso === false || !!ing.papel || !!ing.sem_baixa
function abrirOpcoesIng(ing) { ingOpcoesKey.value = ing._key }
function fecharOpcoesIng() { ingOpcoesKey.value = null }
async function removerDaFolha() {
  const idx = form.ingredientes.findIndex(i => i._key === ingOpcoesKey.value)
  fecharOpcoesIng()
  if (idx >= 0) await removerIngrediente(idx)
}

// Categorias com chip/identidade própria: nelas o nome NÃO transforma a receita
// em "trufa" (ex.: "Caixa 6 trufas Tradicionais" é Presentes e não entra em Trufa).
// Receitas de categoria vazia/antiga (ex.: "Festa") ainda são reconhecidas pelo nome.
const CATEGORIAS_PROPRIAS = ['cone', 'barra', 'brownie', 'bolo', 'ovo', 'pascoa', 'base', 'presentes']
function ehTrufa(r) {
  const cat = normalizar(r.categoria)
  if (cat.includes('trufa')) return true
  if (CATEGORIAS_PROPRIAS.some(c => cat.includes(c))) return false
  return normalizar(r.nome).includes('trufa')
}

// Escala um grupo de ingredientes (ex.: só a casca, ou só o recheio) por `fator`
// e MUTA `ing.quantidade` de cada um para um valor inteiro, garantindo que a
// soma final bata exatamente com `alvoGramas` (ex.: 6g de casca, 13g de recheio).
// Método "maiores restos": arredonda todo mundo para baixo e distribui as
// unidades que faltam para quem tem a maior parte fracionária — assim nenhum
// ingrediente fica quebrado (5,91g) e a simetria/soma da receita se mantém.
// Produtos "contados" (unidade/embalagem, ex.: 1 forminha, 1 saquinho) não
// entram no rateio — continuam arredondados para cima, como antes.
function aplicarRateioInteiro(itens, alvoGramas) {
  const pool = []
  let pesoJaAlocado = 0

  itens.forEach(({ ing, fator }) => {
    const orig = Number(ing.quantidade || 0)
    let contado = false
    if (ing.tipo === 'produto') {
      const prod = s.produtos.find(p => p.uuid === ing.id)
      if (prod && (prod.unidade_base === 'un' || isProdutoEmbalagem(prod))) {
        contado = true
        const nova = Math.max(1, Math.ceil(orig * fator))
        ing.quantidade = nova
        pesoJaAlocado += prod.peso_unitario ? nova * prod.peso_unitario : 0
      }
    }
    if (!contado) pool.push({ ing, bruto: orig * fator })
  })

  if (pool.length === 0) return

  const alvoPool = Math.max(0, Math.round(alvoGramas - pesoJaAlocado))
  const pisos = pool.map(p => Math.floor(p.bruto))
  const somaPisos = pisos.reduce((a, b) => a + b, 0)
  let resto = alvoPool - somaPisos

  const ordem = pool
    .map((p, i) => ({ i, frac: p.bruto - Math.floor(p.bruto) }))
    .sort((a, b) => b.frac - a.frac)

  const valores = [...pisos]
  let k = 0
  while (resto > 0 && k < ordem.length) { valores[ordem[k].i]++; resto--; k++ }
  k = ordem.length - 1
  while (resto < 0 && k >= 0) {
    if (valores[ordem[k].i] > 0) { valores[ordem[k].i]--; resto++ }
    k--
  }

  pool.forEach((p, i) => { p.ing.quantidade = valores[i] })
}

function duplicarComoTamanhoFesta(r) {
  const pesoAtual = Number(r.peso_unitario) || 0
  const rendimentoAtual = Number(r.rendimento) || 1
  const pesoTotalAtual = s.getPesoTotal(r) // peso físico total do lote (casca + recheio)

  const clone = JSON.parse(JSON.stringify(r))
  clone.uuid = null
  clone.tamanho = TAMANHO_FESTA_LABEL
  clone.peso_unitario = TAMANHO_FESTA_PESO
  clone.nome = `${clone.nome} - ${TAMANHO_FESTA_LABEL} ${TAMANHO_FESTA_PESO}g`

  const ingredientesCasca = (r.ingredientes || []).filter(i => i.papel === 'casca')
  const ingredientesRecheio = (r.ingredientes || []).filter(i => i.papel !== 'casca')
  const temCascaMarcada = ingredientesCasca.length > 0

  if (pesoAtual > 0 && pesoTotalAtual > 0 && temCascaMarcada) {
    // ── Casca e recheio NÃO encolhem na mesma proporção ───────────────────
    // A casca é uma camada fina (proporcional à ÁREA da trufa); o recheio é
    // o "miolo" (proporcional ao VOLUME). Numa esfera, área ~ raio² e
    // volume ~ raio³ — por isso, ao diminuir o peso total, o peso da casca
    // cai menos que proporcionalmente. Aproximamos isso escalando a casca
    // por (pesoNovo / pesoAtual) ^ (2/3) e deixando o recheio absorver o
    // restante do peso da unidade.
    const pesoCascaAtualTotal = s.getPesoTotal({ ingredientes: ingredientesCasca })
    const pesoRecheioAtualTotal = s.getPesoTotal({ ingredientes: ingredientesRecheio })

    const cascaPorUnidadeAtual = pesoCascaAtualTotal / rendimentoAtual
    let cascaPorUnidadeNova = cascaPorUnidadeAtual * Math.pow(TAMANHO_FESTA_PESO / pesoAtual, 2 / 3)
    // Arredondar a casca para inteiro (ex.: 5.9 -> 6) e ajustar recheio para preservar 19g
    const cascaPorUnidadeArredondada = Math.round(cascaPorUnidadeNova)
    cascaPorUnidadeNova = cascaPorUnidadeArredondada
    const recheioPorUnidadeNova = Math.max(TAMANHO_FESTA_PESO - cascaPorUnidadeNova, 0)

    // Se a receita original é "por unidade" (rendimento = 1), mantemos o
    // rendimento como 1 e apenas escalamos as quantidades por unidade.
    // Caso contrário, calculamos quantas unidades "Festa" cabem no lote
    // total de ingredientes original.
    const rendimentoNovo = rendimentoAtual === 1
      ? 1
      : Math.max(1, Math.round(pesoTotalAtual / TAMANHO_FESTA_PESO))
    clone.rendimento = rendimentoNovo

    const cascaTotalNova = cascaPorUnidadeNova * rendimentoNovo
    const recheioTotalNova = recheioPorUnidadeNova * rendimentoNovo

    const fatorCasca = pesoCascaAtualTotal > 0 ? cascaTotalNova / pesoCascaAtualTotal : 1
    const fatorRecheio = pesoRecheioAtualTotal > 0 ? recheioTotalNova / pesoRecheioAtualTotal : 1

    aplicarRateioInteiro(
      clone.ingredientes.filter(i => i.papel === 'casca').map(ing => ({ ing, fator: fatorCasca })),
      cascaTotalNova
    )
    aplicarRateioInteiro(
      clone.ingredientes.filter(i => i.papel !== 'casca').map(ing => ({ ing, fator: fatorRecheio })),
      recheioTotalNova
    )
  } else if (pesoTotalAtual > 0) {
    // Nenhum ingrediente marcado como "Casca": não dá pra diferenciar casca
    // de recheio. Se a receita original for "por unidade" (rendimento=1),
    // fazemos escala uniforme por unidade. Senão, interpretamos os ingredientes
    // como lote e calculamos o novo rendimento a partir do peso total.
    if (rendimentoAtual === 1 && pesoAtual > 0) {
      const fator = TAMANHO_FESTA_PESO / pesoAtual
      aplicarRateioInteiro(
        clone.ingredientes.map(ing => ({ ing, fator })),
        TAMANHO_FESTA_PESO
      )
      clone.rendimento = 1
    } else {
      clone.rendimento = Math.max(1, Math.round(pesoTotalAtual / TAMANHO_FESTA_PESO))
    }
  }

  // Ponto de partida para o preço: mantém a MESMA margem por grama da receita
  // original — o usuário pode reajustar antes de salvar, usando os botões de markup.
  clone.preco_sugerido = pesoAtual > 0
    ? arredondarPrecoSugerido((r.preco_sugerido || 0) * (TAMANHO_FESTA_PESO / pesoAtual))
    : null

  if (clone.ingredientes) {
    clone.ingredientes.forEach(i => i._key = Math.random().toString(36).slice(2, 11))
  }

  Object.assign(form, getEmptyForm())
  Object.assign(form, clone)
  resetarAbaForm()
  abrirReceita()

  if (!temCascaMarcada) {
    s.notify('Nenhum ingrediente estava marcado como "Casca" nesta receita — os valores foram estimados com escala uniforme. Marque a casca (botão "Papel" ao arrastar o ingrediente) para um cálculo mais preciso da próxima vez.', 'warning', 6000)
  }
}

function duplicarReceita(r) {
  const clone = JSON.parse(JSON.stringify(r))
  clone.uuid = null // Força criação de novo registro
  clone.nome = `${clone.nome} (Cópia)`
  if (clone.ingredientes) {
    clone.ingredientes.forEach(i => i._key = Math.random().toString(36).slice(2, 11))
  }
  Object.assign(form, clone)
  resetarAbaForm()
  abrirReceita()
}

function handleNomeClick(ing, idx) {
  // Agora sempre abre o seletor para permitir escolher ou trocar o item facilmente
  abrirPicker(idx)
}

const custoMaoDeObraTotal = computed(() => Math.max(0, Number(form.mao_de_obra_fixa) || 0))

const form = reactive(getEmptyForm())
const catalogo = ref([])
carregarCatalogo().then(lista => { catalogo.value = lista })
const formas = computed(() => catalogo.value.filter(f => f.tipo === 'forma'))
const formaSelecionada = computed(() => formas.value.find(f => f.id === form.forma_id))
const formaAmpliada = ref(false)
const fotoAmpliada = ref(null)

const fotoEmEdicao = ref('')
const menuFoto = ref(false)
watch(modal, () => { fotoEmEdicao.value = ''; menuFoto.value = false })
async function escolherFotoReceita(e) {
  const arquivo = e.target.files?.[0]
  e.target.value = ''
  if (!arquivo) return
  try { fotoEmEdicao.value = await redimensionarImagem(arquivo, { maxLado: 1600, qualidade: 0.9 }) }
  catch (err) { s.notify(err.message || 'Não foi possível usar essa foto.', 'error') }
}

const pickerBases = computed(() => {
  const q = normalizar(pickerSearch.value)
  return s.receitas
    .filter(r => r.uuid !== form.uuid && (!q || normalizar(r.nome).includes(q)))
    .map(r => ({ id: r.uuid, nome: r.nome, tipo: 'receita', unidade: r.unidade_rendimento || 'g', rendimento: r.rendimento || '?', key: 'r' + r.uuid }))
    .sort((a, b) => a.nome.localeCompare(b.nome))
})

const pickerInsumos = computed(() => {
  const q = normalizar(pickerSearch.value)
  return s.produtos
    .filter(p => !q || normalizar(p.nome).includes(q))
    .map(p => ({ 
      id: p.uuid, nome: p.nome, tipo: 'produto', 
      unidade: p.unidade_base || 'g', key: 'p' + p.uuid 
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome))
})

const podeCriarNovo = computed(() => {
  const nome = pickerSearch.value.trim()
  if (!nome) return false
  const q = normalizar(nome)
  return !s.produtos.some(p => normalizar(p.nome) === q) && !s.receitas.some(r => normalizar(r.nome) === q)
})

const detalhesIngredientes = computed(() =>
  form.ingredientes
    .filter(ing => ing?.id)
    .map(ing => ({
      key: ing._key,
      nome: getNomeIng(ing) || 'Item removido',
      quantidade: `${Number(ing.quantidade || 0)} ${getUnidade(ing)}`,
      custo: R$(getCustoComposicao(ing))
    }))
)

const totalIngredientesG = computed(() => s.getPesoTotal(form))
const lucro = computed(() => s.getLucroInfo(form))
const nivelForm = computed(() => (Number(form.preco_sugerido) > 0 && lucro.value.custoUnit > 0) ? nivelMargem(lucro.value.percentual) : 'sempreco')
// Tolerância (g) entre a soma dos ingredientes e o peso esperado; usada ao vivo e no salvar
const PESO_TOLERANCIA_G = 5

const pesoEsperado  = computed(() => (!form.rendimento || !form.peso_unitario) ? null : form.rendimento * form.peso_unitario)
const diferencaPeso = computed(() => !pesoEsperado.value ? 0 : totalIngredientesG.value - pesoEsperado.value)

function arredondarPrecoSugerido(valor) {
  // Arredonda PARA CIMA (múltiplo do passo): assim a margem
  // nunca fica abaixo da prometida no botão (arredondar "pro mais próximo"
  // podia cair abaixo, ex.: custo 0,76 × 2 = 1,52 virava 1,50).
  // Até R$ 5 usa passo de R$ 0,10 (senão um custo de R$ 0,76 × 2 pularia de
  // 1,52 para 2,00); de R$ 5 em diante, passo de R$ 0,50.
  const v = Number(valor || 0)
  if (v <= 0) return 0
  const passo = v < 5 ? 0.1 : 0.5
  const n = Math.round((v / passo) * 1e6) / 1e6
  return Math.round(Math.ceil(n) * passo * 100) / 100
}

// Sugestão de preço por MARGEM-alvo (faixas centralizadas em modules/margem.js):
// preço = custo unitário ÷ (1 − margem), arredondado PARA CIMA.
function precoPorMargem(margemPct) {
  return arredondarPrecoSugerido(precoParaMargem(lucro.value.custoUnit, margemPct))
}

// Markup (×) e margem (%) REAIS do preço que está digitado, depois do arredondamento
const markupReal = computed(() => lucro.value.custoUnit > 0 ? Number(form.preco_sugerido || 0) / lucro.value.custoUnit : 0)

/* ── Watchers ─────────────────────────────────────────────────── */
watch(() => form.ingredientes, () => {
  if (!form.eh_intermediaria) return
  const total = totalIngredientesG.value // Recalcula o peso total dos ingredientes
  if (total > 0) {
    form.rendimento = total
    form.unidade_rendimento = 'g'
    if (form.unidade_rendimento === 'g' && !form.peso_unitario) form.peso_unitario = 1
  }
}, { deep: true })

watch(() => form.nome, (v) => {
  if (form.uuid || !v) return
  const n = normalizar(v)
  if      (n.includes('trufa'))   form.categoria = 'Trufa'
  else if (n.includes('cone'))    form.categoria = 'Cone'
  else if (n.includes('barra'))   form.categoria = 'Barra'
  else if (n.includes('brownie')) form.categoria = 'Brownie'
  else if (n.includes('bolo'))    form.categoria = 'Bolo'
  else if (n.includes('ovo'))     form.categoria = 'Páscoa'
  else if (n.includes('recheio')) form.categoria = 'Base'

  if (!form.nome_etiqueta?.trim()) {
    form.nome_etiqueta = limparPrefixoCategoria(v)
  }
})
watch(() => form.eh_intermediaria, (val) => {
  if (!form.uuid && val === 1) form.categoria = 'Base'
})

function definirTipoReceita(tipo) {
  const ehKit = tipo === 'kit'
  form.eh_kit = ehKit
  form.eh_intermediaria = ehKit ? 0 : tipo
  form.usar_em_etiquetas = ehKit ? false : Number(tipo) === 0
  if (Number(tipo) === 1) form.categoria = 'Base'
  if (ehKit) {
    if (!form.categoria || form.categoria === 'Base') form.categoria = 'Presentes'
    if (!form.rendimento) form.rendimento = 1
    form.unidade_rendimento = 'un'
    // Receitas já adicionadas ao kit (ex.: a trufa) são produção separada: sem baixa de estoque
    form.ingredientes.forEach(i => { if (i.tipo === 'receita' && i.sem_baixa === undefined) i.sem_baixa = true })
  }
}

/* ── Helpers ──────────────────────────────────────────────────── */
function getNomeIng(ing) {
  if (!ing.id) return ''
  const alvo = ing.tipo === 'receita' ? s.receitas.find(r => r.uuid === ing.id) : s.produtos.find(p => p.uuid === ing.id)
  return alvo?.nome || 'Removido'
}
function gerarPromptDescricaoComercial() {
  const ingredientes = form.ingredientes
    .map(ing => {
      const nome = getNomeIng(ing)
      if (!nome || nome === 'Removido') return null
      if (ing.papel === 'recheio') return `${nome} (recheio)`
      if (ing.papel === 'casca') return `${nome} (casca/base)`
      return nome
    })
    .filter(Boolean)
  const contexto = [
    'Você é redator de um cardápio de confeitaria. Crie uma descrição comercial curta, natural e convidativa para o produto informado.',
    '',
    'Regras obrigatórias:',
    '- Máximo de 80 caracteres, preferencialmente uma única linha.',
    '- Valorize o sabor do recheio ou a característica principal do produto.',
    '- Não mencione chocolate ao leite, chocolate branco ou outros chocolates usados apenas como cobertura ou base.',
    '- Não repita o nome, categoria ou peso do produto.',
    '- Não liste ingredientes como ficha técnica.',
    '- Não mencione embalagem, etiqueta, armazenamento ou modo de preparo.',
    '- Utilize exclusivamente os sabores e ingredientes cadastrados.',
    '- Não invente textura, origem, benefícios ou características não informadas.',
    '- Evite clichês, exageros e expressões genéricas.',
    '- Priorize uma frase objetiva, comercial e específica para despertar vontade de provar.',
    '- Quando houver um recheio identificado, dê preferência a destacá-lo na descrição.',
    '',
    'Formato de resposta:',
    'Responda somente com a descrição, sem aspas, emojis ou explicações.',
    '',
    'Dados do produto:',
    `Produto: ${form.nome || '[NOME]'}`,
    `Sabores e ingredientes cadastrados: ${ingredientes.length ? ingredientes.join(', ') : '[INGREDIENTES]'}`,
  ]
  return contexto.join('\n')
}
async function copiarPromptDescricaoComercial() {
  const prompt = gerarPromptDescricaoComercial()
  try {
    await navigator.clipboard.writeText(prompt)
    s.notify?.('Prompt copiado! Cole numa IA e depois traga a sugestão para este campo.')
  } catch {
    window.prompt('Copie o prompt abaixo e cole numa IA:', prompt)
  }
}
function getUnidade(ing) {
  if (ing.tipo === 'receita') return s.receitas.find(r => r.uuid === ing.id)?.unidade_rendimento || 'g'
  return s.produtos.find(p => p.uuid === ing.id)?.unidade_base || 'g'
}
function getCustoComposicao(ing) {
  const qtd = Number(ing.quantidade || 0)
  if (qtd <= 0 || !ing.id) return 0
  if (ing.tipo === 'receita') {
    const sub = s.receitas.find(r => r.uuid === ing.id)
    if (!sub || !sub.rendimento) return 0
    return (s.getCustoTotal(sub) / (sub.rendimento || 1)) * qtd
  }
  const prod = s.produtos.find(p => p.uuid === ing.id)
  if (!prod || !prod.fator_conversao) return 0
  return ((prod.custo_por_unidade || 0) / (prod.fator_conversao || 1)) * qtd
}

/* ── Calculadora de Proporção ────────────────────────────────────
   Escala todos os ingredientes de uma receita a partir da quantidade
   que a pessoa tem de QUALQUER um deles, mantendo a proporção original.
   Cada linha mostra a unidade certa (g/ml/un), e o rendimento total
   escala junto (ex: rende X un de trufa, ou X g de recheio). */
const receitaProporcao = ref(null)
const propLinhas = ref([])   // [{ id, tipo, nome, unidade, original, valor }]
const propFator = ref(1)

function arredondarProp(v, unidade) {
  if (!isFinite(v) || v < 0) return 0
  return arredondar(v, casasReceita(unidade))
}

function abrirProporcao(r) {
  receitaProporcao.value = r
  propFator.value = 1
  propLinhas.value = (r.ingredientes || [])
    .filter(ing => ing.id && Number(ing.quantidade) > 0)
    .map(ing => {
      const qtd = Number(ing.quantidade)
      return { id: ing.id, tipo: ing.tipo, nome: getNomeIng(ing), unidade: getUnidade(ing), original: qtd, valor: qtd }
    })
  abrirModal('proporcao')
}

function ajustarProporcao(idxAlterado) {
  const alterada = propLinhas.value[idxAlterado]
  if (!alterada || alterada.original <= 0) return
  const fator = (Number(alterada.valor) || 0) / alterada.original
  propFator.value = fator
  propLinhas.value.forEach((l, idx) => {
    if (idx === idxAlterado) return
    l.valor = arredondarProp(l.original * fator, l.unidade)
  })
}

function resetarProporcao() {
  propFator.value = 1
  propLinhas.value.forEach(l => { l.valor = l.original })
}

const rendimentoProporcao = computed(() =>
  arredondarProp((receitaProporcao.value?.rendimento || 0) * propFator.value, receitaProporcao.value?.unidade_rendimento)
)

function ingredienteIncompleto(ing) {
  return !ing?.id || Number(ing.quantidade || 0) <= 0
}

function ingredienteDuplicado(ing, idxAtual) {
  if (!ing?.id) return false
  return form.ingredientes.some((item, idx) =>
    idx !== idxAtual && item?.id === ing.id && item?.tipo === ing.tipo
  )
}

// Detecta conflito: ingrediente é sub-receita MAS também existe como produto no estoque
// Nesse caso o desconto aconteceria em duplicidade na produção
// ── Tooltip de nome completo (toque longo) ──────────────────────
const tooltip = ref({ visivel: false, nome: '', ico: '', x: 0, y: 0 })
let tooltipTimer = null
let tooltipSumirTimer = null

function iniciarTooltip(ing, event) {
  cancelarTooltip()
  const nome = getNomeIng(ing)
  if (!nome || nome === 'Selecionar…') return
  tooltipTimer = setTimeout(() => {
    const touch = event.touches[0]
    const margem = 16
    const larguraEstimada = Math.min(nome.length * 8 + 48, window.innerWidth - margem * 2)
    let x = touch.clientX - larguraEstimada / 2
    x = Math.max(margem, Math.min(x, window.innerWidth - larguraEstimada - margem))
    const y = Math.max(margem, touch.clientY - 56)
    tooltip.value = {
      visivel: true,
      nome,
      ico: ing.tipo === 'receita' ? 'fa-mortar-pestle' : 'fa-box',
      x,
      y
    }
    tooltipSumirTimer = setTimeout(() => { tooltip.value.visivel = false }, 2200)
  }, 450)
}

function cancelarTooltip() {
  clearTimeout(tooltipTimer)
  tooltipTimer = null
}

function ingredienteConflitaComProduto(ing) {
  if (!ing?.id || ing.tipo !== 'receita') return false
  const receita = s.receitas.find(r => r.uuid === ing.id)
  if (!receita) return false
  // Verifica se existe um produto com o mesmo nome no estoque
  const nomeLower = (receita.nome || '').toLowerCase().trim()
  return s.produtos.some(p => (p.nome || '').toLowerCase().trim() === nomeLower)
}

// Detecta conflito inverso: ingrediente é produto MAS existe uma receita com mesmo nome
// Indica que deveria ser sub-receita para o sistema expandir corretamente
function ingredienteDeveriaSerReceita(ing) {
  if (!ing?.id || ing.tipo !== 'produto') return false
  const produto = s.produtos.find(p => p.uuid === ing.id)
  if (!produto) return false
  const nomeLower = (produto.nome || '').toLowerCase().trim()
  return s.receitas.some(r => (r.nome || '').toLowerCase().trim() === nomeLower)
}

function limparPrefixoCategoria(nome) {
  return String(nome || '')
    .replace(/^\s*(trufa|cone|barra|brownie|bolo|ovo)\s+/i, '')
    .trim()
}

/* ── Ingredientes ─────────────────────────────────────────────── */
function addNovoItem() {
  form.ingredientes.push({ _key: Math.random().toString(36).slice(2, 11), id: '', tipo: 'produto', quantidade: null, gera_peso: true, papel: '' })
  abrirPicker(form.ingredientes.length - 1)
}

function abrirPicker(idx) {
  pickerIndex.value = idx; pickerSearch.value = ''; pickerTab.value = 'todos'
  showPicker.value = true
}

function fecharPicker() {
  showPicker.value = false
}
function reordenarIngrediente(de, para) {
  if (para < 0 || para >= form.ingredientes.length || de === para) return
  const itens = [...form.ingredientes]
  const [item] = itens.splice(de, 1)
  itens.splice(para, 0, item)
  form.ingredientes = itens
}

// ── Arrastar para reordenar (drag & drop por toque/mouse) ──────
const rowRefs   = ref([])
const dragIndex = ref(null)
const dragY     = ref(0)
let dragStartY  = 0
let dragRowTops = []
let dragRowH    = 56

function setRowRef(el, i) {
  if (el) rowRefs.value[i] = el
}

function dragRowStyle(i) {
  if (dragIndex.value !== i) return {}
  return { transform: `translateY(${dragY.value}px)`, transition: 'none' }
}

function onHandleDown(i, e) {
  if (form.ingredientes.length < 2) return
  e.stopPropagation()
  dragIndex.value = i
  dragY.value = 0
  dragStartY = e.clientY
  dragRowTops = rowRefs.value.slice(0, form.ingredientes.length).map(el => el?.getBoundingClientRect().top ?? 0)
  dragRowH = rowRefs.value[i]?.getBoundingClientRect().height || 56
  e.target.closest('.ing-drag-handle')?.setPointerCapture?.(e.pointerId)
  if (navigator.vibrate) navigator.vibrate(8)
}

function onHandleMove(e) {
  if (dragIndex.value === null) return
  dragY.value = e.clientY - dragStartY

  const pointerTop = dragRowTops[0] ?? 0
  let alvo = Math.round((dragRowTops[dragIndex.value] + dragY.value - pointerTop) / dragRowH)
  alvo = Math.max(0, Math.min(form.ingredientes.length - 1, alvo))

  if (alvo !== dragIndex.value) {
    dragStartY += (dragRowTops[alvo] - dragRowTops[dragIndex.value])
    reordenarIngrediente(dragIndex.value, alvo)
    dragIndex.value = alvo
  }
}

function onHandleUp(e) {
  if (dragIndex.value === null) return
  e.target.closest('.ing-drag-handle')?.releasePointerCapture?.(e.pointerId)
  dragIndex.value = null
  dragY.value = 0
}
async function removerIngrediente(idx) {
  const ing = form.ingredientes[idx]
  if (!ing) return

  const nome = getNomeIng(ing) || 'este item'
  const ok = await confirm.ask(`Remover ${nome} da receita?`, { type: 'danger' })
  if (!ok) return

  form.ingredientes.splice(idx, 1)
}
function selecionarItem(item) {
  const ing = form.ingredientes[pickerIndex.value]
  ing.id = item.id; ing.tipo = item.tipo
  // Define o padrão automaticamente: embalagens e itens com nomes específicos começam desativados
  ing.gera_peso = !isProdutoEmbalagem(item)
  // Em kit/caixa, uma receita (ex.: trufa) é produção separada: usa no custo, mas não baixa estoque
  if (form.eh_kit && item.tipo === 'receita') ing.sem_baixa = true
  else delete ing.sem_baixa

  fecharPicker()
  restoreAndFocusIngrediente(pickerIndex.value)
}
async function criarNovoInsumo() {
  const nome = pickerSearch.value.trim()
  if (!nome) return
  const existente = s.produtos.find(p => normalizar(p.nome) === normalizar(nome))
  let produto = existente
  if (!produto) {
    const novo = { uuid: crypto.randomUUID(), nome, unidade_base: 'g' }
    await s.salvarProduto(novo)
    produto = novo
  }
  const ing = form.ingredientes[pickerIndex.value]
  ing.id = produto.uuid; ing.tipo = 'produto'
  fecharPicker()
  restoreAndFocusIngrediente(pickerIndex.value)
}

/**
 * UI/UX: Foca no campo de quantidade do ingrediente adicionado.
 * Como o modal de receita nunca é desmontado (showPicker é independente),
 * o scroll é preservado. Apenas scrollIntoView garante a visibilidade.
 */
function restoreAndFocusIngrediente(idx) {
  if (idx === null || idx === undefined) return
  nextTick(() => {
    const input = document.getElementById(`ing-qty-${idx}`)
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      input.focus({ preventScroll: true })
      if (typeof input.select === 'function') input.select()
    }
  })
}

/* ── Modal ────────────────────────────────────────────────────── */
function abrir(r) {
  fotoEmEdicao.value = ''
  formaAmpliada.value = false
  Object.assign(form, getEmptyForm())
  resetarAbaForm()
  ingOpcoesKey.value = null
  if (r) Object.assign(form, {
    uuid: r.uuid, nome: r.nome, nome_etiqueta: r.nome_etiqueta || '',
    usar_em_etiquetas: r.usar_em_etiquetas ?? !Number(r.eh_intermediaria),
    categoria: r.categoria, tamanho: r.tamanho || '', eh_intermediaria: r.eh_intermediaria, eh_kit: !!r.eh_kit,
    rendimento: r.rendimento, unidade_rendimento: r.unidade_rendimento, peso_unitario: r.peso_unitario,
    preco_sugerido: r.preco_sugerido, mao_de_obra_fixa: r.mao_de_obra_fixa ?? 0, modo_preparo: r.modo_preparo, descricao_comercial: r.descricao_comercial || '', tempo_preparo_min: r.tempo_preparo_min,
    validade_dias: r.validade_dias ?? null, conservacao: r.conservacao || '', forma_id: r.forma_id || '', foto: r.foto || '',
    ingredientes: (r.ingredientes || []).map(i => ({ ...i, _key: i.id + Math.random() }))
  })
  abrirReceita()
}

const alertasAnalise = ref([])
const alertasOcultos = ref([])
const mostrarOcultos = ref(false)
const todasAlertasAnalise = ref([])

function chaveAviso(a) {
  return `${a.receitaId}|${a.tipo}`
}

function aplicarAlertasAnalise(todas, ignorados = []) {
  todasAlertasAnalise.value = Array.isArray(todas) ? todas : []
  const ignoradas = new Set((ignorados || []).filter(Boolean))
  alertasAnalise.value = todasAlertasAnalise.value.filter(a => !ignoradas.has(chaveAviso(a)))
  alertasOcultos.value = todasAlertasAnalise.value.filter(a => ignoradas.has(chaveAviso(a)))
}

async function calcularAnalise() {
  const todas = analisarReceitas(s)
  try {
    const ignorados = await s.getAnaliseIgnorados()
    aplicarAlertasAnalise(todas, ignorados)
  } catch (e) {
    aplicarAlertasAnalise(todas, [])
  }
  analiseCarregada.value = true
}

async function rodarAnaliseReceitas() {
  mostrarOcultos.value = false
  await calcularAnalise()
  abrirModal('analise-receitas')
}

// O item "Análise" do menu Ferramentas mostra a contagem de alertas:
// calcula quando os dados carregam e de novo quando um modal fecha (ex.: após salvar).
const analiseCarregada = ref(false)
function atualizarFaixaAnalise() {
  if (s.loading) return
  calcularAnalise().catch(() => { analiseCarregada.value = false })
}
watch(() => s.loading, atualizarFaixaAnalise, { immediate: true })
watch(modal, m => { if (!m) atualizarFaixaAnalise() })

// Fechar um modal é assíncrono aqui: fecharModal() aciona o botão "Voltar" do
// navegador e só troca `modal` quando o evento popstate chega. Por isso não dá
// pra abrir o próximo modal logo em seguida (setTimeout(0) corria risco de abrir
// a receita antes do fechamento da análise terminar, e o popstate atrasado acabava
// fechando o modal errado — sintoma: "pisca e volta pra análise"). Em vez disso,
// guardamos a receita pendente e observamos `modal` até ele realmente sair de
// 'analise-receitas' pra então abrir a receita.
let receitaPendenteAposFecharAnalise = null
watch(modal, (novo) => {
  if (receitaPendenteAposFecharAnalise && novo !== 'analise-receitas') {
    const r = receitaPendenteAposFecharAnalise
    receitaPendenteAposFecharAnalise = null
    abrir(r)
  }
})

function abrirReceitaDaAnalise(receitaId) {
  const receita = s.receitas.find(r => r.uuid === receitaId)
  if (!receita) return

  if (modal.value === 'analise-receitas') {
    receitaPendenteAposFecharAnalise = receita
    fecharModal()
    return
  }

  abrir(receita)
}

function dadosRelatorio() {
  return {
    empresa: s.company,
    receitas: listaFiltrada.value,
    produtos: s.produtos,
    todasReceitas: s.receitas
  }
}

function gerarRelatorio() {
  gerarRelatorioReceitas(dadosRelatorio())
}

function gerarRelatorioMd() {
  gerarRelatorioReceitasMd(dadosRelatorio())
}

async function desconsiderarAviso(a) {
  try {
    await s.ignorarAnalise(chaveAviso(a))
    const ignorados = await s.getAnaliseIgnorados()
    aplicarAlertasAnalise(todasAlertasAnalise.value, ignorados)
    s.notify('Aviso ocultado')
  } catch (e) {
    s.notify('Falha ao ocultar aviso', 'error')
  }
}

async function restaurarAviso(a) {
  try {
    await s.desfazerIgnorarAnalise(chaveAviso(a))
    const ignorados = await s.getAnaliseIgnorados()
    aplicarAlertasAnalise(todasAlertasAnalise.value, ignorados)
    s.notify('Aviso restaurado')
  } catch (e) {
    s.notify('Falha ao restaurar aviso', 'error')
  }
}

/* ── Salvar / Excluir ─────────────────────────────────────────── */
// Teto provisório para planejar a produção (não é validade testada em laboratório).
// 3 dias: coco, morango ou maracujá em qualquer nível da composição; 5 dias: demais trufas.
const CONSERVACAO_PADRAO = 'Manter refrigerado até 4 °C'
function nomesDaComposicao(r, vistos = new Set()) {
  return (r.ingredientes || []).flatMap(ing => {
    if (ing.tipo !== 'receita') return [s.produtos.find(x => x.uuid === ing.id)?.nome || '']
    const sub = s.receitas.find(x => x.uuid === ing.id)
    if (!sub || vistos.has(sub.uuid)) return []
    vistos.add(sub.uuid)
    return [sub.nome, ...nomesDaComposicao(sub, vistos)]
  })
}
function validadeSugerida(r) {
  if (Number(r.eh_intermediaria) || r.eh_kit || !ehTrufa(r)) return null
  const nomes = normalizar([r.nome, ...nomesDaComposicao(r)].join(' '))
  return /coco|prestigio|morango|maracuja/.test(nomes) ? 3 : 5
}
const sugestaoForm = computed(() => validadeSugerida(form))

function usarSugestao() {
  form.validade_dias = sugestaoForm.value
  form.conservacao = form.conservacao || CONSERVACAO_PADRAO
}

async function preencherValidades() {
  const pendentes = s.receitas
    .filter(r => !Number(r.validade_dias))
    .map(r => ({ r, dias: validadeSugerida(r) }))
    .filter(p => p.dias)
  if (!pendentes.length) return s.notify('Todas as trufas salvas já têm validade.')

  const grupos = [3, 5]
    .map(d => [d, pendentes.filter(p => p.dias === d).map(p => p.r.nome)])
    .filter(([, nomes]) => nomes.length)
    .map(([d, nomes]) => `${d} dias: ${nomes.join(', ')}`)
  const ok = await confirm.ask(
    `Prazos provisórios, ainda sem teste. ${grupos.join(' | ')}`,
    { title: 'Preencher validades?', type: 'warning', confirmLabel: 'Preencher' }
  )
  if (!ok) return

  let falhas = 0
  for (const { r, dias } of pendentes) {
    try {
      await s.salvarReceita({ ...r, validade_dias: dias, conservacao: r.conservacao || CONSERVACAO_PADRAO })
      // a receita aberta no formulário não pode sobrescrever o que acabou de ser gravado
      if (r.uuid === form.uuid) {
        form.validade_dias = dias
        form.conservacao = form.conservacao || CONSERVACAO_PADRAO
      }
    } catch (error) {
      falhas++
      if (!error?.validation) console.error(error)
    }
  }
  s.notify(falhas ? `${falhas} receita(s) não foram atualizadas.` : 'Validades preenchidas.', falhas ? 'error' : 'success')
}

// ── Alterações não salvas e nome obrigatório ────────────────
const {
  foiAlterado, marcarInicial, podeDescartar, fecharProtegido: fecharReceita, guarda,
  erro: erroNome, tremer, limparErro, avisarCampo,
} = useFormProtegido({
  aberto: () => modal.value === 'receita',
  estado: () => form,
  fechar: fecharModal,
  // O "Voltar" fecha primeiro o que está por cima da receita
  camada: () => {
    if (fotoEmEdicao.value) return () => { fotoEmEdicao.value = '' }
    if (showPicker.value) return fecharPicker
    if (ingOpcoesKey.value) return fecharOpcoesIng
    if (menuReceitaAberto.value) return () => { menuReceitaAberto.value = false }
    return null
  },
})

const editando = ref(false)
let formInicial = null
function abrirReceita() {
  // Receita existente abre em leitura; nova/cópia já abre editando
  editando.value = !form.uuid
  formInicial = JSON.parse(JSON.stringify(form))
  abrirModal('receita', guarda)
  marcarInicial()
}
async function cancelarEdicao() {
  if (!form.uuid) return fecharReceita()
  if (!(await podeDescartar())) return
  Object.assign(form, getEmptyForm(), formInicial ? JSON.parse(JSON.stringify(formInicial)) : {})
  menuFoto.value = false
  editando.value = false
  marcarInicial()
}

async function salvar() {
  if (!String(form.nome || '').trim()) {
    trocarAba('basico')
    return avisarCampo('rec-nome')
  }
  if (!form.eh_intermediaria && pesoEsperado.value && Math.abs(diferencaPeso.value) > PESO_TOLERANCIA_G) {
    const ok = await confirm.ask(
      `A soma dos ingredientes (${totalIngredientesG.value.toFixed(0)}g) difere do peso esperado (${pesoEsperado.value.toFixed(0)}g). Deseja salvar assim mesmo?`,
      { title: 'Divergência de Peso', type: 'warning', confirmLabel: 'Salvar mesmo assim' }
    )
    if (!ok) return 
  }

  // Alerta de Prejuízo: Se houver preço de venda e o lucro for negativo
  if (form.preco_sugerido > 0 && lucro.value.valor < 0) {
    const ok = await confirm.ask(
      `O preço de venda (${R$(form.preco_sugerido)}) está abaixo do custo de produção (${R$(lucro.value.custoUnit)}). Você terá um prejuízo de ${R$(Math.abs(lucro.value.valor))} por unidade. Deseja salvar assim mesmo?`,
      { title: 'Aviso de Prejuízo', type: 'danger', confirmLabel: 'Salvar com Prejuízo' }
    )
    if (!ok) return
  }

  saving.value = true
  try {
    const payload = { ...form }
    if (!payload.uuid) payload.uuid = crypto.randomUUID()
    payload.descricao_comercial = String(payload.descricao_comercial || '').trim()
    payload.ingredientes = payload.ingredientes.map(({ _key, ...rest }) => rest)
    await s.salvarReceita(payload)
    fecharModal()
  } catch (error) {
    if (!error?.validation) console.error(error)
  } finally { saving.value = false }
}

// Excluir via botão dentro do modal (receita já aberta)
async function excluir() {
  if (!form.uuid) return
  await confirmarExclusao({
    nome: form.nome, entidade: 'receita',
    onConfirm: () => s.excluirReceita(form.uuid),
    onDone: fecharModal,
  })
}

// Excluir direto pelo swipe (sem modal aberto)
async function excluirDireto(r) {
  await confirmarExclusao({
    nome: r.nome, entidade: 'receita',
    onConfirm: () => s.excluirReceita(r.uuid),
  })
}
</script>

<style scoped>

.rec-fab-publicar {
  position: fixed; right: 16px; bottom: 142px; z-index: var(--z-fab);
  display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 18px;
  border-radius: var(--r-full); border: 1.5px solid var(--gold); background: var(--surface); color: var(--brown-dark);
  font-family: inherit; font-weight: 800; font-size: var(--fs-md);
  box-shadow: 0 3px 12px rgba(95, 45, 47, .22); touch-action: manipulation;
  transition: transform var(--t), background var(--t);
}
.rec-fab-publicar i { color: var(--gold-dark); font-size: var(--fs-xl); }
.rec-fab-publicar:active { transform: scale(.95); }
.rec-fab-publicar:disabled { opacity: .7; cursor: wait; }
.rec-fab-publicar:focus-visible { outline: 2px solid var(--gold); outline-offset: 3px; }

.label-linha { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.hist-preco-btn {
  display: inline-flex; align-items: center; gap: 4px;
  background: none; border: none; color: var(--brown-mid);
  font-size: var(--fs-sm); font-weight: 700; cursor: pointer; padding: 2px 0;
}
.hist-preco-btn:hover { color: var(--brown-dark); }

/* Modal "Detalhes dos Ingredientes": .modal-inner base (main.css) só tem padding
   vertical — aqui soma-se o padding lateral padrão do app, sem afetar o outro
   uso de .modal-inner (picker de ingredientes) que é intencionalmente edge-to-edge. */
.modal-inner-padded { padding-left: 16px; padding-right: 16px; }

/* Menu Ferramentas (⋯) na linha do título — ação essencial da tela */
.rec-menu {
  display: grid; place-items: center; flex-shrink: 0;
  width: 40px; height: 40px; margin-right: -8px; border: 0; border-radius: 50%;
  background: transparent; color: var(--ink); font-size: var(--fs-xl); cursor: pointer;
  transition: background var(--t), transform var(--t);
}
.rec-menu:active { background: rgba(62, 31, 27, .08); transform: scale(.92); }
.rec-menu:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
/* Nível 3 entra/sai animando a altura (grid 0fr → 1fr); sem variação não ocupa nada */
.rec-var { display: grid; grid-template-rows: 1fr; }
.rec-var-inner { min-height: 0; overflow: hidden; }
.rec-var-inner > * { margin: 2px 0 8px; }
.rec-var-enter-active, .rec-var-leave-active { transition: grid-template-rows var(--t), opacity var(--t); }
.rec-var-enter-from, .rec-var-leave-to { grid-template-rows: 0fr; opacity: 0; }
@media (prefers-reduced-motion: reduce) { .rec-var-enter-active, .rec-var-leave-active { transition: none; } }
.rec-sub-num { font-family: var(--mono); font-size: var(--fs-sm); color: var(--brown-mid); }
.menu-grupo-titulo { margin: 4px 20px 6px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .8px; color: var(--muted); }

/* ── Cadastro em 4 blocos ── */
.bloco-sep { height: 1px; background: var(--border); margin: 14px 0; }
.peso-diff { display: flex; gap: 6px; align-items: baseline; }
.peso-diff.peso-alerta { color: var(--orange); font-weight: 700; }
.profit-grupo { font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .8px; color: var(--muted); }
.profit-grupo small { text-transform: none; letter-spacing: 0; font-weight: 600; }
.profit-label small { color: var(--muted); font-weight: 600; }
.profit-conta { border-top: 1px solid var(--border); margin-top: 4px; padding-top: 4px; }
.profit-conta > summary { list-style: none; cursor: pointer; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 7px; font-size: var(--fs-sm); font-weight: 800; color: var(--brown); }
.profit-conta > summary::-webkit-details-marker { display: none; }
.profit-conta > summary::after { content: ''; width: 8px; height: 8px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(45deg); transition: transform var(--t); }
.profit-conta[open] > summary::after { transform: rotate(-135deg); }
.profit-conta .profit-grupo { margin-top: 6px; }


/* Badge "Festa" no título da receita, dentro da lista */
.recipe-tamanho-badge {
  display: inline-flex; align-items: center;
  font-size: var(--fs-sm); font-weight: 800;
  color: var(--purple);
  background: var(--purple-bg);
  border-radius: var(--r-full);
  padding: 1px 8px;
  margin-left: 6px;
  vertical-align: middle;
}

.receita-toggle-line {
  display:flex;
  align-items:flex-start;
  gap:10px;
  padding:10px 12px;
  border:1px solid var(--border);
  border-radius:var(--r-md);
  background:var(--surface);
  color:var(--text);
  cursor:pointer;
}
.receita-toggle-line input { margin-top:2px; accent-color:var(--brown); flex-shrink:0; }
.receita-toggle-line span { display:flex; flex-direction:column; gap:2px; min-width:0; }
.receita-toggle-line strong { font-size:var(--fs-sm); color:var(--brown-dark); }
.receita-toggle-line small { font-size: var(--fs-sm); color:var(--muted); line-height:1.3; }

/* stepper de ingredientes → main.css */
.ing-tooltip-flutuante {
  position: fixed;
  z-index: var(--z-critical);
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(30, 18, 10, 0.92);
  color: var(--surface);
  padding: 10px 14px;
  border-radius: var(--r-md);
  box-shadow: 0 8px 24px rgba(0,0,0,.28), 0 2px 6px rgba(0,0,0,.18);
  backdrop-filter: blur(6px);
  pointer-events: none;
  max-width: calc(100vw - 32px);
}
.ing-tooltip-ico { font-size: var(--fs-xl); flex-shrink: 0; }
.ing-tooltip-txt {
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: 1.3;
  white-space: normal;
  word-break: break-word;
}
.tooltip-fade-enter-active { transition: opacity var(--t), transform var(--t); }
.tooltip-fade-leave-active { transition: opacity .25s ease, transform .25s ease; }
.tooltip-fade-enter-from  { opacity: 0; transform: translateY(4px) scale(.97); }
.tooltip-fade-leave-to    { opacity: 0; transform: translateY(-4px) scale(.97); }

/* ── Swipe de ingredientes ─────────────────────────────────── */
.ing-row-slim { margin-bottom: 4px; }

/* ── Alça de arrastar (drag handle) ─────────────────────────── */
.ing-drag-handle {
  width: 30px;
  height: 44px;
  margin-right: 4px;
  margin-left: -4px;
  flex-shrink: 0;
  border: none;
  background: transparent;
  color: var(--text-faint);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  padding: 0;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  transition: color var(--t), background var(--t);
  border-radius: var(--r-sm);
}
.ing-drag-dots {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 30px;
  border-radius: var(--r-s);
  font-size: var(--fs-sm);
  transition: background var(--t), color var(--t);
  pointer-events: none;
}
.ing-drag-handle:active,
.ing-row-slim.is-dragging .ing-drag-handle {
  cursor: grabbing;
}
.ing-drag-handle:active .ing-drag-dots,
.ing-row-slim.is-dragging .ing-drag-dots {
  background: var(--gold-bg);
  color: var(--gold-dark);
}

/* Linha sendo arrastada: destaca-se do resto da lista */
.ing-row-slim {
  position: relative;
}
.ing-row-slim.is-dragging {
  z-index: 20;
  border-radius: var(--r-md);
}
.ing-row-slim.is-dragging .ing-row-content,
.ing-row-slim.is-dragging .ing-row-meta {
  background: var(--surface);
  box-shadow: var(--shadow-md);
  border-radius: var(--r-md);
}

/* Animação de reordenação (as demais linhas "deslizam" para o novo lugar) */
.ing-drag-move {
  transition: transform .28s var(--t-spring);
}

.ing-papel-chip {
  font-size: var(--fs-sm);
  font-weight: 700;
  text-transform: uppercase;
  padding: 1px 6px;
  border-radius: var(--r-full);
  margin-left: 6px;
  color: var(--surface);
  flex-shrink: 0;
}
.ing-papel-chip.chip-casca   { background: var(--brown-mid); }
.ing-papel-chip.chip-recheio { background: var(--gold); }

/* ── Análise de discrepâncias entre receitas ──────────────────── */
.tab-actions .btn-icon { position: relative; }
.badge-alerta {
  position: absolute;
  top: -4px;
  right: -4px;
  background: var(--red);
  color: var(--surface);
  font-size: var(--fs-3xs);
  font-weight: 700;
  min-width: 16px;
  height: 16px;
  border-radius: var(--r-s);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 3px;
  line-height: 1;
}

.analise-receitas {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.analise-topo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.analise-vazia {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--green);
  font-weight: 600;
  padding: 12px 4px;
  margin: 0;
}

/* ── Calculadora de Proporção ── */
.prop-modal-body {
  padding-bottom: max(32px, calc(20px + env(safe-area-inset-bottom)));
}
.prop-receita-nome {
  font-size: var(--fs-xl);
  font-weight: 800;
  color: var(--brown-dark);
}
.prop-hint {
  font-size: var(--fs-sm);
  color: var(--muted);
  margin: 2px 0 4px;
  line-height: 1.45;
}
.prop-card {
  padding: 4px 0;
}
.prop-linha {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}
.prop-linha:last-child {
  border-bottom: none;
}
.prop-linha-icone {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--brown-mid);
  font-size: var(--fs-sm);
  flex-shrink: 0;
}
.prop-linha-nome {
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--text);
  flex: 1;
  min-width: 0;
}
.prop-linha-input {
  flex-shrink: 0;
  width: 128px;
}
.prop-linha-input .input {
  text-align: right;
  font-weight: 700;
}
.prop-resultado {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: var(--r-lg);
  background: var(--gold-bg);
  border: 1px solid var(--gold);
}
.prop-resultado-icone {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--gold);
  color: var(--brown-dark);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--fs-xl);
  flex-shrink: 0;
}
.prop-resultado-texto {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.prop-resultado-label {
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--brown-mid);
  text-transform: uppercase;
  letter-spacing: .4px;
}
.prop-resultado-valor {
  font-size: var(--fs-lg);
  font-weight: 800;
  font-family: var(--mono);
  color: var(--brown-dark);
}
.prop-btn-reset {
  width: 100%;
}

.analise-vazia-suave {
  color: var(--muted);
}

.analise-resumo {
  font-size: var(--fs-md);
  color: var(--muted);
  margin: 0;
}

.analise-lista,
.analise-secao-oculta {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.analise-secao-titulo {
  font-size: var(--fs-sm);
  font-weight: 700;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: .04em;
  margin-top: 2px;
}

.analise-item {
  border: 1px solid var(--border);
  border-left-width: 4px;
  border-radius: var(--r-md);
  padding: 10px 12px;
  cursor: pointer;
  background: var(--surface);
  transition: background var(--t), border-color var(--t);
}
.analise-item:active { background: var(--gray-bg); }
.analise-item.gravidade-alta  { border-left-color: var(--red); }
.analise-item.gravidade-media { border-left-color: var(--amber); }
.analise-item-oculta { background: var(--gray-bg); }

.analise-item-hdr {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.analise-badge {
  font-size: var(--fs-sm);
  font-weight: 700;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: var(--r-full);
  color: var(--surface);
}
.analise-badge.badge-alta  { background: var(--red); }
.analise-badge.badge-media { background: var(--amber); }
.analise-badge.badge-oculta { background: var(--muted); }

.analise-categoria {
  font-size: var(--fs-sm);
  color: var(--muted);
  font-weight: 600;
  margin-left: 2px;
}

.analise-item-titulo {
  font-weight: 700;
  font-size: var(--fs-md);
  margin-bottom: 2px;
  color: var(--brown-dark);
}

.analise-item-msg {
  font-size: var(--fs-sm);
  color: var(--muted);
  line-height: 1.35;
}

/* Botão "⋯" e folha de opções do ingrediente */
.ing-mais-btn {
  position: relative; flex-shrink: 0; width: 36px; height: 36px; margin: auto 6px auto -2px; border: 0; border-radius: var(--r-sm);
  background: transparent; color: var(--muted); font-size: var(--fs-xl); cursor: pointer;
}
.ing-mais-btn:active { background: var(--cream-deep); }
.ing-mais-btn.tem { color: var(--brown); }
.ing-mais-btn.tem::after { content: ''; position: absolute; top: 7px; right: 7px; width: 8px; height: 8px; border-radius: 50%; background: var(--orange); }
.ing-op-body { gap: 12px; }
.ing-op-linha {
  display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; padding: 14px 16px; text-align: left; cursor: pointer;
  background: var(--surface); border: 1.5px solid var(--border); border-radius: var(--r-md); font-family: var(--font); color: var(--text);
}
.ing-op-txt, .ing-op-grupo { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.ing-op-txt strong, .ing-op-grupo strong { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.ing-op-txt small, .ing-op-grupo small { font-size: var(--fs-sm); font-weight: 600; line-height: 1.4; color: var(--muted); }
.ing-op-grupo { padding: 14px 16px; background: var(--surface); border: 1.5px solid var(--border); border-radius: var(--r-md); }
.ing-op-switch { flex-shrink: 0; width: 46px; height: 28px; padding: 3px; border-radius: var(--r-md); background: var(--border2); transition: background var(--t); }
.ing-op-switch span { display: block; width: 22px; height: 22px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px rgba(0, 0, 0, .25); transition: transform var(--t); }
.ing-op-switch.on { background: var(--green); }
.ing-op-switch.on span { transform: translateX(18px); }
.ing-op-seg { display: flex; gap: 6px; margin-top: 8px; }
.ing-op-seg button { flex: 1; min-height: 42px; border: 1.5px solid var(--border); border-radius: var(--r-sm); background: var(--cream); font-family: var(--font); font-size: var(--fs-md); font-weight: 800; color: var(--brown-mid); cursor: pointer; }
.ing-op-seg button.sel { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.ing-op-pronto { width: 100%; min-height: 48px; justify-content: center; margin-top: 4px; }
.ing-op-remover { align-self: center; border: 0; background: none; padding: 8px 12px; font-family: var(--font); font-size: var(--fs-md); font-weight: 700; color: var(--red); cursor: pointer; }

/* Forma da receita: a foto é o destaque, o código vem logo ao lado */
.receita-mini { width: 48px; height: 48px; object-fit: cover; background: var(--cream); border: 1px solid var(--border); }
.receita-foto { display: flex; align-items: center; justify-content: center; height: 180px; overflow: hidden; cursor: pointer; border: 1.5px dashed var(--border2); border-radius: var(--r-lg); background: var(--cream); color: var(--muted); font-size: var(--fs-md); }
.receita-foto img { width: 100%; height: 100%; object-fit: cover; }
.receita-foto-acoes { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.forma-card { display: flex; gap: 14px; align-items: center; padding: 12px; margin-bottom: 12px; background: var(--gold-bg); border-radius: var(--r-lg); }
.forma-card.ampliada { flex-direction: column; align-items: stretch; }
.forma-foto { position: relative; width: 104px; height: 104px; flex-shrink: 0; padding: 0; border: none; border-radius: var(--r-md); overflow: hidden; background: var(--surface); cursor: pointer; }
.forma-card.ampliada .forma-foto { width: 100%; height: 280px; }
.forma-foto img { width: 100%; height: 100%; object-fit: contain; }
.forma-foto i { position: absolute; right: 6px; bottom: 6px; padding: 6px; border-radius: var(--r-s); font-size: var(--fs-sm); background: var(--surface); color: var(--brown-mid); }
.forma-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; overflow-wrap: anywhere; }
.forma-codigo { font-size: var(--fs-4xl); line-height: 1.2; color: var(--brown-dark); }
.forma-nome { font-weight: 700; color: var(--text); }
.forma-detalhe { font-size: var(--fs-sm); color: var(--muted); }

/* ── Formulário em abas ── */
.rec-fixo { position: sticky; top: 0; z-index: 5; padding: 12px 16px 0; background: var(--paper); }
.rec-resumo {
  display: grid; grid-template-columns: repeat(3, 1fr); margin: 0 0 10px; padding: 10px 8px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); text-align: center;
}
.rec-resumo dt { font-size: var(--fs-2xs); font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--text-faint); white-space: nowrap; }
.rec-resumo dd { margin: 2px 0 0; font-size: var(--fs-resumo); font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }

.rec-pane { margin: 12px 16px 16px; padding: 14px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.rec-pane .fg { margin-bottom: 12px; }
.rec-pane .fg:last-child { margin-bottom: 0; }

/* Rótulo + ⓘ na mesma linha */
.lbl { display: flex; align-items: center; gap: 4px; min-height: 22px; }
.lbl--entre { justify-content: space-between; gap: 8px; }
.lbl-esq { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }

/* Cabeçalho do produto */
.rec-topo { display: flex; gap: 12px; align-items: center; margin-bottom: 14px; }
.rec-foto { width: 64px; height: 64px; flex-shrink: 0; padding: 0; overflow: hidden; display: flex; align-items: center; justify-content: center; border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); color: var(--muted); font-size: var(--fs-3xl); cursor: pointer; }
.rec-foto img { width: 100%; height: 100%; object-fit: cover; }
.rec-nome { display: flex; flex-direction: column; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
.rec-nome strong { font-size: var(--fs-xl); color: var(--ink); }
.rec-nome span { font-size: var(--fs-sm); color: var(--muted); }
.rec-foto-menu { display: flex; flex-wrap: wrap; gap: 8px; margin: -4px 0 14px; }

/* Tipo: 3 cards compactos (ícone em cima) */
.rec-tipo .option-card { flex-direction: column; justify-content: center; gap: 4px; min-height: 60px; padding: 8px 4px; text-align: center; }
.rec-tipo .option-label { font-size: var(--fs-xs); line-height: 1.15; }

/* Chips com rolagem horizontal que vão até a borda da tela */
.rec-chips { margin: 0 -16px; padding: 0 16px 2px; }

/* Padrão físico */
.rec-fisico { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 10px; align-items: start; }
.rec-unidades { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
/* Mesma altura do campo Rendimento (.input = 48px) — antes as pílulas tinham 44px e ficavam 4px mais baixas/desalinhadas. */
.rec-unidades { height: 48px; }
.rec-unidades .unit-pill { height: 48px; min-height: 48px; padding: 0 2px; display: flex; align-items: center; justify-content: center; }
.rec-fisico .fg { margin-bottom: 0; }
.rec-fisico + .fg, .rec-fisico { margin-bottom: 16px; }

/* Conferência de peso */
.rec-peso { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; padding: 8px 12px; border-radius: var(--r-md); background: var(--green-bg); color: var(--green); font-size: var(--fs-sm); font-weight: 700; }
.rec-peso span { flex: 1; min-width: 0; }
.rec-peso--alerta { background: var(--orange-bg); color: var(--orange); }

/* Aviso de estado (ex.: sem ingredientes na aba Preço) */
.rec-aviso { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-bottom: 14px; padding: 10px 12px; border-radius: var(--r-md); background: var(--accent-soft); color: var(--ink); font-size: var(--fs-sm); font-weight: 600; }
.rec-aviso span { flex: 1; min-width: 0; }
.rec-aviso-btn { min-height: 36px; padding: 0 12px; border: 0; border-radius: var(--r-full); background: var(--accent); color: var(--surface); font: inherit; font-size: var(--fs-sm); font-weight: 700; cursor: pointer; }

/* Sugestões de preço: valor + nível + margem, sem texto cortado */
.rec-pane .markup-btn { padding: 8px 4px; gap: 1px; }
.rec-pane .markup-btn small { text-transform: none; text-align: center; line-height: 1.25; }
.rec-pane .markup-btn.highlight { border-color: var(--green); }

/* Venda & Rótulo */
.rec-ia { flex-shrink: 0; min-height: 36px; white-space: nowrap; }
.rec-contador { align-self: flex-end; font-size: var(--fs-sm); color: var(--text-faint); font-variant-numeric: tabular-nums; }
.rec-validade { display: flex; gap: 8px; }
.rec-validade .input { flex: 0 0 104px; width: 104px; }
.rec-validade .btn { flex: 1; min-width: 0; white-space: nowrap; }

/* Ingrediente em duas linhas: nome completo em cima; etapa, quantidade e opções embaixo */
.rec-pane .ing-row-content {
  display: grid; grid-template-columns: 30px minmax(0, 1fr); align-items: center; column-gap: 4px; row-gap: 4px;
  min-height: 0; padding: 8px 4px 8px 8px;
}
.rec-pane .ing-row-content.sem-alca { grid-template-columns: minmax(0, 1fr); padding-left: 12px; }
.rec-pane .ing-drag-handle { grid-column: 1; grid-row: 1; margin: 0; height: 32px; }
.rec-pane .ing-btn-name, .rec-pane .ing-l2 { grid-column: -2 / -1; }
.rec-pane .ing-btn-name { align-items: flex-start; min-height: 32px; padding: 4px 0; }
.rec-pane .ing-btn-name .ing-ico-sm { margin-top: 1px; }
.rec-pane .ing-name-txt { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; font-size: var(--fs-lg); font-weight: 700; line-height: 1.25; }
.ing-l2 { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ing-tags { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.rec-pane .ing-papel-chip { margin-left: 0; padding: 2px 8px; }
.rec-pane .ing-qty-stepper { margin: 0; height: 36px; }
.rec-pane .ing-mais-btn { margin: 0; }
.forma-linha { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); }
.forma-linha img { width: 48px; height: 48px; object-fit: contain; flex-shrink: 0; }
.receita-mini-preview { display: block; flex: none; width: 48px; height: 48px; padding: 0; border: 0; border-radius: var(--r-md); background: transparent; cursor: zoom-in; }
.receita-mini-preview .receita-mini { display: block; width: 100%; height: 100%; }
.forma-foto-btn { flex: none; width: 48px; height: 48px; padding: 0; overflow: hidden; border: 0; border-radius: var(--r-sm); background: var(--cream-deep); cursor: zoom-in; }
.forma-foto-btn img { display: block; width: 100%; height: 100%; object-fit: cover; }
.forma-linha-info { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; padding: 0; text-align: left; font: inherit; border: 0; background: transparent; cursor: pointer; }
.forma-linha-info span { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.forma-linha-info small { color: var(--muted); }
.forma-aberta { margin: 10px 0; }
.forma-foto-overlay { position: fixed; inset: 0; z-index: calc(var(--z-modal) + 10); display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(43,21,22,.58); }
.forma-foto-visualizador { position: relative; display: flex; align-items: center; justify-content: center; max-width: 92vw; max-height: 86vh; padding: 10px; border-radius: var(--r-xl); background: var(--surface); box-shadow: var(--shadow-md); }
.forma-foto-visualizador img { display: block; width: auto; height: auto; max-width: calc(92vw - 20px); max-height: calc(86vh - 20px); object-fit: contain; border-radius: var(--r-md); }
.forma-foto-fechar { position: absolute; top: 14px; right: 14px; display: flex; align-items: center; justify-content: center; width: 38px; height: 38px; border: 1px solid var(--border); border-radius: 50%; background: rgba(255,255,255,.94); color: var(--brown-mid); box-shadow: var(--shadow-sm); font-size: var(--fs-xl); cursor: pointer; }
.menu-linha { width: 100%; border-width: 0 0 1px; text-align: left; font: inherit; }
/* Nome da receita inteiro na lista */
:deep(.row-name) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* Lista compacta: foto 56px, margem em coluna própria e nada partido no meio */
.tab-content :deep(.row-icon-wrap),
.tab-content :deep(.receita-mini-preview),
.tab-content :deep(.recipe-icon) { width: 48px; height: 48px; padding: 0; border-radius: var(--r-md); }
.tab-content :deep(.row-name) { white-space: normal; overflow-wrap: anywhere; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.tab-content :deep(.row-sub) { column-gap: 12px; row-gap: 0; }
.tab-content :deep(.row-sub > *) { white-space: nowrap; }
.rec-margem { display: inline-block; min-width: 44px; text-align: right; white-space: nowrap; font-size: var(--fs-xl); font-weight: 800; }
/* Altura igual nos cartões, mesmo quando Venda desce de linha */
.tab-content :deep(.list-row) { min-height: 68px; }
/* Rendimento com − e + (o campo continua aceitando digitação) */
.rec-fisico { grid-template-columns: 118px minmax(0, 1fr); gap: 8px; }
.rec-passo { display: flex; align-items: stretch; border: 1px solid var(--border2); border-radius: var(--r-md); background: var(--surface); overflow: hidden; }
.rec-passo .input { flex: 1; min-width: 0; border: 0; border-radius: 0; text-align: center; }
.rec-passo button { width: 36px; min-height: 48px; flex-shrink: 0; border: 0; background: transparent; color: var(--accent); font-size: var(--fs-5xl); line-height: 1; }
.rec-passo button:active { background: var(--accent-soft); }
.rec-passo button:disabled { opacity: .35; }
.rec-passo .input { padding-inline: 2px; }
.rec-fisico .rec-unidades { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
.rec-fisico .rec-unidades .unit-pill { min-width: 0; width: 100%; padding-inline: 0; }
/* Chips rolam de lado: a borda direita esmaece; a folga no fim deixa o último aparecer inteiro */
.rec-chips {
  flex-wrap: nowrap; overflow-x: auto; margin-right: -16px; padding-right: 36px; scrollbar-width: none;
  -webkit-mask-image: linear-gradient(to right, var(--black) calc(100% - 36px), transparent);
          mask-image: linear-gradient(to right, var(--black) calc(100% - 36px), transparent);
}
.rec-chips::-webkit-scrollbar { display: none; }
.rec-chips > * { flex-shrink: 0; white-space: nowrap; }
.modo-leitura .fg-nome { display: none; }
.modo-leitura .rec-topo { margin-bottom: 10px; }
.modo-leitura .rec-foto { width: 52px; height: 52px; }
.modo-leitura .rec-pane .fg { margin-bottom: 12px; }
.modo-leitura .rec-passo { border-color: transparent; background: transparent; }
.modo-leitura .rec-passo button { display: none; }
.modo-leitura .rec-passo .input { text-align: left; padding-inline: 0; font-weight: 700; }
.modo-leitura .rec-unidades { display: block; }
.modo-leitura .forma-select { display: none; }
.rec-nao-salvo { display: table; margin-top: 2px; font-family: var(--font); line-height: 1.3; }

/* Leitura da aba Básico: ficha com tudo alinhado à esquerda,
   rótulo pequeno em cima e valor forte logo abaixo, na mesma coluna */
.modo-leitura #rec-pane-basico { padding: 16px; text-align: left; }
.modo-leitura #rec-pane-basico .rec-topo { margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
.modo-leitura #rec-pane-basico .rec-foto { width: 56px; height: 56px; border-radius: var(--r-md); }
.modo-leitura #rec-pane-basico .rec-nome strong { font-size: var(--fs-2xl); font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.modo-leitura #rec-pane-basico .fg-nome { display: none; }
.modo-leitura #rec-pane-basico .fg { margin: 0 0 14px; text-align: left; }
.modo-leitura #rec-pane-basico .fg:last-child { margin-bottom: 2px; }
.modo-leitura #rec-pane-basico .label { display: block; margin: 0 0 3px; color: var(--text-faint); text-align: left; }
.modo-leitura #rec-pane-basico .lbl { display: block; }
.modo-leitura #rec-pane-basico .option-card.active,
.modo-leitura #rec-pane-basico .chip.active,
.modo-leitura #rec-pane-basico .unit-pill.active { text-align: left; white-space: nowrap; }
.modo-leitura #rec-pane-basico .option-card.active .option-ico { display: none; }
.modo-leitura #rec-pane-basico .option-card.active .option-label { white-space: nowrap; }
.modo-leitura #rec-pane-basico .rec-fisico { display: block; }
.modo-leitura #rec-pane-basico .rec-passo .input,
.modo-leitura #rec-pane-basico #rec-peso { width: auto; padding-inline: 0; text-align: left; font-size: var(--fs-lg); font-weight: 700; color: var(--ink); }
.modo-leitura #rec-pane-basico :deep(.aj) { display: none; }

.modo-leitura #rec-pane-basico .unit-pill.active { padding: 0; }
.modo-leitura #rec-pane-basico .forma-linha { padding: 0; border: 0; background: transparent; }
.modo-leitura #rec-pane-basico .forma-linha img { width: 44px; height: 44px; border-radius: var(--r-md); }
.modo-leitura #rec-pane-basico .forma-linha-info > i { display: none; }
.modo-leitura #rec-pane-basico .forma-linha-info strong { font-size: var(--fs-lg); color: var(--ink); white-space: nowrap; }

.modo-leitura #rec-pane-basico .rec-unidades { display: block; text-align: left; }
.modo-leitura #rec-pane-basico .unit-pill.active { display: block; width: auto; padding: 0; text-align: left; }

/* Venda à direita, margem embaixo: nada corta na linha */
.rec-direita { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 1px; }
.rec-venda { white-space: nowrap; font-size: var(--fs-lg); font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; }
.rec-direita .rec-margem { min-width: 0; font-size: var(--fs-sm); }
</style>