<template>
  <div class="tab-ajustes">
    <!-- ── Cabeçalho ───────────────────────────────────── -->
    <div class="tab-hdr">
      <div class="tab-hdr-top">
        <h2 class="tab-title"><i class="fas fa-sliders"></i> Ajustes</h2>
      </div>

      <!-- ── Navegação por Setores (Menus) ── -->
      <div ref="abaStripEl" class="aba-nav">
        <button v-for="m in menus" :key="m.id" class="aba-btn"
          :ref="el => setAbaRef(el, m.id)"
          :class="{ active: abaAtiva === m.id }"
          @click="abaAtiva = m.id">
          <i :class="m.icon"></i> {{ m.label }}
        </button>
      </div>
    </div>

    <div class="ajustes-content">
      <!-- ── SEÇÃO: PERFIS ── -->
      <section v-if="abaAtiva === 'perfis'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Perfis de uso</h3>
          <p class="aj-desc">Defina o nome de cada perfil.</p>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Perfis do sistema</h4>
            <p class="aj-grupo-desc">Toque para editar o nome. Admin acessa tudo (em Vendas, só consulta); Vendas é o fluxo de clientes e pedidos.</p>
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
              <div class="fg">
                <label class="label" :for="`aj-nome-${perfilId}`">Nome do perfil</label>
                <input :id="`aj-nome-${perfilId}`" v-model="perfilConfig[perfilId].nome" class="input" maxlength="30" />
              </div>
              <p class="aj-nota">{{ notasPerfil[perfilId] }}</p>
            </div>
          </details>
        </div>

        <button class="btn btn-primary aj-salvar" @click="salvarPerfis">
          <i class="fas fa-floppy-disk"></i> Salvar perfis
        </button>
      </section>

      <!-- ── SEÇÃO: IDENTIDADE ── -->
      <section v-if="abaAtiva === 'perfil'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Identidade da marca</h3>
          <p class="aj-desc">Esses dados aparecem nos cabeçalhos dos documentos e das etiquetas.</p>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Logotipo</h4>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-logo">
                <img :src="s.logoMarca" alt="Logotipo">
              </div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ company.logo ? 'Logotipo personalizado' : 'Logotipo padrão ChocoBete' }}</div>
                <div class="aj-row-sub">PNG ou JPG, de qualquer tamanho: o app ajusta sozinho. PNG com fundo transparente fica melhor no cabeçalho.</div>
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
                <div class="aj-row-sub">Na capa dos cardápios. O logo padrão ChocoBete é só o emblema, sem texto, então deixe ligado. Desligue apenas se você enviar um logotipo que já traz o nome escrito.</div>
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
              <div class="fg">
                <label class="label" for="aj-marca">Nome da marca</label>
                <input id="aj-marca" v-model="company.nome" class="input" placeholder="Ex: Doces da Ana" />
              </div>
              <div class="fg">
                <label class="label" for="aj-razao">Razão social</label>
                <input id="aj-razao" v-model="company.razao_social" class="input" placeholder="Nome completo ou razão social" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cpf">CPF do titular</label>
                <input id="aj-cpf" :value="company.cpf" @input="e => company.cpf = maskCpf(e.target.value)"
                  class="input" inputmode="numeric" placeholder="000.000.000-00" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cnpj">CNPJ</label>
                <input id="aj-cnpj" :value="company.cnpj" @input="e => company.cnpj = maskCnpj(e.target.value)"
                  class="input" inputmode="numeric" placeholder="00.000.000/0001-00" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cnae">CNAE principal</label>
                <input id="aj-cnae" :value="company.cnae" @input="e => company.cnae = maskCnae(e.target.value)"
                  class="input" inputmode="numeric" placeholder="Ex: 1091-1/01" />
              </div>
              <div class="aj-form-2">
                <div class="fg">
                  <label class="label" for="aj-municipio">Município</label>
                  <input id="aj-municipio" v-model="company.municipio" class="input" placeholder="Ex: Rio de Janeiro" />
                </div>
                <div class="fg">
                  <label class="label" for="aj-uf">UF</label>
                  <input id="aj-uf" v-model="company.uf" class="input" maxlength="2" placeholder="RJ" autocapitalize="characters" />
                </div>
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
              <div class="fg">
                <label class="label" for="aj-whats">WhatsApp para pedidos</label>
                <input id="aj-whats" :value="maskTelefone(company.whatsapp_pedidos)" @input="e => company.whatsapp_pedidos = maskTelefone(e.target.value)"
                  class="input" type="tel" inputmode="numeric" placeholder="Ex: (21) 99999-0000" />
                <span class="aj-nota">Com DDD, sem +55. É para este número que vão os pedidos feitos no cardápio interativo.</span>
              </div>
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
              <div class="fg">
                <label class="label" for="aj-insta">Instagram</label>
                <input id="aj-insta" :value="company.instagram ? '@' + company.instagram : ''" @input="e => company.instagram = normalizarInstagram(e.target.value)"
                  class="input" type="text" autocapitalize="none" autocorrect="off" placeholder="Ex: @docesdaana" />
                <span class="aj-nota">Aparece em Meu contato (Caderneta), no QR de contato e no cabeçalho do cardápio. Para atualizar o cardápio que já está no ar, publique-o de novo.</span>
              </div>
            </div>
          </article>
        </div>

        <button class="btn btn-primary aj-salvar" @click="save">
          <i class="fas fa-floppy-disk"></i> Salvar dados da empresa
        </button>
      </section>

      <!-- ── SEÇÃO: FINANCEIRO ── -->
      <section v-if="abaAtiva === 'financeiro'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Financeiro</h3>
          <p class="aj-desc">Contas, categorias, metas e taxas usadas nos extratos e nos cálculos de preço.</p>
        </header>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Contas financeiras</h4>
            <p class="aj-grupo-desc">Cadastre as contas para importar extratos do PagBank, Itaú ou Banco do Brasil.</p>
          </div>
          <article class="aj-card">
            <p v-if="!s.contasFinanceiras.length" class="aj-vazio">Nenhuma conta cadastrada ainda. Adicione uma para começar a importar extratos.</p>
            <div v-for="(conta, idx) in s.contasFinanceiras" :key="conta.id" class="aj-linha-item">
              <div class="aj-tile" :class="`aj-tile--${conta.banco}`">
                <i class="fas" :class="conta.banco === 'itau' ? 'fa-landmark' : (conta.banco === 'bb' ? 'fa-building-columns' : 'fa-mobile-screen')"></i>
              </div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ conta.nome }}</div>
                <div class="aj-row-sub">{{ nomeBanco(conta.banco) }} · {{ nomeNatureza(conta.natureza) }}</div>
              </div>
              <button class="aj-icbtn" title="Editar conta" aria-label="Editar conta" @click="abrirModalConta(conta)"><i class="fas fa-pencil"></i></button>
              <button class="aj-icbtn aj-icbtn--perigo" title="Excluir conta" aria-label="Excluir conta" @click="removerConta(idx)"><i class="fas fa-trash-can"></i></button>
            </div>
            <button class="aj-item-btn aj-item-btn--add" @click="abrirModalConta(null)">
              <i class="fas fa-plus aj-item-icone"></i>
              <span>Adicionar conta</span>
            </button>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Categorias de lançamento</h4>
            <p class="aj-grupo-desc">Aparecem ao editar um lançamento e já batem com a importação de extratos. Se você mudar um nome, os lançamentos antigos são atualizados junto.</p>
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
              <div class="fg">
                <label class="label" for="aj-hora">Valor da sua hora de trabalho</label>
                <div class="input-with-prefix">
                  <span class="input-prefix">R$</span>
                  <input id="aj-hora" v-model.number="company.custo_hora_trabalho" type="number" inputmode="decimal" class="input" placeholder="Ex: 25.00" />
                </div>
                <span class="aj-nota">Usado para calcular o custo de mão de obra nas receitas.</span>
              </div>
              <div class="fg">
                <label class="label" for="aj-salario">Meta de retirada mensal (salário)</label>
                <div class="input-with-prefix">
                  <span class="input-prefix">R$</span>
                  <input id="aj-salario" v-model.number="company.meta_salario_mensal" type="number" inputmode="decimal" class="input" placeholder="Ex: 1500.00" />
                </div>
                <span class="aj-nota">Define o preço mínimo e as metas de venda na Inteligência. Mudar aqui vale do mês atual em diante: os meses passados continuam com o valor da época.</span>
              </div>
              <div class="fg">
                <label class="label" for="aj-giro">Giro de segurança fixo <span class="label-opt">(opcional)</span></label>
                <div class="input-with-prefix">
                  <span class="input-prefix">R$</span>
                  <input id="aj-giro" v-model.number="company.reserva_operacional_fixa" type="number" inputmode="decimal" class="input" placeholder="Ex: 600.00" />
                </div>
                <span class="aj-nota">Valor reservado para compras (ex.: R$ 600 para 2 semanas). Mesma regra: vale de agora em diante.</span>
              </div>
              <div class="fg">
                <label class="label" for="aj-mei">Teto de faturamento MEI anual</label>
                <div class="input-with-prefix">
                  <span class="input-prefix">R$</span>
                  <input id="aj-mei" v-model.number="company.teto_mei_anual" type="number" inputmode="decimal" class="input" />
                </div>
              </div>
              <div class="fg">
                <label class="label" for="aj-mei-abertura">Abertura do MEI <span class="label-opt">(opcional)</span></label>
                <input id="aj-mei-abertura" v-model="company.mei_data_abertura" type="date" class="input" />
                <span class="aj-nota">Se abriu neste ano, o teto vale proporcional aos meses de atividade (teto ÷ 12 por mês, contando o mês da abertura). Vazio = ano inteiro.</span>
              </div>
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Taxas da máquina</h4>
            <p class="aj-grupo-desc">Usadas na calculadora de taxas da Caderneta.</p>
          </div>
          <article class="aj-card">
            <div class="aj-form">
              <div class="aj-form-2 aj-form-2--iguais">
                <div class="fg">
                  <label class="label" for="aj-debito">Débito (%)</label>
                  <input id="aj-debito" v-model.number="taxasCaderneta.debito" type="number" step="0.01" inputmode="decimal" class="input" />
                </div>
                <div class="fg">
                  <label class="label" for="aj-credito">Crédito à vista (%)</label>
                  <input id="aj-credito" v-model.number="taxasCaderneta.credito_avista" type="number" step="0.01" inputmode="decimal" class="input" />
                </div>
              </div>
            </div>
          </article>
        </div>

        <button class="btn btn-primary aj-salvar" @click="save">
          <i class="fas fa-floppy-disk"></i> Salvar alterações
        </button>
      </section>

      <!-- ── SEÇÃO: BACKUP ── -->
      <section v-if="abaAtiva === 'backup'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Backup</h3>
          <p class="aj-desc">Cópias dos seus dados para você não perder nada se trocar de celular ou se der algum problema.</p>
        </header>

        <!-- Resumo: uma olhada e já sabe se está tudo certo -->
        <div class="aj-resumo" :class="`aj-resumo--${statusBackup}`" role="status">
          <div class="aj-resumo-icone">
            <i :class="statusBackup === 'ok' ? 'fas fa-check' : statusBackup === 'warn' ? 'fas fa-exclamation' : 'fas fa-cloud-arrow-up'"></i>
          </div>
          <div class="aj-row-txt">
            <strong class="aj-resumo-titulo" v-if="statusBackup === 'ok'">Tudo certo com o seu backup</strong>
            <strong class="aj-resumo-titulo" v-else-if="statusBackup === 'warn'">Seu backup está desatualizado</strong>
            <strong class="aj-resumo-titulo" v-else>Seus dados ainda não estão no Drive</strong>
            <span class="aj-row-sub" v-if="statusBackup === 'warn'">{{ s.alertaBackup.msg }}</span>
            <span class="aj-row-sub" v-else-if="s.googleDriveConfigured && s.infoBackupDrive">Última cópia no Drive: {{ dataHoraBR(s.infoBackupDrive.modifiedTime) }}</span>
            <span class="aj-row-sub" v-else-if="s.googleDriveConfigured">Ainda não há cópia no Drive.</span>
            <span class="aj-row-sub" v-else>Conecte o Google Drive para ter uma cópia automática.</span>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Onde guardar suas cópias</h4>
            <p class="aj-grupo-desc">O Google Drive é o mais prático: salva sozinho. As outras opções são extras.</p>
          </div>

          <!-- Google Drive -->
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile" :class="{ 'aj-tile--on': s.googleDriveConfigured }"><i class="fab fa-google-drive"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Google Drive</div>
                  <span v-if="s.googleDriveConfigured" class="aj-pill aj-pill--ok"><i class="fas fa-circle-check"></i> Conectado</span>
                  <span v-else class="aj-pill aj-pill--rec">Recomendado</span>
                </div>
                <template v-if="s.googleDriveConfigured">
                  <div v-if="s.contaGoogle" class="aj-row-sub aj-row-sub--forte">{{ s.contaGoogle.nome || s.contaGoogle.email }}</div>
                  <div v-if="s.contaGoogle && s.contaGoogle.nome && s.contaGoogle.email" class="aj-row-sub">{{ s.contaGoogle.email }}</div>
                  <div v-if="!s.contaGoogle" class="aj-row-sub">Salva sozinho a cada alteração</div>
                </template>
                <div v-else class="aj-row-sub">Salva sozinho na sua conta Google e deixa abrir o app em outro aparelho.</div>
              </div>
            </div>

            <div v-if="!s.googleDriveConfigured" class="aj-acoes">
              <button class="btn btn-primary" @click="s.conectarGoogleDrive">
                <i class="fab fa-google"></i> Conectar ao Google Drive
              </button>
            </div>

            <template v-else>
              <div class="aj-acoes">
                <button class="btn btn-primary" @click="s.backupGoogleDrive">
                  <i class="fas fa-cloud-arrow-up"></i> Salvar agora
                </button>
                <button class="btn btn-secondary" @click="s.restaurarGoogleDrive">
                  <i class="fas fa-cloud-arrow-down"></i> Restaurar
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
                  <p v-else-if="!s.historicoDrive.length">Ainda não há versões anteriores. Elas aparecem aqui conforme você usa o app.</p>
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
                  <p>O app confere o Drive ao abrir, ao voltar para ele e a cada alteração. Se dois aparelhos mudarem dados ao mesmo tempo, ele junta o trabalho dos dois.</p>
                  <p><strong>Restaurar</strong> troca tudo deste aparelho pelo que está salvo no Drive. Antes disso, uma cópia de segurança do estado atual fica guardada.</p>
                </div>
              </details>

              <button class="aj-item-btn aj-item-btn--perigo" @click="s.desconectarGoogleDrive">
                <i class="fas fa-right-from-bracket aj-item-icone"></i>
                <span>Desconectar conta</span>
              </button>
            </template>
          </article>

          <!-- Arquivo no aparelho -->
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-file-arrow-down"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Arquivo no aparelho</div>
                <div class="aj-row-sub">Funciona sem internet e sem conta Google. Guarde o arquivo em lugar seguro, como e-mail ou pendrive.</div>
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
                <div class="aj-row-sub" v-else>Grava uma cópia numa pasta do computador, sozinho.</div>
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
                <div class="aj-row-sub">Guardadas antes de seus dados serem substituídos</div>
              </div>
              <span class="aj-contagem">{{ s.snapshotsSeguranca.length }}</span>
            </summary>
            <div class="aj-item-corpo aj-item-corpo--solto">
              <p>Elas são criadas sozinhas antes de uma sincronização, restauração ou escolha num conflito entre aparelhos. Restaurar troca os dados atuais pelos da cópia, e o estado atual também fica guardado.</p>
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

        <p class="aj-rodape">
          Tamanho dos seus dados: {{ s.tamanhoDadosBytes != null ? formatarBytes(s.tamanhoDadosBytes) : 'calculando…' }}
          <template v-if="s.googleDriveConfigured && s.infoBackupDrive"> · {{ formatarBytes(s.infoBackupDrive.tamanhoTotal) }} usados no Drive</template>
        </p>
      </section>

      <!-- ── SEÇÃO: SISTEMA ── -->
      <section v-if="abaAtiva === 'sistema'" class="aj-pagina fade-in">
        <header class="aj-cab">
          <h3 class="aj-titulo">Sistema</h3>
          <p class="aj-desc">Preferências do app. As escolhas valem na hora, não precisa salvar.</p>
        </header>

        <!-- Quem é este aparelho + PIN do Admin -->
        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Este aparelho</h4>
            <p class="aj-grupo-desc">O nome e o tipo (Vendedor ou Admin) valem só para este aparelho e não vão para o backup.</p>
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
            <p class="aj-grupo-desc">Protege restaurar dados, importar e trocar o tipo de um aparelho Vendedor. Vale para todos os aparelhos.</p>
          </div>
          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-lock"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ pinExiste ? 'PIN definido' : 'Nenhum PIN definido' }}</div>
                <div class="aj-row-sub">{{ pinExiste ? 'Para esquecer o PIN antigo, basta definir um novo aqui.' : 'Sem PIN, qualquer pessoa consegue abrir a área do Admin num aparelho Vendedor.' }}</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="criandoPin = true"><i class="fas fa-key"></i> {{ pinExiste ? 'Trocar PIN' : 'Definir PIN' }}</button>
              <button v-if="pinExiste" class="btn btn-secondary" @click="tirarPin"><i class="fas fa-trash"></i> Remover</button>
            </div>
          </article>
        </div>

        <PinDialog v-if="criandoPin" modo="criar" :titulo="pinExiste ? 'Novo PIN do Admin' : 'Crie um PIN de Admin'" subtitulo="De 4 a 6 números." @ok="aoSalvarPin" @cancelar="criandoPin = false" />
        <div v-if="editandoAparelho" class="aj-aparelho-ov">
          <ConfigurarAparelho edicao @pronto="editandoAparelho = false" @cancelar="editandoAparelho = false" />
        </div>

        <!-- Impressão de etiquetas: valem só para este aparelho -->
        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Impressão de etiquetas</h4>
            <p class="aj-grupo-desc">Como o botão principal de Etiquetas gera a folha. Vale só para este aparelho; a outra forma continua disponível na tela de Etiquetas.</p>
          </div>
          <div class="aj-card" role="radiogroup" aria-label="Forma padrão de gerar etiquetas">
            <button
              v-for="m in METODOS_ETIQUETA" :key="m.id"
              class="aj-opcao" :class="{ 'is-ativa': metodoEtiqueta === m.id }"
              role="radio" :aria-checked="metodoEtiqueta === m.id"
              @click="definirMetodoEtiqueta(m.id)"
            >
              <div class="aj-tile"><i :class="m.icon"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ m.label }}</div>
                <div class="aj-row-sub">{{ m.desc }}</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Ajuste de impressão</h4>
            <p class="aj-grupo-desc">Se a etiqueta sai menor ou deslocada, calibre uma vez. Cada forma de imprimir tem o seu ajuste, porque cada caminho escala de um jeito — calibre só a(s) que você usa. O ajuste do PDF vale para este celular com a sua impressora: o arquivo enviado a outro aparelho pode sair deslocado.</p>
          </div>
          <article class="aj-card">
            <div class="aj-cal-abas" role="tablist" aria-label="Ajustar qual forma">
              <button
                v-for="c in CAMINHOS_CALIBRACAO" :key="c.id" type="button" role="tab"
                class="aj-cal-aba" :class="{ 'is-ativa': calCaminho === c.id }" :aria-selected="calCaminho === c.id"
                @click="calCaminho = c.id"
              >{{ c.label }}</button>
            </div>

            <div class="aj-row">
              <div class="aj-tile" :class="{ 'aj-tile--on': calAtiva }"><i class="fas fa-ruler-combined"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ calAtiva ? 'Ajuste aplicado' : 'Sem ajuste' }}</div>
                <div class="aj-row-sub">{{ calAtiva ? calDescricao : 'As etiquetas saem exatamente como desenhadas. Só calibre se perceber diferença na folha.' }}</div>
              </div>
            </div>

            <ol class="aj-cal-passos">
              <li>Toque em <b>Imprimir folha de teste</b> e imprima em papel comum <b>A4</b> (sem “ajustar à página”, se houver a opção).</li>
              <li>Meça com régua as quatro distâncias, em milímetros.</li>
              <li>Digite os valores e toque em <b>Calcular e salvar</b>.</li>
            </ol>

            <div class="aj-acoes">
              <button type="button" class="btn btn-secondary" @click="imprimirTesteEtiqueta"><i class="fas fa-print"></i> Imprimir folha de teste</button>
            </div>

            <div class="aj-form aj-form--grade aj-cal-campos">
              <div class="fg">
                <label class="label" for="aj-cal-a">A · Largura da moldura <span class="aj-cal-ideal">ideal 190</span></label>
                <input id="aj-cal-a" v-model="calMed.larguraMm" class="input" inputmode="decimal" placeholder="190" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cal-b">B · Altura da moldura <span class="aj-cal-ideal">ideal 270</span></label>
                <input id="aj-cal-b" v-model="calMed.alturaMm" class="input" inputmode="decimal" placeholder="270" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cal-c">C · Borda esquerda até a moldura <span class="aj-cal-ideal">ideal 10</span></label>
                <input id="aj-cal-c" v-model="calMed.esquerdaMm" class="input" inputmode="decimal" placeholder="10" />
              </div>
              <div class="fg">
                <label class="label" for="aj-cal-d">D · Borda de cima até a moldura <span class="aj-cal-ideal">ideal 10</span></label>
                <input id="aj-cal-d" v-model="calMed.topoMm" class="input" inputmode="decimal" placeholder="10" />
              </div>
            </div>
            <p v-if="calErro" class="aj-cal-erro">{{ calErro }}</p>

            <div class="aj-acoes">
              <button type="button" class="btn btn-primary" @click="salvarCal"><i class="fas fa-check"></i> Calcular e salvar</button>
              <button v-if="calAtiva" type="button" class="btn btn-secondary" @click="removerCal"><i class="fas fa-rotate-left"></i> Remover ajuste</button>
            </div>
          </article>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Comprovantes e cobrança</h4>
            <p class="aj-grupo-desc">Vale para as mensagens de WhatsApp da Caderneta, em todos os aparelhos.</p>
          </div>
          <article class="aj-card">
            <label class="aj-switch-linha aj-switch-linha--tile">
              <div class="aj-tile"><i class="fas fa-clock"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Mostrar o horário da venda</div>
                <div class="aj-row-sub">Desligue se você costuma lançar vendas fiado fora do horário real (ex.: fechando o dia à noite). O comprovante passa a mostrar só a data.</div>
              </div>
              <input :checked="s.company.mostrar_hora_venda" type="checkbox" role="switch" class="aj-switch"
                @change="s.saveCompany({ mostrar_hora_venda: $event.target.checked })">
            </label>
          </article>
        </div>

        <div v-if="aparelho?.papel === 'vendedor'" class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Lançamento de vendas</h4>
            <p class="aj-grupo-desc">Escolha como os itens aparecem na Nova Venda da Caderneta.</p>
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
                <div class="aj-row-sub">Mantém a lista atual da Caderneta, com atalhos por categoria e opções personalizadas.</div>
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
                <div class="aj-row-sub">Mostra os produtos ativos no Dia a dia ou em Festas, agrupados por categoria. Se estiverem nos dois, usa o preço do Dia a dia.</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Versão e atualização</h4>
            <p class="aj-grupo-desc">O app confere sozinho ao abrir e de tempos em tempos. Aqui você força a verificação na hora.</p>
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
            <h4 class="aj-grupo-titulo">Layout da tela</h4>
            <p class="aj-grupo-desc">Como o app se organiza. Agora está no modo {{ isDesktop ? 'computador' : 'celular' }}.</p>
          </div>
          <div class="aj-card" role="radiogroup" aria-label="Layout da tela">
            <button
              v-for="m in MODOS_LAYOUT" :key="m.id"
              class="aj-opcao" :class="{ 'is-ativa': preferenciaLayout === m.id }"
              role="radio" :aria-checked="preferenciaLayout === m.id"
              @click="definirModoLayout(m.id)"
            >
              <div class="aj-tile"><i :class="m.icon"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">{{ m.label }}</div>
                <div class="aj-row-sub">{{ m.desc }}</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Lista de compras</h4>
            <p class="aj-grupo-desc">Como a aba Compras do Painel sugere o que comprar.</p>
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
                <div class="aj-row-sub">Mostra o que a produção recente vai consumir e o custo estimado. Você mesmo risca o que já tem.</div>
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
                <div class="aj-row-sub">Usa a quantidade que você tem de cada insumo e avisa só o que está acabando.</div>
              </div>
              <span class="aj-radio" aria-hidden="true"></span>
            </button>
          </div>
        </div>

        <div class="aj-grupo">
          <div class="aj-grupo-cab">
            <h4 class="aj-grupo-titulo">Ferramentas</h4>
          </div>

          <article class="aj-card">
            <div class="aj-row">
              <div class="aj-tile"><i class="fas fa-wand-magic-sparkles"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-titulo">Reclassificar extratos</div>
                <div class="aj-row-sub">Aplica as regras automáticas de categoria nos lançamentos que você não editou à mão.</div>
              </div>
            </div>
            <div class="aj-acoes">
              <button class="btn btn-secondary" @click="reclassificarLancamentos">
                <i class="fas fa-rotate"></i> Reclassificar agora
              </button>
            </div>
          </article>

          <!-- Publicação do Cardápio Interativo (GitHub + Cloudflare) -->
          <details class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fab fa-github"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Link do Cardápio Interativo</div>
                  <span class="aj-pill aj-pill--off">Avançado</span>
                </div>
                <div class="aj-row-sub">Publica o cardápio num link fixo, em vez de enviar o arquivo .html.</div>
              </div>
            </summary>
            <div class="aj-form">
              <div class="fg">
                <label class="label" for="aj-token">Token do GitHub</label>
                <input id="aj-token" v-model="pub.token" class="input" type="password" placeholder="github_pat_..." autocomplete="off" />
                <span class="aj-nota">Use um token “fine-grained” com permissão só de Contents: Read/Write.</span>
              </div>
              <p v-if="pub.owner && pub.repo" class="aj-nota">
                Publicando em <strong>{{ pub.owner }}/{{ pub.repo }}</strong> (branch <strong>{{ pub.branch }}</strong>)
                → <strong>{{ pub.dominio || 'domínio não definido' }}</strong>.
                Para mudar, edite o <code>.env</code> e gere um novo build.
              </p>
              <p v-else class="aj-nota aj-nota--erro">
                Repositório e domínio não estão configurados no <code>.env</code> (VITE_GH_OWNER, VITE_GH_REPO,
                VITE_GH_BRANCH, VITE_GH_DOMINIO). Preencha e gere um novo build antes de publicar.
              </p>
              <button class="btn btn-secondary" @click="salvarPublicacao">
                <i class="fas fa-floppy-disk"></i> Salvar configuração
              </button>
            </div>
          </details>

          <!-- Publicação no servidor (Cloudflare D1): substitui o token do GitHub -->
          <details class="aj-card aj-colapso">
            <summary class="aj-row">
              <div class="aj-tile"><i class="fas fa-server"></i></div>
              <div class="aj-row-txt">
                <div class="aj-row-cabeca">
                  <div class="aj-row-titulo">Servidor do Cardápio (D1)</div>
                  <span class="aj-pill" :class="d1Configurado(d1) ? 'aj-pill--ok' : 'aj-pill--off'">{{ d1Configurado(d1) ? 'Ligado' : 'Desligado' }}</span>
                </div>
                <div class="aj-row-sub">Publica no servidor e confere os preços de cada pedido. Mais seguro que o token do GitHub.</div>
              </div>
            </summary>
            <div class="aj-form">
              <div class="fg">
                <label class="label" for="aj-token-d1">Chave de administrador</label>
                <input id="aj-token-d1" v-model="d1.token" class="input" type="password" placeholder="mesma chave do ADMIN_TOKEN" autocomplete="off" />
                <span class="aj-nota">Deixe vazio para continuar publicando pelo GitHub. Esta chave só permite editar o cardápio, nada mais.</span>
              </div>
              <button class="btn btn-secondary" :disabled="d1Testando" @click="salvarServidor">
                <i class="fas fa-floppy-disk"></i> {{ d1Testando ? 'Testando…' : 'Salvar e testar' }}
              </button>
            </div>
          </details>
        </div>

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

      <div class="version-info">v3.2 · Local Storage & IndexedDB</div>
    </div>

    <!-- ── Modal de Conta Bancária ── -->
    <BaseModal v-if="modalConta" :title="formConta.id ? 'Editar Conta' : 'Nova Conta'" @close="modalConta = false">
      <div class="form-section">
        <div class="fg">
          <label class="label">Nome da Conta</label>
          <input v-model="formConta.nome" class="input" placeholder="Ex: PagBank Empresa" />
        </div>
        <div class="fg">
          <label class="label">Banco</label>
          <select v-model="formConta.banco" class="input">
            <option value="pagbank">PagBank</option>
            <option value="itau">Itaú</option>
            <option value="bb">Banco do Brasil</option>
            <option value="outro">Outro</option>
          </select>
        </div>
        <div class="fg">
          <label class="label">Titular</label>
          <input v-model="formConta.titular" class="input" placeholder="Ex: Elisabete" />
        </div>
        <div class="fg">
          <label class="label">Natureza</label>
          <select v-model="formConta.natureza" class="input">
            <option value="empresarial">Empresarial</option>
            <option value="pessoal">Pessoal</option>
          </select>
        </div>
        <div class="fg">
          <label class="label">Papel da Conta</label>
          <input v-model="formConta.papel" class="input" placeholder="Ex: Recebimento de vendas" />
        </div>
      </div>
      <template #foot>
        <div class="spacer"></div>
        <button class="btn btn-secondary" @click="modalConta = false">Cancelar</button>
        <button class="btn btn-primary" :disabled="!formConta.nome" @click="salvarConta">Salvar</button>
      </template>
    </BaseModal>

    <BaseModal v-if="modalCategoria" :title="formCategoria.nomeOriginal ? 'Editar Categoria' : 'Nova Categoria'" @close="modalCategoria = false">
      <div class="form-section">
        <div class="fg">
          <label class="label">Nome</label>
          <input v-model="formCategoria.nome" class="input" placeholder="Ex: Insumos e Matéria-Prima" />
        </div>
        <div class="fg">
          <label class="label">Grupo</label>
          <input v-model="formCategoria.grupo" class="input" placeholder="Ex: Negócio" list="grupos-categoria" />
          <datalist id="grupos-categoria">
            <option v-for="g in gruposCategorias" :key="g.nome" :value="g.nome" />
          </datalist>
        </div>
        <div class="fg">
          <label class="label">Natureza</label>
          <select v-model="formCategoria.natureza" class="input">
            <option value="entrada">Entrada (receita)</option>
            <option value="operacional">Operacional (custo do negócio)</option>
            <option value="pessoal">Pessoal</option>
            <option value="interna">Interna (transferência)</option>
          </select>
        </div>
        <div class="fg">
          <label class="label">Ícone <span class="label-opt">(Font Awesome, opcional)</span></label>
          <input v-model="formCategoria.icon" class="input" placeholder="Ex: fa-cookie" />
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
import { ref, reactive, watch, computed, onMounted } from 'vue'
import { useStore } from '../store.js'
import { maskCpf, maskCnpj, maskCnae, maskTelefone, processarLogo, getMesRef, dataHoraBR, formatarBytes } from '../utils.js'
import { useConfirm as useAppConfirm } from '../composables/useConfirm.js'
import { useTabScroll } from '../composables/useTabScroll.js'
import { normalizarInstagram } from '../services/contatoService.js'
import { TIPOS_CHAVE_PIX, normalizarChavePix, mascararChavePix } from '../services/pixService.js'
import { 
  getTaxas, 
  salvarTaxas,
  getModoLancamentoCaderneta,
  salvarModoLancamentoCaderneta
} from '../composables/useCaderneta.js'
import { carregarConfigPublicacao, salvarConfigPublicacao } from '../services/githubPublish.js'
import { carregarConfigD1, salvarConfigD1, testarConexaoD1, despublicarCardapioD1, d1Configurado } from '../services/d1Publish.js'
import { versaoInstalada, dataBuild, descreverFalhaVersao } from '../services/versaoApp.js'
import { novaVersao, buscarAtualizacaoAgora, aplicarAtualizacao, forcarAtualizacaoCompleta } from '../services/atualizacaoApp.js'
import { statusBackupLocal, escolherPastaBackupLocal, reautorizarPastaBackupLocal, desconectarPastaBackupLocal } from '../services/localBackup.js'
import BaseModal from '../components/BaseModal.vue'
import PinDialog from '../components/PinDialog.vue'
import ConfigurarAparelho from './ConfigurarAparelho.vue'
import { aparelho, temPin, removerPin } from '../store/aparelho.js'
import { useLayoutMode, MODOS_LAYOUT } from '../composables/useLayoutMode.js'
import {
  lerMetodo, salvarMetodo, lerCalibracao, lerMedidas, salvarCalibracao, limparCalibracao, carregarPrefsEtiquetas,
  calibracaoAtiva, descreverCalibracao, imprimirFolhaTeste
} from '../composables/useEtiquetasPdf.js'
import { calcularCalibracao } from '../composables/etiquetasPdfCore.js'

const s = useStore()
const confirmar = useAppConfirm()
const modoLancamentoCaderneta = ref('categorias')
getModoLancamentoCaderneta().then(modo => { modoLancamentoCaderneta.value = modo })
async function alterarModoLancamentoCaderneta(modo) {
  modoLancamentoCaderneta.value = modo
  await salvarModoLancamentoCaderneta(modo)
  await s.syncImediato()
}

// ── Este aparelho / PIN do Admin ──
const editandoAparelho = ref(false)
const criandoPin = ref(false)
const pinExiste = ref(false)
temPin().then(v => { pinExiste.value = v })
async function aoSalvarPin() {
  criandoPin.value = false
  pinExiste.value = await temPin()
  s.notify('PIN salvo')
  s.agendarSync() // o PIN vale em todos os aparelhos: vai junto com o backup
}
async function tirarPin() {
  const ok = await confirmar.ask('Sem PIN, qualquer pessoa consegue abrir a área do Admin num aparelho Vendedor. Remover mesmo assim?', { title: 'Remover o PIN?', confirmLabel: 'Remover', type: 'warning' })
  if (!ok) return
  await removerPin()
  pinExiste.value = false
  s.agendarSync()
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

// ── Publicação do Cardápio Interativo ──
// owner/repo/branch/dominio agora só vêm do .env (não são mais editáveis nem
// persistidos aqui) — só o token continua sendo digitado e salvo no app.
const pub = reactive({ token: '', owner: '', repo: '', branch: 'main', caminho: 'public/pedido.html', dominio: '' })
carregarConfigPublicacao().then(cfg => Object.assign(pub, cfg))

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
  if (!confirm('Forçar atualização completa?\n\nO app apaga a cópia guardada de si mesmo e recarrega já com a versão publicada. Seus dados (pedidos, receitas, financeiro) NÃO são apagados.\n\nPrecisa de internet.')) return
  atualizacao.forcando = true
  try {
    await forcarAtualizacaoCompleta() // recarrega a página se der certo
  } catch (err) {
    atualizacao.forcando = false
    s.notify(err?.message || 'Não consegui forçar a atualização agora.')
  }
}

async function copiarCommit() {
  try {
    await navigator.clipboard.writeText(commitCurto)
    s.notify(`Commit ${commitCurto} copiado.`)
  } catch {
    s.notify(`Commit: ${commitCurto}`)
  }
}

// ── Publicação no servidor (D1) ──
// Sem token salvo aqui, o app continua publicando pelo GitHub como antes.
const d1 = reactive({ token: '' })
const d1Testando = ref(false)
carregarConfigD1().then(cfg => Object.assign(d1, cfg)).catch(() => {})

async function salvarServidor() {
  const token = String(d1.token || '').trim()
  if (token && token.length < 32) {
    s.notify('O token precisa ter pelo menos 32 caracteres. Gere um com: openssl rand -hex 32')
    return
  }
  d1.token = token
  const anterior = await carregarConfigD1().catch(() => ({ token: '' }))
  if (!token && d1Configurado(anterior)) {
    // Desligando: tira as versões do servidor do ar, senão elas continuariam à frente do arquivo do GitHub.
    d1Testando.value = true
    try {
      await despublicarCardapioD1('diaadia', anterior)
      await despublicarCardapioD1('festa', anterior)
      await salvarConfigD1({ token: '' })
      s.notify('Servidor desligado. Os links voltaram ao arquivo do GitHub; publique de novo para atualizar.')
    } catch (err) {
      d1.token = anterior.token // não perde o token se não conseguiu despublicar
      s.notify('Não consegui desligar agora (' + (err?.message || 'sem conexão') + '). Tente de novo com internet.')
    } finally {
      d1Testando.value = false
    }
    return
  }
  await salvarConfigD1({ token })
  if (!token) { s.notify('Publicação no servidor desligada. O app publica pelo GitHub.'); return }
  d1Testando.value = true
  try {
    await testarConexaoD1({ token })
    s.notify('Servidor conectado! O cardápio agora é publicado nele.')
  } catch (err) {
    s.notify((err?.message || 'Não consegui falar com o servidor.') + ' (token salvo mesmo assim)')
  } finally {
    d1Testando.value = false
  }
}

async function salvarPublicacao() {
  // Salva o token normalmente, mas owner/repo/branch/dominio são sempre
  // sobrescritos pelo valor atual do .env antes de gravar — assim uma
  // configuração salva antigamente (na versão com os campos editáveis)
  // nunca fica "presa" no IndexedDB por baixo do valor do .env.
  await salvarConfigPublicacao({
    ...pub,
    owner: import.meta.env.VITE_GH_OWNER || '',
    repo: import.meta.env.VITE_GH_REPO || '',
    branch: import.meta.env.VITE_GH_BRANCH || 'main',
    dominio: import.meta.env.VITE_GH_DOMINIO || '',
  })
  s.notify('Configuração de publicação salva!')
}

// 🔄 Sincroniza o formulário local quando os dados são carregados do banco (Store Init)
// Isso evita que a tela mostre dados padrão caso o banco demore a responder
watch(() => s.company, (novoValor) => {
  if (novoValor) {
    // Copia os dados da store para o estado local do formulário
    Object.assign(company, JSON.parse(JSON.stringify(novoValor)))
  }
}, { deep: true, immediate: true })

const { preferencia: preferenciaLayout, isDesktop, definirModo: definirModoLayout } = useLayoutMode()
const abaAtiva = ref('perfil')

// ── Impressão de etiquetas (por aparelho) ─────────────────────────
const METODOS_ETIQUETA = [
  { id: 'direta', icon: 'fas fa-print',     label: 'Imprimir direto',      desc: 'Abre na hora o diálogo de impressão do Android, já com a folha. Recomendado no celular.' },
  { id: 'pdf',    icon: 'fas fa-file-pdf',  label: 'Gerar PDF',            desc: 'Gera o PDF e abre o Compartilhar, para enviar a outro app de impressão. O ajuste de impressão já vai dentro do arquivo.' }
]
const CAMINHOS_CALIBRACAO = [
  { id: 'direta', label: 'Imprimir direto' },
  { id: 'pdf',    label: 'PDF' }
]
const metodoEtiqueta = ref(lerMetodo())
const calCaminho = ref(metodoEtiqueta.value === 'pdf' ? 'pdf' : 'direta')
const calAtual = ref(lerCalibracao(calCaminho.value))
const calAtiva = computed(() => calibracaoAtiva(calAtual.value))
const calDescricao = computed(() => descreverCalibracao(calAtual.value))
const calMed = reactive({ larguraMm: '', alturaMm: '', esquerdaMm: '', topoMm: '' })
const calErro = ref('')

function limparCamposCal() {
  Object.keys(calMed).forEach(k => { calMed[k] = '' })
  calErro.value = ''
}
const mmParaCampo = (v) => String(v).replace('.', ',')
// Mostra nos campos A·B·C·D as medidas que geraram o ajuste salvo desta forma de imprimir
function preencherCamposCal(caminho) {
  limparCamposCal()
  const m = lerMedidas(caminho)
  if (!m) return
  calMed.larguraMm = mmParaCampo(m.larguraMm)
  calMed.alturaMm = mmParaCampo(m.alturaMm)
  calMed.esquerdaMm = mmParaCampo(m.esquerdaMm)
  calMed.topoMm = mmParaCampo(m.topoMm)
}
function definirMetodoEtiqueta(id) {
  metodoEtiqueta.value = id
  salvarMetodo(id)
  calCaminho.value = id // já mostra o ajuste da forma escolhida
}
watch(calCaminho, (c) => { calAtual.value = lerCalibracao(c); preencherCamposCal(c) })

// Lê o que está salvo no banco do aparelho (o ajuste fica lá, não só na memória da tela)
onMounted(async () => {
  await carregarPrefsEtiquetas()
  metodoEtiqueta.value = lerMetodo()
  calCaminho.value = metodoEtiqueta.value === 'pdf' ? 'pdf' : 'direta'
  calAtual.value = lerCalibracao(calCaminho.value)
  preencherCamposCal(calCaminho.value)
})

const lerMm = (v) => parseFloat(String(v ?? '').trim().replace(',', '.'))

async function imprimirTesteEtiqueta() {
  const r = await imprimirFolhaTeste(calCaminho.value)
  if (!r.ok && r.erro) s.notify(r.erro, 'error')
}
async function salvarCal() {
  const medidas = {
    larguraMm: lerMm(calMed.larguraMm),
    alturaMm: lerMm(calMed.alturaMm),
    esquerdaMm: lerMm(calMed.esquerdaMm),
    topoMm: lerMm(calMed.topoMm)
  }
  const r = calcularCalibracao(medidas)
  if (r.erro) { calErro.value = r.erro; return }
  calErro.value = ''
  await salvarCalibracao(r, calCaminho.value, medidas)
  calAtual.value = lerCalibracao(calCaminho.value)
  preencherCamposCal(calCaminho.value)
  s.notify('Ajuste salvo neste aparelho. Imprima as etiquetas e confira na folha.')
}
async function removerCal() {
  await limparCalibracao(calCaminho.value)
  calAtual.value = lerCalibracao(calCaminho.value)
  limparCamposCal()
  s.notify('Ajuste removido.')
}
// Estado geral do backup: 'ok' (Drive ligado e em dia), 'warn' (Drive ligado com alerta) ou 'off'
const statusBackup = computed(() => !s.googleDriveConfigured ? 'off' : (s.alertaBackup ? 'warn' : 'ok'))

async function confirmarRestaurarSnapshotSeguranca(snap) {
  const quando = snap?.ts ? dataHoraBR(snap.ts) : 'essa cópia'
  const ok = await confirmar.ask(
    `Isso vai substituir os dados atuais deste aparelho pela cópia de ${quando}. O estado atual fica guardado como mais uma cópia, então dá pra desfazer. Deseja continuar?`,
    { title: 'Restaurar cópia local', confirmLabel: 'Restaurar', type: 'warning' }
  )
  if (!ok) return
  const res = await s.restaurarSnapshotSeguranca(snap?.id)
  if (!res.ok) s.notify?.(res.erro || 'Não foi possível restaurar a cópia local.', 'error')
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
  { id: 'perfis',      label: 'Perfis',            icon: 'fas fa-user-gear' },
  { id: 'perfil',     label: 'Identidade',       icon: 'fas fa-id-card' },
  { id: 'financeiro', label: 'Financeiro',        icon: 'fas fa-university' },
  { id: 'backup',     label: 'Backup',            icon: 'fas fa-cloud-arrow-up' },
  { id: 'sistema',    label: 'Sistema',           icon: 'fas fa-gears' }
]

watch(() => s.perfis, (novoValor) => {
  if (novoValor) Object.assign(perfilConfig, JSON.parse(JSON.stringify(novoValor)))
}, { deep: true })

function salvarPerfis() {
  s.savePerfis(JSON.parse(JSON.stringify(perfilConfig)))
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

// ── Gerenciamento de Contas ──
const modalConta = ref(false)
const formConta = reactive({ id: null, nome: '', banco: 'pagbank', titular: '', natureza: 'pessoal', papel: '' })

function abrirModalConta(conta = null) {
  if (conta) {
    Object.assign(formConta, JSON.parse(JSON.stringify(conta)))
  } else {
    Object.assign(formConta, { id: null, nome: '', banco: 'pagbank', titular: '', natureza: 'pessoal', papel: '' })
  }
  modalConta.value = true
}

function salvarConta() {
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
getTaxas().then(t => Object.assign(taxasCaderneta, t))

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
  s.notify('Alterações salvas com sucesso!')
}

async function onLogoSelecionado(evento) {
  const arquivo = evento.target.files?.[0]
  evento.target.value = ''
  if (!arquivo) return
  try {
    const dataUrl = await processarLogo(arquivo)
    company.logo = dataUrl
    s.saveCompany({ logo: dataUrl })
    s.notify('Logotipo atualizado!')
  } catch (err) {
    s.notify(err.message || 'Não foi possível processar a imagem.')
  }
}

// Sem escolha manual o nome aparece (o logo padrão é só o emblema, sem texto); desligue se o seu logotipo já traz o nome escrito.
const mostrarNomeLogo = computed(() => s.company.mostrar_nome_logo ?? true)
function alternarNomeLogo(ligado) {
  company.mostrar_nome_logo = ligado
  s.saveCompany({ mostrar_nome_logo: ligado })
}

function removerLogo() {
  company.logo = null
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
function nomeNatureza(natureza) { return natureza === 'empresarial' ? 'Empresarial' : natureza === 'pessoal' ? 'Pessoal' : (natureza || '') }

async function removerConta(idx) {
  const ok = await confirmar.ask('Deseja excluir esta conta bancária? Lançamentos vinculados a ela não serão apagados.', {
    title: 'Excluir Conta',
    confirmLabel: 'Excluir',
    type: 'danger'
  })
  if (ok) {
    const novas = [...s.contasFinanceiras]
    novas.splice(idx, 1)
    s.saveContasFinanceiras(novas)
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
.input-prefix { display: flex; align-items: center; padding: 0 12px; background: var(--bg); border-right: 1px solid var(--border); color: var(--muted); font-size: .82rem; font-weight: 700; }
.input-with-prefix .input { border: none !important; border-radius: 0 !important; flex: 1; height: 42px; }
.version-info { text-align: center; font-size: .7rem; color: var(--muted); font-weight: 600; margin-top: 20px; }

/* ══════════════════════════════════════════════════════════════
   Ajustes › Backup e Sistema — um só vocabulário visual
   Espaçamento em múltiplos de 4 (4/8/12/16/24). Cartão = 16px de
   raio; ícone = 12px; botão = 10px. Alvos de toque ≥ 46px.
══════════════════════════════════════════════════════════════ */
.aj-pagina { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 640px; margin: 0 auto; }
.aj-cab { padding: 0 2px; }
.aj-titulo { margin: 0; font-size: 1.3rem; font-weight: 800; line-height: 1.2; color: var(--brown-dark); }
.aj-desc { margin: 4px 0 0; font-size: .88rem; line-height: 1.5; color: var(--muted); }

.aj-grupo { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
.aj-grupo-cab { padding: 0 2px; }
.aj-grupo-titulo { margin: 0; font-size: 1.02rem; font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-grupo-titulo--risco { color: var(--red); }
.aj-commit { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .85em; font-weight: 700; padding: 1px 8px; border: 1px solid var(--border, rgba(0,0,0,.15)); border-radius: 999px; background: var(--cream); color: var(--brown-dark); cursor: pointer; }
.aj-atualiza { margin: 0 16px 14px; padding: 10px 12px; border-radius: var(--r-sm); font-size: .86rem; line-height: 1.4; }
.aj-atualiza small { display: block; margin-top: 2px; opacity: .7; }
.aj-atualiza--ok { background: rgba(46, 125, 50, .1); color: #2e7d32; }
.aj-atualiza--nova { background: var(--cream); color: var(--brown-dark); font-weight: 600; }
.aj-atualiza--aviso { background: rgba(198, 40, 40, .08); color: var(--red); }
.aj-atualiza-avancado { margin: 4px 16px 16px; font-size: .84rem; }
.aj-atualiza-avancado summary { cursor: pointer; color: var(--muted); font-weight: 600; }
.aj-atualiza-avancado p { margin: 8px 0; color: var(--muted); }
.aj-grupo-desc { margin: 2px 0 0; font-size: .84rem; line-height: 1.45; color: var(--muted); }

/* Cartão */
.aj-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); overflow: hidden; }
.aj-card--aviso { border-color: var(--orange-dim); background: var(--gold-bg); }
.aj-card--risco { border-color: var(--red-dim); background: #fffafa; }

/* Linha padrão: ícone · texto · (selo) */
.aj-row { display: flex; align-items: flex-start; gap: 14px; padding: 16px; }
.aj-row-cabeca { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.aj-row-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.aj-row-titulo { font-size: 1rem; font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-row-sub { font-size: .84rem; word-break: break-word; line-height: 1.45; font-weight: 500; color: var(--muted); overflow-wrap: anywhere; }
.aj-row-sub--forte { font-weight: 700; color: var(--text); }

.aj-tile { width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: var(--r-md); background: var(--cream); color: var(--brown-mid); font-size: 1.15rem; transition: background var(--t), color var(--t); }
.aj-tile--on { background: var(--green-bg); color: var(--green); }
.aj-tile--warn { background: #fff; color: var(--gold-dark); }
.aj-tile--risco { background: var(--red-bg); color: var(--red); }

/* Selos de estado */
.aj-pill { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; padding: 5px 11px; border-radius: var(--r-full); font-size: .76rem; font-weight: 700; line-height: 1.2; white-space: nowrap; }
.aj-pill--ok { background: var(--green-bg); color: var(--green); }
.aj-pill--off { background: var(--cream); color: var(--muted); }
.aj-pill--rec, .aj-pill--aviso { background: var(--gold-bg); color: var(--gold-dark); }
.aj-contagem { align-self: center; min-width: 24px; padding: 2px 8px; border-radius: var(--r-full); background: var(--cream); color: var(--brown-mid); font-size: .76rem; font-weight: 800; text-align: center; }

/* Resumo do backup */
.aj-resumo { display: flex; align-items: center; gap: 14px; padding: 16px; border-radius: var(--r-lg); border: 1px solid var(--border); background: var(--surface); box-shadow: var(--shadow-sm); }
.aj-resumo-icone { width: 48px; height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%; background: var(--cream); color: var(--muted); font-size: 1.25rem; }
.aj-resumo-titulo { font-size: 1.02rem; font-weight: 800; line-height: 1.3; color: var(--brown-dark); }
.aj-resumo--off { background: var(--gold-bg); border-color: var(--orange-dim); }
.aj-resumo--off .aj-resumo-icone { background: var(--gold); color: #fff; }
.aj-resumo--ok { background: var(--green-bg); border-color: var(--green-dim); }
.aj-resumo--ok .aj-resumo-icone { background: var(--green); color: #fff; }
.aj-resumo--warn { background: var(--gold-bg); border-color: var(--orange-dim); }
.aj-resumo--warn .aj-resumo-icone { background: var(--gold); color: #fff; }

/* Botões em grade: sempre colunas iguais */
.aj-acoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; padding: 0 16px 16px; }
.aj-acoes .btn { width: 100%; min-height: 46px; padding: 10px 8px; gap: 6px; font-size: .88rem; line-height: 1.25; text-align: center; cursor: pointer; }
.aj-btn-risco { background: transparent; color: var(--red); border: 1.5px solid var(--red); }
.aj-btn-risco:active { background: var(--red-bg); }
.aj-btn-icone { min-width: 38px; padding-left: 0; padding-right: 0; }

/* Itens recolhíveis dentro do cartão */
.aj-item { border-top: 1px solid var(--border); }
.aj-item > summary, .aj-item-btn {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; padding: 12px 16px;
  font: inherit; font-size: .92rem; font-weight: 700; color: var(--brown-mid); text-align: left;
  background: none; border: none; cursor: pointer; list-style: none;
}
.aj-item-btn { border-top: 1px solid var(--border); }
.aj-item-btn--perigo { color: var(--red); }
.aj-item > summary::-webkit-details-marker { display: none; }
.aj-item-icone { width: 20px; text-align: center; font-size: .95rem; color: var(--muted); }
.aj-item-btn--perigo .aj-item-icone { color: var(--red); }
.aj-item-corpo { display: flex; flex-direction: column; gap: 8px; padding: 0 16px 16px; }
.aj-item-corpo--solto { padding-top: 4px; border-top: 1px solid var(--border); padding-top: 16px; }
.aj-item-corpo p { margin: 0; font-size: .84rem; line-height: 1.55; color: var(--muted); }

/* Cartão inteiro recolhível (cabeçalho = linha padrão) */
.aj-colapso > summary { list-style: none; cursor: pointer; }
.aj-colapso > summary::-webkit-details-marker { display: none; }

/* Seta de abrir/fechar, feita em CSS (não depende de fonte de ícones) */
.aj-item > summary::after, .aj-colapso > summary::after {
  content: ''; flex-shrink: 0; width: 8px; height: 8px; margin: 0 4px 3px 4px;
  border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted);
  align-self: center; transform: rotate(45deg); transition: transform .2s ease;
}
.aj-item > summary::after { margin-left: auto; }
.aj-item[open] > summary::after, .aj-colapso[open] > summary::after { transform: rotate(-135deg) translate(-2px, -2px); }
.aj-colapso[open] > summary { border-bottom: 1px solid var(--border); }

/* Versões / cópias */
.aj-versao { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: var(--r-sm); background: var(--bg); font-size: .86rem; font-weight: 600; color: var(--brown-dark); }
.aj-versao-txt { display: flex; flex-direction: column; min-width: 0; }
.aj-versao-txt small { font-size: .76rem; font-weight: 500; color: var(--muted); }
.aj-versao-acoes { display: flex; gap: 6px; flex-shrink: 0; }
.aj-versao .btn-sm { min-height: 38px; }

/* Opções de escolha única (radio) */
.aj-opcao {
  display: flex; align-items: center; gap: 14px; width: 100%; min-height: 72px; padding: 14px 16px;
  font: inherit; text-align: left; background: none; border: none; border-top: 1px solid var(--border); cursor: pointer;
  transition: background var(--t);
}
.aj-opcao:first-child { border-top: none; }
.aj-opcao .aj-tile { width: 40px; height: 40px; font-size: 1.05rem; }
.aj-opcao.is-ativa { background: var(--cream); }
.aj-opcao.is-ativa .aj-tile { background: var(--brown); color: #fff; }
.aj-radio { position: relative; width: 24px; height: 24px; flex-shrink: 0; border-radius: 50%; border: 2px solid var(--border2); background: var(--surface); transition: border-color var(--t), background var(--t); }
.aj-radio::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: #fff; opacity: 0; transition: opacity var(--t); }
.aj-opcao.is-ativa .aj-radio { border-color: var(--brown); background: var(--brown); }
.aj-opcao.is-ativa .aj-radio::after { opacity: 1; }

/* Formulário dentro do cartão */
.aj-form { display: flex; flex-direction: column; gap: 14px; padding: 16px; }
.aj-form .fg { margin: 0; }
.aj-form .btn { width: 100%; min-height: 46px; }
.aj-nota { margin: 0; font-size: .82rem; line-height: 1.5; color: var(--muted); }
.aj-nota--erro { color: var(--red); font-weight: 600; }
.aj-nota code { padding: 1px 5px; border-radius: 4px; background: var(--cream); font-size: .78rem; }

.aj-rodape { margin: 0; text-align: center; font-size: .8rem; color: var(--muted); }

/* Foco visível para quem navega por teclado */
.aj-item > summary:focus-visible, .aj-item-btn:focus-visible, .aj-opcao:focus-visible, .aj-colapso > summary:focus-visible {
  outline: 3px solid rgba(122, 69, 32, .4); outline-offset: -3px;
}
@media (prefers-reduced-motion: reduce) {
  .aj-item > summary::after, .aj-colapso > summary::after, .aj-radio, .aj-radio::after, .aj-opcao, .aj-tile { transition: none; }
}

/* ── Complementos para Perfis, Identidade e Financeiro ── */
.aj-form--sem-topo { padding-top: 0; }
.aj-form-2 { display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
.aj-form-2--iguais { grid-template-columns: 1fr 1fr; }
.aj-form select.input { min-height: 48px; }
.aj-form .input { min-height: 48px; }
.aj-form .label-opt { font-size: .8rem; }
.aj-form .fg > .aj-nota { margin-top: 0; }
.aj-vazio { margin: 0; padding: 20px 16px; text-align: center; font-size: .86rem; line-height: 1.5; color: var(--muted); }

/* Botão tracejado "Adicionar" */
.aj-adicionar {
  display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 52px; padding: 12px;
  font: inherit; font-size: .92rem; font-weight: 700; color: var(--brown-mid);
  background: transparent; border: 1.5px dashed var(--border2); border-radius: var(--r-lg); cursor: pointer;
}
.aj-adicionar:active { background: var(--cream); }
.aj-item-btn--add { color: var(--brown-mid); }
.aj-item-btn--add:first-child { border-top: none; }

/* Dois botões lado a lado */
.aj-botoes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.aj-botoes .btn { width: 100%; min-height: 46px; padding: 10px 8px; gap: 6px; font-size: .88rem; line-height: 1.25; }
.aj-salvar { width: 100%; min-height: 52px; margin-top: 8px; font-size: .98rem; }
.aj-form .aj-botoes .btn { width: 100%; }

/* Interruptores (liga/desliga) */
.aj-lista-switch { border: 1px solid var(--border); border-radius: var(--r-md); overflow: hidden; background: var(--surface); }
.aj-switch-linha { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 14px; border-top: 1px solid var(--border); cursor: pointer; }
.aj-switch-linha:first-child { border-top: none; }
.aj-switch-linha--tile { padding: 16px; gap: 14px; align-items: center; }
.aj-switch-txt { flex: 1; font-size: .94rem; font-weight: 700; color: var(--brown-dark); }
.aj-switch {
  -webkit-appearance: none; appearance: none; position: relative; flex-shrink: 0; margin: 0;
  width: 50px; height: 30px; border-radius: var(--r-full); background: var(--border2); cursor: pointer; transition: background var(--t);
}
.aj-switch::after {
  content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform var(--t);
}
.aj-switch:checked { background: var(--green); }
.aj-switch:checked::after { transform: translateX(20px); }
.aj-switch:focus-visible { outline: 3px solid rgba(122, 69, 32, .4); outline-offset: 2px; }

/* Linhas de lista (contas, categorias) */
.aj-linha-item { display: flex; align-items: center; gap: 12px; padding: 12px 8px 12px 16px; border-top: 1px solid var(--border); }
.aj-linha-item:first-child { border-top: none; }
.aj-colapso > summary + .aj-linha-item { border-top: none; }
.aj-linha-item .aj-tile { width: 40px; height: 40px; font-size: 1.05rem; }
.aj-linha-item .aj-row-titulo { font-size: .95rem; }
.aj-linha-item .aj-row-txt { align-self: center; }
.aj-tile--pagbank { background: var(--gold-bg); color: var(--gold-dark); }
.aj-tile--itau { background: var(--orange-bg); color: var(--orange); }
.aj-tile--bb { background: var(--blue-bg); color: var(--blue); }
.aj-icbtn {
  width: 44px; height: 44px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
  border: none; border-radius: var(--r-sm); background: transparent; color: var(--brown-mid); font-size: .98rem; cursor: pointer;
}
.aj-icbtn:active { background: var(--cream); }
.aj-icbtn--perigo { color: var(--red); }
.aj-icbtn--perigo:active { background: var(--red-bg); }
.aj-icbtn:focus-visible { outline: 3px solid rgba(122, 69, 32, .4); outline-offset: -3px; }

/* Logotipo */
.aj-logo { width: 64px; height: 64px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: var(--r-md); background: var(--cream); border: 1px solid var(--border2); }
.aj-logo img { width: 100%; height: 100%; object-fit: contain; }
.aj-logo--vazio { color: var(--gold-dark); font-size: 1.6rem; }

/* Campo com prefixo (R$) igual aos demais campos */
.input-with-prefix { border: 1.5px solid var(--border); border-radius: var(--r-sm); }
.input-with-prefix:focus-within { border-color: var(--brown-mid); box-shadow: 0 0 0 3px rgba(122, 69, 32, .12); }
.input-with-prefix .input { height: 48px; min-height: 48px; box-shadow: none !important; }
.input-prefix { padding: 0 14px; font-size: .9rem; }

/* Configurar aparelho aberto por cima de Ajustes */
.aj-aparelho-ov { position: fixed; inset: 0; z-index: var(--z-modal); background: var(--bg); overflow-y: auto; }
.aj-aparelho-ov :deep(.ca-shell) { position: static; min-height: 100%; }

/* ── Impressão de etiquetas: ajuste de impressão ── */
.aj-cal-abas { display: flex; gap: 6px; padding: 12px 16px 0; }
.aj-cal-aba {
  flex: 1; height: 38px; border: 1.5px solid var(--border2); border-radius: var(--r-full);
  background: var(--surface); color: var(--brown-mid); font-family: var(--font); font-size: .8rem; font-weight: 800;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.aj-cal-aba.is-ativa { background: var(--brown); border-color: var(--brown); color: #fff; }
.aj-cal-passos { margin: 0; padding: 0 16px 14px 36px; font-size: .84rem; color: var(--text); display: flex; flex-direction: column; gap: 4px; line-height: 1.45; }
.aj-cal-campos { padding: 0 16px 6px; }
.aj-cal-ideal { font-weight: 600; color: var(--muted); font-size: .72rem; margin-left: 4px; }
.aj-cal-erro { margin: 0; padding: 0 16px 10px; font-size: .82rem; font-weight: 700; color: var(--red); }
</style>
