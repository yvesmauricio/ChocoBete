<template>
  <div class="tab-caderneta cardapio-tab" :class="{ 'cp-bete': props.standalone }">

    <!-- Cabeçalho: no perfil da Bete usa a identidade "caderninho" (mesma
         do Início); no perfil do Yves mantém o cabeçalho padrão das abas.
         O seletor de cardápio (Dia a dia/Festa) saiu daqui — competia
         espaço com o título — e virou a faixa de abas .cp-tabs logo
         abaixo, que também responde a swipe no conteúdo. -->
    <template v-if="props.standalone">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>
      <div class="cad-hdr">
        <div class="cad-hdr-row">
          <div class="cad-hdr-titulo-group">
            <button class="cad-hdr-icon-btn" @click="emit('fechar')" title="Voltar">
              <i class="fas fa-arrow-left"></i>
            </button>
            <div>
              <h2 class="cad-hdr-titulo">Cardápio</h2>
            </div>
          </div>
        </div>
      </div>
    </template>
    <TelaHeader v-else titulo="Cardápio" voltar />

    <div class="cad-body cp-body">

      <!-- ── Ações gerais (fora das abas Festa/Dia a dia) ──
           O envio ao cliente (WhatsApp / abrir o cardápio online / atualizar link) fica no botão
           de compartilhar da TELA CHEIA, para não repetir na edição. -->
      <section class="cx-compartilhar">
        <div class="cx-atalhos">
          <!-- Imprimir e PDF geram a MESMA folha (A4 paisagem, 2 painéis, QR code): um atalho só, e a escolha de saída na folha de opções -->
          <button class="cx-atalho" :disabled="gerandoPdf" @click="folhaImprimirAberta = true">
            <i class="fas" :class="gerandoPdf ? 'fa-spinner fa-spin' : 'fa-print'"></i><span>{{ gerandoPdf ? 'Aguarde' : 'Imprimir' }}</span>
          </button>
          <button class="cx-atalho" @click="kitsModalAberto = true">
            <i class="fas fa-gift"></i><span>Kits</span>
          </button>
          <button class="cx-atalho" @click="configModalAberto = true">
            <i class="fas fa-gear"></i><span>Ajustes</span>
          </button>
        </div>
      </section>

      <Teleport to="body">
        <div v-if="folhaImprimirAberta" class="cp-fs-folha-ov" @click.self="folhaImprimirAberta = false">
          <div class="cp-fs-folha" role="dialog" aria-label="Imprimir cardápio">
            <div class="cp-fs-folha-tit">Cardápio impresso</div>
            <p class="cp-fs-folha-sub">Uma folha A4 em paisagem, com 2 painéis e QR code, para dobrar ao meio.</p>
            <button class="cp-fs-folha-op" @click="imprimirFolha('direta')">
              <span class="cp-fs-folha-ico"><i class="fas fa-print"></i></span>
              <span class="cp-fs-folha-txt"><strong>Imprimir agora</strong><small>Abre a impressão do aparelho (use o ajuste de impressão)</small></span>
            </button>
            <button class="cp-fs-folha-op" @click="imprimirFolha('pdf')">
              <span class="cp-fs-folha-ico"><i class="fas fa-file-pdf"></i></span>
              <span class="cp-fs-folha-txt"><strong>Salvar em PDF</strong><small>Compartilha com o HP Smart ou Drive no celular; baixa no computador</small></span>
            </button>
            <button class="cp-fs-folha-op" @click="imprimirFolha('md')">
              <span class="cp-fs-folha-ico"><i class="fab fa-markdown"></i></span>
              <span class="cp-fs-folha-txt"><strong>Salvar em Markdown (.md)</strong><small>Arquivo de texto para editar, compartilhar ou converter</small></span>
            </button>
            <button class="cp-fs-folha-fechar" @click="folhaImprimirAberta = false">Cancelar</button>
          </div>
        </div>
      </Teleport>

      <!-- Botões flutuantes sempre à mão nesta tela: publicar as alterações e abrir o cardápio em tela cheia -->
      <div v-if="!props.standalone && s.tab === 'cardapio'" class="cx-fab-grupo">
        <button type="button" class="cx-fab-publicar" :class="{ 'cx-fab-publicar--pendente': alteracoesPendentes && !publicandoLink }" :disabled="publicandoLink"
          title="Publicar as alterações (Festa e Dia a dia)" @click="publicarAlteracoes">
          <i class="fas" :class="publicandoLink ? 'fa-spinner fa-spin' : (linkStatus === 'pronto' && !alteracoesPendentes ? 'fa-circle-check' : 'fa-cloud-arrow-up')"></i>
          <span>{{ publicandoLink ? 'Publicando…' : (linkStatus === 'pronto' && !alteracoesPendentes ? 'Publicado' : 'Publicar') }}</span>
          <span v-if="alteracoesPendentes && !publicandoLink" class="cx-fab-ponto" aria-label="Há alterações não publicadas"></span>
        </button>
        <button type="button" class="cx-fab-tela" title="Abrir cardápio em tela cheia" aria-label="Abrir cardápio em tela cheia" @click="telaCheiaAberta = true">
          <i class="fas fa-expand"></i>
        </button>
      </div>

    <!-- ── Abas do cardápio ── indicador claro de qual cardápio está
         aberto (nome + ícone + traço embaixo), e ao mesmo tempo o "alvo"
         visual do swipe: arrasta o dedo pra esquerda/direita em qualquer
         ponto do conteúdo abaixo pra trocar. Tocar na aba também troca,
         pra quem prefere/usa mouse. -->
    <div class="cp-tabs cp-tabs--sticky" :style="{ '--cp-seg-count': CARDAPIOS.length, '--cp-seg-index': cardapioAtivoIndex }">
      <span class="cp-tabs-underline"></span>
      <button v-for="c in CARDAPIOS" :key="c.id" class="cp-tab" :class="{ active: cardapioAtivo === c.id }"
        @click="trocarCardapio(c.id)">
        <i class="fas" :class="c.icone"></i> {{ c.label }}
      </button>
    </div>


      <div class="cp-conteudo" @touchstart.passive="onSwipeStart" @touchend="onSwipeEnd">


      <p v-if="!todosItensAtivos.length" class="cp-aviso">
        <i class="fas fa-circle-info"></i> Nenhum item ativo ainda — ative pelo menos uma receita na lista abaixo pra gerar o cardápio.
      </p>

      <details v-if="itensSemDescricao.length || itensSemFoto.length" class="cp-aviso cp-aviso--cadastro">
        <summary><i class="fas fa-circle-info"></i> Cadastro incompleto neste cardápio: {{ itensSemDescricao.length }} sem descrição · {{ itensSemFoto.length }} sem foto</summary>
        <p v-if="itensSemDescricao.length"><strong>Sem descrição:</strong> {{ itensSemDescricao.map(i => i.nome).join(', ') }}</p>
        <p v-if="itensSemFoto.length"><strong>Sem foto:</strong> {{ itensSemFoto.map(i => i.nome).join(', ') }}</p>
      </details>

      <button v-if="cardapioAtivo === 'diaadia' && todosGrupos.length" type="button" class="cp-hoje-btn" @click="hojeAberto = true">
        <i class="fas fa-basket-shopping"></i> O que tenho hoje ({{ todosItensAtivos.length }})
      </button>

      <BaseModal v-if="hojeAberto" title="O que tenho hoje" @close="fecharHoje">
        <div class="cp-hoje">
          <p class="cp-hoje-dica">Marque o que você tem para vender. O cliente só vê o que estiver marcado, depois de publicar.</p>
          <label class="cp-hoje-aviso"><span>Aviso no topo do cardápio (opcional)</span>
            <input class="input" v-model="config.aviso_pedidos" maxlength="70" placeholder="Ex.: Pedidos até 15h para hoje" @change="salvar">
          </label>
          <section v-for="grupo in todosGrupos" :key="grupo.categoria" class="cp-hoje-grupo">
            <header class="cp-hoje-cab">
              <h3>{{ grupo.categoria }}</h3>
              <span>{{ grupo.itens.filter(i => itemCfg(i.uuid).ativo).length }} de {{ grupo.itens.length }}</span>
              <button type="button" @click="alternarGrupo(grupo)">{{ grupoEstado(grupo) === 'oculta' ? 'Marcar todos' : 'Limpar' }}</button>
            </header>
            <button v-for="r in grupo.itens" :key="r.uuid" type="button" role="checkbox" class="cp-hoje-item" :class="{ on: itemCfg(r.uuid).ativo }"
              :aria-checked="itemCfg(r.uuid).ativo" @click="alternarHoje(r.uuid)">
              <span class="cp-hoje-marca"><i class="fas fa-check"></i></span>
              <span>{{ r.nome }}</span>
            </button>
          </section>
          <p v-if="!todosItensAtivos.length" class="cp-hoje-dica">Nada marcado: o cardápio anterior continua no ar.</p>
        </div>
        <template #foot>
          <button type="button" class="cp-hoje-acao" @click="desmarcarTudoHoje">Desmarcar tudo</button>
          <button type="button" class="cp-hoje-acao cp-hoje-acao--publicar" :disabled="publicandoLink || !todosItensAtivos.length" @click="publicarHoje">{{ publicandoLink ? 'Publicando…' : `Publicar (${todosItensAtivos.length})` }}</button>
        </template>
      </BaseModal>

      <!-- ── Busca ── -->
      <div class="cad-search-bar">
        <div class="cad-search-wrap">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input class="cad-search-input" placeholder="Buscar receita..." v-model="busca">
        </div>
      </div>

      <div v-if="!gruposFiltrados.length" class="cad-empty">
        <div class="cad-empty-ico"><i class="fas fa-cookie-bite"></i></div>
        <p v-if="!todosGrupos.length">Nenhuma receita cadastrada ainda. Cadastre na aba Receitas pra montar seu cardápio.</p>
        <p v-else>Nenhum sabor encontrado.</p>
      </div>

      <!-- ── Lista por categoria ── -->
      <div v-else class="cp-grupos">
        <div v-for="grupo in gruposFiltrados" :key="grupo.categoria" class="cp-grupo">
          <div class="cp-grupo-cabecalho">
            <div class="cp-grupo-titulo-bloco">
              <div class="cp-grupo-titulo">{{ grupo.categoria }}</div>
              <div v-if="categoriaTemMinimo(grupo.categoria) || grupoEstado(grupo) !== 'ativa'" class="cp-grupo-tags">
                <span v-if="categoriaTemMinimo(grupo.categoria)" class="cp-grupo-selo-minimo">
                  <i class="fas fa-sack-dollar"></i> mín. {{ categoriaMinimoLabel(grupo.categoria) }}
                </span>
                <span v-if="grupoEstado(grupo) === 'parcial'" class="cp-grupo-selo-estado cp-grupo-selo-estado--parcial">
                  {{ grupoEstadoLabel(grupo) }}
                </span>
                <span v-else-if="grupoEstado(grupo) === 'oculta'" class="cp-grupo-selo-estado cp-grupo-selo-estado--oculta">
                  Categoria oculta
                </span>
              </div>
            </div>
            <div class="cp-grupo-cabecalho-acoes">
              <button
                v-if="!busca.trim() && grupo.itens.length > 1"
                type="button"
                class="cp-grupo-ordenar-btn"
                title="Ordenar itens desta categoria do menor ao maior preço"
                :aria-label="`Ordenar ${grupo.categoria} do menor ao maior preço`"
                @click="ordenarPorPreco(grupo)"
              >
                <i class="fas fa-arrow-down-1-9" aria-hidden="true"></i>
                <span>Menor preço</span>
              </button>
              <button type="button" class="cp-grupo-opcoes-btn" @click="abrirOpcoesGrupo(grupo)" title="Opções da categoria (mínimo e preço em massa)">
                <i class="fas fa-ellipsis-vertical"></i>
              </button>
              <button type="button" class="cp-switch-btn" @click="alternarGrupo(grupo)" :title="grupoEstadoLabel(grupo)">
                <span class="cp-switch" :class="{ on: grupoEstado(grupo) !== 'oculta', partial: grupoEstado(grupo) === 'parcial' }"><span class="cp-switch-bola"></span></span>
              </button>
            </div>
          </div>

          <div v-for="r in grupo.itens" :key="r.uuid" class="cp-item" :class="{ 'cp-item--inativo': !itemCfg(r.uuid).ativo }">
            <div class="cp-item-topo">
              <!-- Indicador de situação (o controle fica no painel, um só): toque abre o painel -->
              <button class="cp-status-btn" :title="OPCOES_ESTADO.find(o => o.id === estadoItem(r.uuid)).label + ' — toque para editar'" :aria-label="'Situação: ' + OPCOES_ESTADO.find(o => o.id === estadoItem(r.uuid)).label"
                @click="abrirItem(r.uuid)">
                <span class="cp-status-dot" :class="estadoItem(r.uuid)"></span>
              </button>

              <!-- Tocar na foto já abre a escolha de imagem: o caminho mais curto pra trocar a foto -->
              <label class="cp-item-avatar cx-avatar" :title="itemCfg(r.uuid).foto ? 'Trocar foto' : r.foto ? 'Personalizar foto' : 'Adicionar foto'">
                <input type="file" accept="image/*" hidden @change="e => onFotoSelecionada(r, e)">
                <img v-if="fotoItem(r)" :src="fotoItem(r)" alt="">
                <span v-else>{{ r.emoji || '🍫' }}</span>
                <span class="cx-avatar-cam"><i class="fas fa-camera"></i></span>
              </label>

              <button class="cp-item-corpo" @click="abrirItem(r.uuid)">
                <div class="cp-item-linha1">
                  <span class="cp-item-nome">{{ r.nomeCardapio || r.nome }}</span>
                  <span class="cp-item-preco">{{ R$(precoExibido(r)) }}<span v-if="infoMargem(r)" class="cp-margem" :class="infoMargem(r).nivel" :title="infoMargem(r).titulo">{{ infoMargem(r).texto }}</span></span>
                </div>
                <div v-if="itemCfg(r.uuid).destaque || itemCfg(r.uuid).sob_encomenda" class="cp-item-selos">
                  <span v-if="itemCfg(r.uuid).destaque" class="cp-item-selo-destaque"><i class="fas fa-star"></i> Mais pedido</span>
                  <span v-if="itemCfg(r.uuid).sob_encomenda" class="cp-item-selo-encomenda"><i class="fas fa-clock"></i> Sob encomenda</span>
                </div>
                <div v-if="r.descricao" class="cp-item-desc">{{ r.descricao }}</div>
              </button>

              <div v-if="!busca.trim()" class="cp-item-mover" :aria-label="`Posição de ${r.nomeCardapio || r.nome} na categoria`">
                <button
                  type="button"
                  class="cp-item-mover-btn"
                  title="Subir na categoria"
                  :aria-label="`Mover ${r.nomeCardapio || r.nome} para cima`"
                  :disabled="!podeMover(r, -1)"
                  @click.stop="mover(r, -1)"
                ><i class="fas fa-chevron-up" aria-hidden="true"></i></button>
                <button
                  type="button"
                  class="cp-item-mover-btn"
                  title="Descer na categoria"
                  :aria-label="`Mover ${r.nomeCardapio || r.nome} para baixo`"
                  :disabled="!podeMover(r, 1)"
                  @click.stop="mover(r, 1)"
                ><i class="fas fa-chevron-down" aria-hidden="true"></i></button>
              </div>

            </div>


          </div>
        </div>
      </div>
      </div>
    </div>

    <!-- ══ CONFIGURAÇÕES DO CARDÁPIO (modal) ══════════════════════════
         Tudo que se configura uma vez e raramente se mexe de novo — fica
         separado da lista de itens, que é o que se usa no dia a dia. -->
    <!-- ─── Edição de item: modal (a lista fica só com o essencial) ─── -->
    <BaseModal v-if="itemAberto" :title="itemAberto.nomeCardapio || itemAberto.nome" @close="fecharItem">
      <template #acao>
        <span class="cx-salvo" :class="statusSalvo" aria-live="polite">
          <template v-if="statusSalvo === 'salvando'"><i class="fas fa-spinner fa-spin"></i> Salvando…</template>
          <template v-else-if="statusSalvo === 'salvo'"><i class="fas fa-circle-check"></i> Salvo</template>
          <template v-else-if="statusSalvo === 'erro'"><i class="fas fa-triangle-exclamation"></i> Não salvou</template>
        </span>
      </template>

      <div v-if="editandoItem" class="banner-edicao"><i class="fas fa-pen" aria-hidden="true"></i> Você está editando — as mudanças salvam sozinhas.</div>
      <template v-for="r in [itemAberto]" :key="r.uuid">
        <fieldset class="ficha-campos" :disabled="!editandoItem">
        <div class="cx-modal" :class="{ 'modo-leitura': !editandoItem }">

          <!-- Prévia fixa no topo: mostra o efeito de cada mudança -->
          <div class="cx-previa cx-previa--fixa" :class="{ 'cx-previa--oculto': estadoItem(r.uuid) === 'oculto' }">
            <span class="cx-previa-rot"><i class="fas fa-mobile-screen"></i> Como o cliente vê</span>
            <div class="cx-previa-card">
              <div v-if="fotoItem(r)" class="cx-previa-avatar"><img :src="fotoItem(r)" alt=""></div>
              <div class="cx-previa-corpo">
                <div class="cx-previa-linha1">
                  <span class="cx-previa-nome">{{ r.nomeCardapio || r.nome }}</span>
                  <span class="cx-previa-pontos"></span>
                  <span class="cx-previa-preco">{{ R$(precoExibido(r)) }}</span>
                </div>
                <div v-if="itemCfg(r.uuid).destaque || estadoItem(r.uuid) === 'encomenda'" class="cx-previa-selos">
                  <span v-if="itemCfg(r.uuid).destaque" class="cx-previa-selo cx-previa-selo--d">★ Mais pedido</span>
                  <span v-if="estadoItem(r.uuid) === 'encomenda'" class="cx-previa-selo cx-previa-selo--e">🕒 sob encomenda</span>
                </div>
                <div v-if="config.mostrar_descricao_itens !== false && r.descricao" class="cx-previa-desc">{{ r.descricao }}</div>
              </div>
            </div>
            <span v-if="estadoItem(r.uuid) === 'oculto'" class="cx-previa-aviso"><i class="fas fa-eye-slash"></i> Oculto: o cliente não vê este item.</span>
          </div>

          <!-- 1 · Situação e destaque -->
          <section class="cx-card">
            <h4 class="cx-card-tit"><i class="fas fa-eye"></i> Situação</h4>
            <div class="cx-estado" :data-estado="estadoItem(r.uuid)" :style="{ '--i': OPCOES_ESTADO.findIndex(o => o.id === estadoItem(r.uuid)) }" role="radiogroup" aria-label="Situação do item no cardápio">
              <button v-for="op in OPCOES_ESTADO" :key="op.id" type="button" role="radio" :aria-checked="estadoItem(r.uuid) === op.id"
                class="cx-estado-btn" :class="[op.id, { on: estadoItem(r.uuid) === op.id }]" @click="definirEstadoItem(r.uuid, op.id)">
                <i class="fas" :class="op.icone"></i><span>{{ op.label }}</span>
              </button>
            </div>
            <p class="cx-estado-dica">{{ OPCOES_ESTADO.find(o => o.id === estadoItem(r.uuid)).dica }}</p>
            <button type="button" class="cx-chip" :class="{ on: itemCfg(r.uuid).destaque }" :aria-pressed="!!itemCfg(r.uuid).destaque"
              @click="itemCfg(r.uuid).destaque = !itemCfg(r.uuid).destaque; salvar()">
              <i class="fas fa-star"></i> Mais pedido <small>{{ itemCfg(r.uuid).destaque ? 'marcado' : 'estrelinha no cardápio' }}</small>
            </button>
          </section>

          <!-- 2 · Preço -->
          <section class="cx-card">
            <label class="cp-field">
              <span class="cx-card-tit">
                <i class="fas fa-tag"></i> Preço no cardápio
                <button type="button" class="cp-hist-preco-btn" title="Ver histórico de preços" aria-label="Ver histórico de preços" @click="abrirHistoricoPreco(r)">
                  <i class="fas fa-clock-rotate-left"></i>
                </button>
              </span>
              <div class="input-with-prefix">
                <span class="input-prefix">R$</span>
                <input
                  :value="maskMoney(precoExibido(r))"
                  @input="e => digitarPreco(r, e.target.value)"
                  @change="confirmarPreco(r)"
                  @blur="confirmarPreco(r)"
                  @keyup.enter="e => e.target.blur()"
                  @focus="e => e.target.select()"
                  class="input input-prefixed" type="text" inputmode="numeric" placeholder="0,00"
                >
              </div>
              <div v-if="infoMargem(r)" class="cx-margem-linha" :class="infoMargem(r).nivel"><i class="fas" :class="infoMargem(r).nivel === 'prejuizo' ? 'fa-triangle-exclamation' : 'fa-chart-line'"></i> {{ infoMargem(r).titulo }}</div>
              <div v-if="!r.precoPropio" class="cx-nota">Também atualiza o preço de venda da receita.</div>
              <template v-else>
                <div class="cx-nota">Preço de varejo, só do Dia a dia. Não altera a receita. Preço da Festa: <b>{{ R$(avisoPreco19g(r).festa) }}</b></div>
                <div v-if="avisoPreco19g(r).alerta" class="cx-nota cx-nota--alerta">
                  <i class="fas fa-triangle-exclamation"></i> {{ avisoPreco19g(r).alerta }}
                </div>
              </template>
            </label>
          </section>

          <!-- 3 · Textos -->
          <details class="cx-detalhes" open>
            <summary><span><i class="fas fa-align-left"></i> Textos</span><small>nome e descrição</small><i class="fas fa-chevron-down cx-detalhes-seta"></i></summary>
            <div class="cx-detalhes-corpo">
              <label class="cp-field">
                <span class="cx-bloco-tit"><i class="fas fa-signature"></i> Nome exibido</span>
                <input v-model="itemCfg(r.uuid).nome_exibicao" class="input" placeholder="Automático conforme a categoria" maxlength="70" @change="salvar">
                <div class="cx-nota">Em branco, mostra “{{ r.nomeCardapio }}”. Vale só neste cardápio; pedidos e relatórios usam “{{ r.nome }}”.</div>
                <div v-if="herdado(r, 'nome_exibicao')" class="cx-nota"><i class="fas fa-link"></i> Nome herdado do cardápio {{ outroCardapioLabel }} — preencha aqui pra usar um nome só deste cardápio.</div>
              </label>

              <div class="cx-bloco">
                <div class="cp-field-cabecalho">
                  <div class="cx-bloco-tit"><i class="fas fa-align-left"></i> Descrição curta</div>
                  <span class="cx-contador">{{ (itemCfg(r.uuid).descricao || '').length }}/140</span>
                </div>
                <div class="cx-origem" role="radiogroup" aria-label="Qual descrição usar">
                  <button type="button" role="radio" :aria-checked="origemUnica(r.uuid) === 'receita'" class="cx-origem-btn" :class="{ on: origemUnica(r.uuid) === 'receita' }" @click="definirOrigemDescricao(r.uuid, 'receita')">Da receita</button>
                  <button type="button" role="radio" :aria-checked="origemUnica(r.uuid) === 'cardapio'" class="cx-origem-btn" :class="{ on: origemUnica(r.uuid) === 'cardapio' }" @click="definirOrigemDescricao(r.uuid, 'cardapio')">Personalizada</button>
                </div>
                <textarea v-model="itemCfg(r.uuid).descricao" maxlength="140" rows="3" class="cx-textarea"
                  placeholder="Ex: um sabor marcante de Amarula"
                  @change="salvar"></textarea>
                <p v-if="origemUnica(r.uuid) === 'misto'" class="cx-nota cx-nota--alerta"><i class="fas fa-circle-info"></i> Digital e PDF usam origens diferentes (veja em Avançado).</p>
                <p v-else class="cx-nota">Texto usado: {{ r.descricao || 'nenhum' }}</p>
                <p v-if="herdado(r, 'descricao')" class="cx-nota"><i class="fas fa-link"></i> Descrição herdada do cardápio {{ outroCardapioLabel }} — escreva aqui pra usar um texto só deste cardápio.</p>
                <div class="cp-field-cabecalho-btns">
                  <button type="button" class="cp-copiar-btn" @click="abrirCopiarDeOutroItem(r)">
                    <i class="fas fa-copy"></i> Copiar de outro item
                  </button>
                  <button type="button" class="cp-ia-btn" @click="copiarPromptDescricao(r)">
                    <i class="fas fa-wand-magic-sparkles"></i> Pedir ideia à IA
                  </button>
                </div>

                <details class="cx-avancado" :open="origemUnica(r.uuid) === 'misto'">
                  <summary>Avançado: Digital e PDF diferentes</summary>
                  <div class="cx-origem-descricoes">
                    <label class="cp-field">
                      <span class="cx-bloco-tit"><i class="fas fa-mobile-screen"></i> Cardápio Digital</span>
                      <select class="input" :value="origemDescricao(r.uuid, 'digital')"
                        @change="alterarOrigemDescricao(r.uuid, 'digital', $event.target.value)">
                        <option value="receita">Descrição de Receitas</option>
                        <option value="cardapio">Personalizada neste cardápio</option>
                      </select>
                    </label>
                    <label class="cp-field">
                      <span class="cx-bloco-tit"><i class="fas fa-file-pdf"></i> PDF impresso</span>
                      <select class="input" :value="origemDescricao(r.uuid, 'pdf')"
                        @change="alterarOrigemDescricao(r.uuid, 'pdf', $event.target.value)">
                        <option value="receita">Descrição de Receitas</option>
                        <option value="cardapio">Personalizada neste cardápio</option>
                      </select>
                    </label>
                  </div>
                  <p class="cx-nota">Descrição selecionada para o PDF: {{ r.descricaoPdf || 'nenhuma' }}</p>
                </details>
              </div>
            </div>
          </details>

          <!-- 4 · Imagem -->
          <details class="cx-detalhes">
            <summary><span><i class="fas fa-image"></i> Imagem</span><small>foto ou emoji</small><i class="fas fa-chevron-down cx-detalhes-seta"></i></summary>
            <div class="cx-detalhes-corpo">
              <div class="cx-linha-mini">
                <div class="cx-mini-prev">
                  <img v-if="fotoItem(r)" :src="fotoItem(r)" alt="">
                  <span v-else>{{ itemCfg(r.uuid).emoji || '🍫' }}</span>
                </div>
                <label class="cx-mini-btn" title="JPG, PNG ou WEBP. A foto é recortada em quadrado e reduzida sozinha. Foto HEIC do iPhone pode falhar: exporte como JPG.">
                  <input type="file" accept="image/*" hidden @change="e => onFotoSelecionada(r, e)">
                  <i class="fas fa-camera"></i> {{ itemCfg(r.uuid).foto ? 'Trocar foto' : r.foto ? 'Personalizar foto' : 'Adicionar foto' }}
                </label>
                <button v-if="itemCfg(r.uuid).foto" type="button" class="cx-icon-btn cx-icon-btn--perigo" title="Remover foto" aria-label="Remover foto" @click="itemCfg(r.uuid).foto = null; salvar()"><i class="fas fa-trash"></i></button>
              </div>
              <p v-if="herdado(r, 'foto')" class="cx-nota"><i class="fas fa-link"></i> Foto herdada do cardápio {{ outroCardapioLabel }} — troque aqui pra usar uma foto só deste cardápio.</p>
              <div v-if="!itemCfg(r.uuid).foto" class="cx-emojis" role="listbox" aria-label="Emoji do item (usado quando não há foto)">
                <button v-for="em in EMOJIS_ITEM" :key="em" type="button" class="cx-emoji" :class="{ on: itemCfg(r.uuid).emoji === em }" :aria-label="'Emoji ' + em"
                  @click="itemCfg(r.uuid).emoji = em; salvar()">{{ em }}</button>
              </div>
            </div>
          </details>
        </div>
        </fieldset>
      </template>

      <template #foot>
        <div class="spacer"></div>
        <button v-if="!editandoItem" class="btn btn-secondary" @click="fecharItem">Fechar</button>
        <button v-if="!editandoItem" class="btn btn-accent" @click="editandoItem = true"><i class="fas fa-pen" aria-hidden="true"></i> Editar</button>
        <button v-else class="btn btn-primary" @click="fecharItem">Concluído</button>
      </template>
    </BaseModal>

    <KitsMontaveisModal v-if="kitsModalAberto" :itens="itensParaKits" @close="fecharKits" @salvo="(k, c) => { kitsMontaveis = k; capaKits = c || '' }" />
    <BaseModal v-if="configModalAberto" @close="configModalAberto = false">
      <template #title>
        <span class="cp-modal-titulo">
          Configurações
          <span class="cp-modal-titulo-badge"><i class="fas" :class="cardapioAtivoObj?.icone"></i> {{ cardapioAtivoObj?.label }}</span>
        </span>
      </template>
      <div class="cp-modal-config-body">

        <!-- ── 1. Capa e textos ── -->
        <div class="cx-sec">
          <button class="cx-sec-cab" :aria-expanded="secaoConfig === 'capa'" @click="alternarSecaoConfig('capa')">
            <span class="cx-tile"><i class="fas fa-pen"></i></span>
            <span class="cx-sec-txt"><strong>Capa e textos</strong><small>{{ config.nome_cardapio || s.company.nome || 'Meu cardápio' }}</small></span>
            <i class="fas cx-seta" :class="secaoConfig === 'capa' ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>
          <div v-if="secaoConfig === 'capa'" class="cx-sec-corpo">
            <label class="cp-field">
              <span>Nome do cardápio</span>
              <input v-model="config.nome_cardapio" :placeholder="s.company.nome || 'Meu cardápio'" @change="salvar">
            </label>
            <label class="cp-field">
              <span>Subtítulo</span>
              <input v-model="config.subtitulo" :placeholder="cardapioAtivo === 'diaadia' ? 'Doces para o dia a dia' : 'Festas e encomendas'" @change="salvar">
            </label>
            <label class="cp-field">
              <span>Mensagem no rodapé</span>
              <input v-model="config.mensagem_rodape" placeholder="Peça já e encomende o seu! 🍫" @change="salvar">
            </label>
            <p class="cx-nota">O contato do rodapé vem de Ajustes → dados usados na etiqueta.</p>
          </div>
        </div>

        <!-- ── 2. Pedidos, entrega e pagamento ── -->
        <div class="cx-sec">
          <button class="cx-sec-cab" :aria-expanded="secaoConfig === 'pedidos'" @click="alternarSecaoConfig('pedidos')">
            <span class="cx-tile"><i class="fas fa-clock"></i></span>
            <span class="cx-sec-txt">
              <strong>Pedidos e pagamento</strong>
              <small>{{ config.antecedencia_dias ? config.antecedencia_dias + ' dia(s) de antecedência' : 'Sem aviso de prazo' }}{{ config.sinal_ativo ? ' · sinal de ' + config.sinal_percentual + '%' : '' }}{{ cardapioAtivo === 'diaadia' ? ' · entrega R$ ' + (maskMoney(config.taxa_entrega) || '0,00') : '' }}</small>
            </span>
            <i class="fas cx-seta" :class="secaoConfig === 'pedidos' ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>
          <div v-if="secaoConfig === 'pedidos'" class="cx-sec-corpo">
            <label class="cp-field cp-field--dias">
              <span>Antecedência mínima para encomendas</span>
              <div class="cp-dias-linha">
                <input class="input" type="number" inputmode="decimal" min="0" v-model.number="config.antecedencia_dias" @change="salvar">
                <span class="cp-dias-sufixo">dia(s) — 0 pra não mostrar aviso</span>
              </div>
            </label>

            <!-- Taxa de entrega: só existe no cardápio Dia a dia -->
            <label v-if="cardapioAtivo === 'diaadia'" class="cp-field cp-field--dias">
              <span>Taxa de entrega (só no balcão)</span>
              <div class="cp-dias-linha">
                <span class="cp-dias-sufixo">R$</span>
                <input
                  class="input" type="text" inputmode="numeric" placeholder="0,00"
                  :value="maskMoney(config.taxa_entrega)"
                  @input="e => config.taxa_entrega = parseMoney(e.target.value)"
                  @change="salvar"
                >
              </div>
              <small class="cx-nota">No cardápio online a entrega aparece sempre como “a combinar”.</small>
            </label>

            <div class="cx-bloco--lista">
              <label class="cx-linha-switch">
                <span class="cx-linha-txt"><strong>Pedido direto pelo WhatsApp</strong><small>Cliente monta o pedido e cai no seu WhatsApp. Vale ao publicar.</small></span>
                <input type="checkbox" role="switch" class="cx-switch" v-model="config.pedido_direto_whatsapp" @change="salvar">
              </label>
              <label class="cx-linha-switch">
                <span class="cx-linha-txt"><strong>Pagamento no cardápio</strong><small>Desligado, pagamento combina na conversa do WhatsApp.</small></span>
                <input type="checkbox" role="switch" class="cx-switch" v-model="config.pagamento_ativo" @change="salvar">
              </label>
              <label class="cx-linha-switch">
                <span class="cx-linha-txt"><strong>Exigir sinal para confirmar</strong><small>O cliente paga uma parte antes.</small></span>
                <input type="checkbox" role="switch" class="cx-switch" v-model="config.sinal_ativo" @change="salvar">
              </label>
            </div>

            <template v-if="config.sinal_ativo && config.pagamento_ativo">
              <label class="cp-field cp-field--dias">
                <span>Porcentagem do sinal (Pix)</span>
                <div class="cp-dias-linha">
                  <input class="input" type="number" inputmode="decimal" min="1" max="100" v-model.number="config.sinal_percentual" @change="salvar">
                  <span class="cp-dias-sufixo">% do total — valor e código Pix saem prontos</span>
                </div>
              </label>
              <label class="cp-field">
                <span>Texto explicando o sinal</span>
                <textarea v-model="config.sinal_texto" maxlength="220" rows="3"
                  placeholder="Ex: Encomendas confirmadas mediante pagamento de um sinal de 50%. Após a confirmação, o sinal não é reembolsável, pois é usado para a compra dos insumos da sua encomenda."
                  @change="salvar"></textarea>
              </label>
              <p class="cx-nota">Esse texto aparece no cardápio (PDF e tela cheia), nas fotos compartilhadas e no fim do álbum do WhatsApp. O Pix usa seu WhatsApp de pedidos como chave.</p>
            </template>
          </div>
        </div>

        <!-- ── 3. Exibição ── -->
        <div class="cx-sec">
          <button class="cx-sec-cab" :aria-expanded="secaoConfig === 'exibicao'" @click="alternarSecaoConfig('exibicao')">
            <span class="cx-tile"><i class="fas fa-sliders"></i></span>
            <span class="cx-sec-txt"><strong>Exibição</strong><small>Fotos nos itens: {{ config.mostrar_foto_itens !== false ? 'sim' : 'não' }}</small></span>
            <i class="fas cx-seta" :class="secaoConfig === 'exibicao' ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>
          <div v-if="secaoConfig === 'exibicao'" class="cx-sec-corpo">
            <div class="cx-bloco--lista">
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="config.mostrar_foto_itens !== false" @click="config.mostrar_foto_itens = config.mostrar_foto_itens === false; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-image"></i> Mostrar foto em cada sabor</strong><small>Desligado, só o banner da categoria.</small></span>
                <span class="cp-switch" :class="{ on: config.mostrar_foto_itens !== false }"><span class="cp-switch-bola"></span></span>
              </button>
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="config.mostrar_descricao_itens !== false" @click="config.mostrar_descricao_itens = config.mostrar_descricao_itens === false; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-align-left"></i> Mostrar descrição dos sabores</strong><small>No PDF e na imagem; no digital, ao ampliar a foto.</small></span>
                <span class="cp-switch" :class="{ on: config.mostrar_descricao_itens !== false }"><span class="cp-switch-bola"></span></span>
              </button>
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="!!config.mostrar_peso" @click="config.mostrar_peso = !config.mostrar_peso; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-scale-balanced"></i> Mostrar peso de cada sabor</strong><small>Ex.: “30 g” ao lado do nome, vindo da receita.<template v-if="config.mostrar_peso && itensSemPeso.length"> {{ itensSemPeso.length }} {{ itensSemPeso.length === 1 ? 'item ainda está' : 'itens ainda estão' }} sem peso e {{ itensSemPeso.length === 1 ? 'não mostra' : 'não mostram' }} nada: {{ itensSemPeso.slice(0, 4).map(i => i.nome).join(', ') }}{{ itensSemPeso.length > 4 ? '…' : '' }}.</template></small></span>
                <span class="cp-switch" :class="{ on: config.mostrar_peso }"><span class="cp-switch-bola"></span></span>
              </button>
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="config.destacar_lucrativos !== false" @click="config.destacar_lucrativos = config.destacar_lucrativos === false; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-coins"></i> Mais lucrativos primeiro</strong><small>Top 3 de lucro abrem cada categoria. Cliente não vê lucro.</small></span>
                <span class="cp-switch" :class="{ on: config.destacar_lucrativos !== false }"><span class="cp-switch-bola"></span></span>
              </button>
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="!!config.barra_progresso_minimo" @click="config.barra_progresso_minimo = !config.barra_progresso_minimo; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-bars-progress"></i> Barra de progresso do mínimo</strong><small>Mostra quanto falta pro pedido mínimo.</small></span>
                <span class="cp-switch" :class="{ on: !!config.barra_progresso_minimo }"><span class="cp-switch-bola"></span></span>
              </button>
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="!!config.abrir_tela_cheia_padrao" @click="config.abrir_tela_cheia_padrao = !config.abrir_tela_cheia_padrao; salvar()">
                <span class="cx-linha-txt"><strong><i class="fas fa-store"></i> Abrir sempre em tela cheia</strong><small>Pra balcão. Editar: segure o cadeado por 1s.</small></span>
                <span class="cp-switch" :class="{ on: config.abrir_tela_cheia_padrao }"><span class="cp-switch-bola"></span></span>
              </button>
            </div>

            <div class="cx-linha-fixa">
              <span class="cx-linha-txt"><strong><i class="fas fa-image"></i> Fotos da primeira tela</strong><small>Cartão “{{ cardapioAtivoObj?.label }}”: de 1 a 4 fotos. Sem foto escolhida, o site mostra as padrão.</small></span>
              <div v-if="capa.fotos.value" class="cx-capa-fotos">
                <div v-for="(f, i) in capa.fotos.value[cardapioAtivo]" :key="i" class="cx-capa-foto">
                  <img :src="f" alt="">
                  <button type="button" aria-label="Remover foto" :disabled="capa.ocupado.value" @click="capa.remover(cardapioAtivo, i)"><i class="fas fa-trash"></i></button>
                </div>
              </div>
              <label v-if="capa.fotos.value && capa.fotos.value[cardapioAtivo].length < 4" class="cx-mini-btn">
                <input type="file" accept="image/*" hidden :disabled="capa.ocupado.value" @change="e => capa.adicionar(e, cardapioAtivo)">
                <i class="fas" :class="capa.ocupado.value ? 'fa-spinner fa-spin' : 'fa-camera'"></i> Adicionar foto
              </label>
              <p v-if="capa.ocupado.value" class="cx-nota">Aguarde…</p>
              <p v-if="capa.erro.value" class="cx-nota" role="alert">{{ capa.erro.value }}</p>
            </div>

            <div class="cx-linha-fixa">
              <span class="cx-linha-txt"><strong><i class="fas fa-thumbtack"></i> Cardápio que abre primeiro</strong><small>Já vem selecionado ao entrar aqui.</small></span>
              <div class="cp-aba-padrao-grupo">
                <button
                  v-for="c in CARDAPIOS" :key="c.id"
                  type="button" class="cp-aba-padrao-btn" :class="{ active: abaPadrao === c.id }"
                  @click="definirAbaPadrao(c.id)"
                >{{ c.label }}</button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </BaseModal>

    <!-- ══ OPÇÕES DA CATEGORIA (pedido mínimo + preço em massa) ══ -->
    <BaseModal v-if="opcoesGrupoAberto" :title="opcoesGrupoAberto.categoria" @close="fecharOpcoesGrupo">
      <div class="cp-opcoes-grupo">
        <section class="cp-opcoes-secao">
          <div class="cp-opcoes-secao-titulo"><i class="fas fa-pen"></i> Nome da categoria</div>
          <p class="cp-opcoes-secao-hint">Muda o nome em tudo que usa essa categoria: aqui no editor, no PDF, na imagem, no link publicado e no cardápio enviado pro cliente.</p>
          <label class="cp-grupo-minimo-campo cp-opcoes-campo-preco">
            <span>Nome</span>
            <input
              v-model="novoNomeCategoria"
              class="input" type="text" maxlength="40"
              @keyup.enter="renomearCategoria(opcoesGrupoAberto)"
            >
          </label>
          <button
            type="button" class="cp-acao cp-acao--principal cp-opcoes-btn-aplicar"
            :disabled="!novoNomeCategoria.trim() || novoNomeCategoria.trim() === opcoesGrupoAberto.categoria"
            @click="renomearCategoria(opcoesGrupoAberto)"
          >
            Salvar nome
          </button>
        </section>

        <div class="cp-opcoes-divisor"></div>

        <section class="cp-opcoes-secao">
          <div class="cp-opcoes-secao-titulo"><i class="fas fa-image"></i> Imagem da categoria</div>
          <p class="cp-opcoes-secao-hint">Aparece como banner com o título no cardápio digital. Sem imagem aqui, usa a foto do primeiro sabor que tiver foto.</p>
          <div class="cp-capa-previa" :class="{ vazio: !imagemDaCategoria(opcoesGrupoAberto) }">
            <img v-if="imagemDaCategoria(opcoesGrupoAberto)" :src="imagemDaCategoria(opcoesGrupoAberto)" alt="">
            <div v-else class="cp-capa-previa-vazio"><i class="fas fa-image"></i><span>Sem imagem escolhida</span></div>
            <div class="cp-capa-previa-titulo">{{ opcoesGrupoAberto.categoria }}</div>
          </div>
          <div class="cp-capa-acoes">
            <label class="cp-acao cp-acao--principal cp-capa-btn">
              <input type="file" accept="image/*" hidden @change="e => onImagemCategoria(opcoesGrupoAberto, e)">
              <i class="fas fa-camera"></i> {{ config.categorias_img?.[opcoesGrupoAberto.categoria] ? 'Trocar imagem' : 'Escolher imagem' }}
            </label>
            <button v-if="config.categorias_img?.[opcoesGrupoAberto.categoria]" type="button" class="cp-remover-foto" @click="removerImagemCategoria(opcoesGrupoAberto)">
              Remover
            </button>
          </div>
        </section>

        <div class="cp-opcoes-divisor"></div>

        <section class="cp-opcoes-secao">
          <div class="cp-opcoes-secao-titulo"><i class="fas fa-sack-dollar"></i> Pedido mínimo</div>
          <p class="cp-opcoes-secao-hint">O cliente precisa atingir esse valor ou essa quantidade só de itens desta categoria pra poder fechar o pedido.</p>
          <div class="cp-grupo-minimo-form">
            <label class="cp-grupo-minimo-campo">
              <span>R$ mínimo</span>
              <input
                type="number" inputmode="decimal" min="0" step="1" class="cp-grupo-minimo-input"
                :value="categoriaMinimo(opcoesGrupoAberto.categoria)?.valor || ''"
                placeholder="0"
                @change="e => definirCategoriaMinimo(opcoesGrupoAberto.categoria, 'valor', e.target.value)"
              >
            </label>
            <label class="cp-grupo-minimo-campo">
              <span>Unidades mín.</span>
              <input
                type="number" inputmode="decimal" min="0" step="1" class="cp-grupo-minimo-input"
                :value="categoriaMinimo(opcoesGrupoAberto.categoria)?.unidades || ''"
                placeholder="0"
                @change="e => definirCategoriaMinimo(opcoesGrupoAberto.categoria, 'unidades', e.target.value)"
              >
            </label>
          </div>
          <button v-if="categoriaTemMinimo(opcoesGrupoAberto.categoria)" type="button" class="cp-link cp-link--perigo" @click="removerCategoriaMinimo(opcoesGrupoAberto.categoria)">
            remover pedido mínimo
          </button>
        </section>

        <div class="cp-opcoes-divisor"></div>

        <!-- Preço em massa: define um preço só e aplica pra todos os itens
             dessa categoria de uma vez (ex: toda a categoria "Barra" passa a
             custar R$ 12 — sem editar item por item). Dá pra ajustar algum
             item específico depois, individualmente, como sempre. -->
        <section class="cp-opcoes-secao">
          <div class="cp-opcoes-secao-titulo"><i class="fas fa-tags"></i> Preço em massa</div>
          <p class="cp-opcoes-secao-hint">Define um preço só e aplica de uma vez pra todos os {{ opcoesGrupoAberto.itens.length }} {{ opcoesGrupoAberto.itens.length === 1 ? 'item' : 'itens' }} desta categoria.</p>
          <label class="cp-grupo-minimo-campo cp-opcoes-campo-preco">
            <span>Novo preço pra todos</span>
            <div class="input-with-prefix">
              <span class="input-prefix">R$</span>
              <input
                :value="precoCategoriaValor"
                @input="e => precoCategoriaValor = maskMoney(e.target.value)"
                @keyup.enter="aplicarPrecoCategoria(opcoesGrupoAberto)"
                class="input input-prefixed" type="text" inputmode="numeric" placeholder="0,00"
              >
            </div>
          </label>
          <button type="button" class="cp-acao cp-acao--principal cp-opcoes-btn-aplicar" @click="aplicarPrecoCategoria(opcoesGrupoAberto)">
            Aplicar a {{ opcoesGrupoAberto.itens.length }} {{ opcoesGrupoAberto.itens.length === 1 ? 'item' : 'itens' }}
          </button>
        </section>
      </div>
    </BaseModal>

    <!-- ══ COPIAR DE OUTRO ITEM ══════════════════════════════════════
         Pensado pro caso comum de itens "irmãos" — a mesma receita usada
         nos dois cardápios, ou uma variação (ex: trufa normal x trufa
         "Festa" com peso diferente, que são receitas separadas) — pra não
         reescrever a mesma descrição/foto do zero em cada um. Busca em
         TODOS os itens com conteúdo preenchido nos dois cardápios, não só
         no que está aberto agora. -->
    <BaseModal v-if="copiarDeAberto" title="Copiar de outro item" @close="fecharCopiarDeOutroItem">
      <div class="cp-copiar-modal">
        <p class="cp-copiar-hint">
          Escolha de onde puxar o conteúdo pra <b>{{ copiarDeAberto.nome }}</b>. Só o que estiver marcado abaixo é copiado — o resto do item não muda.
        </p>

        <div class="cp-copiar-campos">
          <label class="cp-copiar-campo-check">
            <input type="checkbox" v-model="copiarCampos.descricao"> Descrição
          </label>
          <label class="cp-copiar-campo-check">
            <input type="checkbox" v-model="copiarCampos.emoji"> Emoji
          </label>
          <label class="cp-copiar-campo-check">
            <input type="checkbox" v-model="copiarCampos.foto"> Foto
          </label>
        </div>

        <input
          v-model="copiarBusca" class="input cp-copiar-busca" type="text"
          placeholder="Buscar item pelo nome..."
        >

        <div v-if="candidatosCopia.length" class="cp-copiar-lista">
          <button
            v-for="c in candidatosCopia" :key="c.uuid + c.origemId"
            type="button" class="cp-copiar-item" @click="aplicarCopiaDeOutroItem(c)"
          >
            <div class="cp-copiar-item-avatar">
              <img v-if="c.foto" :src="c.foto" alt="">
              <span v-else>{{ c.emoji || '🍫' }}</span>
            </div>
            <div class="cp-copiar-item-corpo">
              <div class="cp-copiar-item-nome">
                {{ c.nome }}
                <span v-if="c.mesmoItem" class="cp-copiar-item-selo">mesmo item, {{ c.origemLabel }}</span>
                <span v-else class="cp-copiar-item-selo cp-copiar-item-selo--outro">{{ c.origemLabel }}</span>
              </div>
              <div v-if="c.descricao" class="cp-copiar-item-desc">{{ c.descricao }}</div>
            </div>
          </button>
        </div>
        <p v-else class="cp-copiar-vazio">
          Nenhum item com descrição, emoji ou foto preenchidos ainda {{ copiarBusca ? 'pra essa busca' : 'nos dois cardápios' }}.
        </p>
      </div>
    </BaseModal>

    <!-- ══ TELA CHEIA ══════════════════════════ -->
    <Teleport to="body">
      <div v-if="telaCheiaAberta" class="cp-fullscreen" :class="{ 'cp-fs-bete': props.standalone }">
        <div class="cp-fs-topo">
          <div class="cp-fs-colapso"><div class="cp-fs-miolo">
        <div v-if="props.standalone" class="cad-spiral cp-fs-spiral">
          <span v-for="n in 12" :key="n"></span>
        </div>
        <div class="cp-fullscreen-barra">
          <div class="cp-fs-esquerda">
            <button class="cp-fs-voltar" title="Voltar" aria-label="Voltar" @click="fecharTelaCheia"><i class="fas fa-arrow-left"></i></button>
            <h2 v-if="props.standalone" class="cp-fs-titulo">Cardápio</h2>
          </div>
          <!-- Pílulas com ícone + nome (antes eram só dois ícones iguais): Padrão = Dia a dia, Festa = encomendas -->
          <div class="cp-fs-switch" role="tablist" aria-label="Escolher cardápio">
            <button v-for="c in pilulasBalcao" :key="c.id" type="button" role="tab" class="cp-fs-switch-btn" :class="{ active: cardapioAtivo === c.id }"
              :aria-selected="cardapioAtivo === c.id" @click="trocarCardapio(c.id)">
              <i class="fas" :class="c.icone" aria-hidden="true"></i><span>{{ c.rotulo }}</span>
            </button>
          </div>
          <div class="cp-fs-acoes">
            <button class="cp-fs-btn" title="Enviar pro cliente" aria-label="Enviar pro cliente" :disabled="gerandoPedidoInterativo" @click="compartilharAberto = true"><i class="fas" :class="gerandoPedidoInterativo ? 'fa-spinner fa-spin' : 'fa-share-nodes'"></i></button>
            <!-- Modo balcão ("Abrir sempre em tela cheia"): o Editar some pra ninguém mexer sem querer; segure o cadeado 1 s pra liberar -->
            <button v-if="!modoBalcaoTravado" class="cp-fs-btn cp-fs-btn--editar" @click="telaCheiaAberta = false"><i class="fas fa-pen"></i> Editar</button>
            <button v-else type="button" class="cp-fs-btn cp-fs-btn--trava" title="Segure por 1 segundo para liberar a edição" aria-label="Edição travada. Segure por 1 segundo para liberar."
              @pointerdown.prevent="iniciarDestrave" @pointerup="cancelarDestrave" @pointerleave="cancelarDestrave" @pointercancel="cancelarDestrave" @contextmenu.prevent>
              <i class="fas fa-lock"></i>
            </button>
          </div>
          <Teleport to="body"><div v-if="compartilharAberto" class="cp-fs-folha-ov" @click.self="compartilharAberto = false">
            <div class="cp-fs-folha" role="dialog" aria-label="Enviar pro cliente">
              <div class="cp-fs-folha-tit">Enviar pro cliente</div>
              <button class="cp-fs-folha-op" @click="enviarAoCliente">
                <span class="cp-fs-folha-ico"><i class="fas fa-paper-plane"></i></span>
                <span class="cp-fs-folha-txt"><strong>Enviar ao cliente</strong><small>{{ publicacaoDisponivel ? 'Atualiza o cardápio e abre o WhatsApp' : 'Gera o cardápio e abre o WhatsApp' }}</small></span>
              </button>
              <button class="cp-fs-folha-op" @click="abrirCardapioOnline">
                <span class="cp-fs-folha-ico"><i class="fas fa-arrow-up-right-from-square"></i></span>
                <span class="cp-fs-folha-txt"><strong>Abrir cardápio online</strong><small>Mostra o link que o cliente recebe</small></span>
              </button>
              <button v-if="publicacaoDisponivel" class="cp-fs-folha-op" :disabled="publicandoLink" @click="atualizarLinkDaFolha">
                <span class="cp-fs-folha-ico"><i class="fas" :class="publicandoLink ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'"></i></span>
                <span class="cp-fs-folha-txt"><strong>Atualizar link</strong><small>Publica as mudanças sem enviar a ninguém</small></span>
              </button>
              <button class="cp-fs-folha-fechar" @click="compartilharAberto = false">Cancelar</button>
            </div>
          </div></Teleport>
        </div>
          </div></div>
        </div>
        <iframe class="cp-fullscreen-iframe" :key="`${telaCheiaRecarga}-${htmlBalcao}`" :srcdoc="htmlBalcao"></iframe>
      </div>

      <component :is="telaPedidos ? TelaPedidos : BaseModal" v-if="pedidosPainelAberto" title="Pedidos" @close="fecharPainelPedidos">
        <template #acao>
          <button v-if="publicandoNoServidor" class="cp-pedidos-sync" :class="{ 'cp-girando': buscandoPedidosSite }" title="Buscar pedidos do site" aria-label="Buscar pedidos do site" :disabled="buscandoPedidosSite" @click="buscarPedidosDoSiteAgora(true)">
            <i class="fas fa-rotate"></i>
          </button>
        </template>
        <div class="cp-pedidos-corpo cp-pedidos-corpo--lista">
          <div class="vc-topo">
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

          <div v-if="!pedidosSalvos.length" class="cp-pedidos-vazio">
            <i class="fas fa-clipboard-list"></i>
            <p>Nenhum pedido ainda.<br>Pedidos feitos no site chegam aqui sozinhos. Para vender no balcão, abra a "Tela cheia", monte o pedido com o cliente e toque em "Finalizar pedido".</p>
          </div>

          <template v-else>
            <div v-if="pedidosFiltrados.length" class="vc-lista ped-lista">
              <PedidoCard v-for="p in pedidosFiltrados" :key="p.uuid" :info="infoCardPedido(p)" @abrir="abrirPedidoDetalhe(p)" />
            </div>
            <div v-else class="vc-vazio">Nenhum pedido encontrado.</div>
            <p v-if="pedidosFiltrados.length && pedidosOrdenados.length > LIMITE_PEDIDOS && !buscaPedidos.trim()" class="vc-mais">Mostrando os {{ LIMITE_PEDIDOS }} mais recentes. Use a busca para achar os antigos.</p>
          </template>
        </div>

        <button type="button" class="ped-fab" title="Novo pedido" aria-label="Novo pedido" @click="novoPedido"><i class="fas fa-plus"></i></button>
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
                  <i class="fas" :class="pedidoDetalhe.status === 'entregue' ? 'fa-check' : pedidoDetalhe.status === 'cancelado' ? 'fa-ban' : pedidoDetalhe.origem === 'site' ? 'fa-globe' : 'fa-store'"></i>
                </span>
                <div class="pd-hero-txt">
                  <b>{{ nomePedido(pedidoDetalhe) }}</b>
                  <span>{{ pedidoDetalhe.origem === 'site' ? 'Pedido do site' : 'Venda de balcão' }}</span>
                </div>
                <span class="pd-chip pd-chip--grande" :class="'is-' + (pedidoAtrasado(pedidoDetalhe) ? 'atrasado' : pedidoDetalhe.status)">{{ rotuloStatusPedido(pedidoDetalhe) }}</span>
              </div>

              <PagamentoPedido
                :key="'pg-' + pedidoDetalhe.uuid"
                :pedido="pedidoDetalhe" :fiado="fiadosPorPedido[pedidoDetalhe.uuid] || null"
                :nome="nomePedido(pedidoDetalhe)" :telefone="telefoneDoCliente(pedidoDetalhe) || ''"
                @receber="v => salvarRecebido(pedidoDetalhe, v)" @mudou="sincronizarDepois(true)"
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
              <div v-if="grupoDetalhe.length > 1 || candidatosJuntar.length" class="pd-card pd-junto">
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

              <!-- Editor: combinar data -->
              <!-- Produção: véspera (ou o próprio dia, se a entrega é hoje), somando todos os pedidos do mesmo dia -->
              <div v-if="pedidoEmAberto(pedidoDetalhe)" class="pd-card">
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
                      <span class="pd-pronta-ctl">
                        <button type="button" :disabled="!t.pronta" aria-label="Menos uma" @click="ajustarProntas(t, -1)"><i class="fas fa-minus"></i></button>
                        <b>{{ t.pronta }}</b>
                        <button type="button" :disabled="t.pronta >= t.max" aria-label="Mais uma" @click="ajustarProntas(t, 1)"><i class="fas fa-plus"></i></button>
                      </span>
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
                      <span class="pd-pronta-ctl">
                        <button type="button" :disabled="l.produzir <= l.minimo" aria-label="Produzir uma a menos" @click="definirProduzir(l, l.produzir - 1)"><i class="fas fa-minus"></i></button>
                        <input type="number" :min="l.minimo" inputmode="numeric" class="pd-produzir-input" :value="l.produzir" :aria-label="'Quantas ' + l.nome + ' produzir'" @change="digitarProduzir(l, $event.target)" />
                        <button type="button" aria-label="Produzir uma a mais" @click="definirProduzir(l, l.produzir + 1)"><i class="fas fa-plus"></i></button>
                      </span>
                      <button v-if="l.manual" type="button" class="pd-auto-btn" @click="definirProduzir(l, l.automatico)">voltar ao automático ({{ l.automatico }})</button>
                    </div>
                    <p v-if="planoDoDia.semReceita.length" class="pd-vazio pd-prod-nota">Sem receita encontrada: {{ planoDoDia.semReceita.join(', ') }}</p>
                    <div v-if="pedidoDetalhe.status !== 'pronto'" class="pd-prod-acoes">
                      <button type="button" class="cp-acao cp-acao--principal" @click="atualizarProducaoNaCozinha(pedidoDetalhe.agendadoPara)"><i class="fas fa-fire-burner"></i> Atualizar produção</button>
                      <button type="button" class="cp-acao" aria-label="Colocar no calendário" @click="agendarProducao"><i class="fas fa-calendar-plus"></i> Calendário</button>
                    </div>
                  </template>
                </div>
              </div>

              <div v-if="pedidoAgendando === pedidoDetalhe.uuid" class="pd-card pd-editor">
                <div class="pd-card-tit"><i class="fas fa-calendar-days"></i> Combinar com o cliente</div>
                <div class="pd-editor-campos">
                  <label><span>Data</span><input type="date" class="cp-pedido-agenda-input" v-model="dataAgendamentoEdicao"></label>
                  <label><span>Hora <em>(opcional)</em></span><input type="time" class="cp-pedido-agenda-input" v-model="horaAgendamentoEdicao"></label>
                </div>
                <div class="pd-editor-acoes">
                  <button class="cp-acao cp-acao--principal" :disabled="!dataAgendamentoEdicao" @click="confirmarAgendamento(pedidoDetalhe)"><i class="fas fa-check"></i> Confirmar</button>
                  <button class="cp-acao" @click="cancelarEdicaoAgendamento">Cancelar</button>
                </div>
              </div>

              <!-- Editor: registrar data da entrega -->
              <div v-else-if="entregaEditando === pedidoDetalhe.uuid" class="pd-card pd-editor">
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
                  <template v-if="pagamentoNaEntrega === 'fiado'">
                    <p class="pd-vazio">Toque em "Colocar no fiado" no quadro Pagamento, no topo, e depois entregue.</p>
                  </template>
                </fieldset>
                <div class="pd-editor-acoes">
                  <button class="cp-acao cp-acao--entregue" :disabled="!dataEntregaEdicao || !horaEntregaEdicao || (pedidoEmAberto(pedidoDetalhe) && faltaNaEntrega(pedidoDetalhe) > 0 && ['', 'fiado'].includes(pagamentoNaEntrega))" @click="confirmarEntrega(pedidoDetalhe)"><i class="fas fa-check"></i> Salvar</button>
                  <button class="cp-acao" @click="cancelarEdicaoEntrega">Cancelar</button>
                </div>
              </div>

              <!-- Ações -->
              <div v-else class="pd-acoes">
                <button type="button" class="cp-acao cp-acao--principal pd-acao-principal" @click="acaoDoPedido(acaoPrincipal(pedidoDetalhe).id)">
                  <i :class="acaoPrincipal(pedidoDetalhe).icone"></i> {{ acaoPrincipal(pedidoDetalhe).rotulo }}
                </button>
                <button v-if="pedidoEmAberto(pedidoDetalhe) && acaoPrincipal(pedidoDetalhe).id !== 'entregar'" type="button" class="cp-acao pd-acao-principal" @click="iniciarEntrega(pedidoDetalhe)">
                  <i class="fas fa-circle-check"></i> {{ rotuloEntregar(pedidoDetalhe) }}
                </button>
                <p v-if="pedidoDetalhe.status === 'pronto'" class="pd-pronto-nota">{{ notaPronto(pedidoDetalhe) }}</p>
                <button type="button" class="cp-acao pd-acao-principal" aria-haspopup="dialog" @click="menuPedido = true"><i class="fas fa-ellipsis"></i> Mais ações</button>
              </div>
              <EditarPedido v-if="editandoPedido" :pedido="pedidoDetalhe" :fiado="fiadosPorPedido[pedidoDetalhe.uuid] || null"
                @fechar="editandoPedido = false" @salvar="c => salvarEdicao(pedidoDetalhe, c)" />
              <MenuAcoes :aberto="menuPedido" titulo="Mais ações" :acoes="acoesDoPedido(pedidoDetalhe)" @fechar="menuPedido = false" @escolher="acaoDoPedido" />
            </div>
          </div>
        </div>
    </Teleport>

    <!-- ─── Modal Histórico de Preço de Venda ──────────────────── -->
    <Teleport to="body">
      <div v-if="modalHistoricoPreco" class="bottom-sheet-overlay" @click.self="modalHistoricoPreco = null">
        <div class="lc-modal">
          <div class="lc-modal-hdr">
            <span class="lc-modal-titulo"><i class="fas fa-chart-line"></i> {{ modalHistoricoPreco.nome }}</span>
            <button class="lc-modal-close" @click="modalHistoricoPreco = null"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="lc-modal-body">
            <div v-if="loadingHistoricoPreco" class="loading-box"><div class="spinner spinner-sm"></div></div>
            <template v-else-if="historicoPrecoVenda.length === 0">
              <div class="lc-hist-empty">
                <i class="fas fa-clock-rotate-left"></i>
                <p>Nenhum registro ainda.<br>O histórico é criado quando o preço muda.</p>
              </div>
            </template>
            <template v-else>
              <div class="lc-hist-resumo">
                <div class="lc-hist-kpi">
                  <span class="lc-hist-kpi-lbl">Atual</span>
                  <span class="lc-hist-kpi-val">{{ maskMoney(historicoPrecoVenda[historicoPrecoVenda.length-1].preco) }}</span>
                </div>
                <div class="lc-hist-kpi" v-if="historicoPrecoVenda.length > 1">
                  <span class="lc-hist-kpi-lbl">Variação</span>
                  <span class="lc-hist-kpi-val" :class="variacaoHistoricoPreco >= 0 ? 'c-red' : 'c-green'">
                    {{ variacaoHistoricoPreco >= 0 ? '+' : '' }}{{ variacaoHistoricoPreco.toFixed(1) }}%
                  </span>
                </div>
              </div>
              <div class="lc-hist-chart-wrap">
                <svg class="lc-hist-svg" viewBox="0 0 300 90" preserveAspectRatio="none">
                  <template v-for="(h, idx) in historicoPrecoVenda" :key="idx">
                    <rect
                      :x="idx * (300 / historicoPrecoVenda.length) + 3"
                      :y="90 - (h.preco / maxHistoricoPreco * 75)"
                      :width="(300 / historicoPrecoVenda.length) - 6"
                      :height="(h.preco / maxHistoricoPreco * 75)"
                      rx="3" fill="var(--brown)" opacity="0.8"
                    />
                  </template>
                </svg>
              </div>
              <div class="lc-hist-tabela">
                <div v-for="(h, idx) in [...historicoPrecoVenda].reverse()" :key="idx" class="lc-hist-row">
                  <span class="lc-hist-data">{{ new Date(h.data).toLocaleDateString('pt-BR') }}</span>
                  <span class="lc-hist-preco">{{ maskMoney(h.preco) }}</span>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { planoDeProducao, diaDeProducao, eventoDeProducao, ehLotePedido, acharReceita, cavidades, prontasDoItem, prontasDoComponente } from '../modules/producaoPedidos.js'
import { sincronizarProducaoAgendada } from '../services/producaoAgendada.js'
import { montarClientes } from '../modules/clientesPedidos.js'
import { nomeExibicaoItemPedido, componentesKitPedido, componentesOriginaisKitPedido } from '../modules/pedidoItens.js'
import PedidoCard from '../components/pedidos/PedidoCard.vue'
import PagamentoPedido from '../components/pedidos/PagamentoPedido.vue'
import TelaPedidos from '../components/pedidos/TelaPedidos.vue'
import EditarPedido from '../components/pedidos/EditarPedido.vue'
import { useConfirm } from '../composables/useConfirm.js'
import MenuAcoes from '../components/MenuAcoes.vue'
import { estadoPagamento, fiadoQuitado, fiadoAberto, registroDestinoRecebido, desvincularFiadoQuitado } from '../modules/pagamentoPedido.js'
import { montarSnapshotCustoPedido } from '../modules/snapshotCustoPedido.js'
import { zerarTaxaComplemento, restaurarTaxaComplemento } from '../modules/entregaConjunta.js'
import { liveQuery } from 'dexie'
import { gerarImagemComprovante } from '../modules/comprovante.js'
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useStore } from '../store.js'
import { normalizar, maskMoney, parseMoney, logoLeve } from '../utils.js'
import {
  carregarConfigCardapio, carregarConfigOutroCardapio, configExibicaoComHeranca, salvarConfigCardapio, ITEM_DEFAULT, CARDAPIOS,
  carregarAbaPadraoCardapio, salvarAbaPadraoCardapio,
  montarItensCardapio, agruparPorCategoria, CATEGORIA_19G_DIAADIA, redimensionarImagem, pesoUnitarioDaReceita,
  gerarPdfCardapioCompacto, montarMarkdownCardapio, numeroWhatsAppFormatado,
  gerarHtmlPedidoInterativo, dadosPixDoCardapio, compartilharArquivo, extrairTelefoneDeTexto,
  garantirFontesCarregadas,
} from '../composables/useCardapio.js'
import { publicarArquivoGitHub, carregarConfigPublicacao, publicacaoConfigurada, urlPublicaFinal } from '../services/githubPublish.js'
import { carregarConfigD1, d1Configurado, publicarCardapioD1 } from '../services/d1Publish.js'
import { caberNoServidor } from '../services/htmlLeve.js'
import { externalizarImagensCardapio } from '../services/fotosCardapioR2.js'
import { carregarPrefsEtiquetas, lerCalibracao } from '../composables/useEtiquetasPdf.js'
import { importarPedidosDoSite, apagarPedidoNoServidor, atualizarPedidoNoServidor, editarPedidoNoServidor } from '../services/pedidosSite.js'
import { db, salvarPedidoCardapio, listarPedidosCardapio, atualizarStatusPedidoCardapio, excluirPedidoCardapio, configGet, configSet } from '../db.js'
import BaseModal from '../components/BaseModal.vue'
import KitsMontaveisModal from '../components/KitsMontaveisModal.vue'
import { useCapaFotos } from '../composables/useCapaFotos.js'
import TelaHeader from '../components/TelaHeader.vue'
import { carregarKits, carregarCapaKits, custoFixoKit, quebraPrecoKit } from '../modules/kitsMontaveis.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { nivelMargem, MARGEM_NIVEIS } from '../modules/margem.js'
import '../assets/lista-padrao.css'

const s = useStore()

// Quando usado dentro do perfil da Bete (embutido na tela dela, sem o menu
// "Mais" do Yves), o componente é montado/desmontado a cada navegação —
// diferente do perfil "ym", onde fica sempre montado (v-show) e a aba ativa
// é controlada por s.tab. standalone=true avisa que "montou = a pessoa
// acabou de entrar aqui agora", sem precisar checar s.tab.
const props = defineProps({
  standalone: { type: Boolean, default: false },
  // true = ignora "abrir sempre em tela cheia" e vai direto pro editor —
  // usado quando a pessoa toca em "Editar no Cardápio" a partir de outra
  // tela (ex: Lançar novo fiado), onde a intenção é claramente editar.
  forcarEdicao: { type: Boolean, default: false },
  // true = ao montar, pula direto pro painel "Pedidos do balcão" — usado
  // pelo atalho de acesso rápido do dashboard da Bete.
  abrirPedidos: { type: Boolean, default: false },
  // true = ao montar, abre direto "O que tenho hoje" (cartão do painel)
  abrirHoje: { type: Boolean, default: false },
  // true = ao montar, abre direto o passo a passo de kits (atalho "Montar kit" da Bete)
  abrirKits: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar'])

const R$ = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const config = reactive({ nome_cardapio: '', subtitulo: 'Chocolates Artesanais', mensagem_rodape: 'Peça já e encomende o seu! 🍫', abrir_tela_cheia_padrao: false, pedido_direto_whatsapp: false, pagamento_ativo: true, antecedencia_dias: 2, sinal_ativo: true, sinal_texto: 'Encomendas confirmadas mediante pagamento de um sinal. Após a confirmação, o sinal não é reembolsável, pois é usado para a compra dos insumos da sua encomenda.', taxa_entrega: 0, categorias_min: {}, categorias_img: {}, mostrar_foto_itens: true, mostrar_descricao_itens: true, mostrar_peso: false, destacar_lucrativos: true, barra_progresso_minimo: false, itens: {} })
const cardapioAtivo = ref('festa') // 'festa' | 'diaadia' — cada um é um cardápio 100% independente (itens, capa, regras, link)
const abaPadrao = ref('festa') // qual dos dois abre por padrão ao entrar aqui (configurável em "Mais opções")
const cardapioAtivoIndex = computed(() => Math.max(0, CARDAPIOS.findIndex(c => c.id === cardapioAtivo.value)))
// Objeto completo (label + ícone) do cardápio ativo — usado pra deixar
// claro, no título do modal de Configurações, qual dos dois está sendo
// editado (cada um tem capa/prazo/sinal/link totalmente independentes).
const cardapioAtivoObj = computed(() => CARDAPIOS.find(c => c.id === cardapioAtivo.value))
const kitsModalAberto = ref(!!props.abrirKits)
// Admin: o item "Kits" do menu abre este mesmo cadastro direto. Ao fechar, volta para onde a pessoa estava
// (Painel, Cardápio...). Sem origem conhecida (app aberto direto em Kits), cai no Painel.
function fecharKits() {
  kitsModalAberto.value = false
  if (!props.standalone && s.tab === 'kits') s.voltar()
  // Veio pelo atalho "Montar kit" da Bete: fechar volta direto pra Caderneta dela.
  else if (props.standalone && props.abrirKits) emit('fechar')
}
watch(() => s.tab, (aba) => { if (!props.standalone && aba === 'kits') kitsModalAberto.value = true })
onMounted(() => { if (!props.standalone && s.tab === 'kits') kitsModalAberto.value = true })
const kitsMontaveis = ref([])
carregarKits().then(k => { kitsMontaveis.value = k }).catch(() => {})
const capaKits = ref('')
carregarCapaKits().then(c => { capaKits.value = c }).catch(() => {})
const configModalAberto = ref(false) // "Configurações do cardápio" — capa/rodapé, prazo/sinal, WhatsApp, aparência e avançado
// Configurações: só uma seção aberta por vez ('capa' | 'pedidos' | 'exibicao')
const secaoConfig = ref(null)
const capa = useCapaFotos()
watch(secaoConfig, (v) => { if (v === 'exibicao' && !capa.fotos.value) capa.carregar() })
function alternarSecaoConfig(id) { secaoConfig.value = secaoConfig.value === id ? null : id }
const gerandoPedidoInterativo = ref(false)
const publicandoLink = ref(false)
const configPublicacao = ref(null)
// Status do link permanente nesta sessão: 'idle' (nada feito ainda) →
// 'publicando' (chamando o GitHub) → 'aguardando' (commit ok, mas o
// Cloudflare ainda pode estar propagando a versão nova) → 'pronto' (tempo
// estimado de propagação já passou). Não é uma confirmação real de que o
// Cloudflare já atualizou (isso exigiria checar o conteúdo do link, o que
// esbarra em CORS pro domínio publicado) — é uma estimativa de tempo
// exibida de forma clara, em vez de um único aviso genérico depois do fato.
const linkStatus = ref('idle')
const linkSegundosRestantes = ref(0)
let linkTimerId = null

function pararContagemLink() {
  if (linkTimerId) { clearInterval(linkTimerId); linkTimerId = null }
}

function iniciarContagemLink(segundos = 75) {
  pararContagemLink()
  linkSegundosRestantes.value = segundos
  linkStatus.value = 'aguardando'
  linkTimerId = setInterval(() => {
    linkSegundosRestantes.value -= 1
    if (linkSegundosRestantes.value <= 0) {
      pararContagemLink()
      linkStatus.value = 'pronto'
    }
  }, 1000)
}

onUnmounted(pararContagemLink)
const opcoesGrupoAberto = ref(null)
const novoNomeCategoria = ref('')

// Renomeia a categoria pra todos os itens do grupo (ativos e ocultos). O nome
// fica salvo como "adereço" de cada item (cfg.categoria) — só vale pra este
// cardápio, sem mexer na categoria da receita em si (usada nas outras abas).
// Como o nome exibido (categoriaExibicao) é a mesma fonte usada no PDF, na
// imagem, na tela cheia, no link publicado e no HTML do GitHub, renomear
// aqui já reflete em tudo isso — não precisa mudar em mais nenhum lugar.
function renomearCategoria(grupo) {
  const novoNome = novoNomeCategoria.value.trim()
  if (!novoNome || novoNome === grupo.categoria) { fecharOpcoesGrupo(); return }
  for (const item of grupo.itens) {
    itemCfg(item.uuid).categoria = novoNome
  }
  // Migra o pedido mínimo configurado (se houver) pro novo nome, senão a
  // regra ficaria "presa" no nome antigo, que não existe mais.
  if (config.categorias_min?.[grupo.categoria]) {
    config.categorias_min[novoNome] = config.categorias_min[grupo.categoria]
    delete config.categorias_min[grupo.categoria]
  }
  // Idem pra imagem do banner da categoria.
  if (config.categorias_img?.[grupo.categoria]) {
    config.categorias_img[novoNome] = config.categorias_img[grupo.categoria]
    delete config.categorias_img[grupo.categoria]
  }
  salvar()
  s.notify?.(`Categoria renomeada para "${novoNome}".`)
  fecharOpcoesGrupo()
}

function abrirOpcoesGrupo(grupo) {
  novoNomeCategoria.value = grupo.categoria
  precoCategoriaValor.value = ''
  opcoesGrupoAberto.value = grupo
}
function fecharOpcoesGrupo() {
  opcoesGrupoAberto.value = null
}
// numeroSugerido: fallback pro contato já cadastrado na etiqueta, caso o
// WhatsApp de pedidos (Ajustes → Identidade) ainda não tenha sido definido.
const numeroSugerido = computed(() => extrairTelefoneDeTexto(s.company.contato_etiqueta))
const numeroEfetivoPedido = computed(() => s.company.whatsapp_pedidos || numeroSugerido.value)
// Publicação no servidor (D1) ligada? Então o link é o "limpo" (/pedido-diaadia), que passa pela
// função do servidor; sem isso (GitHub), continua o endereço .html de sempre.
const configD1 = ref(null)
const publicandoNoServidor = computed(() => d1Configurado(configD1.value))
const semHtmlSeServidor = (url) => (publicandoNoServidor.value ? url.replace(/\.html$/, '') : url)
// Link único para enviar ao cliente: /pedido (página onde ele escolhe entre Dia a dia e Festas).
const opcoesLink = [
  { id: 'escolha', label: 'Geral', caminho: 'public/pedido', dica: 'Para bio, status e primeira conversa: o cliente escolhe entre Dia a dia e Festas.' },
]
const urlLinkAtual = computed(() => {
  if (!configPublicacao.value?.dominio) return ''
  const o = opcoesLink[0]
  return semHtmlSeServidor(urlPublicaFinal({ ...configPublicacao.value, caminho: o.caminho }))
})
// Link que o cliente recebe: sempre a página geral (/pedido), onde ele escolhe entre Dia a dia e Festa.
const LINK_PEDIDO_PADRAO = 'https://chocobete.pages.dev/pedido'
const publicacaoDisponivel = computed(() => publicacaoConfigurada(configPublicacao.value) || publicandoNoServidor.value)

const busca = ref('')
const expandido = ref(null)
// Situação do item: Ativo / Sob encomenda / Oculto (mapeia os campos ativo e sob_encomenda)
const OPCOES_ESTADO = [
  { id: 'ativo',     label: 'Ativo',         icone: 'fa-eye',       dica: 'Aparece no cardápio, pronta entrega.' },
  { id: 'encomenda', label: 'Sob encomenda', icone: 'fa-clock',     dica: 'Aparece com aviso e o prazo das Configurações.' },
  { id: 'oculto',    label: 'Oculto',        icone: 'fa-eye-slash', dica: 'Não aparece para o cliente (continua cadastrado).' },
]
const EMOJIS_ITEM = ['🍫', '🍬', '🍰', '🧁', '🍪', '🎂', '🍓', '🥜', '🍯', '☕', '🥥', '🎁']

// Margem de qualquer item (preço do cardápio x custo da receita): verde ok, âmbar baixa, vermelho prejuízo
function infoMargem(r) {
  const receita = s.receitas.find(x => x.uuid === r.uuid)
  if (!receita) return null
  const custo = s.getLucroInfo(receita).custoUnit
  const preco = precoExibido(r)
  if (!(custo > 0) || !(preco > 0)) return null
  const margem = ((preco - custo) / preco) * 100
  const nivel = preco < custo ? 'prejuizo' : nivelMargem(margem)
  const titulo = nivel === 'prejuizo'
    ? `Abaixo do custo (${R$(custo)}): prejuízo em cada unidade`
    : `Margem ${margem.toFixed(0)}% (${MARGEM_NIVEIS[nivel].rotulo.toLowerCase()}) · custo ${R$(custo)} · lucro ${R$(preco - custo)} por unidade`
  return { margem, nivel, titulo, texto: nivel === 'prejuizo' ? 'prejuízo' : `${margem.toFixed(0)}%` }
}

function estadoItem(uuid) {
  const c = itemCfg(uuid)
  if (!c.ativo) return 'oculto'
  return c.sob_encomenda ? 'encomenda' : 'ativo'
}
function definirEstadoItem(uuid, estado) {
  const c = itemCfg(uuid)
  if (estado === 'oculto') { c.ativo = false }
  else { c.ativo = true; c.sob_encomenda = estado === 'encomenda' }
  salvar()
}
const telaCheiaAberta = ref(false)

// Pílulas do seletor da tela cheia: "Padrão" (Dia a dia) primeiro, depois "Festa".
const pilulasBalcao = computed(() => {
  const rotulos = { diaadia: 'Padrão', festa: 'Festa' }
  return [...CARDAPIOS]
    .sort((a, b) => (a.id === 'diaadia' ? -1 : 0) - (b.id === 'diaadia' ? -1 : 0))
    .map(c => ({ ...c, rotulo: rotulos[c.id] || c.label }))
})

// Proteção do modo balcão: com "Abrir sempre em tela cheia" ligado, o Editar fica escondido atrás de um cadeado de toque longo.
const modoBalcaoTravado = computed(() => !!config.abrir_tela_cheia_padrao && !editarLiberado.value)
const editarLiberado = ref(false)
let timerDestrave = null
let timerRetrava = null
function iniciarDestrave() {
  cancelarDestrave()
  timerDestrave = setTimeout(() => {
    editarLiberado.value = true
    clearTimeout(timerRetrava)
    timerRetrava = setTimeout(() => { editarLiberado.value = false }, 20000) // volta a travar sozinho
  }, 1000)
}
function cancelarDestrave() { clearTimeout(timerDestrave); timerDestrave = null }
watch(telaCheiaAberta, () => { editarLiberado.value = false; cancelarDestrave() })
onUnmounted(() => { clearTimeout(timerDestrave); clearTimeout(timerRetrava) })
const hojeAberto = ref(false)
const compartilharAberto = ref(false) // folha de opções do botão "Enviar pro cliente" (tela cheia)
useVoltarAndroid(compartilharAberto, () => { compartilharAberto.value = false })


// ── Recuperação da tela cheia após um tempo em segundo plano ──
// No celular, se o app fica minimizado (ou processando algo pesado, tipo
// gerar um PDF/imagem em outra tela) por um tempo, o navegador às vezes
// libera a memória do <iframe> da tela cheia pra aliviar o app — e ele não
// volta sozinho, fica em branco até algo forçar o Vue a recriar o elemento
// do zero (foi o que "trocar de perfil e voltar" estava fazendo without
// querer). Esse contador força a mesma recriação sempre que o app volta a
// ficar visível, sem precisar trocar de perfil.
const telaCheiaRecarga = ref(0)
function aoVoltarVisivel() {
  if (document.visibilityState === 'visible' && telaCheiaAberta.value) {
    telaCheiaRecarga.value++
  }
}
document.addEventListener('visibilitychange', aoVoltarVisivel)
onUnmounted(() => document.removeEventListener('visibilitychange', aoVoltarVisivel))

// "Fechar" (X) sai de vez da tela cheia — direto pro painel/dashboard, sem
// passar pela edição do cardápio. "Editar" (o outro botão) só fecha a tela
// cheia e deixa a pessoa na edição, como já era antes.
function sairDaTelaCheia() {
  if (props.standalone) emit('fechar')
  else s.setTab('painel')
}

// Botão voltar da barra (seta).
function fecharTelaCheia() {
  telaCheiaAberta.value = false
  sairDaTelaCheia()
}

// "Voltar" do Android = mesmo que a seta da barra, sem precisar abrir a barra.
// (O botão "Editar" só fecha a tela cheia e continua na edição — não passa por aqui.)
useVoltarAndroid(telaCheiaAberta, fecharTelaCheia)

onMounted(async () => {
  garantirFontesCarregadas() // dispara em paralelo, sem bloquear — só "esquenta" o cache
  abaPadrao.value = await carregarAbaPadraoCardapio()
  const irHoje = pediuHoje()
  cardapioAtivo.value = irHoje ? 'diaadia' : abaPadrao.value
  const [, publicacao] = await Promise.all([carregarCardapioAtivo(), carregarConfigPublicacao(), carregarPedidosSalvos()])
  let abrirPedidosAdmin = false
  try { abrirPedidosAdmin = sessionStorage.getItem('cb_admin_abrir_pedidos') === '1' } catch {}
  if (abrirPedidosAdmin && !props.standalone && s.tab === 'cardapio') {
    try { sessionStorage.removeItem('cb_admin_abrir_pedidos') } catch {}
    pedidosPainelAberto.value = true
    buscarPedidosDoSiteAgora()
  }
  configPublicacao.value = publicacao
  configD1.value = await carregarConfigD1().catch(() => null)
  await nextTick()
  // Modo "mostrar pro cliente": abre direto na tela cheia. Pra editar o
  // cardápio, é só tocar em "Editar cardápio" — volta pra esta tela normalmente.
  // forcarEdicao pula esse modo — a pessoa veio de outra tela justamente
  // pra editar (ex: "Editar no Cardápio" ao lançar um fiado). abrirPedidos
  // também pula — a intenção ali é ver os pedidos salvos, não o cardápio.
  if (config.abrir_tela_cheia_padrao && (props.standalone || s.tab === 'cardapio') && !props.forcarEdicao && !props.abrirPedidos && !props.abrirKits && !irHoje) {
    telaCheiaAberta.value = true
  }
  if (props.abrirPedidos) { pedidosPainelAberto.value = true; buscarPedidosDoSiteAgora() }
  if (irHoje) abrirHojeDoPainel()
})

// ── Pedidos do balcão ───────────────────────────────────────────────────
// A tela cheia roda o cardápio interativo dentro de um <iframe>. Quando o
// pedido é finalizado por lá (modo balcão), o próprio HTML manda um
// postMessage pro app pai — é assim que o pedido chega até aqui pra ser
// salvo no banco local (o iframe não tem acesso direto ao IndexedDB do app).
const pedidosPainelAberto = ref(false)
// No celular, a aba Pedidos é uma tela normal; aberto por cima do Cardápio segue como janela.
const telaPedidos = computed(() => !props.standalone && s.tab === 'pedidos')
// Tocou em outro item da barra: a tela de Pedidos sai junto.
watch(() => s.tab, (aba, antes) => {
  if (antes !== 'pedidos' || aba === 'pedidos') return
  fecharPedidoDetalhe()
  pedidosPainelAberto.value = false
})
const pedidosSalvos = ref([])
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
// Voltou de Clientes (ou o sync trouxe dados novos): relê o cadastro sem mexer na lista de pedidos
watch([() => s.tab, () => s.dadosVersao], () => { if (pedidosPainelAberto.value) carregarClientesSalvos() })

// Custo + quebra do kit gravados na venda (snapshot aditivo; pedido antigo
// sem ele usa o cálculo atual na tela). Nunca vai pro cliente.
async function snapshotCusto(pedido) {
  try {
    if (!kitsMontaveis.value.length) kitsMontaveis.value = await carregarKits().catch(() => [])
    return montarSnapshotCustoPedido(pedido, {
      receitas: s.receitas || [],
      custoReceita: (r, qtd) => s.getCustoProducaoReceita(r, qtd),
      maoDeObraReceita: (r, qtd) => s.getCustoMaoDeObra(r) * (qtd / (Number(r.rendimento) || 1)),
      formatosKit: kitsMontaveis.value,
      custoProduto: (uuid) => s.getPrecoUnitarioInsumo((s.produtos || []).find(x => x.uuid === uuid)) || 0,
    })
  } catch { return null }
}

async function onMensagemJanela(event) {
  if (event.data === 'cardapio-recarregar') { telaCheiaRecarga.value++; return }
  if (event.data?.tipo !== 'cardapio:pedido-balcao' || !event.data?.pedido) return
  const pedido = event.data.pedido
  try {
    if (!pedido.custoSnapshot) pedido.custoSnapshot = await snapshotCusto(pedido)
    await salvarPedidoCardapio(pedido)
    sincronizarDepois(true)
    s.notify?.(`Pedido de ${pedido.clienteNome || 'balcão'} salvo!`, 'success')
    if (pedidosPainelAberto.value) await carregarPedidosSalvos()
  } catch {
    s.notify?.('Não deu pra salvar o pedido — tente de novo.')
  }
}
window.addEventListener('message', onMensagemJanela)
onUnmounted(() => window.removeEventListener('message', onMensagemJanela))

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
      s.notify?.(r.erro ? `Não consegui buscar agora: ${r.erro}` : r.ativo ? 'Nenhum pedido novo do site.' : 'Ligue o servidor em Ajustes para receber pedidos do site.')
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

async function abrirPainelPedidos() {
  pedidosPainelAberto.value = true
  await carregarPedidosSalvos()
  buscarPedidosDoSiteAgora() // em segundo plano: mostra o que já tem e traz o que chegou
}

function aoAbrirPedidosAdmin() {
  if (s.tab !== 'cardapio' || props.standalone) return
  try { sessionStorage.removeItem('cb_admin_abrir_pedidos') } catch {}
  abrirPainelPedidos()
}
window.addEventListener('admin:abrir-pedidos', aoAbrirPedidosAdmin)
onUnmounted(() => window.removeEventListener('admin:abrir-pedidos', aoAbrirPedidosAdmin))

// Se chegou aqui direto pelo atalho "Pedidos" (dashboard da Bete), "Voltar"
// deve levar de volta pro dashboard — a pessoa nunca esteve no editor do
// cardápio nesta visita, então cair lá seria confuso. Se abriu a partir do
// editor (link "Ver" em Configurações → Avançado), volta só pro editor.
function fecharPainelPedidos() {
  pedidosPainelAberto.value = false
  if (props.abrirPedidos) {
    emit('fechar')
    // Admin: a aba "Pedidos" é este mesmo painel — ao fechar, volta pro Painel.
    if (!props.standalone && s.tab === 'pedidos') s.voltar()
  }
}
useVoltarAndroid(pedidosPainelAberto, fecharPainelPedidos)

// Admin: tocar em "Pedidos" no menu quando o Cardápio já estava montado
// (o onMounted só cobre a primeira vez) abre o painel também.
watch(() => s.tab, (aba) => {
  if (!props.standalone && aba === 'pedidos' && !pedidosPainelAberto.value) abrirPainelPedidos()
})

// ── Agendamento e entrega do pedido do balcão ──
// A data aqui é o COMBINADO COM O CLIENTE; a produção é outra coisa (aba Produção).
// Status possíveis:
//   'pendente'  → ainda sem data combinada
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

function iniciarAgendamento(pedido) {
  pedidoAgendando.value = pedido.uuid
  dataAgendamentoEdicao.value = pedido.agendadoPara || hojeISO()
  horaAgendamentoEdicao.value = pedido.horaAgendada || ''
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

// Reabre um pedido marcado como entregue por engano — volta pra "agendado"
// se já tinha data combinada, senão volta pra "pendente".
async function reabrirPedido(pedido) {
  // Já foi produzido (lote ou marcado pronto)? Reabrir devolve para "Pronto", sem mexer na produção.
  const estavaPronto = !!pedido.producaoData || !!pedido.prontoEm
  const novoStatus = estavaPronto ? 'pronto' : (pedido.agendadoPara ? 'agendado' : 'pendente')
  pedido.status = novoStatus // otimista
  pedido.entregueEm = null
  pedido.canceladoEm = null
  await atualizarStatusPedidoCardapio(pedido.uuid, novoStatus, { entregueEm: null, canceladoEm: null })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, novoStatus, pedido)
  sincronizarDepois(true)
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
  s.notify('Pedido atualizado.')
}
function acaoPrincipal(p) {
  if (p.status === 'entregue' || p.status === 'cancelado') return { id: 'reabrir', rotulo: 'Reabrir pedido', icone: 'fas fa-rotate-left' }
  if (p.status === 'pronto') return { id: 'entregar', rotulo: rotuloEntregar(p), icone: 'fas fa-circle-check' }
  if (!p.agendadoPara) return { id: 'agendar', rotulo: 'Combinar data', icone: 'fas fa-calendar-plus' }
  return { id: 'producao', rotulo: 'Ver produção', icone: 'fas fa-industry' }
}
function acoesDoPedido(p) {
  const aberto = p.status !== 'entregue' && p.status !== 'cancelado'
  const item = (id, rotulo, icone, perigo) => ({ id, rotulo, icone, perigo })
  return [
    aberto && item('editar', 'Editar pedido', 'fas fa-pen-to-square'),
    aberto && item('resumo', 'Enviar resumo pra cliente confirmar', 'fab fa-whatsapp'),
    p.status !== 'cancelado' && item('comprovante', 'Enviar comprovante em imagem', 'fas fa-receipt'),
    aberto && p.agendadoPara && item('agendar', 'Alterar data', 'fas fa-calendar'),
    aberto && p.agendadoPara && item('semData', 'Tirar a data', 'fas fa-calendar-xmark'),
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
    editar: () => { editandoPedido.value = true },
    entregar: () => iniciarEntrega(p),
    corrigirEntrega: () => iniciarEntrega(p, true),
    agendar: () => iniciarAgendamento(p),
    semData: () => desmarcarAgendamento(p),
    pronto: () => marcarPronto(p),
    desfazerPronto: () => desfazerPronto(p),
    reabrir: () => reabrirPedido(p),
    cancelar: () => cancelarPedido(p),
    excluir: () => removerPedido(p),
    resumo: () => window.open(linkNotaPedido(p), '_blank', 'noopener'),
    comprovante: () => enviarComprovante(p),
    producao: () => {
      fecharPedidoDetalhe()
      fecharPainelPedidos()
      s.producaoVisao = 'pendentes'
      s.setTab('producao')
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

async function cancelarPedido(pedido) {
  if (temFiadoAberto(pedido)) return
  const fiado = fiadosPorPedido.value[pedido.uuid]
  const recebido = estadoPagamento(pedido, fiado).recebido
  const avisoPronto = pedido.status === 'pronto' ? '\n\nO pedido já está pronto: o produto continua feito e vira sobra (venda avulsa, doação ou perda).' : ''
  const avisoRecebido = recebido > 0 ? `\n\nJá foram recebidos ${R$(recebido)}${fiadoQuitado(fiado) ? ' (fiado quitado — o histórico fica na Caderneta)' : ''}.` : ''
  const ok = await confirmar.ask(`Cancelar o pedido ${pedido.codigo ? `nº ${pedido.codigo}` : ''} de ${nomeDoCliente(pedido) || 'cliente'}? Ele continua no histórico.${avisoPronto}${avisoRecebido}`,
    { title: 'Cancelar pedido', confirmLabel: 'Cancelar pedido', cancelLabel: 'Manter' })
  if (!ok) return
  // Destino do valor recebido: só registro aditivo no pedido, sem mexer no fiado.
  let destino = 'sem_recebimento'
  if (recebido > 0) {
    const devolvido = await confirmar.ask(`O que foi feito com os ${R$(recebido)} já recebidos? Isso fica registrado no pedido cancelado.`,
      { title: 'Destino do valor recebido', confirmLabel: 'Devolvido ao cliente', cancelLabel: 'Ficou retido / crédito' })
    destino = devolvido ? 'devolvido' : 'retido_credito'
  }
  const canceladoEm = new Date().toISOString()
  const cancelamentoDestino = registroDestinoRecebido(pedido, fiado, destino, canceladoEm)
  pedido.status = 'cancelado'
  pedido.canceladoEm = canceladoEm
  pedido.cancelamentoDestino = cancelamentoDestino
  await atualizarStatusPedidoCardapio(pedido.uuid, 'cancelado', { canceladoEm, cancelamentoDestino })
  if (pedido.origem === 'site') atualizarPedidoNoServidor(pedido.uuid, 'cancelado', pedido)
  sincronizarDepois(true)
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
  const abertos = pedidosSalvos.value.filter(pedidoEmAberto)
  const atrasados = abertos.filter(pedidoAtrasado)
  const hoje = abertos.filter(p => (p.status === 'agendado' || p.status === 'pronto') && p.agendadoPara === hj)
  return {
    total: soma(abertos), qtd: abertos.length,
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
  const chave = (p) => ['agendado', 'pronto'].includes(p.status) && p.agendadoPara ? `0${p.agendadoPara || ''}${p.horaAgendada || '00:00'}` : null
  return pedidosSalvos.value.filter(pedidoEmAberto).sort((a, b) => {
    const ka = chave(a), kb = chave(b)
    if (ka && kb) return ka.localeCompare(kb)
    if (ka) return -1
    if (kb) return 1
    return String(b.criadoEm).localeCompare(String(a.criadoEm))
  })
})
const pedidosOrdenados = computed(() => abaPedidos.value === 'historico'
  ? [...pedidosSalvos.value].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))
  : pedidosAbertosOrdenados.value)

const pedidosFiltrados = computed(() => {
  const hist = abaPedidos.value === 'historico'
  const sel = hist ? filtroPedidosHistSel.value : filtroPedidosAbertosSel.value
  const lista = pedidosOrdenados.value.filter(p => {
    if (!casaPedido(p)) return false
    if (sel === 'todos') return true
    if (hist) return sel === 'entregues' ? p.status === 'entregue' : p.status === 'cancelado'
    return sel === 'agendados' ? p.status === 'agendado' : sel === 'prontos' ? p.status === 'pronto' : p.status === 'pendente'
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
  if (p.status === 'cancelado') return ''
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
// "+" da lista: venda de balcão (tela cheia do cardápio), como antes.
function novoPedido() {
  pedidosPainelAberto.value = false
  telaCheiaAberta.value = true
}

const nomePedido = (p) => nomeDoCliente(p) || (p.origem === 'site' ? 'Pedido do site' : 'Venda de balcão')
function rotuloStatusPedido(p) {
  if (pedidoAtrasado(p)) return p.status === 'pronto' ? 'Pronto · atrasado' : 'Atrasado'
  return p.status === 'pronto' ? 'Pronto' : p.status === 'agendado' ? 'Agendado' : p.status === 'entregue' ? 'Entregue' : p.status === 'cancelado' ? 'Cancelado' : 'Sem data'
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
  s.notify?.('Pedidos ligados: saem na mesma entrega, com a taxa cobrada uma vez só.', 'success')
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
function fecharPedidoDetalhe() { pedidoDetalheUuid.value = null; cancelarEdicaoAgendamento(); cancelarEdicaoEntrega() }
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
      const formato = (kitsMontaveis.value || []).find(k => k.id === item.kit?.formatoId)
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
function digitarProduzir(l, campo) {
  const n = Math.floor(Number(campo.value) || 0)
  if (n < l.minimo) s.notify(`Os pedidos precisam de ${l.minimo} de ${l.nome}.`, 'error')
  campo.value = Math.max(l.minimo, n)
  definirProduzir(l, campo.value)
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

// As abas do perfil "ym" usam v-show (montam uma única vez quando o app
// abre), então onMounted() acima só cobre o primeiro carregamento — não toda
// vez que a pessoa toca em "Cardápio" no menu. Esse watch cobre as próximas
// vezes: toda vez que a aba ativa vira "cardapio", reabre a tela cheia (se o
// modo estiver ligado), mesmo que ela tenha sido fechada antes pra editar.
// (No modo standalone da Bete isso não é necessário — lá o componente é
// remontado a cada visita, então o onMounted acima já cobre tudo.)
watch(() => s.tab, (aba) => {
  if (!props.standalone && aba === 'cardapio') {
    if (pediuHoje()) abrirHojeDoPainel()
    else if (config.abrir_tela_cheia_padrao) telaCheiaAberta.value = true
  }
})

// Estado real da categoria, considerando os 3 cenários possíveis:
// 'ativa'   -> todos os itens ligados
// 'parcial' -> pelo menos 1 ligado e pelo menos 1 desligado
// 'oculta'  -> nenhum item ligado (é o único caso em que nada dessa
//              categoria aparece de fato no cardápio publicado)
function grupoEstado(grupo) {
  if (!grupo.itens.length) return 'oculta'
  const ativos = grupo.itens.filter(i => itemCfg(i.uuid).ativo).length
  if (ativos === 0) return 'oculta'
  if (ativos === grupo.itens.length) return 'ativa'
  return 'parcial'
}

function grupoEstadoLabel(grupo) {
  const estado = grupoEstado(grupo)
  if (estado === 'ativa') return 'Categoria ativa'
  if (estado === 'parcial') {
    const ativos = grupo.itens.filter(i => itemCfg(i.uuid).ativo).length
    return `Parcial (${ativos}/${grupo.itens.length})`
  }
  return 'Categoria oculta'
}

// Enquanto houver qualquer item ligado (ativa OU parcial), o botão oculta
// tudo de uma vez. Só quando a categoria já estiver 100% oculta é que o
// botão passa a ligar tudo de novo.
function alternarGrupo(grupo) {
  const estaOculta = grupoEstado(grupo) === 'oculta'
  const ligar = estaOculta
  grupo.itens.forEach(i => { itemCfg(i.uuid).ativo = ligar })
  salvar()
}

// Resolve o nome de um ingrediente (produto ou sub-receita) a partir do id salvo na receita
function resolverNomeIngrediente(ing) {
  if (ing.tipo === 'produto') return s.produtos?.find(p => p.uuid === ing.id)?.nome || null
  if (ing.tipo === 'receita') return s.receitas?.find(rec => rec.uuid === ing.id)?.nome || null
  return null
}

function gerarPromptDescricao(r) {
  const receitaCompleta = s.receitas?.find(rec => rec.uuid === r.uuid)
  const ingredientes = (receitaCompleta?.ingredientes || [])
    .map(ing => {
      const nome = resolverNomeIngrediente(ing)
      if (!nome) return null
      if (ing.papel === 'recheio') return `${nome} (recheio)`
      if (ing.papel === 'casca') return `${nome} (casca/base)`
      return nome
    })
    .filter(Boolean)
  const partes = [
    'Você é redator de um cardápio de confeitaria. Crie uma descrição comercial curta, natural e convidativa para o produto informado.',
    '',
    'Regras obrigatórias:',
    '- Máximo de 140 caracteres, duas frases curtas.',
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
    `Produto: ${r.nome || '[NOME]'}`,
    `Sabores e ingredientes cadastrados: ${ingredientes.length ? ingredientes.join(', ') : '[INGREDIENTES]'}`,
  ]
  return partes.join('\n')
}

async function copiarPromptDescricao(r) {
  const prompt = gerarPromptDescricao(r)
  try {
    await navigator.clipboard.writeText(prompt)
    s.notify?.('Prompt copiado! Cole numa IA (ChatGPT, Gemini...) e traga a resposta pra cá.')
  } catch {
    window.prompt('Copie o prompt abaixo e cole numa IA:', prompt)
  }
}

// ── Copiar de outro item (descrição/emoji/foto) ──────────────────────────
// Cada item do cardápio é um "adereço" preso a UMA receita, num cardápio só
// (ver comentário no topo de useCardapio.js) — então nada é compartilhado
// automaticamente entre "Festa" e "Dia a dia", nem entre receitas "irmãs"
// (ex: uma trufa normal e a mesma trufa em versão Festa de 19g, que são
// receitas separadas porque o peso muda o rendimento). Isso é intencional
// (cada canal pode ter um texto de venda diferente), mas pra quando o
// conteúdo É o mesmo, este picker busca nos itens preenchidos dos DOIS
// cardápios (não só no que está aberto) e copia só os campos marcados.
const copiarDeAberto = ref(null) // receita (r) sendo editada agora, ou null
const copiarBusca = ref('')
const copiarCampos = reactive({ descricao: true, emoji: true, foto: true })
const outroCardapioConfigCache = ref(null)

async function abrirCopiarDeOutroItem(r) {
  copiarDeAberto.value = r
  copiarBusca.value = ''
  const outroId = CARDAPIOS.find(c => c.id !== cardapioAtivo.value)?.id
  outroCardapioConfigCache.value = outroId ? await carregarConfigCardapio(outroId) : null
}
function fecharCopiarDeOutroItem() {
  copiarDeAberto.value = null
}

const candidatosCopia = computed(() => {
  if (!copiarDeAberto.value) return []
  const outroObj = CARDAPIOS.find(c => c.id !== cardapioAtivo.value)
  const fontes = [
    { id: cardapioAtivo.value, label: cardapioAtivoObj.value?.label || '', itens: config.itens },
    { id: outroObj?.id, label: outroObj?.label || '', itens: outroCardapioConfigCache.value?.itens || {} },
  ]
  const buscaNorm = normalizar(copiarBusca.value)
  const lista = []
  for (const receita of (s.receitas || [])) {
    for (const fonte of fontes) {
      const cfg = fonte.itens?.[receita.uuid]
      if (!cfg || !(cfg.descricao || cfg.foto)) continue
      // Não lista a própria origem — copiar o item pra ele mesmo não faz sentido
      if (fonte.id === cardapioAtivo.value && receita.uuid === copiarDeAberto.value.uuid) continue
      if (buscaNorm && !normalizar(receita.nome).includes(buscaNorm)) continue
      lista.push({
        uuid: receita.uuid,
        origemId: fonte.id,
        origemLabel: fonte.label,
        mesmoItem: receita.uuid === copiarDeAberto.value.uuid,
        nome: receita.nome,
        descricao: cfg.descricao || '',
        descricaoOrigemDigital: cfg.descricao_origem_digital || (String(cfg.descricao || '').trim() ? 'cardapio' : 'receita'),
        descricaoOrigemPdf: cfg.descricao_origem_pdf || (String(cfg.descricao || '').trim() ? 'cardapio' : 'receita'),
        emoji: cfg.emoji || '',
        foto: cfg.foto || null,
      })
    }
  }
  // Mesma receita no outro cardápio primeiro (o caso mais comum — o mesmo
  // doce vendido nos dois canais), depois o resto em ordem alfabética.
  lista.sort((a, b) => {
    if (a.mesmoItem !== b.mesmoItem) return a.mesmoItem ? -1 : 1
    return a.nome.localeCompare(b.nome, 'pt-BR')
  })
  return lista
})

function aplicarCopiaDeOutroItem(c) {
  const alvo = itemCfg(copiarDeAberto.value.uuid)
  if (copiarCampos.descricao) {
    alvo.descricao = c.descricao
    alvo.descricao_origem_digital = c.descricaoOrigemDigital
    alvo.descricao_origem_pdf = c.descricaoOrigemPdf
  }
  if (copiarCampos.emoji && c.emoji) alvo.emoji = c.emoji
  if (copiarCampos.foto) alvo.foto = c.foto
  salvar()
  s.notify?.(`Copiado de "${c.nome}".`)
  fecharCopiarDeOutroItem()
}

function itemCfg(uuid) {
  if (!config.itens[uuid]) config.itens[uuid] = ITEM_DEFAULT()
  return config.itens[uuid]
}

function origemDescricao(uuid, formato) {
  const cfg = itemCfg(uuid)
  const campo = formato === 'pdf' ? 'descricao_origem_pdf' : 'descricao_origem_digital'
  return cfg[campo] || (String(cfg.descricao || '').trim() ? 'cardapio' : 'receita')
}

function alterarOrigemDescricao(uuid, formato, origem) {
  const cfg = itemCfg(uuid)
  const campo = formato === 'pdf' ? 'descricao_origem_pdf' : 'descricao_origem_digital'
  cfg[campo] = origem
  salvar()
}

// Edição do item em modal: `expandido` guarda o uuid do item aberto (null = fechado)
const editandoItem = ref(false)
function abrirItem(uuid) { editandoItem.value = false; expandido.value = uuid }
const itemAberto = computed(() => {
  if (!expandido.value) return null
  for (const g of todosGrupos.value) {
    const r = g.itens.find(i => i.uuid === expandido.value)
    if (r) return r
  }
  return null
})
async function fecharItem() {
  expandido.value = null
  copiarDeAberto.value = null
  modalHistoricoPreco.value = null
  try { await flushSalvar() } catch { /* o status "Não salvou" já é mostrado por salvar() */ }
}

// Origem da descrição: 'receita' ou 'cardapio' quando Digital e PDF concordam; 'misto' quando diferem
function origemUnica(uuid) {
  const d = origemDescricao(uuid, 'digital'), f = origemDescricao(uuid, 'pdf')
  return d === f ? d : 'misto'
}
function definirOrigemDescricao(uuid, origem) {
  const cfg = itemCfg(uuid)
  cfg.descricao_origem_digital = origem
  cfg.descricao_origem_pdf = origem
  salvar()
}

function fotoItem(r) {
  // r.foto já é a efetiva: deste cardápio, herdada do outro, ou da receita
  return r.foto || null
}

function precoExibido(r) {
  // O preço mostrado no Cardápio é sempre o preco_sugerido atual da receita
  // (fonte única de verdade) — se estiver digitando neste item agora, mostra
  // o rascunho local em vez do valor salvo, pra não "brigar" com o que a
  // pessoa está digitando.
  if (precoDraft[r.uuid] !== undefined) return precoDraft[r.uuid]
  return Number(r.preco || 0)
}

// Preço do Cardápio e preço da Receita são a MESMA coisa (não duas cópias
// que precisam ficar sincronizadas): editar aqui grava direto no
// preco_sugerido da receita, e editar na tela de Receitas aparece aqui na
// hora, porque os itens do cardápio são computados a partir de s.receitas.
// Fica um rascunho local (precoDraft) enquanto a pessoa digita, e só quando
// ela termina (sai do campo) é que o valor é de fato salvo — evita registrar
// um preço "pela metade" (ex: só o primeiro dígito digitado) no histórico.
const precoDraft = reactive({})

function digitarPreco(r, valor) {
  precoDraft[r.uuid] = valor === '' ? 0 : parseMoney(valor)
}

async function confirmarPreco(r) {
  const preco = precoDraft[r.uuid]
  delete precoDraft[r.uuid]
  if (preco == null || preco <= 0 || preco === Number(r.preco || 0)) return
  // 19g do Dia a dia: o preço é DESTE cardápio (varejo) — não mexe na receita nem no preço da Festa
  if (r.precoPropio) { itemCfg(r.uuid).preco_cardapio = preco; salvar(); return }
  await s.sincronizarPrecoReceita(r.uuid, preco, `cardapio:${cardapioAtivo.value}`)
  // Garante que não sobra um preco_exibido "congelado": o cardápio passa a
  // sempre refletir o preco_sugerido da receita, então uma alteração futura
  // feita direto na receita aparece aqui automaticamente também.
  if (itemCfg(r.uuid).preco_exibido != null) {
    itemCfg(r.uuid).preco_exibido = null
    salvar()
  }
}

// 19g no Dia a dia: compara o preço de varejo com o da Festa e com o custo, pra nunca confundir nem dar prejuízo
function avisoPreco19g(r) {
  if (!r?.precoPropio) return null
  const preco = precoExibido(r)
  const receita = s.receitas.find(x => x.uuid === r.uuid)
  const custo = receita ? s.getLucroInfo(receita).custoUnit : 0
  let alerta = ''
  if (preco <= 0) alerta = 'Defina o preço de varejo: sem ele este item não aparece no cardápio Dia a dia.'
  else if (custo > 0 && preco < custo) alerta = 'Abaixo do custo: você teria prejuízo em cada unidade.'
  else if (r.precoFesta > 0 && preco <= r.precoFesta) alerta = 'Igual ou menor que o preço da Festa: o varejo deve ser maior que o preço de quem compra em quantidade.'
  return { festa: r.precoFesta, custo, margem: preco > 0 && custo > 0 ? ((preco - custo) / preco) * 100 : null, alerta }
}

const precoCategoriaValor = ref('')

async function aplicarPrecoCategoria(grupo) {
  const preco = parseMoney(precoCategoriaValor.value)
  if (!preco || preco <= 0) {
    s.notify?.('Digite um preço válido antes de aplicar.')
    return
  }
  await Promise.all(grupo.itens.filter(item => !item.precoPropio).map(item => s.sincronizarPrecoReceita(item.uuid, preco, `cardapio:${cardapioAtivo.value}`)))
  let mudouConfig = false
  for (const item of grupo.itens) {
    if (item.precoPropio) { itemCfg(item.uuid).preco_cardapio = preco; mudouConfig = true }
  }
  for (const item of grupo.itens) {
    if (itemCfg(item.uuid).preco_exibido != null) {
      itemCfg(item.uuid).preco_exibido = null
      mudouConfig = true
    }
  }
  if (mudouConfig) salvar()
  s.notify?.(`Preço atualizado em ${grupo.itens.length} ${grupo.itens.length === 1 ? 'item' : 'itens'} de "${grupo.categoria}". Pode ajustar algum item específico depois, se precisar.`)
  fecharOpcoesGrupo()
  precoCategoriaValor.value = ''
}

// ── Histórico de Preços (venda) ──
const modalHistoricoPreco = ref(null)
const historicoPrecoVenda = ref([])
const loadingHistoricoPreco = ref(false)
const maxHistoricoPreco = computed(() => Math.max(...historicoPrecoVenda.value.map(h => h.preco), 0.01))
const variacaoHistoricoPreco = computed(() => {
  if (historicoPrecoVenda.value.length < 2) return 0
  const p = historicoPrecoVenda.value[0].preco
  const u = historicoPrecoVenda.value[historicoPrecoVenda.value.length - 1].preco
  return p ? ((u - p) / p) * 100 : 0
})

async function abrirHistoricoPreco(r) {
  modalHistoricoPreco.value = r
  loadingHistoricoPreco.value = true
  try {
    historicoPrecoVenda.value = await s.historicoPrecoVenda(r.uuid)
  } finally {
    loadingHistoricoPreco.value = false
  }
}

// ── Sincronização com o Drive ────────────────────────────────────────────
// O cardápio grava direto no banco local (db.js), sem passar pela store —
// então a store nunca ficava sabendo que havia alteração pendente e o app
// não enviava nada ao Drive (e o próximo sync só baixava). Depois de cada
// gravação avisamos a store (agendarSync marca "pendente") e disparamos o
// envio: com pequena espera nas edições em sequência (digitação), e na hora
// nas ações pontuais (pedido, sair da tela).
let syncTimer = null
function sincronizarDepois(imediato = false) {
  s.agendarSync?.()
  clearTimeout(syncTimer)
  if (imediato) {
    syncTimer = null
    s.syncImediato?.()
    return
  }
  syncTimer = setTimeout(() => { syncTimer = null; s.syncImediato?.() }, 3000)
}
onUnmounted(() => {
  if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; s.syncImediato?.() }
})

let salvando = null

// Feedback discreto de salvamento (aparece no topo do painel do item)
const alteracoesPendentes = ref(false) // mexeu em algo desde a última publicação
const statusSalvo = ref('') // '' | 'salvando' | 'salvo' | 'erro'
let _timerStatus = null
function salvar() {
  clearTimeout(salvando)
  const idAlvo = cardapioAtivo.value
  const configCopia = JSON.parse(JSON.stringify(config))
  clearTimeout(_timerStatus)
  statusSalvo.value = 'salvando'
  salvando = setTimeout(async () => {
    salvando = null
    try {
      await salvarConfigCardapio(idAlvo, configCopia)
      sincronizarDepois()
      statusSalvo.value = 'salvo'
      alteracoesPendentes.value = true
      _timerStatus = setTimeout(() => { statusSalvo.value = '' }, 2200)
    } catch (err) {
      statusSalvo.value = 'erro'
      s.notify?.(err?.message || 'Não foi possível salvar. Tente de novo.')
    }
  }, 250)
}

async function flushSalvar() {
  const haviaEdicaoPendente = salvando !== null
  clearTimeout(salvando)
  salvando = null
  const idAlvo = cardapioAtivo.value
  const configCopia = JSON.parse(JSON.stringify(config))
  await salvarConfigCardapio(idAlvo, configCopia)
  if (haviaEdicaoPendente || syncTimer) sincronizarDepois(true)
}

async function carregarCardapioAtivo() {
  configOutro.value = await carregarConfigOutroCardapio(cardapioAtivo.value).catch(() => null)
  const carregado = await carregarConfigCardapio(cardapioAtivo.value)
  Object.assign(config, carregado)
  // Migração: preços salvos como "override" (preco_exibido) num cardápio
  // antigo ficam presos naquele valor mesmo se a receita mudar depois. A
  // partir de agora o preço é um só (o da receita): joga o último valor que
  // estava salvo como override pra dentro da receita (se ainda não estiver
  // lá) e limpa o override, pra passar a herdar sempre o preco_sugerido atual.
  let mudou = false
  for (const uuid of Object.keys(config.itens || {})) {
    const override = config.itens[uuid].preco_exibido
    if (override == null) continue
    const receita = s.receitas.find(r => r.uuid === uuid)
    if (receita && Number(receita.preco_sugerido || 0) !== Number(override)) {
      await s.sincronizarPrecoReceita(uuid, override, `cardapio:${cardapioAtivo.value}`)
    }
    config.itens[uuid].preco_exibido = null
    mudou = true
  }
  if (mudou) salvar()
}

// Recarrega a configuração da Festa (usada pelos kits) ao trocar de aba ou abrir kits/balcão.
async function carregarConfigFesta() {
  configFesta.value = await carregarConfigCardapio('festa')
}

async function trocarCardapio(id) {
  if (id === cardapioAtivo.value) return
  flushSalvar() // garante que nenhuma edição recente do cardápio anterior se perca
  cardapioAtivo.value = id
  expandido.value = null
  await carregarCardapioAtivo()
}

// ── Swipe pra trocar de cardápio ──
// Substitui o antigo seletor fixo no cabeçalho: arrastar o dedo pra
// esquerda/direita em qualquer lugar do conteúdo troca entre "Dia a dia" e
// "Festa", como aba de app. Só dispara com um gesto claramente horizontal
// (maior que o deslocamento vertical) e acima de um mínimo de distância,
// pra não atrapalhar o scroll normal da lista nem toques em botões.
const SWIPE_MIN_DIST = 55
let swipeStartX = 0
let swipeStartY = 0
function onSwipeStart(e) {
  const t = e.touches[0]
  swipeStartX = t.clientX
  swipeStartY = t.clientY
}
function onSwipeEnd(e) {
  const t = e.changedTouches[0]
  const dx = t.clientX - swipeStartX
  const dy = t.clientY - swipeStartY
  if (Math.abs(dx) < SWIPE_MIN_DIST || Math.abs(dx) < Math.abs(dy) * 1.4) return
  const proximoIndex = cardapioAtivoIndex.value + (dx < 0 ? 1 : -1)
  const alvo = CARDAPIOS[proximoIndex]
  if (alvo) trocarCardapio(alvo.id)
}

async function definirAbaPadrao(id) {
  if (id === abaPadrao.value) return
  abaPadrao.value = id
  await salvarAbaPadraoCardapio(id)
  sincronizarDepois()
}

function categoriaMinimo(nomeCategoria) {
  return config.categorias_min?.[nomeCategoria] || null
}
function categoriaTemMinimo(nomeCategoria) {
  const m = categoriaMinimo(nomeCategoria)
  return !!(m && (m.valor > 0 || m.unidades > 0))
}
function categoriaMinimoLabel(nomeCategoria) {
  const m = categoriaMinimo(nomeCategoria)
  if (!m) return ''
  const partes = []
  if (m.valor > 0) partes.push(R$(m.valor))
  if (m.unidades > 0) partes.push(`${m.unidades} un.`)
  return partes.join(' · ')
}
function definirCategoriaMinimo(nomeCategoria, campo, valorBruto) {
  if (!config.categorias_min) config.categorias_min = {}
  const atual = config.categorias_min[nomeCategoria] || { valor: 0, unidades: 0 }
  const novoValor = Math.max(0, Number(valorBruto) || 0)
  const atualizado = { ...atual, [campo]: novoValor }
  if (atualizado.valor > 0 || atualizado.unidades > 0) config.categorias_min[nomeCategoria] = atualizado
  else delete config.categorias_min[nomeCategoria]
  salvar()
}
function removerCategoriaMinimo(nomeCategoria) {
  if (!config.categorias_min) return
  delete config.categorias_min[nomeCategoria]
  salvar()
}

// Imagem escolhida pra categoria, ou (na falta) a foto do primeiro sabor que tiver.
function imagemDaCategoria(grupo) {
  if (!grupo) return ''
  return config.categorias_img?.[grupo.categoria]
    || grupo.itens.map(fotoItem).find(Boolean)
    || ''
}
async function onImagemCategoria(grupo, evento) {
  const arquivo = evento.target.files?.[0]
  evento.target.value = ''
  if (!arquivo) return
  try {
    const dataUrl = await redimensionarImagem(arquivo, { maxLado: 900, qualidade: 0.78 })
    if (!config.categorias_img) config.categorias_img = {}
    config.categorias_img[grupo.categoria] = dataUrl
    salvar()
  } catch (err) {
    s.notify?.(err.message || 'Não foi possível processar a imagem.')
  }
}
function removerImagemCategoria(grupo) {
  if (!config.categorias_img) return
  delete config.categorias_img[grupo.categoria]
  salvar()
}

async function onFotoSelecionada(r, evento) {
  const arquivo = evento.target.files?.[0]
  evento.target.value = ''
  if (!arquivo) return
  try {
    const dataUrl = await redimensionarImagem(arquivo, { maxLado: 560, quadrado: true })
    itemCfg(r.uuid).foto = dataUrl
    salvar()
  } catch (err) {
    s.notify?.(err.message || 'Não foi possível processar a imagem.')
  }
}

const ordemCategorias = ['Trufa', CATEGORIA_19G_DIAADIA, 'Cone', 'Barra', 'Bolo', 'Brownie']

function ordenarGruposCardapio(grupos) {
  return [...grupos].sort((a, b) => {
    const indiceA = ordemCategorias.indexOf(a.categoria)
    const indiceB = ordemCategorias.indexOf(b.categoria)
    const posicaoA = indiceA === -1 ? ordemCategorias.length : indiceA
    const posicaoB = indiceB === -1 ? ordemCategorias.length : indiceB
    return posicaoA - posicaoB || a.categoria.localeCompare(b.categoria, 'pt-BR')
  })
}

// Todas as receitas (inclui inativas) — pra edição
// Peso por unidade de cada receita (g) — só aparece no cardápio se "Mostrar peso" estiver ligado
const pesoDe = (r) => pesoUnitarioDaReceita(r, s.getPesoTotal)
// A categoria "Festa" (trufas de festa) é exclusiva do cardápio Festa: no Dia a dia ela não aparece
// na lista de edição, nem no link, PDF ou tela cheia — mesmo que algum item dela esteja ativo.
const CATEGORIA_SO_FESTA = 'Festa'
// "Presentes" (caixas fixas) aparece em todos os cardápios e pode ser ocultado item a item.
// Ele só fica fora das opções de sabor dos kits (um presente não entra dentro de outro).
// No Dia a dia a 'Festa' já vira 'Trufas 19g' (preço próprio) em montarItensCardapio.
const todosGrupos = computed(() => ordenarGruposCardapio(agruparPorCategoria(montarItensCardapio(s.receitas, config, { apenasAtivos: false, pesoDe, cardapioId: cardapioAtivo.value, configOutro: configOutro.value }))))
// Só as ativas — pra gerar o cardápio de verdade (PDF/tela/imagem)
const custoDe = (r) => s.getCustoTotal(r) / (r.rendimento || 1)
const todosItensAtivos = computed(() => montarItensCardapio(s.receitas, config, { apenasAtivos: true, pesoDe, custoDe, cardapioId: cardapioAtivo.value, configOutro: configOutro.value }))
// Kits montáveis aceitam as trufas de festa (19g) em qualquer aba. No Dia a dia elas não
// entram no cardápio, então vêm direto da configuração do cardápio Festa (ativas lá).
const configFesta = ref(null)
// Outro cardápio, só pra herança de exibição (descrição/foto/nome vazios aqui
// herdam de lá; preço nunca). Recarregado junto com o cardápio aberto.
const configOutro = ref(null)
const outroCardapioLabel = computed(() => CARDAPIOS.find(c => c.id !== cardapioAtivo.value)?.label || 'outro cardápio')
const configEfetiva = computed(() => configExibicaoComHeranca(config, configOutro.value))
const herdado = (r, campo) => !!r?.herdados?.includes(campo)
watch([cardapioAtivo, kitsModalAberto, telaCheiaAberta], carregarConfigFesta, { immediate: true })
const itensParaKits = computed(() => {
  const daAba = todosItensAtivos.value.filter(i => i.categoria !== CATEGORIA_SO_FESTA && i.categoria !== CATEGORIA_19G_DIAADIA && normalizar(i.categoria) !== 'presentes')
  const cfg = cardapioAtivo.value === 'festa' ? config : configFesta.value
  const deFesta = !cfg ? [] : montarItensCardapio(s.receitas, cfg, { apenasAtivos: true, pesoDe, cardapioId: 'festa', configOutro: cardapioAtivo.value === 'festa' ? configOutro.value : config })
    .filter(i => i.categoria === CATEGORIA_SO_FESTA)
    .map(i => (i.peso > 0 ? { ...i, nome: `${i.nome} (${i.peso}g)` } : i))
  return [...daAba, ...deFesta]
})
const itensSemPeso = computed(() => todosItensAtivos.value.filter(i => !(i.peso > 0)))
// Cadastro incompleto do cardápio aberto: descrição editorial (só "Trufa • 19g" não conta) e foto.
const itensSemDescricao = computed(() => todosItensAtivos.value.filter(i => !i.descricao || i.descricao === i.descricaoTipo))
const itensSemFoto = computed(() => todosItensAtivos.value.filter(i => !i.foto))
const gruposAtivos = computed(() => ordenarGruposCardapio(agruparPorCategoria(todosItensAtivos.value)))

const gruposFiltrados = computed(() => {
  const termo = normalizar(busca.value)
  if (!termo) return todosGrupos.value
  return todosGrupos.value
    .map(g => ({ categoria: g.categoria, itens: g.itens.filter(i => normalizar(i.nome).includes(termo)) }))
    .filter(g => g.itens.length)
})

function mover(r, direcao) {
  const grupo = todosGrupos.value.find(g => g.itens.some(i => i.uuid === r.uuid))
  if (!grupo) return
  const idx = grupo.itens.findIndex(i => i.uuid === r.uuid)
  const alvoIdx = idx + direcao
  if (alvoIdx < 0 || alvoIdx >= grupo.itens.length) return
  const itens = [...grupo.itens]
  const [itemMovido] = itens.splice(idx, 1)
  itens.splice(alvoIdx, 0, itemMovido)
  salvarOrdemGrupo(itens)
}

function podeMover(r, direcao) {
  const grupo = todosGrupos.value.find(g => g.itens.some(i => i.uuid === r.uuid))
  if (!grupo) return false
  const idx = grupo.itens.findIndex(i => i.uuid === r.uuid)
  return idx + direcao >= 0 && idx + direcao < grupo.itens.length
}

function ordenarPorPreco(grupo) {
  const grupoCompleto = todosGrupos.value.find(g => g.categoria === grupo.categoria)
  if (!grupoCompleto) return
  const itens = [...grupoCompleto.itens].sort((a, b) =>
    precoExibido(a) - precoExibido(b) || a.nome.localeCompare(b.nome, 'pt-BR')
  )
  salvarOrdemGrupo(itens)
}

function salvarOrdemGrupo(itens) {
  itens.forEach((item, index) => {
    itemCfg(item.uuid).ordem = index
  })
  salvar()
}

// Tela cheia agora é a MESMA experiência interativa que é enviada pro
// cliente (mesmo visual, monta pedido tocando em +/−) — só que em "modo
// balcão": o botão final não tenta abrir o WhatsApp (não faz sentido
// quando é você segurando o celular), em vez disso pede nome/telefone do
// cliente e salva o pedido pra consultar depois em "Pedidos do balcão".
const htmlBalcao = computed(() => {
  try {
    const empresaComNumero = { ...s.company, whatsapp_pedidos: numeroEfetivoPedido.value }
    return gerarHtmlPedidoInterativo({
      config: configEfetiva.value, grupos: gruposAtivos.value, empresa: empresaComNumero,
      modoBalcao: true, cardapioId: cardapioAtivo.value, kits: kitsMontaveis.value, itensKits: itensParaKits.value, capaKits: capaKits.value,
    })
  } catch (err) {
    console.warn('Falha ao montar a tela cheia do cardápio:', err)
    return `<!doctype html><html><body style="display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;background:#fbf5f3;color:#5f2d2f;text-align:center;padding:24px;box-sizing:border-box;">
      <div>
        <p style="font-size:16px;margin-bottom:12px;">Não deu pra carregar o cardápio agora.</p>
        <button onclick="parent.postMessage('cardapio-recarregar','*')" style="font-size:15px;padding:10px 18px;border-radius:999px;border:none;background:#5f2d2f;color:#fff;">Tentar de novo</button>
      </div>
    </body></html>`
  }
})

function slugNome() {
  if (config.nome_cardapio) return config.nome_cardapio.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  const base = s.company.nome || 'cardapio'
  const sufixo = CARDAPIOS.find(c => c.id === cardapioAtivo.value)?.label || cardapioAtivo.value
  return `${base}-${sufixo}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

const gerandoPdf = ref(false)
const saidaGerando = ref(null) // 'direta' | 'pdf' — qual botão está trabalhando agora
// "Imprimir" (diálogo de impressão do celular) e "PDF" (Compartilhar) usam a mesma calibração de
// Ajustes → Ajuste de impressão que as etiquetas, cada um com o ajuste do seu caminho.
const folhaImprimirAberta = ref(false)
useVoltarAndroid(folhaImprimirAberta, () => { folhaImprimirAberta.value = false })
async function imprimirFolha(saida) {
  folhaImprimirAberta.value = false
  if (saida === 'md') {
    await exportarCardapioMarkdown()
    return
  }
  await gerarFolhaCardapio(saida)
}

async function exportarCardapioMarkdown() {
  if (!todosItensAtivos.value.length) { s.notify?.('Ative pelo menos uma receita antes de gerar o cardápio.'); return }
  gerandoPdf.value = true
  try {
    const conteudo = montarMarkdownCardapio({
      config: configEfetiva.value, grupos: gruposAtivos.value, empresa: s.company,
      linkOnline: urlLinkAtual.value || LINK_PEDIDO_PADRAO,
    })
    const blob = new Blob([conteudo], { type: 'text/markdown;charset=utf-8' })
    const resultado = await compartilharArquivo(blob, {
      nomeArquivo: `${slugNome()}-impresso.md`,
      tipo: 'text/markdown',
      titulo: `Cardápio ${config.nome_cardapio || s.company.nome || ''}`.trim(),
      texto: 'Cardápio em Markdown',
    })
    if (resultado === 'baixado') s.notify?.('Arquivo Markdown baixado.')
  } catch (err) {
    s.notify?.(err.message || 'Não foi possível gerar o cardápio em Markdown.')
  } finally {
    gerandoPdf.value = false
  }
}

async function gerarFolhaCardapio(saida) {
  if (!todosItensAtivos.value.length) { s.notify?.('Ative pelo menos uma receita antes de gerar o cardápio.'); return }
  gerandoPdf.value = true
  saidaGerando.value = saida
  try {
    await carregarPrefsEtiquetas()
    const r = await gerarPdfCardapioCompacto({
      config: configEfetiva.value, grupos: gruposAtivos.value, empresa: s.company, linkOnline: urlLinkAtual.value || LINK_PEDIDO_PADRAO,
      saida, cal: lerCalibracao(saida),
    })
    if (r && r.cabeu === false) s.notify?.('O cardápio é grande para uma folha: parte do texto pode ter ficado cortada. Desative alguns itens e gere de novo.')
  } catch (err) {
    s.notify?.(err.message || 'Não foi possível gerar a folha do cardápio.')
  } finally {
    gerandoPdf.value = false
    saidaGerando.value = null
  }
}


async function compartilharLinkCardapio(url, { title, text } = {}) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return 'compartilhado'
    } catch {
      // Continua para fallback
    }
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(url)
      return 'copiado'
    } catch {
      // Continua para fallback
    }
  }

  return 'falha'
}

async function enviarAoCliente() {
  compartilharAberto.value = false
  await gerarCardapioInterativo()
}

// Abre a página que o cliente vê, em outra aba (não tira o balcão da tela cheia)
function abrirCardapioOnline() {
  compartilharAberto.value = false
  const url = urlLinkAtual.value || LINK_PEDIDO_PADRAO
  window.open(url, '_blank', 'noopener')
}

// ── "O que tenho hoje": marca de uma vez o que vai para o cardápio do Dia a dia ──
function alternarHoje(uuid) {
  const c = itemCfg(uuid)
  c.ativo = !c.ativo
  salvar()
}
function desmarcarTudoHoje() {
  todosGrupos.value.forEach(g => g.itens.forEach(i => { itemCfg(i.uuid).ativo = false }))
  salvar()
}
async function publicarHoje() {
  await publicarAlteracoes()
  await fecharHoje()
}
// Veio do cartão do painel: abre a tela e, ao fechar, volta pra lá
let hojeVeioDoPainel = false
function pediuHoje() {
  if (props.standalone) return props.abrirHoje
  try {
    const sim = sessionStorage.getItem('cb_admin_abrir_hoje') === '1'
    sessionStorage.removeItem('cb_admin_abrir_hoje')
    return sim
  } catch { return false }
}
async function abrirHojeDoPainel() {
  hojeVeioDoPainel = true
  if (cardapioAtivo.value !== 'diaadia') await trocarCardapio('diaadia')
  telaCheiaAberta.value = false
  hojeAberto.value = true
}
async function fecharHoje() {
  try { await flushSalvar() } catch { /* o aviso já aparece em salvar() */ }
  hojeAberto.value = false
  if (!hojeVeioDoPainel) return
  hojeVeioDoPainel = false
  if (props.standalone) emit('fechar')
  else s.setTab('painel')
}
useVoltarAndroid(hojeAberto, fecharHoje)

// Botão flutuante: grava o que ainda está pendente na tela e publica Festa + Dia a dia
async function publicarAlteracoes() {
  try { await flushSalvar() } catch { /* o aviso de erro já aparece em salvar() */ }
  await publicarLinkCardapioInterativo()
}

async function atualizarLinkDaFolha() {
  await publicarLinkCardapioInterativo()
  compartilharAberto.value = false
}

// Ponte do botão "Publicar" de outras telas (Receitas): o App monta esta
// tela escondida ao receber a solicitação; aqui a gente publica de verdade
// e conclui — sem isto o botão ficava em "Publicando…" para sempre.
watch(() => s.solicitacaoPublicacaoCardapio, async (solicitacao) => {
  if (!solicitacao || !s.publicacaoCardapioEmAndamento) return
  try {
    await publicarAlteracoes()
  } finally {
    s.concluirPublicacaoCardapio()
  }
}, { immediate: true })


/**
 * Monta o que precisa ser publicado de um cardápio (Festa ou Dia a dia). O que está aberto na
 * tela usa a configuração em edição; o outro é lido do banco — assim dá pra publicar os dois
 * de uma vez, sem precisar trocar de aba.
 */
async function dadosParaPublicar(id) {
  const cfg = id === cardapioAtivo.value ? config : await carregarConfigCardapio(id)
  const cfgOutro = await carregarConfigOutroCardapio(id).catch(() => null)
  const itens = montarItensCardapio(s.receitas, cfg, { apenasAtivos: true, pesoDe, custoDe, cardapioId: id, configOutro: cfgOutro })
  // Item ativo sem preço NÃO é publicado (P10) — e quem publica é avisado.
  const semPreco = montarItensCardapio(s.receitas, cfg, { apenasAtivos: false, cardapioId: id, configOutro: cfgOutro })
    .filter(i => i.ativo && !(Number(i.preco) > 0))
    .map(i => i.nome)
  return { id, config: configExibicaoComHeranca(cfg, cfgOutro), itens, grupos: ordenarGruposCardapio(agruparPorCategoria(itens)), semPreco }
}

/**
 * Publica UM cardápio. Com o servidor ligado (token em Ajustes), publica SÓ nele: a versão do
 * servidor tem prioridade sobre o arquivo do GitHub, então publicar nos dois não adiantaria.
 * Sem token, publica pelo GitHub exatamente como sempre foi.
 */
async function publicarUmCardapio({ dados, cfgPub, usarServidor, empresaComNumero }) {
  const caminho = `public/pedido-${dados.id}.html`
  empresaComNumero = { ...empresaComNumero, logo: await logoLeve(empresaComNumero.logo) }
  if (usarServidor) {
    const htmlServidor = gerarHtmlPedidoInterativo({
      config: dados.config, grupos: dados.grupos, empresa: empresaComNumero, cardapioId: dados.id, apiPedido: dados.config.pedido_direto_whatsapp ? '' : '/api/pedido', assetsExternos: true,
    })
    // Imagens vão pro R2 e a página referencia a URL (cache eterno no cliente);
    // o que não subir fica em base64 e o caberNoServidor reduz se precisar.
    const htmlComFotosNoR2 = await externalizarImagensCardapio(htmlServidor)
    await publicarCardapioD1({
      id: dados.id, html: await caberNoServidor(htmlComFotosNoR2), config: dados.config, grupos: dados.grupos,
      pix: dadosPixDoCardapio({ config: dados.config, empresa: empresaComNumero }),
    })
    return { url: urlPublicaFinal({ ...cfgPub, caminho }).replace(/\.html$/, '') }
  }
  const html = gerarHtmlPedidoInterativo({ config: dados.config, grupos: dados.grupos, empresa: empresaComNumero, cardapioId: dados.id, assetsExternos: true })
  return publicarArquivoGitHub(html, { caminho })
}

/**
 * Publica Festa E Dia a dia juntos. O link que o cliente recebe é um só (/pedido, onde ele escolhe
 * entre os dois), então publicar só o da aba aberta deixava o outro desatualizado — e o contador de
 * espera ainda travava a segunda publicação. Aqui é uma ação só, em sequência (dois commits no
 * GitHub ao mesmo tempo brigariam entre si).
 * Cardápio sem nenhum item ativo é pulado (publicar vazio apagaria o que já está no ar).
 * Retorna { publicados, vazios } (nomes), ou null se não havia nada pra publicar.
 */
async function publicarTodosCardapios({ cfgPub, usarServidor, empresaComNumero }) {
  await flushSalvar() // grava a edição recente do cardápio aberto antes de publicar
  const todos = []
  for (const c of CARDAPIOS) todos.push({ c, dados: await dadosParaPublicar(c.id) })
  const prontos = todos.filter(x => x.dados.itens.length)
  const vazios = todos.filter(x => !x.dados.itens.length).map(x => x.c.label)
  if (!prontos.length) {
    s.notify?.('Ative pelo menos uma receita antes de gerar o cardápio.')
    return null
  }
  const semPreco = [...new Set(prontos.flatMap(x => x.dados.semPreco || []))]
  if (semPreco.length) {
    s.notify?.(`Sem preço e fora do cardápio publicado: ${semPreco.slice(0, 4).join(', ')}${semPreco.length > 4 ? ` e mais ${semPreco.length - 4}` : ''}. Defina o preço para publicar.`, 'warning')
  }
  const publicados = []
  for (const { c, dados } of prontos) {
    try {
      await publicarUmCardapio({ dados, cfgPub, usarServidor, empresaComNumero })
      publicados.push(c.label)
    } catch (err) {
      const jaFoi = publicados.length ? ` ${publicados.join(' e ')} já foi atualizado.` : ''
      throw new Error(`Não consegui publicar o ${c.label}: ${err.message || 'erro desconhecido'}.${jaFoi}`)
    }
  }
  return { publicados, vazios }
}

// Depois de publicar: com o servidor ligado o link já está atualizado na hora (sem deploy);
// pelo GitHub ainda leva um tempinho pra propagar, então mostra a contagem — sem travar o botão.
function marcarLinkPublicado(usarServidor) {
  if (usarServidor) { pararContagemLink(); linkStatus.value = 'pronto' } else { iniciarContagemLink() }
}

function textoResultadoPublicacao({ publicados, vazios }) {
  const base = publicados.length > 1 ? `${publicados.join(' e ')} atualizados.` : `${publicados[0]} atualizado.`
  return vazios.length ? `${base} ${vazios.join(' e ')} ficou de fora: sem nenhum item ativo.` : base
}

async function gerarCardapioInterativo() {
  if (!numeroEfetivoPedido.value) {
    s.notify?.('Preencha seu número de WhatsApp antes de gerar o cardápio interativo.')
    return
  }
  gerandoPedidoInterativo.value = true
  try {
    const empresaComNumero = { ...s.company, whatsapp_pedidos: numeroEfetivoPedido.value }

    const cfgPub = await carregarConfigPublicacao()
    const cfgD1 = await carregarConfigD1().catch(() => null)
    const usarServidor = d1Configurado(cfgD1)
    const textoCompartilhamento = `Confira o cardápio de ${config.nome_cardapio || s.company.nome || 'Cardápio'} e monte seu pedido aqui:`

    if (usarServidor || publicacaoConfigurada(cfgPub)) {
      try {
        const publicacao = await publicarTodosCardapios({ cfgPub, usarServidor, empresaComNumero })
        if (!publicacao) return // nada ativo em nenhum dos dois (já avisou)
        configPublicacao.value = cfgPub
        configD1.value = cfgD1
        marcarLinkPublicado(usarServidor)
        const urlParaCompartilhar = urlLinkAtual.value || LINK_PEDIDO_PADRAO
        const resultado = await compartilharLinkCardapio(urlParaCompartilhar, {
          title: `Cardápio ${config.nome_cardapio || s.company.nome || 'Cardápio'}`,
          text: `${textoCompartilhamento}`,
        })

        if (resultado === 'copiado') {
          s.notify?.('Link copiado para a área de transferência. Cole no WhatsApp do cliente.')
        } else if (resultado === 'falha') {
          s.notify?.('Link pronto, mas não foi possível compartilhar automaticamente. Cole o link no WhatsApp do cliente: ' + urlParaCompartilhar)
        }
        return
      } catch (err) {
        // Não manda nada: um arquivo de um cardápio só (ou um link desatualizado) não é o /pedido que o cliente deve receber.
        s.notify?.(`${err.message || 'Não foi possível publicar.'} Nada foi enviado — tente de novo.`)
        return
      }
    }

    // Sem publicação configurada (nem servidor, nem GitHub): único jeito é o arquivo HTML do cardápio que está aberto
    if (!todosItensAtivos.value.length) { s.notify?.('Ative pelo menos uma receita antes de gerar o cardápio.'); return }
    const html = gerarHtmlPedidoInterativo({ config: configEfetiva.value, grupos: gruposAtivos.value, empresa: { ...empresaComNumero, logo: await logoLeve(empresaComNumero.logo) }, cardapioId: cardapioAtivo.value })
    const blob = new Blob([html], { type: 'text/html' })
    const resultado = await compartilharArquivo(blob, {
      nomeArquivo: `pedido-${slugNome()}.html`,
      titulo: `Monte seu pedido — ${config.nome_cardapio || s.company.nome || 'Cardápio'}`,
      texto: 'Toque no arquivo pra montar seu pedido! 🍫',
    })
    if (resultado === 'baixado') {
      s.notify?.('Arquivo baixado — envie-o pro cliente pelo WhatsApp (como anexo de arquivo).')
    }
  } catch (err) {
    s.notify?.(err.message || 'Não foi possível gerar o cardápio interativo.')
  } finally {
    gerandoPedidoInterativo.value = false
  }
}

/**
 * "Atualizar link": publica Festa e Dia a dia juntos, sem enviar a ninguém. Só cuida de publicar e
 * mostrar o andamento — quem decide se e quando enviar o link são os botões "Copiar"/"Enviar".
 */
async function publicarLinkCardapioInterativo() {
  if (!numeroEfetivoPedido.value) {
    s.notify?.('Preencha seu número de WhatsApp antes de gerar o cardápio interativo.')
    return
  }
  const cfgPub = await carregarConfigPublicacao()
  const cfgD1 = await carregarConfigD1().catch(() => null)
  const usarServidor = d1Configurado(cfgD1)
  if (!usarServidor && !publicacaoConfigurada(cfgPub)) {
    s.notify?.('Configure a publicação em Ajustes → Sistema antes de gerar o link.')
    return
  }
  publicandoLink.value = true
  linkStatus.value = 'publicando'
  pararContagemLink()
  try {
    const empresaComNumero = { ...s.company, whatsapp_pedidos: numeroEfetivoPedido.value }
    const publicacao = await publicarTodosCardapios({ cfgPub, usarServidor, empresaComNumero })
    if (!publicacao) { linkStatus.value = 'idle'; return }
    configPublicacao.value = cfgPub
    configD1.value = cfgD1
    marcarLinkPublicado(usarServidor)
    alteracoesPendentes.value = false
    s.notify?.(textoResultadoPublicacao(publicacao), 'success')
  } catch (err) {
    linkStatus.value = 'idle'
    s.notify?.(err.message || 'Não foi possível publicar o cardápio.')
  } finally {
    publicandoLink.value = false
  }
}


// Voltar do Android: fecha primeiro o que foi aberto por último (histórico/copiar > item).
// Fica no fim do script porque lê variáveis declaradas acima.
useVoltarAndroid(computed(() => !!itemAberto.value), () => { expandido.value = null; copiarDeAberto.value = null; modalHistoricoPreco.value = null })
useVoltarAndroid(computed(() => !!copiarDeAberto.value), () => { copiarDeAberto.value = null })
useVoltarAndroid(computed(() => !!modalHistoricoPreco.value), () => { modalHistoricoPreco.value = null })
</script>

<style scoped>
.pd-receber { display: flex; flex-direction: column; gap: 2px; margin: 10px 0; border: 0; padding: 0; }
.pd-receber legend { font-weight: 800; margin-bottom: 4px; }
.pd-receber label { display: flex; align-items: center; gap: 10px; min-height: 44px; }
/* ── Base do corpo da aba ──────────────────────────────
   As classes "cad-body", "cad-search-bar/wrap/input" e "cad-empty*" vêm do
   padrão visual da Caderneta, mas o CSS delas está definido só dentro do
   \3c style scoped> de TabCaderneta.vue — como cada componente Vue "scoped"
   recebe um atributo data-v-xxxx próprio, essas regras nunca chegavam a
   valer aqui. Resultado: corpo sem padding, busca e estado vazio sem
   estilo nenhum. Redefinindo localmente para esta aba. */
.cad-body { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 14px 16px calc(20px + env(safe-area-inset-bottom)); }

/* ── Identidade "caderninho" (perfil da Bete) ──────────
   Mesmos elementos de assinatura visual do Início (TabCaderneta.vue):
   lombada perfurada + cabeçalho com fonte manuscrita. Redefinidos aqui
   pelo mesmo motivo do bloco de comentário acima — \3c style scoped> não
   atravessa componentes. Só aparecem quando standalone (perfil da Bete);
   no perfil do Yves o Cardápio continua com o cabeçalho .tab-hdr padrão. */
.cad-spiral {
  display: flex; justify-content: space-evenly; align-items: center;
  padding: 8px 22px 0; background: var(--surface); flex-shrink: 0;
}
.cad-spiral span {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--bg); border: 1.5px solid var(--border2);
  box-shadow: inset 0 1px 2px rgba(95,45,47,.15);
}
.cad-hdr {
  background: var(--surface); padding: 4px 16px 14px; flex-shrink: 0;
  border-bottom: 1.5px dashed var(--border2);
}
.cad-hdr-titulo {
  font-size: var(--fs-4xl); font-weight: 800; letter-spacing: -.02em; color: var(--ink);
  margin: 0; display: flex; align-items: center; gap: 8px;
}
.cad-hdr-date { font-size: var(--fs-sm); color: var(--muted); font-weight: 700; margin: 3px 0 0; }
.cad-hdr-titulo-group { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.cad-hdr-titulo-group > div { min-width: 0; }
.cad-hdr-titulo-group .cad-hdr-titulo { white-space: normal; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
.cad-hdr-titulo-group .cad-hdr-date { text-transform: none; white-space: normal; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
.cad-hdr-icon-btn {
  width: 36px; height: 36px; border-radius: var(--r-sm); border: 1.5px solid var(--border2);
  background: var(--surface); color: var(--brown-mid); display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-md); cursor: pointer; padding: 0; flex-shrink: 0;
}

/* ── Abas do cardápio (Dia a dia / Festa) ──
   Faixa fina e full-width logo abaixo do cabeçalho — troca de lugar com o
   antigo seletor em pílula, que ficava espremido ao lado do título e
   comia largura da tela. Aqui o nome do cardápio ativo fica em destaque
   (cor + traço embaixo) e a faixa inteira serve de "trilho" visual pro
   swipe no conteúdo logo abaixo. */
.cp-tabs {
  position: relative; display: grid; grid-template-columns: repeat(var(--cp-seg-count, 2), 1fr);
  background: var(--surface); border-bottom: 1.5px solid var(--border2); flex-shrink: 0;
}
.cp-tabs-underline {
  position: absolute; bottom: -1.5px; left: 0; height: 2.5px;
  width: calc(100% / var(--cp-seg-count, 2));
  background: var(--gold-dark); border-radius: var(--r-xs) var(--r-xs) 0 0;
  transform: translateX(calc(var(--cp-seg-index, 0) * 100%));
  transition: transform .24s cubic-bezier(.4,0,.2,1);
}
.cp-tab {
  border: none; background: transparent; padding: 11px 6px; font-size: var(--fs-sm); font-weight: 700;
  color: var(--muted); display: flex; align-items: center; justify-content: center; gap: 7px;
  cursor: pointer; transition: color .18s; font-family: var(--font);
}
.cp-tab i { font-size: var(--fs-sm); opacity: .8; }
.cp-tab.active { color: var(--brown-dark); }
.cp-bete .cp-tab.active { color: var(--gold-dark); }

/* Título do modal "Configurações" com o badge do cardápio ativo — deixa
   claro, mesmo depois de aberto por cima da tela, se é Dia a dia ou
   Festa que está sendo editado. */
.cp-modal-titulo { display: inline-flex; align-items: center; gap: 7px; }
.cp-modal-titulo-badge {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: var(--fs-sm); font-weight: 700; color: var(--gold-dark);
  background: var(--gold-bg); border: 1px solid var(--gold-light); border-radius: var(--r-full);
  padding: 3px 9px 3px 8px;
}
.cp-modal-titulo-badge i { font-size: var(--fs-sm); }

/* CTA "Enviar cardápio" no perfil da Bete — mesmo canhoto/ticket do CTA
   "Lançar novo fiado" do Início, pra manter a mesma linguagem visual. */

.cad-search-bar { padding: 0 0 2px; display: flex; align-items: center; gap: 8px; }
.cad-search-wrap {
  display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-full); padding: 0 14px; height: 44px;
  color: var(--muted); transition: border-color var(--t), box-shadow var(--t);
}
.cad-search-wrap:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.cad-search-input {
  flex: 1; border: none; background: transparent; font-size: var(--fs-lg);
  color: var(--text); outline: none; font-family: var(--font);
}


.cp-body { display: flex; flex-direction: column; gap: 14px; padding-bottom: calc(150px + env(safe-area-inset-bottom)); }
/* Botões flutuantes (acima da barra de navegação, no canto direito) */
.cx-fab-grupo { position: fixed; right: var(--fab-right); bottom: var(--fab-bottom); z-index: var(--z-fab); display: flex; flex-direction: column; align-items: flex-end; gap: 10px; pointer-events: none; }
.cx-fab-grupo > * { pointer-events: auto; }
.cp-hoje-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: calc(100% - 32px); min-height: 48px; margin: 12px 16px; padding: 0 16px; border-radius: var(--r-lg); border: 1.5px solid var(--gold); background: var(--gold-bg); color: var(--brown); font-weight: 800; }
.cp-hoje { padding: 16px 16px 24px; }
.cp-hoje-dica { margin: 0 4px 16px; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }
.cp-hoje-aviso { display: flex; flex-direction: column; gap: 6px; margin: 0 4px 16px; font-size: var(--fs-md); font-weight: 700; color: var(--brown); }
.cp-hoje-grupo { margin-bottom: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);  overflow: hidden; }
.cp-hoje-cab { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 16px; background: var(--cream); border-bottom: 1px solid var(--border); }
.cp-hoje-cab h3 { margin: 0; font-size: var(--fs-xl); color: var(--brown); }
.cp-hoje-cab span { font-size: var(--fs-sm); color: var(--muted); font-variant-numeric: tabular-nums; }
.cp-hoje-cab button { margin-left: auto; min-height: 40px; padding: 0 10px; border: 0; background: none; color: var(--gold-dark); font-weight: 700; font-size: var(--fs-md); }
.cp-hoje-item { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 54px; padding: 10px 16px; border: 0; background: none; text-align: left; font-size: var(--fs-xl); color: var(--muted); }
.cp-hoje-item + .cp-hoje-item { border-top: 1px solid var(--border); }
.cp-hoje-item.on { color: var(--text); font-weight: 700; }
.cp-hoje-marca { flex-shrink: 0; display: grid; place-items: center; width: 26px; height: 26px; border-radius: var(--r-s); border: 2px solid var(--border2); color: transparent; font-size: var(--fs-sm); }
.cp-hoje-item.on .cp-hoje-marca { background: var(--brown); border-color: var(--brown); color: var(--gold-light); }
.cp-hoje-acao { flex: 1; min-height: 50px; padding: 0 12px; border-radius: var(--r-lg); border: 1.5px solid var(--border2); background: none; color: var(--brown); font-weight: 800; }
.cp-hoje-acao--publicar { flex: 1.4; background: var(--brown); border-color: var(--brown); color: var(--surface); }
.cp-hoje-acao:disabled { opacity: .5; }
.cx-fab-publicar { position: relative; display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 18px; border-radius: var(--r-full); border: 1.5px solid var(--gold); background: var(--surface); color: var(--brown-dark); font-family: inherit; font-weight: 800; font-size: var(--fs-md); box-shadow: 0 3px 12px rgba(95,45,47, .22); touch-action: manipulation; transition: transform var(--t), background var(--t); }
.cx-fab-publicar i { color: var(--gold-dark); font-size: var(--fs-xl); }
.cx-fab-publicar:active { transform: scale(.95); }
.cx-fab-publicar:disabled { opacity: .7; }
.cx-fab-publicar--pendente { background: linear-gradient(135deg, var(--gold-light), var(--gold)); border-color: transparent; color: var(--surface); }
.cx-fab-publicar--pendente i { color: var(--surface); }
.cx-fab-ponto { position: absolute; top: -3px; right: -3px; width: 13px; height: 13px; border-radius: 50%; background: #d93025; border: 2px solid var(--surface); }
.cx-fab-tela { width: var(--fab-size); height: var(--fab-size); border-radius: 50%; border: none; background: var(--brown-dark); color: var(--surface); font-size: var(--fs-3xl); display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 12px rgba(95,45,47, .3); touch-action: manipulation; transition: transform var(--t); }
.cx-fab-tela:active { transform: scale(.92); }
.cp-conteudo { display: flex; flex-direction: column; gap: 14px; }
.cp-tabs--sticky { position: sticky; top: -14px; z-index: 3; margin: 0 -16px; flex-shrink: 0; }


/* Ação principal do dia a dia: abrir o cardápio em tela cheia (modo balcão).
   Fica sozinha, grande e sem disputar espaço com o resto — é o botão que
   quem atende o cliente (ex: a esposa) precisa achar de primeira. */

.cp-acao {
  flex: 1; min-width: 104px; display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 11px 10px; border-radius: var(--r-lg); border: 1px solid var(--border2);
  background: var(--surface); color: var(--brown); font-weight: 700; font-size: var(--fs-sm);
  transition: var(--t);
}
.cp-acao:disabled { opacity: .6; }
.cp-acao--principal { background: var(--brown); color: var(--surface); border-color: var(--brown); }
/* "Atualizar link online" e a engrenagem de Configurações formam a dupla
   secundária/terciária ao lado do CTA principal — antes usavam estilos
   sem relação entre si (um contorno sólido, outro tracejado), o que dava
   uma sensação de "três botões de apps diferentes" na mesma barra. Agora
   os dois dividem a mesma linguagem (contorno + peso), só distinguindo
   por conteúdo: texto+ícone vs. só ícone. */
.cp-acao--icone { flex: 0 0 auto; min-width: 0; width: 44px; padding: 11px; }



/* ── Corpo do modal "Configurações do cardápio" ──
   O BaseModal não tem padding próprio no body (pra caber conteúdos que
   precisam de scroll/largura total), então o padding fica por conta de
   quem usa — igual ao cp-body da tela principal. */
.cp-modal-config-body { display: flex; flex-direction: column; gap: 14px; padding: 14px; }
.cp-link-inline { color: var(--brown); font-weight: 700; text-decoration: underline; background: none; border: none; padding: 0; font-size: inherit; }

.cp-aviso {
  display: flex; align-items: center; gap: 8px; font-size: var(--fs-sm); color: var(--gold-dark);
  background: var(--gold-bg); border: 1px solid var(--gold-light); border-radius: var(--r-md);
  padding: 9px 12px;
}
.cp-aviso--cadastro { display: block; margin: 0 0 10px; }
.cp-aviso--cadastro summary { cursor: pointer; font-weight: 700; }
.cp-aviso--cadastro p { margin: 8px 0 0; line-height: 1.5; }



.cp-field { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-sm); color: var(--muted); font-weight: 600; min-width: 0; }
.cp-hist-preco-btn { background: none; border: none; color: var(--brown-mid); padding: 0 0 0 4px; cursor: pointer; font-size: var(--fs-sm); vertical-align: middle; }
.cp-hist-preco-btn:hover { color: var(--brown-dark); }
.cp-field > input, .cp-field > textarea {
  width: 100%; font: inherit; font-size: var(--fs-md); color: var(--text); padding: 9px 10px; border-radius: var(--r-md);
  border: 1px solid var(--border2); background: var(--bg); resize: vertical; box-sizing: border-box;
}
.cp-field .input-with-prefix { min-height: 40px; }
.cp-field .input-with-prefix input { font-size: var(--fs-md); padding: 9px 10px; min-height: auto; }
.cp-field-cabecalho { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.cp-field-cabecalho-btns { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cp-ia-btn {
  display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
  font-size: var(--fs-sm); font-weight: 700; color: var(--gold-dark); background: var(--gold-bg);
  border: 1px solid var(--gold-light); border-radius: var(--r-full); padding: 4px 10px;
}
.cp-copiar-btn {
  display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
  font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid); background: var(--surface);
  border: 1px solid var(--border2); border-radius: var(--r-full); padding: 4px 10px;
}

.cp-dias-linha { display: flex; align-items: center; gap: 8px; }
.cp-dias-linha input {
  width: 64px; flex: 0 0 64px; font: inherit; font-size: var(--fs-md); color: var(--text);
  padding: 9px 10px; border-radius: var(--r-md); border: 1px solid var(--border2);
  background: var(--bg); text-align: center; box-sizing: border-box;
}
.cp-dias-sufixo { font-size: var(--fs-sm); color: var(--muted); font-weight: 500; }

.cp-numero-detectado {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  font-size: var(--fs-md); color: var(--text); font-weight: 600;
  padding: 9px 10px; border-radius: var(--r-md); border: 1px solid var(--border2); background: var(--bg);
}
.cp-link {
  background: none; border: none; padding: 0; font: inherit; font-size: var(--fs-sm); font-weight: 600;
  color: var(--gold-dark); text-decoration: underline; cursor: pointer; white-space: nowrap;
}

/* seletor de cardápio agora usa .seg-control/.seg-btn globais (main.css) */
.cad-hdr-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }

.cp-grupos { display: flex; flex-direction: column; gap: 18px; }
.cp-grupo-cabecalho { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.cp-grupo-titulo-bloco { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 6px 8px; min-width: 0; flex: 1; padding-top: 4px; }
.cp-grupo-titulo {
  font-size: var(--fs-sm); font-weight: 800; letter-spacing: .6px; text-transform: uppercase;
  color: var(--gold-dark); padding-left: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.cp-grupo-tags { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding-left: 2px; }
.cp-grupo-selo-minimo {
  display: inline-flex; align-items: center; gap: 4px; font-size: var(--fs-sm); font-weight: 700;
  letter-spacing: normal; text-transform: none; color: #0e0c0a; background: var(--gold);
  border-radius: var(--r-full); padding: 2px 8px; white-space: nowrap;
}
.cp-grupo-selo-estado {
  display: inline-flex; align-items: center; font-size: var(--fs-sm); font-weight: 700;
  letter-spacing: normal; text-transform: none; border-radius: var(--r-full); padding: 2px 8px; white-space: nowrap;
}
.cp-grupo-selo-estado--parcial { background: var(--orange-bg); color: var(--orange); }
.cp-grupo-selo-estado--oculta { background: var(--border2); color: var(--muted); }
.cp-grupo-cabecalho-acoes { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.cp-grupo-ordenar-btn {
  min-height: 36px; display: inline-flex; align-items: center; gap: 6px; padding: 0 10px;
  border: 1px solid var(--border); border-radius: var(--r-full); background: var(--surface);
  color: var(--brown-mid); font: 700 var(--fs-2xs) var(--font); white-space: nowrap; cursor: pointer;
  transition: background var(--t), border-color var(--t), color var(--t);
}
.cp-grupo-ordenar-btn:active { background: var(--gold-bg); border-color: var(--gold); color: var(--brown-dark); }
.cp-grupo-ordenar-btn:focus-visible, .cp-item-mover-btn:focus-visible { outline: 3px solid var(--gold-dark); outline-offset: 2px; }
.cp-grupo-opcoes-btn {
  width: 30px; height: 30px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  border-radius: 50%; border: none; background: var(--bg); color: var(--brown-mid); font-size: var(--fs-sm); transition: var(--t);
}
.cp-grupo-opcoes-btn:active { background: var(--border2); }
.cp-aba-padrao-grupo { display: flex; gap: 6px; flex-shrink: 0; }
.cp-aba-padrao-btn {
  border: 1px solid var(--border); background: var(--surface); color: var(--brown-mid);
  font-size: var(--fs-sm); font-weight: 700; padding: 7px 12px; border-radius: var(--r-full); transition: var(--t);
  white-space: nowrap;
}
.cp-aba-padrao-btn.active { border-color: var(--gold); background: var(--gold); color: var(--surface); }
.cp-grupo-minimo-form { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
.cp-grupo-minimo-campo { display: flex; flex-direction: column; gap: 3px; }
.cp-grupo-minimo-campo span { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cp-grupo-minimo-input {
  width: 76px; font: inherit; font-size: var(--fs-sm); color: var(--text); padding: 6px 8px;
  border-radius: var(--r-md); border: 1px solid var(--border2); background: var(--bg);
}

/* ── Modal "Opções da categoria" ── */
.cp-opcoes-grupo { padding: 16px; display: flex; flex-direction: column; gap: 18px; }
.cp-opcoes-secao { display: flex; flex-direction: column; gap: 10px; }
.cp-opcoes-secao-titulo { display: flex; align-items: center; gap: 7px; font-size: var(--fs-md); font-weight: 800; color: var(--text); }
.cp-opcoes-secao-titulo i { color: var(--gold-dark); font-size: var(--fs-sm); }
.cp-opcoes-secao-hint { font-size: var(--fs-sm); color: var(--muted); line-height: 1.45; margin: -2px 0 2px; }
.cp-opcoes-divisor { height: 1px; background: var(--border); }
.cp-opcoes-campo-preco { width: 100%; }
.cp-opcoes-btn-aplicar { width: 100%; justify-content: center; margin-top: 2px; }
.cp-link--perigo { color: var(--red); align-self: flex-start; }

/* ── Modal "Copiar de outro item" ── */
.cp-copiar-modal { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.cp-copiar-hint { font-size: var(--fs-sm); color: var(--muted); line-height: 1.45; }
.cp-copiar-campos { display: flex; gap: 14px; flex-wrap: wrap; }
.cp-copiar-campo-check { display: inline-flex; align-items: center; gap: 6px; font-size: var(--fs-sm); font-weight: 600; color: var(--text); }
.cp-copiar-busca { width: 100%; box-sizing: border-box; font: inherit; font-size: var(--fs-md); color: var(--text); padding: 9px 10px; border-radius: var(--r-md); border: 1px solid var(--border2); background: var(--bg); }
.cp-copiar-lista { display: flex; flex-direction: column; gap: 6px; max-height: 50vh; overflow-y: auto; }
.cp-copiar-item {
  display: flex; align-items: center; gap: 10px; width: 100%; text-align: left;
  border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); padding: 8px 10px;
}
.cp-copiar-item:active { background: var(--gold-bg); }
.cp-copiar-item-avatar {
  flex-shrink: 0; width: 36px; height: 36px; border-radius: 50%; overflow: hidden;
  background: var(--gold-bg); border: 1px solid var(--gold-light);
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-xl);
}
.cp-copiar-item-avatar img { width: 100%; height: 100%; object-fit: cover; }
.cp-copiar-item-corpo { flex: 1; min-width: 0; }
.cp-copiar-item-nome { font-size: var(--fs-sm); font-weight: 700; color: var(--text); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.cp-copiar-item-selo {
  font-size: var(--fs-sm); font-weight: 700; color: var(--gold-dark); background: var(--gold-bg);
  border: 1px solid var(--gold-light); border-radius: var(--r-full); padding: 1px 7px; text-transform: none;
}
.cp-copiar-item-selo--outro { color: var(--muted); background: var(--bg); border-color: var(--border2); }
.cp-copiar-item-desc { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; }
.cp-copiar-vazio { font-size: var(--fs-sm); color: var(--muted); text-align: center; padding: 20px 0; }

.cp-item { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); margin-bottom: 8px; overflow: hidden; scroll-margin-top: calc(80px + env(safe-area-inset-top)); }
.cp-item--inativo { opacity: .5; }
.cp-item-topo { display: flex; align-items: center; gap: 8px; padding: 10px; }

.cp-switch-btn { flex-shrink: 0; border: none; background: none; padding: 0; }
.cp-switch { display: inline-flex; align-items: center; width: 34px; height: 20px; border-radius: var(--r-full); background: var(--border2); padding: 2px; transition: var(--t); }
.cp-switch.on { background: var(--gold); }
.cp-switch.on.partial { background: var(--orange); }
.cp-switch-bola { width: 16px; height: 16px; border-radius: 50%; background: var(--surface); transition: var(--t); }
.cp-switch.on .cp-switch-bola { transform: translateX(14px); }

.cp-item-avatar {
  flex-shrink: 0; width: 38px; height: 38px; border-radius: 50%; overflow: hidden;
  background: var(--gold-bg); border: 1px solid var(--gold-light);
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-2xl);
}
.cp-item-avatar img { width: 100%; height: 100%; object-fit: cover; }

.cp-item-corpo { flex: 1; min-width: 0; text-align: left; border: none; background: none; padding: 0; }
.cp-item-mover { display: flex; flex-direction: column; flex-shrink: 0; }
.cp-item-mover-btn { width: 30px; height: 24px; display: grid; place-items: center; border: none; border-radius: var(--r-s); background: transparent; color: var(--brown-mid); font-size: var(--fs-sm); cursor: pointer; }
.cp-item-mover-btn:active:not(:disabled) { background: var(--gold-bg); color: var(--brown-dark); }
.cp-item-mover-btn:disabled { opacity: .3; cursor: default; }
.cp-item-linha1 { display: flex; flex-direction: column; align-items: flex-start; gap: 1px; }
.cp-item-nome { font-weight: 700; font-size: var(--fs-md); color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cp-item-selos { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 3px; }
.cp-item-selo-destaque {
  display: inline-flex; align-items: center; gap: 3px; font-size: var(--fs-sm); font-weight: 700;
  color: var(--surface); background: linear-gradient(135deg, var(--gold-light), var(--gold-dark));
  border-radius: var(--r-full); padding: 1px 7px; width: fit-content;
}
.cp-item-selo-destaque i { font-size: var(--fs-sm); }
.cp-item-selo-encomenda {
  display: inline-flex; align-items: center; gap: 3px; font-size: var(--fs-sm); font-weight: 700;
  color: var(--amber-ink); background: var(--amber-bg); border: 1px solid #e8c179; border-radius: var(--r-full);
  padding: 1px 7px; width: fit-content;
}
.cp-item-preco { font-weight: 800; font-size: var(--fs-sm); color: var(--gold-dark); white-space: nowrap; }
.cp-item-desc { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.cp-item-expand { flex-shrink: 0; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; color: var(--muted); border: none; background: none; padding: 0; }

.cp-item-painel { padding: 4px 12px 14px; display: flex; flex-direction: column; gap: 10px; border-top: 1px dashed var(--border); margin-top: 4px; padding-top: 12px; }

.cp-remover-foto { font-size: var(--fs-sm); color: var(--red); font-weight: 700; padding: 6px 8px; border: none; background: none; }



/* ── Tela cheia ──
   Usa as variáveis do design system do app — o cardápio interativo
   (CSS_PEDIDO) agora usa essa mesma paleta, então a moldura já bate com o
   conteúdo do iframe desde o primeiro carregamento. */
.cp-fullscreen { position: fixed; inset: 0; z-index: 2000; background: var(--bg); display: flex; flex-direction: column; }
.cp-fullscreen-barra {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: max(10px, env(safe-area-inset-top)) 10px 10px; background: var(--surface);
  border-bottom: 1px solid var(--border);
}
.cp-fs-esquerda { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.cp-fs-acoes { display: flex; gap: 6px; flex-shrink: 0; }
.cp-fs-btn {
  width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--gold-dark); font-size: var(--fs-md);
  flex-shrink: 0;
}
.cp-fs-btn--editar {
  width: auto; height: 36px; border-radius: var(--r-full); padding: 0 12px; gap: 6px;
  font-size: var(--fs-sm); font-weight: 700; white-space: nowrap;
}
.cp-fs-btn:disabled { opacity: .5; }
/* Folha de opções do "Enviar pro cliente" */
.cp-fs-folha-ov { position: fixed; inset: 0; z-index: 2100; background: rgba(0,0,0,.45); display: flex; align-items: flex-end; justify-content: center; }
.cp-fs-folha { width: 100%; max-width: 520px; background: var(--surface); border-radius: var(--r-xl) var(--r-xl) 0 0; padding: 16px 16px max(16px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 8px; }
.cp-fs-folha-tit { font-weight: 800; font-size: var(--fs-xl); color: var(--text); padding: 2px 4px 6px; }
.cp-fs-folha-op { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px; border-radius: var(--r-md); border: 1px solid var(--border); background: var(--surface); text-align: left; font-family: inherit; }
.cp-fs-folha-op:active { background: var(--gold-bg); }
.cp-fs-folha-op:disabled { opacity: .5; }
.cp-fs-folha-ico { width: 40px; height: 40px; border-radius: 50%; background: var(--gold-bg); border: 1px solid var(--gold-light); color: var(--gold-dark); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.cp-fs-folha-txt { display: flex; flex-direction: column; min-width: 0; }
.cp-fs-folha-txt strong { font-size: var(--fs-lg); color: var(--text); }
.cp-fs-folha-txt small { font-size: var(--fs-sm); color: var(--muted); margin-top: 1px; }
.cp-fs-folha-sub { margin: -2px 4px 4px; font-size: var(--fs-sm); color: var(--muted); line-height: 1.4; }
.cp-fs-folha-fechar { margin-top: 2px; padding: 12px; border: none; background: none; color: var(--muted); font-weight: 700; font-family: inherit; }
/* Botão Voltar único das telas cheias (cardápio e pedidos) — mesmo gesto e
   tamanho do `modal-back` dos modais do sistema: seta à esquerda, 44px. */
.cp-fs-voltar {
  width: 44px; height: 44px; border-radius: 50%; border: none; background: transparent;
  color: var(--brown-dark); font-size: var(--fs-xl); padding: 0; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.cp-fs-voltar:active { background: var(--cream); transform: scale(.94); }
.cp-fs-bete .cp-fs-voltar { color: var(--gold-dark); }
.cp-fs-topo { position: relative; z-index: 3; flex-shrink: 0; background: var(--surface); }
.cp-fs-bete .cp-fs-topo { background: var(--surface); }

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
.cp-fs-switch {
  position: relative; display: flex; gap: 2px;
  background: var(--gold-bg); border: 1px solid var(--gold-light); border-radius: var(--r-full); padding: 3px;
  flex-shrink: 0;
}
.cp-fs-switch-thumb {
  position: absolute; top: 3px; bottom: 3px; left: 3px;
  width: calc((100% - 6px) / var(--cp-seg-count, 2));
  background: var(--surface); border-radius: var(--r-full); box-shadow: 0 1px 3px rgba(0,0,0,.15);
  transform: translateX(calc(var(--cp-seg-index, 0) * 100%));
  transition: transform .22s cubic-bezier(.4,0,.2,1);
}
.cp-fs-switch-btn {
  position: relative; z-index: 1; height: 34px; padding: 0 11px; border: none; border-radius: var(--r-full); background: transparent;
  color: var(--gold-dark); font-size: var(--fs-sm); font-weight: 700; white-space: nowrap; display: flex; align-items: center; justify-content: center; gap: 6px;
  transition: background var(--t), color var(--t);
}
.cp-fs-switch-btn i { font-size: var(--fs-xs); }
.cp-fs-switch-btn.active, .cp-fs-bete .cp-fs-switch-btn.active { background: var(--ink); color: var(--surface); }
.cp-fs-btn--trava { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
@media (max-width: 420px) { .cp-fs-titulo { display: none; } }
.cp-fullscreen-iframe { flex: 1; width: 100%; border: none; background: var(--bg); }

.cp-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px;
  border-radius: var(--r-full); background: var(--red); color: var(--surface); font-size: var(--fs-2xs); font-weight: 700; padding: 0 5px; margin-left: 4px;
}

/* "Pedidos do balcão" usa o tema claro normal do app — é uma tela interna,
   não o cardápio que o cliente vê — só reaproveita a estrutura de overlay
   em tela cheia. */
.cp-fullscreen--claro { background: var(--surface); }
.cp-fullscreen-barra--clara {
  background: var(--surface); border-bottom: 1px solid var(--border);
}
.cp-fullscreen-barra--clara .cp-fs-btn--editar { background: transparent; border: 1px solid var(--border); color: var(--brown-dark); }
.cp-pedidos-titulo { font-weight: 700; font-size: var(--fs-md); color: var(--brown-dark); }
.cp-pedidos-corpo { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 12px; }

/* ── Identidade "caderninho" na barra da Tela cheia (perfil da Bete) ──
   A barra é controle da Bete (fechar/trocar cardápio/enviar/editar), não
   parte do que o cliente vê dentro do iframe — por isso recebe a mesma
   linguagem visual do resto do perfil dela. No perfil do Yves a barra
   mantém a paleta neutra original. */
.cp-fs-bete .cp-fullscreen-barra:not(.cp-fullscreen-barra--clara) {
  background: var(--surface); border-bottom: 1.5px dashed var(--border2);
}
.cp-fs-bete .cp-fs-btn { background: var(--gold-bg); border-color: var(--gold); color: var(--gold-dark); }
.cp-fs-bete .cp-fs-btn--editar { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.cp-fs-bete .cp-fs-switch { background: var(--cream); border-color: var(--border2); }
.cp-fs-bete .cp-fs-switch-thumb { background: var(--surface); }
.cp-fs-bete .cp-fs-switch-btn { color: var(--brown-mid); }
.cp-fs-bete .cp-fs-switch-btn.active { color: var(--gold-dark); }
.cp-fs-bete .cp-pedidos-titulo {
  font-family: var(--font-hand); font-size: var(--fs-4xl); font-weight: 700; color: var(--brown-dark);
}

/* Título "Cardápio" na barra da Tela cheia — mesma fonte manuscrita e o
   mesmo botão quadrado-arredondado usados nos cabeçalhos das outras telas
   (Lojas, Resumo, Cardápio editor), pra fechar a identidade visual. */
.cp-fs-spiral { background: var(--surface); padding-top: max(6px, env(safe-area-inset-top)); }
.cp-fs-titulo {
  font-family: var(--font-hand); font-size: var(--fs-4xl); font-weight: 700; color: var(--brown-dark);
  margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 34vw;
}
.cp-fs-bete .cp-fs-btn {
  border-radius: var(--r-s);
}

.cp-pedidos-vazio { text-align: center; color: var(--muted); padding: 60px 24px; font-size: var(--fs-sm); line-height: 1.6; }
.cp-pedidos-vazio i { font-size: var(--fs-6xl); opacity: .5; display: block; margin-bottom: 10px; }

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

/* Prévia do banner da categoria (modal de opções) */
.cp-capa-previa { position: relative; height: 112px; border-radius: var(--r-md); overflow: hidden; background: linear-gradient(135deg, #7d3f42, var(--brown-dark)); margin-top: 8px; }
.cp-capa-previa img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cp-capa-previa::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(32,15,16,.1), rgba(32,15,16,.8)); }
.cp-capa-previa-vazio { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; color: rgba(255,255,255,.55); font-size: var(--fs-sm); font-weight: 700; }
.cp-capa-previa-vazio i { font-size: var(--fs-4xl); }
.cp-capa-previa-titulo { position: absolute; left: 14px; bottom: 12px; z-index: 1; color: var(--surface); font-weight: 800; font-size: var(--fs-2xl); text-transform: uppercase; letter-spacing: .06em; text-shadow: 0 2px 6px rgba(0,0,0,.4); }
.cp-capa-acoes { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.cp-capa-btn { cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }

/* ══════════════════════════════════════════════════════════════
   Cardápio no app (classes cx-*)
══════════════════════════════════════════════════════════════ */
.cp-body, .cp-conteudo { gap: 16px; }
.cx-compartilhar { display: flex; flex-direction: column; gap: 12px; }

/* Modo balcão: o botão que quem atende precisa achar de primeira */
.cx-balcao { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 70px; padding: 12px 14px; border: none; border-radius: var(--r-xl); background: linear-gradient(135deg, var(--gold-light) 0%, #e58ba3 100%); color: var(--brown-dark); text-align: left; box-shadow: 0 6px 16px rgba(212,100,132, .28); cursor: pointer; font-family: var(--font); transition: transform var(--t); }
.cx-balcao:active { transform: scale(.985); }
.cx-balcao-ico { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: rgba(255, 255, 255, .38); font-size: var(--fs-2xl); }
.cx-balcao-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
.cx-balcao-txt strong { font-size: var(--fs-xl); font-weight: 800; }
.cx-balcao-txt small { margin-top: 2px; font-size: var(--fs-sm); font-weight: 600; opacity: .8; }
.cx-balcao-seta { font-size: var(--fs-sm); opacity: .65; }

/* Cartões */
.cx-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-xl);  padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.cx-card-cab { display: flex; align-items: center; gap: 12px; }
.cx-tile { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-xl); }
.cx-tile--ouro { background: var(--gold-bg); color: var(--gold-dark); }
.cx-card-tit h3 { margin: 0; font-size: var(--fs-xl); font-weight: 800; line-height: 1.25; color: var(--brown-dark); }
.cx-card-tit p { margin: 2px 0 0; font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); }

/* Botões */
.cx-btn-enviar { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 54px; border: none; border-radius: var(--r-lg); background: var(--brown-dark); color: var(--surface); font-family: var(--font); font-size: var(--fs-xl); font-weight: 800; cursor: pointer; transition: transform var(--t); }
.cx-btn-enviar:active { transform: scale(.98); }
.cx-btn-enviar:disabled { opacity: .65; }
.cx-btn-sec { flex: 1; min-height: 46px; padding: 0 14px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border: 1.5px solid var(--border2); border-radius: var(--r-md); background: var(--surface); color: var(--brown); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; cursor: pointer; white-space: nowrap; transition: background var(--t); }
.cx-btn-sec:active { background: var(--cream); }
.cx-btn-sec:disabled { opacity: .55; }
.cx-btn-perigo { color: var(--red); border-color: var(--red-dim); }
.cx-btn-sec:focus-visible, .cx-btn-enviar:focus-visible, .cx-balcao:focus-visible, .cx-atalho:focus-visible, .cx-sec-cab:focus-visible, .cx-linha-switch:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }

/* Link do cardápio */
.cx-link { display: flex; flex-direction: column; gap: 10px; padding-top: 14px; border-top: 1px solid var(--border); }
.cx-link-cab { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cx-link-lbl { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); display: inline-flex; align-items: center; gap: 7px; }
.cx-link-lbl i { color: var(--gold-dark); }
.cx-status { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; }
.cx-status--ok { background: var(--green-bg); color: var(--green); }
.cx-status--espera { background: var(--gold-bg); color: var(--gold-dark); }
.cx-link-url { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px 14px; border-radius: var(--r-md); background: var(--cream); border: 1px solid var(--border); color: var(--brown); font-size: var(--fs-md); font-weight: 700; text-decoration: none; min-width: 0; }
.cx-link-url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.cx-link-url i { flex-shrink: 0; font-size: var(--fs-sm); opacity: .6; }
.cx-link-aviso { margin: 0; padding: 10px 12px; border-radius: var(--r-md); background: var(--orange-bg); color: var(--orange); font-size: var(--fs-sm); font-weight: 700; line-height: 1.4; }
.cx-link-aviso--ok { background: var(--green-bg); color: var(--green); }
.cx-link-btns { display: flex; gap: 8px; }
.cx-link-seg { display: flex; gap: 4px; padding: 4px; border-radius: var(--r-md); background: var(--cream); border: 1px solid var(--border); }
.cx-link-seg-btn { flex: 1; min-height: 38px; border: 0; border-radius: var(--r-sm); background: transparent; color: var(--brown); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; cursor: pointer; }
.cx-link-seg-btn--on { background: var(--surface); box-shadow: 0 1px 3px rgba(0,0,0,.12); color: var(--brown-dark); }
.cx-link-dica { margin: 0; font-size: var(--fs-sm); line-height: 1.4; color: var(--brown); opacity: .8; }
.cx-nota { margin: 0; font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); }
.cx-nota--solta { padding-top: 2px; }

/* Atalhos */
.cx-capa-fotos { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.cx-capa-foto { position: relative; width: 72px; height: 72px; border-radius: var(--r-md); overflow: hidden; border: 1px solid var(--border); }
.cx-capa-foto img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cx-capa-foto button { position: absolute; top: 2px; right: 2px; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--border); background: var(--surface); color: var(--brown-dark); cursor: pointer; }
.cx-atalhos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
/* Atalhos em "ladrilho": ícone no topo, texto curto embaixo — os 4 cabem numa linha só, mesmo em telas de 360px */
.cx-atalho { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 66px; min-width: 0; padding: 10px 4px 8px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);  color: var(--brown-dark); font-family: inherit; font-weight: 700; cursor: pointer; touch-action: manipulation; transition: transform .12s, background var(--t); }
.cx-atalho:active { background: var(--cream); transform: scale(.96); }
.cx-atalho:disabled { opacity: .55; }
.cx-atalho span { max-width: 100%; font-size: var(--fs-sm); line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cx-atalho i { font-size: var(--fs-3xl); color: var(--gold-dark); }
.cx-badge { min-width: 22px; height: 22px; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--red); color: var(--surface); font-size: var(--fs-xs); font-weight: 800; }

/* Configurações: seções com resumo do estado atual */
.cp-modal-config-body { gap: 12px; }
.cx-sec { border: 1px solid var(--border); border-radius: var(--r-lg); background: var(--surface); overflow: hidden; }
.cx-sec-cab { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 68px; padding: 12px 14px; background: none; border: none; text-align: left; cursor: pointer; font-family: var(--font); }
.cx-sec-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.cx-sec-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.cx-sec-txt small { font-size: var(--fs-sm); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cx-seta { font-size: var(--fs-sm); color: var(--muted); }
.cx-sec-corpo { display: flex; flex-direction: column; gap: 14px; padding: 14px 14px 16px; border-top: 1px solid var(--border); }
.cx-sec-corpo .cp-field > input, .cx-sec-corpo .cp-field > textarea { padding: 12px; min-height: 48px; border-radius: var(--r-md); border-width: 1.5px; }
.cx-sec-corpo .cp-field > textarea { min-height: 80px; }
.cx-sec-corpo .cp-field { font-size: var(--fs-sm); color: var(--brown-mid); font-weight: 700; gap: 6px; }

/* Linhas com interruptor */
.cx-bloco--lista { border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: var(--surface); display: flex; flex-direction: column; gap: 0; }
.cx-linha-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 62px; padding: 12px 14px; border: none; border-top: 1px solid var(--border); background: none; text-align: left; cursor: pointer; font-family: var(--font); }
.cx-linha-switch:first-child { border-top: none; }
.cx-linha-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.cx-linha-txt strong { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); display: flex; align-items: center; gap: 7px; }
.cx-linha-txt strong i { color: var(--gold-dark); font-size: var(--fs-md); }
.cx-linha-txt small { font-size: var(--fs-sm); line-height: 1.4; color: var(--muted); }
.cx-linha-fixa { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.cx-linha-fixa .cx-btn-sec { flex: 0 0 auto; }
.cx-switch { -webkit-appearance: none; appearance: none; position: relative; flex-shrink: 0; margin: 0; width: 50px; height: 30px; border-radius: var(--r-full); background: var(--border2); cursor: pointer; transition: background var(--t); }
.cx-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform var(--t); }
.cx-switch:checked { background: var(--gold); }
.cx-switch:checked::after { transform: translateX(20px); }
.cx-switch:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }

/* Explicações longas recolhidas */
.cx-saiba { border-radius: var(--r-md); background: var(--bg); }
.cx-saiba > summary { list-style: none; cursor: pointer; display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px; font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid); }
.cx-saiba > summary::-webkit-details-marker { display: none; }
.cx-saiba > summary::before { content: '?'; width: 20px; height: 20px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--border2); color: var(--brown-dark); font-size: var(--fs-xs); font-weight: 800; }
.cx-saiba > p { margin: 0; padding: 0 12px 12px; font-size: var(--fs-sm); line-height: 1.55; color: var(--muted); }
.cx-saiba--dentro { border-radius: 0; border-top: 1px solid var(--border); }

/* Edição do item */
.cp-item { border-radius: var(--r-lg); margin-bottom: 10px;  }
.cp-item-topo { gap: 10px; padding: 12px; }
.cp-item-avatar { width: 54px; height: 54px; border-radius: var(--r-md); overflow: visible; font-size: var(--fs-5xl); }
.cp-item-avatar img { border-radius: var(--r-md); }
.cx-avatar { position: relative; cursor: pointer; }
.cx-avatar-cam { position: absolute; right: -4px; bottom: -4px; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--brown-dark); color: var(--surface); font-size: var(--fs-3xs); border: 2px solid var(--surface); }
/* ── Painel de edição do item ──
   Escala: título .95rem · corpo .86rem · apoio .78rem · legenda .72rem
   Raios: 12 (controles) · 16 (cartões) · pílula (etiquetas)  |  Alvos de toque: 44px */
.cx-painel { --cx-ctl: 12px; --cx-card: 16px; --cx-apoio: #6b5a48; gap: 12px; padding: 12px 12px 14px; animation: cx-abrir .2s ease-out; }
@keyframes cx-abrir { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.cx-bloco { gap: 8px; }
.cx-textarea { min-height: 58px; }
.cx-painel-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 22px; }
.cx-painel-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cx-salvo { flex-shrink: 0; display: inline-flex; align-items: center; gap: 5px; font-size: var(--fs-sm); font-weight: 700; color: var(--cx-apoio); }
.cx-salvo.salvo { color: var(--green); }
.cx-salvo.erro { color: var(--red); }

/* Indicador de situação na linha do item */
.cp-status-btn { width: 36px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: none; border: none; padding: 0; }
.cp-status-dot { width: 12px; height: 12px; border-radius: 50%; box-shadow: 0 0 0 3px rgba(0,0,0,.06); }
.cp-status-dot.ativo { background: #3a9d4a; }
.cp-status-dot.encomenda { background: #d99a1e; }
.cp-status-dot.oculto { background: #b5b0a8; }
.cp-margem { margin-left: 6px; padding: 1px 7px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; vertical-align: middle; }
.cp-margem.boa { background: var(--green-bg); color: var(--green); }
.cp-margem.excelente { background: #cdeed2; color: #1b5a24; }
.cp-margem.atencao { background: var(--amber-bg); color: var(--amber-ink); }
.cp-margem.baixa { background: #fde3cf; color: #9a4a00; }
.cp-margem.prejuizo { background: #fde7e5; color: var(--red); }
.cx-margem-linha { display: flex; align-items: center; gap: 7px; padding: 8px 10px; border-radius: var(--cx-ctl); font-size: var(--fs-sm); font-weight: 700; line-height: 1.3; }
.cx-margem-linha.boa { background: var(--green-bg); color: var(--green); }
.cx-margem-linha.excelente { background: #cdeed2; color: #1b5a24; }
.cx-margem-linha.atencao { background: var(--amber-bg); color: var(--amber-ink); }
.cx-margem-linha.baixa { background: #fde3cf; color: #9a4a00; }
.cx-margem-linha.prejuizo { background: #fde7e5; color: var(--red); }
.cx-nota--alerta { color: var(--red); font-weight: 700; }

/* Seletor de situação (segmentado, com destaque que desliza) */
.cx-estado { --cx-fundo: var(--green-bg); --cx-borda: #a8d5ae; position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; border-radius: var(--cx-card); background: var(--bg); border: 1px solid var(--border); }
.cx-estado[data-estado="encomenda"] { --cx-fundo: var(--amber-bg); --cx-borda: #e8c179; }
.cx-estado[data-estado="oculto"] { --cx-fundo: #ececec; --cx-borda: #cfcfcf; }
.cx-estado::before { content: ''; position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc((100% - 16px) / 3); border-radius: var(--cx-ctl); background: var(--cx-fundo); border: 1.5px solid var(--cx-borda); box-shadow: 0 1px 4px rgba(60, 35, 10, .14); transform: translateX(calc(var(--i, 0) * (100% + 4px))); transition: transform .24s cubic-bezier(.3, .7, .2, 1), background var(--t), border-color var(--t); }
.cx-estado-btn { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 58px; padding: 8px 4px; border: none; border-radius: var(--cx-ctl); background: transparent; color: var(--cx-apoio); font-family: inherit; font-weight: 700; font-size: var(--fs-sm); line-height: 1.15; text-align: center; transition: color var(--t); touch-action: manipulation; }
.cx-estado-btn i { font-size: var(--fs-xl); }
.cx-estado-btn.ativo.on { color: var(--green); }
.cx-estado-btn.encomenda.on { color: var(--amber-ink); }
.cx-estado-btn.oculto.on { color: #4a4a4a; }
.cx-estado-dica { margin: 0; font-size: var(--fs-sm); color: var(--cx-apoio); text-align: center; }
@media (prefers-reduced-motion: reduce) { .cx-painel, .cx-estado::before { animation: none; transition: none; } }

/* "Mais pedido": neutro; só a estrela é dourada. Marcado = contorno e fundo dourado suave */
.cx-chip { align-self: flex-start; display: inline-flex; align-items: center; gap: 7px; min-height: 44px; padding: 0 16px; border-radius: var(--r-full); border: 1.5px solid var(--border2); background: var(--surface); color: var(--brown-dark); font-family: inherit; font-weight: 700; font-size: var(--fs-sm); touch-action: manipulation; }
.cx-chip i { color: var(--gold); }
.cx-chip small { font-weight: 500; font-size: var(--fs-sm); color: var(--cx-apoio); }
.cx-chip.on { background: #fff8e6; border-color: var(--gold); }

/* Prévia: como o cliente vê */
.cx-previa { display: flex; flex-direction: column; gap: 6px; }
.cx-previa-rot { font-size: var(--fs-sm); font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: var(--cx-apoio); display: flex; align-items: center; gap: 6px; }
.cx-previa-card { display: flex; align-items: flex-start; gap: 12px; padding: 14px; border-radius: var(--cx-card); background: #fffbfa; border: 1px dashed var(--border2); }
.cx-previa--oculto .cx-previa-card { opacity: .45; }
.cx-previa-avatar { width: 52px; height: 52px; border-radius: 50%; overflow: hidden; flex-shrink: 0; }
.cx-previa-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cx-previa-corpo { flex: 1; min-width: 0; }
.cx-previa-linha1 { display: flex; align-items: baseline; gap: 8px; }
.cx-previa-nome { font-family: 'Cormorant Garamond', 'Gelasio', Georgia, serif; font-weight: 700; font-size: var(--fs-3xl); line-height: 1.15; color: var(--brown-dark); }
.cx-previa-pontos { flex: 1 1 14px; min-width: 14px; border-bottom: 1.5px dotted #d9aeb6; transform: translateY(-4px); }
.cx-previa-preco { font-weight: 700; font-size: var(--fs-md); color: var(--brown-dark); white-space: nowrap; font-variant-numeric: tabular-nums; }
.cx-previa-selos { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 5px; }
.cx-previa-selo { font-size: var(--fs-sm); font-weight: 700; }
.cx-previa-selo--d { color: var(--gold); }
.cx-previa-selo--e { color: var(--amber-ink); }
.cx-previa-desc { margin-top: 5px; font-size: var(--fs-sm); line-height: 1.45; color: var(--cx-apoio); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cx-previa-aviso { font-size: var(--fs-sm); font-weight: 700; color: var(--cx-apoio); display: flex; align-items: center; gap: 6px; }

/* Detalhes recolhíveis */
.cx-detalhes { border: 1px solid var(--border); border-radius: var(--cx-card); background: var(--surface); }
.cx-detalhes > summary { list-style: none; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 14px; cursor: pointer; font-weight: 800; font-size: var(--fs-md); color: var(--brown-dark); }
.cx-detalhes > summary::-webkit-details-marker { display: none; }
.cx-detalhes > summary > span { display: flex; align-items: center; gap: 7px; }
.cx-detalhes > summary > span i { color: var(--gold-dark); }
.cx-detalhes > summary small { flex: 1; font-weight: 500; font-size: var(--fs-sm); color: var(--cx-apoio); }
.cx-detalhes-seta { font-size: var(--fs-sm); color: var(--cx-apoio); transition: transform var(--t); }
.cx-detalhes[open] .cx-detalhes-seta { transform: rotate(180deg); }
.cx-detalhes-corpo { display: flex; flex-direction: column; gap: 12px; padding: 0 12px 12px; }

/* Linhas enxutas: foto/emoji e posição */
.cx-linha-mini { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--cx-card); background: var(--surface); }
.cx-mini-prev { width: 44px; height: 44px; border-radius: var(--cx-ctl); overflow: hidden; flex-shrink: 0; background: var(--gold-bg); display: flex; align-items: center; justify-content: center; font-size: var(--fs-4xl); }
.cx-mini-prev img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cx-mini-btn { flex: 1; min-width: 0; display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 0 12px; border-radius: var(--cx-ctl); border: 1.5px solid var(--border2); background: var(--surface); color: var(--brown-dark); font-weight: 700; font-size: var(--fs-sm); cursor: pointer; }
.cx-icon-btn { width: 44px; height: 44px; border-radius: var(--cx-ctl); border: 1.5px solid var(--border2); background: var(--surface); color: var(--brown-dark); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.cx-icon-btn--perigo { color: var(--red); }
.cx-emojis { display: flex; flex-wrap: wrap; gap: 6px; }
.cx-emoji { width: 44px; height: 44px; border-radius: var(--cx-ctl); border: 1.5px solid var(--border2); background: var(--surface); font-size: var(--fs-3xl); }
.cx-emoji.on { border-color: var(--gold); background: #fff8e6; }
.cx-bloco { display: flex; flex-direction: column; gap: 10px; }
.cx-bloco--lista { gap: 0; }
.cx-bloco-tit { font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); display: flex; align-items: center; gap: 7px; }
.cx-bloco-tit > i { color: var(--gold-dark); font-size: var(--fs-md); }
.cx-origem-descricoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
.cx-origem-descricoes select { width: 100%; min-width: 0; min-height: 40px; }
.cx-foto { display: flex; align-items: center; gap: 14px; }
.cx-foto-prev { width: 92px; height: 92px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: var(--r-lg); background: var(--gold-bg); border: 1px solid var(--gold-light); font-size: var(--fs-7xl); }
.cx-foto-prev img { width: 100%; height: 100%; object-fit: cover; }
.cx-foto-btns { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
.cx-foto-btns .cx-btn-sec { width: 100%; flex: none; }
.cx-emoji-campo input { width: 88px; text-align: center; }
.cx-contador { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cx-textarea { width: 100%; font: inherit; padding: 12px; min-height: 76px; border-radius: var(--r-md); border: 1.5px solid var(--border2); background: var(--bg); color: var(--text); resize: vertical; box-sizing: border-box; }
.cx-painel .input-with-prefix { min-height: 48px; border: 1.5px solid var(--border2); border-radius: var(--r-md); }
.cx-painel .input-with-prefix input { min-height: 46px; }
.cx-ordem { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cx-ordem-lbl { font-size: var(--fs-md); font-weight: 700; color: var(--muted); }
.cx-ordem-btns { display: flex; gap: 8px; }
.cx-ordem-btns .cx-btn-sec { flex: 0 0 auto; }

/* Lista por categoria: título legível, alvos de toque maiores */
.cp-grupos { gap: 20px; }
.cp-grupo-titulo { font-size: var(--fs-xl); font-weight: 800; letter-spacing: 0; text-transform: none; color: var(--brown-dark); }
.cp-grupo-selo-minimo, .cp-grupo-selo-estado { font-size: var(--fs-sm); padding: 3px 9px; }
.cp-grupo-opcoes-btn { width: 40px; height: 40px; font-size: var(--fs-lg); }
.cp-switch-btn { padding: 4px; }
.cp-switch { width: 46px; height: 28px; padding: 3px; }
.cp-switch-bola { width: 22px; height: 22px; }
.cp-switch.on .cp-switch-bola { transform: translateX(18px); }
.cp-item-nome { font-size: var(--fs-xl); max-width: 100%; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.25; }
.cp-item-preco { font-size: var(--fs-lg); }
.cp-item-desc { font-size: var(--fs-sm); white-space: nowrap; display: block; overflow: hidden; text-overflow: ellipsis; }
.cp-tab { padding: 14px 6px; font-size: var(--fs-lg); }
.cp-aba-padrao-btn { min-height: 40px; font-size: var(--fs-sm); padding: 0 14px; }
@media (prefers-reduced-motion: reduce) { .cx-switch, .cx-switch::after, .cx-balcao, .cx-btn-enviar { transition: none; } }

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
.pd-av--atraso { background: var(--red-bg); color: var(--red); }
.pd-av--cancelado { background: var(--cream-deep); color: var(--muted); }
.pd-sub--atraso { color: var(--red); }

/* Detalhe do pedido */
.pd-corpo { padding: 2px 16px max(24px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 12px; }
.pd-hero { display: flex; align-items: center; gap: 12px; padding: 4px 2px 0; }
.pd-hero-av { width: 48px; height: 48px; font-size: var(--fs-3xl); flex-shrink: 0; }
.pd-hero-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pd-hero-txt b { font-size: var(--fs-3xl); font-weight: 900; color: var(--brown-dark); line-height: 1.2; overflow-wrap: anywhere; }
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
.pd-item { display: flex; align-items: flex-start; gap: 10px; padding: 10px 0; border-bottom: 1px dashed var(--border); }
.pd-item:last-child { border-bottom: 0; padding-bottom: 2px; }
.pd-item-qtd { min-width: 30px; font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; color: var(--brown); }
.pd-item-nome { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; font-size: var(--fs-lg); font-weight: 800; color: var(--text); }
.pd-item-nome small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.pd-item-subitens { display: flex; flex-direction: column; gap: 4px; margin: 4px 0 0 10px; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.pd-item-subitens b { margin-right: 4px; }
.pd-item-val { font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); white-space: nowrap; }
.pd-obs { font-size: var(--fs-md); line-height: 1.45; color: var(--text); white-space: pre-wrap; overflow-wrap: anywhere; }
.pd-editor-campos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
.pd-editor-campos label { display: flex; flex-direction: column; gap: 4px; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.pd-editor-campos em { font-style: normal; font-weight: 600; }
.pd-editor-acoes { display: flex; gap: 8px; }
.pd-editor-acoes .cp-acao { flex: 1; justify-content: center; min-height: 44px; }
.pd-acoes { display: flex; flex-direction: column; gap: 8px; }
.pd-acao-principal { width: 100%; justify-content: center; min-height: 48px; font-size: var(--fs-lg); }
.pd-acoes-linha { display: flex; gap: 8px; }
.pd-prod-cab { display: flex; align-items: center; gap: 8px; width: 100%; margin: 0; padding: 0; background: none; border: 0; font: inherit; text-align: left; cursor: pointer; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--brown-mid); }
.pd-prod-cab em { margin-left: auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-style: normal; font-weight: 700; letter-spacing: 0; text-transform: none; color: var(--muted); }
.pd-prod-seta { flex: 0 0 auto; font-size: var(--fs-sm); color: var(--muted); }
.pd-prod-corpo { margin-top: 10px; }
.pd-prod-nota { margin: 0 0 4px; font-size: var(--fs-sm); }
.pd-prod-acoes { display: flex; gap: 8px; margin-top: 12px; }
.pd-prod-linha { flex-wrap: wrap; align-items: center; }
.pd-prod-linha > span:first-child { flex: 1; min-width: 0; color: var(--text); }
.pd-prod-linha small { display: block; font-size: var(--fs-xs); color: var(--muted); font-weight: 600; }
.pd-falta { color: var(--red); }
.pd-produzir-input { width: 58px; height: 34px; text-align: center; border: 1px solid var(--border); border-radius: var(--r-sm); font: 800 var(--fs-xl) var(--mono); color: var(--brown); background: var(--surface); }
.pd-auto-btn { flex-basis: 100%; text-align: right; background: none; border: 0; padding: 2px 0 0; font-size: var(--fs-xs); font-weight: 700; color: var(--brown); text-decoration: underline; }

.pd-item-pronta { color: var(--green); font-weight: 700; }
.pd-prontas { margin-bottom: 12px; padding: 10px 12px; border-radius: var(--r-md); background: var(--green-bg); }
.pd-prontas-tit { font-size: var(--fs-sm); font-weight: 800; color: var(--green); margin-bottom: 4px; }
.pd-pronta-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; font-size: var(--fs-md); font-weight: 600; }
.pd-pronta-linha small { display: block; font-size: var(--fs-xs); color: var(--muted); font-weight: 600; }
.pd-pronta-ctl { display: flex; align-items: center; gap: 10px; }
.pd-pronta-ctl button { width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--border); background: var(--surface); color: var(--brown); }
.pd-pronta-ctl button:disabled { opacity: .35; }
.pd-pronta-ctl b { min-width: 22px; text-align: center; font-family: var(--mono); font-size: var(--fs-xl); }
.pd-aviso-prontas { margin: 8px 0 0; font-size: var(--fs-xs); font-weight: 700; line-height: 1.45; color: var(--brown-dark); }

.pd-prod-acoes .cp-acao { min-height: 46px; min-width: 0; font-size: var(--fs-md); white-space: nowrap; }
.pd-prod-acoes .cp-acao--principal { flex: 1.5; }
.pd-acoes-linha .cp-acao { flex: 1; justify-content: center; min-height: 44px; }
.pd-acoes-linha--perigo { margin-top: 4px; }

/* ── Modal de edição do item ── */
.modo-leitura .cx-estado-btn:not(.on), .modo-leitura .cx-origem-btn:not(.on),
.modo-leitura .cx-emojis, .modo-leitura .cx-mini-btn, .modo-leitura .cx-icon-btn,
.modo-leitura .cp-copiar-btn, .modo-leitura .cp-ia-btn, .modo-leitura .cp-hist-preco-btn { display: none; }
.modo-leitura .cx-estado { display: block; border: 0; background: transparent; padding: 0; }
.modo-leitura .cx-estado::before { display: none; }
.modo-leitura .cx-estado-btn.on { flex-direction: row; justify-content: flex-start; min-height: 0; padding: 1px 0; font-size: var(--fs-lg); color: var(--ink); }
.modo-leitura .cx-chip:not(.on) { display: none; }
.modo-leitura .cx-chip.on { background: transparent; border-color: transparent; padding: 1px 0; min-height: 0; }
.cx-modal { --cx-ctl: 12px; --cx-card: 16px; --cx-apoio: #6b5a48; display: flex; flex-direction: column; gap: 12px; padding: 0 16px 16px; }
.cx-previa--fixa { position: sticky; top: 0; z-index: 5; background: var(--bg); padding: 10px 0 8px; }
.cx-card { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: var(--cx-card); background: var(--surface); }
.cx-card-tit { display: flex; align-items: center; gap: 7px; margin: 0; font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); }
.cx-card-tit > i { color: var(--gold-dark); font-size: var(--fs-md); }
.cx-origem { display: flex; gap: 3px; padding: 3px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--bg); }
.cx-origem-btn { flex: 1; min-height: 36px; border: none; border-radius: var(--r-full); background: transparent; color: var(--muted); font: inherit; font-size: var(--fs-sm); font-weight: 700; }
.cx-origem-btn.on { background: var(--brown-dark); color: var(--cream); }
.cx-avancado { margin-top: 4px; }
.cx-avancado > summary { cursor: pointer; font-size: var(--fs-sm); font-weight: 700; color: var(--cx-apoio); min-height: 36px; display: flex; align-items: center; }

.pd-custos-corpo { margin-top: 6px; }
.pd-custos-sub { margin: 12px 0 2px; font-size: var(--fs-xs); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--accent); }
.pd-linha--insumo { font-size: var(--fs-sm); padding: 7px 0; }
.pd-custos .pd-linha small { font-weight: 600; color: var(--muted); }

.pd-item-kit { color: var(--accent) !important; font-weight: 700 !important; }

.pd-custos-ver { display: flex; align-items: center; gap: 6px; margin: 10px 0 2px; padding: 0; background: none; border: 0; font: inherit; font-size: var(--fs-sm); font-weight: 800; color: var(--accent); cursor: pointer; }
</style>
