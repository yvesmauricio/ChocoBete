<template>
  <div class="tab-ajustes">
    <!-- ── Cabeçalho ───────────────────────────────────── -->
    <TelaHeader titulo="Ajustes" voltar>
      <!-- ── Navegação por Setores (Menus) ── -->
      <div ref="abaStripEl" class="aba-nav">
        <button v-for="m in menus" :key="m.id" class="aba-btn"
          :ref="el => setAbaRef(el, m.id)"
          :class="{ active: abaAtiva === m.id }"
          :aria-label="pendenteNaAba(m.id) ? `${m.label} (alterações não salvas)` : m.label"
          @click="trocarAba(m.id)">
          <i :class="m.icon"></i> {{ m.label }}<span v-if="pendenteNaAba(m.id)" class="aj-aba-dot" aria-hidden="true"></span>
        </button>
      </div>
    </TelaHeader>

    <div class="ajustes-content">
      <!-- ── SEÇÃO: IDENTIDADE ── -->
      <section v-if="abaAtiva === 'perfil'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Identidade da marca</h3>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Logotipo</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-logo">
                <img :src="s.logoMarca" alt="Logotipo">
              </div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ company.logo ? 'Logotipo personalizado' : 'Logotipo padrão ChocoBete' }}</div>
              </div>
            </div>
            <div class="aj-acoes">
              <label class="btn btn-secondary">
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden @change="onLogoSelecionado">
                <i class="fas fa-image"></i> {{ company.logo ? 'Trocar' : 'Usar outro logotipo' }}
              </label>
              <button v-if="company.logo" class="btn aj-btn-risco" @click="removerLogo">
                <i class="fas fa-rotate-left"></i> Voltar ao padrão
              </button>
            </div>
            <label class="aj-switch-linha">
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Mostrar o nome da empresa ao lado do logotipo</div>
              </div>
              <input :checked="mostrarNomeLogo" type="checkbox" role="switch" class="aj-switch" @change="alternarNomeLogo($event.target.checked)">
            </label>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Dados do negócio</h4>
          </div>
          <article class="aj-card">
            <div class="aj-form aj-form--grade">
              <CampoTexto id="aj-marca" v-model="company.nome" rotulo="Nome da marca" placeholder="Ex: Doces da Ana" />
              <CampoTexto id="aj-razao" v-model="company.razao_social" rotulo="Razão social" placeholder="Nome completo ou razão social" />
              <CampoTexto id="aj-cpf" :model-value="company.cpf" rotulo="CPF do titular" inputmode="numeric" placeholder="000.000.000-00"
                @update:model-value="v => company.cpf = maskCpf(v)" />
              <CampoTexto id="aj-cnpj" :model-value="company.cnpj" rotulo="CNPJ" inputmode="numeric" placeholder="00.000.000/0001-00"
                @update:model-value="v => company.cnpj = maskCnpj(v)" />
              <CampoTexto id="aj-cnae" :model-value="company.cnae" rotulo="CNAE principal" inputmode="numeric" placeholder="Ex: 1091-1/01"
                @update:model-value="v => company.cnae = maskCnae(v)" />
              <div class="aj-form-2">
                <CampoTexto id="aj-municipio" v-model="company.municipio" rotulo="Município" placeholder="Ex: Rio de Janeiro" />
                <CampoTexto id="aj-uf" v-model="company.uf" rotulo="UF" maxlength="2" placeholder="RJ" autocapitalize="characters" />
              </div>
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Contato e pedidos</h4>
          </div>
          <article class="aj-card">
            <div class="aj-form">
              <CampoTexto id="aj-whats" :model-value="maskTelefone(company.whatsapp_pedidos)" rotulo="WhatsApp para pedidos"
                tipo="tel" inputmode="numeric" placeholder="Ex: (21) 99999-0000"
                dica="Com DDD, sem +55. É para este número que vão os pedidos feitos no cardápio interativo."
                @update:model-value="v => company.whatsapp_pedidos = maskTelefone(v)" />
              <!-- Chave Pix não migra: é um bloco composto (tipo + chave +
                   nota que muda com a validade), sem peça equivalente. -->
              <div class="fg">
                <label class="label" for="aj-pix">Chave Pix para receber</label>
                <select v-model="company.chave_pix_tipo" class="input" aria-label="Tipo da chave Pix" @change="company.chave_pix = ''">
                  <option v-for="t in TIPOS_CHAVE_PIX" :key="t.id" :value="t.id">{{ t.nome }}</option>
                </select>
                <input id="aj-pix" :value="maskChavePix(company.chave_pix_tipo, company.chave_pix)" @input="onInputChavePix" class="input" type="text" autocapitalize="none" autocorrect="off" :maxlength="company.chave_pix_tipo === 'aleatoria' ? 36 : null"
                  :inputmode="company.chave_pix_tipo === 'email' || company.chave_pix_tipo === 'aleatoria' ? 'text' : 'numeric'"
                  :placeholder="TIPOS_CHAVE_PIX.find(t => t.id === company.chave_pix_tipo)?.dica || ''" />
                <span v-if="!company.chave_pix" class="aj-nota">Opcional. Vazio = o QR Pix usa o WhatsApp acima como chave de telefone. Só funciona se esse número estiver cadastrado como chave Pix no seu banco.</span>
                <span v-else-if="!chavePixAjustesValida" class="aj-nota" style="color: var(--red)">Chave incompleta ou inválida para o tipo escolhido — o QR Pix não usará esta chave até corrigir.</span>
                <span v-else class="aj-nota">QR Pix recebe em <strong>{{ mascararChavePix(chavePixAjustesValida) }}</strong> — na Caderneta (vendas) e no cardápio. Antes de usar, faça um teste de R$ 0,01 para conferir que cai na sua conta. Vale depois de sincronizar o aparelho de vendas.</span>
              </div>
              <CampoTexto id="aj-insta" :model-value="company.instagram ? '@' + company.instagram : ''" rotulo="Instagram"
                autocapitalize="none" autocorrect="off" placeholder="Ex: @docesdaana"
                dica="Aparece em Meu contato (Caderneta), no QR de contato e no cabeçalho do cardápio. Para atualizar o cardápio que já está no ar, publique-o de novo."
                @update:model-value="v => company.instagram = normalizarInstagram(v)" />
            </div>
          </article>
        </div>

        <button class="btn btn-primary aj-salvar" :class="{ 'is-sujo': empresaSuja }" :disabled="!empresaSuja" @click="save">
          <i class="fas" :class="empresaSuja ? 'fa-floppy-disk' : 'fa-check'"></i>
          {{ empresaSuja ? 'Salvar dados da empresa • alterações não salvas' : 'Dados da empresa salvos' }}
        </button>
      </section>

      <section v-if="abaAtiva === 'vendas'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Vendas e operação</h3>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Comprovantes e cobrança</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <label class="aj-switch-linha aj-switch-linha--tile">
              <div class="aj-tile"><i class="fas fa-clock"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Mostrar o horário da venda</div>
              </div>
              <input :checked="s.company.mostrar_hora_venda" type="checkbox" role="switch" class="aj-switch"
                @change="alternarHoraVenda($event.target.checked)">
            </label>
          </article>
        </div>

        <div v-if="aparelho?.papel === 'vendedor'" class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Lançamento de vendas</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <div class="aj-card" role="radiogroup" aria-label="Modo de lançamento de vendas">
            <button
              class="aj-opcao" :class="{ 'is-ativa': modoLancamentoCaderneta === 'categorias' }"
              role="radio" :aria-checked="modoLancamentoCaderneta === 'categorias'"
              @click="alterarModoLancamentoCaderneta('categorias')"
            >
              <div class="aj-tile"><i class="fas fa-layer-group"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Categorias resumidas</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
            <button
              class="aj-opcao" :class="{ 'is-ativa': modoLancamentoCaderneta === 'produtos' }"
              role="radio" :aria-checked="modoLancamentoCaderneta === 'produtos'"
              @click="alterarModoLancamentoCaderneta('produtos')"
            >
              <div class="aj-tile"><i class="fas fa-cookie-bite"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Produtos por categoria</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Lista de compras</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <div class="aj-card" role="radiogroup" aria-label="Lista de compras">
            <button
              class="aj-opcao" :class="{ 'is-ativa': modoCompras === 'lista' }"
              role="radio" :aria-checked="modoCompras === 'lista'"
              @click="alterarModoCompras('lista')"
            >
              <div class="aj-tile"><i class="fas fa-list-check"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Lista de planejamento</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
            <button
              class="aj-opcao" :class="{ 'is-ativa': modoCompras === 'estoque' }"
              role="radio" :aria-checked="modoCompras === 'estoque'"
              @click="alterarModoCompras('estoque')"
            >
              <div class="aj-tile"><i class="fas fa-boxes-stacked"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Controle de estoque</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>
      </section>

      <section v-if="abaAtiva === 'aparelho'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Aparelho e acesso</h3>
        </header>

        <!-- Quem é este aparelho + PIN do Admin -->
        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Este aparelho</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i :class="aparelho?.papel === 'vendedor' ? 'fas fa-book-open' : 'fas fa-gauge-high'"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ aparelho?.nome || 'Sem nome' }}</div>
                <div class="aj-row-sub">{{ aparelho?.papel === 'vendedor' ? 'Vendedor — só abre a Caderneta de vendas' : 'Admin — vendas só para consulta' }}</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="editandoAparelho = true"><i class="fas fa-pen"></i> Mudar nome ou tipo</button>
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">PIN do Admin</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-lock"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ pinExiste ? 'PIN definido' : 'Nenhum PIN definido' }}</div>
                <div class="aj-row-sub">{{ pinExiste ? 'Esqueceu? Basta definir um novo aqui — não precisa do PIN antigo.' : 'Sem PIN, qualquer pessoa consegue abrir a área do Admin num aparelho Vendedor.' }}</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="criandoPin = true"><i class="fas fa-key"></i> {{ pinExiste ? 'Trocar PIN' : 'Definir PIN' }}</button>
              <button v-if="pinExiste" class="btn btn-secondary" @click="tirarPin"><i class="fas fa-trash"></i> Remover</button>
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Perfis do sistema</h4>
          </div>

          <details v-for="perfilId in ['ym', 'bete']" :key="perfilId" class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas" :class="perfilId === 'ym' ? 'fa-chart-line' : 'fa-book-open'"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ perfilConfig[perfilId].nome || (perfilId === 'ym' ? 'Admin' : 'Vendas') }}</div>
                <div class="aj-row-sub">{{ descricoesPerfil[perfilId] }}</div>
              </div>
            </summary>
            <div class="aj-form">
              <CampoTexto :id="`aj-nome-${perfilId}`" v-model="perfilConfig[perfilId].nome" rotulo="Nome do perfil" maxlength="30" />
              <p class="aj-nota">{{ notasPerfil[perfilId] }}</p>
            </div>
          </details>
        </div>
        <button class="btn btn-primary aj-salvar" :class="{ 'is-sujo': perfisSujo }" :disabled="!perfisSujo" @click="salvarPerfis">
          <i class="fas" :class="perfisSujo ? 'fa-floppy-disk' : 'fa-check'"></i>
          {{ perfisSujo ? 'Salvar perfis • alterações não salvas' : 'Perfis salvos' }}
        </button>

        <!-- Impressão de etiquetas: valem só para este aparelho. O ajuste em si abre em um modal
             (o mesmo da tela de Etiquetas), para ter um único código e um único lugar que grava. -->
        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Impressão de etiquetas</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile" :class="{ 'aj-tile--on': resumoImpressao.algumAjuste }"><i :class="resumoImpressao.metodo === 'pdf' ? 'fas fa-file-pdf' : 'fas fa-print'"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ resumoImpressao.metodo === 'pdf' ? 'Gerar PDF' : 'Imprimir direto' }}</div>
                <div class="aj-row-sub">Ajuste de impressão: Direto {{ resumoImpressao.direta ? 'ajustado' : 'sem ajuste' }} · PDF {{ resumoImpressao.pdf ? 'ajustado' : 'sem ajuste' }}.</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button type="button" class="btn btn-secondary" @click="modalImpressao = true"><i class="fas fa-sliders"></i> Ajustar impressão</button>
            </div>
          </article>
        </div>
      </section>

      <!-- ── SEÇÃO: FINANCEIRO ── -->
      <section v-if="abaAtiva === 'financeiro'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Financeiro</h3>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Contas financeiras</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>
          <article class="aj-card">
            <p v-if="!s.contasFinanceiras.length" class="aj-vazio">Nenhuma conta cadastrada ainda. Adicione uma para começar a importar extratos.</p>
            <p v-else-if="!contasAtivas.length" class="aj-vazio">Nenhuma conta ativa. As arquivadas estão guardadas abaixo, com o histórico.</p>
            <div v-for="conta in contasAtivas" :key="conta.id" class="aj-linha-item">
              <div class="aj-tile" :class="`aj-tile--${conta.banco}`">
                <i class="fas" :class="conta.banco === 'itau' ? 'fa-landmark' : (conta.banco === 'bb' ? 'fa-building-columns' : 'fa-mobile-screen')"></i>
              </div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ conta.nome }}</div>
                <div class="aj-row-sub">{{ nomeBanco(conta.banco) }} · {{ nomeNatureza(conta.natureza) }}</div>
              </div>
              <button class="aj-icbtn" title="Editar conta" aria-label="Editar conta" @click="abrirModalConta(conta)"><i class="fas fa-pencil"></i></button>
              <button class="aj-icbtn" title="Arquivar conta" aria-label="Arquivar conta" @click="arquivarConta(conta)"><i class="fas fa-box-archive"></i></button>
            </div>
            <button class="aj-item-btn aj-item-btn--add" @click="abrirModalConta(null)">
              <i class="fas fa-plus aj-item-icone"></i>
              <span>Adicionar conta</span>
            </button>
          </article>
          <details v-if="contasArquivadas.length" class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-box-archive"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Contas arquivadas</div>
                <div class="aj-row-sub">{{ contasArquivadas.length === 1 ? '1 conta guardada, fora do importar' : `${contasArquivadas.length} contas guardadas, fora do importar` }}</div>
              </div>
            </summary>
            <div v-for="conta in contasArquivadas" :key="conta.id" class="aj-linha-item aj-linha-item--arquivada">
              <div class="aj-tile" :class="`aj-tile--${conta.banco}`">
                <i class="fas" :class="conta.banco === 'itau' ? 'fa-landmark' : (conta.banco === 'bb' ? 'fa-building-columns' : 'fa-mobile-screen')"></i>
              </div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ conta.nome }}</div>
                <div class="aj-row-sub">{{ nomeBanco(conta.banco) }} · {{ nomeNatureza(conta.natureza) }} · arquivada</div>
              </div>
              <button class="aj-icbtn" title="Restaurar conta" aria-label="Restaurar conta" @click="restaurarConta(conta)"><i class="fas fa-rotate-left"></i></button>
              <button class="aj-icbtn aj-icbtn--perigo" title="Excluir conta" aria-label="Excluir conta" @click="removerConta(conta)"><i class="fas fa-trash-can"></i></button>
            </div>
          </details>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Categorias de lançamento</h4>
            <span class="aj-selo-auto"><i class="fas fa-bolt"></i> Salva na hora</span>
          </div>

          <details v-for="grupo in gruposCategorias" :key="grupo.nome" class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-tags"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ grupo.nome }}</div>
                <div class="aj-row-sub">{{ grupo.categorias.length === 0 ? 'Nenhuma categoria' : grupo.categorias.length === 1 ? '1 categoria' : `${grupo.categorias.length} categorias` }}</div>
              </div>
            </summary>
            <div class="aj-linha-item" v-for="cat in grupo.categorias" :key="cat.nome">
              <div class="aj-tile"><i class="fas" :class="cat.icon || 'fa-tag'"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ cat.nome }}</div>
                <div class="aj-row-sub">{{ labelNaturezaCategoria(cat.natureza) }}</div>
              </div>
              <button class="aj-icbtn" title="Editar categoria" aria-label="Editar categoria" @click="abrirModalCategoria(cat)"><i class="fas fa-pencil"></i></button>
              <button class="aj-icbtn aj-icbtn--perigo" title="Excluir categoria" aria-label="Excluir categoria" @click="confirmarExclusaoCategoria(cat)"><i class="fas fa-trash-can"></i></button>
            </div>
          </details>

          <div class="aj-botoes">
            <button class="btn btn-secondary" @click="abrirModalCategoria(null)">
              <i class="fas fa-plus"></i> Nova categoria
            </button>
            <button class="btn btn-secondary" @click="confirmarRestaurarCategorias">
              <i class="fas fa-rotate-left"></i> Restaurar padrão
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Metas e valores</h4>
          </div>
          <article class="aj-card">
            <div class="aj-form">
              <CampoNumero id="aj-salario" v-model="company.meta_salario_mensal" rotulo="Meta de retirada mensal (salário)" prefixo="R$"
                placeholder="Ex: 1500.00"
                dica="Define o preço mínimo e as metas de venda na Inteligência. Mudar aqui vale do mês atual em diante: os meses passados continuam com o valor da época." />
              <!-- Giro não migra: o CampoNumero não tem "(opcional)" no
                   rótulo (o CampoTexto tem) e o visual mudaria. -->
              <div class="fg">
                <label class="label" for="aj-giro">Giro de segurança fixo <span class="label-opt">(opcional)</span></label>
                <div class="input-with-prefix">
                  <span class="input-prefix">R$</span>
                  <input id="aj-giro" v-model.number="company.reserva_operacional_fixa" type="number" inputmode="decimal" class="input" placeholder="Ex: 600.00" />
                </div>
                <span class="aj-nota">Valor reservado para compras (ex.: R$ 600 para 2 semanas). Mesma regra: vale de agora em diante.</span>
              </div>
              <CampoNumero id="aj-mei" v-model="company.teto_mei_anual" rotulo="Teto de faturamento MEI anual" prefixo="R$" />
              <CampoTexto id="aj-mei-abertura" v-model="company.mei_data_abertura" rotulo="Abertura do MEI" opcional tipo="date"
                dica="Se abriu neste ano, o teto vale proporcional aos meses de atividade (teto ÷ 12 por mês, contando o mês da abertura). Vazio = ano inteiro." />
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Taxas da máquina</h4>
          </div>
          <article class="aj-card">
            <div class="aj-form">
              <div class="aj-form-2 aj-form-2--iguais">
                <CampoNumero id="aj-debito" v-model="taxasCaderneta.debito" rotulo="Débito (%)" step="0.01" />
                <CampoNumero id="aj-credito" v-model="taxasCaderneta.credito_avista" rotulo="Crédito à vista (%)" step="0.01" />
              </div>
            </div>
          </article>
        </div>

        <button class="btn btn-primary aj-salvar" :class="{ 'is-sujo': empresaSuja }" :disabled="!empresaSuja" @click="save">
          <i class="fas" :class="empresaSuja ? 'fa-floppy-disk' : 'fa-check'"></i>
          {{ empresaSuja ? 'Salvar alterações • não salvas ainda' : 'Alterações salvas' }}
        </button>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Ferramentas</h4>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-wand-magic-sparkles"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Reclassificar extratos</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="reclassificarLancamentos">
                <i class="fas fa-rotate"></i> Reclassificar agora
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- ── SEÇÃO: BACKUP ── -->
      <section v-if="abaAtiva === 'backup'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Dados e backup</h3>
        </header>

        <!-- Resumo: servidor é a proteção principal; Drive é cópia opcional -->
        <div v-if="s.segurancaDados" class="aj-resumo" :class="`aj-resumo--${statusBackup}`" role="status">
          <div class="aj-resumo-icone">
            <i :class="statusBackup === 'ok' ? 'fas fa-check' : 'fas fa-exclamation'"></i>
          </div>
          <div class="aj-row-txt">
            <strong class="aj-resumo-titulo">{{ s.segurancaDados.titulo }}</strong>
            <span class="aj-row-sub">{{ s.segurancaDados.msg }}</span>
            <button
              v-if="s.segurancaDados.acao === 'conflitos'"
              class="btn btn-primary aj-resumo-btn"
              @click="abrirConflitosSignal++"
            >
              <i class="fas fa-code-branch"></i> Ver conflitos e decidir
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Onde guardar suas cópias</h4>
          </div>

          <SyncServidorPiloto permitir-criar-usuarios />

          <ConflitosSync :abrir-signal="abrirConflitosSignal" @atualizado="s.atualizarStatusBackup()" />

          <AparelhosServidor />

          <!-- Google Drive: cópia manual opcional, sem sincronização -->

          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile" :class="{ 'aj-tile--on': s.googleDriveConfigured }"><i class="fab fa-google-drive"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Google Drive</div>
                  <span v-if="s.googleDriveConfigured" class="aj-pill aj-pill--ok"><i class="fas fa-circle-check"></i> Conectado</span>
                  <span v-else class="aj-pill">Opcional</span>
                </div>
                <template v-if="s.googleDriveConfigured">
                  <div v-if="s.contaGoogle" class="aj-row-sub aj-row-sub--forte">{{ s.contaGoogle.nome || s.contaGoogle.email }}</div>
                  <div v-if="s.contaGoogle && s.contaGoogle.nome && s.contaGoogle.email" class="aj-row-sub">{{ s.contaGoogle.email }}</div>
                  <div v-if="s.contaGoogle?.divergenteDe" class="aj-row-sub aj-row-sub--alerta">⚠️ Conta diferente da última usada neste aparelho ({{ s.contaGoogle.divergenteDe }}). Confira antes de exportar ou importar.</div>
                  <div class="aj-row-sub">Cópia manual: nada sincroniza pelo Drive</div>
                </template>
              </div>
            </div>

            <div v-if="!s.googleDriveConfigured" class="aj-acoes">
              <button class="btn btn-secondary" @click="s.conectarGoogleDrive">
                <i class="fab fa-google"></i> Conectar cópia no Google Drive
              </button>
            </div>

            <template v-else>
              <div class="aj-acoes">
                <button class="btn btn-primary" @click="s.backupGoogleDrive">
                  <i class="fas fa-cloud-arrow-up"></i> Exportar cópia
                </button>
                <button class="btn btn-secondary" @click="s.restaurarGoogleDrive">
                  <i class="fas fa-cloud-arrow-down"></i> Importar cópia
                </button>
              </div>

              <details class="aj-item">
                <summary>
                  <i class="fas fa-clock-rotate-left aj-item-icone"></i>
                  <span>Versões anteriores</span>
                  <span v-if="s.infoBackupDrive" class="aj-contagem">{{ s.infoBackupDrive.versoes }}</span>
                </summary>
                <div class="aj-item-corpo">
                  <p v-if="s.carregandoHistoricoDrive">Carregando…</p>
                  <p v-else-if="!s.historicoDrive.length">Ainda não há versões anteriores. Elas aparecem aqui conforme você exporta cópias manuais.</p>
                  <template v-else>
                    <div v-for="item in s.historicoDrive" :key="item.id" class="aj-versao">
                      <span>{{ dataHoraBR(item.modifiedTime) }}<span v-if="item.fixada" title="Fixada: não é apagada automaticamente"> 📌</span></span>
                      <button class="btn btn-secondary btn-sm" @click="s.restaurarGoogleDriveVersao(item)">Restaurar</button>
                    </div>
                    <p>Guardamos as 8 mais recentes, a última de cada dia (14 dias) e a última de cada semana (8 semanas). O 📌 marca versões fixadas ao resolver um conflito: elas nunca são apagadas sozinhas.</p>
                  </template>
                </div>
              </details>

              <details class="aj-item">
                <summary>
                  <i class="fas fa-circle-info aj-item-icone"></i>
                  <span>Como funciona</span>
                </summary>
                <div class="aj-item-corpo">
                  <p>O Drive não sincroniza aparelhos: quem faz isso é o servidor. Aqui é só cópia manual, quando você toca em exportar/importar.</p>
                  <p><strong>Importar cópia</strong> substitui os dados deste aparelho pelo que está salvo no Drive — e pergunta se a Caderneta (vendas e clientes) fica como está agora ou também é trocada, mostrando as contagens dos dois lados. Antes disso, uma cópia de segurança do estado atual fica guardada. Como Admin logado no servidor, a importação restabelece o servidor a partir deste aparelho.</p>
                </div>
              </details>

              <button class="aj-item-btn aj-item-btn--perigo" @click="s.desconectarGoogleDrive">
                <i class="fas fa-right-from-bracket aj-item-icone"></i>
                <span>Desconectar conta</span>
              </button>
            </template>
          </article>


          <!-- Outras formas de cópia de reserva -->
          <details class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-box-archive"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Outras formas de backup</div>
                <div class="aj-row-sub">Arquivo no aparelho, pasta automática e cópias de segurança</div>
              </div>
            </summary>
            <div class="aj-outras">
          <!-- Arquivo no aparelho -->
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-file-arrow-down"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Arquivo no aparelho</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="s.backupGeral">
                <i class="fas fa-download"></i> Baixar cópia
              </button>
              <label class="btn btn-secondary">
                <i class="fas fa-upload"></i> Restaurar
                <input type="file" hidden accept=".json" @change="e => { s.restaurarGeral(e.target.files[0]); e.target.value = '' }" />
              </label>
            </div>
          </article>

          <!-- Pasta automática (só Chrome/Edge no computador) -->
          <article v-if="backupLocal.suportado" class="aj-card">
            <div class="aj-row">
              <div class="aj-tile" :class="{ 'aj-tile--on': backupLocal.configurada && backupLocal.permissao === 'granted' }"><i class="fas fa-folder-open"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Pasta automática</div>
                  <span v-if="backupLocal.configurada && backupLocal.permissao === 'granted'" class="aj-pill aj-pill--ok"><i class="fas fa-circle-check"></i> Ativa</span>
                  <span v-else-if="backupLocal.configurada" class="aj-pill aj-pill--aviso">Autorizar</span>
                  <span v-else class="aj-pill aj-pill--off">Desligada</span>
                </div>
                <div class="aj-row-sub" v-if="backupLocal.configurada && backupLocal.permissao === 'granted'">
                  Gravando em “{{ backupLocal.nome }}”<template v-if="backupLocal.ultimo"> · última vez {{ dataHoraBR(backupLocal.ultimo) }}</template>
                </div>
                <div class="aj-row-sub" v-else-if="backupLocal.configurada">A pasta “{{ backupLocal.nome }}” precisa de autorização de novo.</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button v-if="!backupLocal.configurada" class="btn btn-primary" @click="escolherPastaLocal">
                <i class="fas fa-folder-plus"></i> Escolher pasta
              </button>
              <template v-else>
                <button v-if="backupLocal.permissao !== 'granted'" class="btn btn-primary" @click="reautorizarPastaLocal">Autorizar de novo</button>
                <button v-else class="btn btn-secondary" @click="gravarPastaLocalAgora">Gravar agora</button>
                <button class="btn btn-secondary" @click="desconectarPastaLocal">Desconectar</button>
              </template>
            </div>
            <details class="aj-item">
              <summary>
                <i class="fas fa-circle-info aj-item-icone"></i>
                <span>Como funciona</span>
              </summary>
              <div class="aj-item-corpo">
                <p>Alguns segundos depois de cada alteração, o app grava uma cópia completa na pasta que você escolher e guarda versões anteriores nela. Prefira uma pasta que já sincronize com outro lugar (OneDrive, Google Drive para computador ou pendrive).</p>
              </div>
            </details>
          </article>

          <!-- Cópias de segurança automáticas (só aparece se existirem) -->
          <details v-if="s.snapshotsSeguranca.length" class="aj-card aj-colapso aj-card--aviso">
            <summary class="aj-row">
              <div class="aj-tile aj-tile--warn"><i class="fas fa-shield-halved"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Cópias de segurança do aparelho</div>
              </div>
              <span class="aj-contagem">{{ s.snapshotsSeguranca.length }}</span>
            </summary>
            <div class="aj-item-corpo aj-item-corpo--solto">
              <p>Elas são criadas sozinhas antes de restaurar pelo servidor ou importar uma cópia manual. Restaurar pergunta se a Caderneta atual fica ou é trocada pela da cópia, e o estado atual também fica guardado.</p>
              <div v-for="snap in s.snapshotsSeguranca" :key="snap.id" class="aj-versao">
                <span class="aj-versao-txt">
                  {{ dataHoraBR(snap.ts) }}
                  <small v-if="snap.motivo">{{ snap.motivo }}</small>
                </span>
                <span class="aj-versao-acoes">
                  <button class="btn btn-secondary btn-sm" @click="confirmarRestaurarSnapshotSeguranca(snap)">Restaurar</button>
                  <button class="btn btn-secondary btn-sm aj-btn-icone" title="Descartar esta cópia" aria-label="Descartar esta cópia" @click="s.descartarSnapshotSeguranca(snap.id)"><i class="fas fa-trash"></i></button>
                </span>
              </div>
            </div>
          </details>
            </div>
          </details>

        </div>

        <p class="aj-rodape">
          Tamanho dos seus dados: {{ s.tamanhoDadosBytes != null ? formatarBytes(s.tamanhoDadosBytes) : 'calculando…' }}
          <template v-if="s.googleDriveConfigured && s.infoBackupDrive"> · {{ formatarBytes(s.infoBackupDrive.tamanhoTotal) }} usados no Drive</template>
        </p>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo aj-grupo-titulo--risco">Zona de risco</h4>
          </div>
          <article class="aj-card aj-card--risco">
            <div class="aj-row">
              <div class="aj-tile aj-tile--risco"><i class="fas fa-trash-can"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Excluir todos os dados</div>
                <div class="aj-row-sub">Remove para sempre receitas, produtos e histórico financeiro. Não dá para desfazer.</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn aj-btn-risco" @click="zerarDados">
                <i class="fas fa-trash-can"></i> Excluir tudo
              </button>
            </div>
          </article>
        </div>
      </section>

      <section v-if="abaAtiva === 'sistema'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Sistema</h3>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Versão e atualização</h4>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-code-branch"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Versão instalada neste aparelho</div>
                <div class="aj-row-sub">
                  <template v-if="commitCurto">Commit <button type="button" class="aj-commit" title="Toque para copiar" @click="copiarCommit">{{ commitCurto }}</button> · </template>v{{ versaoInstalada.versao }}<template v-if="dataBuildTxt"> · publicada em {{ dataBuildTxt }}</template>
                </div>
              </div>
            </div>
            <p v-if="mensagemAtualizacao" class="aj-atualiza" :class="classeAtualizacao" role="status">
              {{ mensagemAtualizacao }}<small v-if="atualizacao.quando"> Verificado às {{ atualizacao.quando }}.</small>
            </p>
            <div class="aj-acoes">
              <button class="btn btn-secondary" :disabled="atualizacao.buscando || atualizacao.forcando" @click="buscarAtualizacao">
                <i class="fas fa-rotate" :class="{ 'fa-spin': atualizacao.buscando }"></i> {{ atualizacao.buscando ? 'Buscando…' : 'Buscar atualização' }}
              </button>
              <button v-if="novaVersao" class="btn btn-primary" @click="aplicarAtualizacao">
                <i class="fas fa-circle-arrow-up"></i> Atualizar agora
              </button>
            </div>
            <details class="aj-atualiza-avancado">
              <summary>O app não atualiza?</summary>
              <p>Isto apaga só a cópia do app guardada no aparelho e recarrega com a versão publicada. Seus dados não são apagados. Precisa de internet.</p>
              <button class="btn btn-secondary" :disabled="atualizacao.buscando || atualizacao.forcando" @click="forcarAtualizacao">
                <i class="fas fa-bolt"></i> {{ atualizacao.forcando ? 'Atualizando…' : 'Forçar atualização completa' }}
              </button>
            </details>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Avançado</h4>
          </div>
          <!-- Infraestrutura do dono (tokens de publicação/servidor): recolhida
               atrás do modo avançado, fora da vista do uso normal/SaaS. Quem
               cuida da infraestrutura abre aqui e depois o cartão que quer. -->
          <details class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-lock"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Modo avançado do dono</div>
                <div class="aj-row-sub">Publicação do cardápio, servidor, cópias no Drive e diagnóstico. Só para quem cuida da infraestrutura.</div>
              </div>
            </summary>
            <div class="aj-outras">
          <!-- Publicação no servidor (Cloudflare D1): único caminho de publicação -->
          <details class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-server"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Servidor do Cardápio (D1)</div>
                  <span class="aj-pill" :class="d1Configurado(d1) ? 'aj-pill--ok' : 'aj-pill--off'">{{ d1Configurado(d1) ? 'Ligado' : 'Desligado' }}</span>
                </div>
              </div>
            </summary>
            <div class="aj-form">
              <CampoTexto id="aj-token-d1" v-model="d1.token" rotulo="Chave de administrador" tipo="password" placeholder="mesma chave do ADMIN_TOKEN" autocomplete="off"
                dica="Sem esta chave o cardápio não publica e não há link para o cliente. Ela também dá acesso aos pedidos do site: não compartilhe. Fica só neste aparelho, fora do backup." />
              <button class="btn btn-secondary" :class="{ 'is-sujo': d1Sujo }" :disabled="d1Testando || !d1Sujo" @click="salvarServidor">
                <i class="fas" :class="d1Sujo ? 'fa-floppy-disk' : 'fa-check'"></i>
                {{ d1Testando ? 'Testando…' : d1Sujo ? 'Salvar e testar • alterações não salvas' : 'Servidor salvo' }}
              </button>
            </div>
          </details>
            <!-- Erros capturados neste aparelho (diagnóstico local) -->
            <details class="aj-card aj-colapso" @toggle="e => { if (e.target.open) recarregarErros() }">
              <summary class="aj-row">
                <div class="aj-tile"><i class="fas fa-bug"></i></div>
                <div class="aj-row-txt">
                  <div class="aj-row-titulo">Erros recentes neste aparelho</div>
                  <div class="aj-row-sub">{{ errosRecentes.length ? `${errosRecentes.length} registro(s), só neste aparelho` : 'Nenhum erro registrado' }}</div>
                </div>
                <span v-if="errosRecentes.length" class="aj-contagem">{{ errosRecentes.length }}</span>
              </summary>
              <div class="aj-item-corpo aj-item-corpo--solto">
                <p v-if="!errosRecentes.length">Nenhum erro por aqui. Se algo quebrar neste aparelho, o registro aparece nesta lista.</p>
                <template v-else>
                  <div v-for="(erro, i) in errosRecentes" :key="i" class="aj-erro">
                    <span class="aj-erro-quando">{{ dataHoraBR(erro.quando) }} · {{ erro.origem }}</span>
                    <span class="aj-erro-msg">{{ erro.mensagem }}</span>
                  </div>
                  <div class="aj-acoes">
                    <button class="btn btn-secondary" @click="copiarErros"><i class="fas fa-copy"></i> Copiar relatório</button>
                    <button class="btn btn-secondary" @click="apagarErros"><i class="fas fa-trash"></i> Limpar</button>
                  </div>
                </template>
              </div>
            </details>
            <!-- Cópias na área oculta do Drive: conectar só pra listar/excluir -->
            <GerenciarCopiasDrive />
            </div>
          </details>
        </div>
        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Sobre o ChocoBete</h4>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-mobile-screen" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Aplicativo</div>
                <div class="aj-row-sub">Vue 3, Pinia e Vite</div>
              </div>
            </div>
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-wifi" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Instalação e uso offline</div>
                <div class="aj-row-sub">PWA com Workbox</div>
              </div>
            </div>
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-database" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Dados no aparelho</div>
                <div class="aj-row-sub">IndexedDB (Dexie) e localStorage</div>
              </div>
            </div>
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-cloud" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Nuvem</div>
                <div class="aj-row-sub">Cloudflare Pages Functions, D1 e R2</div>
              </div>
            </div>
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-file-pdf" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">PDF e arquivos</div>
                <div class="aj-row-sub">jsPDF e FileSaver</div>
              </div>
            </div>
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-icons" aria-hidden="true"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Ícones</div>
                <div class="aj-row-sub">Font Awesome</div>
              </div>
            </div>
          </article>
          <div class="version-info">ChocoBete v{{ versaoInstalada.versao }}</div>
        </div>
      </section>

        <PinDialog v-if="criandoPin" modo="criar" :titulo="pinExiste ? 'Novo PIN do Admin' : 'Crie um PIN de Admin'" subtitulo="De 4 a 6 números." @ok="aoSalvarPin" @cancelar="criandoPin = false" />
        <div v-if="editandoAparelho" class="aj-aparelho-ov">
          <ConfigurarAparelho edicao @pronto="editandoAparelho = false" @cancelar="editandoAparelho = false" />
        </div>
        <AjusteImpressaoModal v-if="modalImpressao" @close="fecharModalImpressao" @mudou="atualizarResumoImpressao" />

    </div>

    <!-- ── Modal de Conta Bancária ── -->
    <BaseModal v-if="modalConta" :title="formConta.id ? 'Editar Conta' : 'Nova Conta'" @close="modalConta = false">
      <div class="form-section">
        <CampoTexto v-model="formConta.nome" rotulo="Nome da Conta" placeholder="Ex: PagBank Empresa" />
        <CampoSelecao v-model="formConta.banco" rotulo="Banco" :opcoes="OPCOES_BANCO" />
        <CampoTexto v-model="formConta.titular" rotulo="Titular" placeholder="Ex: Elisabete" />
        <!-- Natureza não migra: a opção "Escolha uma opção" é disabled
             e a nota tem negrito — o CampoSelecao não tem nenhum dos dois. -->
        <div class="fg">
          <label class="label" for="aj-conta-natureza">Esta conta é da empresa ou pessoal?</label>
          <select id="aj-conta-natureza" v-model="formConta.natureza" class="input">
            <option value="" disabled>Escolha uma opção</option>
            <option value="empresarial">Empresa</option>
            <option value="pessoal">Pessoal</option>
          </select>
          <span class="aj-nota">Isso decide como o Pix recebido é classificado ao importar o extrato: na conta da <strong>empresa</strong>, ele entra direto como Receita de Vendas; na <strong>pessoal</strong>, o que o app não reconhecer vai para “A classificar”, para você revisar depois.</span>
        </div>
        <CampoTexto v-model="formConta.papel" rotulo="Papel da Conta" placeholder="Ex: Recebimento de vendas" />
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="modalConta = false">Cancelar</button>
        <button class="btn btn-primary" :disabled="!formConta.nome || !formConta.natureza" @click="salvarConta">Salvar</button>
      </template>
    </BaseModal>

    <BaseModal v-if="modalCategoria" :title="formCategoria.nomeOriginal ? 'Editar Categoria' : 'Nova Categoria'" @close="modalCategoria = false">
      <div class="form-section">
        <CampoTexto v-model="formCategoria.nome" rotulo="Nome" placeholder="Ex: Insumos e Matéria-Prima" />
        <CampoTexto v-model="formCategoria.grupo" rotulo="Grupo" placeholder="Ex: Negócio" list="grupos-categoria" />
        <datalist id="grupos-categoria">
          <option v-for="g in gruposCategorias" :key="g.nome" :value="g.nome" />
        </datalist>
        <CampoSelecao v-model="formCategoria.natureza" rotulo="Natureza" :opcoes="OPCOES_NATUREZA_CATEGORIA" />
        <!-- Desenho da categoria não migra: grade de botões, sem peça equivalente. -->
        <div class="fg">
          <span class="label">Desenho da categoria <span class="label-opt">(opcional)</span></span>
          <div class="aj-icones" role="group" aria-label="Escolher o desenho da categoria">
            <button v-for="ic in ICONES_CATEGORIA" :key="ic.valor" type="button" class="aj-icone-opcao"
              :class="{ 'is-ativa': iconeCategoriaAtivo(ic.valor) }" :aria-pressed="iconeCategoriaAtivo(ic.valor)"
              @click="formCategoria.icon = ic.valor">
              <i class="fas" :class="ic.valor || 'fa-tag'" aria-hidden="true"></i>
              <span>{{ ic.nome }}</span>
            </button>
            <!-- Desenho antigo fora da lista: continua valendo, sem precisar trocar -->
            <button v-if="iconeCategoriaForaDaLista" type="button" class="aj-icone-opcao is-ativa"
              aria-pressed="true" @click="formCategoria.icon = iconeCategoriaForaDaLista">
              <i class="fas" :class="iconeCategoriaForaDaLista" aria-hidden="true"></i>
              <span>Atual</span>
            </button>
          </div>
          <span class="aj-nota">Toque num desenho para escolher. É só para reconhecer a categoria na lista — sem escolher, fica a etiqueta padrão.</span>
        </div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="modalCategoria = false">Cancelar</button>
        <button class="btn btn-primary" :disabled="!formCategoria.nome" @click="salvarCategoriaModal">Salvar</button>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import TelaHeader from '../components/TelaHeader.vue'
import { ref, reactive, watch, computed, onMounted, onBeforeUnmount } from 'vue'
import { useStore } from '../store.js'
import { maskCpf, maskCnpj, maskCnae, maskTelefone, processarLogo, getMesRef, dataHoraBR, formatarBytes } from '../utils.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { useTabScroll } from '../composables/useTabScroll.js'
import { useVoltarAndroid } from '../composables/useVoltarAndroid.js'
import { normalizarInstagram } from '../services/contatoService.js'
import { TIPOS_CHAVE_PIX, normalizarChavePix, mascararChavePix } from '../services/pixService.js'
import { 
  getTaxas, 
  salvarTaxas,
  getModoLancamentoCaderneta,
  salvarModoLancamentoCaderneta
} from '../composables/useCaderneta.js'
import { carregarConfigD1, salvarConfigD1, testarConexaoD1, d1Configurado } from '../services/d1Publish.js'
import { versaoInstalada, dataBuild, descreverFalhaVersao } from '../services/versaoApp.js'
import { lerErros, limparErros } from '../services/erros.js'
import { novaVersao, buscarAtualizacaoAgora, aplicarAtualizacao, forcarAtualizacaoCompleta } from '../services/atualizacaoApp.js'
import { statusBackupLocal, escolherPastaBackupLocal, reautorizarPastaBackupLocal, desconectarPastaBackupLocal } from '../services/localBackup.js'
import BaseModal from '../components/BaseModal.vue'
import CampoTexto from '../components/ui/CampoTexto.vue'
import CampoNumero from '../components/ui/CampoNumero.vue'
import CampoSelecao from '../components/ui/CampoSelecao.vue'
import PinDialog from '../components/PinDialog.vue'
import ConfigurarAparelho from './ConfigurarAparelho.vue'
import { aparelho, temPin, removerPin } from '../store/aparelho.js'
import AjusteImpressaoModal from '../components/AjusteImpressaoModal.vue'
import SyncServidorPiloto from '../components/SyncServidorPiloto.vue'
import ConflitosSync from '../components/ConflitosSync.vue'
import AparelhosServidor from '../components/AparelhosServidor.vue'
import GerenciarCopiasDrive from '../components/GerenciarCopiasDrive.vue'
import { lerMetodo, lerCalibracao, carregarPrefsEtiquetas, calibracaoAtiva } from '../composables/useEtiquetasPdf.js'

const s = useStore()
const confirmar = useAppConfirm()

// ── Erros capturados neste aparelho ──
const errosRecentes = ref(lerErros())
function recarregarErros() { errosRecentes.value = lerErros() }
async function copiarErros() {
  const relatorio = errosRecentes.value
    .map(e => `${dataHoraBR(e.quando)} · ${e.origem} · ${e.mensagem}`)
    .join('\n')
  try {
    await navigator.clipboard.writeText(relatorio)
    s.notify('Relatório de erros copiado.')
  } catch {
    s.notify('Não consegui copiar neste aparelho.', 'error')
  }
}
function apagarErros() {
  limparErros()
  errosRecentes.value = []
  s.notify('Erros apagados deste aparelho.')
}
const modoLancamentoCaderneta = ref('categorias')
getModoLancamentoCaderneta().then(modo => { modoLancamentoCaderneta.value = modo })
async function alterarModoLancamentoCaderneta(modo) {
  modoLancamentoCaderneta.value = modo
  await salvarModoLancamentoCaderneta(modo)
  await s.syncImediato()
}

// ── Este aparelho / PIN do Admin ──
const editandoAparelho = ref(false)
// "Voltar" do Android cancela a edição do aparelho (modais de Ajustes são BaseModal/PinDialog).
useVoltarAndroid(editandoAparelho, () => { editandoAparelho.value = false })
const criandoPin = ref(false)
const pinExiste = ref(false)
temPin().then(v => { pinExiste.value = v })
async function aoSalvarPin() {
  criandoPin.value = false
  pinExiste.value = await temPin()
  s.notify('PIN salvo')
}
async function tirarPin() {
  const ok = await confirmar.ask('Sem PIN, qualquer pessoa consegue abrir a área do Admin num aparelho Vendedor. Remover mesmo assim?', { title: 'Remover o PIN?', confirmLabel: 'Remover', type: 'warning' })
  if (!ok) return
  await removerPin()
  pinExiste.value = false
  s.syncImediato()
  s.notify('PIN removido')
}
const company = reactive({ ...s.company })
// Máscara da chave Pix conforme o tipo, aplicada a cada tecla.
function maskChavePix(tipo, v) {
  switch (tipo) {
    case 'cpf':  return maskCpf(v)
    case 'cnpj': return maskCnpj(v)
    case 'email': return String(v || '').replace(/\s/g, '').toLowerCase()
    case 'aleatoria': return String(v || '').toLowerCase().replace(/[^0-9a-f-]/g, '').slice(0, 36)
    default: return maskTelefone(v)
  }
}
function onInputChavePix(e) {
  const v = maskChavePix(company.chave_pix_tipo, e.target.value)
  e.target.value = v          // garante que um caractere recusado não fique na tela
  company.chave_pix = v
}
const chavePixAjustesValida = computed(() => normalizarChavePix(company.chave_pix_tipo || 'telefone', company.chave_pix))
const perfilConfig = reactive(JSON.parse(JSON.stringify(s.perfis)))

// ── Modelo de salvar coerente (auditoria UX rodada 2, item 13) ──
// Seções com selo "Salva na hora" gravam no toque. As de formulário só
// gravam no botão, que mostra o estado sujo. Para saber o que está sujo,
// guardamos a última cópia salva (base) de cada formulário manual; a
// sincronização vinda da store NUNCA sobrescreve campo editado e não salvo.
const copiaAjustes = (v) => JSON.parse(JSON.stringify(v ?? null))
const difereAjustes = (a, b) => JSON.stringify(a) !== JSON.stringify(b)
const companyBase = ref(copiaAjustes(s.company))
const perfisBase = ref(copiaAjustes(s.perfis))
function mesclarSemDescartar(formulario, base, novoValor) {
  for (const chave of Object.keys(novoValor || {})) {
    // Campo não editado localmente acompanha a store; campo sujo fica como
    // a pessoa deixou (a base antiga mantém o estado "não salvo" visível).
    if (!difereAjustes(formulario[chave], base.value[chave])) {
      formulario[chave] = copiaAjustes(novoValor[chave])
      base.value[chave] = copiaAjustes(novoValor[chave])
    }
  }
}
const modoCompras = ref(s.modoListaCompras)
watch(() => s.modoListaCompras, (v) => { modoCompras.value = v })
function alterarModoCompras(modo) {
  modoCompras.value = modo
  s.saveModoListaCompras(modo)
}
const descricoesPerfil = {
  ym: 'Acesso a todas as telas',
  bete: 'Somente a área de Vendas'
}
const notasPerfil = {
  ym: 'Acessa tudo. Na área de Vendas só consulta (não envia alterações), para não conflitar com o banco que vai para o Google Drive.',
  bete: 'Entra apenas na área de Vendas (Caderneta): fiados, clientes e entregas.'
}

// ── Versão e atualização do app ──
const commitCurto = (versaoInstalada.commit || '').slice(0, 7)
const dataBuildTxt = dataBuild(versaoInstalada)
const atualizacao = reactive({ buscando: false, forcando: false, estado: '', publicada: null, quando: '', motivo: '', status: 0 })

const mensagemAtualizacao = computed(() => {
  const nova = atualizacao.publicada?.commit ? ` (commit ${atualizacao.publicada.commit.slice(0, 7)})` : ''
  switch (atualizacao.estado) {
    case 'offline': return 'Sem internet. Conecte e tente de novo.'
    case 'erro': return descreverFalhaVersao(atualizacao.motivo, atualizacao.status)
    case 'nova': return `Nova versão pronta${nova}. Toque em "Atualizar agora".`
    case 'diferente': return `Há uma versão mais nova publicada${nova}, mas ela ainda não terminou de chegar neste aparelho. Aguarde alguns segundos e busque de novo; se continuar assim, use "Forçar atualização completa".`
    case 'atualizado': return 'Você está na versão mais recente.'
    default: return ''
  }
})
const classeAtualizacao = computed(() => (
  atualizacao.estado === 'atualizado' ? 'aj-atualiza--ok'
    : ['nova', 'diferente'].includes(atualizacao.estado) ? 'aj-atualiza--nova'
      : 'aj-atualiza--aviso'
))

async function buscarAtualizacao() {
  if (atualizacao.buscando || atualizacao.forcando) return
  atualizacao.buscando = true
  try {
    const r = await buscarAtualizacaoAgora()
    atualizacao.estado = r.estado
    atualizacao.publicada = r.publicada
    atualizacao.motivo = r.motivo || ''
    atualizacao.status = r.status || 0
    atualizacao.quando = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  } catch {
    atualizacao.estado = 'erro'
  } finally {
    atualizacao.buscando = false
  }
}

async function forcarAtualizacao() {
  if (atualizacao.buscando || atualizacao.forcando) return
  const ok = await useAppConfirm().ask('O app apaga a cópia guardada de si mesmo e recarrega já com a versão publicada. Seus dados (pedidos, receitas, financeiro) NÃO são apagados.\n\nPrecisa de internet.', { title: 'Forçar atualização completa?', confirmLabel: 'Atualizar', type: 'warning' })
  if (!ok) return
  atualizacao.forcando = true
  try {
    await forcarAtualizacaoCompleta() // recarrega a página se der certo
  } catch (err) {
    atualizacao.forcando = false
    s.notify(err?.message || 'Não consegui forçar a atualização agora.', 'error')
  }
}

async function copiarCommit() {
  try {
    await navigator.clipboard.writeText(commitCurto)
    s.notify(`Commit ${commitCurto} copiado.`)
  } catch {
    s.notify(`Não consegui copiar. Commit: ${commitCurto}`, 'error')
  }
}

// ── Publicação no servidor (D1) ──
// Único caminho de publicação: sem chave salva aqui, o cardápio não
// publica e não há link do cliente (o app avisa onde configurar).
const d1 = reactive({ token: '' })
const d1Testando = ref(false)
const d1BaseToken = ref('')
carregarConfigD1().then(cfg => {
  if (d1.token === d1BaseToken.value) Object.assign(d1, cfg) // não descarta chave já digitada
  d1BaseToken.value = cfg.token || ''
}).catch(() => {})

async function salvarServidor() {
  const token = String(d1.token || '').trim()
  if (token && token.length < 32) {
    s.notify('O token precisa ter pelo menos 32 caracteres. Gere um com: openssl rand -hex 32', 'warning')
    return
  }
  d1.token = token
  const anterior = await carregarConfigD1().catch(() => ({ token: '' }))
  await salvarConfigD1({ token })
  d1BaseToken.value = token
  if (!token) {
    // Desconectar este aparelho não tira o cardápio do ar: o que já foi
    // publicado continua no servidor; só não dá pra publicar/buscar
    // pedidos daqui até colar a chave de novo.
    s.notify(d1Configurado(anterior)
      ? 'Servidor desconectado neste aparelho. O cardápio já publicado continua no ar; para publicar de novo, cole a chave aqui.'
      : 'Publicação no servidor não configurada: sem a chave, o cardápio não publica nem gera link.', 'warning')
    return
  }
  d1Testando.value = true
  try {
    await testarConexaoD1({ token })
    s.notify('Servidor conectado! O cardápio agora é publicado nele.')
  } catch (err) {
    s.notify((err?.message || 'Não consegui falar com o servidor.') + ' (token salvo mesmo assim)', 'warning')
  } finally {
    d1Testando.value = false
  }
}

// 🔄 Sincroniza o formulário local quando os dados são carregados do banco (Store Init)
// Isso evita que a tela mostre dados padrão caso o banco demore a responder
watch(() => s.company, (novoValor) => {
  // Um switch "salva na hora" (ou a sincronização) não pode apagar o que a
  // pessoa digitou e ainda não salvou em outra seção.
  if (novoValor) mesclarSemDescartar(company, companyBase, novoValor)
}, { deep: true, immediate: true })

const abaAtiva = ref('perfil')

// ── Impressão de etiquetas (por aparelho) ─────────────────────────
// Só o resumo mora aqui; escolher a forma e calibrar é feito no AjusteImpressaoModal.
const modalImpressao = ref(false)
const resumoImpressao = reactive({ metodo: lerMetodo(), direta: false, pdf: false, algumAjuste: false })
function atualizarResumoImpressao() {
  resumoImpressao.metodo = lerMetodo()
  resumoImpressao.direta = calibracaoAtiva(lerCalibracao('direta'))
  resumoImpressao.pdf = calibracaoAtiva(lerCalibracao('pdf'))
  resumoImpressao.algumAjuste = resumoImpressao.direta || resumoImpressao.pdf
}
function fecharModalImpressao() {
  modalImpressao.value = false
  atualizarResumoImpressao()
}
// Lê o que está salvo no banco do aparelho (o ajuste fica lá, não só na memória da tela)
onMounted(async () => {
  await carregarPrefsEtiquetas()
  atualizarResumoImpressao()
})
// Estado geral: regra única servidor-primeiro (modules/alertaBackup.js)
const statusBackup = computed(() => s.segurancaDados?.nivel === 'aviso' ? 'warn' : 'ok')
const abrirConflitosSignal = ref(0)

async function confirmarRestaurarSnapshotSeguranca(snap) {
  // A escolha (manter a Caderneta atual ou trocar tudo pela cópia, com as
  // contagens dos dois lados) é feita dentro de restaurarSnapshotSeguranca.
  const res = await s.restaurarSnapshotSeguranca(snap?.id)
  if (!res.ok && !res.cancelado) s.notify?.(res.erro || 'Não foi possível restaurar a cópia local.', 'error')
}

// ── Pasta de backup automático (File System Access) ──
const backupLocal = reactive({ suportado: false, configurada: false, nome: null, permissao: null, ultimo: null })
async function atualizarBackupLocal() {
  Object.assign(backupLocal, await statusBackupLocal())
}
async function escolherPastaLocal() {
  try {
    await escolherPastaBackupLocal()
    await s.salvarBackupLocalAgora({ forcar: true })
    s.notify?.('Pasta de backup configurada!')
  } catch (e) {
    if (e?.name !== 'AbortError') s.notify?.(e?.message || 'Não foi possível configurar a pasta.', 'error')
  }
  await atualizarBackupLocal()
}
async function reautorizarPastaLocal() {
  try {
    await reautorizarPastaBackupLocal()
    await s.salvarBackupLocalAgora({ forcar: true })
  } catch (e) {
    s.notify?.(e?.message || 'Não foi possível autorizar a pasta.', 'error')
  }
  await atualizarBackupLocal()
}
async function gravarPastaLocalAgora() {
  await s.salvarBackupLocalAgora({ forcar: true })
  await atualizarBackupLocal()
  s.notify?.('Backup gravado na pasta.')
}
async function desconectarPastaLocal() {
  await desconectarPastaBackupLocal()
  await atualizarBackupLocal()
}
const { stripEl: abaStripEl, setTabRef: setAbaRef } = useTabScroll(abaAtiva)
const menus = [
  { id: 'perfil',     label: 'Negócio',    icon: 'fas fa-id-card' },
  { id: 'vendas',     label: 'Operação',     icon: 'fas fa-bag-shopping' },
  { id: 'aparelho',   label: 'Aparelho',   icon: 'fas fa-mobile-screen' },
  { id: 'financeiro', label: 'Financeiro', icon: 'fas fa-university' },
  { id: 'backup',     label: 'Dados',      icon: 'fas fa-cloud-arrow-up' },
  { id: 'sistema',    label: 'Sistema',    icon: 'fas fa-gears' }
]

watch(() => s.perfis, (novoValor) => {
  if (novoValor) mesclarSemDescartar(perfilConfig, perfisBase, novoValor)
}, { deep: true })

function salvarPerfis() {
  s.savePerfis(JSON.parse(JSON.stringify(perfilConfig)))
  perfisBase.value = copiaAjustes(perfilConfig)
  s.notify('Perfis salvos com sucesso!')
}

// Carrega a lista de versões anteriores do Drive só quando a pessoa
// realmente abre a aba Backup (não no mount da tela inteira) — evita uma
// chamada ao Drive que a maioria das visitas em Ajustes nem usa.
watch(abaAtiva, (aba) => {
  if (aba !== 'backup') return
  s.medirTamanhoDados()
  s.carregarSnapshotsSeguranca()
  atualizarBackupLocal()
  if (s.googleDriveConfigured) { s.carregarHistoricoDrive(); s.carregarContaGoogle() }
}, { immediate: true })

// Trocar de aba volta ao começo da página
watch(abaAtiva, () => {
  document.querySelector('.main')?.scrollTo({ top: 0 })
}, { flush: 'post' })

// ── Gerenciamento de Contas ──
const modalConta = ref(false)
// Conta nova nasce SEM natureza: a pessoa escolhe Empresa ou Pessoal na
// hora (é isso que decide a classificação do Pix recebido na importação).
// Conta existente abre com a natureza que já tinha — nada muda nela.
const formConta = reactive({ id: null, nome: '', banco: 'pagbank', titular: '', natureza: '', papel: '', arquivada: false, arquivada_em: '' })
const contasAtivas = computed(() => s.contasFinanceiras.filter(c => !c.arquivada))
const contasArquivadas = computed(() => s.contasFinanceiras.filter(c => c.arquivada))
const OPCOES_BANCO = [
  { valor: 'pagbank', rotulo: 'PagBank' },
  { valor: 'itau', rotulo: 'Itaú' },
  { valor: 'bb', rotulo: 'Banco do Brasil' },
  { valor: 'outro', rotulo: 'Outro' }
]

function abrirModalConta(conta = null) {
  if (conta) {
    Object.assign(formConta, JSON.parse(JSON.stringify(conta)))
  } else {
    Object.assign(formConta, { id: null, nome: '', banco: 'pagbank', titular: '', natureza: '', papel: '', arquivada: false, arquivada_em: '' })
  }
  modalConta.value = true
}

// Pedidos de navegação: "Backup" da gaveta Mais áreas abre a aba Dados;
// "Cadastrar conta" (Financeiro/Inteligência vazios) abre Financeiro já
// com o formulário de conta. Fica depois de abrirModalConta pra primeira
// montagem (immediate) não chamar função com refs ainda não criados.
watch(() => s.pedidoNavegacao, () => {
  const pedido = s.consumirPedidoNavegacao('ajustes', ['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor'])
  if (!pedido) return
  if (pedido.modo === 'conflitos') { abaAtiva.value = 'backup'; abrirConflitosSignal.value++ }
  else if (pedido.modo === 'backup' || pedido.modo === 'vendedor') abaAtiva.value = 'backup'
  else if (pedido.modo === 'empresa') abaAtiva.value = 'perfil'
  else if (pedido.modo === 'contas-lista') abaAtiva.value = 'financeiro'
  else { abaAtiva.value = 'financeiro'; abrirModalConta() }
}, { immediate: true })

function salvarConta() {
  if (!formConta.natureza) return // sem escolha Empresa/Pessoal, não salva
  const lista = [...s.contasFinanceiras]
  if (formConta.id) {
    const idx = lista.findIndex(c => c.id === formConta.id)
    if (idx !== -1) lista[idx] = { ...formConta }
  } else {
    lista.push({ ...formConta, id: `cta-${Date.now()}` })
  }
  s.saveContasFinanceiras(lista)
  modalConta.value = false
  s.notify('Conta salva com sucesso!')
}

// ── Taxas da Máquina (usadas na Calculadora da Caderneta da Bete) ──
// Carregadas de cara, junto com o resto dos Ajustes — não é mais um item
// de menu à parte (o cadastro de produtos daqui saiu de uso: a Bete
// agora lança fiado a partir do Cardápio/Receitas, então só a taxa
// continua relevante, e faz mais sentido dentro de Financeiro).
const taxasCaderneta = reactive({ debito: 0, credito_avista: 0 })
const taxasBase = ref({ debito: 0, credito_avista: 0 })
getTaxas().then(t => {
  if (!difereAjustes(taxasCaderneta, taxasBase.value)) Object.assign(taxasCaderneta, t)
  taxasBase.value = copiaAjustes(t)
})

// Estado sujo de cada formulário manual + aviso ao trocar de seção/sair.
const empresaSuja = computed(() => difereAjustes(company, companyBase.value) || difereAjustes(taxasCaderneta, taxasBase.value))
const perfisSujo = computed(() => difereAjustes(perfilConfig, perfisBase.value))
const d1Sujo = computed(() => d1.token !== d1BaseToken.value)
const algumaPendencia = computed(() => empresaSuja.value || perfisSujo.value || d1Sujo.value)
function pendenteNaAba(id) {
  return {
    perfil: empresaSuja.value,
    financeiro: empresaSuja.value,
    aparelho: perfisSujo.value,
    sistema: d1Sujo.value
  }[id] || false
}
async function salvarSecaoAtual() {
  if (abaAtiva.value === 'aparelho') salvarPerfis()
  else if (abaAtiva.value === 'sistema') {
    if (d1Sujo.value) await salvarServidor()
  } else await save()
}
async function trocarAba(id) {
  if (id === abaAtiva.value) return
  if (pendenteNaAba(abaAtiva.value)) {
    const escolha = await confirmar.ask(
      'Você alterou campos nesta seção e ainda não salvou. Salvar antes de trocar? Se trocar sem salvar, as alterações ficam guardadas aqui, marcadas com um ponto no menu, até você voltar e salvar — nada é descartado.',
      { title: 'Alterações não salvas', confirmLabel: 'Salvar e trocar', alternativaLabel: 'Trocar sem salvar', cancelLabel: 'Ficar aqui', type: 'warning', icon: 'fas fa-floppy-disk' }
    )
    if (!escolha) return // saída neutra: fica na seção, sem gravar nem descartar
    if (escolha === true) await salvarSecaoAtual()
  }
  abaAtiva.value = id
}
function avisarAntesDeSair(evento) {
  if (!algumaPendencia.value) return
  evento.preventDefault()
  evento.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', avisarAntesDeSair))
onBeforeUnmount(() => window.removeEventListener('beforeunload', avisarAntesDeSair))

/**
 * Meta de retirada e Giro de Segurança são "versionados": mudar o valor
 * hoje não pode alterar como os meses já passados aparecem no relatório
 * (Financeiro > Meta de Retirada). Em vez de guardar só o valor atual,
 * guardamos também um histórico de quando cada mudança aconteceu — assim
 * o sistema sabe qual valor valia em cada mês. Só grava um novo registro
 * quando o valor realmente muda (não em todo salvar).
 */
function proximoHistorico(historicoAntigo, valorAntigo, valorNovo, mesAtual) {
  if (valorNovo === valorAntigo) return historicoAntigo || []
  const lista = Array.isArray(historicoAntigo) ? [...historicoAntigo] : []
  if (!lista.length) {
    // Primeira mudança registrada: preserva o valor que já valia antes de
    // agora, pra não "reescrever" os meses já passados.
    lista.push({ mes: '01/2000', valor: valorAntigo })
  }
  const idx = lista.findIndex(h => h.mes === mesAtual)
  if (idx >= 0) lista[idx] = { mes: mesAtual, valor: valorNovo }
  else lista.push({ mes: mesAtual, valor: valorNovo })
  return lista
}

async function save() {
  const mesAtual = getMesRef(new Date().toISOString().slice(0, 10))
  company.meta_salario_historico = proximoHistorico(
    s.company.meta_salario_historico, s.company.meta_salario_mensal, company.meta_salario_mensal, mesAtual
  )
  company.reserva_operacional_historico = proximoHistorico(
    s.company.reserva_operacional_historico, s.company.reserva_operacional_fixa, company.reserva_operacional_fixa, mesAtual
  )
  s.saveCompany({ ...company, mostrar_hora_venda: s.company.mostrar_hora_venda })
  await salvarTaxas({ ...taxasCaderneta })
  company.mostrar_hora_venda = s.company.mostrar_hora_venda
  companyBase.value = copiaAjustes(company)
  taxasBase.value = copiaAjustes(taxasCaderneta)
  s.notify('Alterações salvas com sucesso!')
}

async function onLogoSelecionado(evento) {
  const arquivo = evento.target.files?.[0]
  evento.target.value = ''
  if (!arquivo) return
  try {
    const dataUrl = await processarLogo(arquivo)
    company.logo = dataUrl
    companyBase.value.logo = dataUrl
    s.saveCompany({ logo: dataUrl })
    s.notify('Logotipo atualizado!')
  } catch (err) {
    s.notify(err.message || 'Não foi possível processar a imagem.', 'error')
  }
}

// Sem escolha manual o nome aparece (o logo padrão é só o emblema, sem texto); desligue se o seu logotipo já traz o nome escrito.
const mostrarNomeLogo = computed(() => s.company.mostrar_nome_logo ?? true)
function alternarNomeLogo(ligado) {
  company.mostrar_nome_logo = ligado
  companyBase.value.mostrar_nome_logo = ligado
  s.saveCompany({ mostrar_nome_logo: ligado })
}
function alternarHoraVenda(ligado) {
  company.mostrar_hora_venda = ligado
  companyBase.value.mostrar_hora_venda = ligado
  s.saveCompany({ mostrar_hora_venda: ligado })
}

function removerLogo() {
  company.logo = null
  companyBase.value.logo = null
  s.saveCompany({ logo: null })
  s.notify('Logotipo personalizado removido — voltou ao logo padrão da ChocoBete.')
}

// ── Categorias Financeiras ──
const gruposCategorias = computed(() => {
  const map = new Map()
  s.categoriasFinanceiro.forEach(cat => {
    if (!map.has(cat.grupo)) map.set(cat.grupo, { nome: cat.grupo, categorias: [] })
    map.get(cat.grupo).categorias.push(cat)
  })
  return [...map.values()]
})

function labelNaturezaCategoria(natureza) {
  return { entrada: 'Entrada', operacional: 'Operacional', pessoal: 'Pessoal', interna: 'Interna' }[natureza] || natureza
}

const modalCategoria = ref(false)
const formCategoria = reactive({ nomeOriginal: null, nome: '', grupo: 'Negócio', natureza: 'operacional', icon: '' })
const OPCOES_NATUREZA_CATEGORIA = [
  { valor: 'entrada', rotulo: 'Entrada (receita)' },
  { valor: 'operacional', rotulo: 'Operacional (custo do negócio)' },
  { valor: 'pessoal', rotulo: 'Pessoal' },
  { valor: 'interna', rotulo: 'Interna (transferência)' }
]

// Desenhos para escolher tocando (sem digitar código nenhum). São os mesmos
// que as categorias padrão já usam, então todos existem na fonte de ícones.
// O valor guardado continua sendo o de sempre ('' = etiqueta padrão).
const ICONES_CATEGORIA = [
  { valor: '', nome: 'Padrão' },
  { valor: 'fa-cookie', nome: 'Biscoito' },
  { valor: 'fa-box', nome: 'Caixa' },
  { valor: 'fa-car', nome: 'Carro' },
  { valor: 'fa-house', nome: 'Casa' },
  { valor: 'fa-bolt', nome: 'Energia' },
  { valor: 'fa-fire', nome: 'Gás' },
  { valor: 'fa-wifi', nome: 'Internet' },
  { valor: 'fa-utensils', nome: 'Comida' },
  { valor: 'fa-heart-pulse', nome: 'Saúde' },
  { valor: 'fa-shirt', nome: 'Roupa' },
  { valor: 'fa-credit-card', nome: 'Cartão' },
  { valor: 'fa-piggy-bank', nome: 'Cofrinho' },
  { valor: 'fa-receipt', nome: 'Recibo' },
  { valor: 'fa-arrow-trend-up', nome: 'Receita' },
  { valor: 'fa-hand-holding-dollar', nome: 'Dinheiro' },
  { valor: 'fa-building', nome: 'Prédio' },
  { valor: 'fa-mask', nome: 'Lazer' },
  { valor: 'fa-arrow-right-arrow-left', nome: 'Troca' },
  { valor: 'fa-circle-question', nome: 'Dúvida' }
]
// '' e 'fa-tag' desenham a mesma etiqueta: os dois acendem o "Padrão".
function iconeCategoriaAtivo(valor) {
  const atual = formCategoria.icon || ''
  return valor === '' ? (atual === '' || atual === 'fa-tag') : atual === valor
}
const iconeCategoriaForaDaLista = computed(() => {
  const atual = (formCategoria.icon || '').trim()
  return atual && atual !== 'fa-tag' && !ICONES_CATEGORIA.some(ic => ic.valor === atual) ? atual : ''
})

function abrirModalCategoria(cat = null) {
  if (cat) {
    Object.assign(formCategoria, { nomeOriginal: cat.nome, nome: cat.nome, grupo: cat.grupo, natureza: cat.natureza, icon: cat.icon || '' })
  } else {
    Object.assign(formCategoria, { nomeOriginal: null, nome: '', grupo: 'Negócio', natureza: 'operacional', icon: '' })
  }
  modalCategoria.value = true
}

async function salvarCategoriaModal() {
  await s.salvarCategoriaFinanceiro(
    { nome: formCategoria.nome.trim(), grupo: formCategoria.grupo.trim() || 'Negócio', natureza: formCategoria.natureza, icon: formCategoria.icon.trim() },
    formCategoria.nomeOriginal
  )
  modalCategoria.value = false
}

async function confirmarExclusaoCategoria(cat) {
  const ok = await confirmar.ask(
    `Deseja excluir a categoria "${cat.nome}"? Lançamentos que já usam essa categoria serão movidos para "Outras Despesas"/"Outras Receitas" (nada é apagado).`,
    { title: 'Excluir Categoria', confirmLabel: 'Excluir', type: 'danger' }
  )
  if (ok) await s.excluirCategoriaFinanceiro(cat.nome)
}

async function confirmarRestaurarCategorias() {
  const ok = await confirmar.ask(
    'Isso substitui suas categorias personalizadas pela lista padrão do app. Lançamentos existentes não são apagados, mas podem ficar com uma categoria que não existe mais na lista até você reclassificá-los. Continuar?',
    { title: 'Restaurar Categorias Padrão', confirmLabel: 'Restaurar', type: 'warning' }
  )
  if (ok) await s.restaurarCategoriasFinanceiroPadrao()
}

const NOMES_BANCO = { pagbank: 'PagBank', itau: 'Itaú', bb: 'Banco do Brasil', outro: 'Outro banco' }
function nomeBanco(banco) { return NOMES_BANCO[banco] || 'Outro banco' }
function nomeNatureza(natureza) { return natureza === 'empresarial' ? 'Empresa' : natureza === 'pessoal' ? 'Pessoal' : (natureza || '') }

async function arquivarConta(conta) {
  const ok = await confirmar.ask(
    `Arquivar "${conta.nome}"? Ela some do importar e das escolhas do dia a dia, mas o histórico e o MEI dos meses passados ficam intactos. Dá para restaurar quando quiser, aqui em Contas arquivadas.`,
    { title: 'Arquivar conta', confirmLabel: 'Arquivar', icon: 'fas fa-box-archive' }
  )
  if (!ok) return
  s.arquivarContaFinanceira(conta.id, true)
  s.notify('Conta arquivada. Histórico guardado.')
}

function restaurarConta(conta) {
  s.arquivarContaFinanceira(conta.id, false)
  s.notify('Conta de volta às ativas.')
}

async function removerConta(conta) {
  const ok = await confirmar.ask('Deseja excluir esta conta bancária? Lançamentos vinculados a ela não serão apagados.', {
    title: 'Excluir Conta',
    confirmLabel: 'Excluir',
    type: 'danger'
  })
  if (ok) {
    s.saveContasFinanceiras(s.contasFinanceiras.filter(c => c.id !== conta.id))
    s.notify('Conta removida!')
  }
}

async function reclassificarLancamentos() {
  s.loading = true
  try {
    const total = await s.reclassificarTodosFinanceiro()
    if (total > 0) s.notify(`${total} lançamentos atualizados!`)
  } finally {
    s.loading = false
  }
}

async function zerarDados() {
  const ok = await confirmar.ask('ATENÇÃO: Todos os produtos, receitas, produções e dados financeiros serão apagados permanentemente. Deseja continuar?', {
    title: 'Zerar Banco de Dados',
    confirmLabel: 'Excluir tudo',
    type: 'danger'
  })
  if (ok) {
    s.notify('Função de reset total bloqueada nesta versão por segurança.', 'warning')
  }
}
</script>

<style scoped>
.tab-ajustes { padding-bottom: 120px; background: var(--bg); }
/* Cabeçalho (título + navegação por Setores) agora usa .tab-hdr/.aba-nav
   globais (main.css) — mesmo padrão do resto do app, sem overrides locais.
   Só zera o padding de baixo do .tab-hdr aqui, porque o menu de abas é o
   último elemento dentro dele (sem isso sobrava um respiro embaixo do menu,
   igual foi ajustado no Financeiro). */
.tab-ajustes .tab-hdr { padding-bottom: 0; }
.ajustes-content { padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.fade-in { animation: fadeIn 0.2s ease-out; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
.input-with-prefix { display: flex; align-items: stretch; border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: var(--surface); }
.input-prefix { display: flex; align-items: center; padding: 0 12px; background: var(--bg); border-right: 1px solid var(--border); color: var(--muted); font-size: var(--fs-sm); font-weight: 700; }
.input-with-prefix .input { border: none !important; border-radius: 0 !important; flex: 1; height: 42px; }
.version-info { text-align: center; font-size: var(--fs-sm); color: var(--muted); font-weight: 600; margin-top: 20px; }

/* ══════════════════════════════════════════════════════════════
   Ajustes › Backup e Sistema — um só vocabulário visual
   Espaçamento em múltiplos de 4 (4/8/12/16/24). Cartão = 16px de
   raio; ícone = 12px; botão = 10px. Alvos de toque ≥ 46px.
══════════════════════════════════════════════════════════════ */
.aj-pagina { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 430px; margin: 0 auto; }
.aj-cab { padding: 0 2px; }
.aj-titulo { margin: 0; font-size: var(--fs-3xl); font-weight: 800; line-height: 1.2; color: var(--brown-dark); }
.aj-desc { margin: 4px 0 0; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }

.aj-grupo { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
.aj-grupo-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 2px; }
.aj-selo-auto { display: inline-flex; align-items: center; gap: 5px; flex: 0 1 auto; margin-left: auto; max-width: 100%; padding: 4px 10px; border-radius: var(--r-full); background: var(--green-bg); color: var(--green); font-size: var(--fs-sm); font-weight: 800; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; }
.tab-ajustes .aba-btn { position: relative; }
.aj-aba-dot { position: absolute; top: 6px; right: 6px; width: 9px; height: 9px; border-radius: 50%; background: var(--orange); border: 2px solid var(--surface); }
.aj-salvar:disabled, .aj-form .btn:disabled { opacity: .65; }
.aj-salvar.is-sujo, .aj-form .btn.is-sujo { box-shadow: 0 0 0 3px rgba(217, 119, 6, .25); }
.aj-grupo-titulo { margin: 0; font-size: var(--fs-xl); font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-grupo-titulo--risco { color: var(--red); }
.aj-commit { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .85em; font-weight: 700; padding: 1px 8px; border: 1px solid var(--border); border-radius: var(--r-full); background: var(--cream); color: var(--brown-dark); cursor: pointer; }
.aj-atualiza { margin: 0 16px 14px; padding: 10px 12px; border-radius: var(--r-sm); font-size: var(--fs-md); line-height: 1.4; }
.aj-atualiza small { display: block; margin-top: 2px; opacity: .7; }
.aj-atualiza--ok { background: rgba(46, 125, 50, .1); color: var(--green); }
.aj-atualiza--nova { background: var(--cream); color: var(--brown-dark); font-weight: 600; }
.aj-atualiza--aviso { background: rgba(198, 40, 40, .08); color: var(--red); }
.aj-atualiza-avancado { margin: 4px 16px 16px; font-size: var(--fs-sm); }
.aj-atualiza-avancado summary { cursor: pointer; color: var(--muted); font-weight: 600; }
.aj-atualiza-avancado p { margin: 8px 0; color: var(--muted); }
.aj-grupo-desc { margin: 2px 0 0; font-size: var(--fs-sm); line-height: 1.45; color: var(--muted); }

/* Cartão */
.aj-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg);  overflow: hidden; }
.aj-card--aviso { border-color: var(--orange-dim); background: var(--orange-bg); }
.aj-card--risco { border-color: var(--red-dim); background: #fffafa; }

/* Linha padrão: ícone · texto · (selo) */
.aj-row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 14px; padding: 16px; }
.aj-row-cabeca { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aj-row-txt { flex: 1 1 130px; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.aj-row-titulo { font-size: var(--fs-xl); font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-row-sub { font-size: var(--fs-sm); overflow-wrap: break-word; line-height: 1.45; font-weight: 500; color: var(--muted); overflow-wrap: break-word; }
.aj-row-sub--forte { font-weight: 700; color: var(--text); }
.aj-row-sub--alerta { font-weight: 700; color: var(--erro, #b3261e); }

.aj-tile { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-2xl); transition: background var(--t), color var(--t); }
.aj-tile--on { background: var(--green-bg); color: var(--green); }
.aj-tile--warn { background: var(--surface); color: var(--orange); }
.aj-tile--risco { background: var(--red-bg); color: var(--red); }

/* Selos de estado */
.aj-pill { display: inline-flex; align-items: center; gap: 6px; flex: 0 1 auto; margin-left: auto; max-width: 100%; padding: 5px 11px; border-radius: var(--r-full); font-size: var(--fs-sm); font-weight: 700; line-height: 1.2; white-space: normal; overflow-wrap: normal; word-break: normal; hyphens: none; text-align: center; }
.aj-pill--ok { background: var(--green-bg); color: var(--green); }
.aj-pill--off { background: var(--cream); color: var(--muted); }
.aj-pill--rec, .aj-pill--aviso { background: var(--orange-bg); color: var(--orange); }
.aj-contagem { align-self: center; min-width: 24px; padding: 2px 8px; border-radius: var(--r-full); background: var(--cream); color: var(--brown-mid); font-size: var(--fs-sm); font-weight: 800; text-align: center; }

/* Resumo do backup */
.aj-resumo { display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: var(--r-lg); border: 1px solid var(--border); background: var(--surface);  }
.aj-resumo-icone { width: 48px; height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--cream); color: var(--muted); font-size: var(--fs-3xl); }
.aj-resumo-btn { margin-top: 10px; min-height: 48px; width: 100%; white-space: normal; }
.aj-resumo-titulo { font-size: var(--fs-xl); font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-resumo--off { background: var(--gold-bg); border-color: var(--orange-dim); }
.aj-resumo--off .aj-resumo-icone { background: var(--gold); color: var(--surface); }
.aj-resumo--ok { background: var(--green-bg); border-color: var(--green-dim); }
.aj-resumo--ok .aj-resumo-icone { background: var(--green); color: var(--surface); }
.aj-resumo--warn { background: var(--orange-bg); border-color: var(--orange-dim); }
.aj-resumo--warn .aj-resumo-icone { background: var(--orange); color: var(--surface); }

/* Botões em grade: sempre colunas iguais */
.aj-acoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; padding: 0 16px 16px; }
.aj-acoes .btn { width: 100%; min-height: 46px; padding: 10px 8px; gap: 6px; font-size: var(--fs-md); line-height: 1.25; text-align: center; cursor: pointer; }
.aj-btn-risco { background: transparent; color: var(--red); border: 1.5px solid var(--red); }
.aj-btn-risco:active { background: var(--red-bg); }
.aj-btn-icone { min-width: 38px; padding-left: 0; padding-right: 0; }

/* Itens recolhíveis dentro do cartão */
.aj-item { border-top: 1px solid var(--border); }
.aj-item > summary, .aj-item-btn {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 12px 16px;
  font: inherit; font-size: var(--fs-lg); font-weight: 700; color: var(--brown-mid); text-align: left;
  background: none; border: none; cursor: pointer; list-style: none;
}
.aj-item-btn { border-top: 1px solid var(--border); }
.aj-item-btn--perigo { color: var(--red); }
.aj-item > summary::-webkit-details-marker { display: none; }
.aj-item-icone { width: 20px; text-align: center; font-size: var(--fs-lg); color: var(--muted); }
.aj-item-btn--perigo .aj-item-icone { color: var(--red); }
.aj-item-corpo { display: flex; flex-direction: column; gap: 8px; padding: 0 16px 16px; }
.aj-item-corpo--solto { padding-top: 4px; border-top: 1px solid var(--border); padding-top: 16px; }
.aj-item-corpo p { margin: 0; font-size: var(--fs-sm); line-height: 1.55; color: var(--muted); }

/* Cartão inteiro recolhível (cabeçalho = linha padrão) */
.aj-colapso > summary { list-style: none; cursor: pointer; }
.aj-outras { display: flex; flex-direction: column; gap: 12px; padding: 12px; background: var(--bg); }

.aj-colapso > summary::-webkit-details-marker { display: none; }

/* Seta de abrir/fechar, feita em CSS (não depende de fonte de ícones) */
.aj-item > summary::after, .aj-colapso > summary::after {
  content: ''; flex-shrink: 0; width: 8px; height: 8px; margin: 0 4px 3px 4px;
  border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted);
  align-self: center; transform: rotate(45deg); transition: transform var(--t);
}
.aj-item > summary::after { margin-left: auto; }
.aj-item[open] > summary::after, .aj-colapso[open] > summary::after { transform: rotate(-135deg) translate(-2px, -2px); }
.aj-colapso[open] > summary { border-bottom: 1px solid var(--border); }

/* Versões / cópias */
.aj-versao { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: var(--r-sm); background: var(--bg); font-size: var(--fs-md); font-weight: 600; color: var(--brown-dark); }
.aj-versao-txt { display: flex; flex-direction: column; min-width: 0; }
.aj-versao-txt small { font-size: var(--fs-sm); font-weight: 500; color: var(--muted); }
.aj-versao-acoes { display: flex; gap: 6px; flex-shrink: 0; }
.aj-versao .btn-sm { min-height: 38px; }
.aj-erro { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: var(--r-sm); background: var(--bg); }
.aj-erro-quando { font-size: var(--fs-sm); font-weight: 700; color: var(--muted); }
.aj-erro-msg { font-size: var(--fs-md); color: var(--brown-dark); overflow-wrap: break-word; }

/* Opções de escolha única (radio) */
.aj-opcao {
  display: flex; align-items: center; gap: 14px; width: 100%; min-height: 72px; padding: 14px 16px;
  font: inherit; text-align: left; background: none; border: none; border-top: 1px solid var(--border); cursor: pointer;
  transition: background var(--t);
}
.aj-opcao:first-child { border-top: none; }
.aj-opcao .aj-tile { width: 40px; height: 40px; font-size: var(--fs-xl); }
.aj-opcao.is-ativa { background: var(--cream); }
.aj-opcao.is-ativa .aj-tile { background: var(--brown); color: var(--surface); }
.aj-radio { position: relative; width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); transition: border-color var(--t), background var(--t); }
.aj-radio::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: var(--surface); opacity: 0; transition: opacity var(--t); }
.aj-opcao.is-ativa .aj-radio { border-color: var(--brown); background: var(--brown); }
.aj-opcao.is-ativa .aj-radio::after { opacity: 1; }

/* Grade de desenhos da categoria: tocar para escolher, sem digitar código */
.aj-icones { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 8px; }
.aj-icone-opcao {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px;
  min-height: 60px; padding: 8px 4px; font: inherit; cursor: pointer;
  background: var(--surface); border: 1.5px solid var(--border); border-radius: var(--r-md); color: var(--brown-mid);
}
.aj-icone-opcao i { font-size: var(--fs-2xl); }
.aj-icone-opcao span { font-size: var(--fs-xs); font-weight: 700; line-height: 1.2; text-align: center; }
.aj-icone-opcao.is-ativa { background: var(--cream); border-color: var(--brown); color: var(--brown-dark); }
.aj-icone-opcao:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }

/* Formulário dentro do cartão */
.aj-form { display: flex; flex-direction: column; gap: 14px; padding: 16px; }
.aj-form .fg { margin: 0; }
.aj-form .btn { width: 100%; min-height: 46px; }
.aj-nota { margin: 0; font-size: var(--fs-sm); line-height: 1.5; color: var(--muted); }
.aj-nota--erro { color: var(--red); font-weight: 600; }
.aj-nota code { padding: 1px 5px; border-radius: var(--r-xs); background: var(--cream); font-size: var(--fs-sm); }

.aj-rodape { margin: 0; text-align: center; font-size: var(--fs-sm); color: var(--muted); }

/* Foco visível para quem navega por teclado */
.aj-item > summary:focus-visible, .aj-item-btn:focus-visible, .aj-opcao:focus-visible, .aj-colapso > summary:focus-visible {
  outline: 3px solid rgba(138,72,76, .4); outline-offset: -3px;
}
@media (prefers-reduced-motion: reduce) {
  .aj-item > summary::after, .aj-colapso > summary::after, .aj-radio, .aj-radio::after, .aj-opcao, .aj-tile { transition: none; }
}

/* ── Complementos para Perfis, Identidade e Financeiro ── */
.aj-form--sem-topo { padding-top: 0; }
.aj-form-2 { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
.aj-form-2--iguais { grid-template-columns: 1fr 1fr; }
.aj-form select.input { min-height: 48px; }
.aj-form .input, .aj-form :deep(.input) { min-height: 48px; }
.aj-form .label-opt, .aj-form :deep(.label-opt) { font-size: var(--fs-sm); }
.aj-form :deep(.hint) { line-height: 1.5; }
.aj-form .fg > .aj-nota { margin-top: 0; }
.aj-vazio { margin: 0; padding: 20px 16px; text-align: center; font-size: var(--fs-md); line-height: 1.5; color: var(--muted); }

/* Botão tracejado "Adicionar" */
.aj-adicionar {
  display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 52px; padding: 12px;
  font: inherit; font-size: var(--fs-lg); font-weight: 700; color: var(--brown-mid);
  background: transparent; border: 1.5px dashed var(--border2); border-radius: var(--r-lg); cursor: pointer;
}
.aj-adicionar:active { background: var(--cream); }
.aj-item-btn--add { color: var(--brown-mid); }
.aj-item-btn--add:first-child { border-top: none; }

/* Dois botões lado a lado */
.aj-botoes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.aj-botoes .btn { width: 100%; min-height: 46px; padding: 10px 8px; gap: 6px; font-size: var(--fs-md); line-height: 1.25; }
.aj-salvar { width: 100%; min-height: 52px; margin-top: 8px; font-size: var(--fs-xl); }
.aj-form .aj-botoes .btn { width: 100%; }

/* Interruptores (liga/desliga) */
.aj-lista-switch { border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: var(--surface); }
.aj-switch-linha { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 14px; border-top: 1px solid var(--border); cursor: pointer; }
.aj-switch-linha:first-child { border-top: none; }
.aj-switch-linha--tile { padding: 16px; gap: 14px; align-items: center; }
.aj-switch-txt { flex: 1; font-size: var(--fs-lg); font-weight: 700; color: var(--brown-dark); }
.aj-switch {
  -webkit-appearance: none; appearance: none; position: relative; flex-shrink: 0; margin: 0;
  width: 50px; height: 30px; border-radius: var(--r-full); background: var(--border2); cursor: pointer; transition: background var(--t);
}
.aj-switch::after {
  content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%;
  background: var(--surface); box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform var(--t);
}
.aj-switch:checked { background: var(--green); }
.aj-switch:checked::after { transform: translateX(20px); }
.aj-switch:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: 2px; }

/* Linhas de lista (contas, categorias) */
.aj-linha-item { display: flex; align-items: center; gap: 12px; padding: 12px 8px 12px 16px; border-top: 1px solid var(--border); }
.aj-linha-item:first-child { border-top: none; }
.aj-colapso > summary + .aj-linha-item { border-top: none; }
.aj-linha-item .aj-tile { width: 40px; height: 40px; font-size: var(--fs-xl); }
.aj-linha-item .aj-row-titulo { font-size: var(--fs-lg); }
.aj-linha-item .aj-row-txt { align-self: center; }
.aj-linha-item--arquivada .aj-row-titulo, .aj-linha-item--arquivada .aj-tile { opacity: .65; }
.aj-tile--pagbank { background: var(--gold-bg); color: var(--gold-dark); }
.aj-tile--itau { background: var(--orange-bg); color: var(--orange); }
.aj-tile--bb { background: var(--blue-bg); color: var(--blue); }
.aj-icbtn {
  width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  border: none; border-radius: var(--r-sm); background: transparent; color: var(--brown-mid); font-size: var(--fs-xl); cursor: pointer;
}
.aj-icbtn:active { background: var(--cream); }
.aj-icbtn--perigo { color: var(--red); }
.aj-icbtn--perigo:active { background: var(--red-bg); }
.aj-icbtn:focus-visible { outline: 3px solid rgba(138,72,76, .4); outline-offset: -3px; }

/* Logotipo */
.aj-logo { width: 64px; height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: var(--r-md); background: var(--cream); border: 1px solid var(--border2); }
.aj-logo img { width: 100%; height: 100%; object-fit: contain; }
.aj-logo--vazio { color: var(--gold-dark); font-size: var(--fs-5xl); }

/* Campo com prefixo (R$) igual aos demais campos — a mao (giro) e
   dentro do CampoNumero (meta/teto), via :deep */
.input-with-prefix, .aj-form :deep(.input-with-prefix) { border: 1px solid var(--border); border-radius: var(--r-sm); }
.input-with-prefix:focus-within, .aj-form :deep(.input-with-prefix:focus-within) { border-color: var(--brown-mid); box-shadow: 0 0 0 3px rgba(138,72,76, .12); }
.input-with-prefix .input, .aj-form :deep(.input-with-prefix .input) { height: 48px; min-height: 48px; box-shadow: none !important; }
.input-prefix, .aj-form :deep(.input-prefix) { padding: 0 14px; font-size: var(--fs-md); }

/* Configurar aparelho aberto por cima de Ajustes */
.aj-aparelho-ov { position: fixed; inset: 0; z-index: var(--z-modal); background: var(--bg); overflow-y: auto; }
.aj-aparelho-ov :deep(.ca-shell) { position: static; min-height: 100%; }

</style>
