<template>
  <div class="cardapio-tab" :class="{ 'cardapio-tab--standalone': props.standalone }">

    <!-- Cabeçalho único nos dois perfis (Admin e vendedor): mesmo
         TelaHeader/BotaoVoltar e título sans padrão, sem identidade
         caderninho nesta tela. O seletor Dia a dia/Festa é a faixa de
         abas .cp-tabs logo abaixo, que também responde a swipe. -->
    <TelaHeader titulo="Cardápio" voltar :ao-voltar="voltarDaEdicao" />

    <div class="cad-body cp-body">

      <!-- ── Ações gerais (fora das abas Festa/Dia a dia) ──
           O envio ao cliente (WhatsApp / abrir o cardápio online / atualizar link) fica no botão
           de compartilhar da TELA CHEIA, para não repetir na edição. -->
      <section class="cx-compartilhar">
        <div class="cx-atalhos">
          <!-- Imprimir e PDF geram a MESMA folha (A4 paisagem, 2 painéis, QR code): um atalho só, e a escolha de saída na folha de opções -->
          <button class="cx-atalho" :disabled="gerandoPdf || balcaoVazio" :title="balcaoVazio ? 'Imprimir indisponível: nenhum item ativo no cardápio' : 'Imprimir cardápio'" @click="folhaImprimirAberta = true">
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

      <!-- Botões flutuantes sempre à mão nesta tela, nos dois perfis:
           publicar as alterações e abrir o cardápio em tela cheia. No
           Admin a tela fica montada escondida (v-show), então só mostra
           com a aba ativa; na Bete (standalone) a tela só existe aberta,
           e s.tab é a aba do Admin — exigir s.tab escondia os dois FABs. -->
      <div v-if="props.standalone || s.tab === 'cardapio'" class="cx-fab-grupo">
        <button type="button" class="cx-fab-publicar" :class="{ 'cx-fab-publicar--pendente': alteracoesPendentes && !publicandoLink }" :disabled="publicandoLink || balcaoVazio"
          :title="balcaoVazio ? 'Publicar indisponível: nenhum item ativo no cardápio' : 'Publicar as alterações (Festa e Dia a dia)'" @click="publicarAlteracoes">
          <i class="fas" :class="publicandoLink ? 'fa-spinner fa-spin' : (linkStatus === 'pronto' && !alteracoesPendentes ? 'fa-circle-check' : 'fa-cloud-arrow-up')"></i>
          <span>{{ publicandoLink ? 'Publicando…' : (linkStatus === 'pronto' && !alteracoesPendentes ? 'Publicado' : 'Publicar') }}</span>
          <span v-if="alteracoesPendentes && !publicandoLink" class="cx-fab-ponto" aria-label="Há alterações não publicadas"></span>
        </button>
        <button type="button" class="cx-fab-tela" title="Abrir cardápio em tela cheia" aria-label="Abrir cardápio em tela cheia" @click="abrirTelaCheiaCardapio">
          <i class="fas fa-expand"></i>
        </button>
      </div>

    <!-- ── Abas do cardápio ── indicador claro de qual cardápio está
         aberto (nome + ícone + traço embaixo), e ao mesmo tempo o "alvo"
         visual do swipe: arrasta o dedo pra esquerda/direita em qualquer
         ponto do conteúdo abaixo pra trocar. Tocar na aba também troca,
         pra quem prefere/usa mouse. -->
    <div v-if="todosGrupos.length" class="cp-tabs cp-tabs--sticky" :style="{ '--cp-seg-count': CARDAPIOS.length, '--cp-seg-index': cardapioAtivoIndex }">
      <span class="cp-tabs-underline"></span>
      <button v-for="c in CARDAPIOS" :key="c.id" class="cp-tab" :class="{ active: cardapioAtivo === c.id }"
        @click="trocarCardapio(c.id)">
        <i class="fas" :class="c.icone"></i> {{ c.label }}
      </button>
    </div>


      <div class="cp-conteudo" @touchstart.passive="onSwipeStart" @touchend="onSwipeEnd">


      <p v-if="todosGrupos.length && !todosItensAtivos.length" class="cp-aviso">
        <i class="fas fa-circle-info"></i> Nenhum item ativo ainda — ative pelo menos uma receita nesta lista pra gerar o cardápio.
      </p>

      <details v-if="itensSemDescricao.length || itensSemFoto.length" class="cp-aviso cp-aviso--cadastro">
        <summary><i class="fas fa-circle-info"></i> Cadastro incompleto neste cardápio: {{ itensSemDescricao.length }} sem descrição · {{ itensSemFoto.length }} sem foto</summary>
        <p v-if="itensSemDescricao.length"><strong>Sem descrição:</strong> {{ itensSemDescricao.map(i => i.nome).join(', ') }}</p>
        <p v-if="itensSemFoto.length"><strong>Sem foto:</strong> {{ itensSemFoto.map(i => i.nome).join(', ') }}</p>
      </details>

      <!-- Mesmo atalho nos dois cardápios: o modal opera sobre a config do
           cardápio aberto (todosGrupos/itemCfg já são do cardapioAtivo). -->
      <button v-if="todosGrupos.length" type="button" class="cp-hoje-btn" @click="hojeAberto = true">
        <i class="fas fa-basket-shopping"></i> O que tenho hoje ({{ todosItensAtivos.length }})
      </button>

      <BaseModal v-if="hojeAberto" title="O que tenho hoje" @close="fecharHoje">
        <div class="cp-hoje">
          <p class="cp-hoje-dica">{{ cardapioAtivo === 'diaadia' ? 'Marque o que você tem para vender.' : 'Marque o que está disponível para encomenda.' }} O cliente só vê o que estiver marcado, depois de publicar.</p>
          <!-- O aviso no topo só é exibido no cardápio Dia a dia online;
               na Festa o campo não teria efeito, então não aparece. -->
          <label v-if="cardapioAtivo === 'diaadia'" class="cp-hoje-aviso"><span>Aviso no topo do cardápio (opcional)</span>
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
          <p v-if="!todosItensAtivos.length" class="cp-hoje-dica">Nada marcado: nenhum item deste cardápio aparece para o cliente.</p>
        </div>
        <template #foot>
          <button type="button" class="cp-hoje-acao" @click="desmarcarTudoHoje">Desmarcar tudo</button>
          <button type="button" class="cp-hoje-acao cp-hoje-acao--publicar" :disabled="publicandoLink || !todosItensAtivos.length" @click="publicarHoje">{{ publicandoLink ? 'Publicando…' : `Publicar (${todosItensAtivos.length})` }}</button>
        </template>
      </BaseModal>

      <!-- ── Busca ── -->
      <div v-if="todosGrupos.length" class="cad-search-bar">
        <div class="cad-search-wrap">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input class="cad-search-input" placeholder="Buscar receita..." v-model="busca">
        </div>
      </div>

      <EstadoVazio v-if="!todosGrupos.length" variante="destaque" icone="fas fa-cookie-bite"
        titulo="Nenhuma receita cadastrada ainda"
        :texto="props.standalone
          ? 'O cardápio nasce das receitas cadastradas pelo Admin. Peça ao Admin para cadastrar as receitas e publicar o cardápio.'
          : 'O cardápio nasce das suas receitas: cadastre a primeira com preço e ela aparece aqui para ativar e publicar.'">
        <button v-if="props.standalone" type="button" class="btn btn-primary" @click="copiarAvisoAdmin">
          <i class="fas fa-copy" aria-hidden="true"></i> Copiar aviso para o Admin
        </button>
        <button v-else type="button" class="btn btn-primary" @click="irParaReceitas">
          <i class="fas fa-book-open" aria-hidden="true"></i> Ir para Receitas
        </button>
      </EstadoVazio>
      <div v-else-if="!gruposFiltrados.length" class="cad-empty">
        <div class="cad-empty-ico"><i class="fas fa-cookie-bite"></i></div>
        <p>Nenhum sabor encontrado.</p>
        <button type="button" class="btn btn-secondary mt-12" @click="busca = ''">Limpar busca</button>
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

      <template v-for="r in [itemAberto]" :key="r.uuid">
        <div class="cx-modal">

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

          <!-- 1 · Situação e destaque. Não migra pro CampoSelecao
               segmented nem pra SecaoFormulario: aqui cada estado tem
               ícone, cor própria, destaque que desliza e dica, e o
               cartão é o .cx-card do editor (a .form-section tem
               margem/raio/título diferentes) — trocar mudaria o visual. -->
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
              <!-- CampoNumero moeda sem rótulo (título com histórico e
                   notas de margem/herança ficam na tela): digitar só
                   alimenta o rascunho precoDraft, confirmarPreco grava
                   no change/blur como antes. mostrar-zero = preço zero
                   aparece "0,00", igual ao maskMoney de antes. -->
              <CampoNumero :model-value="precoExibido(r)" prefixo="R$" moeda mostrar-zero placeholder="0,00"
                @update:model-value="v => precoDraft[r.uuid] = v"
                @change="confirmarPreco(r)" @blur="confirmarPreco(r)" @keyup.enter="e => e.target.blur()" />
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
                <!-- Sem rótulo: o título com ícone e as notas abaixo são
                     da tela; o CampoTexto entra só como controle. -->
                <CampoTexto v-model="itemCfg(r.uuid).nome_exibicao" class="cx-campo cx-campo-nome" placeholder="Automático conforme a categoria" maxlength="70" @change="salvar" />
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
                <!-- Descrição não migra: não há componente de textarea
                     (CampoTexto é <input>), e o contador 140, o seletor
                     de origem e as notas de herança são próprios daqui. -->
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
                      <CampoSelecao class="cx-campo cx-campo-origem" :model-value="origemDescricao(r.uuid, 'digital')" :opcoes="OPCOES_ORIGEM_DESCRICAO"
                        @update:model-value="v => alterarOrigemDescricao(r.uuid, 'digital', v)" />
                    </label>
                    <label class="cp-field">
                      <span class="cx-bloco-tit"><i class="fas fa-file-pdf"></i> PDF impresso</span>
                      <CampoSelecao class="cx-campo cx-campo-origem" :model-value="origemDescricao(r.uuid, 'pdf')" :opcoes="OPCOES_ORIGEM_DESCRICAO"
                        @update:model-value="v => alterarOrigemDescricao(r.uuid, 'pdf', v)" />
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
      </template>

      <!-- Rodapé próprio, sem RodapeSalvar: o editor salva sozinho a
           cada mudança (autosave, status no topo do modal), então
           Cancelar sugeriria desfazer o que já gravou, Salvar seria
           redundante e Excluir não existe aqui (o item é a receita).
           Concluído só fecha, esperando o flush do autosave. -->
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-primary" @click="fecharItem">Concluído</button>
      </template>
    </BaseModal>

    <KitsCardapio v-if="kitsModalAberto" :itens="itensParaKits" @fechar="fecharKits" @salvo="(k, c) => { kitsMontaveis = k; capaKits = c || '' }" @cadastrar-receita="cadastrarReceitaDoKit" />
    <BaseModal v-if="configModalAberto" :title="cardapioAtivoObj ? `Configurações · ${cardapioAtivoObj.label}` : 'Configurações'" @close="configModalAberto = false">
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
                <span class="cx-linha-txt"><strong>Pedido direto pelo WhatsApp</strong><small>Cliente monta o pedido e cai no seu WhatsApp. Fica registrado como pré-pedido pra você confirmar. Vale ao publicar.</small></span>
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
              <button type="button" class="cx-linha-switch" role="switch" :aria-checked="abrirTelaCheiaPadrao" @click="alternarTelaCheiaPadrao">
                <span class="cx-linha-txt"><strong><i class="fas fa-store"></i> Abrir sempre em tela cheia</strong><small>Pra balcão, nos dois cardápios. Pra editar, segure o botão Editar com cadeado por 1s.</small></span>
                <span class="cp-switch" :class="{ on: abrirTelaCheiaPadrao }"><span class="cp-switch-bola"></span></span>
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

    <!-- ══ TELA CHEIA (balcão) ══════════════════════════
         Apresentação em BalcaoCardapio (props/emits); origem, retorno,
         publicação e navegação continuam aqui. -->
    <BalcaoCardapio v-if="telaCheiaAberta" :cardapio-ativo="cardapioAtivo" :html="htmlBalcao"
      :travado="modoBalcaoTravado" :gerando="gerandoPedidoInterativo"
      :publicacao-disponivel="publicacaoDisponivel" :publicando="publicandoLink"
      :vazio="balcaoVazio" :texto-vazio="textoBalcaoVazio" :rotulo-acao-vazia="rotuloAcaoBalcaoVazio"
      @voltar="fecharTelaCheia" @editar="editarDaTelaCheia" @trocar="trocarCardapio"
      @enviar="enviarAoCliente" @abrir-online="abrirCardapioOnline" @atualizar-link="atualizarLinkDaFolha"
      @acao-vazio="acaoBalcaoVazio" />

    <!-- ══ PEDIDOS (só Bete standalone) ═════════════════
         No Admin, Pedidos é tela própria (TabPedidos). Aqui a lista
         só abre como janela dentro da Caderneta da Bete.
         Lista/detalhe/ações em PedidosCardapio (props/emits). -->
    <PedidosCardapio v-if="pedidosPainelAberto" ref="pedidosRef"
      :publicando-no-servidor="publicandoNoServidor" :kits="kitsMontaveis"
      @fechar="fecharPainelPedidos" @novo-pedido="novoPedido('pedidos')" @pedir-admin="copiarAvisoAdmin"
      @ver-producao="verProducao" @sincronizar="sincronizarDepois(true)" />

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
import { useConfirm } from '../composables/useConfirm.js'
import { montarSnapshotCustoPedido } from '../modules/snapshotCustoPedido.js'
import { ref, reactive, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useStore } from '../store.js'
import { normalizar, maskMoney, parseMoney, logoLeve } from '../utils.js'
import {
  carregarConfigCardapio, carregarConfigOutroCardapio, configExibicaoComHeranca, salvarConfigCardapio, ITEM_DEFAULT, CARDAPIOS,
  carregarAbaPadraoCardapio, salvarAbaPadraoCardapio,
  montarItensCardapio, agruparPorCategoria, CATEGORIA_19G_DIAADIA, redimensionarImagem, pesoUnitarioDaReceita,
  gerarPdfCardapioCompacto, montarMarkdownCardapio,
  gerarHtmlPedidoInterativo, dadosPixDoCardapio, compartilharArquivo, extrairTelefoneDeTexto,
  garantirFontesCarregadas,
} from '../composables/useCardapio.js'
import { linkDoCardapioProprio } from '../services/linkCardapio.js'
import { dominioPublico } from '../services/dominioPublico.js'
import { carregarConfigD1, d1Configurado, publicarCardapioD1 } from '../services/d1Publish.js'
import { caberNoServidor } from '../services/htmlLeve.js'
import { externalizarImagensCardapio } from '../services/fotosCardapioR2.js'
import { carregarPrefsEtiquetas, lerCalibracao } from '../composables/useEtiquetasPdf.js'
import { db, configGet, configSet, salvarPedidoCardapio } from '../db.js'
import { CHAVE_SESSAO } from '../services/syncServidor.js'
import BaseModal from '../components/BaseModal.vue'
import BalcaoCardapio from '../components/cardapio/BalcaoCardapio.vue'
import KitsCardapio from '../components/cardapio/KitsCardapio.vue'
import PedidosCardapio from '../components/cardapio/PedidosCardapio.vue'
import { useCapaFotos } from '../composables/useCapaFotos.js'
import TelaHeader from '../components/TelaHeader.vue'
import CampoTexto from '../components/ui/CampoTexto.vue'
import CampoNumero from '../components/ui/CampoNumero.vue'
import CampoSelecao from '../components/ui/CampoSelecao.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import { carregarKits, carregarCapaKits } from '../modules/kitsMontaveis.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { nivelMargem, MARGEM_NIVEIS } from '../modules/margem.js'

const s = useStore()

// Quando usado dentro do perfil da Bete (embutido na tela dela, sem o menu
// "Mais" do Yves), o componente é montado/desmontado a cada navegação —
// diferente do perfil "ym", onde fica sempre montado (v-show) e a aba ativa
// é controlada por s.tab. standalone=true avisa que "montou = a pessoa
// acabou de entrar aqui agora", sem precisar checar s.tab.
// Só `standalone` continua prop (contexto de montagem, não intenção):
// COMO abrir — edição, hoje, pedidos, kits, novo pedido, publicar —
// chega como pedido tipado da store (s.navegar / consumirPedidoNavegacao),
// consumido uma vez em receberPedidoCardapio, na primeira montagem e nas
// visitas seguintes pelo mesmo caminho.
const props = defineProps({
  standalone: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar'])
const confirmar = useConfirm()

const R$ = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const config = reactive({ nome_cardapio: '', subtitulo: 'Chocolates Artesanais', mensagem_rodape: 'Peça já e encomende o seu! 🍫', abrir_tela_cheia_padrao: false, pedido_direto_whatsapp: false, pagamento_ativo: true, antecedencia_dias: 2, sinal_ativo: true, sinal_texto: 'Encomendas confirmadas mediante pagamento de um sinal. Após a confirmação, o sinal não é reembolsável, pois é usado para a compra dos insumos da sua encomenda.', taxa_entrega: 0, categorias_min: {}, categorias_img: {}, mostrar_foto_itens: true, mostrar_descricao_itens: true, mostrar_peso: false, destacar_lucrativos: true, barra_progresso_minimo: false, itens: {} })
const cardapioAtivo = ref('festa') // 'festa' | 'diaadia' — cada um é um cardápio 100% independente (itens, capa, regras, link)
const abaPadrao = ref('festa') // qual dos dois abre por padrão ao entrar aqui (configurável em "Mais opções")
// Outro cardápio, só pra herança de exibição (descrição/foto/nome vazios aqui
// herdam de lá; preço nunca) e pra trava do balcão, que vale pros dois.
// Recarregado junto com o cardápio aberto (carregarCardapioAtivo).
const configOutro = ref(null)
const cardapioAtivoIndex = computed(() => Math.max(0, CARDAPIOS.findIndex(c => c.id === cardapioAtivo.value)))
// Objeto completo (label + ícone) do cardápio ativo — usado pra deixar
// claro, no título do modal de Configurações, qual dos dois está sendo
// editado (cada um tem capa/prazo/sinal/link totalmente independentes).
const cardapioAtivoObj = computed(() => CARDAPIOS.find(c => c.id === cardapioAtivo.value))
const kitsModalAberto = ref(false)
// Veio pelo atalho "Montar kit" (pedido modo 'kits' da Bete): fechar
// volta direto pra Caderneta, sem cair no editor nesta visita.
let kitsVeioDeAtalho = false
// Fechar o cadastro de kits daqui: botão Kits do editor só fecha a
// janela e volta ao editor; atalho da Bete volta direto pra Caderneta.
// (No Admin, o item "Montar Kits" do menu é a tela TabKits, que fecha
// com o voltar comum — não passa por aqui.)
function fecharKits() {
  kitsModalAberto.value = false
  if (props.standalone && kitsVeioDeAtalho) { kitsVeioDeAtalho = false; emit('fechar') }
}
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
// Status do link nesta sessão: 'idle' → 'publicando' → 'pronto'. O servidor
// vale na hora (sem deploy), então não há contagem de propagação.
const linkStatus = ref('idle')
const opcoesGrupoAberto = ref(null)
const novoNomeCategoria = ref('')

// Renomeia a categoria pra todos os itens do grupo (ativos e ocultos). O nome
// fica salvo como "adereço" de cada item (cfg.categoria) — só vale pra este
// cardápio, sem mexer na categoria da receita em si (usada nas outras abas).
// Como o nome exibido (categoriaExibicao) é a mesma fonte usada no PDF, na
// imagem, na tela cheia, no link publicado, renomear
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
// Publicação é só no servidor (D1): sem a chave configurada neste aparelho
// não há publicação nem link do cliente — nunca um endereço reserva.
// Sessão do servidor (login novo) também prova o link desta confeitaria,
// mas publicar continua exigindo a chave neste aparelho.
const configD1 = ref(null)
const sessaoServidor = ref(null)
const publicandoNoServidor = computed(() => d1Configurado(configD1.value))
// Link único para enviar ao cliente: /pedido (página onde ele escolhe entre Dia a dia e Festa).
const urlLinkAtual = computed(() => linkDoCardapioProprio({
  dominio: dominioPublico() || globalThis.location?.origin || '',
  configD1: configD1.value,
  sessao: sessaoServidor.value,
}))
const publicacaoDisponivel = computed(() => publicandoNoServidor.value)

const busca = ref('')
const expandido = ref(null)
// Situação do item: Ativo / Sob encomenda / Oculto (mapeia os campos ativo e sob_encomenda)
const OPCOES_ESTADO = [
  { id: 'ativo',     label: 'Ativo',         icone: 'fa-eye',       dica: 'Aparece no cardápio, pronta entrega.' },
  { id: 'encomenda', label: 'Sob encomenda', icone: 'fa-clock',     dica: 'Aparece com aviso e o prazo das Configurações.' },
  { id: 'oculto',    label: 'Oculto',        icone: 'fa-eye-slash', dica: 'Não aparece para o cliente (continua cadastrado).' },
]
const EMOJIS_ITEM = ['🍫', '🍬', '🍰', '🧁', '🍪', '🎂', '🍓', '🥜', '🍯', '☕', '🥥', '🎁']
// Origem da descrição no Avançado (Digital/PDF): opções dos dois selects
const OPCOES_ORIGEM_DESCRICAO = [
  { valor: 'receita', rotulo: 'Descrição de Receitas' },
  { valor: 'cardapio', rotulo: 'Personalizada neste cardápio' },
]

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
// Intenção da entrada atual (modo do último pedido consumido): quem
// chegou por atalho — Editar/Hoje do Painel, Pedidos/Kits da Bete —
// NÃO quer o balcão automático por cima. Registrada em
// receberPedidoCardapio no ato do consumo e consultada pela abertura
// automática (watch da aba e decisão do onMounted): sem isso, a
// abertura dependia da ordem em que os watchers disparam e de o
// onMounted terminar de carregar — se a carga demorava/falhava, o
// pedido ficava aguardando e o balcão abria no lugar da edição
// (bug relatado: "Editar cardápio" chamava o cardápio). Limpa ao
// sair da aba, fechar a tela cheia ou fechar o Hoje.
let intencaoEntrada = null
const MODOS_SEM_BALCAO_AUTOMATICO = ['edicao', 'hoje', 'pedidos', 'kits', 'novo-pedido']
function intencaoBloqueiaBalcao() {
  if (MODOS_SEM_BALCAO_AUTOMATICO.includes(intencaoEntrada)) return true
  // Pedido ainda pendente (watch do destino ainda não disparou): o
  // navegar registra o pedido ANTES de trocar de aba, então ele já
  // está aqui quando o watch da aba roda.
  const pendente = s.pedidoNavegacao
  return pendente?.destino === 'cardapio' && MODOS_SEM_BALCAO_AUTOMATICO.includes(pendente.modo)
}
// true enquanto a tela cheia é um NOVO PEDIDO (FAB do Painel ou "+" da
// lista de Pedidos). A ORIGEM fica guardada junto: voltar sem finalizar
// retorna pra onde chamou (Painel → Painel, Pedidos → Pedidos) — sem
// isso o FAB do Painel caía em Pedidos e o "+" de lá reabria o balcão
// num vai-e-volta sem fim. Finalizar, esse sim, sempre cai na lista de
// Pedidos (é onde o pedido recém-salvo aparece). Tela cheia aberta como
// cardápio (mostrar pro cliente) não entra aqui e continua voltando pro
// Painel/dashboard, como antes.
const novoPedidoEmAndamento = ref(false)
const origemNovoPedido = ref(null) // 'painel' | 'pedidos' | null
// Origem da EDIÇÃO aberta pelo "Editar" da tela cheia do cardápio
// (balcão mostrando pro cliente, não novo pedido): voltar da edição —
// seta do cabeçalho ou voltar do Android — reabre a tela cheia como
// estava (mesmo cardápio ativo, trava de volta), em vez de cair no
// Painel pelo histórico. Edição aberta por outro caminho (aba Cardápio
// direto, novo pedido do FAB/"+", Bete standalone) não registra nada
// aqui e mantém o retorno de sempre.
const origemEdicao = ref(null) // 'balcao' | null
// A origem de retorno também vive FORA do componente, na store
// (s.origemRetorno, registrada pelo navegar modo 'edicao' origem
// 'balcao'): no Admin, trocar de perfil/aba pode desmontar e remontar
// esta tela e as refs locais se perdem — era o voltar da edição caindo
// no Painel só no Admin. Guarda cardápio ativo e o novo pedido em curso
// pra voltar reabrir a tela cheia exatamente como estava.
function limparOrigemEdicao() {
  origemEdicao.value = null
  s.limparOrigemRetorno()
}
function restaurarOrigemEdicao() {
  const retorno = s.origemRetorno
  if (retorno?.destino !== 'cardapio' || retorno.origem !== 'balcao') return false
  const dados = retorno.params || {}
  origemEdicao.value = 'balcao'
  if (dados.cardapio) cardapioAtivo.value = dados.cardapio
  novoPedidoEmAndamento.value = !!dados.novoPedido
  origemNovoPedido.value = dados.origemNovoPedido || null
  return true
}
let timerRetornoPedidos = null
function cancelarRetornoPedidos() {
  clearTimeout(timerRetornoPedidos)
  timerRetornoPedidos = null
}

// Proteção do modo balcão: com "Abrir sempre em tela cheia" ligado, o
// botão continua chamando Editar, mas com cadeado — segurar 1s destrava
// e já abre a edição; toque curto só mostra o aviso, sem destravar.
// A preferência é do APARELHO, não de cada cardápio: vale se estiver
// ligada em qualquer um dos dois. Antes ela era lida só da config do
// cardápio ativo — trocar Padrão → Festa (config sem a trava) destravava
// o Editar sem segurar 1s. Ligar/desligar grava nos dois (ver
// alternarTelaCheiaPadrao), então os dois nunca divergem de novo.
const abrirTelaCheiaPadrao = computed(() =>
  !!(config.abrir_tela_cheia_padrao || configOutro.value?.abrir_tela_cheia_padrao))
// A trava é só esta preferência: segurar 1s no componente emite
// "editar" e abre a edição; voltar da edição reabre o balcão com a
// trava de volta (a preferência não muda).
const modoBalcaoTravado = computed(() => abrirTelaCheiaPadrao.value)
const hojeAberto = ref(false)

// "Fechar" (X) sai de vez da tela cheia — direto pro painel/dashboard, sem
// passar pela edição do cardápio. "Editar" (o outro botão) só fecha a tela
// cheia e deixa a pessoa na edição, como já era antes.
function sairDaTelaCheia() {
  if (props.standalone) emit('fechar')
  else s.setTab('painel')
}

// Botão voltar da barra (seta) e voltar do Android. Novo pedido volta
// pra ORIGEM real (Painel → Painel, Pedidos → lista); cardápio em tela
// cheia sai pro Painel/dashboard, como antes.
function fecharTelaCheia() {
  intencaoEntrada = null // saiu do balcão: próxima entrada normal abre como sempre
  limparOrigemEdicao() // saiu do balcão: nenhuma edição pendente de retorno
  if (novoPedidoEmAndamento.value) {
    if (!props.standalone && origemNovoPedido.value === 'painel') {
      cancelarRetornoPedidos()
      novoPedidoEmAndamento.value = false
      origemNovoPedido.value = null
      telaCheiaAberta.value = false
      s.setTab('painel')
      return
    }
    voltarParaPedidos()
    return
  }
  telaCheiaAberta.value = false
  sairDaTelaCheia()
}

// "Editar" fecha a tela cheia e cai na edição do cardápio ATIVO (se
// estava na Festa, edita a Festa). Não basta fechar: quando a tela cheia
// abriu pelo FAB do Painel ou pelo "+" de Pedidos, a aba por baixo NÃO é
// 'cardapio' (o componente fica montado escondido, só a tela cheia via
// Teleport aparece) — fechar sem trocar a aba caía no Painel. Na Bete
// (standalone) o editor já está por baixo, é só fechar. O novo pedido
// acaba aqui (voltar depois não deve cair em Pedidos por origem velha).
// Vindo do balcão (cardápio em tela cheia, não novo pedido), registra a
// origem: voltar da edição reabre a tela cheia em vez de ir ao Painel.
let suprimirAberturaAutomatica = false // Editar trocando a aba não reabre a tela cheia
function editarDaTelaCheia() {
  // Veio da tela cheia — balcão ou novo pedido (FAB do Painel no Admin,
  // caminho em que a origem não era registrada e o voltar caía no
  // Painel): registra sempre, como pedido modo 'edicao' origem 'balcao'
  // (a store retém a origem de retorno fora do componente). O novo
  // pedido em curso vai nos params e volta junto ao reabrir a tela cheia.
  cancelarRetornoPedidos()
  origemEdicao.value = 'balcao'
  pedidosPainelAberto.value = false
  telaCheiaAberta.value = false
  if (!props.standalone && s.tab !== 'cardapio') suprimirAberturaAutomatica = true
  s.navegar('cardapio', {
    modo: 'edicao',
    origem: 'balcao',
    params: {
      cardapio: cardapioAtivo.value,
      novoPedido: novoPedidoEmAndamento.value,
      origemNovoPedido: origemNovoPedido.value,
      standalone: props.standalone,
    },
  })
}

// Voltar da edição (seta do cabeçalho e voltar do Android): quem entrou
// pelo "Editar" do balcão retorna à tela cheia como estava — mesmo
// cardápio ativo (cardapioAtivo não muda) e com a trava de volta
// (a preferência continua ligada: pra editar de novo, segurar 1s). Sem origem
// registrada, é o voltar de sempre (um passo do histórico / Painel).
function voltarDaEdicao() {
  if (origemEdicao.value !== 'balcao') {
    if (props.standalone) return emit('fechar') // Bete: dashboard
    return s.voltar()
  }
  limparOrigemEdicao()
  telaCheiaAberta.value = true
}
// O voltar do Android na edição vinda do balcão faz o mesmo que a seta.
// Registrado como camada: modal/folha aberto por cima fecha primeiro.
useVoltarAndroid(
  computed(() => origemEdicao.value === 'balcao' && !telaCheiaAberta.value && (props.standalone || s.tab === 'cardapio')),
  voltarDaEdicao
)
// Saiu da aba Cardápio por outro caminho (barra de baixo, atalho): a
// origem do balcão não fica pendurada pra um voltar futuro reabrir a
// tela cheia do nada.
watch(() => s.tab, (aba) => {
  if (!props.standalone && aba !== 'cardapio') { limparOrigemEdicao(); intencaoEntrada = null }
})

function abrirTelaCheiaCardapio() {
  cancelarRetornoPedidos()
  novoPedidoEmAndamento.value = false
  origemNovoPedido.value = null
  limparOrigemEdicao()
  telaCheiaAberta.value = true
}

// "Voltar" do Android = mesmo que a seta da barra, sem precisar abrir a barra.
// (O botão "Editar" só fecha a tela cheia e continua na edição — não passa por aqui.)
useVoltarAndroid(telaCheiaAberta, fecharTelaCheia)

onMounted(async () => {
  // Pedido de navegação da primeira montagem: já foi consumido uma vez
  // por receberPedidoCardapio (watch immediate no setup) e está
  // aguardando a tela ficar pronta. Captura SÍNCRONA antes de qualquer
  // await — a decisão de abrir o balcão no fim deste onMounted usa o
  // modo capturado, não relê estado já consumido (era o bug do atalho
  // "Editar cardápio" caindo no balcão só na primeira vez).
  const pedidoInicial = pedidoAguardandoPronto
  garantirFontesCarregadas() // dispara em paralelo, sem bloquear — só "esquenta" o cache
  // try/finally: se qualquer carga falhar, a tela ainda fica "pronta" e
  // o pedido aguardando é aplicado — sem isso cardapioPronto ficava
  // false pra sempre, todo atalho seguinte (Editar/Hoje) caía no
  // aguardando sem aplicar e o watch da aba abria o balcão no lugar.
  try {
    abaPadrao.value = await carregarAbaPadraoCardapio()
    const irHoje = pedidoInicial?.modo === 'hoje' || intencaoEntrada === 'hoje'
    cardapioAtivo.value = irHoje ? 'diaadia' : abaPadrao.value
    // Remontou no meio de uma edição vinda do balcão (Admin): restaura a
    // origem/cardápio e NÃO reabre a tela cheia por cima da edição.
    // Atalho "Editar cardápio" do Painel (modo 'edicao', outra origem)
    // vence origem velha: edição direta e voltar retorna ao Painel.
    const edicaoDireta = pedidoInicial?.modo === 'edicao' && pedidoInicial.origem !== 'balcao'
    const edicaoDoBalcao = !edicaoDireta && (props.standalone || s.tab === 'cardapio') && restaurarOrigemEdicao()
    if (edicaoDireta) limparOrigemEdicao()
    await carregarCardapioAtivo()
    configD1.value = await carregarConfigD1().catch(() => null)
    sessaoServidor.value = await configGet(CHAVE_SESSAO, null).catch(() => null)
    await nextTick()
    // Modo "mostrar pro cliente": abre direto na tela cheia. Pedido com
    // intenção pula esse modo — a pessoa veio de outra tela justamente
    // pra editar/ver pedidos/hoje/kits ou lançar um novo pedido. A
    // intenção registrada (ou pedido ainda pendente) barra a abertura,
    // tenha o pedido chegado antes ou durante os awaits acima.
    if (abrirTelaCheiaPadrao.value && !edicaoDoBalcao && (props.standalone || s.tab === 'cardapio')
      && !intencaoBloqueiaBalcao()) {
      telaCheiaAberta.value = true
    }
  } finally {
    // Pronta: aplica o pedido aguardando (mesmo aplicarPedidoCardapio
    // das visitas seguintes — um caminho só pra primeira vez e pras
    // outras), mesmo se a carga acima falhou.
    cardapioPronto = true
    const aguardando = pedidoAguardandoPronto
    pedidoAguardandoPronto = null
    if (aguardando) aplicarPedidoCardapio(aguardando)
  }
})

// ── Pedidos do balcão ───────────────────────────────────────────────────
// A tela cheia roda o cardápio interativo dentro de um <iframe>. Quando o
// pedido é finalizado por lá (modo balcão), o próprio HTML manda um
// postMessage pro app pai — é assim que o pedido chega até aqui pra ser
// salvo no banco local (o iframe não tem acesso direto ao IndexedDB do app).
const pedidosPainelAberto = ref(false)
// Chegou direto pelo atalho "Pedidos" da Bete (pedido modo 'pedidos'
// standalone): fechar volta pra Caderneta, não pro editor.
let pedidosVeioDeAtalho = false
const pedidosRef = ref(null) // PedidosCardapio montado (recarregar a lista)

// Custo + quebra do kit gravados na venda (snapshot aditivo; pedido antigo
// sem ele usa o cálculo atual na tela). Nunca vai pro cliente.
async function snapshotCusto(pedido) {
  try {
    kitsMontaveis.value = await carregarKits().catch(() => kitsMontaveis.value)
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
    s.notify?.(`Pedido de ${pedido.clienteNome || 'balcão'} salvo!`, 'success', 2500)
    if (novoPedidoEmAndamento.value) {
      // Deixa a tela de sucesso do balcão aparecer e volta pra lista de
      // Pedidos (voltar/Editar nesse meio cancela o retorno agendado).
      cancelarRetornoPedidos()
      timerRetornoPedidos = setTimeout(() => {
        if (novoPedidoEmAndamento.value) voltarParaPedidos()
      }, 1700)
    } else if (pedidosPainelAberto.value) await pedidosRef.value?.atualizarLista() // janela local (Bete); no Admin a TabPedidos remonta/recarrega ao entrar
  } catch {
    s.notify?.('Não deu pra salvar o pedido — tente de novo.', 'error')
  }
}
window.addEventListener('message', onMensagemJanela)
onUnmounted(() => window.removeEventListener('message', onMensagemJanela))

// Abrir monta o PedidosCardapio, que carrega a lista e busca os pedidos
// do site ao montar; já aberto (atalho tocado de novo), pede recarregar.
function abrirPainelPedidos() {
  const jaAberto = pedidosPainelAberto.value
  pedidosPainelAberto.value = true
  if (jaAberto) pedidosRef.value?.recarregar()
}

// Fim do novo pedido finalizado (ou voltar vindo de Pedidos): fecha a
// tela cheia e cai na lista de Pedidos já recarregada. Na Bete
// (standalone) reabre a janela local; no Admin cai na tela Pedidos
// (TabPedidos) — vindo de outra aba ela remonta e recarrega sozinha;
// já estando nela ("+" da lista, a aba não trocou), o aviso faz a
// lista reler o banco e o pedido recém-salvo aparece sem remontar.
// Voltar vindo do Painel não passa por aqui.
function voltarParaPedidos() {
  cancelarRetornoPedidos()
  novoPedidoEmAndamento.value = false
  origemNovoPedido.value = null
  limparOrigemEdicao()
  telaCheiaAberta.value = false
  if (props.standalone) { abrirPainelPedidos(); return }
  if (s.tab === 'pedidos') window.dispatchEvent(new Event('pedidos:atualizados'))
  else s.setTab('pedidos')
}

// Se chegou aqui direto pelo atalho "Pedidos" da Bete, "Voltar" leva
// de volta pra Caderneta — a pessoa nunca esteve no editor nesta
// visita, então cair lá seria confuso. Sem atalho, só fecha a janela.
// (No Admin este painel nem abre: Pedidos é a tela TabPedidos, e o
// voltar dela é o guard comum da pilha — sem registro duplicado aqui,
// porque pedidosPainelAberto nunca liga fora do standalone.)
function fecharPainelPedidos() {
  pedidosPainelAberto.value = false
  if (!pedidosVeioDeAtalho) return
  pedidosVeioDeAtalho = false
  if (props.standalone) emit('fechar') // Bete: dashboard
}
useVoltarAndroid(pedidosPainelAberto, fecharPainelPedidos)

// Novo pedido: venda de balcão (tela cheia do cardápio), como antes —
// vindo do "+" da lista ('pedidos') ou do FAB do Painel ('painel').
// Voltar sem finalizar retorna à origem; finalizar cai em Pedidos.
function novoPedido(origem = 'pedidos') {
  cancelarRetornoPedidos()
  novoPedidoEmAndamento.value = true
  origemNovoPedido.value = origem
  limparOrigemEdicao()
  // Fechar o painel desmonta PedidosCardapio (detalhe fecha junto).
  pedidosPainelAberto.value = false
  telaCheiaAberta.value = true
}

// "Ver produção" do detalhe do pedido (janela da Bete): fecha e cai na Produção.
// No Admin quem trata é a TabPedidos, com o mesmo destino.
function verProducao() {
  fecharPainelPedidos()
  s.producaoVisao = 'pendentes'
  s.setTab('producao')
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
    // Veio do "Editar" da tela cheia (aberta pelo FAB do Painel ou pelo
    // "+" de Pedidos): a intenção é editar, não reabrir o balcão.
    if (suprimirAberturaAutomatica) { suprimirAberturaAutomatica = false; return }
    // Pedido com intenção (Editar/Hoje do Painel, Pedidos/Kits): NÃO
    // abre o balcão — nem por um instante. Antes esta abertura ligava
    // a tela cheia e confiava que o watch do pedido fecharia logo em
    // seguida; se ele não aplicava (tela ainda carregando), o balcão
    // ficava no lugar da edição. A intenção/pedido pendente barra aqui.
    if (intencaoBloqueiaBalcao()) return
    if (abrirTelaCheiaPadrao.value) telaCheiaAberta.value = true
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
async function alternarGrupo(grupo) {
  const estaOculta = grupoEstado(grupo) === 'oculta'
  if (!estaOculta) {
    const ativos = grupo.itens.filter(i => itemCfg(i.uuid).ativo).length
    const ok = await confirmar.ask(
      `Ocultar a categoria "${grupo.categoria}"? Os ${ativos} ${ativos === 1 ? 'item ligado fica desligado' : 'itens ligados ficam desligados'} neste cardápio e ${ativos === 1 ? 'some' : 'somem'} do site na próxima publicação. Religar pelo mesmo interruptor liga todos os itens da categoria.`,
      { title: 'Ocultar categoria', icon: 'fas fa-eye-slash', type: 'warning', confirmLabel: 'Ocultar categoria', cancelLabel: 'Manter como está' }
    )
    if (!ok) return
  }
  grupo.itens.forEach(i => { itemCfg(i.uuid).ativo = estaOculta })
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

// Edição do item em modal (abre editando, salva sozinha a cada mudança):
// `expandido` guarda o uuid do item aberto (null = fechado)
function abrirItem(uuid) { expandido.value = uuid }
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
  const mudam = grupo.itens.filter(item => precoExibido(item) !== preco)
  if (!mudam.length) {
    s.notify?.(`Todos os itens de "${grupo.categoria}" já estão a ${R$(preco)}.`)
    return
  }
  const ok = await confirmar.ask(
    `Aplicar ${R$(preco)} a todos os ${grupo.itens.length} ${grupo.itens.length === 1 ? 'item' : 'itens'} de "${grupo.categoria}"? O preço atual de ${mudam.length} ${mudam.length === 1 ? 'item é substituído' : 'itens é substituído'} (dá pra ajustar algum item específico depois).`,
    { title: 'Preço em massa', icon: 'fas fa-tags', type: 'warning', confirmLabel: `Aplicar a ${grupo.itens.length} ${grupo.itens.length === 1 ? 'item' : 'itens'}`, cancelLabel: 'Voltar' }
  )
  if (!ok) return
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
// Pendência de publicação é global (store): edição em Receitas ou preço
// dentro do item também marca, não só salvar aqui no Cardápio.
const alteracoesPendentes = computed(() => s.publicacaoPendente)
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
      s.marcarPublicacaoPendente()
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

// "Abrir sempre em tela cheia" é do aparelho, não de cada cardápio:
// ligar/desligar grava a mesma escolha nos dois, pra trava do Editar
// não sumir ao trocar Padrão ⇄ Festa.
async function alternarTelaCheiaPadrao() {
  const novo = !abrirTelaCheiaPadrao.value
  config.abrir_tela_cheia_padrao = novo
  salvar()
  const outroId = CARDAPIOS.find(c => c.id !== cardapioAtivo.value)?.id
  if (outroId && configOutro.value) {
    configOutro.value = { ...configOutro.value, abrir_tela_cheia_padrao: novo }
    try {
      await salvarConfigCardapio(outroId, JSON.parse(JSON.stringify(configOutro.value)))
      sincronizarDepois()
    } catch {
      s.notify?.('Não foi possível salvar nos dois cardápios. Tente de novo.', 'error')
    }
  }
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
// configOutro é declarado junto do config (topo do script): a trava do
// balcão e a herança leem ele.
const outroCardapioLabel = computed(() => CARDAPIOS.find(c => c.id !== cardapioAtivo.value)?.label || 'outro cardápio')
const configEfetiva = computed(() => configExibicaoComHeranca(config, configOutro.value))
const herdado = (r, campo) => !!r?.herdados?.includes(campo)
watch([cardapioAtivo, kitsModalAberto, telaCheiaAberta], carregarConfigFesta, { immediate: true })
watch(telaCheiaAberta, (aberta) => {
  if (!aberta) return
  carregarKits().then(k => { kitsMontaveis.value = k }).catch(() => {})
  carregarCapaKits().then(c => { capaKits.value = c }).catch(() => {})
})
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

// Balcão zerado (nenhum item ativo com preço neste cardápio): a tela cheia
// mostra estado vazio com aviso + ação e o Compartilhar desabilita, em vez
// da página em branco. A ação depende do perfil e do que falta: sem
// receita, cadastrar; com receita oculta/sem preço, ativar no editor;
// Bete (standalone) pede ao Admin.
const balcaoVazio = computed(() => todosItensAtivos.value.length === 0)
const temReceitaElegivel = computed(() => s.receitas.some(r => !r.eh_intermediaria && !r.exemplo))
const textoBalcaoVazio = computed(() => {
  if (props.standalone) return 'Nenhum item ativo neste cardápio ainda, por isso não dá para compartilhar. Peça ao Admin para cadastrar as receitas e publicar o cardápio.'
  return temReceitaElegivel.value
    ? 'Suas receitas ainda não estão ativas com preço neste cardápio, por isso não dá para compartilhar. Ative os itens no editor e publique.'
    : 'Cadastre uma receita com preço para ela aparecer aqui. Depois é só publicar e compartilhar o link com os clientes.'
})
const rotuloAcaoBalcaoVazio = computed(() => {
  if (props.standalone) return 'Copiar aviso para o Admin'
  return temReceitaElegivel.value ? 'Ativar itens no editor' : 'Cadastrar receita'
})
function acaoBalcaoVazio() {
  if (props.standalone) { copiarAvisoAdmin(); return }
  if (temReceitaElegivel.value) { editarDaTelaCheia(); return }
  telaCheiaAberta.value = false
  s.navegar('receitas', { modo: 'nova-receita', origem: 'cardapio' })
}

// Editor zerado (Admin): Receitas já abrindo o cadastro da primeira.
function cadastrarReceitaDoKit() {
  kitsModalAberto.value = false
  if (props.standalone) { copiarAvisoAdmin(); return }
  irParaReceitas()
}

function irParaReceitas() {
  s.navegar('receitas', { modo: 'nova-receita', origem: 'cardapio' })
}

// Bete sem receita/cardápio: ela não cadastra — a ação é levar o pedido
// pronto pro Admin (copia o texto pra colar no WhatsApp dele).
async function copiarAvisoAdmin() {
  const texto = 'Oi! No meu aparelho o cardápio ainda está vazio: não há receita cadastrada para vender. Você consegue cadastrar as receitas e publicar o cardápio? Depois eu sincronizo aqui. Obrigada!'
  try {
    await navigator.clipboard.writeText(texto)
    s.notify?.('Aviso copiado! Cole na conversa com o Admin.', 'success')
  } catch {
    s.notify?.('Não consegui copiar. Peça ao Admin para cadastrar as receitas e publicar o cardápio.', 'warning')
  }
}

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

async function ordenarPorPreco(grupo) {
  const grupoCompleto = todosGrupos.value.find(g => g.categoria === grupo.categoria)
  if (!grupoCompleto) return
  const itens = [...grupoCompleto.itens].sort((a, b) =>
    precoExibido(a) - precoExibido(b) || a.nome.localeCompare(b.nome, 'pt-BR')
  )
  if (itens.every((item, i) => item.uuid === grupoCompleto.itens[i].uuid)) {
    s.notify?.(`"${grupo.categoria}" já está do menor ao maior preço.`)
    return
  }
  const ok = await confirmar.ask(
    `Ordenar "${grupo.categoria}" do menor ao maior preço? A ordem atual dos ${itens.length} itens é substituída.`,
    { title: 'Ordenar por preço', icon: 'fas fa-arrow-down-1-9', type: 'warning', confirmLabel: 'Ordenar por preço', cancelLabel: 'Manter ordem' }
  )
  if (!ok) return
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
      linkOnline: urlLinkAtual.value,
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
      config: configEfetiva.value, grupos: gruposAtivos.value, empresa: s.company, linkOnline: urlLinkAtual.value,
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
  await gerarCardapioInterativo()
}

// Abre a página que o cliente vê, em outra aba (não tira o balcão da tela cheia).
// Sem publicação própria não há página para abrir: avisa em vez de abrir o
// cardápio de outra confeitaria.
function abrirCardapioOnline() {
  if (!urlLinkAtual.value) {
    s.notify?.(props.standalone
      ? 'Ainda não há link do cliente publicado. Peça ao Admin para publicar o cardápio.'
      : 'Configure o servidor em Ajustes → Sistema → Modo avançado do dono para publicar e ter o link do cliente.', 'warning')
    return
  }
  window.open(urlLinkAtual.value, '_blank', 'noopener')
}

// ── "O que tenho hoje": marca de uma vez o que vai para o cardápio aberto
// (Dia a dia ou Festa — config/itemCfg/todosGrupos já são do cardapioAtivo,
// então é a mesma lógica nos dois, sem duplicar). ──
function alternarHoje(uuid) {
  const c = itemCfg(uuid)
  c.ativo = !c.ativo
  salvar()
}
async function desmarcarTudoHoje() {
  const ativos = todosItensAtivos.value.length
  if (!ativos) return
  const ok = await confirmar.ask(
    `Desmarcar tudo? Os ${ativos} ${ativos === 1 ? 'item marcado fica desligado' : 'itens marcados ficam desligados'} neste cardápio e ${ativos === 1 ? 'some' : 'somem'} do site na próxima publicação.`,
    { title: 'Desmarcar tudo', icon: 'fas fa-eye-slash', type: 'warning', confirmLabel: 'Desmarcar tudo', cancelLabel: 'Manter marcados' }
  )
  if (!ok) return
  todosGrupos.value.forEach(g => g.itens.forEach(i => { itemCfg(i.uuid).ativo = false }))
  salvar()
}
async function publicarHoje() {
  await publicarAlteracoes()
  await fecharHoje()
}
// Veio do cartão "O que tenho hoje" (Painel do Admin ou dashboard da
// Bete, pedido modo 'hoje'): ao fechar, volta pra origem.
let hojeVeioDoPainel = false
async function abrirModalHoje() {
  hojeVeioDoPainel = true
  telaCheiaAberta.value = false // fecha já: trocar de cardápio não mostra o balcão no caminho
  if (cardapioAtivo.value !== 'diaadia') await trocarCardapio('diaadia')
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

// A folha do balcão fica aberta mostrando o andamento e só fecha
// quando a publicação termina (aoTerminar vem do componente).
async function atualizarLinkDaFolha(aoTerminar) {
  await publicarLinkCardapioInterativo()
  aoTerminar?.()
}

// ── Pedido de navegação pro Cardápio (um caminho só) ─────────────────
// Toda intenção de abrir esta tela de um jeito específico chega como
// pedido tipado da store e é consumida UMA vez aqui: immediate cobre a
// primeira montagem (pedido já pendente quando a tela nasce — fica
// aguardando o onMounted terminar de carregar), o watch cobre as
// visitas seguintes (aba montada escondida no Admin; na Bete, cada
// visita remonta e o immediate resolve). Antes eram props booleanas +
// flags + chaves de sessão, cada um com seu watch/onMounted — e a
// primeira vez divergia das outras.
let cardapioPronto = false
let pedidoAguardandoPronto = null

async function aplicarPedidoCardapio(pedido) {
  switch (pedido.modo) {
    case 'edicao':
      // Origem 'balcao': voltar reabre a tela cheia (origem retida na
      // store). Outra origem (atalho do Painel): edição direta, limpa
      // origem de balcão velha e voltar retorna pelo histórico.
      if (pedido.origem === 'balcao') origemEdicao.value = 'balcao'
      else { limparOrigemEdicao(); suprimirAberturaAutomatica = false }
      telaCheiaAberta.value = false
      break
    case 'hoje':
      abrirModalHoje()
      break
    case 'pedidos':
      // Bete: janela dentro do standalone. Admin: tela própria.
      if (props.standalone) { pedidosVeioDeAtalho = true; abrirPainelPedidos() }
      else s.setTab('pedidos')
      break
    case 'kits':
      if (props.standalone) { kitsVeioDeAtalho = true; kitsModalAberto.value = true }
      else s.setTab('kits')
      break
    case 'novo-pedido':
      // FAB do Painel (Admin): origem vai no pedido — voltar sem
      // finalizar retorna a ela; finalizar cai em Pedidos. Na Bete
      // (standalone) não abre: o FAB é do Admin (pedido já consumido,
      // não vaza pra uma visita futura).
      if (!props.standalone) novoPedido(pedido.origem || 'painel')
      break
    case 'publicar':
      // Botão "Publicar" de Receitas: o App monta esta tela escondida
      // ao ver o pedido; publica de verdade e conclui — sem isto o
      // botão ficava em "Publicando…" para sempre.
      try {
        await publicarAlteracoes()
      } finally {
        s.concluirPublicacaoCardapio()
      }
      break
  }
}

function receberPedidoCardapio() {
  const pedido = s.consumirPedidoNavegacao('cardapio')
  if (!pedido) return
  // Publicar não aguarda a tela ficar pronta (como antes): se outro
  // pedido chegasse durante a carga e substituísse o aguardando, a
  // publicação se perderia com o botão preso em "Publicando…".
  if (pedido.modo === 'publicar') { aplicarPedidoCardapio(pedido); return }
  // Registra a intenção já no consumo: a abertura automática do
  // balcão consulta isto, mesmo se aplicar só depois da carga.
  // Edição/Hoje fecham a tela cheia na hora (aplicar repete, sem
  // efeito colateral) — atalho nunca mostra o balcão no caminho.
  intencaoEntrada = pedido.modo
  if (pedido.modo === 'edicao' || pedido.modo === 'hoje') telaCheiaAberta.value = false
  if (!cardapioPronto) {
    pedidoAguardandoPronto = pedido
    // Kits da Bete já nasce aberto na primeira pintura, como antes.
    if (pedido.modo === 'kits' && props.standalone) { kitsVeioDeAtalho = true; kitsModalAberto.value = true }
    return
  }
  aplicarPedidoCardapio(pedido)
}
watch(() => s.pedidoNavegacao, receberPedidoCardapio, { immediate: true })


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
 * Publica UM cardápio no servidor (D1), único caminho de publicação.
 */
async function publicarUmCardapio({ dados, empresaComNumero }) {
  empresaComNumero = { ...empresaComNumero, logo: await logoLeve(empresaComNumero.logo) }
  const htmlServidor = gerarHtmlPedidoInterativo({
    config: dados.config, grupos: dados.grupos, empresa: empresaComNumero, cardapioId: dados.id, apiPedido: '/api/pedido', assetsExternos: true,
  })
  // Imagens vão pro R2 e a página referencia a URL (cache eterno no cliente);
  // o que não subir fica em base64 e o caberNoServidor reduz se precisar.
  const htmlComFotosNoR2 = await externalizarImagensCardapio(htmlServidor)
  await publicarCardapioD1({
    id: dados.id, html: await caberNoServidor(htmlComFotosNoR2), config: dados.config, grupos: dados.grupos,
    pix: dadosPixDoCardapio({ config: dados.config, empresa: empresaComNumero }),
  })
}

/**
 * Publica Festa E Dia a dia juntos. O link que o cliente recebe é um só (/pedido, onde ele escolhe
 * entre os dois), então publicar só o da aba aberta deixava o outro desatualizado. Aqui é uma
 * ação só, em sequência.
 * Cardápio sem nenhum item ativo é pulado (publicar vazio apagaria o que já está no ar).
 * Retorna { publicados, vazios } (nomes), ou null se não havia nada pra publicar.
 */
async function publicarTodosCardapios({ empresaComNumero }) {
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
      await publicarUmCardapio({ dados, empresaComNumero })
      publicados.push(c.label)
    } catch (err) {
      const jaFoi = publicados.length ? ` ${publicados.join(' e ')} já foi atualizado.` : ''
      throw new Error(`Não consegui publicar o ${c.label}: ${err.message || 'erro desconhecido'}.${jaFoi}`)
    }
  }
  return { publicados, vazios }
}

// Depois de publicar no servidor o link já está atualizado na hora.
function marcarLinkPublicado() {
  // Só é chamada depois de publicar Festa + Dia a dia com sucesso:
  // é aqui que a pendência global se apaga.
  s.limparPublicacaoPendente()
  // Marcador da primeira publicação (checklist de primeiros passos):
  // link configurado sozinho não prova que algo já foi ao ar.
  configSet('cardapio_publicado_em', new Date().toISOString()).catch(() => {})
  linkStatus.value = 'pronto'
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

    const cfgD1 = await carregarConfigD1().catch(() => null)
    const usarServidor = d1Configurado(cfgD1)
    const textoCompartilhamento = `Confira o cardápio de ${config.nome_cardapio || s.company.nome || 'Cardápio'} e monte seu pedido aqui:`

    if (usarServidor) {
      try {
        const publicacao = await publicarTodosCardapios({ empresaComNumero })
        if (!publicacao) return // nada ativo em nenhum dos dois (já avisou)
        configD1.value = cfgD1
        marcarLinkPublicado()
        const urlParaCompartilhar = urlLinkAtual.value
        if (!urlParaCompartilhar) {
          s.notify?.('Cardápio publicado, mas não consegui montar o link do cliente. Nada foi enviado.', 'warning')
          return
        }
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

    // Sem servidor configurado: avisa o caminho e oferece o arquivo HTML autossuficiente do cardápio aberto (balcão/compartilhar, sem link)
    if (!todosItensAtivos.value.length) { s.notify?.('Ative pelo menos uma receita antes de gerar o cardápio.'); return }
    s.notify?.(props.standalone
      ? 'Sem a chave do servidor neste aparelho não há link do cliente. Gerando o arquivo do cardápio para enviar como anexo.'
      : 'Servidor não configurado: sem link do cliente. Configure em Ajustes → Sistema → Modo avançado do dono. Gerando o arquivo do cardápio para enviar como anexo.', 'warning')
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
  const cfgD1 = await carregarConfigD1().catch(() => null)
  if (!d1Configurado(cfgD1)) {
    // Publicar exige a chave do servidor neste aparelho; na Bete não há
    // Ajustes, então o aviso aponta pro Admin em vez de um caminho morto.
    s.notify?.(props.standalone
      ? 'Publicar precisa da chave do servidor neste aparelho. Peça ao Admin para configurar e publicar.'
      : 'Configure o servidor em Ajustes → Sistema → Modo avançado do dono antes de publicar: sem ele não há link do cliente.', 'warning')
    return
  }
  publicandoLink.value = true
  linkStatus.value = 'publicando'
  try {
    const empresaComNumero = { ...s.company, whatsapp_pedidos: numeroEfetivoPedido.value }
    const publicacao = await publicarTodosCardapios({ empresaComNumero })
    if (!publicacao) { linkStatus.value = 'idle'; return }
    configD1.value = cfgD1
    marcarLinkPublicado()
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

<style scoped src="../components/cardapio/folha-opcoes-cardapio.css"></style>
<style scoped src="../components/cardapio/acao-cardapio.css"></style>
<style scoped>
/* ── Base do corpo da aba ──────────────────────────────
   As classes "cad-body", "cad-search-bar/wrap/input" e "cad-empty*" vêm do
   padrão visual da Caderneta, mas o CSS delas está definido só dentro do
   \3c style scoped> de TabCaderneta.vue — como cada componente Vue "scoped"
   recebe um atributo data-v-xxxx próprio, essas regras nunca chegavam a
   valer aqui. Resultado: corpo sem padding, busca e estado vazio sem
   estilo nenhum. Redefinindo localmente para esta aba. */
.cad-body { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 14px 16px calc(20px + env(safe-area-inset-bottom)); }

/* Perfil vendedor (standalone): o .main--bete é overflow:hidden e as
   telas da Bete cuidam da própria rolagem — sem altura contida aqui, o
   corpo crescia além da tela e nada rolava (conteúdo cortado). A tela
   vira coluna de altura cheia: cabeçalho fixo fora da rolagem e só o
   corpo rola. Sem barra de navegação inferior neste perfil, os FABs
   descem pra perto da borda; o respiro inferior do corpo (150px)
   continua reservando o fim da lista acima deles. */
.cardapio-tab--standalone { display: flex; flex-direction: column; height: 100%; min-height: 0; --fab-bottom: calc(18px + env(safe-area-inset-bottom)); }
.cardapio-tab--standalone .cad-body { min-height: 0; overscroll-behavior-y: contain; }
/* Abas Dia a dia/Festa grudam no topo do corpo que rola — o cabeçalho
   já está fora dele, então o deslocamento da altura do cabeçalho (que
   vale no Admin, onde tudo rola junto no .main) aqui só abriria uma
   faixa com conteúdo passando por cima das abas. */
.cardapio-tab--standalone .cp-tabs--sticky { top: 0; }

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
.cp-tabs--sticky { position: sticky; top: var(--altura-cabecalho, 0px); z-index: 3; margin: 0 -16px; flex-shrink: 0; background: var(--bg); }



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
/* Preço do editor é CampoNumero: a caixa com prefixo mora dentro do
   componente, por isso :deep (mesmas medidas de antes) */
.cp-field :deep(.input-with-prefix) { min-height: 40px; }
.cp-field :deep(.input-with-prefix input) { font-size: var(--fs-md); padding: 9px 10px; min-height: auto; }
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
.cp-item-nome { font-weight: 700; color: var(--text); }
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
.cx-tile { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-xl); }
.cx-tile--ouro { background: var(--gold-bg); color: var(--gold-dark); }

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
/* ── Editor do item (modal) ──
   Escala: título .95rem · corpo .86rem · apoio .78rem · legenda .72rem
   Raios: 12 (controles) · 16 (cartões) · pílula (etiquetas)  |  Alvos de toque: 44px */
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
@media (prefers-reduced-motion: reduce) { .cx-estado::before { animation: none; transition: none; } }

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
.cx-previa-nome { font-family: var(--font-display); font-weight: 400; font-size: var(--fs-3xl); line-height: 1.15; color: var(--brown-dark); }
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
.cx-contador { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cx-textarea { width: 100%; font: inherit; padding: 12px; min-height: 76px; border-radius: var(--r-md); border: 1.5px solid var(--border2); background: var(--bg); color: var(--text); resize: vertical; box-sizing: border-box; }

/* Lista por categoria: título legível, alvos de toque maiores */
.cp-grupos { gap: 20px; }
.cp-grupo-titulo { font-size: var(--fs-xl); font-weight: 800; letter-spacing: 0; text-transform: none; color: var(--brown-dark); }
.cp-grupo-selo-minimo, .cp-grupo-selo-estado { font-size: var(--fs-sm); padding: 3px 9px; }
.cp-grupo-opcoes-btn { width: 40px; height: 40px; font-size: var(--fs-lg); }
.cp-switch-btn { padding: 4px; }
.cp-switch { width: 46px; height: 28px; padding: 3px; }
.cp-switch-bola { width: 22px; height: 22px; }
.cp-switch.on .cp-switch-bola { transform: translateX(18px); }
.cp-item-nome { font-size: var(--fs-xl); max-width: 100%; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; line-height: 1.25; }
.cp-item-preco { font-size: var(--fs-lg); }
.cp-item-desc { font-size: var(--fs-sm); white-space: nowrap; display: block; overflow: hidden; text-overflow: ellipsis; }
.cp-tab { padding: 14px 6px; font-size: var(--fs-lg); }
.cp-aba-padrao-btn { min-height: 40px; font-size: var(--fs-sm); padding: 0 14px; }
@media (prefers-reduced-motion: reduce) { .cx-switch, .cx-switch::after, .cx-balcao, .cx-btn-enviar { transition: none; } }

/* ── Modal de edição do item ── */
.cx-modal { --cx-ctl: 12px; --cx-card: 16px; --cx-apoio: #6b5a48; display: flex; flex-direction: column; gap: 12px; padding: 0 16px 16px; }
.cx-previa--fixa { position: sticky; top: calc(var(--altura-cabecalho, 0px) + 52px); z-index: 2; background: var(--bg); padding: 10px 0 8px; }
.cx-card { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: var(--cx-card); background: var(--surface); }
.cx-card-tit { display: flex; align-items: center; gap: 7px; margin: 0; font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); }
.cx-card-tit > i { color: var(--gold-dark); font-size: var(--fs-md); }
.cx-origem { display: flex; gap: 3px; padding: 3px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--bg); }
.cx-origem-btn { flex: 1; min-height: 36px; border: none; border-radius: var(--r-full); background: transparent; color: var(--muted); font: inherit; font-size: var(--fs-sm); font-weight: 700; }
.cx-origem-btn.on { background: var(--brown-dark); color: var(--cream); }
.cx-avancado { margin-top: 4px; }
.cx-avancado > summary { cursor: pointer; font-size: var(--fs-sm); font-weight: 700; color: var(--cx-apoio); min-height: 36px; display: flex; align-items: center; }
/* Campos únicos sem rótulo dentro do editor: .fg sem a margem de
   formulário (quem espaça é o gap do cartão/detalhes) e controle na
   medida de antes — nome igual ao .cp-field > input, origem 40px */
.cx-campo { margin: 0; }
.cx-campo-nome :deep(.input) { font-size: var(--fs-md); padding: 9px 10px; border-color: var(--border2); background: var(--bg); }
.cx-campo-origem :deep(.input) { min-width: 0; min-height: 40px; }
</style>
