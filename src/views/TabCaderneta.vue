<template>
  <div class="tab-caderneta">
    <!-- Componentes únicos, etapa 6 (só listas simples): busca de
         lojas/clientes, estados vazios, steppers de quantidade e a
         descrição de "outro valor" usam ui/. O resto fica como estava,
         de propósito: linhas com ⋯/saldo/comprovante (CadernetaSwipeItem),
         cartão de cobranças, histórico, arquivadas/repetidos, recibo e
         detalhe têm desenho próprio que a LinhaLista mudaria; busca e
         filtros do resumo, chips de categoria/vencimento/função e os
         campos dos modais (loja, cliente, receber, quitar, preços,
         calculadora, datas) têm semântica/desenho próprios que
         BuscaChips/Campo* mudariam. Fluxo da Bete intacto. -->

    <!-- ══ TELA: DASHBOARD ══════════════════════════════════ -->
    <div v-if="tela === 'dashboard'" class="cad-tela cd-tela">

      <!-- Cabeçalho: saudação + pílula do perfil, data e botões fáceis de tocar -->
      <header class="cd-hdr">
        <CabecalhoLogo />
        <div class="cd-hdr-txt">
          <h2 class="cd-saud">{{ saudacao }}</h2>
          <p class="cd-data">{{ dataBR }}</p>
        </div>
        <div class="cd-hdr-btns">
          <!-- Sync discreto: só aparece pendente/salvando (âmbar) ou erro
               (vermelho, toque para tentar de novo). Salvo, some. -->
          <button
            v-if="s.estadoServidor?.logado && syncEstado !== 'ok'"
            class="cd-icbtn cd-sync"
            :class="`cd-sync--${syncEstado}`"
            :disabled="!syncClicavel"
            :title="syncTitulo"
            :aria-label="syncTitulo"
            @click="onClickSync"
          >
            <i class="fas" :class="syncIcone"></i>
          </button>
          <button class="cd-icbtn" title="Este aparelho" aria-label="Este aparelho" @click="emit('trocar-perfil')">
            <i class="fas fa-gear"></i>
          </button>
        </div>
      </header>

      <div class="cd-corpo">

        <!-- Avisos (backup e pedidos): faixas finas e compactas, para não empurrar o resto da tela -->
        <div v-if="s.alertaBackup || pedidosBalcaoPendentes" class="cd-avisos">
          <!-- Risco real de segurança dos dados (regra servidor-primeiro) -->
          <div v-if="s.alertaBackup" class="cd-aviso cd-aviso--backup">
            <i class="fas fa-triangle-exclamation"></i>
            <span>{{ s.alertaBackup.msg }}</span>
            <button :disabled="fazendoBackup" @click="fazerBackupAgora">
              {{ fazendoBackup ? 'Aguarde…' : ((s.alertaBackup.acao === 'servidor' || s.alertaBackup.acao === 'conflitos') ? 'Sincronizar' : s.alertaBackup.acao === 'drive' ? 'Salvar agora' : 'Baixar cópia') }}
            </button>
          </div>

          <!-- Pedidos do cardápio esperando -->
          <button v-if="pedidosBalcaoPendentes" class="cd-aviso cd-aviso--pedidos" :class="{ 'cd-aviso--urgente': pedidosBalcaoUrgentes }" @click="irPara('cardapio', { modo: 'pedidos' })">
            <i class="fas fa-clipboard-list"></i>
            <span>{{ pedidosBalcaoPendentes }} {{ pedidosBalcaoPendentes === 1 ? 'pedido do cardápio aguardando' : 'pedidos do cardápio aguardando' }}</span>
            <i class="fas fa-chevron-right cd-aviso-seta"></i>
          </button>
        </div>

        <!-- Primeiros passos (P2): só os dela, sem custo; some quando
             o essencial está feito ou é dispensado. -->
        <PrimeirosPassos perfil="vendedor" @acao="abrirPrimeiroPasso" />

        <!-- ══ Vender: as duas ações de cardápio lado a lado ══ -->
        <div class="cd-duo">
          <!-- Enviar cardápio: cliente pediu, um toque abre a folha de envio -->
          <button type="button" class="cd-enviar" @click="modalEnviarCardapio = true">
            <span class="cd-enviar-ico"><i class="fab fa-whatsapp"></i></span>
            <span class="cd-enviar-txt">
              <strong>Enviar cardápio</strong>
              <small>Mande em 1 toque</small>
            </span>
          </button>

          <!-- O que tenho hoje: marca o que há para vender e publica o cardápio do dia a dia -->
          <CartaoHoje compacto @abrir="irPara('cardapio', { modo: 'hoje' })" />
        </div>

        <!-- ══ Cobrar com Pix: por padrão, QR aberto (sem valor); "Definir valor" é opcional ══ -->
        <section class="cd-pix">
          <div v-if="!chavePixVendedor" class="cd-pix-vazio">
            <i class="fas fa-circle-info"></i>
            <p>Para usar o QR de cobrança Pix, peça ao <strong>Admin</strong> para cadastrar a chave Pix (Ajustes → Contato e pedidos) e depois sincronize este aparelho.</p>
          </div>

          <template v-else>
            <div class="cd-pix-topo">
              <button type="button" class="cd-pix-titulo cd-pix-abrir" :aria-expanded="pixAberto" @click="pixAberto = !pixAberto">
                <i class="fas fa-qrcode"></i> Cobrar com Pix
                <i class="fas cd-pix-seta" :class="pixAberto ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
              </button>
              <button v-if="pixAberto" type="button" class="cd-pix-definir" :aria-expanded="definindoValor" aria-controls="cd-pix-valor-campo" @click="alternarDefinirValor">
                {{ definindoValor ? 'Sem valor' : (valorCobrancaNum > 0 ? 'Alterar valor' : 'Definir valor') }}
              </button>
            </div>

            <!-- Campo de valor: só aparece depois de tocar em "Definir valor" -->
            <label v-if="pixAberto && definindoValor" id="cd-pix-valor-campo" class="cd-pix-valor">
              <span class="cd-pix-rs">R$</span>
              <input
                ref="inputValorPix"
                class="cd-pix-input"
                type="text"
                :value="valorCobrancaTexto"
                aria-label="Valor da cobrança"
                @input="onInputValorCobranca"
                @keydown="bloquearLetrasValor"
                inputmode="numeric"
                placeholder="0,00"
              >
            </label>

            <div v-if="pixAberto" class="cd-pix-corpo">
              <!-- O próprio QR também é botão: tocar nele copia o código Pix -->
              <button
                type="button"
                class="cd-pix-qr-wrap"
                :class="{ copiado: pixCopiado }"
                :disabled="!qrPixSvg"
                :aria-label="pixCopiado ? 'Código Pix copiado' : 'Copiar código Pix — toque no QR Code'"
                @click="copiarCodigoPixCobranca"
              >
                <span v-if="qrPixSvg" class="cd-pix-qr" v-html="qrPixSvg"></span>
                <span v-else class="cd-pix-qr-erro"><i class="fas fa-triangle-exclamation"></i> Não deu pra gerar o QR</span>
              </button>

              <div class="cd-pix-info">
                <p class="cd-pix-status">{{ valorCobrancaNum > 0 ? 'R$ ' + fmt(valorCobrancaNum) : 'Sem valor definido' }}</p>
                <p class="cd-pix-hint">{{ valorCobrancaNum > 0 ? 'o cliente paga esse valor ao escanear' : 'o cliente digita no banco dele' }}</p>
                <button type="button" class="cd-pix-copiar" :class="{ ok: pixCopiado }" :disabled="!qrPixSvg" aria-live="polite" @click="copiarCodigoPixCobranca">
                  <i class="fas" :class="pixCopiado ? 'fa-check' : 'fa-copy'"></i>
                  {{ pixCopiado ? 'Copiado!' : 'Copiar código' }}
                </button>
              </div>
            </div>
          </template>
        </section>

        <!-- Atalhos: grade 2×2 simétrica -->
        <section class="cd-bloco">
          <header class="cd-bloco-cab"><h3>Outros atalhos</h3></header>
          <div class="cd-atalhos">
            <!-- Atalho "Montar kit" oculto por enquanto a pedido do Yves (2026-12-30):
                 o passo a passo continua acessível pelo Cardápio > Kits. -->
            <button class="cd-atalho" @click="irPara('cardapio')">
              <i class="fas fa-utensils"></i><span>Cardápio</span>
            </button>
            <button class="cd-atalho" @click="irPara('cardapio', { modo: 'pedidos' })">
              <i class="fas fa-clipboard-list"></i><span>Pedidos</span>
            </button>
            <button class="cd-atalho" @click="irPara('cadastroClientes')">
              <i class="fas fa-address-book"></i><span>Clientes</span>
            </button>
            <button class="cd-atalho" @click="abrirCalculadora">
              <i class="fas fa-calculator"></i><span>Calculadora</span>
            </button>
          </div>
        </section>

      </div>

      <!-- Barra de baixo: as duas ações do dia a dia, sempre à mão -->
      <nav class="cd-barra" aria-label="Ações principais">
        <button class="cd-acao cd-acao--fiado" @click="irParaNovaVenda">
          <span class="cd-acao-topo"><i class="fas fa-plus"></i><strong>Lançar fiado</strong></span>
          <small>Venda a prazo</small>
        </button>
        <button class="cd-acao cd-acao--cobrar" @click="irParaResumo()">
          <span class="cd-acao-topo"><i class="fas fa-book-bookmark"></i><strong>Cobranças</strong></span>
          <span v-if="stats.qtdAbertos > 0" class="cd-acao-pend">• {{ stats.qtdAbertos }} {{ stats.qtdAbertos === 1 ? 'pendente' : 'pendentes' }}</span>
          <small>Quem me deve</small>
        </button>
      </nav>
    </div>

    <!-- ══ TELA: CARDÁPIO DIGITAL ═══════════════════════════ -->
    <!-- Sem o wrapper .cad-tela: em standalone o próprio TabCardapio se
         contém em altura cheia (cabeçalho fixo + corpo com rolagem
         própria, igual às outras telas da Bete). Sem isso o corpo
         crescia além da tela, o .main--bete cortava e nada rolava. -->
    <TabCardapio v-else-if="tela === 'cardapio'" standalone @fechar="irPara('dashboard')" />

    <!-- Cadastro de clientes (atalho do dashboard). Tem nome próprio de propósito: 'clientes' é a
         lista de clientes DA LOJA no fluxo do fiado (Loja → Cliente → Venda) e os dois não podem
         dividir o mesmo nome, senão o primeiro v-else-if engole o outro. -->
    <ClientesCaderneta v-else-if="tela === 'cadastroClientes'" @voltar="irPara('dashboard')" />

    <!-- ══ TELA: LOJAS ══════════════════════════════════════ -->
    <div v-else-if="tela === 'lojas'" class="cad-tela">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>
      <div class="cad-hdr">
        <div class="cad-hdr-row">
          <div class="cad-hdr-titulo-group">
            <BotaoVoltar @voltar="irPara('dashboard')" />
            <div>
              <h2 class="cad-hdr-titulo">Lojas</h2>
              <p class="cad-hdr-date">Escolha onde a venda foi realizada</p>
            </div>
          </div>
          <div class="cad-hdr-icons">
            <button class="cad-hdr-icon-btn" @click="irPara('dashboard')" title="Início"><i class="fas fa-house"></i></button>
            <button class="cad-hdr-icon-btn" @click="abrirModalLoja()" title="Adicionar loja"><i class="fas fa-plus"></i></button>
          </div>
        </div>
      </div>
      <BuscaChips v-if="lojas.length" v-model:busca="buscaLojas" variante="caderneta" placeholder="Buscar loja..." />
      <div class="cad-scroll-list">
        <EstadoVazio v-if="!lojasFiltradas.length" variante="caderneta" icone="fas fa-store"
          :texto="buscaLojas ? 'Nenhuma loja encontrada.' : 'Nenhuma loja cadastrada ainda. Cadastre a primeira loja para lançar as vendas do fiado.'">
          <button v-if="!lojas.length" type="button" class="btn btn-primary btn-sm" @click="abrirModalLoja()">
            <i class="fas fa-plus" aria-hidden="true"></i> Adicionar loja
          </button>
        </EstadoVazio>
        <!-- LinhaLista não coube aqui (nem em clientes/compras): a linha da
             Caderneta é mais alta, nome maior, ações dividem a folha ⋯ em
             partes iguais com ícones próprios e cliente ainda mostra o
             painel de saldo — a LinhaLista mudaria esse desenho. -->
        <CadernetaSwipeItem
          v-for="l in lojasFiltradas" :key="l.id" :id="l.id" scope="lojas" :titulo="l.nome"
          @click="escolherLoja(l)"
          @edit="abrirModalLoja(l)"
          @delete="confirmarExcluirLoja(l)"
        >
          <div class="cad-list-icon"><i class="fas fa-store"></i></div>
          <div class="cad-list-info">
            <div class="cad-list-nome">{{ l.nome }}</div>
            <div v-if="localBairro(l)" class="cad-list-sub">{{ localBairro(l) }}</div>
          </div>
        </CadernetaSwipeItem>

        <div v-if="mostrarArquivadas" class="cad-arq-lista">
          <div v-for="l in lojasArquivadas" :key="'arq' + l.id" class="cad-arq-item">
            <div class="cad-list-info">
              <div class="cad-list-nome">{{ l.nome }}</div>
              <div class="cad-list-sub">Arquivada</div>
            </div>
            <button class="cad-arq-btn" @click="reativarLoja(l)"><i class="fas fa-rotate-left"></i> Reativar</button>
          </div>
        </div>
        <div class="cad-arq-rodape">
          <button v-if="lojasArquivadas.length" class="cad-arq-link" @click="mostrarArquivadas = !mostrarArquivadas">
            <i class="fas fa-box-archive"></i> {{ mostrarArquivadas ? 'Ocultar' : 'Ver' }} arquivadas ({{ lojasArquivadas.length }})
          </button>
          <button v-if="lojas.length > 1" class="cad-arq-link" @click="abrirRepetidos">
            <i class="fas fa-clone"></i> Verificar cadastros repetidos
          </button>
        </div>
      </div>
    </div>

    <!-- ══ TELA: CLIENTES ══════════════════════════════════ -->
    <div v-else-if="tela === 'clientes'" class="cad-tela">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>
      <div class="cad-hdr">
        <div class="cad-hdr-row">
          <div class="cad-hdr-titulo-group">
            <BotaoVoltar @voltar="irPara('lojas')" />
            <div>
              <h2 class="cad-hdr-titulo">{{ lojaAtual?.nome }}</h2>
              <p class="cad-hdr-date">{{ localBairro(lojaAtual) || 'Lista de clientes da Loja selecionada' }}</p>
            </div>
          </div>
          <div class="cad-hdr-icons">
            <button class="cad-hdr-icon-btn" @click="irPara('dashboard')" title="Início"><i class="fas fa-house"></i></button>
            <button class="cad-hdr-icon-btn" @click="abrirModalCliente()" title="Adicionar cliente"><i class="fas fa-plus"></i></button>
          </div>
        </div>
      </div>
      <BuscaChips v-if="clientes.length" v-model:busca="buscaClientes" variante="caderneta" placeholder="Buscar cliente..." />
      <div class="cad-scroll-list">
        <EstadoVazio v-if="!clientesFiltrados.length" variante="caderneta" icone="fas fa-user"
          :texto="buscaClientes ? 'Nenhum cliente encontrado.' : 'Nenhum cliente nesta loja ainda. Cadastre o primeiro para lançar o fiado.'">
          <button v-if="!clientes.length" type="button" class="btn btn-primary btn-sm" @click="abrirModalCliente()">
            <i class="fas fa-plus" aria-hidden="true"></i> Adicionar cliente
          </button>
        </EstadoVazio>
        <CadernetaSwipeItem
          v-for="c in clientesFiltrados" :key="c.id" :id="c.id" scope="clientes" :titulo="c.nome"
          :saldo="saldoPorCliente[c.id] || 0"
          @click="escolherCliente(c)"
          @edit="abrirModalCliente(c)"
          @delete="confirmarExcluirCliente(c)"
        >
          <div class="cad-list-icon pessoa"><i class="fas fa-user"></i></div>
          <div class="cad-list-info">
            <div class="cad-list-nome">{{ c.nome }}<span v-if="c.funcao" class="cad-funcao-tag">{{ c.funcao }}</span><span v-if="c.inativo" class="cad-funcao-tag">Inativa</span></div>
            <div class="cad-list-sub">{{ c.telefone || 'Sem telefone' }}<template v-if="(saldoPorCliente[c.id] || 0) > 0.01"> · deve R$ {{ fmt(saldoPorCliente[c.id]) }}</template></div>
          </div>
        </CadernetaSwipeItem>

        <div v-if="mostrarArquivadas" class="cad-arq-lista">
          <div v-for="c in clientesArquivados" :key="'arq' + c.id" class="cad-arq-item">
            <div class="cad-list-info">
              <div class="cad-list-nome">{{ c.nome }}<span v-if="c.funcao" class="cad-funcao-tag">{{ c.funcao }}</span></div>
              <div class="cad-list-sub">Arquivada · {{ c.telefone || 'Sem telefone' }}</div>
            </div>
            <button class="cad-arq-btn" @click="reativarCliente(c)"><i class="fas fa-rotate-left"></i> Reativar</button>
          </div>
        </div>
        <div v-if="clientesArquivados.length" class="cad-arq-rodape">
          <button class="cad-arq-link" @click="mostrarArquivadas = !mostrarArquivadas">
            <i class="fas fa-box-archive"></i> {{ mostrarArquivadas ? 'Ocultar' : 'Ver' }} arquivadas ({{ clientesArquivados.length }})
          </button>
        </div>
      </div>
    </div>

    <!-- ══ TELA: NOVA VENDA ════════════════════════════════════
         Tudo numa tela só: data da compra, categorias (Trufa, Cone, Barra,
         Bolo, Brownie), data combinada de pagamento e total ao vivo. -->
    <div v-else-if="tela === 'lancar'" class="cad-tela">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>

      <div class="cad-hdr">
        <div class="cad-hdr-row">
          <div class="cad-hdr-titulo-group">
            <BotaoVoltar @voltar="voltarDeLancar" />
            <div>
              <h2 class="cad-hdr-titulo">Lançar fiado</h2>
              <p class="cad-hdr-date">{{ clienteAtual?.nome }}<template v-if="clienteAtual?.funcao"> ({{ clienteAtual.funcao }})</template> · {{ lojaAtual?.nome || '—' }}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Filtros do modo completo: ficam FIXOS aqui (fora da área que rola); só a lista abaixo se move -->
      <div v-if="modoLancamentoCaderneta === 'produtos' && gruposProdutosVenda.length" class="cad-nv-filtros" role="group" aria-label="Filtrar produtos por categoria">
        <button type="button" class="chip" :class="{ ativo: categoriaProdutoSelecionada === '' }" :aria-pressed="categoriaProdutoSelecionada === ''" @click="categoriaProdutoSelecionada = ''">Todos</button>
        <button v-for="grupo in gruposProdutosVenda" :key="grupo.categoria" type="button" class="chip"
          :class="{ ativo: categoriaProdutoSelecionada === grupo.categoria }"
          :aria-pressed="categoriaProdutoSelecionada === grupo.categoria"
          @click="categoriaProdutoSelecionada = grupo.categoria">{{ grupo.categoria }}</button>
      </div>

      <div class="cad-lancar-body cad-nv-body">

        <!-- Perfil da cliente: confiabilidade e pontos de atenção (vem da análise da aba Inteligência) -->
        <div v-if="perfilCliente" class="cad-nv-perfil" :class="'st-' + perfilCliente.status">
          <button type="button" class="cad-nv-perfil-topo" @click="perfilExpandido = !perfilExpandido" :aria-expanded="perfilExpandido">
            <span class="cad-nv-perfil-badge">{{ ROTULO_STATUS[perfilCliente.status] }}</span>
            <span class="cad-nv-perfil-resumo">
              <template v-if="perfilCliente.saldoAtrasado > 0">Vencido: R$ {{ fmt(perfilCliente.saldoAtrasado) }} ({{ perfilCliente.diasAtrasoAtual }}d)</template>
              <template v-else-if="perfilCliente.saldoAberto > 0">Deve R$ {{ fmt(perfilCliente.saldoAberto) }}<template v-if="perfilCliente.pctEmDia !== null"> · {{ perfilCliente.pctEmDia }}% pago no prazo</template></template>
              <template v-else-if="perfilCliente.pctEmDia !== null">{{ perfilCliente.pctEmDia }}% pago no prazo · {{ perfilCliente.compras }} {{ perfilCliente.compras === 1 ? 'compra' : 'compras' }}</template>
              <template v-else>{{ perfilCliente.compras }} {{ perfilCliente.compras === 1 ? 'compra' : 'compras' }} · R$ {{ fmt(perfilCliente.totalComprado) }}</template>
            </span>
            <i class="fas" :class="perfilExpandido ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
          </button>
          <div class="cad-nv-perfil-conselho">{{ perfilCliente.conselho.texto }}</div>
          <div v-if="perfilCliente.obs" class="cad-nv-perfil-obs"><i class="fas fa-note-sticky"></i> {{ perfilCliente.obs }}</div>
          <ul v-if="perfilExpandido" class="cad-nv-perfil-fatos">
            <li v-for="f in perfilCliente.fatos" :key="f">{{ f }}</li>
            <li v-if="perfilCliente.saldoAberto > 0">Em aberto agora: R$ {{ fmt(perfilCliente.saldoAberto) }}</li>
            <li v-if="perfilCliente.freqDias">Costuma comprar a cada ~{{ perfilCliente.freqDias }} dias</li>
          </ul>
          <div v-if="perfilAlertaLimite" class="cad-nv-perfil-alerta"><i class="fas fa-triangle-exclamation"></i> {{ perfilAlertaLimite }}</div>
        </div>
        <div v-else-if="clienteAtual && !comprasCliente.length && comprasCarregadas" class="cad-nv-perfil st-novo">
          <div class="cad-nv-perfil-topo"><span class="cad-nv-perfil-badge">Primeira compra</span><span class="cad-nv-perfil-resumo">Ainda sem histórico — comece com um valor pequeno.</span></div>
        </div>

        <!-- Já lançado: só aparece se o cliente tem compras em aberto -->
        <button v-if="ultimasAbertas.length" type="button" class="cad-nv-jalancado" @click="modalJaLancadas = true">
          <i class="fas fa-clock-rotate-left"></i>
          <span class="cad-nv-jalancado-txt">
            <b>Já lançado:</b>
            {{ comprasAbertasCliente.length }} em aberto · última {{ fmtBR(ultimasAbertas[0].dataVenda) }} · R$ {{ fmt(ultimasAbertas[0].total) }}
          </span>
          <i class="fas fa-chevron-right"></i>
        </button>

        <!-- 1 · Data da compra -->
        <div class="cad-nv-bloco">
          <div class="cad-nv-label"><span class="cad-nv-num">1</span> Data da compra</div>
          <label class="cad-nv-data">
            <i class="fas fa-calendar-day"></i>
            <span class="cad-nv-data-txt">
              {{ fmtBR(dataVenda) }}
              <small>{{ rotuloDia(dataVenda) }}</small>
            </span>
            <i class="fas fa-chevron-down cad-nv-data-seta"></i>
            <input type="date" class="cad-nv-data-input" v-model="dataVenda">
          </label>
        </div>

        <!-- 2 · O que levou -->
        <div class="cad-nv-bloco">
          <div v-if="modoLancamentoCaderneta === 'produtos'" class="cad-nv-label">
            <span class="cad-nv-num">2</span> O que levou?
            <span v-if="produtosSelecionados.length" class="cad-nv-sel-resumo">{{ produtosSelecionados.length }} {{ produtosSelecionados.length === 1 ? 'produto' : 'produtos' }} · {{ totalUnidadesProdutosSelecionados }} un.</span>
          </div>
          <div v-else class="cad-nv-label">
            <span class="cad-nv-num">2</span> O que levou?
            <button type="button" class="cad-nv-precos-btn" @click="abrirModalPrecos()">
              <i class="fas fa-tag"></i> Preços
            </button>
          </div>

          <div v-if="modoLancamentoCaderneta === 'categorias'" class="cad-nv-cats">
            <div v-for="c in categoriasVenda.filter(c => !categoriasOcultas.includes(c.id))" :key="c.id"
              class="cad-nv-card" :class="{ ativo: qtdCategoria(c) > 0 }">

              <!-- Linha principal: preço padrão (o da maioria dos produtos) -->
              <div class="cad-nv-card-main">
                <div class="cad-nv-cat-emoji">{{ c.emoji }}</div>
                <div class="cad-nv-cat-info">
                  <div class="cad-nv-cat-nome">{{ c.nome }}</div>
                  <template v-if="c.preco > 0">
                    <div class="cad-nv-cat-preco">
                      <template v-if="qtds[c.id] > 0">{{ qtds[c.id] }} × R$ {{ fmt(c.preco) }} = <b class="cad-nv-cat-sub-inline">R$ {{ fmt(qtds[c.id] * c.preco) }}</b></template>
                      <template v-else>R$ {{ fmt(c.preco) }} cada</template>
                    </div>
                  </template>
                  <button v-else type="button" class="cad-nv-cat-defpreco" @click="abrirModalPrecos(c.id)">
                    <i class="fas fa-circle-exclamation"></i> Definir preço
                  </button>
                </div>
                <Stepper variante="caderneta" editavel="inteiro" repetir
                  :model-value="qtds[c.id] || 0" :min="0" :max="QTD_MAXIMA" :rotulo="c.nome"
                  :disabled="!(c.preco > 0)"
                  @change="(novo, { delta }) => definirQtdCategoria(c, novo, delta)"
                  @invalido="({ motivo, atual }) => avisarQtd(c.nome, motivo, atual)" />
              </div>

              <!-- Variantes: sabores/produtos com preço diferente do padrão (vêm do Cardápio) + valores avulsos -->
              <div v-for="l in extrasDa(c.id)" :key="l.id" class="cad-nv-var" :class="{ ativo: qtds[l.id] > 0 }">
                <div class="cad-nv-var-info">
                  <div class="cad-nv-var-nome">{{ l.descricao || 'Outro valor' }}</div>
                  <div class="cad-nv-var-preco">
                    <template v-if="qtds[l.id] > 0">{{ qtds[l.id] }} × R$ {{ fmt(l.preco) }} = <b>R$ {{ fmt(qtds[l.id] * l.preco) }}</b></template>
                    <template v-else>R$ {{ fmt(l.preco) }}</template>
                  </div>
                </div>
                <Stepper variante="caderneta-mini" editavel="inteiro" repetir
                  :model-value="qtds[l.id] || 0" :min="0" :max="QTD_MAXIMA"
                  :rotulo="`${l.descricao || l.nome} a ${fmt(l.preco)}`"
                  @change="novo => definirQtdExtra(l, novo)"
                  @invalido="({ motivo, atual }) => avisarQtd(l.descricao || l.nome, motivo, atual)" />
              </div>

              <!-- Rodapé do cartão: total da categoria + "outro valor" -->
              <div v-if="c.preco > 0" class="cad-nv-card-rodape">
                <button type="button" class="cad-nv-outro-btn" @click="abrirExtra(c)">
                  <i class="fas" :class="extraAberto === c.id ? 'fa-chevron-up' : 'fa-plus'"></i> Outro valor
                </button>
                <span v-if="qtdCategoria(c) > 0 && extrasDa(c.id).length" class="cad-nv-card-total">{{ qtdCategoria(c) }} un. · R$ {{ fmt(subtotalCategoria(c)) }}</span>
              </div>
              <div v-if="extraAberto === c.id" class="cad-nv-outro-painel">
                <div v-if="atalhosExtras(c.id).length" class="cad-nv-outro-sub">Toque numa opção para somar 1:</div>
                <div v-if="atalhosExtras(c.id).length" class="cad-chip-row" style="justify-content:flex-start">
                  <button v-for="atalho in atalhosExtras(c.id)" :key="idExtra(c.id, atalho.preco, atalho.nome)" type="button" class="chip" @click="adicionarExtra(c, atalho.preco, atalho.nome)">
                    {{ atalho.nome ? `${atalho.nome} · ` : '' }}R$ {{ fmt(atalho.preco) }}
                  </button>
                </div>
                <div class="cad-nv-outro-sub">{{ c.nome }} por outro valor:</div>
                <CampoTexto v-model="extraNomeDigitado" class="cad-outro-desc" style="min-width:0" placeholder="Descrição (opcional)" />
                <div class="cad-nv-outro-linha">
                  <div class="cad-nv-preco-campo">
                    <span>R$</span>
                    <input type="text" inputmode="numeric" placeholder="0,00" :value="extraDigitado"
                      @input="extraDigitado = fmtMoedaCampoDigitos($event)"
                      @keyup.enter="adicionarExtraDigitado(c)">
                  </div>
                  <button type="button" class="cad-btn-primary cad-nv-outro-add" @click="adicionarExtraDigitado(c)">Adicionar</button>
                </div>
                <label class="cad-nv-outro-guardar">
                  <input type="checkbox" v-model="extraGuardar"> Guardar este valor para a próxima vez
                </label>
              </div>
            </div>
          </div>
          <div v-else class="cad-nv-cats">
            <EstadoVazio v-if="!gruposProdutosVenda.length" variante="mini" icone="fas fa-cookie-bite"
              titulo="Nenhum produto cadastrado ainda"
              texto="Os produtos do fiado nascem das receitas com preço. Peça ao Admin para cadastrar as receitas e sincronizar este aparelho.">
              <button type="button" class="btn btn-primary btn-sm" @click="copiarAvisoAdmin">
                <i class="fas fa-copy" aria-hidden="true"></i> Copiar aviso para o Admin
              </button>
            </EstadoVazio>
            <div v-for="grupo in gruposProdutosFiltrados" :key="grupo.categoria" class="cad-prod-categoria">
              <div class="cad-prod-categoria-titulo">{{ grupo.categoria }}</div>
              <div class="cad-nv-cats">
                <div v-for="p in grupo.produtos" :key="p.id" class="cad-nv-cat" :class="{ ativo: qtdProdutos[p.id] > 0 }">
                  <div class="cad-nv-cat-emoji">
                    <img v-if="p.foto" :src="p.foto" :alt="''">
                    <template v-else>{{ p.emoji || '📦' }}</template>
                  </div>
                  <div class="cad-nv-cat-info">
                    <div class="cad-nv-cat-nome cad-nv-cat-nome--produto" :title="p.nome">{{ p.nome }}</div>
                    <template v-if="p.preco > 0">
                      <div class="cad-nv-cat-preco">
                        <template v-if="qtdProdutos[p.id] > 0">{{ qtdProdutos[p.id] }} × R$ {{ fmt(p.preco) }}</template>
                        <template v-else>R$ {{ fmt(p.preco) }} cada</template>
                      </div>
                      <div v-if="qtdProdutos[p.id] > 0" class="cad-nv-cat-subtotal">= R$ {{ fmt(qtdProdutos[p.id] * p.preco) }}</div>
                    </template>
                    <div v-else class="cad-nv-cat-defpreco">Preço não cadastrado</div>
                  </div>
                  <!-- Sem preço, o teto é a quantidade atual: o + desabilita
                       (como antes) e o − continua tirando o que já entrou. -->
                  <Stepper variante="caderneta" editavel="inteiro" repetir
                    :model-value="qtdProdutos[p.id] || 0" :min="0"
                    :max="p.preco > 0 ? QTD_MAXIMA : (qtdProdutos[p.id] || 0)" :rotulo="p.nome"
                    :disabled="!(p.preco > 0)"
                    @change="novo => { qtdProdutos[p.id] = novo }"
                    @invalido="({ motivo, atual }) => avisarQtd(p.nome, motivo, atual)" />
                </div>
              </div>
            </div>
          </div>

          <DescontoCampo v-model:valor="descontoRaw" v-model:motivo="descontoMotivo" />
        </div>

        <!-- 3 · Data combinada -->
        <div class="cad-nv-bloco">
          <div class="cad-nv-label"><span class="cad-nv-num">3</span> Data combinada para pagamento</div>
          <div class="cad-chip-row" style="justify-content:flex-start">
            <button
              v-for="c in chipsVenc" :key="c.id"
              class="chip" :class="{ ativo: chipAtivo === c.id }"
              @click="setChip(c.id)"
            >{{ c.label }}</button>
          </div>
          <p v-if="sugestaoVenc?.aviso" class="cad-nv-sugestao"><i class="fas fa-wand-magic-sparkles"></i> {{ sugestaoVenc.aviso }}</p>
          <label class="cad-nv-data" :class="{ 'cad-nv-data--ok': dataVenc }">
            <i class="fas fa-calendar-check"></i>
            <span class="cad-nv-data-txt">
              <template v-if="dataVenc">{{ fmtBR(dataVenc) }} <small>{{ rotuloDia(dataVenc) }}</small></template>
              <template v-else>Escolher outra data…</template>
            </span>
            <i class="fas fa-chevron-down cad-nv-data-seta"></i>
            <input type="date" class="cad-nv-data-input" v-model="dataVenc" @change="chipAtivo = null">
          </label>
        </div>

      </div>

      <div class="cad-footer-lancar">
        <div class="cad-footer-total">
          <div class="cad-footer-label">Total<template v-if="descontoLancar > 0"> · desconto − R$ {{ fmt(descontoLancar) }}</template></div>
          <div class="cad-footer-val">R$ {{ fmt(totalLancar) }}</div>
        </div>
        <button class="cad-btn-salvar" :disabled="brutoLancar === 0 || !dataVenc || salvandoFiado" @click="salvarFiado()">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Confirmar
        </button>
      </div>

      <!-- Já lançado: últimas 5 compras em aberto (somente leitura) -->
      <div v-if="modalJaLancadas" class="cad-modal-overlay" @click.self="modalJaLancadas = false">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header">
            <div class="cad-modal-titulo"><i class="fas fa-clock-rotate-left"></i> Já lançado · {{ clienteAtual?.nome }}</div>
            <button class="cad-btn-fechar" @click="modalJaLancadas = false"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="cad-jl-lista">
            <div v-for="f in ultimasAbertas" :key="f.id" class="cad-jl-item">
              <div class="cad-jl-info">
                <div class="cad-jl-data">{{ fmtDataHora(f) }}</div>
                <div class="cad-jl-desc">{{ descFiado(f) || qtdItens(f) }}</div>
              </div>
              <div class="cad-jl-valor">
                R$ {{ fmt(f.saldo) }}
                <small v-if="f.saldo < f.total - 0.01">de R$ {{ fmt(f.total) }}</small>
              </div>
            </div>
          </div>
          <p v-if="comprasAbertasCliente.length > ultimasAbertas.length" class="cad-jl-mais">
            + {{ comprasAbertasCliente.length - ultimasAbertas.length }} mais antiga(s) na lista do cliente
          </p>
          <button class="cad-btn-primary" @click="modalJaLancadas = false">Fechar</button>
        </div>
      </div>

      <!-- Aviso de venda parecida (não bloqueia: o cliente pode mesmo ter comprado igual) -->
      <div v-if="avisoDuplicado" class="cad-overlay" @click.self="avisoDuplicado = null">
        <div class="cad-dialog">
          <div class="cad-dialog-title">Venda igual já lançada</div>
          <div class="cad-dialog-sub">
            {{ clienteAtual?.nome }} já tem uma venda de <b>R$ {{ fmt(avisoDuplicado.total) }}</b>
            lançada em {{ fmtDataHora(avisoDuplicado) }}<template v-if="descFiado(avisoDuplicado)"> ({{ descFiado(avisoDuplicado) }})</template>.
            Se é uma compra nova, pode lançar.
          </div>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" @click="avisoDuplicado = null">Voltar</button>
            <button class="cad-btn-confirm" @click="salvarFiado(true)">Lançar mesmo assim</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ══ TELA: RESUMO DA VENDA (aparece ao confirmar) ═══════ -->
    <div v-else-if="tela === 'fiado-salvo' && fiadoSalvo" class="cad-tela">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>

      <div class="cad-nv-ok-topo">
        <div class="cad-nv-ok-check"><i class="fas fa-check"></i></div>
        <h2 class="cad-nv-ok-titulo">Anotado na caderneta</h2>
        <p class="cad-nv-ok-sub">{{ fiadoSalvo.clienteNome }}<template v-if="clienteAtual?.funcao"> ({{ clienteAtual.funcao }})</template> · {{ fiadoSalvo.lojaNome }}<template v-if="lojaLocal(fiadoSalvo.lojaId)"> ({{ lojaLocal(fiadoSalvo.lojaId) }})</template></p>
      </div>

      <div class="cad-lancar-body cad-nv-body">
        <div class="cad-nv-recibo">
          <div v-for="i in fiadoSalvo.itens" :key="i.id" class="cad-nv-recibo-linha">
            <div class="cad-nv-recibo-emoji">{{ i.emoji }}</div>
            <div class="cad-nv-recibo-desc">
              <div class="cad-nv-recibo-nome">{{ i.qty }}× {{ i.nome }}</div>
              <div class="cad-nv-recibo-unit">R$ {{ fmt(i.preco) }} cada</div>
            </div>
            <div class="cad-nv-recibo-val">R$ {{ fmt(i.subtotal) }}</div>
          </div>

          <div v-if="descontoDe(fiadoSalvo) > 0" class="cad-nv-recibo-linha">
            <div class="cad-nv-recibo-emoji">🏷️</div>
            <div class="cad-nv-recibo-desc">
              <div class="cad-nv-recibo-nome">Desconto</div>
              <div v-if="fiadoSalvo.descontoMotivo" class="cad-nv-recibo-unit">{{ fiadoSalvo.descontoMotivo }}</div>
            </div>
            <div class="cad-nv-recibo-val">− R$ {{ fmt(descontoDe(fiadoSalvo)) }}</div>
          </div>

          <div class="cad-nv-recibo-total">
            <span>Total</span>
            <strong>R$ {{ fmt(fiadoSalvo.total) }}</strong>
          </div>
        </div>

        <div class="cad-nv-datas">
          <div class="cad-nv-datas-item">
            <i class="fas fa-calendar-day"></i>
            <div>
              <small>Data da compra</small>
              <b>{{ fmtBR(fiadoSalvo.dataVenda) }}</b>
            </div>
          </div>
          <div class="cad-nv-datas-item cad-nv-datas-item--cobr">
            <i class="fas fa-calendar-check"></i>
            <div>
              <small>Data de cobrança</small>
              <b>{{ fmtBR(fiadoSalvo.dataVenc) }}</b>
            </div>
          </div>
        </div>

        <button type="button" class="cad-nv-desfazer" @click="desfazerFiadoSalvo">
          <i class="fas fa-rotate-left"></i> Foi engano? Desfazer
        </button>
      </div>

      <div class="cad-footer-lancar">
        <button class="cad-btn-salvar" @click="concluirFiadoSalvo">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Voltar para a lista
        </button>
      </div>
    </div>

    <!-- ══ TELA: RESUMO ════════════════════════════════════ -->
    <div v-else-if="tela === 'resumo'" class="cad-tela cad-tela--resumo">
      <div class="cad-spiral">
        <span v-for="n in 12" :key="n"></span>
      </div>
      <div class="cad-hdr">
        <div class="cad-hdr-row">
          <div class="cad-hdr-titulo-group">
            <BotaoVoltar @voltar="irPara('dashboard')" />
            <h2 class="cad-hdr-titulo">{{ modoResumo === 'historico' ? 'Histórico' : 'Cobranças' }}</h2>
          </div>
        </div>

      </div>

      <div ref="resumoListaEl" class="cad-resumo-lista" @scroll.passive="aoRolarResumo">
        <div v-if="stats.qtdCompras > 0" class="vc-topo">
          <!-- Números do momento (mesmo bloco da consulta de vendas do Admin) -->
          <div class="vc-kpis">
            <div class="vc-kpi vc-kpi--main">
              <div class="vc-kpi-topo">
                <div>
                  <div class="vc-kpi-rot">Em aberto</div>
                  <div class="vc-kpi-val">R$ {{ fmt(kpiResumo.totalAberto) }}</div>
                </div>
                <div class="vc-kpi-pilulas">
                  <span class="vc-kpi-pilula"><i class="fas fa-receipt"></i><b>{{ kpiResumo.qtdAbertas }}</b> {{ kpiResumo.qtdAbertas === 1 ? 'compra' : 'compras' }}</span>
                  <span class="vc-kpi-pilula"><i class="fas fa-user"></i><b>{{ kpiResumo.qtdClientesDevendo }}</b> {{ kpiResumo.qtdClientesDevendo === 1 ? 'cliente' : 'clientes' }}</span>
                  <span v-if="modoResumo === 'historico'" class="vc-kpi-pilula"><i class="fas fa-circle-check"></i>Recebido hoje <b>R$ {{ fmt(kpiResumo.recebidoHoje) }}</b></span>
                </div>
              </div>
              <div class="vc-kpi-sub">
                <div class="vc-kpi-sub-item vc-kpi-sub-item--vencido" :class="{ ativo: kpiResumo.totalVencido > 0 }">
                  <div class="vc-kpi-sub-rot"><i class="fas fa-triangle-exclamation"></i> Vencido</div>
                  <div class="vc-kpi-sub-linha">
                    <b>R$ {{ fmt(kpiResumo.totalVencido) }}</b>
                    <small>{{ kpiResumo.qtdVencidas }} {{ kpiResumo.qtdVencidas === 1 ? 'atrasada' : 'atrasadas' }}</small>
                  </div>
                </div>
                <div class="vc-kpi-sub-item vc-kpi-sub-item--hoje" :class="{ ativo: kpiResumo.qtdHoje > 0 }">
                  <div class="vc-kpi-sub-rot"><i class="fas fa-calendar-day"></i> Vence hoje</div>
                  <div class="vc-kpi-sub-linha">
                    <b>R$ {{ fmt(kpiResumo.totalHoje) }}</b>
                    <small>{{ kpiResumo.qtdHoje }} {{ kpiResumo.qtdHoje === 1 ? 'compra' : 'compras' }}</small>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="vc-abas" role="tablist">
            <button v-for="a in abasResumo" :key="a.id" type="button" role="tab" :aria-selected="modoResumo === a.id"
              class="vc-aba" :class="{ sel: modoResumo === a.id }" @click="modoResumo = a.id">{{ a.nome }}</button>
          </div>

          <!-- Busca/filtros do resumo ficam próprios: botão de filtros fora
               da pílula com ponto de ativo, limpar ✕ e painel segmentado —
               BuscaChips mudaria desenho e semântica das Cobranças. -->
          <div class="vc-barra">
            <label class="vc-busca">
              <i class="fas fa-magnifying-glass"></i>
              <input :value="buscaResumo" type="search" enterkeyhint="search" @input="buscaResumo = $event.target.value" :placeholder="modoResumo === 'historico' ? 'Buscar cliente, loja ou item' : 'Buscar loja ou cliente'" autocomplete="off">
              <button v-if="buscaResumo" type="button" class="vc-busca-x" aria-label="Limpar busca" @click="buscaResumo = ''"><i class="fas fa-xmark"></i></button>
            </label>
            <button
              type="button" class="vc-filtro-btn" :class="{ aberto: filtrosAbertos, ativo: filtroAtivoResumo }"
              :aria-expanded="filtrosAbertos" aria-controls="vc-filtros-painel"
              :aria-label="filtroAtivoResumo ? 'Filtros (um filtro ativo)' : 'Filtros'" @click="filtrosAbertos = !filtrosAbertos"
            >
              <i class="fas fa-sliders"></i>
              <span v-if="filtroAtivoResumo" class="vc-filtro-dot"></span>
            </button>
          </div>

          <div id="vc-filtros-painel" class="vc-painel" :class="{ aberto: filtrosAbertos }" :aria-hidden="!filtrosAbertos">
            <div class="vc-painel-inner">
              <div class="vc-painel-card">
                <div class="vc-painel-rot">{{ modoResumo === 'historico' ? 'Mostrar vendas' : 'Mostrar cobranças' }}</div>
                <div class="vc-seg" :class="{ 'vc-seg--muitos': filtrosListaResumo.length > 3 }" role="radiogroup">
                  <button
                    v-for="f in filtrosListaResumo" :key="f.id" type="button" role="radio" class="vc-seg-btn"
                    :aria-checked="filtroSelecionadoResumo === f.id" :class="{ sel: filtroSelecionadoResumo === f.id }"
                    :tabindex="filtrosAbertos ? 0 : -1" @click="escolherFiltroResumo(f.id)"
                  >
                    <span class="vc-seg-nome">{{ f.nome }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button v-if="filtroAtivoResumo && !filtrosAbertos" type="button" class="vc-filtro-ativo" @click="escolherFiltroResumo('todos')">
            <i class="fas fa-filter"></i> {{ rotuloFiltroAtivoResumo }} <i class="fas fa-xmark vc-filtro-ativo-x"></i>
          </button>
        </div>

        <!-- HISTÓRICO: lista única, da venda mais recente para a mais antiga -->
        <template v-if="modoResumo === 'historico'">
          <div v-if="movimentosFiltrados.length" class="vc-lista">
            <button v-for="m in movimentosFiltrados" :key="m.chave" type="button" class="vc-linha" @click="abrirDetalheFiado(m.fiado)">
              <template v-if="m.tipo === 'pagamento'">
                <span class="vc-av vc-av--pago"><i class="fas fa-circle-check"></i></span>
                <span class="vc-linha-txt">
                  <span class="vc-linha-nome">{{ m.fiado.clienteNome }}</span>
                  <span class="vc-linha-sub">Pagamento · {{ fmtBR(m.data) }}<template v-if="fmtHora(m.hora)"> {{ fmtHora(m.hora) }}</template> · {{ m.fiado.lojaNome }}</span>
                  <span class="vc-linha-sub vc-linha-sub--pag">{{ m.quitou ? `Quitou a compra de R$ ${fmt(m.fiado.total)}` : `Pagou em parte · faltou R$ ${fmt(m.saldoDepois)}` }}</span>
                </span>
                <span class="vc-linha-val vc-linha-val--pago">+ R$ {{ fmt(m.valor) }}</span>
              </template>
              <template v-else>
                <span class="vc-av" :class="{ 'vc-av--pago': m.fiado.saldo <= 0.01 }">
                  <i v-if="m.fiado.saldo <= 0.01" class="fas fa-check"></i><template v-else>{{ iniciais(m.fiado.clienteNome) }}</template>
                </span>
                <span class="vc-linha-txt">
                  <span class="vc-linha-nome">{{ m.fiado.clienteNome }}</span>
                  <span class="vc-linha-sub">{{ fmtBR(m.fiado.dataVenda) }} · {{ m.fiado.lojaNome }} · {{ qtdItens(m.fiado) || 'Valor avulso' }}</span>
                  <span v-if="totalPagoF(m.fiado) > 0 && m.fiado.saldo > 0.01" class="vc-linha-sub vc-linha-sub--pag">Já pagou R$ {{ fmt(totalPagoF(m.fiado)) }} · falta R$ {{ fmt(m.fiado.saldo) }}</span>
                </span>
                <span class="vc-linha-val" :class="{ 'vc-linha-val--pago': m.fiado.saldo <= 0.01 }">R$ {{ fmt(m.fiado.total) }}</span>
              </template>
            </button>
          </div>
          <EstadoVazio v-else variante="consulta"
            :texto="stats.qtdCompras === 0
              ? 'Nenhuma venda lançada ainda. O histórico nasce do primeiro fiado.'
              : (filtroHist === 'recebimentos' ? 'Nenhum pagamento encontrado.' : 'Nenhuma venda encontrada.')">
            <button v-if="stats.qtdCompras === 0" type="button" class="btn btn-primary btn-sm" @click="irParaNovaVenda">
              <i class="fas fa-plus" aria-hidden="true"></i> Lançar fiado
            </button>
          </EstadoVazio>
          <p v-if="movimentosFiltrados.length && movimentosOrdenados.length > LIMITE_HIST && !buscaResumo.trim()" class="vc-mais">Mostrando as {{ LIMITE_HIST }} mais recentes. Use a busca para achar as antigas.</p>
        </template>

        <!-- COBRANÇAS: loja → cliente, tudo recolhido (o card já mostra total e vencidos) -->
        <template v-else>
          <EstadoVazio v-if="!gruposResumo.length" variante="caderneta" icone="fas fa-inbox" :texto="textoVazioResumo">
            <button v-if="!buscaResumo.trim() && filtroSit !== 'vencidos'" type="button" class="btn btn-primary btn-sm" @click="irParaNovaVenda">
              <i class="fas fa-plus" aria-hidden="true"></i> Lançar fiado
            </button>
          </EstadoVazio>

          <div v-for="g in gruposResumo" :key="g.lojaId" class="cad-grupo-loja">
            <div class="cad-loja-header" :class="{ colapsado: lojaColapsada(g) }" @click="!lojaUnica && alternarLoja(g)" :style="lojaUnica ? 'cursor: default' : null">
              <svg class="cad-loja-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
              <span class="cad-loja-nome">
                {{ g.lojaNome }}
                <small v-if="lojaLocal(g.lojaId)" class="cad-loja-local">{{ lojaLocal(g.lojaId) }}</small>
                <small class="cad-loja-local">{{ g.clientes.length }} {{ g.clientes.length === 1 ? 'cliente' : 'clientes' }}</small>
              </span>
              <span class="cad-loja-dir">
                <span class="cad-loja-total">R$ {{ fmt(g.total) }}</span>
                <span v-if="filtroSit === 'todos' && g.vencidos" class="cad-chip cad-chip--red">{{ g.vencidos }} {{ g.vencidos > 1 ? 'vencidos' : 'vencido' }}</span>
              </span>
              <svg v-if="!lojaUnica" class="cad-loja-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
            </div>

            <div class="cad-grupo-clientes cad-grupo-clientes--indent" :class="{ colapsado: lojaColapsada(g) }">
              <div v-for="c in g.clientes" :key="c.clienteId" class="cad-cli-card" :class="{ atrasado: c.atrasado }">

                <div class="cad-cli-header" :class="{ colapsado: clienteColapsado(g, c) }" @click="alternarCliente(g, c)">
                  <div class="cad-cli-avatar" :class="{ atrasado: c.atrasado }">{{ iniciais(c.clienteNome) }}</div>
                  <div class="cad-cli-info">
                    <div class="cad-cli-nome">{{ c.clienteNome }}</div>
                    <div v-if="c.clienteFuncao" class="cad-cli-sub">
                      <span class="cad-funcao-tag cad-funcao-tag--linha">{{ c.clienteFuncao }}</span>
                    </div>
                  </div>
                  <div class="cad-cli-valor" :class="{ 'cad-cli-valor--red': c.atrasado }">
                    <b>R$ {{ fmt(c.saldo) }}</b>
                    <span class="cad-cli-status" :class="statusCliente(c).cls">{{ statusCliente(c, true).txt }}</span>
                  </div>
                  <svg class="cad-cli-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
                </div>

                <!-- Ações sempre visíveis, mesmo com o cliente recolhido (expandir só
                     mostra as compras — a mesma fileira, sem duplicar). Rótulo de texto
                     em Receber/Cobrar/Pix; Pix também sem telefone (QR presencial).
                     "Receber" é a forma curta de "Registrar pagamento" (o título do
                     modal que ele abre): na fileira de 360px o nome cheio não cabe,
                     e "Quitar" prometeria o total, mas o modal oferece Total/Parcial. -->
                <div class="cad-cli-btns" @click.stop>
                  <button v-if="c.saldo > 0.01" type="button" class="cad-btn-quitar" aria-label="Receber — registrar pagamento" @click="abrirQuitarTudo(c)">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                    Receber
                  </button>
                  <button
                    v-if="c.telefone"
                    type="button" class="cad-btn-zap" aria-label="Cobrar pelo WhatsApp" title="Cobrar pelo WhatsApp"
                    @click="abrirWhatsapp(c)"
                  ><i class="fab fa-whatsapp" aria-hidden="true"></i> Cobrar</button>
                  <button
                    v-if="c.saldo > 0.01"
                    type="button" class="cad-btn-pix"
                    :aria-label="`Pix de R$ ${fmt(c.saldo)}`"
                    :title="`Pix de R$ ${fmt(c.saldo)}`"
                    @click="abrirPixCopiaECola(c)"
                  >
                    <i class="fas fa-qrcode" aria-hidden="true"></i> Pix
                  </button>
                  <button type="button" class="cad-btn-venda cad-btn-icone" aria-label="Lançar fiado" title="Lançar fiado" @click="iniciarVendaResumo(g, c)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  </button>
                </div>

                <div class="cad-compras-lista" :class="{ colapsado: clienteColapsado(g, c) }">
                  <CadernetaSwipeItem
                    v-for="f in c.fiados" :key="f.id"
                    :id="f.id" scope="compras"
                    :titulo="'Compra de ' + fmtDataHora(f)"
                    class="cad-compra-swipe"
                    :class="{ 'compra-atrasada': f.atrasada }"
                    :actions="compraSwipeActions(f)"
                    @click="abrirDetalheFiado(f)"
                    @edit="abrirEditarFiado(f)"
                    @receive="abrirReceber(f)"
                    @receipt="enviarComprovanteFiado(f)"
                    @delete="confirmarExcluirFiado(f)"
                  >
                    <div class="cad-compra-esq">
                      <span class="cad-compra-data">{{ fmtDataHora(f) }}</span>
                      <span class="cad-compra-itens">{{ qtdItens(f) }}</span>
                      <div v-if="f.pagamentos?.length" class="cad-compra-pgto">
                        <div class="cad-compra-pgto-linha">
                          <span class="cad-compra-pgto-recebido"><i class="fas fa-check-circle"></i> R$ {{ fmt(totalPagoF(f)) }}</span>
                          <span class="cad-compra-pgto-falta">falta R$ {{ fmt(f.saldo) }}</span>
                        </div>
                        <div class="cad-compra-pgto-bar"><div class="cad-compra-pgto-bar-fill" :style="{ width: pctPago(f) + '%' }"></div></div>
                      </div>
                    </div>
                    <div class="cad-compra-dir">
                      <span class="cad-compra-valor" :class="{ 'cad-compra-valor--red': f.atrasada }">R$ {{ fmt(f.saldo) }}</span>
                      <div class="cad-compra-meta">
                        <span class="cad-chip" :class="f.atrasada ? 'cad-chip--red' : 'cad-chip--neutral'">
                          <template v-if="f.dataVenc"><i class="fas" :class="f.atrasada ? 'fa-calendar-xmark' : 'fa-calendar-days'"></i> {{ f.atrasada ? 'Venceu' : 'Vence' }} {{ fmtBR(f.dataVenc).slice(0, 5) }}</template>
                          <button v-else type="button" class="cad-chip-btn" @click.stop="abrirEditarVenc(f)"><i class="fas fa-calendar-plus"></i> Agendar</button>
                        </span>
                      </div>
                    </div>
                  </CadernetaSwipeItem>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <Transition name="cad-voltar-topo">
        <button v-if="mostrarTopoResumo" type="button" class="cad-voltar-topo" aria-label="Voltar ao topo" title="Voltar ao topo" @click="voltarAoTopoResumo">
          <i class="fas fa-arrow-up"></i>
        </button>
      </Transition>
    </div>

    <!-- ══ TELA: CALCULADORA ════════════════════════════════ -->
    <!-- ══ CALCULADORA DE TAXAS: agora é modal (ver seção de modais) ══ -->

    <!-- ═══ MODAIS ══════════════════════════════════════════ -->
    <Teleport to="body">
      <!-- Folha: enviar o cardápio ao cliente -->
      <EnviarCardapioSheet v-if="modalEnviarCardapio" :link="urlCardapioEnvio" :nome-loja="s.company.nome || 'loja'" @close="modalEnviarCardapio = false" @abrir-cardapio="modalEnviarCardapio = false; irPara('cardapio')" />

      <!-- Modal Preços das categorias -->
      <div v-if="modalPrecos" class="cad-modal-overlay cad-modal-overlay--top" @click.self="modalPrecos=false">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header"><div class="cad-modal-titulo"><i class="fas fa-tag"></i> Categorias e preços</div><button class="cad-btn-fechar" @click="modalPrecos=false"><i class="fas fa-xmark"></i></button></div>
          <p class="cad-nv-precos-dica">O preço de cima é o padrão e vale pra todos os sabores. Produtos do Cardápio com preço diferente do padrão (ex.: um sabor mais caro) já aparecem sozinhos dentro da categoria. Aqui você cadastra outros valores que quiser ter como atalho.</p>
          <div v-for="c in categoriasVenda" :key="c.id" class="cad-nv-preco-bloco">
            <label class="cad-nv-extras-rot"><input v-model="categoriasOcultas" type="checkbox" :value="c.id"> Ocultar {{ c.nome }} ao lançar fiado</label>
            <div class="cad-nv-preco-linha">
              <span class="cad-nv-preco-emoji">{{ c.emoji }}</span>
              <span class="cad-nv-preco-nome">{{ c.nome }}</span>
              <div class="cad-nv-preco-campo">
                <span>R$</span>
                <input
                  :id="`preco-${c.id}`"
                  type="text" inputmode="numeric" placeholder="0,00"
                  :value="formPrecos[c.id]"
                  @input="onInputPreco(c.id, $event)"
                >
              </div>
            </div>
            <div class="cad-nv-extras-linha">
              <span class="cad-nv-extras-rot">Outros valores:</span>
              <button v-for="atalho in atalhosExtras(c.id)" :key="idExtra(c.id, atalho.preco, atalho.nome)" type="button" class="chip ativo cad-nv-extra-chip" @click="removerAtalhoExtra(c.id, atalho)" :title="`Tirar ${atalho.nome || 'R$ ' + fmt(atalho.preco)}`">
                {{ atalho.nome ? `${atalho.nome} · ` : '' }}R$ {{ fmt(atalho.preco) }} <i class="fas fa-xmark"></i>
              </button>
              <div class="cad-nv-extra-novo" style="display:flex;gap:4px;flex-wrap:wrap">
                <input type="text" style="width:150px;font-family:var(--font);text-align:left" placeholder="Ex.: Caixinha" v-model="extraNomeNovo[c.id]">
                <input type="text" inputmode="numeric" placeholder="Preço" :value="extraNovo[c.id]"
                  @input="extraNovo[c.id] = fmtMoedaCampoDigitos($event)" @keyup.enter="guardarAtalhoNomeado(c)">
                <button type="button" class="cad-btn-primary" @click="guardarAtalhoNomeado(c)"><i class="fas fa-plus"></i></button>
              </div>
            </div>
          </div>
          <button class="cad-btn-primary" @click="salvarPrecos_"><i class="fas fa-check"></i> Salvar preços</button>
        </div>
      </div>

      <!-- Modal Loja: campos próprios (cad-form-*) de propósito — desenho
           diferente do .fg/.input dos Campo* e cadastro que avança o
           fluxo da Bete ao salvar; não forçar a troca aqui. Idem cliente,
           receber/quitar, preços e calculadora. -->
      <!-- Modal Loja -->
      <div v-if="modalLoja" class="cad-modal-overlay cad-modal-overlay--top" @click.self="modalLoja=null">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header"><div class="cad-modal-titulo">{{ editandoLoja ? 'Editar Loja' : 'Nova Loja' }}</div><button class="cad-btn-fechar" @click="modalLoja=null"><i class="fas fa-xmark"></i></button></div>
          <div class="cad-form-group">
            <label class="cad-form-label">Nome da loja *</label>
            <input class="cad-form-input" :class="{ 'cad-form-input--erro': avisoLoja.dup }" v-model="formLoja.nome" placeholder="Ex: Escritório Santos" autofocus>
            <div v-if="avisoLoja.dup" class="cad-form-aviso cad-form-aviso--erro">
              <i class="fas fa-circle-exclamation"></i>
              <span>Já existe uma loja chamada <strong>{{ avisoLoja.dup.nome }}</strong><template v-if="avisoLoja.dup.arquivado"> (arquivada)</template>. Use outro nome<template v-if="avisoLoja.dup.arquivado"> ou reative a arquivada</template>.</span>
            </div>
            <div v-else-if="avisoLoja.afeta" class="cad-form-aviso">
              <i class="fas fa-shield-halved"></i>
              <span>
                O novo nome será atualizado em <strong>{{ avisoLoja.vendas }} venda(s)</strong><template v-if="avisoLoja.abertas"> — {{ avisoLoja.abertas }} em aberto (R$ {{ fmt(avisoLoja.saldo) }})</template> nas Cobranças.
                Nenhuma venda, valor, vencimento ou pagamento é apagado ou alterado.
              </span>
            </div>
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Local (opcional)</label>
            <input class="cad-form-input" v-model="formLoja.referencia" placeholder="Ex: Shopping Leblon, Galeria 2000">
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Bairro (opcional)</label>
            <input class="cad-form-input" v-model="formLoja.bairro" placeholder="Ex: Leblon">
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Dia em que costuma pagar <span class="cad-form-label-aux">(Automático aprende pelo histórico)</span></label>
            <div class="cad-funcao-chips">
              <button v-for="o in opcoesPagaEm" :key="'l' + o.id" type="button" class="cad-funcao-chip"
                :class="{ ativo: (formLoja.pagaEm || '') === o.id }" @click="formLoja.pagaEm = o.id">{{ o.n }}</button>
            </div>
          </div>
          <button class="cad-btn-primary" @click="salvarLoja_" :disabled="!formLoja.nome.trim() || !!avisoLoja.dup || salvandoCadastro">
            {{ editandoLoja ? 'Salvar Alterações' : 'Cadastrar Loja' }}
          </button>
        </div>
      </div>

      <!-- Modal: QR Code Pix da cobrança (botão "Pix") — mostrar ao cliente pra pagar na hora -->
      <div v-if="pixSegundaMsg" class="cad-modal-overlay cad-modal-overlay--top" @click.self="pixSegundaMsg = null">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header">
            <div class="cad-modal-titulo"><i class="fas fa-qrcode"></i> Pix para {{ pixSegundaMsg.nome }}</div>
            <button class="cad-btn-fechar" @click="pixSegundaMsg = null"><i class="fas fa-xmark"></i></button>
          </div>
          <div style="display:flex;flex-direction:column;align-items:center">
            <div class="cad-pix-qr-wrap">
              <div v-if="pixSegundaQrSvg" class="cad-pix-qr" v-html="pixSegundaQrSvg"></div>
              <div v-else class="cad-pix-qr-erro"><i class="fas fa-triangle-exclamation"></i> Não deu pra gerar o QR</div>
            </div>
            <p class="cad-pix-hint">
              <template v-if="pixSegundaMsg.tel">Cliente paga exatamente <strong>R$ {{ fmt(pixSegundaMsg.valor) }}</strong> ao apontar a câmera ou abrir o Pix no banco e escanear.</template>
              <template v-else>Sem telefone cadastrado: mostre este QR para o cliente pagar <strong>R$ {{ fmt(pixSegundaMsg.valor) }}</strong> na hora, escaneando com o banco dele.</template>
            </p>
          </div>
          <div class="cad-pix-acoes">
            <button type="button" class="cad-pix-copiar cad-pix-copiar--modal" :class="{ copiado: pixCopiaCopiado }" aria-live="polite" @click="copiarCodigoPixModal">
              <i class="fas" :class="pixCopiaCopiado ? 'fa-check' : 'fa-copy'" aria-hidden="true"></i>
              {{ pixCopiaCopiado ? 'Copiado!' : 'Copiar código' }}
            </button>
            <button v-if="pixSegundaMsg.tel" type="button" class="cad-btn-primary cad-pix-enviar" @click="enviarCodigoPixWhatsapp">
              <i class="fab fa-whatsapp" aria-hidden="true"></i> Enviar no WhatsApp
            </button>
          </div>
        </div>
      </div>

      <!-- Modal Cliente -->
      <div v-if="modalCliente" class="cad-modal-overlay cad-modal-overlay--top" @click.self="modalCliente=null">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header"><div class="cad-modal-titulo">{{ editandoCliente ? 'Editar Cliente' : 'Nova Cliente' }}</div><button class="cad-btn-fechar" @click="modalCliente=null"><i class="fas fa-xmark"></i></button></div>
          <div class="cad-form-group">
            <label class="cad-form-label">Nome *</label>
            <input class="cad-form-input" v-model="formCliente.nome" placeholder="Nome completo" autofocus>
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Telefone / WhatsApp</label>
            <div class="cad-input-with-btn">
              <input class="cad-form-input" v-model="formCliente.telefone" placeholder="(21) 9 9999-9999" type="tel" @input="formatarTelefone" style="flex: 1">
              <button v-if="canImportContact" class="cad-btn-agenda" @click="importarDaAgenda" title="Importar da agenda">
                <i class="fas fa-address-book"></i>
              </button>
            </div>
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Função <span class="cad-form-label-aux">(opcional — ajuda a diferenciar nomes iguais; não vai na mensagem)</span></label>
            <div class="cad-funcao-chips">
              <button v-for="fn in funcoesOpcoes" :key="fn" type="button" class="cad-funcao-chip"
                      :class="{ ativo: mesmaFuncao(fn, formCliente.funcao) }" @click="alternarFuncao(fn)">{{ fn }}</button>
              <button v-if="!novaFuncaoAberta" type="button" class="cad-funcao-chip cad-funcao-chip--nova" @click="abrirNovaFuncao">
                <i class="fas fa-plus"></i> Outra
              </button>
            </div>
            <div v-if="novaFuncaoAberta" class="cad-input-with-btn">
              <input ref="novaFuncaoInput" class="cad-form-input" v-model="novaFuncaoTexto" maxlength="30"
                     placeholder="Ex: Caixa, Recepcionista" style="flex: 1" @keyup.enter="confirmarNovaFuncao">
              <button type="button" class="cad-btn-agenda" @click="confirmarNovaFuncao" title="Usar esta função"><i class="fas fa-check"></i></button>
            </div>
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Como ela costuma pagar? <span class="cad-form-label-aux">(só você vê; ajuda a decidir o fiado)</span></label>
            <div class="cad-funcao-chips">
              <button v-for="t in [{ id: 'confiavel', n: 'Confiável' }, { id: 'enrola', n: 'Enrola' }, { id: 'evitar', n: 'Evitar fiado' }]" :key="t.id" type="button" class="cad-funcao-chip"
                :class="{ ativo: formCliente.perfilManual === t.id }" @click="formCliente.perfilManual = formCliente.perfilManual === t.id ? '' : t.id">{{ t.n }}</button>
            </div>
            <textarea class="cad-form-input" v-model="formCliente.obs" rows="3" maxlength="600" style="margin-top:8px;resize:vertical"
              placeholder="Anotações: desculpas, combinados, dia que costuma pagar…"></textarea>
          </div>
          <div class="cad-form-group">
            <label class="cad-form-label">Dia em que paga <span class="cad-form-label-aux">(Automático segue a loja e o histórico)</span></label>
            <div class="cad-funcao-chips">
              <button v-for="o in opcoesPagaEm" :key="'c' + o.id" type="button" class="cad-funcao-chip"
                :class="{ ativo: (formCliente.pagaEm || '') === o.id }" @click="formCliente.pagaEm = o.id">{{ o.n }}</button>
            </div>
          </div>
          <div v-if="editandoCliente" class="cad-form-group">
            <label class="cad-form-label">Ela ainda compra aqui? <span class="cad-form-label-aux">(inativa sai das sugestões de reativar; histórico fica)</span></label>
            <div class="cad-funcao-chips">
              <button type="button" class="cad-funcao-chip" :class="{ ativo: !formCliente.inativo }" @click="formCliente.inativo = false">Ativa</button>
              <button v-for="m in MOTIVOS_INATIVO" :key="m.id" type="button" class="cad-funcao-chip"
                :class="{ ativo: formCliente.inativo && formCliente.motivoInativo === m.id }"
                @click="formCliente.inativo = true; formCliente.motivoInativo = m.id">{{ m.nome }}</button>
            </div>
          </div>
          <div v-if="editandoCliente && lojas.length > 1" class="cad-form-group">
            <label class="cad-form-label">Loja</label>
            <select class="cad-form-input" v-model="formCliente.lojaId">
              <option v-for="l in lojas" :key="l.id" :value="l.id">{{ l.nome }}</option>
            </select>
          </div>
          <button class="cad-btn-primary" @click="salvarCliente_" :disabled="!formCliente.nome.trim() || salvandoCadastro">
            {{ editandoCliente ? 'Salvar Alterações' : 'Cadastrar Cliente' }}
          </button>
        </div>
      </div>

      <!-- Modal Calculadora de Taxas — agora desliza de cima pra baixo (não
           mais bottom sheet): assim os campos ficam longe do teclado, que
           cobre a parte de baixo da tela no celular. -->
      <Transition name="calc-modal">
        <div v-if="calculadoraAberta" class="cad-modal-overlay calc-modal-overlay cad-modal-overlay--top" @click.self="fecharCalculadora">
          <div class="cad-modal-sheet calc-modal-sheet">
            <div class="cad-modal-header calc-modal-header">
              <div class="cad-modal-titulo"><i class="fas fa-calculator"></i> Calculadora de Taxas</div>
              <button class="cad-btn-fechar" @click="fecharCalculadora"><i class="fas fa-xmark"></i></button>
            </div>
            
            <div class="calc-input-wrap">
              <div class="calc-input-label">Valor líquido desejado</div>
              <div class="calc-input-linha">
                <span class="calc-input-prefixo">R$</span>
                <input
                  ref="calcInputRef"
                  class="calc-input-field"
                  type="tel"
                  inputmode="numeric"
                  placeholder="0,00"
                  v-model="rawCalcInput"
                  @input="handleCalcInput"
                >
              </div>
            </div>

            <Transition name="calc-fade" mode="out-in">
              <div class="calc-results" :key="rawCalcInput ? 'com-valor' : 'vazio'">
                <div class="calc-result-card debito">
                  <div class="calc-result-icon"><i class="fas fa-credit-card"></i></div>
                  <div class="calc-result-info">
                    <div class="calc-result-tipo">Débito na hora <span class="calc-result-taxa">· {{ taxaStr(taxasMaquineta.debito) }}</span></div>
                  </div>
                  <div class="calc-result-val debito">R$ {{ resultDebito }}</div>
                </div>

                <div class="calc-result-card credito">
                  <div class="calc-result-icon"><i class="fas fa-money-bill-wave"></i></div>
                  <div class="calc-result-info">
                    <div class="calc-result-tipo">Crédito à vista <span class="calc-result-taxa">· {{ taxaStr(taxasMaquineta.credito_avista) }}</span></div>
                  </div>
                  <div class="calc-result-val credito">R$ {{ resultCredito }}</div>
                </div>
              </div>
            </Transition>

            <button class="calc-clear-btn" @click="rawCalcInput = ''">
              <i class="fas fa-eraser"></i> Limpar valores
            </button>
          </div>
        </div>
      </Transition>

      <!-- Dialog remover loja: exclui se estiver vazia; senão arquiva (mantém histórico) -->
      <div v-if="paraExcluirLoja" class="cad-overlay" @click.self="paraExcluirLoja=null">
        <div class="cad-dialog">
          <template v-if="paraExcluirLoja._info.vendas === 0 && paraExcluirLoja._info.clientes === 0">
            <div class="cad-dialog-title">Excluir loja?</div>
            <div class="cad-dialog-sub">{{ paraExcluirLoja.nome }} não tem clientes nem vendas.</div>
          </template>
          <template v-else>
            <div class="cad-dialog-title">Arquivar loja?</div>
            <div class="cad-dialog-sub">
              {{ paraExcluirLoja.nome }} tem {{ paraExcluirLoja._info.clientes }} cliente(s) e {{ paraExcluirLoja._info.vendas }} venda(s).
              <template v-if="paraExcluirLoja._info.saldo > 0.01"> Atenção: ainda há <strong>saldo em aberto de R$ {{ fmt(paraExcluirLoja._info.saldo) }}</strong> em {{ paraExcluirLoja._info.abertas }} compra(s) — arquivar não apaga a dívida e a cobrança continua aparecendo.</template>
              Ela some da lista, mas o histórico fica guardado e você pode reativar depois.
            </div>
          </template>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" @click="paraExcluirLoja=null">Cancelar</button>
            <button class="cad-btn-confirm" :class="{ danger: paraExcluirLoja._info.vendas === 0 && paraExcluirLoja._info.clientes === 0 }" @click="excluirLoja_">
              {{ paraExcluirLoja._info.vendas === 0 && paraExcluirLoja._info.clientes === 0 ? 'Excluir' : 'Arquivar' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Dialog remover cliente: exclui se nunca teve venda; senão arquiva -->
      <div v-if="paraExcluirCliente" class="cad-overlay" @click.self="paraExcluirCliente=null">
        <div class="cad-dialog">
          <template v-if="paraExcluirCliente._info.vendas === 0">
            <div class="cad-dialog-title">Excluir cliente?</div>
            <div class="cad-dialog-sub">{{ paraExcluirCliente.nome }} não tem nenhuma venda registrada.</div>
          </template>
          <template v-else>
            <div class="cad-dialog-title">Arquivar cliente?</div>
            <div class="cad-dialog-sub">
              {{ paraExcluirCliente.nome }} tem {{ paraExcluirCliente._info.vendas }} venda(s) no histórico.
              <template v-if="paraExcluirCliente._info.abertas"> Ainda deve <strong>R$ {{ fmt(paraExcluirCliente._info.saldo) }}</strong> — a cobrança continua aparecendo.</template>
              Ela some da lista, mas o histórico fica guardado e você pode reativar depois.
            </div>
          </template>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" @click="paraExcluirCliente=null">Cancelar</button>
            <button class="cad-btn-confirm" :class="{ danger: paraExcluirCliente._info.vendas === 0 }" @click="excluirCliente_">
              {{ paraExcluirCliente._info.vendas === 0 ? 'Excluir' : 'Arquivar' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Dialog genérico de decisão (cliente já existe, mover vendas em aberto, juntar...) -->
      <div v-if="dialogAcao" class="cad-overlay" @click.self="dialogAcao=null">
        <div class="cad-dialog">
          <div class="cad-dialog-title">{{ dialogAcao.titulo }}</div>
          <div class="cad-dialog-sub">{{ dialogAcao.sub }}</div>
          <div class="cad-dialog-btns" :class="{ 'cad-dialog-btns--col': dialogAcao.botoes.length > 2 }">
            <button class="cad-btn-cancel" @click="dialogAcao=null">Cancelar</button>
            <button v-for="b in dialogAcao.botoes" :key="b.rotulo" class="cad-btn-confirm" @click="executarDialogAcao(b)">{{ b.rotulo }}</button>
          </div>
        </div>
      </div>

      <!-- Cadastros repetidos que já existem no banco -->
      <div v-if="modalRepetidos" class="cad-modal-overlay cad-modal-overlay--top" @click.self="modalRepetidos=null">
        <div class="cad-modal-sheet">
          <div class="cad-modal-header">
            <div class="cad-modal-titulo"><i class="fas fa-clone"></i> Cadastros repetidos</div>
            <button class="cad-btn-fechar" @click="modalRepetidos=null"><i class="fas fa-xmark"></i></button>
          </div>
          <div v-if="!modalRepetidos.lojas.length && !modalRepetidos.clientes.length" class="cad-dialog-sub">
            <i class="fas fa-circle-check"></i> Nenhuma loja ou cliente repetido. Tudo certo!
          </div>
          <template v-else>
            <p class="cad-dialog-sub">Toque em <strong>Manter este</strong> no cadastro que vale. Vendas e histórico dos outros passam para ele e os repetidos são removidos.</p>
            <div v-for="(g, gi) in modalRepetidos.lojas" :key="'l' + gi" class="cad-rep-grupo">
              <div class="cad-rep-titulo"><i class="fas fa-store"></i> Lojas com o mesmo nome</div>
              <div v-for="l in g" :key="l.id" class="cad-arq-item">
                <div class="cad-list-info">
                  <div class="cad-list-nome">{{ l.nome }}{{ l.arquivado ? ' (arquivada)' : '' }}</div>
                  <div class="cad-list-sub">{{ l.vendas }} venda(s)</div>
                </div>
                <button class="cad-arq-btn" @click="juntarGrupo('loja', g, l)">Manter este</button>
              </div>
            </div>
            <div v-for="(g, gi) in modalRepetidos.clientes" :key="'c' + gi" class="cad-rep-grupo">
              <div class="cad-rep-titulo"><i class="fas fa-user"></i> Clientes com o mesmo telefone</div>
              <div v-for="c in g" :key="c.id" class="cad-arq-item">
                <div class="cad-list-info">
                  <div class="cad-list-nome">{{ c.nome }}{{ c.arquivado ? ' (arquivada)' : '' }}</div>
                  <div class="cad-list-sub">{{ c.lojaNome }} · {{ c.telefone || 'sem telefone' }} · {{ c.vendas }} venda(s)</div>
                </div>
                <button class="cad-arq-btn" @click="juntarGrupo('cliente', g, c)">Manter este</button>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- Receber pagamento (folha no topo: não fica embaixo do teclado) -->
      <div v-if="fiadoReceber" class="cad-modal-overlay cad-modal-overlay--top" @click.self="fecharReceber">
        <div class="cad-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="receber-titulo">
          <div class="cad-modal-header">
            <div id="receber-titulo" class="cad-modal-titulo"><i class="fas fa-hand-holding-dollar"></i> Registrar pagamento</div>
            <button type="button" class="cad-btn-fechar" aria-label="Fechar" :disabled="salvandoReceber" @click="fecharReceber"><i class="fas fa-xmark"></i></button>
          </div>

          <div class="cad-edit-cliente-tag">
            <div class="cad-edit-avatar">{{ iniciais(fiadoReceber.clienteNome) }}</div>
            <div>
              <div class="cad-edit-nome">
                {{ fiadoReceber.clienteNome }}
                <span v-if="fiadoReceber.clienteFuncao" class="cad-funcao-tag">{{ fiadoReceber.clienteFuncao }}</span>
              </div>
              <div class="cad-edit-loja">{{ fiadoReceber.lojaNome }}</div>
            </div>
          </div>

          <div class="cad-det-saldo">
            <span>Saldo em aberto</span>
            <span class="cad-det-saldo-val">R$ {{ fmt(fiadoReceber.saldo) }}</span>
          </div>

          <div class="cad-form-group cad-receber-campo">
            <label class="cad-form-label" for="receber-valor">Valor pago</label>
            <div class="cad-valor-input-wrap">
              <span class="cad-valor-prefixo">R$</span>
              <input
                id="receber-valor"
                ref="receberInput"
                class="cad-valor-input"
                type="text" inputmode="numeric" placeholder="0,00" autocomplete="off"
                v-model="rawValorReceber"
                @input="handleValorReceberInput"
                @keyup.enter="confirmarReceber"
              >
            </div>
            <div class="cad-receber-atalhos">
              <button
                type="button" class="chip" :class="{ ativo: receberEhTotal }"
                @click="preencherValorReceberTudo"
              >Valor total</button>
            </div>
          </div>

          <CampoQuandoPagou v-model="dataPagamento" />

          <div class="cad-receber-feedback" aria-live="polite">
            <div v-if="receberExcede" class="cad-quitar-aviso">
              <i class="fas fa-circle-info"></i> Passa do saldo. Serão registrados só <strong>R$ {{ fmt(fiadoReceber.saldo) }}</strong>.
            </div>
            <div v-else-if="receberEhTotal" class="cad-receber-ok">
              <i class="fas fa-circle-check"></i> Quita esta compra
            </div>
            <div v-else-if="valorReceberNum > 0" class="cad-quitar-resumo">
              <span>Ainda fica faltando</span>
              <strong>R$ {{ fmt(receberRestante) }}</strong>
            </div>
          </div>

          <button
            type="button" class="cad-btn-primary"
            :disabled="!valorReceberNum || salvandoReceber"
            @click="confirmarReceber"
          ><i class="fas fa-check"></i> Registrar pagamento</button>
        </div>
      </div>

      <!-- Quitar ou receber parte (por cliente) -->
      <div v-if="clienteQuitar" class="cad-modal-overlay cad-modal-overlay--top" @click.self="fecharQuitar">
        <div class="cad-modal-sheet" role="dialog" aria-modal="true" aria-labelledby="quitar-titulo">
          <div class="cad-modal-header">
            <div id="quitar-titulo" class="cad-modal-titulo"><i class="fas fa-hand-holding-dollar"></i> Registrar pagamento</div>
            <button type="button" class="cad-btn-fechar" aria-label="Fechar" :disabled="salvandoQuitar" @click="fecharQuitar"><i class="fas fa-xmark"></i></button>
          </div>

          <div class="cad-edit-cliente-tag">
            <div class="cad-edit-avatar">{{ iniciais(clienteQuitar.clienteNome) }}</div>
            <div>
              <div class="cad-edit-nome">
                {{ clienteQuitar.clienteNome }}
                <span v-if="clienteQuitar.clienteFuncao" class="cad-funcao-tag">{{ clienteQuitar.clienteFuncao }}</span>
              </div>
              <div class="cad-edit-loja">{{ clienteQuitar.fiados.length }} compra{{ clienteQuitar.fiados.length > 1 ? 's' : '' }} em aberto</div>
            </div>
          </div>

          <div class="cad-det-saldo">
            <span>Saldo em aberto</span>
            <span class="cad-det-saldo-val">R$ {{ fmt(clienteQuitar.saldo) }}</span>
          </div>

          <div class="cad-quitar-modos" role="tablist">
            <button type="button" role="tab" :aria-selected="quitarModo === 'total'" class="cad-quitar-modo" :class="{ ativo: quitarModo === 'total' }" @click="quitarModo = 'total'">Total</button>
            <button type="button" role="tab" :aria-selected="quitarModo === 'parcial'" class="cad-quitar-modo" :class="{ ativo: quitarModo === 'parcial' }" @click="quitarModo = 'parcial'">Parcial</button>
          </div>

          <div v-if="quitarModo === 'total'" class="cad-receber-ok cad-receber-ok--bloco">
            <i class="fas fa-circle-check"></i>
            <span>Todas as {{ clienteQuitar.fiados.length }} compras ficam quitadas.</span>
          </div>

          <template v-else>
            <div class="cad-form-group cad-receber-campo">
              <label class="cad-form-label" for="quitar-valor">Valor pago</label>
              <div class="cad-valor-input-wrap">
                <span class="cad-valor-prefixo">R$</span>
                <input
                  id="quitar-valor"
                  ref="quitarInput"
                  class="cad-valor-input"
                  type="text" inputmode="numeric" placeholder="0,00" autocomplete="off"
                  v-model="rawValorQuitarParcial"
                  @input="onInputValorQuitarParcial"
                >
              </div>
            </div>

            <div class="cad-receber-feedback" aria-live="polite">
              <div v-if="quitarParcialValido" class="cad-quitar-resumo">
                <span>Ainda fica faltando</span>
                <strong>R$ {{ fmt(quitarParcialRestante) }}</strong>
              </div>
              <div v-else-if="valorQuitarParcialNum >= clienteQuitar.saldo - 0.01 && valorQuitarParcialNum > 0" class="cad-quitar-aviso">
                <i class="fas fa-circle-info"></i> Esse valor cobre toda a dívida. Use a aba <strong>Total</strong>.
              </div>
            </div>

            <div v-if="quitarParcialValido" class="cad-form-group">
              <div class="cad-form-label">Data combinada para o restante</div>
              <div class="cad-chip-row cad-chip-row--inicio">
                <button v-for="c in chipsVenc" :key="c.id" type="button" class="chip" :class="{ ativo: chipRestanteAtivo === c.id }" @click="setChipRestante(c.id)">{{ c.label }}</button>
              </div>
              <p v-if="sugestaoRestante?.aviso" class="cad-nv-sugestao"><i class="fas fa-wand-magic-sparkles"></i> {{ sugestaoRestante.aviso }}</p>
              <label class="cad-nv-data" :class="{ 'cad-nv-data--ok': dataVencRestante }">
                <i class="fas fa-calendar-check"></i>
                <span class="cad-nv-data-txt">
                  <template v-if="dataVencRestante">{{ fmtBR(dataVencRestante) }} <small>{{ rotuloDia(dataVencRestante) }}</small></template>
                  <template v-else>Escolher outra data…</template>
                </span>
                <i class="fas fa-chevron-down cad-nv-data-seta"></i>
                <input type="date" class="cad-nv-data-input" :min="hoje()" v-model="dataVencRestante" @change="chipRestanteAtivo = null">
              </label>
              <div v-if="dataVencRestante && dataVencRestante < hoje()" class="cad-quitar-aviso">Escolha uma data de hoje em diante.</div>
              <div v-else class="cad-quitar-nota">O valor pago abate as compras da mais antiga para a mais nova.</div>
            </div>
          </template>

          <CampoQuandoPagou v-model="dataPagamento" />

          <button
            v-if="quitarModo === 'total'"
            type="button" class="cad-btn-primary"
            :disabled="salvandoQuitar" @click="quitarTudo"
          ><i class="fas fa-check"></i> Quitar dívida</button>
          <button
            v-else
            type="button" class="cad-btn-primary"
            :disabled="salvandoQuitar || !quitarParcialPronto" @click="confirmarReceberParcial"
          ><i class="fas fa-check"></i> Registrar pagamento</button>
        </div>
      </div>

      <!-- Dialog excluir fiado -->
      <div v-if="fiadoExcluir" class="cad-overlay" @click.self="fiadoExcluir=null">
        <div class="cad-dialog">
          <div class="cad-dialog-title">{{ fiadoExcluir.pedidoUuid ? 'Compra nascida de um pedido' : excluirBloqueado ? 'Esta compra já tem pagamentos' : 'Excluir esta compra?' }}</div>
          <div class="cad-excl-resumo">
            <b>{{ fiadoExcluir.clienteNome }}</b>
            <span>{{ fiadoExcluir.lojaNome }} · {{ fmtDataHora(fiadoExcluir) }}</span>
            <span>{{ qtdItens(fiadoExcluir) || 'Valor avulso' }} · total R$ {{ fmt(fiadoExcluir.total) }}</span>
          </div>
          <div v-if="fiadoExcluir.pedidoUuid" class="cad-dialog-sub">
            Esta dívida nasceu de um pedido: excluir aqui apagaria a dívida e o pedido voltaria a cobrar sem rastro.
            Para corrigir, use o pedido (cancelar/editar) ou registre o recebimento aqui.
          </div>
          <div v-else-if="excluirBloqueado" class="cad-dialog-sub">
            Já foram recebidos <strong>R$ {{ fmt(totalPagoF(fiadoExcluir)) }}</strong>. Para não perder esse registro,
            estorne os pagamentos antes de excluir a compra.
          </div>
          <div v-else class="cad-dialog-sub">
            A compra será apagada de vez<template v-if="fiadoExcluir.saldo > 0.01"> e o cliente deixa de dever <strong>R$ {{ fmt(fiadoExcluir.saldo) }}</strong></template>.
            Não dá para desfazer. Se foi só um erro de digitação, use <strong>Corrigir → Editar</strong> no detalhe da compra.
          </div>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" @click="fiadoExcluir=null">Cancelar</button>
            <button v-if="fiadoExcluir.pedidoUuid" class="cad-btn-confirm" @click="fiadoExcluir=null">Entendi</button>
            <button v-else-if="excluirBloqueado" class="cad-btn-confirm" @click="fiadoDetalhe = fiadoExcluir; fiadoExcluir = null">Ver pagamentos</button>
            <button v-else class="cad-btn-confirm danger" :disabled="salvandoExcluir" @click="excluirFiado_">Excluir</button>
          </div>
        </div>
      </div>

      <!-- Dialog editar vencimento -->
      <div v-if="fiadoEditarVenc" class="cad-overlay" @click.self="fiadoEditarVenc=null">
        <div class="cad-dialog">
          <div class="cad-dialog-title"><i class="fas fa-calendar-days"></i> Agendar vencimento</div>
          <div class="cad-dialog-sub">{{ fiadoEditarVenc.clienteNome }} · R$ {{ fmt(fiadoEditarVenc.saldo) }}</div>
          <div class="cad-chip-row" style="margin-top:14px">
            <button v-for="c in chipsVenc" :key="c.id" class="chip" :class="{ ativo: chipEditarAtivo === c.id }" @click="setChipEditar(c.id)">{{ c.label }}</button>
          </div>
          <div class="cad-form-group" style="margin-top:10px">
            <label class="cad-form-label">Ou escolha uma data</label>
            <input class="cad-form-input" type="date" v-model="dataVencEditar" @change="chipEditarAtivo=null">
          </div>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" @click="fiadoEditarVenc=null">Cancelar</button>
            <button class="cad-btn-confirm" :disabled="!dataVencEditar" @click="salvarVencimento">Salvar</button>
          </div>
        </div>
      </div>

      <!-- Modal detalhe do fiado (somente leitura) -->
      <div v-if="fiadoDetalhe" class="cad-modal-overlay" @click.self="fiadoDetalhe=null">
        <div class="cad-modal-sheet cad-modal-sheet--tall">
          <div class="cad-modal-header">
            <div class="cad-modal-titulo"><i class="fas fa-receipt"></i> Detalhes da cobrança</div>
            <button class="cad-btn-fechar" @click="fiadoDetalhe=null"><i class="fas fa-xmark"></i></button>
          </div>

          <div class="cad-edit-cliente-tag">
            <div class="cad-edit-avatar">{{ iniciais(fiadoDetalhe.clienteNome) }}</div>
            <div>
              <div class="cad-edit-nome">
                {{ fiadoDetalhe.clienteNome }}
                <span v-if="fiadoDetalhe.clienteFuncao" class="cad-funcao-tag">{{ fiadoDetalhe.clienteFuncao }}</span>
                <span v-if="fiadoDetalhe.atrasada" class="cad-tag-vencido">Vencido</span>
                <span v-if="fiadoDetalhe.estornos?.length && fiadoDetalhe.saldo > 0.01" class="cad-chip cad-chip--warn" style="margin-left:6px">Reaberta</span>
              </div>
              <div class="cad-edit-loja">{{ fiadoDetalhe.lojaNome }}<template v-if="lojaLocal(fiadoDetalhe.lojaId)"> ({{ lojaLocal(fiadoDetalhe.lojaId) }})</template> · {{ fmtDataHora(fiadoDetalhe) }}</div>
            </div>
          </div>

          <p v-if="fiadoDetalhe.pedidoUuid" class="cad-det-sem-pagto">Dívida nascida de um pedido: o valor é o do pedido e só muda lá. Aqui dá pra receber, estornar pagamento e mudar o vencimento.</p>
          <div class="cad-det-itens">
            <div v-if="fiadoDetalheItens(fiadoDetalhe).length" class="cad-det-lista">
              <div v-for="i in fiadoDetalheItens(fiadoDetalhe)" :key="i.id" class="cad-det-item">
                <span class="cad-det-item-emoji">{{ i.emoji || '📦' }}</span>
                <span class="cad-det-item-nome">{{ i.nome }}</span>
                <span class="cad-det-item-tag">{{ i.qty }}x {{ fmt(i.preco || 0) }}</span>
                <span class="cad-det-item-sub">R$ {{ fmt(i.subtotal ?? (i.qty * (i.preco||0))) }}</span>
              </div>
            </div>
            <p v-else-if="fiadoDetalhe.descricaoLivre" class="cad-det-livre">{{ fiadoDetalhe.descricaoLivre }}</p>
            <div v-if="descontoDe(fiadoDetalhe) > 0" class="cad-det-lista">
              <div class="cad-det-item">
                <span class="cad-det-item-emoji">🏷️</span>
                <span class="cad-det-item-nome">Desconto<template v-if="fiadoDetalhe.descontoMotivo"> · {{ fiadoDetalhe.descontoMotivo }}</template></span>
                <span class="cad-det-item-sub">− R$ {{ fmt(descontoDe(fiadoDetalhe)) }}</span>
              </div>
            </div>
          </div>

          <div class="cad-edit-total">
            <span class="cad-edit-total-label">Total da venda</span>
            <span class="cad-edit-total-val">R$ {{ fmt(fiadoDetalhe.total) }}</span>
          </div>

          <div v-if="fiadoDetalhe.pagamentos?.length" class="cad-det-pagtos">
            <button type="button" class="cad-det-pagtos-titulo cad-det-pagtos-abrir" :aria-expanded="pagtosAbertos" @click="pagtosAbertos = !pagtosAbertos">
              <i class="fas fa-hand-holding-dollar"></i>
              <span>Recebido R$ {{ fmt(fiadoDetalhe.pagamentos.reduce((t, p) => t + (Number(p.valor) || 0), 0)) }} em {{ fiadoDetalhe.pagamentos.length }} {{ fiadoDetalhe.pagamentos.length === 1 ? 'pagamento' : 'pagamentos' }}</span>
              <i class="fas" :class="pagtosAbertos ? 'fa-chevron-up' : 'fa-chevron-down'"></i>
            </button>
            <template v-if="pagtosAbertos">
            <div v-for="(p, idx) in fiadoDetalhe.pagamentos" :key="idx" class="cad-det-pagto-row">
              <span>{{ fmtBR(p.data) }}{{ p.hora ? ' · ' + fmtHora(p.hora) : '' }}</span>
              <span class="cad-det-pagto-dir">
                <span class="cad-det-pagto-val">R$ {{ fmt(p.valor) }}</span>
                <button type="button" class="cad-det-pagto-estornar" title="Foi engano? Estornar este pagamento"
                  @click="pedirEstorno(fiadoDetalhe, p, idx)"><i class="fas fa-rotate-left"></i> Estornar</button>
              </span>
            </div>
            </template>
          </div>

          <p v-else-if="fiadoDetalhe.saldo <= 0.01" class="cad-det-sem-pagto">
            Quitada sem pagamento registrado — não há pagamento para estornar.
          </p>

          <div v-if="pagtosAbertos && fiadoDetalhe.estornos?.length" class="cad-det-pagtos cad-det-estornos">
            <div class="cad-det-pagtos-titulo"><i class="fas fa-rotate-left"></i> Estornos</div>
            <div v-for="(e, i) in fiadoDetalhe.estornos" :key="e.criadoEm || i" class="cad-det-pagto-row">
              <span>
                {{ fmtBR(e.data) }}{{ e.hora ? ' · ' + fmtHora(e.hora) : '' }}
                <small class="cad-det-est-sub">Pagamento de {{ fmtBR(e.pagamentoData) }} desfeito</small>
              </span>
              <span class="cad-det-pagto-val cad-det-pagto-val--est">R$ {{ fmt(e.valor) }}</span>
            </div>
          </div>

          <div class="cad-det-saldo" :class="{ 'cad-det-saldo--ok': fiadoDetalhe.saldo <= 0.01 }">
            <span>{{ fiadoDetalhe.saldo <= 0.01 ? 'Quitado' : 'Saldo em aberto' }}</span>
            <span class="cad-det-saldo-val">R$ {{ fmt(fiadoDetalhe.saldo) }}</span>
          </div>

          <div v-if="fiadoDetalhe.dataVenc" class="cad-det-venc" :class="{ 'cad-det-venc--red': fiadoDetalhe.atrasada }">
            <i class="fas" :class="fiadoDetalhe.atrasada ? 'fa-triangle-exclamation' : 'fa-calendar-days'"></i>
            Vencimento: {{ fmtBR(fiadoDetalhe.dataVenc) }}
          </div>

          <div class="cad-dialog-btns" style="margin-top:16px">
            <button
              v-if="fiadoDetalhe.saldo > 0.01"
              class="cad-btn-confirm" aria-label="Receber — registrar pagamento"
              @click="abrirReceber(fiadoDetalhe); fiadoDetalhe=null"
            ><i class="fas fa-hand-holding-dollar"></i> Receber</button>
            <button
              v-if="telMap[fiadoDetalhe.clienteId] || fiadoDetalhe.clienteTel"
              class="cad-btn-cancel"
              style="background: var(--whatsapp); color: #fff; border-color: var(--whatsapp)"
              @click="enviarComprovanteFiado(fiadoDetalhe); fiadoDetalhe=null"
            ><i class="fab fa-whatsapp"></i> Comprovante</button>
            <button class="cad-btn-cancel" @click="abrirCorrigir(fiadoDetalhe)"><i class="fas fa-pen-to-square"></i> Corrigir</button>
          </div>
        </div>
      </div>

      <!-- Dialog estornar pagamento (fica depois do detalhe para aparecer por cima dele) -->
      <!-- O que você quer corrigir? (reúne Editar, Estornar e Excluir num só lugar) -->
      <div v-if="fiadoCorrigir" class="cad-overlay" @click.self="fecharCorrigir">
        <div class="cad-dialog">
          <div class="cad-dialog-title">O que você quer corrigir?</div>
          <div class="cad-dialog-sub">{{ fiadoCorrigir.clienteNome }} · {{ fmtDataHora(fiadoCorrigir) }} · R$ {{ fmt(fiadoCorrigir.total) }}</div>

          <template v-if="!corrigirPagamentos">
            <button type="button" class="cad-corr-opt" @click="corrigirEditar">
              <i class="fas fa-pen"></i>
              <span><b>Digitei errado</b><small>{{ fiadoCorrigir.pedidoUuid ? 'Valor e itens são do pedido (só leitura aqui); dá pra mudar vencimento e data.' : 'Valor, itens ou data. O saldo é recalculado e os pagamentos já recebidos continuam.' }}</small></span>
            </button>
            <button v-if="fiadoCorrigir.pagamentos?.length" type="button" class="cad-corr-opt" @click="corrigirEstornar">
              <i class="fas fa-rotate-left"></i>
              <span><b>Registrei um pagamento por engano</b><small>Desfaz o recebimento e devolve o valor ao saldo da compra.</small></span>
            </button>
            <button type="button" class="cad-corr-opt cad-corr-opt--perigo" @click="corrigirExcluir">
              <i class="fas fa-trash"></i>
              <span><b>Lancei esta compra por engano</b><small>{{ fiadoCorrigir.pedidoUuid ? 'Compra de pedido não é apagada aqui.' : 'Apaga a compra de vez.' }}<template v-if="!fiadoCorrigir.pedidoUuid && fiadoCorrigir.pagamentos?.length"> Antes é preciso estornar os pagamentos.</template></small></span>
            </button>
          </template>

          <template v-else>
            <div class="cad-dialog-sub">Qual pagamento foi engano?</div>
            <div v-for="(p, idx) in fiadoCorrigir.pagamentos" :key="p.criadoEm || idx" class="cad-det-pagto-row">
              <span>{{ fmtBR(p.data) }}{{ p.hora ? ' · ' + fmtHora(p.hora) : '' }}</span>
              <span class="cad-det-pagto-dir">
                <span class="cad-det-pagto-val">R$ {{ fmt(p.valor) }}</span>
                <button type="button" class="cad-det-pagto-estornar" @click="estornarDaFolha(p, idx)"><i class="fas fa-rotate-left"></i> Estornar</button>
              </span>
            </div>
          </template>

          <div class="cad-dialog-btns" style="margin-top:14px">
            <button class="cad-btn-cancel" @click="corrigirPagamentos ? (corrigirPagamentos = false) : fecharCorrigir()">{{ corrigirPagamentos ? 'Voltar' : 'Cancelar' }}</button>
          </div>
        </div>
      </div>

      <div v-if="estornoPendente" class="cad-overlay" @click.self="cancelarEstorno">
        <div class="cad-dialog">
          <div class="cad-dialog-title">Estornar este pagamento?</div>
          <div class="cad-dialog-sub">
            Pagamento de <strong>R$ {{ fmt(estornoPendente.p.valor) }}</strong> em
            {{ fmtBR(estornoPendente.p.data) }}{{ estornoPendente.p.hora ? ' às ' + fmtHora(estornoPendente.p.hora) : '' }}.<br>
            O valor volta para o saldo em aberto desta compra, que passa de
            R$ {{ fmt(estornoPendente.fiado.saldo) }} para <strong>R$ {{ fmt(saldoAposEstorno) }}</strong>.
            <template v-if="estornoPendente.fiado.saldo <= 0.01"> A compra, que estava quitada, será reaberta.</template>
          </div>
          <div class="cad-dialog-btns">
            <button class="cad-btn-cancel" :disabled="salvandoEstorno" @click="cancelarEstorno">Cancelar</button>
            <button class="cad-btn-confirm danger" :disabled="salvandoEstorno" @click="confirmarEstorno">
              {{ salvandoEstorno ? 'Estornando…' : 'Estornar' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Modal editar fiado completo -->
      <div v-if="fiadoEditar" class="cad-modal-overlay cad-modal-overlay--top">
        <div class="cad-modal-sheet cad-modal-sheet--tall cad-modal-sheet--form" role="dialog" aria-modal="true" aria-labelledby="editar-titulo">
          <div class="cad-modal-header">
            <div id="editar-titulo" class="cad-modal-titulo"><i class="fas fa-pen"></i> Editar venda</div>
            <button type="button" class="cad-btn-fechar" aria-label="Fechar" :disabled="salvandoEdicao" @click="fecharEditarFiado"><i class="fas fa-xmark"></i></button>
          </div>

          <div class="cad-edit-cliente-tag">
            <div class="cad-edit-avatar">{{ iniciais(fiadoEditar.clienteNome) }}</div>
            <div>
              <div class="cad-edit-nome">{{ fiadoEditar.clienteNome }}<span v-if="fiadoEditar.clienteFuncao" class="cad-funcao-tag">{{ fiadoEditar.clienteFuncao }}</span></div>
              <div class="cad-edit-loja">{{ fiadoEditar.lojaNome }}<template v-if="lojaLocal(fiadoEditar.lojaId)"> ({{ lojaLocal(fiadoEditar.lojaId) }})</template></div>
            </div>
          </div>

          <p v-if="fiadoEditar.pedidoUuid" class="cad-det-sem-pagto">Esta dívida nasceu de um pedido: valor e itens são só leitura aqui (mudam no pedido). Você pode mudar a data da compra e o vencimento.</p>

          <!-- Itens -->
          <div class="cad-form-group">
            <div class="cad-form-label">O que levou?</div>

            <div v-if="!modoDetalhadoEditar" class="cad-valor-simples">
              <div class="cad-valor-input-wrap">
                <span class="cad-valor-prefixo">R$</span>
                <input
                  class="cad-valor-input"
                  type="text" inputmode="numeric" placeholder="0,00"
                  v-model="rawValorLivreEditar"
                  @input="handleValorLivreEditarInput"
                  :disabled="!!fiadoEditar.pedidoUuid"
                  aria-label="Valor da venda"
                >
              </div>
              <input
                class="cad-nota-input"
                type="text" maxlength="80"
                placeholder="Descrição (opcional)"
                v-model="notaLivreEditar"
                :disabled="!!fiadoEditar.pedidoUuid"
              >
              <button v-if="!fiadoEditar.pedidoUuid" type="button" class="cad-link-detalhar" @click="modoDetalhadoEditar = true">
                <i class="fas fa-arrow-left"></i> Voltar pra lista de produtos
              </button>
            </div>

            <template v-else>
              <div v-for="grupo in gruposProdutosEditar" :key="grupo.categoria" class="cad-prod-categoria">
                <div v-if="gruposProdutosEditar.length > 1" class="cad-prod-categoria-titulo">{{ grupo.categoria }}</div>
                <div class="cad-prod-lista">
                  <div
                    v-for="p in grupo.itens" :key="p.id"
                    class="cad-prod-linha" :class="{ ativo: qtdsEditar[p.id] > 0 }"
                  >
                    <div class="cad-prod-linha-avatar">
                      <img v-if="p.foto" :src="p.foto" alt="">
                      <span v-else>{{ p.emoji }}</span>
                    </div>
                    <div class="cad-prod-linha-info">
                      <div class="cad-prod-linha-nome">{{ p.nome }}</div>
                      <div class="cad-prod-linha-preco">
                        R$ {{ fmt(p.preco) }}
                        <span v-if="qtdsEditar[p.id] > 0" class="cad-prod-linha-subtotal"> · {{ qtdsEditar[p.id] }}x</span>
                      </div>
                    </div>
                    <!-- Compra de pedido é só leitura: piso = teto = atual
                         desabilita − e + (como antes), sem travar a tela. -->
                    <Stepper variante="caderneta-linha"
                      :model-value="qtdsEditar[p.id] || 0"
                      :min="fiadoEditar.pedidoUuid ? (qtdsEditar[p.id] || 0) : 0"
                      :max="fiadoEditar.pedidoUuid ? (qtdsEditar[p.id] || 0) : undefined"
                      :rotulo="p.nome"
                      @change="novo => { qtdsEditar[p.id] = novo }" />
                  </div>
                </div>
              </div>

              <div v-if="!fiadoEditar.pedidoUuid" class="cad-nv-outro-painel" style="margin-left:0">
                <div class="cad-nv-outro-sub">Vendeu por outro valor? Escolha o produto e o preço:</div>
                <div class="cad-nv-outro-linha">
                  <select class="cad-nv-outro-select" v-model="editarExtraCat">
                    <option v-for="c in categoriasVenda" :key="c.id" :value="c.id">{{ c.emoji }} {{ c.nome }}</option>
                  </select>
                  <div class="cad-nv-preco-campo">
                    <span>R$</span>
                    <input type="text" inputmode="numeric" placeholder="0,00" :value="editarExtraValor"
                      @input="editarExtraValor = fmtMoedaCampoDigitos($event)" @keyup.enter="adicionarExtraEditar">
                  </div>
                </div>
                <button type="button" class="cad-btn-primary" style="margin:0" @click="adicionarExtraEditar"><i class="fas fa-plus"></i> Adicionar</button>
              </div>
            </template>

            <DescontoCampo v-if="modoDetalhadoEditar && !fiadoEditar.pedidoUuid" v-model:valor="descontoEditarRaw" v-model:motivo="descontoEditarMotivo" />
          </div>

          <!-- Data e hora da compra -->
          <div class="cad-form-group">
            <div class="cad-form-label">Data da compra</div>
            <div class="cad-edit-datetime">
              <label class="cad-nv-data" :class="{ 'cad-nv-data--ok': fiadoEditarData }">
                <i class="fas fa-calendar-day"></i>
                <span class="cad-nv-data-txt">
                  <template v-if="fiadoEditarData">{{ fmtBR(fiadoEditarData) }} <small>{{ rotuloDia(fiadoEditarData) }}</small></template>
                  <template v-else>Escolher data…</template>
                </span>
                <i class="fas fa-chevron-down cad-nv-data-seta"></i>
                <input type="date" class="cad-nv-data-input" v-model="fiadoEditarData" aria-label="Data da compra">
              </label>
              <label class="cad-nv-data cad-nv-data--hora" :class="{ 'cad-nv-data--ok': fiadoEditarHora }">
                <i class="fas fa-clock"></i>
                <span class="cad-nv-data-txt">{{ fmtHora(fiadoEditarHora) || '--:--' }}</span>
                <input type="time" class="cad-nv-data-input" v-model="fiadoEditarHora" aria-label="Hora da compra">
              </label>
            </div>
          </div>

          <!-- Data combinada para pagamento -->
          <div class="cad-form-group">
            <div class="cad-form-label">Data combinada para pagamento</div>
            <div class="cad-chip-row cad-chip-row--inicio">
              <button v-for="ch in chipsVenc" :key="ch.id" type="button" class="chip" :class="{ ativo: chipEditarAtivo === ch.id }" @click="setChipEditar(ch.id)">{{ ch.label }}</button>
            </div>
            <label class="cad-nv-data" :class="{ 'cad-nv-data--ok': dataVencEditar }">
              <i class="fas fa-calendar-check"></i>
              <span class="cad-nv-data-txt">
                <template v-if="dataVencEditar">{{ fmtBR(dataVencEditar) }} <small>{{ rotuloDia(dataVencEditar) }}</small></template>
                <template v-else>Escolher outra data…</template>
              </span>
              <i class="fas fa-chevron-down cad-nv-data-seta"></i>
              <input type="date" class="cad-nv-data-input" v-model="dataVencEditar" @change="chipEditarAtivo = null" aria-label="Data combinada para pagamento">
            </label>
          </div>

          <!-- Efeito no que já foi recebido -->
          <div v-if="editarPago > 0" class="cad-edit-pago">
            <div class="cad-edit-pago-linha"><span>Já recebido</span><strong>R$ {{ fmt(editarPago) }}</strong></div>
            <div class="cad-edit-pago-linha"><span>Saldo depois de salvar</span><strong>R$ {{ fmt(editarSaldoNovo) }}</strong></div>
            <div v-if="editarAbaixoDoPago" class="cad-quitar-aviso">
              <i class="fas fa-circle-info"></i> O total ficou abaixo do que já foi recebido. A compra será marcada como quitada.
            </div>
          </div>

          <div class="cad-modal-foot">
            <div class="cad-footer-total">
              <div class="cad-footer-label">Total<template v-if="descontoEditarVal > 0"> · desconto − R$ {{ fmt(descontoEditarVal) }}</template></div>
              <div class="cad-footer-val">R$ {{ fmt(totalEditarGeral) }}</div>
            </div>
            <button type="button" class="cad-btn-salvar" :disabled="brutoEditarGeral <= 0 || salvandoEdicao" @click="salvarEdicaoFiado">
              <i class="fas fa-check"></i> Salvar alterações
            </button>
          </div>
        </div>
      </div>

    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import BotaoVoltar from '../components/BotaoVoltar.vue'
import CadernetaSwipeItem from '../components/CadernetaSwipeItem.vue'
import CabecalhoLogo from '../components/CabecalhoLogo.vue'
import DescontoCampo from '../components/DescontoCampo.vue'
import TabCardapio from './TabCardapio.vue'
import CartaoHoje from '../components/CartaoHoje.vue'
import PrimeirosPassos from '../components/PrimeirosPassos.vue'
import CampoQuandoPagou from '../components/CampoQuandoPagou.vue'
import ClientesCaderneta from '../components/clientes/ClientesCaderneta.vue'
import BuscaChips from '../components/ui/BuscaChips.vue'
import CampoTexto from '../components/ui/CampoTexto.vue'
import EstadoVazio from '../components/ui/EstadoVazio.vue'
import Stepper from '../components/ui/Stepper.vue'
import EnviarCardapioSheet from '../components/EnviarCardapioSheet.vue'
import {
  getLojas, salvarLojaValidada, excluirLoja as dbExcluirLoja, resumoLoja, arquivarLoja,
  previaRenomearLoja, reconciliarNomesLojas, getNomesLojas,
  getClientes, getTodosClientes, salvarClienteValidado, excluirCliente as dbExcluirCliente,
  resumoCliente, arquivarCliente, listarDuplicados, juntarClientes, juntarLojas,
  validarTelefone, centavos,
  getFuncoes, FUNCOES_PADRAO, limparFuncao, mesmaFuncao, observarSaldosClientes,
  getFiados, getFiadosAbertos, getFiadosVencendoHoje, getFiadosDoCliente, getFiadosDaLoja, getCliente,
  salvarFiado as dbSalvarFiado, atualizarFiado, excluirFiado as dbExcluirFiado,
  getStats,
  getTaxas,
  getPrecosCategorias, salvarPrecosCategorias, getCategoriasOcultas, salvarCategoriasOcultas, getPrecosExtras, salvarPrecosExtras, getOpcoesCategoria, salvarOpcoesCategoria,
  getModoLancamentoCaderneta,
  receberParcialCliente, estornarPagamento, registrarPagamentoFiado, quitarFiados,
  ehVencido, validarVencimento,
  fmt, fmtBR, fmtHora, iniciais, normalizar, resumoItens,
  hoje
} from '../composables/useCaderneta.js'
import { MOTIVOS_INATIVO, camposInativo } from '../modules/clienteInativo.js'
import { analisarClientes, ROTULO_STATUS } from '../modules/guiaNegocio.js'
import { sugerirVencimento } from '../modules/padraoPagamento.js'
import { QTD_MAXIMA } from '../modules/quantidadeStepper.js'
import { useStore } from '../store.js'
import { useConfirm } from '../composables/useConfirm.js'
import {
  carregarConfigCardapio, carregarConfigOutroCardapio, montarItensCardapio, agruparPorCategoria,
  extrairTelefoneDeTexto, compartilharArquivo
} from '../composables/useCardapio.js'
import { gerarCupomVenda, nomeArquivoCupom } from '../services/cupomService.js'
import { maskTelefone, maskMoney, parseMoney, copiarTexto } from '../utils.js'
import { listarPedidosCardapio } from '../db.js'
import { resolverChavePixEmpresa, montarPayloadPix } from '../services/pixService.js'
import { gerarQrSvg } from '../services/qrCodeService.js'
import { normalizarInstagram, telefoneBonito, urlWhatsapp } from '../services/contatoService.js'
import { obterLinkCardapio } from '../services/linkCardapio.js'

const emit = defineEmits(['trocar-perfil'])
const s = useStore()

// ── Navegação interna ─────────────────────────────────────
const tela     = ref('dashboard')
const calcInputRef = ref(null)
// true = a calculadora de taxas abriu como modal por cima da tela atual
// (ver abrirCalculadora/fecharCalculadora) — não é mais uma tela própria.
const calculadoraAberta = ref(false)
function irPara(dest, opts = {}) {
  // Cardápio da Bete: a intenção (modo 'pedidos' | 'hoje' | 'kits' |
  // 'edicao', ou nenhuma) vai como pedido tipado na store, registrado
  // ANTES de montar a tela — ela consome uma vez ao montar. standalone:
  // quem monta é a Caderneta, sem mexer nas abas do Admin. Ir pra outra
  // tela cancela pedido do Cardápio que ninguém consumiu (não vaza).
  if (dest === 'cardapio') {
    s.navegar('cardapio', { modo: opts.modo || null, origem: 'dashboard', params: { standalone: true } })
  } else {
    s.cancelarPedidoNavegacao('cardapio')
  }
  tela.value = dest

  // Garante o carregamento dos dados ao trocar de tela
  if (dest === 'lojas')       carregarLojas()
  if (dest === 'dashboard')   carregarDashboard()
  if (dest === 'resumo')      carregarResumo()
}

function abrirCalculadora() {
  calculadoraAberta.value = true
  carregarCalculadora()
  setTimeout(() => {
    const el = calcInputRef.value
    if (el) {
      el.focus()
      const len = el.value.length
      el.setSelectionRange(len, len)
    }
  }, 320) // espera a animação de entrada do modal terminar antes de focar
}

function fecharCalculadora() {
  calculadoraAberta.value = false
}

function aplicarPedidoCobrancas() { if (s.consumirPedidoNavegacao('caderneta', ['cobrancas'])) irParaResumo('abertos') }
watch(() => s.pedidoNavegacao, aplicarPedidoCobrancas, { immediate: true })
function irParaResumo(modo) {
  if (modo === 'vencidos') { modoResumo.value = 'abertos'; filtroSit.value = 'vencidos' }
  else if (modo) modoResumo.value = modo
  irPara('resumo')
}

// ── Dashboard ────────────────────────────────────────────
const saudacao = ref('')
const saudacaoIcone = ref('fa-sun')
const dataBR   = ref('')
const stats    = reactive({ totalAberto: 0, totalVencido: 0, qtdAbertos: 0, qtdCompras: 0 })
const alertasDia = ref([])   // uma linha por cliente (soma das vendas que vencem hoje)
// Contagem de pedidos do balcão ainda em aberto (nem entregues ainda) —
// mostrada como badge no atalho "Pedidos". Ao marcar um pedido como
// entregue na tela de Cardápio, esse número cai sozinho na próxima vez
// que a pessoa voltar pro dashboard (carregarDashboard roda de novo).
const pedidosBalcaoPendentes = ref(0)
// Dentro desses, quantos ainda nem têm data combinada — esses sim são
// urgentes (precisam de uma ligação/agendamento). Controla a cor do badge:
// vermelho = tem gente sem retorno ainda; azul = já tá tudo agendado,
// só falta entregar.
const pedidosBalcaoUrgentes = ref(0)

async function carregarDashboard() {
  const agora = new Date()
  const hora  = agora.getHours()
  saudacao.value = hora < 12 ? 'Bom dia!' : hora < 18 ? 'Boa tarde!' : 'Boa noite!'
  saudacaoIcone.value = hora < 12 ? 'fa-sun' : hora < 18 ? 'fa-cloud-sun' : 'fa-moon'
  dataBR.value = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  const s2 = await getStats()
  Object.assign(stats, s2)

  // Alertas do dia: consulta por índice dataVenc — sem full scan
  carregarLojasLocal()
  const [vencendoHoje, clientes, pedidosBalcao, nomesLojas] = await Promise.all([
    getFiadosVencendoHoje(),
    getTodosClientes(),
    listarPedidosCardapio(),
    getNomesLojas()
  ])
  const telMap = Object.fromEntries(clientes.map(c => [c.id, c.telefone]))
  const nomeMap = Object.fromEntries(clientes.map(c => [c.id, c.nome]))
  const funcaoMap = Object.fromEntries(clientes.map(c => [c.id, c.funcao || '']))
  // Um item por cliente, com o valor total do que vence hoje (não venda a venda).
  const porCliente = new Map()
  for (const f of vencendoHoje) {
    const a = porCliente.get(f.clienteId) || {
      clienteId: f.clienteId,
      clienteNome: nomeMap[f.clienteId] || f.clienteNome,
      clienteFuncao: funcaoMap[f.clienteId] || '',
      lojaId: f.lojaId,
      lojaNome: nomesLojas[f.lojaId] || f.lojaNome,
      clienteTel: telMap[f.clienteId] || '',
      saldo: 0, compras: 0
    }
    a.saldo = centavos(a.saldo + Number(f.saldo || 0))
    a.compras++
    porCliente.set(f.clienteId, a)
  }
  alertasDia.value = [...porCliente.values()].sort((x, y) => y.saldo - x.saldo)
  pedidosBalcaoPendentes.value = pedidosBalcao.filter(p => !['entregue', 'cancelado'].includes(p.status)).length
  pedidosBalcaoUrgentes.value = pedidosBalcao.filter(p => p.status === 'pendente').length
}

// ── Cobrança: QR Pix + QR de contato (tela inicial da Bete) ──────────
// Tudo gerado localmente (payload Pix / vCard + SVG do QR) — funciona sem
// internet, igual ao restante do app. A chave Pix é o mesmo WhatsApp usado
// no cardápio interativo (cadastrado em Ajustes, perfil Admin): assim a
// pessoa não precisa cadastrar a mesma informação duas vezes.
const valorCobrancaTexto = ref('') // já formatado (ex: "25,90") — mesmo padrão "bancário" usado no resto do app
const pixCopiado = ref(false)
// Valor da cobrança é opcional: começa fechado (QR sem valor); "Definir valor" expande o campo.
// Pix expandido por padrão: o QR pode ser escaneado mesmo sem valor definido
// (o cliente digita o valor no banco dele) — decisão do Yves em 2026-12-30.
const pixAberto = ref(true)
const pagtosAbertos = ref(false)
const definindoValor = ref(false)
const inputValorPix = ref(null)
async function alternarDefinirValor() {
  if (definindoValor.value) {
    // "Sem valor": volta ao QR aberto
    definindoValor.value = false
    valorCobrancaTexto.value = ''
    return
  }
  definindoValor.value = true
  await nextTick()
  inputValorPix.value?.focus()
}

// Mesmo padrão de digitação "bancária" já usado em Insumos/Compras
// (ver onFracValorInput em useModalCompra.js): a pessoa digita só números,
// da direita pra esquerda, e o campo vai formatando sozinho com a vírgula.
function onInputValorCobranca(e) {
  const raw = e.target.value.replace(/\D/g, '')
  const num = parseInt(raw || '0') / 100
  valorCobrancaTexto.value = num > 0 ? maskMoney(num) : ''
}
function bloquearLetrasValor(e) {
  const permitidas = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter']
  if (permitidas.includes(e.key)) return
  if (!/^\d$/.test(e.key)) e.preventDefault()
}
const valorCobrancaNum = computed(() => parseMoney(valorCobrancaTexto.value))

// Número efetivo: o WhatsApp de pedidos, com fallback pro número já usado
// no contato da etiqueta — mesmo padrão do cardápio interativo (ver
// numeroEfetivoPedido em TabCardapio.vue), pra não pedir o dado de novo.
const numeroContatoSugerido  = computed(() => extrairTelefoneDeTexto(s.company.contato_etiqueta))
const numeroWhatsappEfetivo  = computed(() => s.company.whatsapp_pedidos || numeroContatoSugerido.value)
const chavePixVendedor       = computed(() => resolverChavePixEmpresa(s.company))

const payloadPixCobranca = computed(() => {
  if (!chavePixVendedor.value) return ''
  return montarPayloadPix({
    chave: chavePixVendedor.value,
    nome: s.company.nome,
    cidade: s.company.municipio,
    valor: valorCobrancaNum.value,
    identificador: 'COBRANCA'
  })
})
const qrPixSvg = computed(() => gerarQrSvg(payloadPixCobranca.value, { cellSize: 6, margin: 2 }))

const instagramUser = computed(() => normalizarInstagram(s.company.instagram))

// Link do cardápio desta confeitaria (publicação própria/sessão do tenant);
// sem publicação, '' e a folha de envio explica em vez de mandar link alheio.
const urlCardapioEnvio = ref('')
obterLinkCardapio().then(url => { urlCardapioEnvio.value = url }).catch(() => {})
const modalEnviarCardapio = ref(false)

async function copiarCodigoPixCobranca() {
  if (!payloadPixCobranca.value) return
  // "Copiado!" só se copiou de verdade (copiarTexto devolve o resultado real).
  pixCopiado.value = await copiarTexto(payloadPixCobranca.value)
  if (pixCopiado.value) setTimeout(() => { pixCopiado.value = false }, 2500)
}

// ── Lojas ────────────────────────────────────────────────
const lojas      = ref([])
const buscaLojas = ref('')
const modalLoja  = ref(null)
const formLoja   = ref({ nome: '', referencia: '', bairro: '', pagaEm: '' })
const opcoesPagaEm = [
  { id: '',     n: 'Automático'  },
  { id: '5dia', n: '5º dia útil' },
  { id: '15',   n: 'Dia 15'      },
  { id: 'fim',  n: 'Fim do mês'  },
]
// "Local" (campo `referencia`, já existente) + bairro, numa linha só: "Shopping Leblon · Leblon".
// Local + bairro de cada loja pelo id — usado nas Cobranças pra não confundir de qual loja é a venda.
const lojasLocal = ref({})
const lojaLocal = (id) => lojasLocal.value[id] || ''
async function carregarLojasLocal() {
  try {
    const todas = await getLojas({ incluirArquivadas: true })
    lojasLocal.value = Object.fromEntries(todas.map(l => [l.id, localBairro(l)]))
  } catch { /* só exibição */ }
}
const localBairro = (l) => [l?.referencia, l?.bairro].map(v => String(v || '').trim()).filter(Boolean).join(' · ')
const editandoLoja   = ref(null)
const paraExcluirLoja = ref(null)
const lojasArquivadas = ref([])
const clientesArquivados = ref([])
const mostrarArquivadas = ref(false)
// ── Botão de sync com o servidor (mesma lógica do cabeçalho do outro perfil) ──
const confirmar = useConfirm()
const syncEstado = computed(() => {
  if (s.syncStatus === 'error' || s.syncStatus === 'conflict') return 'error'
  if (s.syncStatus === 'syncing') return 'syncing'
  if (s.hasLocalChanges) return 'pendente'
  return 'ok' // sincronizado: nada a mostrar
})
const temAlteracoesPendentes = computed(() => s.hasLocalChanges && s.syncStatus !== 'syncing')
const syncClicavel = computed(() => s.syncStatus === 'error' || s.syncStatus === 'conflict' || temAlteracoesPendentes.value)
const syncTitulo = computed(() => {
  if (s.syncStatus === 'conflict') return 'Há conflito de sincronização para decidir em Ajustes → Dados e backup'
  if (s.syncStatus === 'error') return 'Falha ao sincronizar com o servidor — toque para tentar de novo'
  if (s.syncStatus === 'syncing') return 'Sincronizando com o servidor…'
  if (s.hasLocalChanges) return 'Há alterações que ainda não subiram ao servidor — toque para enviar agora'
  return ''
})
const syncIcone = computed(() => (syncEstado.value === 'error' ? 'fa-triangle-exclamation' : 'fa-cloud-arrow-up'))

async function onClickSync() {
  if (!syncClicavel.value) return
  await s.syncImediato({ manual: true })
}

const fazendoBackup = ref(false)
async function fazerBackupAgora() {
  if (fazendoBackup.value) return
  fazendoBackup.value = true
  try { await s.resolverSegurancaDados() } finally { fazendoBackup.value = false }
}
const salvandoCadastro = ref(false)   // trava contra clique duplo em "Salvar"
const dialogAcao = ref(null)          // { titulo, sub, botoes: [{ rotulo, fn }] }
const modalRepetidos = ref(null)

// Dialog genérico: roda a ação do botão e fecha (trava contra toque duplo).
async function executarDialogAcao(b) {
  if (salvandoCadastro.value) return
  const aberto = dialogAcao.value
  salvandoCadastro.value = true
  try { await b.fn() } finally {
    salvandoCadastro.value = false
    if (dialogAcao.value === aberto) dialogAcao.value = null   // não fecha um diálogo novo aberto pela ação
  }
}

const lojasFiltradas = computed(() =>
  lojas.value
    .filter(l => !buscaLojas.value || normalizar(l.nome).includes(normalizar(buscaLojas.value)))
    .sort((a, b) => a.nome.localeCompare(b.nome))
)

async function carregarLojas() {
  const todas = await getLojas({ incluirArquivadas: true })
  lojas.value = todas.filter(l => !l.arquivado)
  lojasArquivadas.value = todas.filter(l => l.arquivado)
  sincronizarLojaAtual()
}

function sincronizarLojaAtual() {
  if (!lojas.value.length) {
    lojaAtual.value = null
    return
  }

  const atualizada = lojaAtual.value && lojas.value.find(l => l.id === lojaAtual.value.id)
  if (atualizada) {
    // Mantém a loja selecionada, mas com os dados vigentes (ex.: nome recém-renomeado) —
    // senão uma venda nova gravaria o nome antigo.
    lojaAtual.value = { ...atualizada }
    return
  }

  if (lojas.value.length === 1) {
    lojaAtual.value = { ...lojas.value[0] }
    carregarClientes()
  } else {
    lojaAtual.value = null
  }
}

function abrirModalLoja(l = null) {
  editandoLoja.value = l ? l.id : null
  formLoja.value = { nome: l?.nome || '', referencia: l?.referencia || '', bairro: l?.bairro || '', pagaEm: l?.pagaEm || '' }
  modalLoja.value = true
}

// Avisos ao vivo no modal da loja: nome repetido e quanto será afetado por uma renomeação.
const avisoLoja = ref({ dup: null, afeta: false, vendas: 0, abertas: 0, saldo: 0 })
let avisoLojaSeq = 0
watch(() => [formLoja.value.nome, modalLoja.value, editandoLoja.value], async () => {
  const seq = ++avisoLojaSeq
  const nome = formLoja.value.nome.trim()
  if (!modalLoja.value || !nome) { avisoLoja.value = { dup: null, afeta: false, vendas: 0, abertas: 0, saldo: 0 }; return }
  try {
    const p = await previaRenomearLoja(editandoLoja.value, nome)
    if (seq !== avisoLojaSeq) return   // resposta velha: o usuário já digitou mais
    avisoLoja.value = {
      dup: p.dup,
      afeta: !p.dup && p.mudou && p.vendas > 0,
      vendas: p.vendas, abertas: p.abertas, saldo: p.saldo,
    }
  } catch { /* o aviso é só informativo; a trava real está em salvarLojaValidada */ }
})

async function salvarLoja_() {
  if (salvandoCadastro.value || !formLoja.value.nome.trim()) return
  const obj = { nome: formLoja.value.nome.trim().replace(/\s+/g, ' '), referencia: formLoja.value.referencia.trim(), bairro: formLoja.value.bairro.trim(), pagaEm: formLoja.value.pagaEm || null }
  if (editandoLoja.value) obj.id = editandoLoja.value

  // Renomear loja que já tem vendas: mostra o que vai ser atualizado e pede confirmação.
  if (editandoLoja.value) {
    try {
      const p = await previaRenomearLoja(editandoLoja.value, obj.nome)
      if (p.dup) { s.notify(`Já existe uma loja chamada "${p.dup.nome}".`, 'warning'); return }
      if (p.mudou && p.vendas > 0) {
        dialogAcao.value = {
          titulo: 'Renomear loja?',
          sub: `"${p.atual.nome}" → "${obj.nome}". ${p.vendas} venda(s) serão atualizadas nas Cobranças` +
               `${p.abertas ? ` (${p.abertas} em aberto, R$ ${fmt(p.saldo)})` : ''}. ` +
               'Valores, vencimentos e pagamentos não mudam e nada é apagado.',
          botoes: [{ rotulo: 'Renomear', fn: () => gravarLoja(obj) }],
        }
        return
      }
    } catch (err) {
      console.error(err)
      s.notify('Não deu pra conferir a loja. Nada foi alterado.', 'error')
      return
    }
  }
  await gravarLoja(obj)
}

async function gravarLoja(obj) {
  const jaTravado = salvandoCadastro.value   // quando vem do dialog, executarDialogAcao já travou
  salvandoCadastro.value = true
  try {
    const r = await salvarLojaValidada(obj)
    if (!r.ok) {
      const dup = r.dup
      if (dup.arquivado && !editandoLoja.value) {
        dialogAcao.value = {
          titulo: 'Loja arquivada com esse nome',
          sub: `"${dup.nome}" está arquivada. Quer reativá-la em vez de criar outra?`,
          botoes: [{ rotulo: 'Reativar loja', fn: () => reativarLoja(dup, true) }],
        }
      } else {
        s.notify(`Já existe uma loja chamada "${dup.nome}".`, 'warning')
      }
      return
    }
    const editou = !!editandoLoja.value
    modalLoja.value = null
    s.notify(
      !editou ? 'Loja cadastrada!'
        : r.renomeou && r.vendasAtualizadas ? `Loja renomeada — ${r.vendasAtualizadas} venda(s) atualizada(s) nas Cobranças`
        : 'Loja atualizada!'
    )
    s.syncImediato()   // sync imediato com o servidor
    await carregarLojas()
    // Cobranças e alertas já carregados passam a mostrar o nome novo sem precisar reabrir.
    if (r.renomeou) {
      await carregarResumo()
      carregarDashboard()
    }
    // Cadastrada no meio da venda: já seleciona e avança pros clientes
    // dela, sem voltar à lista pra procurar a recém-criada. Editar não avança.
    if (!editou && tela.value === 'lojas') {
      const nova = lojas.value.find(l => l.id === r.id)
      if (nova) { buscaLojas.value = ''; escolherLoja(nova) }
    }
  } catch (err) {
    console.error(err)
    s.notify(
      err?.message === 'RENOMEACAO_INCONSISTENTE'
        ? 'A conferência dos dados falhou. Nada foi alterado — suas cobranças estão intactas.'
        : 'Não deu pra salvar a loja. Nada foi perdido; tenta de novo?',
      'error'
    )
  } finally {
    salvandoCadastro.value = jaTravado
  }
}

async function reativarLoja(l, fecharModal = false) {
  await arquivarLoja(l.id, false)
  if (fecharModal) modalLoja.value = null
  s.notify(`Loja "${l.nome}" reativada!`)
  s.syncImediato()
  await carregarLojas()
  // Reativada no meio da venda (cadastro ou arquivadas da tela de Lojas):
  // seleciona e avança pros clientes, igual à loja recém-cadastrada.
  if (tela.value === 'lojas') {
    const reativada = lojas.value.find(x => x.id === l.id)
    if (reativada) { buscaLojas.value = ''; escolherLoja(reativada) }
  }
}

// Sem clientes nem vendas → exclui de vez. Com histórico → arquiva (nada se perde).
async function confirmarExcluirLoja(l) {
  paraExcluirLoja.value = { ...l, _info: await resumoLoja(l.id) }
}
async function excluirLoja_() {
  const l = paraExcluirLoja.value
  if (!l || salvandoCadastro.value) return
  salvandoCadastro.value = true
  try {
    const vazia = l._info.vendas === 0 && l._info.clientes === 0
    if (vazia) await dbExcluirLoja(l.id)
    else await arquivarLoja(l.id, true)
    paraExcluirLoja.value = null
    s.notify(vazia ? 'Loja excluída' : 'Loja arquivada — o histórico continua guardado')
    s.syncImediato()
    if (lojaAtual.value?.id === l.id) lojaAtual.value = null
    await carregarLojas()
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra remover a loja. Tenta de novo?', 'error')
  } finally {
    salvandoCadastro.value = false
  }
}

function escolherLoja(l) {
  lojaAtual.value = l
  clienteAtual.value = null
  carregarClientes()
  irPara('clientes')
}

// Ponto de entrada do botão "+ Fiado": sempre abre a tela de Lojas, mesmo
// com uma loja só — assim o caminho é sempre o mesmo (Loja → Cliente → Venda)
// e dá pra cadastrar outra loja sem sair do fluxo.
// Checklist de primeiros passos da Bete: passo que depende do Admin
// copia o aviso; passo dela abre o fluxo Loja → Cliente → Venda.
async function abrirPrimeiroPasso(passo) {
  if (passo === 'produtos') { copiarAvisoAdmin(); return }
  if (passo === 'pix') {
    const texto = 'Oi! No meu aparelho ainda não há chave Pix cadastrada para cobrar. Você pode cadastrar em Ajustes → Negócio e sincronizar, por favor?'
    try {
      await navigator.clipboard.writeText(texto)
      s.notify('Aviso copiado! Cole na conversa com o Admin.')
    } catch {
      s.notify('Peça ao Admin para cadastrar a chave Pix e sincronizar este aparelho.', 'warning')
    }
    return
  }
  irParaNovaVenda()
}

async function copiarAvisoAdmin() {
  const texto = 'Oi! No meu aparelho ainda não há receitas/produtos cadastrados para lançar o fiado. Você pode cadastrar as receitas com preço e sincronizar, por favor?'
  try {
    await navigator.clipboard.writeText(texto)
    s.notify('Aviso copiado! Cole na conversa com o Admin.')
  } catch {
    s.notify('Peça ao Admin para cadastrar as receitas com preço e sincronizar este aparelho.', 'warning')
  }
}

async function irParaNovaVenda() {
  await carregarLojas()
  irPara('lojas')
}

// ── Clientes ─────────────────────────────────────────────
const clientes       = ref([])
const lojaAtual      = ref(null)
const buscaClientes  = ref('')
const modalCliente   = ref(null)
const formCliente    = ref({ nome: '', telefone: '', funcao: '', lojaId: null, obs: '', perfilManual: '', pagaEm: '', inativo: false, motivoInativo: 'saiu-loja', inativoEm: null })

// ── Função da cliente (Vendedor(a), Gerente, Estoquista… ou uma nova) ──
const funcoesOpcoes     = ref([...FUNCOES_PADRAO])
const novaFuncaoAberta  = ref(false)
const novaFuncaoTexto   = ref('')
const novaFuncaoInput   = ref(null)

function garantirOpcaoFuncao(fn) {
  const f = limparFuncao(fn)
  if (f && !funcoesOpcoes.value.some(x => mesmaFuncao(x, f))) funcoesOpcoes.value = [...funcoesOpcoes.value, f]
}
// Toca na função escolhida de novo para desmarcar (a função é opcional).
function alternarFuncao(fn) {
  formCliente.value.funcao = mesmaFuncao(fn, formCliente.value.funcao) ? '' : fn
}
function abrirNovaFuncao() {
  novaFuncaoTexto.value = ''
  novaFuncaoAberta.value = true
  nextTick(() => novaFuncaoInput.value?.focus())
}
function confirmarNovaFuncao() {
  const f = limparFuncao(novaFuncaoTexto.value)
  novaFuncaoAberta.value = false
  if (!f) return
  // Se já existe uma igual (ignorando acento/maiúscula), reaproveita a grafia existente.
  const existente = funcoesOpcoes.value.find(x => mesmaFuncao(x, f))
  garantirOpcaoFuncao(f)
  formCliente.value.funcao = existente || f
}
const editandoCliente = ref(null)
const lojaOriginalCliente = ref(null)
const paraExcluirCliente = ref(null)

// Verifica se o navegador suporta a API de seleção de contatos
const canImportContact = computed(() => !!(navigator.contacts && navigator.contacts.select))

async function importarDaAgenda() {
  try {
    const props = ['name', 'tel']
    const opts = { multiple: false } // Selecionar apenas um contato
    const contacts = await navigator.contacts.select(props, opts)

    if (contacts && contacts.length > 0) {
      const contact = contacts[0]
      
      // Atribui o nome (pega o primeiro nome da lista retornada)
      if (contact.name && contact.name.length > 0) {
        formCliente.value.nome = contact.name[0]
      }

      // Atribui o telefone e aplica a máscara
      if (contact.tel && contact.tel.length > 0) {
        let tel = contact.tel[0].replace(/\D/g, '')
        if (tel.length > 11 && tel.startsWith('55')) tel = tel.slice(2)
        formCliente.value.telefone = tel
        formatarTelefone({ target: { value: tel } })
      }
    }
  } catch (err) {
    console.info('Seleção de contato cancelada ou não disponível no dispositivo.')
  }
}

const clientesFiltrados = computed(() =>
  clientes.value
    .filter(c => !buscaClientes.value || normalizar(c.nome).includes(normalizar(buscaClientes.value)))
    .sort((a, b) => a.nome.localeCompare(b.nome))
)

async function carregarClientes() {
  if (!lojaAtual.value) return
  const todos = await getClientes(lojaAtual.value.id, { incluirArquivados: true })
  clientes.value = todos.filter(c => !c.arquivado)
  clientesArquivados.value = todos.filter(c => c.arquivado)
}

function abrirModalCliente(c = null) {
  if (!lojaAtual.value && lojas.value.length === 1) {
    lojaAtual.value = { ...lojas.value[0] }
  }
  editandoCliente.value = c ? c.id : null
  formCliente.value = { nome: c?.nome || '', telefone: c?.telefone || '', funcao: c?.funcao || '', lojaId: c?.lojaId ?? lojaAtual.value?.id, obs: c?.obs || '', perfilManual: c?.perfilManual || '', pagaEm: c?.pagaEm || '', inativo: !!c?.inativo, motivoInativo: c?.motivoInativo || 'saiu-loja', inativoEm: c?.inativoEm || null }
  lojaOriginalCliente.value = c?.lojaId ?? null
  novaFuncaoAberta.value = false
  funcoesOpcoes.value = [...FUNCOES_PADRAO]
  garantirOpcaoFuncao(c?.funcao)
  getFuncoes().then(lista => { lista.forEach(garantirOpcaoFuncao) }).catch(() => {})
  modalCliente.value = true
}

async function finalizarSalvarCliente(msg, clienteId = null, avancar = false) {
  modalCliente.value = null
  s.notify(msg)
  s.syncImediato()   // sync imediato com o servidor
  await carregarClientes()
  await carregarResumo()
  // Cadastrada no meio da venda: já seleciona e abre a Nova Venda com
  // ela, sem voltar à lista pra procurar a recém-criada.
  if (avancar && clienteId != null && tela.value === 'clientes') {
    const nova = clientes.value.find(c => c.id === clienteId)
    if (nova) { buscaClientes.value = ''; escolherCliente(nova) }
  }
}

async function salvarCliente_() {
  if (salvandoCadastro.value || !formCliente.value.nome.trim()) return
  const erroTel = validarTelefone(formCliente.value.telefone)
  if (erroTel) { s.notify(erroTel, 'warning'); return }

  const editando = !!editandoCliente.value
  const lojaDestinoId = editando ? (formCliente.value.lojaId ?? lojaAtual.value?.id) : lojaAtual.value?.id
  if (lojaDestinoId == null) { s.notify('Escolha uma loja primeiro', 'warning'); return }
  const obj = {
    nome: formCliente.value.nome.trim().replace(/\s+/g, ' '),
    telefone: formCliente.value.telefone.trim(),
    funcao: limparFuncao(formCliente.value.funcao),
    lojaId: lojaDestinoId,
    obs: String(formCliente.value.obs || '').trim(),
    perfilManual: formCliente.value.perfilManual || '',
    pagaEm: formCliente.value.pagaEm || null,
    ...camposInativo(formCliente.value),
  }
  if (editando) obj.id = editandoCliente.value

  // Mudou de loja e tem vendas em aberto → pergunta se elas acompanham.
  if (editando && lojaOriginalCliente.value !== lojaDestinoId) {
    const info = await resumoCliente(obj.id)
    const nomeLoja = lojas.value.find(l => l.id === lojaDestinoId)?.nome || 'a nova loja'
    if (info.abertas > 0) {
      dialogAcao.value = {
        titulo: 'Mover as vendas em aberto?',
        sub: `${obj.nome} tem ${info.abertas} venda(s) em aberto (R$ ${fmt(info.saldo)}). Elas devem passar para ${nomeLoja}? O histórico já pago continua na loja onde aconteceu.`,
        botoes: [
          { rotulo: 'Só o cadastro', fn: () => gravarCliente(obj, false, 'Cliente movida!') },
          { rotulo: 'Cadastro + em aberto', fn: () => gravarCliente(obj, true, 'Cliente movida com as vendas em aberto!') },
        ],
      }
      return
    }
  }
  salvandoCadastro.value = true
  try { await gravarCliente(obj, false, editando ? 'Cliente atualizada!' : 'Cliente cadastrada!') }
  finally { salvandoCadastro.value = false }
}

// Grava com checagem de duplicidade dentro da transação. Duplicado em outra loja
// (ou arquivado) vira uma oferta de mover/reativar em vez de erro seco.
async function gravarCliente(obj, moverAbertos, msgOk) {
  try {
    const r = await salvarClienteValidado(obj, { moverAbertos })
    // Só cadastro novo avança; edição (obj.id) fica onde estava.
    if (r.ok) { await finalizarSalvarCliente(msgOk, r.id, !obj.id); return }
    const dup = r.dup.cliente
    const nomeLojaDup = (lojas.value.concat(lojasArquivadas.value).find(l => l.id === dup.lojaId) || {}).nome
    const outraLoja = dup.lojaId !== obj.lojaId
    if (!obj.id && (dup.arquivado || (outraLoja && r.dup.motivo === 'telefone'))) {
      const nomeDestino = lojas.value.find(l => l.id === obj.lojaId)?.nome || 'esta loja'
      dialogAcao.value = {
        titulo: dup.arquivado ? 'Cliente arquivada' : 'Cliente já cadastrada',
        sub: `${dup.nome}${nomeLojaDup ? ` (${nomeLojaDup})` : ''} já usa esse telefone${dup.arquivado ? ' e está arquivada' : ''}. ${dup.arquivado ? 'Reativar' : 'Mover'} para ${nomeDestino}? As vendas em aberto vão junto; o histórico pago continua onde foi feito.`,
        botoes: [{
          rotulo: dup.arquivado ? 'Reativar aqui' : 'Mover para esta loja',
          fn: async () => {
            const r2 = await salvarClienteValidado({ id: dup.id, lojaId: obj.lojaId, arquivado: false }, { moverAbertos: true })
            // Veio de uma tentativa de cadastro na venda: avança com ela.
            if (r2.ok) await finalizarSalvarCliente('Cliente movida para esta loja!', dup.id, true)
          },
        }],
      }
      return
    }
    s.notify(
      r.dup.motivo === 'telefone'
        ? `Este telefone já está cadastrado: ${dup.nome}${nomeLojaDup ? ` (${nomeLojaDup})` : ''}.`
        : `Já existe "${dup.nome}${dup.funcao ? ` (${dup.funcao})` : ''}" nesta loja. Informe o telefone ou a função para diferenciar.`,
      'warning', 4500
    )
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra salvar a cliente. Tenta de novo?', 'error')
  }
}

async function reativarCliente(c) {
  const r = await salvarClienteValidado({ id: c.id, arquivado: false })
  if (!r.ok) { s.notify('Não foi possível reativar: já existe outra cliente com esse telefone.', 'warning', 4500); return }
  s.notify(`${c.nome} reativada!`)
  s.syncImediato()
  await carregarClientes()
  // Reativada na tela de clientes da venda: seleciona e abre a Nova Venda.
  if (tela.value === 'clientes') {
    const reativada = clientes.value.find(x => x.id === c.id)
    if (reativada) { buscaClientes.value = ''; escolherCliente(reativada) }
  }
}

// Sem nenhuma venda → exclui de vez. Com histórico → arquiva (nada se perde).
async function confirmarExcluirCliente(c) {
  paraExcluirCliente.value = { ...c, _info: await resumoCliente(c.id) }
}
async function excluirCliente_() {
  const c = paraExcluirCliente.value
  if (!c || salvandoCadastro.value) return
  salvandoCadastro.value = true
  try {
    const semVendas = c._info.vendas === 0
    if (semVendas) await dbExcluirCliente(c.id)
    else await arquivarCliente(c.id, true)
    paraExcluirCliente.value = null
    s.notify(semVendas ? 'Cliente excluída' : 'Cliente arquivada — o histórico continua guardado')
    s.syncImediato()
    await carregarClientes()
    await carregarResumo()
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra remover a cliente. Tenta de novo?', 'error')
  } finally {
    salvandoCadastro.value = false
  }
}

// ── Cadastros repetidos (limpeza do que já existia antes da validação) ──
async function abrirRepetidos() { modalRepetidos.value = await listarDuplicados() }
function juntarGrupo(tipo, grupo, manter) {
  const outros = grupo.filter(i => i.id !== manter.id)
  const vendas = outros.reduce((n, i) => n + i.vendas, 0)
  dialogAcao.value = {
    titulo: tipo === 'loja' ? 'Juntar lojas?' : 'Juntar clientes?',
    sub: `Fica "${manter.nome}". ${vendas} venda(s) dos ${outros.length} cadastro(s) repetido(s) passam para ele e os repetidos são removidos. Isso não pode ser desfeito.`,
    botoes: [{
      rotulo: 'Juntar',
      fn: async () => {
        if (tipo === 'loja') await juntarLojas(manter.id, outros.map(i => i.id))
        else await juntarClientes(manter.id, outros.map(i => i.id))
        s.notify('Cadastros juntados!')
        s.syncImediato()
        await carregarLojas()
        await carregarClientes()
        await carregarResumo()
        modalRepetidos.value = await listarDuplicados()
      },
    }],
  }
}

function escolherCliente(c) {
  clienteAtual.value = c
  origemLancar.value = 'clientes'
  iniciarLancar()
  irPara('lancar')
}

// ── Nova Venda ───────────────────────────────────────────
// Categorias fixas, cada uma com preço único (vale pra todos os sabores).
const CATEGORIAS_VENDA = [
  { id: 'cat-trufa',   nome: 'Trufa',   emoji: '🟤', casa: /trufa/i },
  { id: 'cat-cone',    nome: 'Cone',    emoji: '🍦', casa: /cone/i },
  { id: 'cat-barra',   nome: 'Barra',   emoji: '🍫', casa: /barra/i },
  { id: 'cat-bolo',    nome: 'Bolo',    emoji: '🍰', casa: /bolo/i },
  { id: 'cat-brownie', nome: 'Brownie', emoji: '🟫', casa: /brownie/i },
  { id: 'cat-presentes', nome: 'Presentes', emoji: '🎁', casa: /presentes?|kits?|cestas?|lembrancinhas?/i },
]
const chaveCategoriaFiltro = (nome) => String(nome || '').trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// "Família" da categoria: Barra, Barras, Barrinha e Barrinhas são a mesma coisa; Trufa/Trufas também.
// Os dois modos (resumido e completo) usam esta mesma chave, então nunca divergem.
const familiaCategoria = (nome) => {
  const k = chaveCategoriaFiltro(nome) || 'geral'
  if (/^barrinhas?$/.test(k)) return 'barra'
  return k.length > 3 ? k.replace(/s$/, '') : k
}
const CATEGORIAS_FILTRO_PREFERIDAS = ['Trufa', 'Barra', 'Cone', 'Bolo', 'Brownie', 'Presentes', 'Festa']
const prioridadeCategoriaFiltro = new Map(CATEGORIAS_FILTRO_PREFERIDAS.map((nome, idx) => [familiaCategoria(nome), idx]))
const prioridadeCategoria = (nome) => prioridadeCategoriaFiltro.get(familiaCategoria(nome)) ?? CATEGORIAS_FILTRO_PREFERIDAS.length

// Padroniza o nome da categoria dos produtos: cada família usa UM nome só — o que mais aparece
// no Cardápio (ex.: se o Cardápio diz "Barra", Barrinha/Barras viram "Barra").
function padronizarCategoriasProdutos(lista) {
  const contagem = new Map() // família -> Map(nome original -> quantidade)
  for (const p of lista) {
    const nome = String(p.categoria || '').trim() || 'Geral'
    const fam = familiaCategoria(nome)
    if (!contagem.has(fam)) contagem.set(fam, new Map())
    const nomes = contagem.get(fam)
    nomes.set(nome, (nomes.get(nome) || 0) + 1)
  }
  const rotulo = new Map()
  for (const [fam, nomes] of contagem) {
    rotulo.set(fam, [...nomes.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0][0])
  }
  return lista.map(p => ({ ...p, categoria: rotulo.get(familiaCategoria(p.categoria)) }))
}

const clienteAtual  = ref(null)
const categoriasVenda = ref(CATEGORIAS_VENDA.map(c => ({ id: c.id, nome: c.nome, emoji: c.emoji, preco: 0 })))
const categoriasOcultas = ref([])
const modoLancamentoCaderneta = ref('categorias')
const produtosVenda = ref([])
const categoriaProdutoSelecionada = ref('')
const qtds          = reactive({})
const qtdProdutos   = reactive({})
// Outros valores: linhas extras de uma categoria vendida por outro preço (ex.: Trufa a R$ 8,00).
// Cada linha tem id próprio (cat-trufa@800) e guarda o preço dela.
const linhasExtras  = ref([])
const extrasSalvos  = ref({})      // atalhos antigos por preço, mantidos como números
const opcoesNomeadasSalvas = ref({}) // opções com descrição, em uma chave de backup separada
const extraAberto   = ref(null)    // categoria com o painel "outro valor" aberto
const extraDigitado = ref('')
const extraNomeDigitado = ref('')
const extraGuardar  = ref(true)
const idExtra = (catId, preco, nome = '') => {
  const cents = Math.round(centavos(preco) * 100)
  if (!String(nome || '').trim()) return `${catId}@${cents}`
  const base = String(nome).trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const slug = base.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'
  const hash = [...base].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 0).toString(36)
  return `${catId}@${cents}@${slug}-${hash}`
}
const nomeExtra = (nome, preco, descricao = '') => descricao ? `${nome} — ${descricao}` : `${nome} (R$ ${fmt(preco)})`
// Variantes automáticas: produtos do Cardápio cujo preço é diferente do padrão da categoria
// (ex.: Trufa padrão R$ 7,00 e "Meio Amargo" R$ 9,00). Saem sozinhas do Cardápio/receitas.
const itensPorCategoria = ref({}) // catId -> [{ nome, preco }]
function nomeVariante(nomeProduto, nomeCategoria) {
  const partes = String(nomeProduto || '').trim().split(/\s+/).filter(Boolean)
  if (partes.length > 1 && familiaCategoria(partes[0]) === familiaCategoria(nomeCategoria)) partes.shift()
  if (partes.length > 1 && /^(de|do|da|dos|das)$/i.test(partes[0])) partes.shift()
  return partes.join(' ') || String(nomeProduto || '')
}
const variantesAuto = computed(() => {
  const linhas = []
  for (const c of categoriasVenda.value) {
    if (!(c.preco > 0)) continue
    const vistos = new Set()
    for (const it of itensPorCategoria.value[c.id] || []) {
      const preco = centavos(Number(it.preco) || 0)
      if (!(preco > 0) || Math.abs(preco - c.preco) < 0.005) continue
      const descricao = nomeVariante(it.nome, c.nome)
      const id = idExtra(c.id, preco, descricao)
      if (vistos.has(id)) continue
      vistos.add(id)
      linhas.push({ id, catId: c.id, nome: c.nome, descricao, emoji: c.emoji, preco, auto: true })
    }
  }
  return linhas.sort((a, b) => a.preco - b.preco || a.descricao.localeCompare(b.descricao, 'pt-BR'))
})
// Variantes automáticas + valores avulsos digitados nesta venda (sem repetir)
const todasLinhasExtras = computed(() => {
  const auto = variantesAuto.value
  const ids = new Set(auto.map(l => l.id))
  return [...auto, ...linhasExtras.value.filter(l => !ids.has(l.id))]
})
const extrasDa  = (catId) => todasLinhasExtras.value.filter(l => l.catId === catId)
const qtdCategoria = (c) => (qtds[c.id] || 0) + extrasDa(c.id).reduce((n, l) => n + (qtds[l.id] || 0), 0)
const subtotalCategoria = (c) => centavos((qtds[c.id] || 0) * c.preco + extrasDa(c.id).reduce((n, l) => n + (qtds[l.id] || 0) * l.preco, 0))
const atalhosExtras = (catId) => (extrasSalvos.value[catId] || []).map(item =>
  ({ preco: Number(item), nome: '' })
).concat((opcoesNomeadasSalvas.value[catId] || []).map(item => ({ preco: Number(item.preco || 0), nome: String(item.nome || '') })))
  .filter(item => item.preco > 0)
const dataVenda     = ref(new Date().toLocaleDateString('sv'))
const horaVenda     = ref(new Date().toTimeString().slice(0, 5))
const dataVenc      = ref('')
const chipAtivo     = ref(null)
const sugestaoVenc  = ref(null)   // { chip, origem, aviso } — padrão de pagamento da loja/cliente
const origemLancar  = ref('clientes')
const salvandoFiado = ref(false)
const fiadoSalvo    = ref(null)

// "Já lançado": compras do cliente da Nova Venda (consulta + aviso de repetida)
const comprasCliente     = ref([])
const modalJaLancadas    = ref(false)
const avisoDuplicado     = ref(null)
const chaveRecente = (f) => `${f.dataVenda || ''} ${f.horaVenda || ''} ${f.criadoEm || ''}`
const comprasAbertasCliente = computed(() =>
  comprasCliente.value
    .filter(f => f.saldo > 0.01)
    .sort((a, b) => chaveRecente(b).localeCompare(chaveRecente(a)))
)
const ultimasAbertas = computed(() => comprasAbertasCliente.value.slice(0, 5))
const comprasCarregadas = ref(false)
const fichaCliente = ref(null) // cadastro completo (anotações e marcação manual)
async function carregarComprasCliente() {
  try {
    comprasCliente.value = await getFiadosDoCliente(clienteAtual.value?.id)
    fichaCliente.value = await getCliente(clienteAtual.value?.id)
  } catch (e) { console.error(e); comprasCliente.value = [] }
  finally { comprasCarregadas.value = true }
}

// ── Perfil da cliente (confiabilidade) — mesma análise da aba Inteligência ──
const perfilCliente = computed(() => {
  const base = fichaCliente.value || clienteAtual.value
  if (!base || !comprasCliente.value.length) return null
  return analisarClientes({ fiados: comprasCliente.value, clientes: [{ ...base, id: clienteAtual.value.id }], lojas: [], hoje: hoje() })[0] || null
})
const perfilExpandido = ref(false)
// Aviso ao passar do limite sugerido de fiado (só quando há valor lançado)
const perfilAlertaLimite = computed(() => {
  const p = perfilCliente.value
  if (!p || !(totalLancar.value > 0)) return ''
  const lim = p.conselho.limite
  if (lim === null || lim === undefined) return ''
  if (lim === 0) return 'Esta cliente está marcada para venda só à vista (ou depois de receber o atrasado).'
  const depois = centavos(p.saldoAberto + totalLancar.value)
  return depois > lim ? `Com esta venda ela fica devendo R$ ${fmt(depois)} — acima do limite sugerido de R$ ${fmt(lim)}.` : ''
})

function descFiado(f) {
  return resumoItens(f.itens) || f.descricaoLivre || ''
}

// Linha única com a quantidade de itens do fiado — o detalhe completo
// fica a um toque de distância (abre ao clicar no card).
function qtdItens(f) {
  if (f.itens?.length) {
    const total = f.itens.reduce((soma, i) => soma + (i.qty || i.qtd || 0), 0)
    return `${total} ${total === 1 ? 'item' : 'itens'}`
  }
  return f.descricaoLivre || ''
}

const chipsVenc = [
  { id: '5dia', label: '5º Dia Útil' },
  { id: '15',   label: 'Dia 15'      },
  { id: 'fim',  label: 'Fim do Mês'  },
]

const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
// "hoje", "amanhã" ou o dia da semana — ajuda a conferir a data de relance.
function rotuloDia(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return ''
  const d = new Date(iso + 'T12:00:00')
  const h = new Date(hoje() + 'T12:00:00')
  const dif = Math.round((d - h) / 86400000)
  if (dif === 0) return 'hoje'
  if (dif === 1) return 'amanhã'
  if (dif === -1) return 'ontem'
  return DIAS_SEMANA[d.getDay()]
}

// Desconto opcional da venda (ex.: trufa amassada, arredondamento, cortesia).
// `total` da venda continua sendo o valor FINAL — saldo, pagamentos e relatórios
// seguem funcionando sem mudança. O desconto fica registrado à parte.
const descontoRaw    = ref('')
const descontoMotivo = ref('')
const moedaParaNumero = (txt) => parseFloat(String(txt || '').replace(/[^\d,]/g, '').replace(',', '.')) || 0
const fmtMoedaCampo   = (n) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(n)
// Desconto gravado numa venda (0 nas vendas antigas, que não têm o campo).
const descontoDe = (f) => centavos(Number(f?.desconto) || 0)
// Máscara de campo de valor: digita 800 e aparece 8,00 (mesmo jeito do campo de preços).
function fmtMoedaCampoDigitos(e) {
  const digitos = e.target.value.replace(/\D/g, '')
  const txt = digitos ? fmtMoedaCampo(Number(digitos) / 100) : ''
  e.target.value = txt
  return txt
}

const brutoLancar = computed(() =>
  centavos(
    modoLancamentoCaderneta.value === 'produtos'
      ? produtosVenda.value.reduce((soma, p) => soma + (qtdProdutos[p.id] || 0) * p.preco, 0)
      : categoriasVenda.value.reduce((soma, c) => soma + (qtds[c.id] || 0) * c.preco, 0) +
        todasLinhasExtras.value.reduce((soma, l) => soma + (qtds[l.id] || 0) * l.preco, 0)
  )
)
const gruposProdutosVenda = computed(() => {
  const grupos = new Map()
  for (const p of produtosVenda.value) {
    const categoria = p.categoria || 'Geral'
    if (!grupos.has(categoria)) grupos.set(categoria, [])
    grupos.get(categoria).push(p)
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => prioridadeCategoria(a) - prioridadeCategoria(b) || a.localeCompare(b, 'pt-BR'))
    .map(([categoria, produtos]) => ({ categoria, produtos }))
})
const gruposProdutosFiltrados = computed(() => categoriaProdutoSelecionada.value
  ? gruposProdutosVenda.value.filter(g => g.categoria === categoriaProdutoSelecionada.value)
  : gruposProdutosVenda.value
)
const produtosSelecionados = computed(() => produtosVenda.value.filter(p => (qtdProdutos[p.id] || 0) > 0))
const totalUnidadesProdutosSelecionados = computed(() =>
  produtosSelecionados.value.reduce((total, p) => total + qtdProdutos[p.id], 0)
)
const descontoLancar = computed(() => Math.min(centavos(moedaParaNumero(descontoRaw.value)), brutoLancar.value))
const totalLancar = computed(() => centavos(brutoLancar.value - descontoLancar.value))

// Sugestão de preço pra quem ainda não definiu: o preço mais comum entre os
// itens do Cardápio "Dia a dia" cuja categoria ou nome combine com a categoria.
async function carregarProdutosDoCardapio({ apenasAtivos = true, cardapioId = 'diaadia' } = {}) {
  const config = await carregarConfigCardapio(cardapioId)
  const configOutro = await carregarConfigOutroCardapio(cardapioId).catch(() => null)
  const itens = montarItensCardapio(s.receitas, config, { apenasAtivos, cardapioId, configOutro })
  return itens.map(i => ({
    id: i.uuid, nome: i.nome, categoria: i.categoria || 'Geral',
    preco: i.preco, emoji: i.emoji, foto: i.foto, ativo: i.ativo,
  }))
}

function precoMaisComum(lista) {
  const cont = new Map()
  for (const p of lista) {
    const v = centavos(Number(p.preco || 0))
    if (v > 0) cont.set(v, (cont.get(v) || 0) + 1)
  }
  let melhor = 0, max = 0
  for (const [v, n] of cont) if (n > max) { melhor = v; max = n }
  return melhor
}

async function carregarCategoriasVenda() {
  try { modoLancamentoCaderneta.value = await getModoLancamentoCaderneta() } catch { modoLancamentoCaderneta.value = 'categorias' }
  const salvos = await getPrecosCategorias()
  try { categoriasOcultas.value = await getCategoriasOcultas() } catch { categoriasOcultas.value = [] }
  const precosExtrasSalvos = await getPrecosExtras().catch(() => ({}))
  const opcoesSalvas = await getOpcoesCategoria().catch(() => ({}))
  const precosExtras = {}
  const opcoesMigradas = { ...opcoesSalvas }
  let migrouAtalhoNomeado = false
  for (const [catId, itens] of Object.entries(precosExtrasSalvos || {})) {
    precosExtras[catId] = []
    for (const item of Array.isArray(itens) ? itens : []) {
      if (typeof item === 'number') precosExtras[catId].push(item)
      else if (item && Number(item.preco) > 0) {
        if (String(item.nome || '').trim()) {
          const nome = String(item.nome).trim()
          const atuais = Array.isArray(opcoesMigradas[catId]) ? opcoesMigradas[catId] : []
          if (!atuais.some(v => Math.abs(Number(v.preco) - Number(item.preco)) < 0.005 && String(v.nome || '').toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))) {
            opcoesMigradas[catId] = [...atuais, { preco: Number(item.preco), nome }]
          }
          migrouAtalhoNomeado = true
        } else precosExtras[catId].push(Number(item.preco))
      }
    }
  }
  extrasSalvos.value = precosExtras
  opcoesNomeadasSalvas.value = opcoesMigradas
  if (migrouAtalhoNomeado) {
    try {
      // Primeiro grava as descrições novas; só então limpa o formato intermediário.
      await salvarOpcoesCategoria(opcoesMigradas)
      await salvarPrecosExtras(precosExtras)
      s.syncImediato()
    } catch (err) {
      console.error('Não foi possível concluir a migração dos atalhos nomeados; os dados antigos foram preservados.', err)
    }
  }
  let itensCardapio = [], itensFesta = []
  try {
    [itensCardapio, itensFesta] = await Promise.all([
      carregarProdutosDoCardapio({ apenasAtivos: false, cardapioId: 'diaadia' }),
      carregarProdutosDoCardapio({ apenasAtivos: false, cardapioId: 'festa' })
    ])
  } catch { /* Categorias fixas continuam disponíveis sem os cardápios. */ }
  // Fonte única: só produtos ATIVOS no Cardápio (Dia a dia; Festa só entra se não estiver no Dia a dia).
  // Tanto a lista completa quanto as categorias resumidas saem daqui.
  const produtosAtivos = new Map()
  itensCardapio.filter(p => p.ativo).forEach(p => produtosAtivos.set(p.id, p))
  itensFesta.filter(p => p.ativo).forEach(p => { if (!produtosAtivos.has(p.id)) produtosAtivos.set(p.id, p) })
  produtosVenda.value = padronizarCategoriasProdutos([...produtosAtivos.values()].map(p => ({
    id: p.id, nome: p.nome, categoria: p.categoria || 'Geral', emoji: p.emoji || '📦', foto: p.foto, preco: Number(p.preco || 0)
  })))
  const trufas = gruposProdutosVenda.value.find(g => familiaCategoria(g.categoria) === 'trufa')
  categoriaProdutoSelecionada.value = trufas?.categoria || gruposProdutosVenda.value[0]?.categoria || ''

  const ativos = produtosVenda.value
  const semCardapio = ativos.length === 0 // cardápio não carregou/está vazio: mantém as categorias fixas de sempre
  const famFixas = new Set(CATEGORIAS_VENDA.map(c => familiaCategoria(c.nome)))
  const rotuloDaFamilia = (fam) => ativos.find(p => familiaCategoria(p.categoria) === fam)?.categoria

  const definicoes = []
  for (const c of CATEGORIAS_VENDA) {
    // Só a categoria do Cardápio define os itens (preço padrão e variantes). Nunca pelo NOME do produto:
    // isso misturava categorias (trufas de Festa dentro de Trufa, "torta" dentro de Bolo).
    const itens = ativos.filter(p => familiaCategoria(p.categoria) === familiaCategoria(c.nome))
    if (semCardapio || itens.length) definicoes.push({ ...c, nome: rotuloDaFamilia(familiaCategoria(c.nome)) || c.nome, itens })
  }
  // Categorias do Cardápio que não são as fixas (uma por família, sem duplicar Barra/Barrinha)
  const jaVistas = new Set(famFixas)
  for (const p of ativos) {
    const fam = familiaCategoria(p.categoria)
    if (jaVistas.has(fam)) continue
    jaVistas.add(fam)
    const slug = fam.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'categoria'
    const hash = [...fam].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 0).toString(36)
    definicoes.push({
      id: `cat-extra-${slug}-${hash}`, nome: p.categoria, emoji: p.emoji || '📦',
      itens: ativos.filter(x => familiaCategoria(x.categoria) === fam),
    })
  }
  definicoes.sort((a, b) => prioridadeCategoria(a.nome) - prioridadeCategoria(b.nome)) // estável: mesma ordem do modo completo
  const lista = []
  const porCategoria = {}
  for (const c of definicoes) {
    let preco = Number(salvos[c.id] || 0)
    if (!(preco > 0)) preco = precoMaisComum(c.itens)
    lista.push({ id: c.id, nome: c.nome, emoji: c.emoji, preco })
    porCategoria[c.id] = (c.itens || []).map(i => ({ nome: i.nome, preco: i.preco }))
  }
  itensPorCategoria.value = porCategoria
  categoriasVenda.value = lista
}

async function iniciarLancar() {
  Object.keys(qtds).forEach(id => { delete qtds[id] })
  Object.keys(qtdProdutos).forEach(id => { delete qtdProdutos[id] })
  categoriaProdutoSelecionada.value = ''
  CATEGORIAS_VENDA.forEach(c => { qtds[c.id] = 0 })
  linhasExtras.value.forEach(l => { delete qtds[l.id] })
  linhasExtras.value = []
  extraAberto.value = null
  extraDigitado.value = ''
  extraNomeDigitado.value = ''
  extraGuardar.value = true
  dataVenda.value = new Date().toLocaleDateString('sv')
  horaVenda.value = new Date().toTimeString().slice(0, 5)
  dataVenc.value  = ''
  chipAtivo.value = null
  fiadoSalvo.value = null
  salvandoFiado.value = false
  descontoRaw.value = ''
  descontoMotivo.value = ''
  modalJaLancadas.value = false
  avisoDuplicado.value = null
  comprasCliente.value = []
  comprasCarregadas.value = false
  fichaCliente.value = null
  perfilExpandido.value = false
  carregarComprasCliente()
  sugestaoVenc.value = null
  setChip('fim') // pré-seleciona fim do mês; o padrão da loja/cliente troca isso logo em seguida
  carregarSugestaoVenc()
  await carregarCategoriasVenda()
}

// Quantidade no lançar fiado (Stepper ui/, etapa 6): segurar −/+ repete
// e tocar no número digita — a montagem mora no componente, a regra fica
// aqui. Categoria sem preço: o + não soma, abre o modal de Preços (o −
// continua tirando o que já entrou); segurar com o modal aberto não
// reabre nem soma por trás dele.
function definirQtdCategoria(c, novo, delta) {
  if (delta > 0 && !(c.preco > 0)) {
    if (!modalPrecos.value) abrirModalPrecos(c.id)
    return
  }
  qtds[c.id] = novo
}

// Variante de outro valor: zerar pelo − some com a linha avulsa desta
// venda (a automática, vinda do Cardápio, fica com zero).
function definirQtdExtra(l, novo) {
  if (novo === 0 && !l.auto) {
    delete qtds[l.id]
    linhasExtras.value = linhasExtras.value.filter(x => x.id !== l.id)
    return
  }
  qtds[l.id] = novo
}

// Quantidade digitada inválida ou zero com item lançado: o Stepper
// mantém o valor e avisa aqui — nunca tira o item em silêncio.
function avisarQtd(nome, motivo, atual) {
  s.notify(motivo === 'zero'
    ? `Quantidade zero não tira ${nome} da venda — mantive ${atual}. Use o − para tirar.`
    : `Quantidade inválida para ${nome} — mantive ${atual}. Digite um número inteiro de 1 a ${QTD_MAXIMA}.`, 'warning')
}

// ── Outros valores (mesma categoria, preço diferente) ──────
function abrirExtra(c) {
  extraAberto.value = extraAberto.value === c.id ? null : c.id
  extraDigitado.value = ''
  extraNomeDigitado.value = ''
  extraGuardar.value = true
}
// Soma 1 unidade da categoria `c` a um preço específico. Se o preço é igual ao padrão,
// cai na linha normal; senão cria (ou reaproveita) a linha daquele valor.
function adicionarExtra(c, preco, descricao = '') {
  preco = centavos(Number(preco) || 0)
  if (!(preco > 0)) return
  descricao = String(descricao || '').trim()
  if (!descricao && Math.abs(preco - c.preco) < 0.005) { qtds[c.id] = (qtds[c.id] || 0) + 1; return }
  const id = idExtra(c.id, preco, descricao)
  if (!linhasExtras.value.some(l => l.id === id)) {
    linhasExtras.value.push({ id, catId: c.id, nome: c.nome, descricao, emoji: c.emoji, preco })
    linhasExtras.value.sort((a, b) => a.preco - b.preco)
  }
  qtds[id] = (qtds[id] || 0) + 1
}
async function adicionarExtraDigitado(c) {
  const v = moedaParaNumero(extraDigitado.value)
  if (!(v > 0)) { s.notify('Digite o valor, por exemplo 8,00', 'warning'); return }
  const nome = extraNomeDigitado.value.trim()
  adicionarExtra(c, v, nome)
  if (extraGuardar.value) await guardarAtalhoExtra(c.id, v, nome)
  extraDigitado.value = ''
  extraNomeDigitado.value = ''
  extraAberto.value = null
}
async function guardarAtalhoExtra(catId, preco, nome = '') {
  preco = centavos(preco)
  nome = String(nome || '').trim()
  const cat = categoriasVenda.value.find(c => c.id === catId)
  if (!nome && cat && Math.abs(preco - cat.preco) < 0.005) return
  const atuais = atalhosExtras(catId)
  if (atuais.some(v => Math.abs(v.preco - preco) < 0.005 && v.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))) return
  if (nome) {
    const nomeadas = [...(opcoesNomeadasSalvas.value[catId] || []), { preco, nome }].sort((a, b) => a.preco - b.preco)
    opcoesNomeadasSalvas.value = { ...opcoesNomeadasSalvas.value, [catId]: nomeadas }
    await salvarOpcoesCategoria(opcoesNomeadasSalvas.value)
  } else {
    const valores = [...(extrasSalvos.value[catId] || []), preco].sort((a, b) => a - b).slice(-6)
    extrasSalvos.value = { ...extrasSalvos.value, [catId]: valores }
    await salvarPrecosExtras(extrasSalvos.value)
  }
  s.syncImediato()
}
// ── Preços das categorias (modal) ─────────────────────────
const modalPrecos = ref(false)
const formPrecos  = reactive({})

const formatarPreco = (n) => n > 0 ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(n) : ''

function abrirModalPrecos(focoId = null) {
  categoriasVenda.value.forEach(c => { formPrecos[c.id] = formatarPreco(c.preco) })
  modalPrecos.value = true
  if (focoId) {
    setTimeout(() => document.getElementById(`preco-${focoId}`)?.focus(), 320)
  }
}

function onInputPreco(id, e) {
  const digitos = e.target.value.replace(/\D/g, '')
  formPrecos[id] = digitos ? formatarPreco(Number(digitos) / 100) : ''
  e.target.value = formPrecos[id]
}

// Atalhos de "outros valores" dentro do modal de Preços
const extraNovo = reactive({})
const extraNomeNovo = reactive({})
async function guardarAtalhoNomeado(c) {
  const v = moedaParaNumero(extraNovo[c.id])
  if (!(v > 0)) return
  await guardarAtalhoExtra(c.id, v, extraNomeNovo[c.id] || '')
  extraNovo[c.id] = ''
  extraNomeNovo[c.id] = ''
}
async function removerAtalhoExtra(catId, atalho) {
  if (atalho.nome) {
    opcoesNomeadasSalvas.value = {
      ...opcoesNomeadasSalvas.value,
      [catId]: (opcoesNomeadasSalvas.value[catId] || []).filter(v =>
        !(Math.abs(Number(v.preco) - atalho.preco) < 0.005 && v.nome === atalho.nome)
      )
    }
    await salvarOpcoesCategoria(opcoesNomeadasSalvas.value)
  } else {
    extrasSalvos.value = {
      ...extrasSalvos.value,
      [catId]: (extrasSalvos.value[catId] || []).filter(v => Math.abs(Number(v) - atalho.preco) >= 0.005)
    }
    await salvarPrecosExtras(extrasSalvos.value)
  }
  s.syncImediato()
}

async function salvarPrecos_() {
  const precos = await getPrecosCategorias()
  for (const c of categoriasVenda.value) {
    const v = parseFloat(String(formPrecos[c.id] || '').replace(/[^\d,]/g, '').replace(',', '.')) || 0
    precos[c.id] = v
  }
  await salvarPrecosCategorias(precos)
  await salvarCategoriasOcultas(categoriasOcultas.value)
  categoriasVenda.value = categoriasVenda.value.map(c => ({ ...c, preco: precos[c.id] }))
  modalPrecos.value = false
  s.notify('Preços salvos!')
  s.syncImediato()
}

function calcChipDate(id, base) {
  let d = new Date(base)
  if (id === '5dia') {
    // Vai pro dia 1 ANTES de avançar o mês: se a venda foi no dia 29/30/31, somar o mês direto
    // estourava pro mês seguinte ao seguinte (ex.: 31/10 virava dezembro em vez de novembro).
    d.setDate(1); d.setMonth(d.getMonth() + 1)
    let uteis = 0
    while (uteis < 5) { const dia = d.getDay(); if (dia !== 0 && dia !== 6) uteis++; if (uteis < 5) d.setDate(d.getDate() + 1) }
  } else if (id === '15') {
    d.setDate(15); if (d <= base) { d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(15) }
  } else if (id === 'fim') {
    d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(0)   // último dia do mês da venda
  }
  return d.toLocaleDateString('sv')
}

// Descobre quando esta loja/cliente costuma pagar e já seleciona a data combinada.
// Só troca o "fim do mês" automático: se a pessoa já mexeu na data, nada muda.
async function carregarSugestaoVenc() {
  const cli = clienteAtual.value, loja = lojaAtual.value
  if (!cli || !loja) return
  try {
    const [fiadosCliente, fiadosLoja] = await Promise.all([getFiadosDoCliente(cli.id), getFiadosDaLoja(loja.id)])
    if (clienteAtual.value?.id !== cli.id || chipAtivo.value !== 'fim') return
    const ficha = fichaCliente.value || cli
    const sug = sugerirVencimento({
      fiadosCliente, fiadosLoja, hoje: hoje(),
      clienteFixo: ficha?.pagaEm || null, lojaFixa: loja?.pagaEm || null,
    })
    sugestaoVenc.value = sug
    if (sug?.chip && sug.chip !== 'fim') setChip(sug.chip)
  } catch (e) { console.error(e) }
}

function setChip(id) {
  chipAtivo.value = id
  const base = dataVenda.value ? new Date(dataVenda.value + 'T12:00:00') : new Date()
  dataVenc.value = calcChipDate(id, base)
}

// Se a data da compra mudar depois de um chip de vencimento já escolhido,
// recalcula a data combinada pra continuar coerente com o chip ativo.
watch(dataVenda, () => {
  if (chipAtivo.value) setChip(chipAtivo.value)
})

// Confirmar = salva e mostra o resumo da venda.
async function salvarFiado(ignorarRepetida = false) {
  if (salvandoFiado.value) return
  if (brutoLancar.value === 0 || !clienteAtual.value || !lojaAtual.value) return
  const vencNovo = validarVencimento(dataVenc.value, { hojeISO: hoje() })
  if (vencNovo.erro) {
    s.notify(vencNovo.erro, 'warning')
    return
  }
  if (vencNovo.aviso && !ignorarRepetida) {
    const okVenc = await confirmar.ask(`${vencNovo.aviso} Lançar assim mesmo?`,
      { title: 'Vencimento no passado', confirmLabel: 'Lançar vencido', cancelLabel: 'Voltar' })
    if (!okVenc) return
  }
  avisoDuplicado.value = null
  // Trava ligada ANTES da conferência (que é assíncrona): senão um toque duplo
  // passa pelos dois lados da checagem e grava a venda duas vezes.
  salvandoFiado.value = true
  try {
    // Mesmo cliente + mesma data da compra + mesmo valor → pergunta uma vez
    // (pode ser compra repetida de verdade, por isso não bloqueia).
    if (ignorarRepetida !== true) {
      await carregarComprasCliente()
      const igual = comprasCliente.value.find(f =>
        f.dataVenda === dataVenda.value && Math.abs(Number(f.total) - totalLancar.value) < 0.005)
      if (igual) { avisoDuplicado.value = igual; return }
    }
    // Preserva no fiado o identificador e a categoria de cada receita escolhida.
    const itens = modoLancamentoCaderneta.value === 'produtos'
      ? gruposProdutosVenda.value.flatMap(grupo => grupo.produtos
        .filter(p => qtdProdutos[p.id] > 0)
        .map(p => ({ id: p.id, nome: p.nome, categoria: p.categoria, emoji: p.emoji, qty: qtdProdutos[p.id], preco: p.preco, subtotal: centavos(qtdProdutos[p.id] * p.preco) })))
      : categoriasVenda.value.flatMap(c => {
        const linhas = []
        if (qtds[c.id] > 0) linhas.push({ id: c.id, nome: c.nome, emoji: c.emoji, qty: qtds[c.id], preco: c.preco, subtotal: centavos(qtds[c.id] * c.preco) })
        extrasDa(c.id).filter(l => qtds[l.id] > 0).forEach(l =>
          linhas.push({ id: l.id, nome: nomeExtra(l.nome, l.preco, l.descricao), emoji: l.emoji, qty: qtds[l.id], preco: l.preco, subtotal: centavos(qtds[l.id] * l.preco) }))
        return linhas
      })
    // Nome da loja lido do cadastro na hora de gravar (nunca de uma cópia que pode estar velha).
    const nomeLojaVigente = (await getNomesLojas())[lojaAtual.value.id] || lojaAtual.value.nome
    const fiado = {
      clienteId:   clienteAtual.value.id,
      clienteNome: clienteAtual.value.nome,
      lojaId:      lojaAtual.value.id,
      lojaNome:    nomeLojaVigente,
      itens,
      descricaoLivre: null,
      total:       totalLancar.value,
      saldo:       totalLancar.value,
      status:      totalLancar.value <= 0.01 ? 'pago' : 'aberto',
      ...(descontoLancar.value > 0
        ? { desconto: descontoLancar.value, descontoMotivo: descontoMotivo.value.trim() || null }
        : {}),
      dataVenda:   dataVenda.value,
      horaVenda:   horaVenda.value || null,
      dataVenc:    dataVenc.value,
      criadoEm:    new Date().toISOString(),
    }
    fiado.id = await dbSalvarFiado(fiado)
    fiadoSalvo.value = fiado
    s.syncImediato()   // sync imediato com o servidor
    Object.assign(stats, await getStats())
    tela.value = 'fiado-salvo'
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra salvar. Tenta de novo?', 'error')
  } finally {
    salvandoFiado.value = false
  }
}

async function concluirFiadoSalvo() {
  fiadoSalvo.value = null
  voltarDeLancar()
}

// Desfazer: apaga a venda salva e volta pra Nova Venda com tudo como estava
// (categorias, quantidades e datas), pra corrigir sem refazer do zero.
async function desfazerFiadoSalvo() {
  const f = fiadoSalvo.value
  if (!f?.id) return
  await dbExcluirFiado(f.id)
  fiadoSalvo.value = null
  Object.assign(stats, await getStats())
  s.syncImediato()
  await carregarComprasCliente()
  s.notify('Venda desfeita — ajuste e confirme de novo')
  tela.value = 'lancar'
}

function voltarDeLancar() {
  if (origemLancar.value === 'resumo') { carregarResumo(); irPara('resumo') }
  else { irPara('clientes') }
}

// ── Resumo ───────────────────────────────────────────────
const fiadosTodos    = ref([])
const clientesTodos  = ref([])
const buscaResumo    = ref('')
const modoResumo     = ref('abertos')

// Recarrega fiados ao trocar modo: abertos usa índice, histórico carrega tudo
watch(modoResumo, () => {
  buscaResumo.value = ''
  filtrosAbertos.value = false
  if (tela.value === 'resumo') carregarResumo()
})

// Sempre que sair das Cobranças e voltar, começa na aba "Aberto" (sem filtro/busca).
// Única exceção: ir lançar uma venda a partir daqui — o fluxo volta para onde estava.
function resetarResumo() {
  modoResumo.value = 'abertos'
  filtroHist.value = 'todos'
  filtroSit.value = 'todos'
  buscaResumo.value = ''
  filtrosAbertos.value = false
}
watch(tela, (nova, antiga) => {
  if (antiga === 'resumo' && nova !== 'resumo' && nova !== 'lancar') resetarResumo()
})
const lojasEstado         = ref(new Map())   // lojaId → true (aberta) / false (fechada); sem entrada = padrão
const clientesExpandidos = ref(new Set())
const fiadoReceber   = ref(null)
const rawValorReceber = ref('')
const receberInput    = ref(null)
const salvandoReceber = ref(false)
const clienteQuitar  = ref(null)
const fiadoExcluir   = ref(null)
const fiadoEditarVenc    = ref(null)
const dataVencEditar     = ref('')
const chipEditarAtivo    = ref(null)
const fiadoEditar        = ref(null)
const produtosEditar     = ref([])
const qtdsEditar         = reactive({})
const fiadoEditarData    = ref('')
const fiadoEditarHora    = ref('')
const fiadoDetalhe       = ref(null)

function abrirDetalheFiado(f) { fiadoDetalhe.value = f }
function fiadoDetalheItens(f) {
  if (!f) return []
  return (f.itens || []).map(i => ({ ...i, qty: i.qty ?? i.qtd ?? 0 }))
}

async function carregarResumo() {
  // Modo abertos: usa índice — não carrega histórico completo
  // Modo histórico: carrega tudo (necessário para mostrar fiados pagos)
  carregarLojasLocal()
  const [fiados, clientes, s2, nomesLojas] = await Promise.all([
    modoResumo.value === 'historico' ? getFiados() : getFiadosAbertos(),
    getTodosClientes(),
    getStats(),
    getNomesLojas()
  ])
  // O nome fica copiado em cada fiado; usa sempre o do cadastro atual do cliente
  // (cobre renomeações antigas que não chegaram a atualizar os fiados).
  const nomePorId = Object.fromEntries(clientes.map(c => [c.id, c.nome]))
  const funcaoPorId = Object.fromEntries(clientes.map(c => [c.id, c.funcao || '']))   // só exibição (listas); não vai nas mensagens
  // Idem para a loja: o cadastro de lojas é a fonte da verdade (só na exibição — nada é regravado aqui).
  fiadosTodos.value   = fiados.map(f => ({
    ...f,
    clienteNome: nomePorId[f.clienteId] || f.clienteNome,
    clienteFuncao: funcaoPorId[f.clienteId] || '',
    lojaNome:    nomesLojas[f.lojaId]   || f.lojaNome,
  }))
  clientesTodos.value = clientes
  Object.assign(stats, s2)
}

const telMap = computed(() => Object.fromEntries(clientesTodos.value.map(c => [c.id, c.telefone])))

const fiadosAbertos = computed(() => fiadosTodos.value.filter(f => f.saldo > 0.01))
const textoVazioResumo = computed(() => {
  if (buscaResumo.value.trim()) return 'Nenhum cliente encontrado.'
  if (filtroSit.value === 'vencidos') return 'Nenhum fiado vencido.'
  // Nunca lançou ≠ tudo pago: são estados diferentes e pedem textos diferentes.
  if (stats.qtdCompras === 0) return 'Nenhum fiado lançado ainda. Lance a primeira venda para acompanhar as cobranças aqui.'
  return 'Nenhum fiado em aberto: está tudo pago. 🎉'
})

// ── A receber: Todos / Vencidos ──────────────────────────
const filtroSit = ref('todos')
function statusCliente(c, curto = false) {
  // curto: versão enxuta para a coluna do valor (não alarga a coluna e preserva o espaço do nome)
  if (c.atrasado) return { txt: curto ? `${Math.max(1, c.maxDiasAtraso)}d em atraso` : `Atrasado ${rotuloAtraso(c.maxDiasAtraso)}`, cls: 'cad-cli-status--red' }
  const datas = c.fiados.filter(f => f.saldo > 0.01 && f.dataVenc).map(f => f.dataVenc).sort()
  if (!datas.length) return { txt: 'Sem vencimento', cls: '' }
  return datas[0] === hoje()
    ? { txt: 'Vence hoje', cls: 'cad-cli-status--warn' }
    : { txt: `Vence ${fmtBR(datas[0]).slice(0, 5)}`, cls: '' }
}
const gruposResumo = computed(() => montarGrupos())
// A busca só compensa quando dá trabalho achar alguém rolando a lista —
// com poucos clientes ela é só um campo vazio ocupando espaço no topo.
const lojaUnica = computed(() => gruposResumo.value.length === 1)

// Busca (a mesma nas duas abas): nome, função, loja, local, telefone e itens.
const termoResumo = computed(() => normalizar(buscaResumo.value.trim()))
const casaFiado = (f) => !termoResumo.value || normalizar(
  [f.clienteNome, f.clienteFuncao, f.lojaNome, lojaLocal(f.lojaId), telMap.value[f.clienteId] || f.clienteTel || '', descFiado(f)].join(' ')
).includes(termoResumo.value)

// Cobranças: loja → cliente → compras em aberto.
function montarGrupos() {
  if (modoResumo.value === 'historico') return []
  const hj = hoje()
  const fonte = fiadosAbertos.value
    .filter(f => filtroSit.value === 'todos' || ehVencido(f, hj))
    .filter(casaFiado)
  const porLoja = new Map()
  fonte.forEach(f => {
    if (!porLoja.has(f.lojaId)) porLoja.set(f.lojaId, { lojaId: f.lojaId, lojaNome: f.lojaNome, clientes: new Map() })
    const g = porLoja.get(f.lojaId)
    if (!g.clientes.has(f.clienteId)) {
      g.clientes.set(f.clienteId, {
        clienteId: f.clienteId, clienteNome: f.clienteNome, clienteFuncao: f.clienteFuncao || '',
        telefone: telMap.value[f.clienteId] || '',
        fiados: [], saldo: 0, atrasado: false, valorVencido: 0, maxDiasAtraso: 0
      })
    }
    const c = g.clientes.get(f.clienteId)
    const atrasada = ehVencido(f, hj)
    c.fiados.push({ ...f, atrasada })
    c.saldo += f.saldo || 0
    if (atrasada) {
      c.atrasado = true
      c.valorVencido += f.saldo || 0
      c.maxDiasAtraso = Math.max(c.maxDiasAtraso, diasEntre(f.dataVenc, hj))
    }
  })
  return [...porLoja.values()].map(g => {
    const clientes = [...g.clientes.values()].map(c => ({
      ...c,
      fiados: c.fiados.sort((a, b) => chaveRecente(b).localeCompare(chaveRecente(a)))
    })).sort((a, b) => (b.maxDiasAtraso - a.maxDiasAtraso) || (b.saldo - a.saldo) || a.clienteNome.localeCompare(b.clienteNome))
    return {
      ...g, clientes,
      total: clientes.reduce((s, c) => s + c.saldo, 0),
      vencidos: clientes.filter(c => c.atrasado).length,
      valorVencido: clientes.reduce((s, c) => s + c.valorVencido, 0)
    }
  }).sort((a, b) => (b.valorVencido - a.valorVencido) || (b.total - a.total) || a.lojaNome.localeCompare(b.lojaNome))
}

// ── Cobranças / Histórico: mesmo padrão da consulta de vendas do Admin ──
const filtroHist     = ref('todos')   // histórico: 'todos' | 'abertas' | 'pagas' | 'recebimentos'
const filtrosAbertos = ref(false)     // painel de filtros recolhível (botão ao lado da busca)
const LIMITE_HIST    = 200
const abasResumo = [
  { id: 'abertos',   nome: 'Cobranças' },
  { id: 'historico', nome: 'Histórico' }
]

function diasEntre(a, b) {
  const t = d => { const [y, m, dd] = String(d).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, dd) }
  return Math.max(0, Math.round((t(b) - t(a)) / 86400000))
}
function rotuloAtraso(d) { return d <= 1 ? 'há 1 dia' : `há ${d} dias` }

// Números do topo (valem para as duas abas: sempre o que está em aberto).
const kpiResumo = computed(() => {
  const hj = hoje()
  const abertas = fiadosTodos.value.filter(f => f.saldo > 0.01)
  const soma = (l) => centavos(l.reduce((t, f) => t + Number(f.saldo), 0))
  const vencidas = abertas.filter(f => ehVencido(f, hj))
  const deHoje = abertas.filter(f => f.dataVenc === hj)
  return {
    totalAberto: soma(abertas), qtdAbertas: abertas.length,
    qtdClientesDevendo: new Set(abertas.map(f => f.clienteId)).size,
    totalVencido: soma(vencidas), qtdVencidas: vencidas.length,
    totalHoje: soma(deHoje), qtdHoje: deHoje.length,
    // Só tem valor no Histórico (nas Cobranças só as compras em aberto estão carregadas).
    recebidoHoje: centavos(todosPagamentos.value.filter(p => p.data === hj).reduce((t, p) => t + p.valor, 0))
  }
})

// Histórico: todas as vendas, da mais recente para a mais antiga.
const historicoOrdenado = computed(() => {
  const hj = hoje()
  return fiadosTodos.value
    .map(f => ({ ...f, atrasada: ehVencido(f, hj) }))
    .sort((a, b) => chaveRecente(b).localeCompare(chaveRecente(a)))
})
// Cada pagamento (inclusive parcial) de cada compra, como um movimento próprio do histórico.
const todosPagamentos = computed(() => historicoOrdenado.value.flatMap(f =>
  (f.pagamentos || []).map((p, idx) => ({
    tipo: 'pagamento', chave: `p-${f.id}-${idx}`, fiado: f,
    valor: Number(p.valor) || 0, data: p.data || '', hora: p.hora || '',
    saldoDepois: Number(p.saldoDepois) || 0, quitou: Number(p.saldoDepois) <= 0.01,
    ordem: `${p.data || ''} ${p.hora || ''} ${p.criadoEm || ''}`
  }))
))
// Histórico = compras + pagamentos, do mais recente para o mais antigo.
// "Tudo" mistura os dois; "Em aberto"/"Pagas" mostram só compras; "Recebimentos" só pagamentos.
const movimentosOrdenados = computed(() => {
  if (modoResumo.value !== 'historico') return []
  const fl = filtroHist.value
  const compras = fl === 'recebimentos' ? [] : historicoOrdenado.value
    .filter(f => fl === 'todos' || (fl === 'abertas' ? f.saldo > 0.01 : f.saldo <= 0.01))
    .map(f => ({ tipo: 'compra', chave: `c-${f.id}`, fiado: f, ordem: chaveRecente(f) }))
  const pagamentos = (fl === 'todos' || fl === 'recebimentos') ? todosPagamentos.value : []
  return [...compras, ...pagamentos].sort((a, b) => b.ordem.localeCompare(a.ordem))
})
const movimentosFiltrados = computed(() => {
  const lista = movimentosOrdenados.value.filter(m => casaFiado(m.fiado))
  return termoResumo.value ? lista : lista.slice(0, LIMITE_HIST)
})

// Botão "voltar ao topo": aparece depois de rolar um pouco a lista.
const resumoListaEl = ref(null)
const mostrarTopoResumo = ref(false)
function aoRolarResumo() { mostrarTopoResumo.value = (resumoListaEl.value?.scrollTop || 0) > 320 }
function voltarAoTopoResumo() {
  const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  resumoListaEl.value?.scrollTo({ top: 0, behavior: reduzir ? 'auto' : 'smooth' })
}
watch(tela, () => { mostrarTopoResumo.value = false })

// Painel de filtros (o conteúdo muda conforme a aba).
const filtrosListaResumo = computed(() => {
  if (modoResumo.value === 'historico') {
    const t = fiadosTodos.value
    return [
      { id: 'todos',   nome: 'Tudo',      n: t.length + todosPagamentos.value.length },
      { id: 'abertas', nome: 'Em aberto', n: t.filter(f => f.saldo > 0.01).length },
      { id: 'pagas',   nome: 'Pagas',     n: t.filter(f => f.saldo <= 0.01).length },
      { id: 'recebimentos', nome: 'Recebimentos', n: todosPagamentos.value.length }
    ]
  }
  const hj = hoje()
  const clientesDe = (l) => new Set(l.map(f => f.clienteId)).size
  return [
    { id: 'todos',    nome: 'Todos',    n: clientesDe(fiadosAbertos.value) },
    { id: 'vencidos', nome: 'Vencidos', n: clientesDe(fiadosAbertos.value.filter(f => ehVencido(f, hj))) }
  ]
})
const filtroSelecionadoResumo = computed(() => modoResumo.value === 'historico' ? filtroHist.value : filtroSit.value)
const filtroAtivoResumo = computed(() => filtroSelecionadoResumo.value !== 'todos')
const rotuloFiltroAtivoResumo = computed(() => filtrosListaResumo.value.find(f => f.id === filtroSelecionadoResumo.value)?.nome || '')
function escolherFiltroResumo(id) {
  if (modoResumo.value === 'historico') filtroHist.value = id
  else filtroSit.value = id
}

function fmtDataHora(f) {
  const hora = fmtHora(f.horaVenda)
  return hora ? `${fmtBR(f.dataVenda)} ${hora}` : fmtBR(f.dataVenda)
}
function totalPagoF(f) { return (f.pagamentos||[]).reduce((s,p)=>s+Number(p.valor||0),0) }
function pctPago(f) {
  const total = f.total || (totalPagoF(f) + f.saldo)
  if (!total) return 0
  return Math.min(100, Math.max(0, (totalPagoF(f) / total) * 100))
}

function lojaColapsada(g) {
  if (lojaUnica.value || buscaResumo.value.trim()) return false
  if (lojasEstado.value.has(g.lojaId)) return !lojasEstado.value.get(g.lojaId)
  return true   // tudo começa recolhido: o cabeçalho da loja já mostra total e vencidos
}
function clienteColapsado(g, c) { return !buscaResumo.value.trim() && !clientesExpandidos.value.has(`${g.lojaId}:${c.clienteId}`) }
function alternarLoja(g) {
  const m = new Map(lojasEstado.value)
  m.set(g.lojaId, lojaColapsada(g))   // estava fechada → abre (e vice-versa)
  lojasEstado.value = m
}
function alternarCliente(g, c) {
  const key = `${g.lojaId}:${c.clienteId}`
  const s = new Set(clientesExpandidos.value)
  s.has(key) ? s.delete(key) : s.add(key)
  clientesExpandidos.value = s
}

function iniciarVendaResumo(g, c) {
  lojaAtual.value    = { id: g.lojaId, nome: g.lojaNome, referencia: '' }
  clienteAtual.value = { id: c.clienteId, nome: c.clienteNome, funcao: c.clienteFuncao || '', telefone: c.telefone, lojaId: g.lojaId }
  origemLancar.value = 'resumo'
  iniciarLancar()
  irPara('lancar')
}

// Horário só entra na mensagem se a configuração da empresa permitir (Ajustes > Comprovantes
// e Cobrança) E o lançamento tiver hora salva — ver dataCurtaMsg.

// Saudação pelo horário do aparelho (as mensagens não usam o nome da pessoa).
function saudacaoMsg(data = new Date()) {
  const h = data.getHours()
  if (h >= 5 && h < 12) return 'Oi, Bom dia'
  if (h >= 12 && h < 18) return 'Oi, Boa tarde'
  return 'Oi, Boa noite'
}

// ── Mensagens de WhatsApp para o cliente: tom de conversa, curtas ──────────
// "03/09" — o ano só aparece quando a compra não é do ano atual.
function dataCurtaMsg(f) {
  const d = fmtBR(f.dataVenda)
  const curta = d.endsWith('/' + new Date().getFullYear()) ? d.slice(0, 5) : d
  const hora = fmtHora(f.horaVenda)
  return (s.company.mostrar_hora_venda && hora) ? `${curta}, ${hora}` : curta
}

// Itens ("Trufa 3 x 7,00") ou, no modo simples, a descrição livre da venda.
function linhasItensMsg(f) {
  if (f.itens?.length) return f.itens.map(linhaItemDetalhe)
  return f.descricaoLivre ? [f.descricaoLivre] : []
}

// Comprovante de UMA venda: saudação, data, itens, desconto (se houver), total e situação.
function montarMensagemVenda(f, nomeCliente) {
  const linhas = [`${saudacaoMsg()}! 😊`, 'Segue sua compra:', '']
  linhas.push(dataCurtaMsg(f))
  linhas.push(...linhasItensMsg(f))
  if (descontoDe(f) > 0) linhas.push(`Desconto −${fmt(descontoDe(f))}`)

  linhas.push('')
  linhas.push(`Total: R$ ${fmt(f.total ?? f.saldo)}`)

  if (f.saldo > 0.01) {
    if (f.saldo < Number(f.total ?? f.saldo) - 0.01) linhas.push(`Em aberto: R$ ${fmt(f.saldo)}`)
    if (f.dataVenc) linhas.push(`Combinado para ${fmtBR(f.dataVenc).slice(0, 5)}`)
  } else {
    linhas.push('Já está pago, obrigada!')
  }

  linhas.push('')
  linhas.push('Qualquer coisa é só chamar! 🍫')
  return linhas.join('\n')
}

// Envia o comprovante de UMA venda específica (funciona tanto para vendas em
// aberto quanto já pagas — é uma notificação de compra, não só cobrança).
function enviarComprovanteTexto(f) {
  const tel = (telMap.value[f.clienteId] || f.clienteTel || '').replace(/\D/g, '')
  if (!tel) { s.notify('Este cliente não tem telefone cadastrado.', 'warning'); return }
  const msg = encodeURIComponent(montarMensagemVenda(f, f.clienteNome))
  window.open(`https://wa.me/55${tel}?text=${msg}`, '_blank')
}

// ── Cupom em imagem (visual de recibo, sem valor fiscal) ──────────
// Vai pelo compartilhamento do celular (a pessoa escolhe WhatsApp e o contato);
// onde não há compartilhamento de arquivo, a imagem é baixada para anexar.
const gerandoCupom = ref(false)

function dadosEmpresaCupom() {
  return {
    nome: s.company.nome || 'Minha loja',
    telefone: numeroWhatsappEfetivo.value ? telefoneBonito(numeroWhatsappEfetivo.value) : '',
    instagram: instagramUser.value || '',
  }
}

async function enviarCupomVenda(f) {
  if (gerandoCupom.value) return
  gerandoCupom.value = true
  try {
    const blob = await gerarCupomVenda(f, {
      empresa: dadosEmpresaCupom(),
      mostrarHora: !!s.company.mostrar_hora_venda,
      nomeCliente: f.clienteNome,
      desconto: descontoDe(f),
    })
    const r = await compartilharArquivo(blob, {
      nomeArquivo: nomeArquivoCupom('comprovante', f.clienteNome),
      tipo: 'image/png',
      titulo: 'Comprovante de venda',
    })
    if (r === 'baixado') s.notify('Cupom salvo no aparelho — anexe na conversa do WhatsApp.', 'success')
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra gerar o cupom. Tente o envio por texto.', 'error')
  } finally {
    gerandoCupom.value = false
  }
}

// Comprovante de venda: único lugar onde a imagem (cupom) é oferecida. "Cobrar" envia sempre texto.
function enviarComprovanteFiado(f) {
  const tel = (telMap.value[f.clienteId] || f.clienteTel || '').replace(/\D/g, '')
  const botoes = [{ rotulo: 'Cupom (imagem)', fn: () => enviarCupomVenda(f) }]
  if (tel) botoes.push({ rotulo: 'Texto', fn: () => enviarComprovanteTexto(f) })
  dialogAcao.value = {
    titulo: 'Como enviar o comprovante?',
    sub: 'O cupom é uma imagem no estilo recibo, sem valor fiscal. No celular, escolha o WhatsApp e o contato na lista que abrir.',
    botoes,
  }
}

// ── Mensagem de cobrança (botão "Cobrar") ─────────────────────
// Resume todas as compras em aberto do cliente, com total, vencimento e o
// Pix "copia e cola" já com o valor exato da cobrança. WhatsApp formata
// *negrito*; o código Pix vai sozinho numa linha pra ser fácil de copiar.

function payloadPixParaValor(valor) {
  if (!chavePixVendedor.value || !(valor > 0)) return ''
  return montarPayloadPix({
    chave: chavePixVendedor.value,
    nome: s.company.nome,
    cidade: s.company.municipio,
    valor: Math.round(valor * 100) / 100,
    identificador: 'COBRANCA'
  })
}

// Item no formato "Cone 1 x 10,00" (qtd x valor unitário, sem "R$").
function linhaItemDetalhe(i) {
  const qtd = i.qty ?? i.qtd ?? 0
  return `${i.nome} ${qtd} x ${fmt(Number(i.preco || 0))}`
}

// Mensagem do botão "Cobrar": saudação, as compras em aberto e o total — nada mais, em texto
// comum (sem formatação do WhatsApp). Sem Pix aqui — o botão "Pix" da lista envia o copia e cola.
// Só o NOME da cliente (c.clienteNome) pode aparecer em mensagens; a função dela (Gerente etc.)
// nunca entra no texto.
function montarMensagemCobranca(c, abertos) {
  const total = abertos.reduce((soma, f) => soma + Number(f.saldo || 0), 0)
  const anoAtual = String(new Date().getFullYear())
  const ordenados = [...abertos].sort((x, y) => String(x.dataVenda || '').localeCompare(String(y.dataVenda || '')))

  // "06/10" — o ano (2 dígitos) só aparece quando a compra não é do ano atual.
  const rotuloData = (f) => {
    const d = fmtBR(f.dataVenda)
    if (d === '--/--' || d.endsWith('/' + anoAtual)) return d.slice(0, 5)
    return d.slice(0, 6) + d.slice(8)
  }
  // Fonte do WhatsApp não é monoespaçada: o recuo das linhas sem data é aproximado pela largura
  // do rótulo (um dígito ≈ 2,2 espaços, a barra ≈ 1,6, mais o espaço depois da data).
  const recuoDe = (rot) => ' '.repeat(Math.round(
    (rot.match(/\d/g) || []).length * 2.2 + (rot.match(/\//g) || []).length * 1.6 + 1))
  const qtdTxt = (q) => Number.isInteger(q) ? String(q) : q.toLocaleString('pt-BR', { maximumFractionDigits: 3 })

  const corpo = []
  let dataAnterior = null
  ordenados.forEach(f => {
    const rot = rotuloData(f)
    const recuo = recuoDe(rot)
    let primeira = true
    const add = (texto) => {
      corpo.push((primeira && rot !== dataAnterior ? rot + ' ' : recuo) + texto)
      primeira = false
    }
    const desc = descontoDe(f)
    const totalCompra = Number(f.total ?? f.saldo)
    const saldo = Number(f.saldo || 0)
    if (f.itens?.length) {
      f.itens.forEach(i => {
        const qtd = Number(i.qty ?? i.qtd ?? 0)
        const unit = Number(i.preco || 0)
        add(`${i.nome || ''} ${qtdTxt(qtd)} x ${fmt(unit)} = ${fmt(Number(i.subtotal ?? qtd * unit))}`)
      })
    } else {
      add(`${f.descricaoLivre || 'Compra'} = ${fmt(totalCompra + desc)}`)
    }
    // Para o Total fechar com as linhas de cima:
    if (desc > 0) add(`Desconto = -${fmt(desc)}`)
    if (saldo < totalCompra - 0.01) add(`Já pago = -${fmt(totalCompra - saldo)}`)
    dataAnterior = rot
  })

  return `${saudacaoMsg()}!\n\n${corpo.join('\n')}\n\nTotal: ${fmt(total)}`
}

// "Cobrar": abre o WhatsApp da cliente com a lista das compras em aberto e o total.
function abrirWhatsapp(c) {
  const tel = (c.telefone || '').replace(/\D/g, '')

  if (modoResumo.value === 'historico') {
    window.open(urlWhatsapp(tel, `${saudacaoMsg()}! Tudo bem? 😊`), '_blank')
    return
  }

  const abertos = c.fiados.filter(f => f.saldo > 0.01)
  if (!abertos.length) {
    window.open(urlWhatsapp(tel, `${saudacaoMsg()}! Tudo bem? 😊`), '_blank')
    return
  }
  window.open(urlWhatsapp(tel, montarMensagemCobranca(c, abertos)), '_blank')
}

const pixSegundaMsg = ref(null)
const pixCopiaCopiado = ref(false)
// Botão "Pix" da lista: abre direto o card do copia e cola, sem reenviar a cobrança.
// Funciona também sem telefone: o QR presencial é o caminho (enviar no
// WhatsApp só aparece quando há número).
async function abrirPixCopiaECola(c) {
  const tel = (c.telefone || '').replace(/\D/g, '')
  const abertos = c.fiados.filter(f => f.saldo > 0.01)
  const total = abertos.reduce((soma, f) => soma + Number(f.saldo || 0), 0)
  const pix = payloadPixParaValor(total)
  if (!pix) {
    s.notify('Pix não configurado. Peça ao Admin para cadastrar a chave Pix.', 'warning')
    return
  }
  pixCopiaCopiado.value = await copiarTexto(pix)
  pixSegundaMsg.value = { tel, pix, nome: c.clienteNome, valor: total, cliente: c }
}
async function copiarCodigoPixModal() {
  if (!pixSegundaMsg.value?.pix) return
  pixCopiaCopiado.value = await copiarTexto(pixSegundaMsg.value.pix)
  if (!pixCopiaCopiado.value) s.notify('Não consegui copiar o código Pix.', 'error')
}
// QR Code do Pix (copia e cola com o valor exato) pra o cliente escanear na hora.
const pixSegundaQrSvg = computed(() =>
  pixSegundaMsg.value?.pix ? gerarQrSvg(pixSegundaMsg.value.pix, { cellSize: 8, margin: 2 }) : null
)
function enviarCodigoPixWhatsapp() {
  const d = pixSegundaMsg.value
  if (!d?.tel) return
  window.open(urlWhatsapp(d.tel, d.pix), '_blank')
  pixSegundaMsg.value = null
}

function parseValorReceber() {
  if (!rawValorReceber.value) return 0
  const clean = rawValorReceber.value.replace(/[^\d,]/g, '').replace(',', '.')
  return parseFloat(clean) || 0
}
function handleValorReceberInput(e) {
  let v = e.target.value.replace(/\D/g, '')
  if (!v) { rawValorReceber.value = ''; return }
  rawValorReceber.value = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(Number(v) / 100)
  setTimeout(() => {
    const el = e.target
    const len = el.value.length
    el.setSelectionRange(len, len)
  })
}
const valorReceberNum = computed(() => parseValorReceber())
const receberExcede   = computed(() => !!fiadoReceber.value && valorReceberNum.value > fiadoReceber.value.saldo + 0.01)
const receberEhTotal  = computed(() => !!fiadoReceber.value && valorReceberNum.value > 0 && Math.abs(valorReceberNum.value - fiadoReceber.value.saldo) <= 0.01)
const receberRestante = computed(() => {
  const f = fiadoReceber.value
  if (!f) return 0
  return Math.max(0, centavos(f.saldo - Math.min(valorReceberNum.value, f.saldo)))
})

function preencherValorReceberTudo() {
  if (!fiadoReceber.value) return
  rawValorReceber.value = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(fiadoReceber.value.saldo)
}
// Dia em que o cliente de fato pagou (padrão: hoje). Vale para os 3 jeitos de receber, para o atraso
// do cliente não depender do dia em que o pagamento foi lançado no app.
const dataPagamento = ref(hoje())
const extraDataPagamento = () => (dataPagamento.value && dataPagamento.value !== hoje() ? { data: dataPagamento.value } : {})
function abrirReceber(f) {
  dataPagamento.value = hoje()
  salvandoReceber.value = false
  fiadoReceber.value = f
  rawValorReceber.value = f.saldo ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(f.saldo) : ''
  // `autofocus` não dispara em elementos criados por v-if — foca na mão
  nextTick(() => { receberInput.value?.focus(); receberInput.value?.select() })
}
function fecharReceber() {
  if (salvandoReceber.value) return
  fiadoReceber.value = null
}
async function confirmarReceber() {
  const f = fiadoReceber.value
  const valor = parseValorReceber()
  if (!f || !valor || valor <= 0 || salvandoReceber.value) return
  salvandoReceber.value = true   // evita toque duplo registrar o pagamento duas vezes
  try {
    // Relê o banco em transação: pagamento de outro aparelho não é apagado.
    await registrarPagamentoFiado(f.id, valor, extraDataPagamento())
    fiadoReceber.value = null
    s.notify('Pagamento registrado!')
    s.syncImediato()   // sync imediato com o servidor
    await carregarResumo()
    const s2 = await getStats()
    Object.assign(stats, s2)
  } catch (err) {
    console.error(err)
    s.notify(err?.message || 'Não deu pra registrar o pagamento. Tenta de novo?', 'error')
    await carregarResumo().catch(() => {})
  } finally {
    salvandoReceber.value = false
  }
}

// ── Quitar / receber parte (por cliente) ─────────────────────
const quitarInput            = ref(null)
const quitarModo             = ref('total')   // 'total' | 'parcial' — abre sempre em 'total' (comportamento de sempre)
const rawValorQuitarParcial  = ref('')
const dataVencRestante       = ref('')
const chipRestanteAtivo      = ref(null)
const sugestaoRestante       = ref(null)   // padrão de pagamento da loja/cliente para o restante
const salvandoQuitar         = ref(false)

const valorQuitarParcialNum = computed(() => parseMoney(rawValorQuitarParcial.value))
// Parcial de verdade = maior que zero e menor que o saldo (se cobrir tudo, o caminho é "Quitar tudo").
const quitarParcialValido = computed(() => {
  const c = clienteQuitar.value
  return !!c && valorQuitarParcialNum.value > 0 && valorQuitarParcialNum.value < c.saldo - 0.01
})
const quitarParcialRestante = computed(() =>
  quitarParcialValido.value ? centavos(clienteQuitar.value.saldo - valorQuitarParcialNum.value) : 0)
const quitarParcialPronto = computed(() =>
  quitarParcialValido.value && /^\d{4}-\d{2}-\d{2}$/.test(dataVencRestante.value) && dataVencRestante.value >= hoje())

function onInputValorQuitarParcial(e) {
  const v = e.target.value.replace(/\D/g, '')
  rawValorQuitarParcial.value = v ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(Number(v) / 100) : ''
  setTimeout(() => {
    const el = e.target
    const len = el.value.length
    el.setSelectionRange(len, len)
  })
}
// Ao abrir a aba Parcial, o cursor já vai pro campo de valor
watch(quitarModo, (m) => {
  if (m === 'parcial') { nextTick(() => quitarInput.value?.focus()); carregarSugestaoRestante() }
})
// Pré-seleciona a data do restante pelo padrão de pagamento (só se a pessoa ainda não escolheu).
async function carregarSugestaoRestante() {
  const c = clienteQuitar.value
  if (!c) return
  const clienteId = c.clienteId ?? c.fiados?.[0]?.clienteId
  const lojaId = c.lojaId ?? c.fiados?.[0]?.lojaId
  try {
    const [fiadosCliente, fiadosLoja, cli, todasLojas] = await Promise.all([
      getFiadosDoCliente(clienteId), getFiadosDaLoja(lojaId), getCliente(clienteId), getLojas({ incluirArquivadas: true }),
    ])
    if (clienteQuitar.value !== c) return
    const loja = todasLojas.find(l => l.id === lojaId)
    const sug = sugerirVencimento({ fiadosCliente, fiadosLoja, hoje: hoje(), clienteFixo: cli?.pagaEm || null, lojaFixa: loja?.pagaEm || null })
    sugestaoRestante.value = sug
    if (sug?.chip && !dataVencRestante.value) setChipRestante(sug.chip)
  } catch (e) { console.error(e) }
}
function setChipRestante(id) {
  chipRestanteAtivo.value = id
  dataVencRestante.value = calcChipDate(id, new Date())
}
function abrirQuitarTudo(c) {
  dataPagamento.value = hoje()
  quitarModo.value = 'total'
  rawValorQuitarParcial.value = ''
  dataVencRestante.value = ''
  chipRestanteAtivo.value = null
  sugestaoRestante.value = null
  salvandoQuitar.value = false
  clienteQuitar.value = c
}
function fecharQuitar() {
  if (salvandoQuitar.value) return
  clienteQuitar.value = null
}
async function atualizarAposQuitar() {
  s.syncImediato()   // sync imediato com o servidor
  await carregarResumo()
  const s2 = await getStats()
  Object.assign(stats, s2)
}
async function quitarTudo() {
  const c = clienteQuitar.value
  if (!c || salvandoQuitar.value) return
  salvandoQuitar.value = true
  try {
    // Uma transação relendo o banco: ou quita tudo, ou nada (sem duplicar).
    await quitarFiados(c.fiados.map(f => f.id), extraDataPagamento())
    clienteQuitar.value = null
    s.notify(`${c.clienteNome} quitado!`)
    await atualizarAposQuitar()
  } catch (err) {
    console.error(err)
    s.notify(err?.message || 'Não deu pra quitar. Tenta de novo?', 'error')
    await carregarResumo().catch(() => {})
  } finally {
    salvandoQuitar.value = false
  }
}
async function confirmarReceberParcial() {
  const c = clienteQuitar.value
  if (!c || salvandoQuitar.value || !quitarParcialPronto.value) return
  salvandoQuitar.value = true
  try {
    const r = await receberParcialCliente(c.fiados.map(f => f.id), valorQuitarParcialNum.value, dataVencRestante.value, extraDataPagamento())
    clienteQuitar.value = null
    s.notify(r.quitouTudo
      ? `${c.clienteNome} quitado!`
      : `R$ ${fmt(r.recebido)} recebido de ${c.clienteNome} — restam R$ ${fmt(r.restante)} p/ ${fmtBR(dataVencRestante.value)}`)
    await atualizarAposQuitar()
  } catch (err) {
    console.error(err)
    s.notify(err?.message || 'Não deu pra registrar o recebimento. Nada foi alterado.', 'error')
  } finally {
    salvandoQuitar.value = false
  }
}

// ── Estornar pagamento registrado por engano ──────────────────
// Só pede confirmação aqui; a gravação (transacional e conferida) é `estornarPagamento`.
const estornoPendente  = ref(null)    // { fiado, p, idx }
const salvandoEstorno  = ref(false)
const saldoAposEstorno = computed(() => {
  const e = estornoPendente.value
  if (!e) return 0
  let novo = centavos(Number(e.fiado.saldo || 0) + Number(e.p.valor || 0))
  if (Number(e.fiado.total) > 0) novo = Math.min(novo, centavos(e.fiado.total))
  return novo
})
function pedirEstorno(fiado, p, idx) { estornoPendente.value = { fiado, p, idx } }
function cancelarEstorno() { if (!salvandoEstorno.value) estornoPendente.value = null }
async function confirmarEstorno() {
  const e = estornoPendente.value
  if (!e || salvandoEstorno.value) return
  salvandoEstorno.value = true
  try {
    const r = await estornarPagamento(e.fiado.id, {
      idx: e.idx, valor: e.p.valor, data: e.p.data, hora: e.p.hora, criadoEm: e.p.criadoEm,
    })
    estornoPendente.value = null
    // Atualiza o detalhe aberto com os dados gravados (mantém nome/loja/telefone já exibidos).
    const g = r.fiado
    if (fiadoDetalhe.value && fiadoDetalhe.value.id === g.id) {
      fiadoDetalhe.value = {
        ...fiadoDetalhe.value,
        saldo: g.saldo, status: g.status, pagamentos: g.pagamentos, pagoEm: g.pagoEm, estornos: g.estornos,
        atrasada: ehVencido(g, hoje()),
      }
    }
    s.notify(r.reabriu ? 'Pagamento estornado — compra reaberta' : 'Pagamento estornado')
    s.syncImediato()   // sync imediato com o servidor
    await carregarResumo()
    const s2 = await getStats()
    Object.assign(stats, s2)
  } catch (err) {
    console.error(err)
    s.notify(err?.message || 'Não deu pra estornar. Nada foi alterado.', 'error')
    estornoPendente.value = null
  } finally {
    salvandoEstorno.value = false
  }
}

// Corrigir: um só lugar para editar, estornar pagamento ou excluir a compra.
const fiadoCorrigir      = ref(null)
const corrigirPagamentos = ref(false)
function abrirCorrigir(f) { corrigirPagamentos.value = false; fiadoCorrigir.value = f }
function fecharCorrigir() { fiadoCorrigir.value = null; corrigirPagamentos.value = false }
function corrigirEditar() {
  const f = fiadoCorrigir.value
  fecharCorrigir(); fiadoDetalhe.value = null
  abrirEditarFiado(f)
}
function corrigirEstornar() {
  const f = fiadoCorrigir.value
  if ((f.pagamentos || []).length === 1) { fecharCorrigir(); pedirEstorno(f, f.pagamentos[0], 0) }
  else corrigirPagamentos.value = true
}
function estornarDaFolha(p, idx) {
  const f = fiadoCorrigir.value
  fecharCorrigir()
  pedirEstorno(f, p, idx)
}
function corrigirExcluir() {
  const f = fiadoCorrigir.value
  fecharCorrigir(); fiadoDetalhe.value = null
  confirmarExcluirFiado(f)
}

// Excluir: compra com pagamentos não é apagada (estorna antes, para não perder o registro).
const salvandoExcluir = ref(false)
const excluirBloqueado = computed(() => (fiadoExcluir.value?.pagamentos?.length || 0) > 0)
function confirmarExcluirFiado(f) { fiadoExcluir.value = f }
async function excluirFiado_() {
  const f = fiadoExcluir.value
  if (!f || salvandoExcluir.value) return
  salvandoExcluir.value = true
  try {
    // Confere no banco (a tela pode estar desatualizada): se já houver pagamento, não apaga.
    const atual = (await getFiadosDoCliente(f.clienteId)).find(x => x.id === f.id)
    if (atual && (atual.pagamentos || []).length) {
      fiadoExcluir.value = { ...f, pagamentos: atual.pagamentos, saldo: atual.saldo }
      s.notify('Esta compra tem pagamentos. Estorne antes de excluir.', 'error')
      return
    }
    if (f.pedidoUuid) {
      s.notify('Compra nascida de pedido não é apagada aqui. Corrija pelo pedido.', 'error')
      return
    }
    await dbExcluirFiado(f.id)
    fiadoExcluir.value = null
    s.notify('Compra removida')
    s.syncImediato()   // sync imediato com o servidor
    await carregarResumo()
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra excluir. Nada foi alterado.', 'error')
  } finally {
    salvandoExcluir.value = false
  }
}

// Editar vencimento de um fiado existente
function abrirEditarVenc(f) {
  fiadoEditarVenc.value  = f
  dataVencEditar.value   = f.dataVenc || ''
  chipEditarAtivo.value  = null
}
function setChipEditar(id) {
  chipEditarAtivo.value = id
  // Conta a partir da DATA DA VENDA (não de hoje): editar/lançar depois da virada do mês
  // não pode empurrar o vencimento pro mês seguinte.
  const dataBase = fiadoEditar.value ? fiadoEditarData.value : fiadoEditarVenc.value?.dataVenda
  const base = dataBase ? new Date(dataBase + 'T12:00:00') : new Date()
  dataVencEditar.value = calcChipDate(id, base)
}
// Mudou a data da venda na edição com um prazo já escolhido: recalcula.
watch(fiadoEditarData, () => {
  if (fiadoEditar.value && chipEditarAtivo.value) setChipEditar(chipEditarAtivo.value)
})
async function salvarVencimento() {
  if (!fiadoEditarVenc.value || !dataVencEditar.value) return
  const venc = validarVencimento(dataVencEditar.value, { hojeISO: hoje() })
  if (venc.erro) { s.notify(venc.erro, 'warning'); return }
  if (venc.aviso && dataVencEditar.value !== fiadoEditarVenc.value.dataVenc) {
    const ok = await confirmar.ask(`${venc.aviso} Salvar assim mesmo?`,
      { title: 'Vencimento no passado', confirmLabel: 'Salvar vencido', cancelLabel: 'Voltar' })
    if (!ok) return
  }
  await atualizarFiado(fiadoEditarVenc.value.id, { dataVenc: dataVencEditar.value })
  fiadoEditarVenc.value = null
  s.notify('Vencimento salvo!')
  s.syncImediato()   // sync imediato com o servidor
  await carregarResumo()
}

// ── Editar fiado (corrigir cobrança) ─────────────────────────
const salvandoEdicao      = ref(false)
const modoDetalhadoEditar = ref(true)
const rawValorLivreEditar = ref('')
const notaLivreEditar     = ref('')

function parseValorLivreEditar() {
  if (!rawValorLivreEditar.value) return 0
  const clean = rawValorLivreEditar.value.replace(/[^\d,]/g, '').replace(',', '.')
  return parseFloat(clean) || 0
}
function handleValorLivreEditarInput(e) {
  let v = e.target.value.replace(/\D/g, '')
  if (!v) { rawValorLivreEditar.value = ''; return }
  rawValorLivreEditar.value = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(Number(v) / 100)
  setTimeout(() => {
    const el = e.target
    const len = el.value.length
    el.setSelectionRange(len, len)
  })
}

function fecharEditarFiado() {
  if (salvandoEdicao.value) return
  fiadoEditar.value = null
}
async function abrirEditarFiado(f) {
  salvandoEdicao.value = false
  fiadoEditar.value   = f
  fiadoEditarData.value = f.dataVenda || hoje()
  fiadoEditarHora.value = f.horaVenda || ''
  dataVencEditar.value  = f.dataVenc  || ''
  chipEditarAtivo.value = null
  descontoEditarRaw.value    = descontoDe(f) > 0 ? fmtMoedaCampo(descontoDe(f)) : ''
  descontoEditarMotivo.value = f.descontoMotivo || ''
  // Edita pelas mesmas categorias da Nova Venda. Itens de vendas antigas
  // (lançadas por sabor, antes da simplificação) continuam aparecendo como
  // linhas extras, pra não se perder nada ao editar.
  await carregarCategoriasVenda()
  const itensAtuais = f.itens || []
  const ehExtra = (i) => String(i.id).includes('@') && categoriasVenda.value.some(c => String(i.id).startsWith(c.id + '@'))
  const doCat = categoriasVenda.value.flatMap(c => {
    const item = itensAtuais.find(i => i.id === c.id)
    // Mantém o preço gravado na venda; só usa o preço atual se o item é novo.
    const linha = { id: c.id, nome: c.nome, emoji: c.emoji, categoria: 'Categorias', preco: item ? Number(item.preco || c.preco) : c.preco }
    // Outros valores da mesma categoria ficam logo abaixo dela.
    const extras = itensAtuais
      .filter(i => String(i.id).startsWith(c.id + '@'))
      .map(i => ({ id: i.id, nome: i.nome, emoji: i.emoji || c.emoji, categoria: 'Categorias', preco: Number(i.preco || 0) }))
    return [linha, ...extras]
  })
  const antigos = itensAtuais
    .filter(i => !categoriasVenda.value.some(c => c.id === i.id) && !ehExtra(i))
    .map(i => ({ id: i.id, nome: i.nome, emoji: i.emoji || '📦', categoria: 'Itens anteriores', preco: Number(i.preco || 0) }))
  produtosEditar.value = [...doCat, ...antigos]
  editarExtraCat.value = categoriasVenda.value[0]?.id || ''
  editarExtraValor.value = ''
  produtosEditar.value.forEach(p => {
    const item = itensAtuais.find(i => i.id === p.id)
    qtdsEditar[p.id] = item ? (item.qty ?? item.qtd ?? 0) : 0
  })
  // Se foi lançado detalhado (tem itens), abre editando por item;
  // se foi lançado no modo simples (valor + nota), abre já no modo simples.
  const temItens = (f.itens || []).length > 0
  modoDetalhadoEditar.value = temItens
  if (!temItens) {
    rawValorLivreEditar.value = f.total ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(f.total) : ''
    notaLivreEditar.value = f.descricaoLivre || ''
  } else {
    rawValorLivreEditar.value = ''
    notaLivreEditar.value = ''
  }
}
// Adicionar uma categoria por outro valor dentro da edição
const editarExtraCat   = ref('')
const editarExtraValor = ref('')
function adicionarExtraEditar() {
  const c = categoriasVenda.value.find(x => x.id === (editarExtraCat.value || categoriasVenda.value[0]?.id))
  const preco = centavos(moedaParaNumero(editarExtraValor.value))
  if (!c || !(preco > 0)) { s.notify('Escolha a categoria e digite o valor, por exemplo 8,00', 'warning'); return }
  const padrao = produtosEditar.value.find(p => p.id === c.id)
  if (padrao && Math.abs(padrao.preco - preco) < 0.005) { qtdsEditar[c.id] = (qtdsEditar[c.id] || 0) + 1 }
  else {
    const id = idExtra(c.id, preco)
    if (!produtosEditar.value.some(p => p.id === id)) {
      const pos = produtosEditar.value.reduce((ult, p, idx) => (p.id === c.id || String(p.id).startsWith(c.id + '@')) ? idx : ult, -1)
      produtosEditar.value.splice(pos + 1, 0, { id, nome: nomeExtra(c.nome, preco), emoji: c.emoji, categoria: 'Categorias', preco })
    }
    qtdsEditar[id] = (qtdsEditar[id] || 0) + 1
  }
  editarExtraValor.value = ''
}
const gruposProdutosEditar = computed(() => agruparPorCategoria(produtosEditar.value || []))
const totalEditar = computed(() =>
  (produtosEditar.value || []).reduce((s, p) => s + (qtdsEditar[p.id] || 0) * p.preco, 0)
)
const descontoEditarRaw    = ref('')
const descontoEditarMotivo = ref('')
const brutoEditarGeral = computed(() =>
  centavos(modoDetalhadoEditar.value ? totalEditar.value : parseValorLivreEditar())
)
// Desconto só existe no modo por itens; no modo "valor livre" o valor digitado já é o final.
const descontoEditarVal = computed(() =>
  modoDetalhadoEditar.value
    ? Math.min(centavos(moedaParaNumero(descontoEditarRaw.value)), brutoEditarGeral.value)
    : 0
)
const totalEditarGeral = computed(() => centavos(brutoEditarGeral.value - descontoEditarVal.value))
// O que a edição faz com o que já foi recebido (o total pode cair abaixo do pago)
const editarPago = computed(() =>
  centavos((fiadoEditar.value?.pagamentos || []).reduce((t, p) => t + Number(p.valor || 0), 0)))
const editarSaldoNovo    = computed(() => Math.max(0, centavos(totalEditarGeral.value - editarPago.value)))
const editarAbaixoDoPago = computed(() => editarPago.value > 0 && totalEditarGeral.value < editarPago.value - 0.01)
function compraSwipeActions(f) {
  const temTelefone = !!(telMap.value[f.clienteId] || f.clienteTel)
  const receipt = temTelefone ? ['receipt'] : []
  // No histórico (consulta) não mostra receber nem excluir
  if (modoResumo.value === 'historico') return [...receipt, 'edit']
  return f.saldo > 0.01 ? [...receipt, 'receive', 'edit', 'delete'] : [...receipt, 'edit', 'delete']
}
async function salvarEdicaoFiado() {
  const f = fiadoEditar.value
  if (!f || brutoEditarGeral.value <= 0 || salvandoEdicao.value) return
  // Dívida em aberto precisa de vencimento (sem data ela some do radar).
  const saldoApos = f.pedidoUuid ? Number(f.saldo) || 0 : editarSaldoNovo.value
  const venc = validarVencimento(dataVencEditar.value, { hojeISO: hoje(), obrigatorio: saldoApos > 0.01 })
  if (venc.erro) { s.notify(venc.erro, 'warning'); return }
  if (venc.aviso && dataVencEditar.value !== f.dataVenc) {
    const ok = await confirmar.ask(`${venc.aviso} Salvar assim mesmo?`,
      { title: 'Vencimento no passado', confirmLabel: 'Salvar vencido', cancelLabel: 'Voltar' })
    if (!ok) return
  }
  salvandoEdicao.value = true   // evita toque duplo
  try {
    if (f.pedidoUuid) {
      // Valor/itens são do pedido (só leitura aqui): salva só data e vencimento.
      await atualizarFiado(f.id, {
        dataVenda: fiadoEditarData.value,
        horaVenda: fiadoEditarHora.value || null,
        dataVenc: dataVencEditar.value || null,
        editadoEm: new Date().toISOString(),
      })
      fiadoEditar.value = null
      s.notify('Alterações salvas!')
      s.syncImediato()
      await carregarResumo()
      Object.assign(stats, await getStats())
      return
    }
    const itens = modoDetalhadoEditar.value
      ? produtosEditar.value
          .filter(p => qtdsEditar[p.id] > 0)
          .map(p => ({ id: p.id, nome: p.nome, emoji: p.emoji, qty: qtdsEditar[p.id], preco: p.preco, subtotal: qtdsEditar[p.id] * p.preco }))
      : []
    const novoTotal = totalEditarGeral.value
    const totalPago = (f.pagamentos || []).reduce((s, p) => s + Number(p.valor || 0), 0)
    const restoSaldo = Math.max(0, centavos(novoTotal - totalPago))
    const novoSaldo = restoSaldo <= 0.01 ? 0 : restoSaldo
    await atualizarFiado(f.id, {
      itens,
      descricaoLivre: !modoDetalhadoEditar.value && notaLivreEditar.value.trim() ? notaLivreEditar.value.trim() : null,
      total:      novoTotal,
      saldo:      novoSaldo,
      status:     novoSaldo <= 0.01 ? 'pago' : 'aberto',
      desconto:       descontoEditarVal.value,
      descontoMotivo: descontoEditarVal.value > 0 ? (descontoEditarMotivo.value.trim() || null) : null,
      dataVenda:  fiadoEditarData.value,
      horaVenda:  fiadoEditarHora.value || null,
      dataVenc:   dataVencEditar.value  || null,
      editadoEm:  new Date().toISOString()
    })
    fiadoEditar.value = null
    s.notify('Alterações salvas!')
    s.syncImediato()
    await carregarResumo()
    const s2 = await getStats()
    Object.assign(stats, s2)
  } catch (err) {
    console.error(err)
    s.notify('Não deu pra salvar a edição. Tenta de novo?', 'error')
  } finally {
    salvandoEdicao.value = false
  }
}

// ── Máscara de telefone ───────────────────────────────────────
function formatarTelefone(e) {
  const valor = e?.target?.value ?? ''
  formCliente.value.telefone = maskTelefone(valor)
}

// ── Calculadora ──────────────────────────────────────────
const rawCalcInput = ref('')
const taxasMaquineta = ref({ debito: 0, credito_avista: 0 })

const taxaStr = (t) => String(t || 0).replace('.', ',') + '%'

async function carregarCalculadora() {
  taxasMaquineta.value = await getTaxas()
}

function parseCalcVal() {
  if (!rawCalcInput.value) return 0
  const clean = rawCalcInput.value.replace(/[^\d,]/g, "").replace(",", ".")
  return parseFloat(clean) || 0
}

function calcBruto(liquido, taxa) {
  if (!taxa) return liquido
  return liquido / (1 - taxa / 100)
}

const resultDebito = computed(() => {
  const v = parseCalcVal()
  return v ? fmt(calcBruto(v, taxasMaquineta.value.debito)) : '0,00'
})

const resultCredito = computed(() => {
  const v = parseCalcVal()
  return v ? fmt(calcBruto(v, taxasMaquineta.value.credito_avista)) : '0,00'
})

function handleCalcInput(e) {
  let v = e.target.value.replace(/\D/g, "")
  if (!v) {
    rawCalcInput.value = ""
    return
  }
  rawCalcInput.value = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 }).format(Number(v) / 100)
  
  // Garante que o cursor permaneça no final após a formatação da máscara
  setTimeout(() => {
    const el = e.target
    const len = el.value.length
    el.setSelectionRange(len, len)
  }, 0)
}

// ── Init ─────────────────────────────────────────────────
// Saldo devedor de cada cliente (mostrado ao deslizar a linha em + Fiado › Clientes).
// Observa o banco: qualquer alteração de saldo reflete na hora, em qualquer fluxo.
const saldoPorCliente = ref({})
let pararSaldos = null
onMounted(() => { pararSaldos = observarSaldosClientes(m => { saldoPorCliente.value = m }) })
onBeforeUnmount(() => { pararSaldos?.() })

// Quando os dados são trocados por sync/snapshot/importação,
// recarrega o que esta tela carrega uma vez só.
watch(() => s.dadosVersao, async () => {
  await carregarDashboard()
  carregarLojas()
})

onMounted(async () => {
  window.addEventListener('pedidos-site:novos', carregarDashboard) // pedido novo/apagado/alterado → atualiza o aviso e o badge
  // Acerta (sem apagar nada) vendas antigas cujo nome de loja ficou desatualizado.
  try {
    const n = await reconciliarNomesLojas()
    if (n) s.syncImediato()
  } catch (err) { console.error('reconciliarNomesLojas', err) }
  await carregarDashboard()
  carregarLojas() // Pré-carrega as lojas em background para navegação instantânea
})
onBeforeUnmount(() => window.removeEventListener('pedidos-site:novos', carregarDashboard))
</script>

<style scoped>
/* ── Layout base ─────────────────────────────────────── */
.tab-caderneta {
  height: 100%; display: flex; flex-direction: column; background: var(--bg);
  /* Contraste reforçado do texto secundário (datas, subtítulos, "sem telefone"
     etc.) — só neste perfil. --muted padrão do app (#8a6a6b em branco) fica
     abaixo do mínimo recomendado pra quem enxerga menos; --brown-mid mantém
     a mesma paleta quente, só que bem mais legível. */
  --muted: var(--brown-mid);
  --text-faint: var(--brown-mid);
}

.cad-btn-texto-grande.ativo { background: var(--gold-bg); border-color: var(--brown); color: var(--brown-dark); }

.cad-tela { display: flex; flex-direction: column; height: 100%; overflow: hidden; }

/* ── Topbar ──────────────────────────────────────────── */
.cad-topbar {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; min-height: 56px;
  background: var(--surface); border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.cad-topbar-title {
  font-size: var(--fs-lg); font-weight: 800; color: var(--text);
  display: flex; flex-direction: column; align-items: center;
}
.cad-topbar-sub { font-size: var(--fs-sm); font-weight: 500; color: var(--muted); }
.cad-btn-icon {
  width: 40px; height: 40px; border: none; background: transparent;
  color: var(--brown); cursor: pointer; display: flex; align-items: center; justify-content: center;
  border-radius: var(--r-s);
}
.cad-btn-icon:active { background: var(--border); }

/* ── Lombada perfurada (assinatura visual da Caderneta) ── */
.cad-spiral {
  display: flex; justify-content: space-evenly; align-items: center;
  padding: 8px 22px 0; background: var(--surface); flex-shrink: 0;
}
.cad-spiral span {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--bg); border: 1.5px solid var(--border2);
  box-shadow: inset 0 1px 2px rgba(95,45,47,.15);
}

/* ── Cabeçalho pessoal do Início ──────────────────────── */
.cad-hdr {
  background: var(--surface); padding: 4px 16px 14px; flex-shrink: 0;
  border-bottom: 1.5px dashed var(--border2); position: relative;
}
.cad-hdr-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cad-hdr-titulo-group { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.cad-hdr-titulo-group .cad-hdr-icon-btn { flex-shrink: 0; }
.cad-hdr-titulo-group > div { min-width: 0; }
.cad-hdr-titulo-group .cad-hdr-titulo { white-space: normal; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
.cad-hdr-titulo-group .cad-hdr-date { font-size: var(--fs-sm); text-transform: none; white-space: normal; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
.cad-hdr-titulo {
  font-size: var(--fs-4xl); font-weight: 800; letter-spacing: -.02em; color: var(--ink);
  margin: 0; display: flex; align-items: center; gap: 8px;
}
.cad-hdr-date { font-size: var(--fs-sm); color: var(--muted); font-weight: 700; margin: 3px 0 0; text-transform: capitalize; }
.cad-hdr-icons { display: flex; gap: 6px; flex-shrink: 0; }
.cad-hdr-icon-btn {
  width: 36px; height: 36px; border-radius: var(--r-sm); border: 1.5px solid var(--border2);
  background: var(--surface); color: var(--brown-mid); display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-md); cursor: pointer; padding: 0;
}
.cad-hdr-icon-btn.ativo { background: var(--gold); color: var(--surface); border-color: var(--gold); }
.cad-hdr-icon-btn .cad-aa { font-weight: 800; font-size: var(--fs-sm); }
/* Botão de sync com o servidor no cabeçalho (mesmas cores do outro perfil) */

/* ── Dashboard body ──────────────────────────────────── */

/* Hero — card ledger dominante: a única info que precisa saltar aos olhos */
.cad-hero {
  background: var(--brown);
  border-radius: var(--r-lg); padding: 18px 18px 0; color: var(--surface); position: relative; overflow: hidden;
  margin-bottom: 14px;
}
.cad-hero::before {
  content: ''; position: absolute; inset: 0;
  background: radial-gradient(circle at 85% -10%, rgba(244,169,189,.25), transparent 55%);
  pointer-events: none;
}
.cad-hero-label {
  font-size: var(--fs-sm); font-weight: 800; letter-spacing: .08em; text-transform: uppercase;
  color: var(--gold-light); display: flex; align-items: center; gap: 6px; position: relative;
}
.cad-hero-val { font: 400 var(--fs-7xl)/1.1 var(--font-display); font-synthesis: none; margin-top: 6px; position: relative; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cad-hero-sub { font-size: var(--fs-sm); color: rgba(255,255,255,.65); margin-top: 2px; font-weight: 600; position: relative; }
.cad-hero-status {
  width: 100%; margin-top: 14px; display: flex; align-items: center; gap: 8px;
  padding: 12px 2px; border: none; background: transparent; cursor: pointer;
  border-top: 1px solid rgba(255,255,255,.14); font-family: var(--font);
  font-size: var(--fs-sm); font-weight: 800; text-align: left; position: relative;
}
.cad-hero-status.vencido { color: var(--red-border); }
.cad-hero-status.ok { color: #a8f0cd; cursor: default; }
.cad-hero-status span { flex: 1; }
.cad-hero-status .chev { font-size: var(--fs-sm); opacity: .7; }

/* CTA — estilo canhoto/ticket, secundário ao hero */
.cad-cta-fiado {
  width: 100%; display: flex; align-items: center; gap: 12px;
  padding: 14px 16px; margin-bottom: 18px; cursor: pointer;
  border-radius: var(--r-md); text-align: left; font-family: var(--font);
  background: var(--gold-bg); border: 1.5px dashed var(--gold); position: relative;
}
.cad-cta-fiado:active { transform: scale(.98); }
.cad-cta-fiado-ico {
  width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
  background: var(--gold); color: var(--surface);
  display: flex; align-items: center; justify-content: center;
}
.cad-cta-fiado-txt { flex: 1; min-width: 0; }
.cad-cta-fiado-tit { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.cad-cta-fiado-sub { font-size: var(--fs-sm); font-weight: 600; color: var(--brown-mid); margin-top: 1px; }
.cad-cta-fiado-seta { color: var(--gold-dark); font-size: var(--fs-sm); flex-shrink: 0; }

/* Títulos de seção */

/* Alerta do dia */

/* Acesso rápido — grid 2×2: com 4 atalhos, fica mais equilibrado que uma
   fileira só (ficaria compacto demais) ou 3+1 sobrando sozinho embaixo. */
/* Badge azul: já tem tudo agendado, só falta entregar — sem urgência de
   ligar pro cliente. Sem essa classe, o vermelho padrão indica que tem
   pedido sem nenhuma data combinada ainda. */

/* ══ Cobrança — QR Pix + QR de contato (tela inicial da Bete) ══════════ */

/* Estado vazio: sem WhatsApp/chave Pix cadastrado ainda */
.cad-cobr-vazio {
  display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center;
  background: var(--gold-bg); border: 1.5px dashed var(--gold); border-radius: var(--r-md);
  padding: 28px 20px; margin-bottom: 14px; color: var(--brown-mid);
}
.cad-cobr-vazio i { font-size: var(--fs-4xl); color: var(--gold-dark); }
.cad-cobr-vazio p { font-size: var(--fs-sm); line-height: 1.5; margin: 0; }
.cad-cobr-vazio strong { color: var(--brown-dark); }

.cad-cobr-painel { display: flex; flex-direction: column; align-items: center; margin-bottom: 14px; }

/* Campo de valor — grande, fácil de tocar, some/reaparece o "limpar" */
.cad-pix-valor-box {
  display: flex; align-items: center; gap: 6px; width: 100%; max-width: 280px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
  padding: 6px 14px; margin-bottom: 16px; 
}
.cad-pix-valor-prefixo { font-size: var(--fs-2xl); font-weight: 800; color: var(--brown-mid); }
.cad-pix-valor-input {
  flex: 1; min-width: 0; border: none; outline: none; background: transparent;
  font-family: var(--mono); font-size: var(--fs-5xl); font-weight: 800; color: var(--brown-dark);
  padding: 8px 0; text-align: left;
}
.cad-pix-valor-limpar {
  width: 26px; height: 26px; border-radius: 50%; border: none; flex-shrink: 0;
  background: var(--bg); color: var(--muted); display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-sm); cursor: pointer;
}
.cad-pix-valor-limpar:active { background: var(--border); }

/* QR — grande e bem visível, é o protagonista da tela */
.cad-pix-qr-wrap {
  width: 100%; max-width: 280px; aspect-ratio: 1 / 1; background: var(--surface);
  border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-md);
  display: flex; align-items: center; justify-content: center; padding: 16px; box-sizing: border-box;
}
.cad-pix-qr { width: 100%; height: 100%; }
.cad-pix-qr :deep(svg) { width: 100%; height: 100%; display: block; }
.cad-pix-qr-erro {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  color: var(--muted); font-size: var(--fs-sm); text-align: center; padding: 20px;
}
.cad-pix-qr-erro i { font-size: var(--fs-3xl); color: var(--red); }

.cad-pix-hint {
  font-size: var(--fs-sm); color: var(--brown-mid); text-align: center; line-height: 1.4;
  margin: 12px 0 0; max-width: 280px;
}

.cad-pix-copiar {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  width: 100%; max-width: 280px; margin-top: 14px; padding: 12px 14px;
  border: 1.5px solid var(--brown); border-radius: var(--r-md); background: var(--surface);
  color: var(--brown); font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
  transition: background var(--t), color var(--t), border-color .15s;
}
.cad-pix-copiar.copiado { background: var(--green); color: var(--surface); border-color: var(--green); }
.cad-pix-copiar:active { transform: scale(.98); }

/* ── Barra inferior da Bete — reúne os atalhos que antes ficavam soltos
   na tela (Fiado, Cobranças, Cardápio, Pedidos, Calculadora), deixando o
   topo livre pro QR de cobrança. Mesmo padrão visual do AppNav do Yves. */

/* Reserva espaço no fim do scroll do dashboard pra barra inferior fixa
   (mesma altura aproximada do AppNav) não tampar o último conteúdo. */

.cad-dash-actions { display: flex; gap: 10px; margin-bottom: 24px; }
.cad-action-btn {
  flex: 1; padding: 14px 12px; border: none; border-radius: var(--r-md);
  font-family: var(--font); font-size: var(--fs-md); font-weight: 800;
  cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
  
}
.cad-action-btn.primary  { background: var(--brown); color: var(--surface); }
.cad-action-btn.secondary { background: var(--surface); color: var(--brown); border: 1px solid var(--border); }
.cad-action-btn:active { opacity: .8; }

.cad-nav-row { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.cad-nav-chip {
  display: flex; align-items: center; gap: 5px;
  padding: 8px 14px; border-radius: var(--r-full); border: 1px solid var(--border);
  background: var(--surface); color: var(--muted);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
}
.cad-nav-chip.ativo { background: var(--brown); color: var(--surface); border-color: var(--brown); }
.cad-nav-chip:active { opacity: .8; }

/* ── Scroll das listas (busca é BuscaChips variante caderneta) ── */
.cad-scroll-list { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 0 0 calc(16px + env(safe-area-inset-bottom)); }

/* ── List items ──────────────────────────────────────── */
.cad-list-info { flex: 1; min-width: 0; }
.cad-list-nome { font-size: var(--fs-xl); font-weight: 700; }
.cad-list-sub  { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; }


/* ── Lançar ──────────────────────────────────────────── */
.cad-lancar-body {
  flex: 1; overflow-y: auto; padding: 14px 14px 130px;
  display: flex; flex-direction: column; gap: 18px;
}
.cad-lancar-body {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.cad-lancar-body::-webkit-scrollbar {
  display: none;
}
.cad-date-tags { display: flex; align-items: center; gap: 4px; margin-top: 2px; }
.cad-tag-label { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); text-transform: uppercase; }
.cad-tag-date {
  background: var(--gold-bg); color: var(--gold);
  border: 1px solid rgba(212,100,132,.3); min-height: 32px; padding: 0 10px;
  border-radius: var(--r-s); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
  display: inline-flex; align-items: center;
}
.cad-cliente-card {
  display: flex; align-items: center; gap: 14px;
  background: var(--cream); border: 1px solid var(--border);
  border-radius: var(--r-md); padding: 14px;
}
.cad-avatar {
  width: 48px; height: 48px; border-radius: 50%;
  background: var(--brown); color: var(--surface);
  font-size: var(--fs-2xl); font-weight: 800;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.cad-cliente-info { flex: 1; min-width: 0; }
.cad-cliente-nome { font-size: var(--fs-xl); font-weight: 800; }
.cad-cliente-loja { font-size: var(--fs-sm); color: var(--muted); margin-top: 3px; display: flex; align-items: center; gap: 4px; }

.cad-section-label { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); margin-bottom: 8px; }
.cad-section-label--required { display: flex; align-items: center; gap: 6px; }
.cad-required-badge {
  font-size: var(--fs-sm); font-weight: 700; text-transform: uppercase; letter-spacing: .04em;
  background: rgba(212,100,132,.15); color: var(--gold-dark);
  padding: 2px 6px; border-radius: var(--r-full);
}

.cad-produtos-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cad-produto-card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-md); padding: 16px 12px 12px;
  display: flex; flex-direction: column; align-items: center; gap: 5px;
   transition: border-color var(--t), background var(--t);
}
.cad-produto-card.ativo { border-color: var(--brown-light); background: var(--cream); }
.cad-prod-emoji { font-size: var(--fs-7xl); line-height: 1; }
.cad-prod-nome  { font-size: var(--fs-sm); font-weight: 700; text-align: center; }
.cad-prod-preco { font-size: var(--fs-sm); color: var(--muted); font-family: var(--mono); }

/* Lista vertical de produtos — uma linha por item, fácil de rolar/ler no celular
   (mesma lógica de leitura do cardápio interativo, sem depender de 2 colunas) */
.cad-prod-busca {
  width: 100%; padding: 11px 14px; margin-bottom: 10px; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: var(--r-full);
  font-size: var(--fs-md); background: var(--surface); outline: none; font-family: var(--font); color: var(--text);
}
.cad-prod-categoria { margin-bottom: 16px; }
.cad-prod-categoria-titulo {
  font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .5px;
  color: var(--gold-dark); margin: 0 0 8px 2px;
}
.cad-prod-lista { display: flex; flex-direction: column; gap: 8px; }
.cad-prod-linha {
  display: flex; align-items: center; gap: 12px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
  padding: 10px 12px;  transition: border-color var(--t), background var(--t);
}
.cad-prod-linha.ativo { border-color: var(--brown-light); background: var(--cream); }
.cad-prod-linha-avatar {
  width: 46px; height: 46px; flex-shrink: 0; border-radius: 50%;
  background: var(--bg); border: 1px solid var(--border); overflow: hidden;
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-4xl);
}
.cad-prod-linha-avatar img { width: 100%; height: 100%; object-fit: cover; }
.cad-prod-linha-info { flex: 1; min-width: 0; }
.cad-prod-linha-nome { font-size: var(--fs-lg); font-weight: 700; color: var(--text); }
.cad-prod-linha-preco { font-size: var(--fs-sm); color: var(--muted); font-family: var(--mono); margin-top: 2px; }
.cad-prod-linha-subtotal { color: var(--green); font-weight: 700; }
.cad-nv-produto-nome { display: -webkit-box; min-height: 2.5em; line-height: 1.25; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: break-word; }
.cad-nv-produto-lista { gap: 6px; }
.cad-nv-produto-linha { gap: 10px; padding: 10px 12px; min-height: 60px; }
.cad-nv-produto-linha .cad-prod-linha-avatar { width: 40px; height: 40px; font-size: var(--fs-3xl); }
.cad-nv-produto-info { display: flex; flex-direction: column; justify-content: center; gap: 2px; }
.cad-nv-produto-info .cad-prod-linha-preco { margin-top: 0; line-height: 1.3; }
.cad-nv-sugestao { margin: 0 0 8px; font-size: var(--fs-xs); color: var(--brown); opacity: .85; display: flex; align-items: center; gap: 6px; }
.cad-chip-row { display: flex; justify-content: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }

/* Cabeçalho da seção "O que ela levou?" com atalho pra gerenciar produtos */
.section-label-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.section-label-row .section-label { margin-bottom: 0; }
.cad-btn-gerenciar-prod {
  display: flex; align-items: center; gap: 5px; border: none; background: transparent;
  color: var(--brown-mid); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700;
  cursor: pointer; padding: 4px 8px; border-radius: var(--r-sm);
}
.cad-btn-gerenciar-prod:active { background: var(--cream); }

/* Modo "lançar só o valor" — pra quando o produto não está na lista */
.cad-valor-simples { display: flex; flex-direction: column; gap: 10px; }
.cad-valor-input-wrap {
  display: flex; align-items: baseline; justify-content: center; gap: 8px;
  background: var(--surface); border: 2px solid var(--border2); border-radius: var(--r-lg);
  padding: 14px 18px; 
}
.cad-valor-prefixo { font-size: var(--fs-2xl); font-weight: 800; color: var(--muted); }
.cad-valor-input {
  border: none; background: transparent; outline: none; text-align: center;
  font-family: var(--mono); font-size: var(--fs-6xl); font-weight: 800; color: var(--brown); flex: 1; min-width: 0;
}
.cad-nota-input {
  padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--r-sm);
  font-size: var(--fs-md); color: var(--text); background: var(--surface); outline: none; font-family: var(--font);
}
.cad-link-detalhar {
  align-self: center; display: flex; align-items: center; gap: 6px;
  border: none; background: transparent; color: var(--brown-mid);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer; padding: 6px 10px;
}
.cad-link-detalhar:active { opacity: .7; }

.cad-valor-input-wrap:focus-within { border-color: var(--brown-light); }
.cad-valor-input-wrap--sm { padding: 10px 14px; border-radius: var(--r-md); }
.cad-valor-input--sm { font-size: var(--fs-4xl); }
/* Receber pagamento */
.cad-receber-campo { margin-bottom: 8px; }
.cad-receber-campo .cad-valor-input-wrap { box-shadow: none; transition: border-color var(--t); }
.cad-receber-campo .cad-valor-input-wrap:focus-within { border-color: var(--brown-light); }
.cad-receber-atalhos { display: flex; gap: 6px; margin-top: 4px; }
.cad-receber-feedback { min-height: 38px; margin-bottom: 8px; font-size: var(--fs-sm); }
.cad-receber-feedback .cad-quitar-resumo,
.cad-receber-feedback .cad-quitar-aviso { margin-top: 0; padding: 6px 2px 0; }
.cad-receber-ok { display: flex; align-items: center; gap: 7px; padding: 6px 2px 0; font-weight: 700; color: var(--green); }
.cad-btn-fechar:disabled { opacity: .4; }
.cad-chip-row--inicio { justify-content: flex-start; margin-bottom: 0; }
.cad-form-group > .cad-nv-data { margin-top: 2px; }
.cad-receber-ok--bloco { padding: 12px 14px; margin-bottom: 14px; border-radius: var(--r-sm); background: var(--green-bg); font-size: var(--fs-sm); }

/* Campo de data clicável */
.cad-date-field {
  display: flex; align-items: center; gap: 8px; position: relative;
  padding: 12px 14px; border-radius: var(--r-sm); cursor: pointer;
  border: 1px solid var(--border); font-size: var(--fs-md); font-weight: 700;
  transition: border-color var(--t), background var(--t);
}
.cad-date-field--filled { background: var(--cream); border-color: var(--brown-light); color: var(--brown); }
.cad-date-field--empty  { background: var(--surface); color: var(--muted); }
.cad-date-field:active  { opacity: .8; }
.cad-venc-aviso {
  font-size: var(--fs-sm); color: var(--orange); font-weight: 700;
  margin-top: 6px; padding: 6px 10px;
  background: var(--orange-bg); border-radius: var(--r-sm);
}

.cad-footer-fixo {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: var(--bg); border-top: 1px solid var(--border);
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  display: flex; align-items: center; gap: 12px; z-index: 50;
  box-shadow: 0 -4px 20px rgba(95,45,47,.08);
}
.cad-footer-total { flex: 1; }
.cad-footer-label { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.cad-footer-val   { font-size: var(--fs-5xl); font-weight: 800; color: var(--brown); font-family: var(--mono); line-height: 1.1; }
.cad-btn-salvar {
  padding: 14px 24px; border-radius: var(--r-md); border: none;
  background: var(--green); color: var(--surface); font-family: var(--font);
  font-size: var(--fs-lg); font-weight: 800; cursor: pointer;
  display: flex; align-items: center; gap: 8px; flex-shrink: 0;
}
.cad-btn-salvar:active   { opacity: .85; }
.cad-btn-salvar:disabled { opacity: .4; cursor: default; }

/* ── Resumo ──────────────────────────────────────────── */

/* Topo do resumo */
.cad-resumo-topbar {
  display: flex; flex-direction: column; gap: 9px;
  padding: 10px 14px 12px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.cad-resumo-titlebar {
  display: flex; align-items: center; gap: 10px;
  min-height: 34px;
}
.cad-resumo-titulo {
  font-size: var(--fs-lg); font-weight: 800;
  color: var(--brown-dark); display: flex; align-items: center; gap: 7px;
}
.cad-resumo-titulo svg { color: var(--brown-mid); flex-shrink: 0; }
.cad-resumo-filter-row {
  display: flex; align-items: center; gap: 8px;
  width: 100%; min-width: 0;
}
.cad-resumo-search {
  flex: 1 1 auto; min-width: 0;
  display: flex; align-items: center; gap: 6px;
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-full); padding: 0 10px; height: 34px;
}
.cad-resumo-search-input {
  flex: 1; background: transparent; border: none; outline: none;
  font-size: var(--fs-sm); font-family: var(--font); color: var(--text);
}
.cad-resumo-search-input::placeholder { color: var(--muted); }
.cad-resumo-clear {
  background: none; border: none; cursor: pointer; padding: 0;
  color: var(--muted); display: flex; align-items: center;
}
.cad-resumo-seg-control {
  flex-shrink: 0;
  display: flex; gap: 6px; margin-top: 10px;
}
.cad-resumo-seg-btn {
  flex: 1; display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 7px 6px 8px; border-radius: var(--r-lg);
  border: 1px solid var(--border); background: var(--surface);
  cursor: pointer; transition: all .18s; font-family: var(--font);
}
.cad-resumo-seg-label {
  font-size: var(--fs-sm); font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: var(--muted);
}
.cad-resumo-seg-val {
  font-size: var(--fs-md); font-weight: 800; color: var(--brown); font-family: var(--mono);
}
.cad-resumo-seg-val--red { color: var(--red); }
.cad-resumo-seg-btn.active {
  background: var(--brown-dark); border-color: var(--brown-dark);
  box-shadow: 0 1px 4px rgba(95,45,47,.25);
}
.cad-resumo-seg-btn.active .cad-resumo-seg-label { color: var(--cream); opacity: .8; }
.cad-resumo-seg-btn.active .cad-resumo-seg-val { color: var(--cream); }
.cad-resumo-seg-btn.active .cad-resumo-seg-val--red { color: var(--red-border); }

/* (legado) Seção "Sem vencimento" — card único (mesma linguagem visual do
   cad-cli-card/cad-grupo-loja usados no restante desta tela) */
.cad-secao {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-md); overflow: hidden; margin: 0 0 12px;
}
.cad-secao-header {
  display: flex; align-items: center; gap: 6px;
  padding: 10px 14px; border-bottom: 1px solid var(--border); background: var(--cream);
}
.cad-secao-ico { font-size: var(--fs-sm); }
.cad-secao-titulo { flex: 1; font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
.cad-secao-badge {
  font-size: var(--fs-sm); font-weight: 800; background: var(--border2); color: var(--muted);
  padding: 2px 8px; border-radius: var(--r-full);
}

.cad-agend-row {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px;
  padding: 10px 14px; border-bottom: 1px solid var(--border);
}
.cad-agend-row:last-child { border-bottom: none; }
.cad-agend-row--gray   { background: var(--cream); }

.cad-agend-avatar {
  width: 36px; height: 36px; border-radius: 50%; flex-shrink: 0;
  background: var(--cream-deep); color: var(--brown-mid); font-size: var(--fs-sm); font-weight: 800;
  display: flex; align-items: center; justify-content: center; border: 1.5px solid var(--border2);
}
.cad-agend-avatar--gray { background: var(--border); color: var(--muted); }

.cad-agend-info { flex: 1 1 140px; min-width: 0; }
.cad-agend-nome  { font-size: var(--fs-sm); font-weight: 800; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.cad-agend-loja  { font-size: var(--fs-sm); color: var(--muted); }
.cad-agend-itens {
  font-size: var(--fs-sm);
  color: var(--muted);
  overflow-wrap: break-word;
  word-break: normal;
  hyphens: none;
  white-space: pre-line;
  line-height: 1.35;
}
.cad-agend-dir   { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex: 0 1 auto; margin-left: auto; max-width: 100%; }
.cad-agend-val   { font-size: var(--fs-md); font-weight: 800; font-family: var(--mono); color: var(--brown); }
.cad-agend-data  { font-size: var(--fs-sm); color: var(--muted); font-weight: 700; }
.cad-btn-agendar {
  display: flex; align-items: center; gap: 4px; white-space: nowrap;
  padding: 5px 10px; border: 1.5px solid var(--border2); border-radius: var(--r-full);
  background: var(--surface); color: var(--muted);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
}
.cad-btn-agendar:active { background: var(--border); }

.cad-separador {
  display: flex; align-items: center; gap: 10px;
  font-size: var(--fs-sm); font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em;
}
.cad-separador::before, .cad-separador::after {
  content: ''; flex: 1; height: 1px; background: var(--border);
}

/* Grupos */
.cad-grupo-loja { display: flex; flex-direction: column; gap: 6px; }
.cad-loja-header {
  display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 8px 12px; min-height: 48px;
  background: var(--surface); border-radius: var(--r-sm); border-left: 3px solid var(--brown);
   cursor: pointer; user-select: none; z-index: 2;
}
.cad-loja-header:active { opacity: .8; }
.cad-loja-ico     { color: var(--brown); flex-shrink: 0; }
.cad-loja-nome    { font-size: var(--fs-sm); font-weight: 800; flex: 1 1 140px; min-width: 0; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.cad-loja-local   { display: block; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.cad-loja-total   { font-size: var(--fs-sm); font-weight: 800; color: var(--brown); font-family: var(--mono); white-space: nowrap; }
.cad-loja-chevron { color: var(--brown-light); flex-shrink: 0; transition: transform .22s cubic-bezier(.4,0,.2,1); margin-left: 4px; }
.cad-loja-header.colapsado .cad-loja-chevron { transform: rotate(-90deg); }
.cad-grupo-clientes {
  display: flex; flex-direction: column; gap: 4px;
  overflow: hidden; transition: max-height .28s cubic-bezier(.4,0,.2,1), opacity .22s ease;
  max-height: 9999px; opacity: 1;
  /* folga interna (compensada pela margem negativa) pra o overflow:hidden da
     animação de recolher não cortar a sombra e a borda de baixo dos cards */
  padding: 2px 4px 10px; margin: 0 -4px;
}
.cad-grupo-clientes--indent { margin-left: 10px; padding-left: 8px; }
.cad-grupo-clientes.colapsado { max-height: 0 !important; opacity: 0; padding-top: 0; padding-bottom: 0; }
.cad-cli-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden;  }
.cad-cli-card.atrasado { border-color: var(--red-border); background: var(--red-bg); }
.cad-cli-header { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 10px 12px; min-height: 60px; cursor: pointer; user-select: none; }
.cad-cli-header:active { background: var(--cream); }
.cad-cli-avatar {
  width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0;
  background: var(--cream-deep); color: var(--brown-mid); font-size: var(--fs-sm); font-weight: 800;
  display: flex; align-items: center; justify-content: center; border: 1.5px solid var(--border2);
}
.cad-cli-avatar.atrasado { background: var(--red-bg); color: var(--red); border-color: var(--red-border); }
.cad-tag-vencido {
  display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: var(--r-full);
  background: var(--red); color: var(--surface); font-size: var(--fs-sm); font-weight: 800;
  text-transform: uppercase; letter-spacing: .03em; vertical-align: middle;
}
.cad-cli-info  { flex: 1 1 120px; min-width: 0; }
.cad-cli-nome  { font-size: var(--fs-lg); font-weight: 800; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; line-height: 1.25; }
.cad-cli-tel   { font-size: var(--fs-sm); color: var(--muted); margin-top: 1px; white-space: normal; overflow-wrap: break-word; }
.cad-cli-total { font-size: var(--fs-lg); font-weight: 800; font-family: var(--mono); white-space: nowrap; flex-shrink: 0; }
.cad-cli-total--red { color: var(--red); }
.cad-cli-total--ok  { color: var(--green); }
.cad-cli-chevron { color: var(--brown-light); flex-shrink: 0; transition: transform .22s; }
.cad-cli-header.colapsado .cad-cli-chevron { transform: rotate(-90deg); }
.cad-cli-btns {
  display: flex; gap: 8px; align-items: center; justify-content: center; padding: 0 12px 10px 12px; flex-wrap: wrap;
}
.cad-btn-venda, .cad-btn-quitar {
  min-height: 40px; padding: 0 12px; border-radius: var(--r-full); border: none;
  color: var(--surface); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
  font-family: var(--font); display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;
  flex: 1 1 auto; min-width: 84px;
}
.cad-btn-venda  { background: var(--green); }
.cad-btn-quitar { background: var(--brown); }
.cad-btn-venda:active, .cad-btn-quitar:active { opacity: .8; }
.cad-btn-zap {
  min-height: 40px; padding: 0 12px; border-radius: var(--r-full); border: none;
  background: var(--whatsapp); color: var(--surface);
  font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
  font-family: var(--font); display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;
  flex: 1 1 auto; min-width: 84px;
}
.cad-btn-zap:active { opacity: .85; }
.cad-btn-pix {
  min-height: 40px; padding: 0 12px; border-radius: var(--r-full); border: none;
  background: #32BCAD; color: var(--surface);
  font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
  font-family: var(--font); display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap;
  flex: 1 1 auto; min-width: 84px;
}
.cad-btn-pix:active { opacity: .85; }

.cad-compras-lista { border-top: 1.5px dashed var(--border2); overflow: hidden; transition: max-height .28s cubic-bezier(.4,0,.2,1), opacity .22s ease; max-height: 9999px; opacity: 1; }
.cad-compras-lista.colapsado { max-height: 0 !important; opacity: 0; border-top-color: transparent; }
/* Item de compra dentro do card do cliente: já está aninhado em um card
   com sombra, então o "cartão" do swipe fica mais leve aqui (sem sombra,
   borda mais sutil e cantos menores) e ganha respiro em relação à linha
   pontilhada logo acima, pra não parecer grudado. */
.cad-compras-lista .cad-compra-swipe {
  margin: 10px 12px 8px;
  border-radius: var(--r-sm);
  border-color: var(--border);
  box-shadow: none;
}
.cad-compras-lista .cad-compra-swipe:last-child { margin-bottom: 12px; }
.cad-compra-row { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; padding: 8px 12px; gap: 6px 10px; border-bottom: 1px dashed var(--border); min-height: 52px; }
.cad-compra-row:last-child { border-bottom: none; }
.cad-compra-row.atrasada   { background: var(--red-bg); }
.cad-compra-esq { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.cad-compra-data { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.cad-compra-itens {
  font-size: var(--fs-sm);
  font-weight: 600;
  color: var(--text);
  white-space: pre-line;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}
.cad-compra-pgto { margin-top: 3px; display: flex; flex-direction: column; gap: 3px; max-width: 220px; }
.cad-compra-pgto-linha { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.cad-compra-pgto-recebido {
  font-size: var(--fs-sm); font-weight: 800; color: var(--green);
  white-space: nowrap; display: inline-flex; align-items: center; gap: 3px;
}
.cad-compra-pgto-recebido i { font-size: var(--fs-sm); }
.cad-compra-pgto-falta { font-size: var(--fs-sm); font-weight: 700; color: var(--orange); white-space: nowrap; }
.cad-compra-pgto-bar { height: 4px; border-radius: var(--r-full); background: var(--border); overflow: hidden; }
.cad-compra-pgto-bar-fill { height: 100%; border-radius: var(--r-full); background: var(--green); transition: width .25s ease; }
.cad-compra-dir { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex: 0 1 auto; margin-left: auto; max-width: 100%; }
.cad-compra-valor { font-size: var(--fs-md); font-weight: 800; font-family: var(--mono); white-space: nowrap; }
.cad-compra-valor--red { color: var(--red); }
.cad-compra-meta  { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
.cad-compra-status { font-size: var(--fs-sm); color: var(--orange); font-weight: 800; text-transform: uppercase; white-space: nowrap; }
.cad-compra-status.pago { color: var(--green); }
.cad-compra-vence { font-size: var(--fs-sm); color: var(--muted); white-space: nowrap; }
.cad-compra-vence--red  { color: var(--red); font-weight: 700; }
.cad-compra-vence--gray { color: var(--muted); }

/* ── Config ──────────────────────────────────────────── */
.cad-prod-edit-row {
  display: grid; grid-template-columns: 44px 1fr 74px 44px;
  align-items: center; gap: 6px; margin-bottom: 8px; box-sizing: border-box;
}
.cad-input-emoji {
  width: 44px; height: 44px; text-align: center; font-size: var(--fs-3xl);
  border: 1px solid var(--border); border-radius: var(--r-sm);
  padding: 4px; background: var(--surface); box-sizing: border-box; flex-shrink: 0;
}

.kpi-card.alerta-red { border-color: var(--red-dim); background: var(--red-bg); }

/* ── Checkout de Lançamento ── */
.cad-footer-lancar {
  position: fixed; bottom: 0; left: 0; right: 0;
  background: var(--surface); border-top: 1px solid var(--border);
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  display: flex; align-items: center; gap: 12px; z-index: 110;
  max-width: 430px; margin: 0 auto;
  box-shadow: 0 -8px 24px rgba(95,45,47,.12);
}

.cad-btn-salvar {
  flex: 1; height: 52px; background: var(--green); color: var(--surface);
  border-radius: var(--r-md); font-weight: 800; font-size: var(--fs-xl);
  display: flex; align-items: center; justify-content: center; gap: 8px; border: none;
}

.cad-summary-card {
  background: var(--cream);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  padding: 12px 14px;
  margin-bottom: 18px;
}
.cad-summary-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}
.cad-summary-row:last-child { margin-bottom: 0; }
.cad-summary-details {
  margin: 0;
  white-space: pre-line;
  text-align: left;
  font-size: var(--fs-lg);
  color: var(--brown-dark);
  line-height: 1.4;
}

.cad-input-nome  { min-width: 0; width: 100%; padding: 10px 8px !important; font-size: var(--fs-md) !important; box-sizing: border-box; }
.cad-input-preco { min-width: 0; width: 100%; padding: 10px 6px !important; font-size: var(--fs-md) !important; text-align: right; box-sizing: border-box; }
.ajustes-nav-wrap { display: flex; overflow-x: auto; gap: 2px; padding: 0 16px; scrollbar-width: none; }
.ajustes-nav-wrap::-webkit-scrollbar { display: none; }
.cad-taxas-row { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
.cad-taxa-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 14px; background: var(--cream); border: 1px solid var(--border);
  border-radius: var(--r-sm); min-height: 52px;
}
.cad-taxa-label { font-size: var(--fs-md); font-weight: 700; color: var(--text); display: flex; align-items: center; gap: 6px; }
.cad-taxa-input-wrap { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.cad-taxa-input-wrap .input { width: 80px; margin-bottom: 0; }
.cad-taxa-unit { font-size: var(--fs-md); font-weight: 700; color: var(--brown); }
.ajustes-content { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 16px 16px 100px; display: flex; flex-direction: column; gap: 16px; }
.ajustes-content .sheet-card { flex-shrink: 0; }

/* ── Modais ───────────────────────────────────────────── */
.cad-modal-overlay, .cad-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,.5); z-index: var(--z-modal);
  display: flex; align-items: flex-end; justify-content: center;
}
.cad-modal-sheet {
  background: var(--surface); border-radius: var(--r-xl) var(--r-xl) 0 0;
  padding: 0 20px calc(20px + env(safe-area-inset-bottom));
  width: 100%; max-width: 430px; max-height: 80vh; overflow-y: auto;
  -webkit-overflow-scrolling: touch; scroll-behavior: smooth;
  display: flex;
  flex-direction: column;
}
.cad-dialog { background: var(--surface); border-radius: var(--r-lg); padding: 20px; width: 100%; max-width: 430px; }
.cad-overlay .cad-dialog { margin: 20px; max-height: unset; align-self: center; }
.cad-modal-sheet--tall {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}
/* Variante "topo" — usada em Loja, Cliente e Calculadora: a folha nasce
   colada no topo da tela (em vez de bottom sheet) pra não ficar embaixo
   do teclado do celular quando ele abre. */
.cad-modal-overlay--top {
  align-items: flex-start;
  padding-top: env(safe-area-inset-top);
}
.cad-modal-overlay--top .cad-modal-sheet {
  border-radius: 0 0 var(--r-xl) var(--r-xl);
  padding-bottom: 20px;
}
.cad-modal-overlay--top .cad-modal-header {
  border-radius: 0;
}
.cad-modal-header {
  display: flex; align-items: center; justify-content: space-between;
  margin: 0 -20px 12px; padding: 12px 20px 10px;
  position: sticky; top: -1px; z-index: 10; background: var(--surface);
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  border-bottom: 1px solid var(--border);
}
.cad-modal-titulo { font-size: var(--fs-xl); font-weight: 800; }
.cad-btn-fechar { width: 32px; height: 32px; border: none; background: var(--border); border-radius: 50%; font-size: var(--fs-md); cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--muted); }
.cad-form-group { display: flex; flex-direction: column; gap: 5px; margin-bottom: 14px; }
.cad-form-label { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cad-form-input { padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--r-sm); font-size: var(--fs-xl); color: var(--text); background: var(--surface); outline: none; font-family: var(--font); }
.cad-form-input:focus { border-color: var(--brown-light); }
.cad-form-input--erro, .cad-form-input--erro:focus { border-color: var(--red); }
.cad-form-aviso {
  display: flex; gap: 8px; align-items: flex-start; margin-top: 6px;
  padding: 9px 11px; border-radius: var(--r-sm); font-size: var(--fs-sm); line-height: 1.45;
  background: rgba(60, 120, 200, .10); color: var(--text);
}
.cad-form-aviso i { margin-top: 2px; color: #2b6cb0; }
.cad-form-aviso--erro { background: rgba(192, 57, 43, .10); }
.cad-form-aviso--erro i { color: var(--red); }
.cad-btn-primary { width: 100%; padding: 14px; border: none; border-radius: var(--r-md); background: var(--brown); color: var(--surface); font-family: var(--font); font-size: var(--fs-lg); font-weight: 800; cursor: pointer; margin-top: 4px; }
.cad-btn-primary:disabled { opacity: .5; cursor: default; }
.cad-dialog-title { font-size: var(--fs-xl); font-weight: 800; margin-bottom: 6px; }
.cad-dialog-sub   { font-size: var(--fs-sm); color: var(--muted); margin-bottom: 16px; line-height: 1.5; }
.cad-dialog-btns  { display: flex; gap: 10px; }
/* Quitar / receber parte */
.cad-quitar-modos { display: flex; gap: 6px; background: var(--bg); padding: 4px; border-radius: var(--r-md); margin-bottom: 14px; }
.cad-quitar-modo { flex: 1; border: 0; background: transparent; padding: 9px 6px; border-radius: var(--r-s); font-size: var(--fs-sm); font-weight: 800; color: var(--muted); cursor: pointer; }
.cad-quitar-modo.ativo { background: var(--brown); color: var(--surface); }
.cad-quitar-resumo { display: flex; justify-content: space-between; align-items: center; font-size: var(--fs-sm); color: var(--muted); padding: 8px 2px 0; }
.cad-quitar-resumo strong { color: var(--brown); font-size: var(--fs-lg); }
.cad-quitar-aviso { font-size: var(--fs-sm); color: var(--red); margin-top: 8px; line-height: 1.4; }
.cad-quitar-nota { font-size: var(--fs-sm); color: var(--muted); margin-top: 8px; line-height: 1.45; }

.cad-btn-cancel   { flex: 1; padding: 12px; border: 1px solid var(--border); border-radius: var(--r-md); background: var(--surface); color: var(--text); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; cursor: pointer; }
.cad-btn-confirm  { flex: 1; padding: 12px; border: none; border-radius: var(--r-md); background: var(--brown); color: var(--surface); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; cursor: pointer; }
.cad-btn-confirm.danger { background: var(--red); }
.cad-btn-confirm:disabled { opacity: .4; cursor: default; }

/* chip.ativo */
:deep(.chip.ativo), .chip.ativo {
  background: var(--brown); color: var(--surface); border-color: var(--brown);
  box-shadow: 0 2px 8px rgba(95,45,47,.2);
}

/* SwipeItem layout — SwipeRow compartilhado: o "cartão" (borda, cantos
   arredondados, sombra, espaçamento entre itens) já vem do padrão do
   componente .swipe-wrap (mesmo usado no Estoque via LinhaLista). Aqui só
   definimos o layout interno do conteúdo (.swipe-front). */
:deep(.swipe-front) {
  position: relative; z-index: 2; background: var(--surface);
  display: flex; align-items: center; gap: 12px;
  padding: 13px 14px; cursor: pointer; min-height: 64px;
}
:deep(.swipe-front:active) { background: var(--cream); }
:deep(.swipe-action-btn) {
  flex: 1; border: none; color: var(--surface); display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 2px;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer; transition: opacity var(--t);
}
:deep(.swipe-action-btn:active) { opacity: .85; }
:deep(.swipe-action-btn.receipt) { background: var(--whatsapp); }
:deep(.swipe-action-btn.receive) { background: var(--green); }
:deep(.swipe-action-btn.edit) { background: var(--brown-light); }
:deep(.swipe-action-btn.del)  { background: var(--red); }

.cad-list-icon {
  width: 42px; height: 42px; border-radius: 50%; background: var(--gold-bg); color: var(--gold);
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-2xl); flex-shrink: 0;
}
.cad-list-icon.pessoa { background: var(--cream-deep); color: var(--brown-mid); }

/* ── Calculadora UI (modal) ──
   Compactada: menos respiro entre os blocos, taxa embutida na mesma linha
   do tipo (em vez de linha própria) e ícones/valores menores — mas o valor
   final continua sendo o maior número da folha, que é o que a Bete
   realmente veio buscar aqui. */
.calc-modal-overlay {
  z-index: 9200; /* acima do FAB (9100) */
}
.calc-modal-sheet {
  padding: 8px 18px calc(16px + env(safe-area-inset-bottom));
  border-radius: var(--r-xl) var(--r-xl) 0 0;
  box-shadow: 0 -8px 32px rgba(95,45,47,.18);
}
.cad-modal-overlay--top .calc-modal-sheet {
  border-radius: 0 0 var(--r-xl) var(--r-xl);
  box-shadow: 0 8px 32px rgba(95,45,47,.18);
}
.calc-modal-header { margin-top: 0; margin-bottom: 10px; }
.calc-modal-subtitle { font-size: var(--fs-sm); color: var(--muted); line-height: 1.45; margin: -4px 0 16px; }

.calc-input-wrap {
  background: linear-gradient(180deg, var(--cream) 0%, var(--surface) 100%);
  border: 2px solid var(--border2);
  border-radius: var(--r-md); padding: 8px 16px 7px;
   display: flex; flex-direction: column; gap: 3px;
  margin-bottom: 10px;
}
.calc-input-label { font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; text-align: center; }
.calc-input-linha { display: flex; align-items: baseline; justify-content: center; gap: 5px; }
.calc-input-prefixo { font-family: var(--mono); font-size: var(--fs-lg); font-weight: 800; color: var(--muted); }
.calc-input-field {
  border: none; background: transparent;
  font-family: var(--mono) !important; font-size: var(--fs-5xl) !important; font-weight: 800;
  color: var(--brown); outline: none; min-height: 38px; text-align: center;
  line-height: 1; max-width: 220px;
}

.calc-results { display: flex; flex-direction: column; gap: 7px; }
.calc-result-card {
  background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-md); padding: 9px 12px;
   display: flex; align-items: center; gap: 10px;
}
.calc-result-card.debito  { border-left: 3px solid var(--blue); }
.calc-result-card.credito { border-left: 3px solid var(--green); }
.calc-result-icon {
  width: 30px; height: 30px; border-radius: var(--r-s);
  display: flex; align-items: center; justify-content: center;
  font-size: var(--fs-sm); flex-shrink: 0;
}
.calc-result-card.debito  .calc-result-icon { background: var(--blue-bg); color: var(--blue); }
.calc-result-card.credito .calc-result-icon { background: var(--green-bg); color: var(--green); }
.calc-result-info  { flex: 1; min-width: 0; }
.calc-result-tipo  { font-size: var(--fs-sm); font-weight: 800; color: var(--brown); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.calc-result-taxa  { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.calc-result-val   { font-family: var(--mono); font-size: var(--fs-2xl); font-weight: 800; white-space: nowrap; margin-left: auto; flex-shrink: 0; }
.calc-result-val.debito  { color: var(--blue); }
.calc-result-val.credito { color: var(--green); }

.calc-clear-btn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  align-self: center; padding: 8px 20px; margin-top: 10px;
  border-radius: var(--r-full); border: 1.5px solid var(--border2);
  background: var(--surface); color: var(--muted);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
  transition: all var(--t);
}
.calc-clear-btn:active { background: var(--cream-deep); transform: scale(0.96); }

/* Entrada/saída suave do modal: fundo esmaece e a folha desliza de cima */
.calc-modal-enter-active .calc-modal-sheet,
.calc-modal-leave-active .calc-modal-sheet {
  transition: transform .32s cubic-bezier(.16,1,.3,1);
}
.calc-modal-enter-from .calc-modal-sheet,
.calc-modal-leave-to .calc-modal-sheet {
  transform: translateY(-100%);
}
.calc-modal-enter-active,
.calc-modal-leave-active {
  transition: background-color .28s ease;
}
.calc-modal-enter-from,
.calc-modal-leave-to {
  background-color: rgba(0,0,0,0) !important;
}
/* Resultado troca de valor com um fade suave em vez de "piscar" */
.calc-fade-enter-active, .calc-fade-leave-active { transition: opacity .16s ease; }
.calc-fade-enter-from, .calc-fade-leave-to { opacity: 0; }


/* ── Modal de edição completa ── */
.cad-modal-sheet--tall { max-height: 92vh; }
.cad-edit-cliente-tag {
  display: flex; align-items: center; gap: 10px;
  background: var(--cream); border-radius: var(--r-sm);
  padding: 10px 12px; margin-bottom: 16px;
}
.cad-edit-avatar {
  width: 36px; height: 36px; border-radius: 50%;
  background: var(--brown); color: var(--surface);
  font-size: var(--fs-sm); font-weight: 800;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}
.cad-edit-nome { font-size: var(--fs-md); font-weight: 800; }
.cad-edit-loja { font-size: var(--fs-sm); color: var(--muted); }
.cad-edit-datetime { display: flex; gap: 8px; }
.cad-edit-datetime .cad-nv-data { padding: 0 12px; gap: 8px; min-width: 0; }
.cad-edit-datetime .cad-nv-data:first-child { flex: 1; }
.cad-edit-datetime .cad-nv-data-txt { font-size: var(--fs-lg); flex-wrap: wrap; gap: 0 6px; }
.cad-edit-datetime .cad-nv-data--hora { flex: 0 0 auto; }
/* Formulário longo: rodapé com total + salvar sempre visível */
.cad-modal-overlay--top .cad-modal-sheet--form { padding-bottom: 0; }
.cad-modal-foot {
  position: sticky; bottom: 0; z-index: 5;
  display: flex; align-items: center; gap: 12px;
  margin: 8px -20px 0; padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  background: var(--surface); border-top: 1px solid var(--border);
}
.cad-modal-foot .cad-btn-salvar { height: 48px; padding: 0 18px; font-size: var(--fs-md); flex: 1; }
.cad-edit-pago {
  display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px;
  padding: 10px 14px; border-radius: var(--r-sm); background: var(--cream); font-size: var(--fs-sm); color: var(--muted);
}
.cad-edit-pago-linha { display: flex; justify-content: space-between; align-items: center; }
.cad-edit-pago-linha strong { font-family: var(--mono); color: var(--brown); }
.cad-edit-pago .cad-quitar-aviso { margin-top: 4px; }
.cad-edit-total {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 14px; background: var(--cream); border-radius: var(--r-sm);
  margin-bottom: 14px;
}
.cad-edit-total-label { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cad-edit-total-val   { font-size: var(--fs-4xl); font-weight: 800; color: var(--brown); font-family: var(--mono); }

/* ── Modal de detalhe do fiado (somente leitura) ── */
.cad-det-itens { margin-bottom: 14px; }
.cad-det-lista {
  border: 1px solid var(--border); border-radius: var(--r-sm);
  overflow: hidden; background: var(--surface);
}
.cad-det-item {
  display: flex; align-items: center; gap: 8px;
  padding: 9px 12px; border-bottom: 1px dashed var(--border);
  font-size: var(--fs-sm);
}
.cad-det-item:last-child { border-bottom: none; }
.cad-det-item-emoji { font-size: var(--fs-lg); flex-shrink: 0; }
.cad-det-item-nome  { flex: 1; min-width: 0; font-weight: 700; color: var(--text); overflow-wrap: break-word; }
.cad-det-item-qtd   { color: var(--muted); font-weight: 700; flex-shrink: 0; }
.cad-det-item-tag   { flex-shrink: 0; white-space: nowrap; padding: 2px 8px; border-radius: var(--r-full); background: var(--cream); border: 1px solid var(--border); color: var(--brown-mid); font-family: var(--mono); font-size: var(--fs-sm); font-weight: 800; }
.cad-det-item-sub   { font-family: var(--mono); font-weight: 800; color: var(--brown); flex-shrink: 0; white-space: nowrap; }
.cad-det-livre {
  font-size: var(--fs-sm); color: var(--text); line-height: 1.5; white-space: pre-line;
  background: var(--cream); border-radius: var(--r-sm); padding: 10px 12px; margin: 0;
}
.cad-det-pagtos { margin-bottom: 14px; }
.cad-det-pagtos-titulo {
  font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase;
  letter-spacing: .04em; display: flex; align-items: center; gap: 6px; margin-bottom: 6px;
}
.cad-det-pagto-row {
  display: flex; justify-content: space-between; align-items: center;
  font-size: var(--fs-sm); color: var(--text); padding: 6px 2px; border-bottom: 1px dashed var(--border);
}
.cad-det-pagto-row:last-child { border-bottom: none; }
.cad-det-pagto-val { font-family: var(--mono); font-weight: 800; color: var(--green); }
.cad-det-pagto-dir { display: flex; align-items: center; gap: 10px; }
.cad-det-pagto-estornar {
  border: 1px solid var(--border); background: transparent; color: var(--muted);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; padding: 4px 8px;
  border-radius: var(--r-full); cursor: pointer; display: inline-flex; align-items: center; gap: 4px;
}
.cad-det-pagto-estornar:active { opacity: .7; }
.cad-det-saldo {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; border-radius: var(--r-sm); margin-bottom: 10px;
  background: var(--red-bg); font-size: var(--fs-sm); font-weight: 700; color: var(--red);
}
.cad-det-saldo--ok { background: var(--green-bg); color: var(--green); }
.cad-det-saldo-val { font-family: var(--mono); font-size: var(--fs-2xl); font-weight: 800; }
.cad-det-venc {
  display: flex; align-items: center; gap: 7px; font-size: var(--fs-sm); color: var(--muted);
  font-weight: 600; padding: 0 2px;
}
.cad-det-venc--red { color: var(--red); font-weight: 800; }

/* ── compra-row como swipe ── */
.compra-atrasada :deep(.swipe-front) { background: var(--red-bg); }

.cad-resumo-lista { flex: 1; overflow-y: auto; padding: 4px 14px 80px; display: flex; flex-direction: column; gap: 14px; }

.cad-input-with-btn { display: flex; gap: 8px; align-items: stretch; }

/* Função da cliente: etiqueta ao lado do nome (listas) e seletor no cadastro */
.cad-funcao-tag {
  display: inline-block; margin-left: 6px; padding: 1px 8px; border-radius: var(--r-full);
  background: var(--cream); color: var(--brown-dark); border: 1px solid var(--border);
  font-size: var(--fs-sm); font-weight: 800; letter-spacing: .02em; vertical-align: middle; white-space: nowrap;
}
.cad-form-label-aux { font-weight: 600; color: var(--muted); }
.cad-funcao-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.cad-funcao-chip {
  padding: 8px 14px; border-radius: var(--r-full); border: 1px solid var(--border);
  background: var(--surface); color: var(--text); font-family: var(--font); font-size: var(--fs-md); font-weight: 700; cursor: pointer;
}
.cad-funcao-chip.ativo { background: var(--brown); border-color: var(--brown); color: var(--surface); }
.cad-funcao-chip--nova { border-style: dashed; color: var(--brown); }
.cad-funcao-chip:active { transform: scale(0.96); }
.cad-btn-agenda {
  width: 48px; border: 1px solid var(--border); border-radius: var(--r-sm);
  background: var(--surface); color: var(--brown); font-size: var(--fs-2xl);
  display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.cad-btn-agenda:active { background: var(--cream); transform: scale(0.95); }

/* ══ NOVA VENDA — tela única simplificada ══ */
.cad-nv-body { gap: 20px; }
.cad-nv-bloco { display: flex; flex-direction: column; gap: 10px; }
/* Filtros do modo completo: barra fixa entre o cabeçalho e a área que rola */
.cad-nv-filtros {
  flex-shrink: 0; display: flex; gap: 8px; overflow-x: auto; padding: 10px 14px;
  background: var(--bg); border-bottom: 1px solid var(--border);
  scrollbar-width: none; -ms-overflow-style: none; -webkit-overflow-scrolling: touch;
}
.cad-nv-filtros::-webkit-scrollbar { display: none; }
.cad-nv-sel-resumo { margin-left: auto; font-size: var(--fs-sm); font-weight: 700; color: var(--green); font-family: var(--mono); }
.cad-nv-label {
  display: flex; align-items: center; gap: 8px;
  font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark);
  letter-spacing: .01em;
}
.cad-nv-num {
  width: 22px; height: 22px; border-radius: 50%; flex-shrink: 0;
  background: var(--brown); color: var(--surface); font-size: var(--fs-xs); font-weight: 800;
  display: inline-flex; align-items: center; justify-content: center;
}
.cad-nv-precos-btn {
  margin-left: auto; display: inline-flex; align-items: center; gap: 6px;
  min-height: 32px; padding: 0 12px; border-radius: var(--r-full);
  background: var(--surface); border: 1px solid var(--border);
  color: var(--brown-mid); font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
}
.cad-nv-precos-btn:active { transform: scale(.96); }

/* Já lançado — linha de consulta + folha com as últimas compras em aberto */
.cad-nv-jalancado {
  display: flex; align-items: center; gap: 10px; width: 100%; text-align: left;
  padding: 10px 14px; border-radius: var(--r-md); cursor: pointer;
  background: var(--cream); border: 1.5px dashed var(--brown-light);
  color: var(--brown-dark); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700;
}
.cad-nv-jalancado:active { opacity: .85; }
.cad-nv-jalancado > i:first-child { color: var(--brown-mid); }
.cad-nv-jalancado > i:last-child { color: var(--brown-mid); font-size: var(--fs-sm); }
.cad-nv-jalancado-txt { flex: 1; min-width: 0; }
.cad-jl-lista { display: flex; flex-direction: column; margin-bottom: 8px; }
.cad-jl-item { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border); }
.cad-jl-info { flex: 1; min-width: 0; }
.cad-jl-data { font-size: var(--fs-md); font-weight: 800; color: var(--text); }
.cad-jl-desc { font-size: var(--fs-sm); color: var(--muted); margin-top: 2px; overflow-wrap: break-word; }
.cad-jl-valor { font-family: var(--mono); font-weight: 800; color: var(--brown); white-space: nowrap; text-align: right; }
.cad-jl-valor small { display: block; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.cad-jl-mais { font-size: var(--fs-sm); color: var(--muted); text-align: center; margin: 4px 0 10px; }


.cad-nv-data {
  position: relative; display: flex; align-items: center; gap: 12px;
  min-height: 56px; padding: 0 16px; cursor: pointer;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
  color: var(--brown-dark); 
}
.cad-nv-data > i:first-child { color: var(--brown-mid); font-size: var(--fs-2xl); width: 20px; text-align: center; }
.cad-nv-data--ok { background: var(--cream); border-color: var(--brown-light); }
.cad-nv-data--ok > i:first-child { color: var(--brown); }
.cad-nv-data-txt { flex: 1; font-size: var(--fs-2xl); font-weight: 800; font-family: var(--mono); display: flex; align-items: baseline; gap: 8px; }
.cad-nv-data-txt small { font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid); }
.cad-nv-data-seta { color: var(--brown-mid); font-size: var(--fs-sm); }
.cad-nv-data-input {
  position: absolute; inset: 0; width: 100%; height: 100%;
  opacity: 0; cursor: pointer; border: 0; padding: 0; margin: 0;
}
.cad-nv-data:active { opacity: .85; }

/* Categorias */
.cad-nv-cats { display: flex; flex-direction: column; gap: 10px; }
.cad-nv-cat {
  display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 14px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
   transition: border-color var(--t), background var(--t);
}
.cad-nv-cat.ativo { border-color: var(--green); background: var(--green-bg); }
.cad-nv-cat-emoji {
  width: 46px; height: 46px; border-radius: var(--r-md); flex-shrink: 0; overflow: hidden;
  background: var(--cream); display: flex; align-items: center; justify-content: center; font-size: var(--fs-5xl);
}
.cad-nv-cat-emoji img { width: 100%; height: 100%; object-fit: cover; }
.cad-nv-cat-nome--produto { font-size: var(--fs-xl); line-height: 1.25; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: break-word; }
.cad-nv-cat.ativo .cad-nv-cat-emoji { background: var(--surface); }
.cad-nv-cat-info { flex: 1; min-width: 0; }
.cad-nv-cat-nome { font-size: var(--fs-2xl); font-weight: 800; color: var(--brown-dark); }
.cad-nv-cat-preco { font-size: var(--fs-sm); color: var(--muted); font-family: var(--mono); margin-top: 2px; }
.cad-nv-cat-subtotal { font-size: var(--fs-md); font-weight: 800; color: var(--green); font-family: var(--mono); margin-top: 1px; }
.cad-nv-cat-defpreco {
  margin-top: 3px; padding: 0; border: 0; background: none; cursor: pointer;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--red);
  display: inline-flex; align-items: center; gap: 5px;
}



/* Perfil da cliente na Nova Venda */
.cad-nv-perfil { margin-bottom: 14px; padding: 10px 12px; border-radius: var(--r-md); border: 1px solid var(--border); background: var(--surface);  border-left-width: 5px; }
.cad-nv-perfil.st-bom { border-left-color: var(--green); background: var(--green-bg); }
.cad-nv-perfil.st-atencao { border-left-color: var(--orange); background: var(--orange-bg); }
.cad-nv-perfil.st-problema { border-left-color: var(--red); background: var(--red-soft); }
.cad-nv-perfil.st-novo { border-left-color: var(--gold-dark); background: var(--cream); }
.cad-nv-perfil-topo { display: flex; align-items: center; gap: 10px; width: 100%; padding: 0; border: 0; background: none; text-align: left; font-family: var(--font); color: inherit; }
button.cad-nv-perfil-topo { cursor: pointer; }
.cad-nv-perfil-badge { flex-shrink: 0; padding: 2px 10px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 800; background: var(--surface); color: var(--brown-dark); }
.cad-nv-perfil.st-bom .cad-nv-perfil-badge { color: var(--green); }
.cad-nv-perfil.st-atencao .cad-nv-perfil-badge { color: var(--orange); }
.cad-nv-perfil.st-problema .cad-nv-perfil-badge { color: var(--red); }
.cad-nv-perfil-resumo { flex: 1; min-width: 0; font-size: var(--fs-sm); font-weight: 700; color: var(--brown-dark); }
.cad-nv-perfil-topo > i { font-size: var(--fs-sm); color: var(--muted); }
.cad-nv-perfil-conselho { margin-top: 5px; font-size: var(--fs-sm); color: var(--brown-mid); line-height: 1.4; }
.cad-nv-perfil-obs { margin-top: 5px; font-size: var(--fs-sm); color: var(--brown-dark); font-style: italic; }
.cad-nv-perfil-obs i { margin-right: 4px; color: var(--gold-dark); font-size: var(--fs-sm); }
.cad-nv-perfil-fatos { margin: 8px 0 0; padding-left: 18px; font-size: var(--fs-sm); color: var(--brown-dark); line-height: 1.5; }
.cad-nv-perfil-alerta { margin-top: 8px; padding: 8px 10px; border-radius: var(--r-sm); background: var(--red); color: var(--surface); font-size: var(--fs-sm); font-weight: 700; line-height: 1.35; }
.cad-nv-perfil-alerta i { margin-right: 6px; }

/* Cartão de categoria (modo resumido): padrão + variantes + rodapé num bloco só */
.cad-nv-card {
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
   padding: 12px 12px 8px 14px; transition: border-color var(--t), background var(--t);
}
.cad-nv-card.ativo { border-color: var(--green); background: var(--green-bg); }
.cad-nv-card.ativo .cad-nv-cat-emoji { background: var(--surface); }
.cad-nv-card-main { display: flex; align-items: center; gap: 12px; }
.cad-nv-cat-sub-inline { color: var(--green); font-weight: 800; }
.cad-nv-var {
  display: flex; align-items: center; gap: 10px; margin: 8px 0 0 58px; padding-top: 8px;
  border-top: 1px dashed var(--border);
}
.cad-nv-var-info { flex: 1; min-width: 0; }
.cad-nv-var-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); line-height: 1.25; overflow-wrap: break-word; }
.cad-nv-var-preco { font-size: var(--fs-sm); color: var(--muted); font-family: var(--mono); margin-top: 1px; }
.cad-nv-var-preco b { color: var(--green); font-weight: 800; }
.cad-nv-card-rodape { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 4px 0 0 58px; }
.cad-nv-card-rodape .cad-nv-outro-btn { margin: 0; padding: 6px 0; font-size: var(--fs-sm); color: var(--muted); }
.cad-nv-card-total { font-size: var(--fs-sm); font-weight: 800; color: var(--green); font-family: var(--mono); }
.cad-nv-card .cad-nv-outro-painel { margin-top: 6px; }

/* Outros valores (mesma categoria, outro preço) */
.cad-nv-cat--extra { margin-left: 22px; padding: 10px 10px 10px 14px; border-style: dashed; }
.cad-nv-cat--extra .cad-nv-cat-nome { font-size: var(--fs-lg); }
.cad-nv-outro-btn {
  align-self: flex-start; margin: -4px 0 0 4px; padding: 6px 10px; border: 0; background: none; cursor: pointer;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown-mid);
  display: inline-flex; align-items: center; gap: 6px;
}
.cad-nv-outro-btn:active { opacity: .6; }
.cad-nv-outro-painel {
  margin: -2px 0 4px 22px; padding: 12px; background: var(--cream);
  border: 1px solid var(--border); border-radius: var(--r-md);
  display: flex; flex-direction: column; gap: 8px;
}
.cad-nv-outro-sub { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cad-nv-outro-linha { display: flex; gap: 10px; align-items: center; }
.cad-nv-outro-linha .cad-nv-preco-campo { width: 140px; background: var(--surface); }
.cad-nv-outro-add { flex: 1; margin: 0; }
.cad-nv-outro-select {
  flex: 1; min-width: 0; height: 46px; padding: 0 10px; border: 1px solid var(--border); border-radius: var(--r-sm);
  background: var(--surface); font-family: var(--font); font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark);
}
/* CampoTexto da descrição: sem a margem do .fg (o painel já tem gap) */
.cad-outro-desc { margin-bottom: 0; }
.cad-nv-outro-guardar { display: flex; align-items: center; gap: 8px; font-size: var(--fs-sm); color: var(--brown-mid); }

/* Modal de preços */
.cad-nv-preco-bloco { border-bottom: 1px solid var(--border); padding-bottom: 8px; margin-bottom: 4px; }
.cad-nv-preco-bloco .cad-nv-preco-linha { border-bottom: 0; padding-bottom: 4px; }
.cad-nv-extras-linha { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 0 4px 40px; }
.cad-nv-extras-rot { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cad-nv-extra-chip i { font-size: var(--fs-sm); margin-left: 4px; opacity: .7; }
.cad-nv-extra-novo input {
  width: 84px; height: 34px; padding: 0 10px; border: 1.5px dashed var(--border); border-radius: var(--r-full);
  background: transparent; font-family: var(--mono); font-size: var(--fs-md); font-weight: 800; color: var(--brown-dark); text-align: center; outline: none;
}
.cad-nv-extra-novo input:focus { border-style: solid; border-color: var(--brown); }
.cad-nv-precos-dica { font-size: var(--fs-sm); color: var(--muted); margin: -4px 0 12px; line-height: 1.4; }
.cad-nv-preco-linha {
  display: flex; align-items: center; gap: 10px; padding: 8px 0;
  border-bottom: 1px solid var(--border);
}
.cad-nv-preco-linha:last-of-type { margin-bottom: 14px; }
.cad-nv-preco-emoji { font-size: var(--fs-4xl); width: 30px; text-align: center; }
.cad-nv-preco-nome { flex: 1; font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); }
.cad-nv-preco-campo {
  display: flex; align-items: center; gap: 6px; width: 130px; padding: 0 12px; height: 46px;
  background: var(--cream); border: 1px solid var(--border); border-radius: var(--r-sm);
  color: var(--brown-mid); font-weight: 800; font-size: var(--fs-md);
}
.cad-nv-preco-campo:focus-within { border-color: var(--brown); }
.cad-nv-preco-campo input {
  flex: 1; min-width: 0; width: 100%; border: 0; background: transparent; outline: none;
  font-family: var(--mono); font-size: var(--fs-2xl); font-weight: 800; color: var(--brown-dark); text-align: right;
}

/* Resumo ao confirmar */
.cad-nv-ok-topo { text-align: center; padding: 6px 16px 4px; }
.cad-nv-ok-check {
  width: 64px; height: 64px; margin: 4px auto 10px; border-radius: 50%;
  background: var(--green); color: var(--surface); font-size: var(--fs-6xl);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 0 8px 22px rgba(26,122,69,.3); animation: nvPop .35s var(--t-spring);
}
@keyframes nvPop { from { transform: scale(.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.cad-nv-ok-titulo { margin: 0; font-family: var(--font-hand); font-size: var(--fs-5xl); font-weight: 800; color: var(--brown-dark); }
.cad-nv-ok-sub { margin: 2px 0 0; font-size: var(--fs-md); font-weight: 700; color: var(--brown-mid); }

.cad-nv-recibo {
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);
   padding: 6px 16px 14px;
}
.cad-nv-recibo-linha { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px dashed var(--border); }
.cad-nv-recibo-emoji { font-size: var(--fs-5xl); width: 32px; text-align: center; }
.cad-nv-recibo-desc { flex: 1; min-width: 0; }
.cad-nv-recibo-nome { font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); }
.cad-nv-recibo-unit { font-size: var(--fs-sm); color: var(--muted); font-family: var(--mono); margin-top: 1px; }
.cad-nv-recibo-val { font-size: var(--fs-xl); font-weight: 800; color: var(--brown-dark); font-family: var(--mono); }
.cad-nv-recibo-total {
  display: flex; align-items: baseline; justify-content: space-between; padding-top: 14px;
  font-size: var(--fs-md); font-weight: 800; color: var(--brown-mid); text-transform: uppercase; letter-spacing: .04em;
}
.cad-nv-recibo-total strong { font-size: var(--fs-5xl); color: var(--green); font-family: var(--mono); letter-spacing: 0; }

.cad-nv-datas { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cad-nv-datas-item {
  display: flex; align-items: center; gap: 10px; padding: 12px;
  background: var(--cream); border: 1px solid var(--border); border-radius: var(--r-md);
}
.cad-nv-datas-item > i { font-size: var(--fs-2xl); color: var(--brown-mid); }
.cad-nv-datas-item small { display: block; font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.cad-nv-datas-item b { font-size: var(--fs-lg); font-weight: 800; color: var(--brown-dark); font-family: var(--mono); }
.cad-nv-datas-item--cobr { background: var(--gold-bg); border-color: rgba(212,100,132,.3); }
.cad-nv-datas-item--cobr > i { color: var(--gold); }

.cad-nv-desfazer {
  align-self: center; border: 0; background: none; cursor: pointer; padding: 8px 12px;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--brown-mid);
  text-decoration: underline; text-underline-offset: 3px;
}
.cad-nv-desfazer:active { opacity: .7; }

/* ══ Cartão Cobrar Pix (painel) ══ */


/* ── Arquivadas e cadastros repetidos ── */
.cad-arq-lista { margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
.cad-arq-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  background: var(--cream); border-radius: var(--r-sm); opacity: .9;
}
.cad-arq-btn {
  flex-shrink: 0; padding: 8px 12px; border: 1px solid var(--border); border-radius: var(--r-sm);
  background: var(--surface); color: var(--text); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
}
.cad-arq-rodape { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 0 20px; }
.cad-arq-link {
  background: none; border: none; color: var(--muted); font-family: var(--font);
  font-size: var(--fs-sm); font-weight: 700; cursor: pointer; padding: 6px 10px;
}
.cad-rep-grupo { margin-bottom: 14px; display: flex; flex-direction: column; gap: 6px; }
.cad-rep-titulo { font-size: var(--fs-sm); font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
.cad-dialog-btns--col { flex-direction: column; }

/* Aviso de backup no início */

/* ══ Cobranças · redesign dos cards (Aberto / Vencidos / Histórico) ══ */
.cad-resumo-seg-btn { min-width: 0; }
.cad-cli-card.atrasado { border-color: var(--red-border); background: var(--surface); }
.cad-cli-faixa {
  display: flex; align-items: center; gap: 6px; padding: 6px 12px;
  background: var(--red-bg); color: var(--red); font-size: var(--fs-sm); font-weight: 800;
  border-bottom: 1px solid var(--red-border);
}
.cad-cli-sub { font-size: var(--fs-sm); color: var(--muted); margin-top: 1px; white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; }
.cad-cli-valor { text-align: right; flex: 0 1 auto; margin-left: auto; max-width: 100%; display: flex; flex-direction: column; align-items: flex-end; gap: 2px; line-height: 1.15; }
.cad-cli-valor .cad-cli-status { font-size: var(--fs-sm); white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: right; color: var(--muted); }
.cad-cli-valor .cad-cli-status--red { color: var(--red); }
.cad-cli-valor .cad-cli-status--warn { color: var(--orange); }
.cad-funcao-tag--linha { margin-left: 0; margin-right: 6px; }
.cad-cli-valor b { font-size: var(--fs-xl); font-weight: 800; font-family: var(--mono); }
.cad-cli-valor small { font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.cad-cli-valor--red b { color: var(--red); }

.cad-chip {
  display: inline-flex; align-items: center; gap: 4px; max-width: 100%; padding: 2px 8px; border-radius: var(--r-full);
  font-size: var(--fs-sm); font-weight: 800; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; flex: 0 1 auto;
}
.cad-chip i { font-size: var(--fs-sm); }
.cad-chip--ok      { background: var(--green-bg);  color: var(--green); }
.cad-chip--warn    { background: var(--orange-bg); color: var(--orange); }
.cad-chip--red     { background: var(--red-bg);    color: var(--red); }
.cad-chip--neutral { background: var(--cream);     color: var(--muted); border: 1px solid var(--border); }

.cad-cli-kpis {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 0 12px 10px;
  overflow: hidden; transition: max-height .28s cubic-bezier(.4,0,.2,1), opacity .22s ease, padding .22s ease;
  max-height: 80px; opacity: 1;
}
.cad-cli-kpis.colapsado { max-height: 0 !important; opacity: 0; padding-top: 0; padding-bottom: 0; }
.cad-cli-kpis > div { background: var(--cream); border-radius: var(--r-s); padding: 6px 8px; min-width: 0; }
.cad-cli-kpis small { display: block; font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.cad-cli-kpis b { font-size: var(--fs-sm); font-weight: 800; font-family: var(--mono); color: var(--brown); white-space: nowrap; }

/* Receber/Cobrar/Pix com texto + Lançar fiado (+) numa fileira só em 360px:
   os três de texto dividem o espaço (min-width 0, sem estourar o cartão). */
.cad-cli-btns { flex-wrap: nowrap; gap: 6px; }
.cad-cli-btns .cad-btn-quitar, .cad-cli-btns .cad-btn-zap, .cad-cli-btns .cad-btn-pix {
  flex: 1 1 0; min-width: 0; min-height: 44px; padding: 0 8px;
}
.cad-btn-zap { background: var(--surface); color: var(--green); border: 1.5px solid var(--green-dim); }
.cad-btn-zap:active { background: var(--green-bg); }
.cad-btn-venda.cad-btn-icone {
  flex: 0 0 44px; width: 44px; min-width: 44px; min-height: 44px; padding: 0;
  background: var(--surface); border: 1.5px solid var(--border2); color: var(--brown); font-size: var(--fs-lg);
}

.cad-mes {
  font-size: var(--fs-sm); font-weight: 700; color: var(--muted); padding: 6px 12px; margin-top: 4px;
  background: var(--cream); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border);
}
.cad-compra-vence, .cad-compra-pgto-bar { margin-top: 0; }

.cad-hist-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; width: 100%; padding: 2px 0; }
.cad-hist-ico {
  width: 30px; height: 30px; border-radius: 50%; flex: none;
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-sm);
}
.cad-hist-ico--ok   { background: var(--green-bg);  color: var(--green); }
.cad-hist-ico--warn { background: var(--orange-bg); color: var(--orange); }
.cad-hist-meio { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.cad-hist-estorno { font-size: var(--fs-sm); font-weight: 700; color: var(--orange); }
.cad-hist-dir { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex: 0 1 auto; margin-left: auto; max-width: 100%; }
.cad-hist-dir .cad-compra-valor { color: var(--text); }
.cad-hist-mais {
  display: block; width: 100%; background: none; border: none; cursor: pointer;
  padding: 10px 12px 12px; font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; color: var(--muted);
}
.cad-hist-mais:active { background: var(--cream); }

.cad-hist-info {
  display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; border-radius: var(--r-s);
  border: 1px dashed var(--border2); background: var(--surface); font-size: var(--fs-sm); color: var(--muted); line-height: 1.4;
}
.cad-hist-info i { margin-top: 2px; }
.cad-hist-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-top: -4px; }
/* Cobranças · cabeçalho fixo (Todos/Vencidos + busca), loja e cliente */
.cad-hdr-pill {
  display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; min-height: 36px; padding: 0 14px;
  border-radius: var(--r-full); border: 1.5px solid var(--border2); background: var(--surface); color: var(--brown-mid);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
}
.cad-hdr-pill:active { background: var(--cream); }
.cad-hdr .cad-resumo-seg-btn {
  flex-direction: row; flex-wrap: wrap; justify-content: center; align-content: center; align-items: baseline;
  column-gap: 6px; row-gap: 0; min-height: 44px; padding: 6px 8px;
}
.cad-hdr .cad-resumo-seg-label { font-size: var(--fs-sm); text-transform: none; letter-spacing: 0; font-weight: 800; }
.cad-hdr .search-wrap { margin: 8px 0 0; }
.cad-hdr .search-input { min-height: 42px; padding-top: 8px; padding-bottom: 8px; font-size: var(--fs-md); }
.cad-sit-chips { display: flex; gap: 6px; overflow-x: auto; margin-top: 10px; scrollbar-width: none; }
.cad-sit-chips::-webkit-scrollbar { display: none; }
.cad-loja-nome small { margin-top: 1px; }
.cad-loja-dir { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; flex: 0 1 auto; margin-left: auto; max-width: 100%; }
.cad-cli-status { font-weight: 600; }
.cad-cli-status--red { color: var(--red); font-weight: 800; }
.cad-cli-status--warn { color: var(--orange); font-weight: 800; }
.cad-cli-zap {
  width: 40px; height: 40px; flex-shrink: 0; border-radius: 50%; cursor: pointer;
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-3xl);
  background: var(--surface); color: var(--green); border: 1.5px solid var(--green-dim);
}
.cad-cli-zap:active { background: var(--green-bg); }
.cad-chip-btn {
  display: inline-flex; align-items: center; gap: 4px; min-height: 28px; padding: 0 2px; border: none; background: none;
  color: var(--brown); font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer;
}
.cad-hist-chip {
  min-height: 34px; padding: 0 14px; border-radius: var(--r-full); border: 1px solid var(--border);
  background: var(--surface); color: var(--muted); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; cursor: pointer;
}
.cad-hist-chip.active { background: var(--brown-dark); border-color: var(--brown-dark); color: var(--cream); }

.cad-det-estornos .cad-det-pagtos-titulo { color: var(--orange); }
.cad-det-est-sub { display: block; font-size: var(--fs-sm); color: var(--muted); font-weight: 600; }
.cad-det-pagto-val--est { color: var(--orange); }
.cad-det-sem-pagto { font-size: var(--fs-sm); color: var(--muted); margin: 8px 2px 0; }

/* ── Telas pequenas / números grandes (ex.: 1.000+ compras, R$ 12.345,67) ── */
.cad-resumo-seg-btn { overflow: hidden; }
.cad-resumo-seg-val {
  max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  font-size: clamp(11px, 3.7vw, 14px);
}
.cad-cli-kpis { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.5fr) minmax(0, 1fr); }
.cad-cli-kpis b { display: block; overflow: hidden; text-overflow: ellipsis; font-size: clamp(11px, 3.4vw, 13px); }
.cad-cli-nome { min-width: 0; }
.cad-hist-meio, .cad-hist-row { min-width: 0; }
.cad-hist-meio { overflow-wrap: break-word; }
.cad-hist-dir { max-width: 100%; }
.cad-hist-dir .cad-chip { max-width: 100%; }
.cad-hist-dir .cad-compra-valor { max-width: 100%; white-space: nowrap; }
@media (max-width: 360px) {
  .cad-chip-extra { display: none; }
  .cad-cli-header { gap: 8px; padding: 10px; }
  .cad-cli-avatar { width: 36px; height: 36px; }
  .cad-cli-valor b { font-size: var(--fs-lg); }
  .cad-cli-btns { gap: 5px; padding: 0 10px 10px; }
  .cad-cli-btns .cad-btn-quitar, .cad-cli-btns .cad-btn-zap, .cad-cli-btns .cad-btn-pix { padding: 0 6px; }
}

/* ══════════════════════════════════════════════════════════════
   Caderneta › Início do vendedor (classes cd-*)
══════════════════════════════════════════════════════════════ */
.cd-tela { background: var(--paper); }

/* Cabeçalho */
.cd-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: max(12px, env(safe-area-inset-top)) 16px 12px; background: var(--surface); flex-shrink: 0; }
.cd-hdr-txt { min-width: 0; flex: 1; }
.cd-saud { margin: 0; font-size: var(--fs-3xl); font-weight: 800; line-height: 1.15; color: var(--ink); white-space: nowrap; }
.cd-data { margin: 2px 0 0; font-size: var(--fs-sm); font-weight: 600; color: var(--muted); white-space: nowrap; }
.cd-data::first-letter { text-transform: uppercase; }
.cd-hdr-btns { display: flex; gap: 8px; flex-shrink: 0; }
.cd-icbtn { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: none; border-radius: var(--r-md); background: var(--accent-soft); color: var(--accent); font-size: var(--fs-xl); cursor: pointer; padding: 0; transition: background var(--t); }
.cd-icbtn:active { background: #EBD3DA; }
.cd-icbtn:focus-visible, .cd-atalho:focus-visible, .cd-acao:focus-visible, .cd-aviso:focus-visible, .cd-pix-definir:focus-visible, .cd-pix-copiar:focus-visible { outline: 3px solid rgba(158,59,85,.45); outline-offset: 2px; }
.cd-sync { background: transparent; }
.cd-sync--pendente { color: var(--amber-ink); }
.cd-sync--syncing { background: transparent; color: var(--amber-ink); }
.cd-sync--syncing i { animation: cd-sync-pulsa 1s ease-in-out infinite; }
.cd-sync--error { background: transparent; color: var(--red); }
@keyframes cd-sync-pulsa { 50% { opacity: .35; } }
@media (prefers-reduced-motion: reduce) { .cd-sync--syncing i { animation: none; } }
.cd-sync:disabled { opacity: .9; cursor: default; }
.cd-sync:not(:disabled) { cursor: pointer; }

/* Corpo: tudo cabe na primeira tela (360×800); se um aviso extra aparecer, rola só aqui dentro */
.cd-corpo { flex: 1; min-height: 0; overflow-y: auto; padding: 16px 16px 20px; display: flex; flex-direction: column; gap: 16px; }
.cd-corpo > * { flex-shrink: 0; }

/* Avisos (faixas finas) */
.cd-avisos { display: flex; flex-direction: column; gap: 6px; }
.cd-aviso { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; padding: 10px 12px; box-sizing: border-box; border: none; border-radius: var(--r-md); font-family: var(--font); font-size: var(--fs-sm); font-weight: 700; line-height: 1.25; text-align: left; }
.cd-aviso > span { flex: 1; min-width: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.cd-aviso--backup { background: #fff4e0; color: #8a4b00; }
.cd-aviso--backup button { flex-shrink: 0; min-height: 34px; padding: 0 12px; border: none; border-radius: var(--r-sm); background: #8a4b00; color: var(--surface); font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; cursor: pointer; }
.cd-aviso--backup button:disabled { opacity: .6; }
.cd-aviso--pedidos { background: var(--accent-soft); color: var(--accent); cursor: pointer; min-height: 42px; }
.cd-aviso--urgente { background: var(--red-bg); color: var(--red); }
.cd-aviso-seta { font-size: var(--fs-sm); opacity: .7; }

/* Vender: dois cartões lado a lado */
.cd-duo { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: stretch; }
.cd-duo > * { min-width: 0; }
.cd-enviar {
  display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 10px; width: 100%; min-height: 96px; padding: 14px; box-shadow: var(--shadow-sm);
  border: 1px solid var(--border); border-radius: var(--r-lg); cursor: pointer; text-align: left; font-family: var(--font);
  background: var(--surface); 
  transition: transform .1s ease;
}
.cd-enviar:active { transform: scale(.985); }
.cd-enviar:focus-visible { outline: 3px solid rgba(158,59,85,.45); outline-offset: 2px; }
.cd-enviar-ico { width: 36px; height: 36px; border-radius: var(--r-md); flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: var(--fs-4xl); color: var(--surface); background: linear-gradient(135deg, #25a95f, var(--green)); box-shadow: 0 3px 8px rgba(26, 122, 69, .28); }
.cd-enviar-txt { width: 100%; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.cd-enviar-txt strong { font-size: var(--fs-xl); font-weight: 800; color: var(--ink); line-height: 1.15; overflow-wrap: break-word; }
.cd-enviar-txt small { font-size: var(--fs-xs); font-weight: 700; line-height: 1.25; color: var(--green); }

/* Cobrar com Pix: card compacto, QR e texto lado a lado */
.cd-pix { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; }
.cd-pix-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 50px; padding: 0 14px 0 16px; background: var(--ink); }
.cd-pix-titulo { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-size: var(--fs-lg); font-weight: 800; color: var(--surface); white-space: nowrap; }
.cd-pix-titulo i { color: var(--gold-light); }
.cd-pix-definir { flex-shrink: 0; min-height: 44px; padding: 0 4px; border: 0; background: transparent; color: rgba(255,255,255,.85); font: 700 var(--fs-sm) var(--font); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.cd-pix-valor { display: flex; align-items: baseline; justify-content: center; gap: 8px; margin: 10px 14px 0; padding: 4px 0; border-bottom: 2px dashed var(--border2); cursor: text; }
.cd-pix-valor:focus-within { border-bottom-color: var(--accent); }
.cd-pix-rs { font-size: var(--fs-3xl); font-weight: 800; color: var(--muted); }
.cd-pix-input { width: 9ch; max-width: 100%; border: none; outline: none; background: transparent; padding: 0; text-align: center; font-family: var(--mono); font-size: var(--fs-4xl) !important; line-height: 1.15; font-weight: 800; color: var(--ink); caret-color: var(--accent); }
.cd-pix-input::placeholder { color: rgba(62,31,27,.28); }
.cd-pix-corpo { display: flex; align-items: center; gap: 16px; padding: 16px; }
.cd-pix-qr-wrap { position: relative; flex-shrink: 0; display: block; width: 132px; height: 132px; padding: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; transition: border-color var(--t), box-shadow var(--t), transform var(--t); }
.cd-pix-qr-wrap:active { transform: scale(.97); }
.cd-pix-qr-wrap:disabled { cursor: default; }
.cd-pix-qr-wrap:focus-visible { outline: 3px solid rgba(158,59,85,.45); outline-offset: 3px; }
.cd-pix-qr-wrap.copiado { border-color: var(--green); box-shadow: 0 0 0 3px rgba(26, 122, 69, .18); }
.cd-pix-qr { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }
.cd-pix-qr :deep(svg) { width: 100%; height: 100%; display: block; }
.cd-pix-qr-erro { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; font-size: var(--fs-xs); color: var(--muted); }
.cd-pix-qr-erro i { font-size: var(--fs-3xl); color: var(--red); }
.cd-pix-info { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
.cd-pix-status { margin: 0; font-size: var(--fs-xl); font-weight: 800; line-height: 1.2; color: var(--ink); overflow-wrap: break-word; }
.cd-pix-hint { margin: 2px 0 0; font-size: var(--fs-sm); line-height: 1.3; font-weight: 600; color: var(--muted); }
.cd-pix-copiar { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; margin-top: 12px; padding: 0 14px; border: 0; border-radius: var(--r-full); background: var(--accent-soft); color: var(--accent); font: 800 var(--fs-md) var(--font); white-space: nowrap; cursor: pointer; transition: background var(--t), color var(--t); }
.cd-pix-copiar:active { background: #EBD3DA; }
.cd-pix-copiar:disabled { opacity: .5; cursor: default; }
.cd-pix-copiar.ok { background: var(--green-bg); color: var(--green); }
.cd-pix-vazio { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 20px; text-align: center; }
.cd-pix-vazio i { font-size: var(--fs-5xl); color: var(--accent); }
.cd-pix-vazio p { margin: 0; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }
.cd-pix-vazio strong { color: var(--ink); }

/* Blocos */
.cd-bloco { display: flex; flex-direction: column; gap: 10px; }
.cd-bloco-cab { display: flex; align-items: center; gap: 8px; padding: 0 2px; }
.cd-bloco-cab h3 { margin: 0; font-size: var(--fs-lg); font-weight: 800; color: var(--ink); }

/* Atalhos: grade 2×2, botões horizontais de 48px */
.cd-atalhos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; }
.cd-atalho { position: relative; display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 58px; padding: 10px 14px; background: transparent; border: 0; border-radius: 0; color: var(--ink); font-family: var(--font); text-align: left; cursor: pointer; transition: transform var(--t), background var(--t); }
.cd-atalho--largo { grid-column: 1 / -1; }
.cd-atalho small { color: var(--muted); font-size: var(--fs-sm); white-space: nowrap; }
.cd-atalho:nth-child(odd) { border-right: 1px solid var(--border); }
.cd-atalho:nth-child(-n+2) { border-bottom: 1px solid var(--border); }
.cd-atalho:active { background: var(--paper); }
.cd-atalho i { flex-shrink: 0; width: 20px; text-align: center; font-size: var(--fs-xl); color: var(--accent); }
.cd-atalho span { flex: 1; min-width: 0; font-size: var(--fs-md); font-weight: 800; color: var(--ink); line-height: 1.2; overflow-wrap: break-word; }
.cd-atalho .cd-badge { flex: 0 0 auto; }
.cd-badge { min-width: 22px; height: 22px; padding: 0 6px; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--red); color: var(--surface); font-size: var(--fs-xs); font-weight: 800; }
.cd-atalho .cd-badge--info, .cd-badge--info { flex: 0 0 auto; background: var(--accent); color: var(--surface); }

/* Barra de baixo */
.cd-barra { flex-shrink: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 12px 16px max(14px, env(safe-area-inset-bottom)); background: var(--surface); border-top: 1px solid var(--border); box-shadow: 0 -8px 24px rgba(95,45,47, .06); }
.cd-acao { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; min-height: 68px; padding: 8px 12px; border: none; border-radius: var(--r-lg); font-family: var(--font); text-align: left; cursor: pointer; transition: transform var(--t); }
.cd-acao:active { transform: scale(.98); }
.cd-acao-topo { display: flex; align-items: center; gap: 7px; max-width: 100%; min-width: 0; }
.cd-acao-topo i { flex-shrink: 0; font-size: var(--fs-lg); }
.cd-acao-topo strong { min-width: 0; font-size: var(--fs-xl); font-weight: 800; line-height: 1.15; overflow-wrap: break-word; }
.cd-acao-pend { max-width: 100%; margin-top: 1px; font-size: var(--fs-xs); line-height: 1.2; font-weight: 800; color: var(--accent); overflow-wrap: break-word; }
.cd-acao small { max-width: 100%; font-size: var(--fs-xs); font-weight: 600; opacity: .85; line-height: 1.2; overflow-wrap: break-word; }
.cd-acao--fiado { background: var(--ink); color: var(--surface); }
.cd-acao--fiado .cd-acao-topo i { color: var(--gold-light); }
.cd-acao--cobrar { background: var(--accent-soft); color: var(--ink); border: 1.5px solid transparent; }
.cd-acao--cobrar .cd-acao-topo i { color: var(--accent); }
@media (max-width: 340px) {
  .cd-acao { padding: 8px 10px; } .cd-acao small, .cd-acao-pend { display: none; } .cd-acao-topo i { display: none; }
  .cd-icbtn { width: 40px; height: 40px; } .cd-hdr-btns { gap: 6px; } .cd-saud { font-size: var(--fs-2xl); }
  .cd-pix-qr-wrap { width: 112px; height: 112px; } .cd-pix-corpo { gap: 10px; }
}
@media (prefers-reduced-motion: reduce) { .cd-atalho, .cd-acao, .cd-pix-qr-wrap, .cd-icbtn, .cd-pix-copiar { transition: none; } }

/* ══ Cobranças / Histórico: mesmo visual da consulta de vendas (Admin) ══ */
.vc-topo { flex-shrink: 0; }
/* Botão flutuante: voltar ao topo (Cobranças / Histórico) */
.cad-tela--resumo { position: relative; }
.cad-voltar-topo {
  position: absolute; right: 16px; bottom: max(20px, env(safe-area-inset-bottom));
  width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--border);
  background: var(--surface); color: var(--brown-dark); 
  display: flex; align-items: center; justify-content: center; font-size: var(--fs-xl); cursor: pointer; z-index: 5;
}
.cad-voltar-topo:active { background: var(--cream-deep); }
.cad-voltar-topo:focus-visible { outline: 2px solid var(--brown); outline-offset: 2px; }
.cad-voltar-topo-enter-active, .cad-voltar-topo-leave-active { transition: opacity .18s ease, transform .18s ease; }
.cad-voltar-topo-enter-from, .cad-voltar-topo-leave-to { opacity: 0; transform: translateY(8px); }
@media (prefers-reduced-motion: reduce) { .cad-voltar-topo-enter-active, .cad-voltar-topo-leave-active { transition: none; } }
/* KPIs */
.vc-kpis { margin-bottom: 12px; }
.vc-kpi {
  padding: 12px 14px; background: var(--surface); border: 1px solid var(--border);
  border-radius: var(--r-md); 
}
.vc-kpi--main { padding: 12px 14px; }
.vc-kpi-topo { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.vc-kpi-rot { font-size: var(--fs-2xs); font-weight: 800; text-transform: uppercase; letter-spacing: .1em; color: var(--text-faint); }
.vc-kpi-val { margin-top: 1px; font: 400 var(--fs-5xl)/1.1 var(--font-display); font-synthesis: none; color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
.vc-kpi-pilulas { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; flex-shrink: 0; }
.vc-kpi-pilula {
  display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: var(--r-full);
  background: var(--cream); font-size: var(--fs-sm); font-weight: 700; color: var(--muted); white-space: nowrap;
}
.vc-kpi-pilula i { font-size: var(--fs-sm); opacity: .75; }
.vc-kpi-pilula b { font-weight: 800; color: var(--ink); }

/* Vencido / Vence hoje: dois blocos lado a lado, com cor só quando há algo a cobrar */
.vc-kpi-sub { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
.vc-kpi-sub-item { padding: 8px 10px; border-radius: var(--r-md); background: var(--cream); min-width: 0; }
.vc-kpi-sub-rot { display: flex; align-items: center; gap: 5px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); white-space: nowrap; }
.vc-kpi-sub-rot i { font-size: var(--fs-sm); }
.vc-kpi-sub-linha { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 6px; margin-top: 1px; }
.vc-kpi-sub-linha b { font-size: var(--fs-lg); font-weight: 800; color: var(--ink); white-space: nowrap; }
.vc-kpi-sub-linha small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); white-space: nowrap; }
.vc-kpi-sub-item--vencido.ativo { background: var(--red-bg); }
.vc-kpi-sub-item--hoje.ativo { background: var(--amber-bg); }
.vc-kpi-sub-item--vencido.ativo .vc-kpi-sub-rot { color: var(--red); }
.vc-kpi-sub-item--hoje.ativo .vc-kpi-sub-rot { color: var(--amber-ink); }

/* Abas e busca */
.vc-abas { display: flex; gap: 4px; padding: 3px; margin-bottom: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-full); }
.vc-aba {
  flex: 1; min-height: 40px; border: 0; border-radius: var(--r-sm); cursor: pointer; background: transparent;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown-mid); transition: all var(--t);
}
.vc-aba.sel { background: var(--ink); color: var(--surface); }
.vc-busca {
  display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 14px; margin-bottom: 14px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-full); color: var(--muted);
}
.vc-busca:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.vc-busca input { flex: 1; min-width: 0; border: 0; outline: none; background: transparent; font-family: var(--font); font-size: var(--fs-lg); font-weight: 600; color: var(--text); }
/* Esconde o "x" nativo do input type=search (já existe o nosso botão de limpar) */
.vc-busca input { -webkit-appearance: none; appearance: none; }
.vc-busca input::-webkit-search-cancel-button,
.vc-busca input::-webkit-search-decoration,
.vc-busca input::-webkit-search-results-button,
.vc-busca input::-webkit-search-results-decoration { -webkit-appearance: none; appearance: none; display: none; }
.vc-busca-x { border: 0; background: none; color: var(--muted); font-size: var(--fs-md); cursor: pointer; padding: 6px; }
/* Barra de busca + botão de filtros */
.vc-barra { display: flex; gap: 8px; margin-bottom: 12px; }
.vc-barra .vc-busca { flex: 1; min-width: 0; margin-bottom: 0; }
.vc-filtro-btn {
  position: relative; flex-shrink: 0; width: 46px; height: 46px; display: grid; place-items: center; cursor: pointer;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); color: var(--brown-mid); font-size: var(--fs-xl);
  transition: background var(--t), border-color var(--t), color var(--t), transform .1s;
}
.vc-filtro-btn:active { transform: scale(.94); }
.vc-filtro-btn.aberto { background: var(--cream-deep); border-color: var(--brown); color: var(--brown-dark); }
.vc-filtro-btn.ativo { color: var(--brown-dark); border-color: var(--brown-light); }
.vc-filtro-dot {
  position: absolute; top: 7px; right: 7px; width: 10px; height: 10px; border-radius: 50%;
  background: var(--orange); border: 2px solid var(--surface);
}

/* Painel recolhível (abre/fecha com transição suave) */
.vc-painel {
  display: grid; grid-template-rows: 0fr; opacity: 0; visibility: hidden; margin-bottom: 0;
  transition: grid-template-rows .22s ease, opacity .18s ease, margin-bottom .22s ease, visibility 0s linear .22s;
}
.vc-painel.aberto { grid-template-rows: 1fr; opacity: 1; visibility: visible; margin-bottom: 12px; transition-delay: 0s; }
.vc-painel-inner { overflow: hidden; min-height: 0; }
.vc-painel-card { padding: 10px 12px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md);  }
.vc-painel-rot { margin: 0 2px 8px; font-size: var(--fs-sm); font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.vc-seg { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; padding: 4px; background: var(--cream-deep); border-radius: var(--r-md); }
/* Celulares estreitos (ex.: Galaxy A15/A22): com 4 opções, 2 por linha — o texto não é cortado. */
@media (max-width: 430px) {
  .vc-seg--muitos { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-columns: auto; }
}
.vc-seg-btn {
  flex: 1; min-width: 0; min-height: 40px; display: flex; align-items: center; justify-content: center; gap: 7px;
  padding: 0 8px; border: 0; border-radius: var(--r-sm); cursor: pointer; background: transparent;
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown-mid); transition: all var(--t);
}
.vc-seg-btn.sel { background: var(--surface); color: var(--brown-dark);  }
/* O rótulo quebra em 2 linhas se precisar, em vez de ser cortado com "…". */
.vc-seg-nome { min-width: 0; text-align: center; line-height: 1.15; overflow-wrap: break-word; }
.vc-seg-n {
  min-width: 20px; padding: 1px 6px; border-radius: var(--r-full); background: rgba(0, 0, 0, .06);
  font-family: var(--mono); font-size: var(--fs-sm); font-weight: 800; text-align: center;
}
.vc-seg-btn.sel .vc-seg-n { background: var(--brown); color: var(--surface); }

/* Lembrete do filtro ativo quando o painel está fechado */
.vc-filtro-ativo {
  display: inline-flex; align-items: center; gap: 7px; margin: -2px 0 12px; min-height: 32px; padding: 0 12px; cursor: pointer;
  background: var(--cream-deep); border: 1.5px solid var(--border2); border-radius: var(--r-full);
  font-family: var(--font); font-size: var(--fs-sm); font-weight: 800; color: var(--brown-dark);
}
.vc-filtro-ativo i { font-size: var(--fs-sm); color: var(--brown-mid); }
.vc-filtro-ativo-x { opacity: .6; }
@media (prefers-reduced-motion: reduce) {
  .vc-painel, .vc-painel.aberto { transition: none; }
}

/* Listas */
.vc-lista { display: flex; flex-direction: column; gap: 12px; }
.vc-linha {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; width: 100%; padding: 12px 14px; text-align: left; cursor: pointer;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); 
  font-family: var(--font); transition: transform .1s, border-color var(--t);
}
.vc-linha:active { transform: scale(.985); border-color: var(--brown-light); }
.vc-linha--folha { box-shadow: none; margin-bottom: 8px; }
.vc-av {
  width: 42px; height: 42px; border-radius: 50%; flex-shrink: 0; background: var(--cream); color: var(--brown);
  font-size: var(--fs-md); font-weight: 900; display: flex; align-items: center; justify-content: center;
}
.vc-av--loja { border-radius: var(--r-md); font-size: var(--fs-xl); color: var(--brown-mid); }
.vc-av--pago { background: var(--green-bg); color: var(--green); }
.vc-linha-txt { flex: 1 1 140px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.vc-linha-nome { font-size: var(--fs-lg); font-weight: 800; color: var(--text); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; line-height: 1.25; }
.vc-linha-nome small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.vc-linha-sub { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); white-space: normal; overflow-wrap: break-word; word-break: normal; hyphens: none; line-height: 1.3; }
.vc-linha-val { flex: 0 1 auto; margin-left: auto; font-family: var(--mono); font-size: var(--fs-lg); font-weight: 800; color: var(--brown); white-space: nowrap; }
.vc-linha-val--pago { color: var(--green); }
.vc-linha-sub--pag { color: var(--green); font-weight: 700; }
.vc-ok { display: inline-flex; align-items: center; gap: 5px; flex: 0 1 auto; margin-left: auto; font-size: var(--fs-sm); font-weight: 800; color: var(--green); white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: right; }
.vc-mais { margin: 14px 0 0; text-align: center; font-size: var(--fs-sm); color: var(--muted); }
.vc-spin { width: 16px; height: 16px; border: 2px solid var(--border); border-top-color: var(--brown); border-radius: 50%; animation: vc-giro .7s linear infinite; }
@keyframes vc-giro { to { transform: rotate(360deg); } }


/* Excluir / Corrigir compra */
.cad-excl-resumo { display: flex; flex-direction: column; gap: 2px; margin: 0 0 10px; padding: 10px 12px; background: var(--cream); border-radius: var(--r-sm); font-size: var(--fs-sm); font-weight: 600; color: var(--muted); }
.cad-excl-resumo b { font-size: var(--fs-lg); font-weight: 800; color: var(--text); }
.cad-corr-opt {
  display: flex; align-items: center; gap: 12px; width: 100%; margin-bottom: 8px; padding: 12px 14px; text-align: left; cursor: pointer;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-md); font-family: var(--font); color: var(--text);
}
.cad-corr-opt:active { border-color: var(--brown-light); background: var(--cream); }
.cad-corr-opt > i { width: 22px; text-align: center; font-size: var(--fs-2xl); color: var(--brown-mid); flex-shrink: 0; }
.cad-corr-opt span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cad-corr-opt b { font-size: var(--fs-lg); font-weight: 800; }
.cad-corr-opt small { font-size: var(--fs-sm); font-weight: 600; color: var(--muted); line-height: 1.35; }
.cad-corr-opt--perigo > i, .cad-corr-opt--perigo b { color: var(--red); }

/* Pix da cobrança: confirmação de pagamento */
/* Modal Pix da cobrança: Copiar (presencial) + Enviar no WhatsApp (se houver número) */
.cad-pix-acoes { display: flex; gap: 8px; margin-top: 14px; }
.cad-pix-acoes > button { flex: 1 1 0; min-width: 0; min-height: 48px; margin-top: 0; }
.cad-pix-copiar--modal { max-width: none; width: auto; }
.cad-pix-enviar { justify-content: center; padding: 10px 8px; font-size: var(--fs-md); }
.cad-pix-pagou { width: 100%; margin-top: 12px; justify-content: center; min-height: 46px; font-size: var(--fs-lg); }
.cad-pix-aviso { margin: 8px 0 0; text-align: center; font-size: var(--fs-sm); font-weight: 600; line-height: 1.4; color: var(--muted); }

.cd-pix-abrir { display: inline-flex; align-items: center; gap: 8px; background: none; border: 0; font: inherit; cursor: pointer; min-height: 44px; padding: 0; }
.cd-pix-seta { font-size: var(--fs-xs); opacity: .8; }
.cad-det-pagtos-abrir { display: flex; align-items: center; gap: 8px; width: 100%; background: none; border: 0; font: inherit; text-align: left; cursor: pointer; padding: 4px 0; }
.cad-det-pagtos-abrir span { flex: 1; }
</style>
]