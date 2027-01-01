/* JS compartilhado das páginas públicas de pedido (diaadia/festa).
   Fonte única: o gerador embute isto no modo balcão/arquivo e referencia
   /cardapio-publico-v13.js nas páginas publicadas. Os dados (ITENS, NUMERO,
   CHAVE_PIX etc.) vêm de um <script> inline curto antes deste arquivo.
   Não editar a cópia em public/. */
    var qtds = ITENS.map(function () { return 0 });
    var kitsPedido = [];   // kits montados e já adicionados ao pedido (só balcão)
    var kitAtual = null;   // { fi: índice do formato, q: [qtd por sabor] }
    function kitTotal() { var n = 0; for (var i = 0; i < kitAtual.q.length; i++) n += kitAtual.q[i]; return n; }
    function kitPreco(f, q) {
      if (f.modo === 'fixo') return Math.ceil(f.precoFixo);
      var t = f.adicional;
      for (var i = 0; i < f.opcoes.length; i++) t += f.opcoes[i].preco * (q[i] || 0);
      return Math.ceil(Math.round(t * 100) / 100);
    }
    function abrirKit(fi) {
      kitAtual = { fi: fi, q: KITS[fi].opcoes.map(function () { return 0; }) };
      document.getElementById('kit-tit').textContent = KITS[fi].nome;
      kitRender();
      document.getElementById('kit-ov').style.display = 'flex';
      salvarCesta();
    }
    function fecharKit() { document.getElementById('kit-ov').style.display = 'none'; kitAtual = null; salvarCesta(); }
    function kitAlterar(oi, d) {
      var f = KITS[kitAtual.fi];
      var novo = kitAtual.q[oi] + d;
      if (novo < 0 || (d > 0 && kitTotal() >= f.capacidade)) return;
      kitAtual.q[oi] = novo;
      kitRender();
      salvarCesta();
    }
    function kitRender() {
      var f = KITS[kitAtual.fi], n = kitTotal(), lista = document.getElementById('kit-lista');
      lista.innerHTML = '';
      f.opcoes.forEach(function (o, oi) {
        var linha = document.createElement('div'); linha.className = 'kit-op';
        var nome = document.createElement('span');
        nome.textContent = o.nome;
        if (f.modo === 'soma') { var valorSabor = document.createElement('small'); valorSabor.textContent = fmtBRL(o.preco); nome.appendChild(valorSabor); }
        var q = document.createElement('div'); q.className = 'kit-q';
        var menos = document.createElement('button'); menos.type = 'button'; menos.textContent = '−'; menos.onclick = function () { kitAlterar(oi, -1); };
        var val = document.createElement('span'); val.textContent = kitAtual.q[oi];
        var mais = document.createElement('button'); mais.type = 'button'; mais.textContent = '+'; mais.onclick = function () { kitAlterar(oi, 1); };
        q.appendChild(menos); q.appendChild(val); q.appendChild(mais);
        linha.appendChild(nome); linha.appendChild(q); lista.appendChild(linha);
      });
      var falta = f.capacidade - n;
      document.getElementById('kit-prog').textContent = n + ' de ' + f.capacidade + (falta > 0 ? ' — faltam ' + falta : ' — caixa completa ✓');
      document.getElementById('kit-preco').textContent = fmtBRL(kitPreco(f, kitAtual.q));
      document.getElementById('kit-ok').disabled = falta !== 0;
    }
    function kitAdicionar() {
      var f = KITS[kitAtual.fi];
      if (kitTotal() !== f.capacidade) return;
      var comp = [], partes = [];
      for (var i = 0; i < f.opcoes.length; i++) {
        if (kitAtual.q[i] > 0) { comp.push({ uuid: f.opcoes[i].uuid, nome: f.opcoes[i].nome, qtd: kitAtual.q[i] }); partes.push(kitAtual.q[i] + 'x ' + f.opcoes[i].nome); }
      }
      kitsPedido.push({ formatoId: f.id, nome: f.nome, descricao: f.nome + ' (' + partes.join(', ') + ')', preco: kitPreco(f, kitAtual.q), componentes: comp, qtd: 1 });
      fecharKit(); renderKitsPedido(); atualizarResumo();
    }
    function removerKit(k) { kitsPedido.splice(k, 1); renderKitsPedido(); atualizarResumo(); }
    function qtdKit(k, d) { kitsPedido[k].qtd = Math.max(1, kitsPedido[k].qtd + d); renderKitsPedido(); atualizarResumo(); }
    function renderKitsPedido() {
      var sel = document.getElementById('kit-selecionados');
      if (sel) { sel.textContent = kitsPedido.reduce(function (n, k) { return n + k.qtd; }, 0) + ' no pedido'; sel.style.display = kitsPedido.length ? 'inline-block' : 'none'; }
      var el = document.getElementById('kit-lista-pedido'); if (!el) return;
      el.innerHTML = '';
      kitsPedido.forEach(function (k, ki) {
        var box = document.createElement('div'); box.className = 'kit-add';
        var novo = function (tag, classe, texto) { var x = document.createElement(tag); x.className = classe; if (texto !== undefined) x.textContent = texto; return x; };
        var linha = novo('div', 'kit-add-linha');
        linha.appendChild(novo('span', 'kit-add-nome', k.nome));
        linha.appendChild(novo('span', 'kit-add-total', fmtBRL(k.preco * k.qtd)));
        var itensCaixa = k.componentes.reduce(function (n, c) { return n + c.qtd; }, 0);
        var d = novo('div', 'kit-add-desc', itensCaixa + ' itens: ' + k.componentes.map(function (c) { return c.qtd + 'x ' + c.nome; }).join(', '));
        var pe = novo('div', 'kit-add-pe'), passo = novo('span', 'kit-q');
        var botao = function (sinal, delta) {
          var b = novo('button', '', sinal); b.type = 'button';
          b.setAttribute('aria-label', (delta > 0 ? 'Mais uma caixa: ' : 'Tirar uma caixa: ') + k.nome);
          b.onclick = function () { qtdKit(ki, delta); };
          return b;
        };
        passo.appendChild(botao('−', -1)); passo.appendChild(novo('span', '', k.qtd)); passo.appendChild(botao('+', 1));
        var rm = novo('button', 'kit-rm', 'Remover'); rm.type = 'button'; rm.onclick = function () { removerKit(ki); };
        pe.appendChild(passo); pe.appendChild(novo('span', 'kit-add-cada', fmtBRL(k.preco) + ' cada')); pe.appendChild(rm);
        box.appendChild(linha); box.appendChild(d); box.appendChild(pe); el.appendChild(box);
      });
    }
    // Texto da política mostrado na revisão: se houver prazo por item (dia a dia), avisa quais itens
    // escolhidos pedem tempo de preparo; senão, só a política fixa (sinal etc.).
    function politicaAtual() {
      var partes = [];
      if (PRAZO_POR_ITEM && PRAZO_DIAS > 0) {
        var nomes = [];
        for (var pi = 0; pi < ITENS.length; pi++) { if (qtds[pi] > 0 && ITENS[pi].sob) nomes.push(ITENS[pi].nome); }
        if (nomes.length) {
          partes.push((nomes.length > 1 ? 'Itens sob encomenda no seu pedido' : 'Item sob encomenda no seu pedido') + ' (' + nomes.join(', ') + '): ' + (nomes.length > 1 ? 'pedem' : 'pede') + ' ' + PRAZO_DIAS + ' dia' + (PRAZO_DIAS === 1 ? '' : 's') + ' de antecedência para o preparo.');
        }
      }
      if (POLITICA_TEXTO) partes.push(POLITICA_TEXTO);
      return partes.join('\n');
    }
    var CATEGORIA_FESTA = 'FESTA';
    setTimeout(function () { atualizarMeuPedido(); }, 0);

    // ── "ler mais" só aparece quando a descrição realmente estoura uma linha. ──
    Array.prototype.forEach.call(document.querySelectorAll('.ip-item-desc'), function (desc) {
      if (desc.scrollHeight <= desc.clientHeight + 1) return;
      var link = desc.nextElementSibling;
      if (!link || !link.classList.contains('ip-item-ler-mais')) return;
      link.style.display = 'inline-block';
      link.addEventListener('click', function () {
        var aberto = desc.classList.toggle('expandido');
        link.textContent = aberto ? 'ler menos' : 'ler mais';
      });
    });

    // ── Lightbox da foto do item: toque no avatar abre a foto ampliada. ──
    function abrirFotoItem(el) {
      // Botão de título/descrição não tem img: reusa a foto do card ancestral
      // (sem duplicar a imagem no HTML). Sem foto no card, cai no placeholder.
      var card = el.closest ? el.closest('.ip-item') : null;
      var img = el.querySelector('img') || (card ? card.querySelector('.ip-item-avatar img') : null);
      var emojiItem = el.getAttribute('data-emoji') || '';
      if (!img && !emojiItem) return;
      var nome = el.getAttribute('data-nome') || '';
      var fotoGrande = document.getElementById('ip-foto-img');
      var emojiBox = document.getElementById('ip-foto-emoji');
      if (img) {
        fotoGrande.src = img.src;
        fotoGrande.alt = nome ? nome + ' ampliada' : 'Foto do produto ampliada';
        fotoGrande.style.display = 'block';
        emojiBox.style.display = 'none';
      } else {
        fotoGrande.style.display = 'none';
        emojiBox.innerHTML = '<svg class="ic ic-diamond" aria-hidden="true"><use href="#ic-diamond"/></svg>';
        emojiBox.style.display = 'flex';
      }
      document.getElementById('ip-foto-nome').textContent = nome;
      var descricao = el.getAttribute('data-descricao') || '';
      var descricaoEl = document.getElementById('ip-foto-desc');
      descricaoEl.textContent = descricao;
      descricaoEl.style.display = descricao ? 'block' : 'none';
      var peso = el.getAttribute('data-peso') || '';
      var pesoEl = document.getElementById('ip-foto-peso');
      pesoEl.textContent = peso;
      pesoEl.style.display = peso ? 'block' : 'none';
      document.getElementById('ip-foto-destaque').style.display = el.getAttribute('data-destaque') === 'true' ? 'inline-flex' : 'none';
      document.getElementById('ip-foto-encomenda').style.display = el.getAttribute('data-sob-encomenda') === 'true' ? 'inline-flex' : 'none';
      document.getElementById('ip-foto-preco').textContent = el.getAttribute('data-preco') || '';
      fotoIdx = parseInt(el.getAttribute('data-idx'), 10);
      if (isNaN(fotoIdx) || !ITENS[fotoIdx]) fotoIdx = -1;
      fotoQtdSel = 1;
      document.getElementById('ip-foto-compra').style.display = fotoIdx >= 0 ? 'flex' : 'none';
      fotoAtualizarRotulo();
      document.getElementById('ip-foto-overlay').style.display = 'flex';
    }
    function fecharFotoItem() {
      document.getElementById('ip-foto-overlay').style.display = 'none';
    }
    // ── Compra dentro do modal de detalhe: escolhe a quantidade e adiciona sem fechar a janela antes ──
    var fotoIdx = -1, fotoQtdSel = 1;
    function fotoAtualizarRotulo() {
      document.getElementById('ip-foto-qtd-val').textContent = fotoQtdSel;
      document.getElementById('ip-foto-add').textContent = fotoIdx >= 0 ? 'Adicionar • ' + fmtBRL(ITENS[fotoIdx].preco * fotoQtdSel) : 'Adicionar';
    }
    function fotoQtd(delta) {
      fotoQtdSel = Math.max(1, Math.min(99, fotoQtdSel + delta));
      fotoAtualizarRotulo();
    }
    function fotoAdicionar() {
      if (fotoIdx < 0) return;
      var nomeAdd = ITENS[fotoIdx].nome, qtdAdd = fotoQtdSel;
      alterarQtd(fotoIdx, qtdAdd);
      fecharFotoItem();
      mostrarToast('✓ ' + qtdAdd + '× ' + nomeAdd + ' adicionado');
    }
    var toastTimer = null;
    function mostrarToast(msg) {
      var el = document.getElementById('ip-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2200);
    }
    // Compartilhar o cardápio (ícone do cabeçalho): folha do celular ou, na falta dela, copia o link.
    function compartilharCardapio() {
      var url = location.href.split('#')[0];
      var dados = { title: document.title, text: 'Dá uma olhada no cardápio 🍫', url: url };
      if (navigator.share) { navigator.share(dados).catch(function () {}); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { mostrarToast('Link copiado!'); }).catch(function () { mostrarToast(url); });
      } else { mostrarToast(url); }
    }

    // ── "Leve junto para adoçar": 2–3 sugestões que ainda não estão no pedido (mais pedidos e categorias novas primeiro) ──
    function sugestoesLeveJunto(max) {
      var catsNoPedido = {}, i;
      for (i = 0; i < ITENS.length; i++) if (qtds[i] > 0) catsNoPedido[ITENS[i].categoria] = 1;
      var cand = [];
      for (i = 0; i < ITENS.length; i++) if (!(qtds[i] > 0) && !ITENS[i].sob) cand.push(i);
      var pontos = function (k) { return (catsNoPedido[ITENS[k].categoria] ? 0 : 2) + (ITENS[k].dest ? 1 : 0); };
      cand.sort(function (a, b) { var d = pontos(b) - pontos(a); if (d !== 0) return d;
        var ra = ITENS[a].rk >= 0 ? ITENS[a].rk : 1e9, rb = ITENS[b].rk >= 0 ? ITENS[b].rk : 1e9;
        return ra !== rb ? ra - rb : ITENS[a].preco - ITENS[b].preco; });
      return cand.slice(0, max);
    }
    function montarLeveJunto(aposAdicionar) {
      var ids = sugestoesLeveJunto(3);
      if (!ids.length) return null;
      var box = document.createElement('div'); box.className = 'ip-leve';
      var tit = document.createElement('div'); tit.className = 'ip-leve-tit'; tit.textContent = 'Leve junto para adoçar';
      var faixa = document.createElement('div'); faixa.className = 'ip-leve-faixa';
      ids.forEach(function (k) {
        var card = document.createElement('div'); card.className = 'ip-leve-card';
        var nm = document.createElement('div'); nm.className = 'ip-leve-nome'; nm.textContent = ITENS[k].nome;
        var pr = document.createElement('div'); pr.className = 'ip-leve-preco'; pr.textContent = fmtBRL(ITENS[k].preco);
        var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'ip-leve-add'; bt.textContent = '+ Adicionar';
        bt.setAttribute('aria-label', 'Adicionar ' + ITENS[k].nome);
        bt.onclick = function () { alterarQtd(k, 1); if (aposAdicionar) aposAdicionar(); };
        card.appendChild(nm); card.appendChild(pr); card.appendChild(bt); faixa.appendChild(card);
      });
      box.appendChild(tit); box.appendChild(faixa);
      return box;
    }
    // ── Lista editável dentro das gavetas de fechamento (botões − e + de 44px) ──
    var EDITOR = null; // { itens, leve, aoMudar, aoEsvaziar }
    function editorDesenhar() {
      if (!EDITOR) return;
      var cont = EDITOR.itens, tem = false;
      cont.innerHTML = '';
      ITENS.forEach(function (item, i) {
        if (!(qtds[i] > 0)) return;
        tem = true;
        var linha = document.createElement('div'); linha.className = 'ip-ed-linha';
        var info = document.createElement('div'); info.className = 'ip-ed-info';
        var nm = document.createElement('span'); nm.className = 'ip-ed-nome'; nm.textContent = item.nome;
        var pr = document.createElement('span'); pr.className = 'ip-ed-preco'; pr.textContent = fmtBRL(item.preco * qtds[i]);
        info.appendChild(nm); info.appendChild(pr);
        var menos = document.createElement('button'); menos.type = 'button'; menos.textContent = '−'; menos.setAttribute('aria-label', 'Tirar um: ' + item.nome);
        var mais = document.createElement('button'); mais.type = 'button'; mais.textContent = '+'; mais.setAttribute('aria-label', 'Mais um: ' + item.nome);
        var qt = document.createElement('b'); qt.textContent = qtds[i];
        menos.onclick = function () { alterarQtd(i, -1); editorDesenhar(); };
        mais.onclick = function () { alterarQtd(i, 1); editorDesenhar(); };
        linha.appendChild(info); linha.appendChild(menos); linha.appendChild(qt); linha.appendChild(mais);
        cont.appendChild(linha);
      });
      EDITOR.leve.innerHTML = '';
      if (!tem) { if (EDITOR.aoEsvaziar) EDITOR.aoEsvaziar(); return; }
      var lv = montarLeveJunto(editorDesenhar);
      if (lv) EDITOR.leve.appendChild(lv);
      if (EDITOR.aoMudar) EDITOR.aoMudar();
    }

    // ── Pix "copia e cola" (BR Code / EMV, padrão Banco Central) ──────────
    // Duplicado aqui (em vez de importado) porque este arquivo é um HTML
    // autossuficiente — precisa funcionar aberto direto do celular, sem
    // servidor, sem internet e sem módulos JS.
    function pixCampo(id, valor) {
      var tamanho = String(valor.length).padStart(2, '0');
      return id + tamanho + valor;
    }
    function pixCrc16(texto) {
      var crc = 0xffff;
      for (var i = 0; i < texto.length; i++) {
        crc ^= texto.charCodeAt(i) << 8;
        for (var j = 0; j < 8; j++) {
          crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
      }
      return crc.toString(16).toUpperCase().padStart(4, '0');
    }
    function montarPayloadPix(valor, identificador) {
      if (!CHAVE_PIX) return '';
      var conta = pixCampo('00', 'BR.GOV.BCB.PIX') + pixCampo('01', CHAVE_PIX);
      var payload = pixCampo('00', '01') + pixCampo('01', '11') + pixCampo('26', conta) + pixCampo('52', '0000') + pixCampo('53', '986');
      var valorNum = Number(valor || 0);
      if (valorNum > 0) payload += pixCampo('54', valorNum.toFixed(2));
      var idLimpo = String(identificador || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
      payload += pixCampo('58', 'BR') + pixCampo('59', NOME_PIX) + pixCampo('60', CIDADE_PIX) + pixCampo('62', pixCampo('05', idLimpo));
      var semCrc = payload + '6304';
      return semCrc + pixCrc16(semCrc);
    }
    function copiarCodigoPix() {
      var campo = document.getElementById('ip-modal-pix-codigo');
      var btn = document.getElementById('ip-modal-btn-pix');
      var marcarCopiado = function () {
        btn.innerHTML = '<svg class="ic ic-check" aria-hidden="true"><use href="#ic-check"/></svg>Código copiado';
        btn.classList.add('copiado');
        setTimeout(function () { btn.innerHTML = '<svg class="ic ic-copy" aria-hidden="true"><use href="#ic-copy"/></svg>Copiar código Pix'; btn.classList.remove('copiado'); }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(marcarCopiado).catch(function () {
          campo.select();
          document.execCommand('copy');
          marcarCopiado();
        });
      } else {
        campo.select();
        document.execCommand('copy');
        marcarCopiado();
      }
    }

    // ── QR Code do Pix (só no modo balcão — o cliente aponta a câmera do
    // banco pra tela e paga na hora, sem precisar copiar nada). Lib de
    // terceiros embutida (ver comentário no topo do arquivo-fonte) pra
    // funcionar 100% offline, sem CDN.
    function renderizarQrPix(payload) {
      var box = document.getElementById('ip-modal-pix-qr');
      if (!box) return;
      if (!payload || typeof qrcode !== 'function') { box.style.display = 'none'; box.innerHTML = ''; return; }
      var svg = null;
      for (var tipo = 4; tipo <= 24 && !svg; tipo++) {
        try {
          var qr = qrcode(tipo, 'M');
          qr.addData(payload);
          qr.make();
          svg = qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
        } catch (e) { svg = null; }
      }
      if (svg) { box.innerHTML = svg; box.style.display = 'flex'; }
      else { box.innerHTML = ''; box.style.display = 'none'; }
    }

    function fmtBRL(v) {
      // Number() antes: valor que chegue como texto (ex.: resposta do servidor)
      // nunca entra cru no innerHTML que usa este formato.
      return 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    function subtotaisPorCategoria() {
      var dados = {};
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var cat = ITENS[i].categoria;
          if (!dados[cat]) dados[cat] = { valor: 0, unidades: 0 };
          dados[cat].valor += ITENS[i].preco * qtds[i];
          dados[cat].unidades += qtds[i];
        }
      }
      return dados;
    }
    function pendenciasMinimo() {
      var atuais = subtotaisPorCategoria();
      var pendencias = [];
      for (var cat in MINIMOS) {
        var min = MINIMOS[cat];
        var atual = atuais[cat] || { valor: 0, unidades: 0 };
        if (atual.unidades === 0) continue; // categoria sem nenhum item selecionado ainda — nada a cobrar
        // Mínimo é valor OU quantidade: atingiu um dos dois, libera.
        var faltaValor = min.valor > 0 && atual.valor < min.valor ? (min.valor - atual.valor) : 0;
        var faltaUnidades = min.unidades > 0 && atual.unidades < min.unidades ? (min.unidades - atual.unidades) : 0;
        var temMinimo = min.valor > 0 || min.unidades > 0;
        var atingiu = (min.valor > 0 && faltaValor === 0) || (min.unidades > 0 && faltaUnidades === 0);
        if (temMinimo && !atingiu) {
          pendencias.push({ categoria: cat, faltaValor: faltaValor, faltaUnidades: faltaUnidades, atual: atual, min: min });
        }
      }
      return pendencias;
    }
    function atualizarBadgesCategorias() {
      var porCategoria = {};
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var cat = ITENS[i].categoria;
          porCategoria[cat] = (porCategoria[cat] || 0) + qtds[i];
        }
      }
      for (var c = 0; c < CATEGORIAS.length; c++) {
        var el = document.getElementById('ip-cat-selecionados-' + c);
        if (!el) continue;
        var qtd = porCategoria[CATEGORIAS[c]] || 0;
        var chip = document.getElementById('ip-chip-' + c);
        if (chip) { if (qtd > 0) chip.setAttribute('data-n', qtd); else chip.removeAttribute('data-n'); }
        if (qtd > 0) {
          el.textContent = '✓ ' + qtd;
          el.style.display = 'inline-block';
        } else {
          el.style.display = 'none';
        }
      }
    }
    // Acordeão: abre só a categoria escolhida e recolhe as outras.
    function abrirSomenteCategoria(idx) {
      var blocos = document.querySelectorAll('.categoria-bloco[id^="ip-cat-"]');
      for (var i = 0; i < blocos.length; i++) blocos[i].classList.toggle('aberta', i === idx);
      var kitBloco = document.getElementById('kit-sec');
      if (kitBloco) kitBloco.classList.remove('aberta');
      var chips = document.querySelectorAll('.ip-cat-chip');
      chips.forEach(function (chip, i) { chip.classList.toggle('ativo', i === idx); });
    }
    function rolarAteCategoria(idx) {
      var bloco = document.getElementById('ip-cat-' + idx);
      if (!bloco) return;
      var navEl = document.getElementById('ip-cat-nav');
      var offset = navEl ? navEl.offsetHeight + 8 : 8;
      var y = bloco.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
    function toggleCategoria(idx) {
      var bloco = document.getElementById('ip-cat-' + idx);
      if (!bloco) return;
      if (bloco.classList.contains('aberta')) { bloco.classList.remove('aberta'); return; }
      abrirSomenteCategoria(idx);
      rolarAteCategoria(idx);   // as outras encolheram: leva a escolhida pro topo
    }
    // "Monte seu kit" abre/fecha como as categorias (e recolhe as outras ao abrir)
    function toggleKits() {
      var bloco = document.getElementById('kit-sec');
      if (!bloco) return;
      if (bloco.classList.contains('aberta')) { bloco.classList.remove('aberta'); return; }
      abrirSomenteCategoria(-1);
      bloco.classList.add('aberta');
      var navEl = document.getElementById('ip-cat-nav');
      var offset = navEl ? navEl.offsetHeight + 8 : 8;
      window.scrollTo({ top: bloco.getBoundingClientRect().top + window.pageYOffset - offset, behavior: 'smooth' });
    }
    function irParaCategoria(idx) {
      abrirSomenteCategoria(idx);
      rolarAteCategoria(idx);
    }
    function alterarQtd(idx, delta) {
      qtds[idx] = Math.max(0, qtds[idx] + delta);
      document.getElementById('qtd-' + idx).value = qtds[idx];
      atualizarResumo();
    }
    // ── Digitar a quantidade direto no campo (em vez de só usar +/-) ──
    // A cada tecla já soma no total (não precisa confirmar/sair do campo).
    // Só aceita dígitos — qualquer outra tecla é limpa na hora.
    function digitarQtd(el, idx) {
      var digitos = el.value.replace(/[^0-9]/g, '');
      if (digitos.length > 1) digitos = digitos.replace(/^0+/, '') || '0';
      el.value = digitos;
      qtds[idx] = digitos === '' ? 0 : parseInt(digitos, 10);
      atualizarResumo();
    }
    // Ao sair do campo (ou apertar Enter), se ficou vazio volta pra "0".
    function finalizarQtd(el, idx) {
      if (el.value === '') { el.value = '0'; qtds[idx] = 0; }
      atualizarResumo();
    }
    // Item com quantidade 0 mostra só "+ Adicionar"; com 1+ (ou com o campo em
    // edição, pra não sumir enquanto a pessoa digita) mostra o contador − N +.
    function sincronizarQtdUI() {
      for (var i = 0; i < ITENS.length; i++) {
        var inp = document.getElementById('qtd-' + i);
        if (!inp || !inp.parentNode) continue;
        inp.parentNode.classList.toggle('tem-qtd', qtds[i] > 0 || document.activeElement === inp);
      }
    }
    // Barra de progresso pro mínimo — só quando a loja liga em Cardápios >
    // Exibição (BARRA_PROGRESSO_MINIMO). Frase de ajuda + sugestão concreta
    // e barata da própria categoria; sem ela, vale o aviso de sempre.
    function escTexto(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function atualizarProgressoMinimo(pendencias) {
      var el = document.getElementById('ip-progresso-minimo');
      if (!el) return false;
      if (typeof BARRA_PROGRESSO_MINIMO === 'undefined' || !BARRA_PROGRESSO_MINIMO) { el.style.display = 'none'; return false; }
      var fill = document.getElementById('ip-prog-fill');
      var texto = document.getElementById('ip-prog-texto');
      if (pendencias.length) {
        var p = pendencias[0];
        var razao = 0;
        if (p.min.valor > 0) razao = Math.max(razao, p.atual.valor / p.min.valor);
        if (p.min.unidades > 0) razao = Math.max(razao, p.atual.unidades / p.min.unidades);
        fill.style.width = Math.min(100, Math.round(razao * 100)) + '%';
        var partes = [];
        if (p.faltaValor > 0) partes.push(fmtBRL(p.faltaValor));
        if (p.faltaUnidades > 0) partes.push(p.faltaUnidades + ' un.');
        var barato = null;
        for (var i = 0; i < ITENS.length; i++) {
          var it = ITENS[i];
          if (it.categoria === p.categoria && it.preco > 0 && !it.sob && (!barato || it.preco < barato.preco)) barato = it;
        }
        var sugestao = '';
        if (barato) {
          var n = p.faltaValor > 0 ? Math.ceil(p.faltaValor / barato.preco) : p.faltaUnidades;
          if (n > 0) sugestao = ' — que tal mais ' + n + '× ' + escTexto(barato.nome) + '?';
        }
        texto.innerHTML = 'Faltam ' + partes.join(' ou ') + ' em <b>' + escTexto(p.categoria) + '</b> pro pedido mínimo' + sugestao;
        el.style.display = 'block';
        return true;
      }
      var atuais = subtotaisPorCategoria(), comecou = false;
      for (var cat in MINIMOS) if (atuais[cat] && atuais[cat].unidades > 0) comecou = true;
      if (comecou) {
        fill.style.width = '100%';
        texto.textContent = 'Pedido mínimo atingido ✓';
        el.style.display = 'block';
        return true;
      }
      el.style.display = 'none';
      return false;
    }
    function atualizarResumo() {
      var total = 0, totalItens = 0;
      for (var i = 0; i < ITENS.length; i++) { total += ITENS[i].preco * qtds[i]; totalItens += qtds[i]; }
      for (var kt = 0; kt < kitsPedido.length; kt++) { total += kitsPedido[kt].preco * kitsPedido[kt].qtd; totalItens += kitsPedido[kt].qtd; }
      document.getElementById('ip-total').textContent = fmtBRL(total);
      document.getElementById('ip-contador').textContent = totalItens;
      document.getElementById('ip-contador-rotulo').textContent = totalItens === 1 ? 'item' : 'itens';
      atualizarBadgesCategorias();
      sincronizarQtdUI();

      var pendencias = pendenciasMinimo();
      var avisoEl = document.getElementById('ip-aviso-minimo');
      var mostrouProgresso = atualizarProgressoMinimo(pendencias);
      if (pendencias.length && !mostrouProgresso) {
        avisoEl.innerHTML = pendencias.map(function (p) {
          var partes = [];
          if (p.faltaValor > 0) partes.push(fmtBRL(p.faltaValor));
          if (p.faltaUnidades > 0) partes.push(p.faltaUnidades + ' un.');
          return '<svg class="ic ic-alert" aria-hidden="true"><use href="#ic-alert"/></svg>Faltam ' + partes.join(' ou ') + ' em <b>' + escTexto(p.categoria) + '</b> pra atingir o pedido mínimo dessa categoria.';
        }).join('<br>');
        avisoEl.style.display = 'block';
      } else {
        avisoEl.style.display = 'none';
      }
      document.getElementById('ip-btn-enviar').disabled = totalItens === 0 || pendencias.length > 0;
      if (MODO_BALCAO) {var barraBalcao = document.querySelector('.ip-barra');
      if (barraBalcao) barraBalcao.style.display = totalItens > 0 ? '' : 'none';
      document.body.style.paddingBottom = totalItens > 0 ? '' : '24px';
      }
      atualizarMeuPedido();
      salvarCesta();
    }
    // ── "Meu pedido": o que foi marcado fica sempre à vista, mesmo rolando a tela. ──
    function alternarMeuPedido() {
      var lista = document.getElementById('ip-meu-lista');
      lista.hidden = !lista.hidden;
      atualizarMeuPedido();
    }
    function atualizarMeuPedido() {
      var caixa = document.getElementById('ip-meu');
      if (!caixa) return; // balcão
      var chips = document.getElementById('ip-meu-chips'), lista = document.getElementById('ip-meu-lista');
      var barra = caixa.parentNode, tem = false;
      chips.innerHTML = ''; lista.innerHTML = '';
      var criar = function (tag, classe, texto) {
        var el = document.createElement(tag);
        if (classe) el.className = classe;
        if (texto !== undefined) el.textContent = texto;
        return el;
      };
      ITENS.forEach(function (item, i) {
        if (!(qtds[i] > 0)) return;
        tem = true;
        chips.appendChild(criar('span', 'ip-meu-chip', qtds[i] + '× ' + item.nome));
        var linha = criar('div', 'ip-meu-linha');
        linha.appendChild(criar('span', 'ip-meu-nome', item.nome));
        var menos = criar('button', '', '−'), mais = criar('button', '', '+');
        menos.type = mais.type = 'button';
        menos.setAttribute('aria-label', 'Tirar um: ' + item.nome);
        mais.setAttribute('aria-label', 'Mais um: ' + item.nome);
        menos.onclick = function () { alterarQtd(i, -1); };
        mais.onclick = function () { alterarQtd(i, 1); };
        linha.appendChild(menos);
        linha.appendChild(criar('b', '', String(qtds[i])));
        linha.appendChild(mais);
        lista.appendChild(linha);
      });
      if (!tem) lista.hidden = true;
      if (tem && !lista.hidden) { var leveBox = montarLeveJunto(null); if (leveBox) lista.appendChild(leveBox); }
      chips.style.display = lista.hidden ? 'flex' : 'none';
      document.getElementById('ip-meu-acao').innerHTML = lista.hidden ? 'Alterar<svg class="ic ic-chevron ic-up ic-fim" aria-hidden="true"><use href="#ic-chevron"/></svg>' : 'Fechar<svg class="ic ic-chevron ic-fim" aria-hidden="true"><use href="#ic-chevron"/></svg>';
      document.getElementById('ip-meu-topo').setAttribute('aria-expanded', String(!lista.hidden));
      barra.style.display = tem ? 'flex' : 'none';
      document.body.style.paddingBottom = tem ? (barra.offsetHeight + 28) + 'px' : '24px';
    }
    var ultimoResumo = null;
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo NOVO — só no cardápio Dia a dia, cliente final: produtos →
    // como receber → (endereço, se entrega) → forma de pagamento →
    // revisão → WhatsApp. Cada etapa é um bloco dentro do mesmo modal.
    // ═══════════════════════════════════════════════════════════════════
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo NOVO — cliente final, Dia a dia e Festa: produtos → (como
    // receber, só no Dia a dia) → endereço (sempre que houver entrega) →
    // forma de pagamento (só no Dia a dia) → revisão → WhatsApp.
    // No Festa não existe escolha de recebimento — é sempre entrega — e a
    // taxa nunca tem valor fixo (TAXA_ENTREGA vem 0 do gerador), sempre
    // "a combinar" no WhatsApp, porque depende do caso.
    // ═══════════════════════════════════════════════════════════════════
    var pedidoRecebimento = null; // 'retirada' | 'entrega'
    var pedidoPagamento = null;   // 'pix' | 'depois'
    var pedidoEndereco = null;
    var etapaAtual = COM_ESCOLHA_RECEBIMENTO ? 'recebimento' : 'endereco';
    var enderecoOrigem = null; // 'recebimento' | 'revisao' | null (veio direto do carrinho)

    function mostrarEtapa(nomeEtapa) {
      ['recebimento', 'pagamento', 'endereco', 'revisao'].forEach(function (e) {
        var el = document.getElementById('ip-etapa-' + e);
        if (el) el.style.display = (e === nomeEtapa) ? 'block' : 'none';
      });
      etapaAtual = nomeEtapa;
    }
    function irParaEtapa(nomeEtapa) { mostrarEtapa(nomeEtapa); }

    function abrirConfirmacaoNovo() {
      var linhas = [], total = 0, itensSelecionados = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var subtotal = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(subtotal));
          total += subtotal;
          itensSelecionados.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, categoria: ITENS[i].categoria, qtd: qtds[i], subtotal: subtotal });
        }
      }
      if (!itensSelecionados.length) return;
      if (pendenciasMinimo().length) return;
      if (!NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }

      ultimoResumo = { linhas: linhas, total: total, itens: itensSelecionados };
      pedidoPagamento = null;
      pedidoEndereco = null;
      enderecoOrigem = null;

      if (COM_ESCOLHA_RECEBIMENTO) {
        // Dia a dia: nada de Retirar/Receber; combina no WhatsApp
        pedidoRecebimento = 'retirada';
        mostrarEtapa('pagamento');
      } else {
        // Festa: não existe retirada, já entra direto no endereço.
        pedidoRecebimento = 'entrega';
        mostrarEtapa('endereco');
      }
      document.getElementById('ip-modal-conteudo').style.display = 'block';
      document.getElementById('ip-modal-sucesso').style.display = 'none';
      var elInstrucaoAbrir = document.getElementById('ip-modal-instrucao');
      if (elInstrucaoAbrir) elInstrucaoAbrir.style.display = 'none';
      document.getElementById('ip-modal-overlay').style.display = 'flex';
    }
    function fecharConfirmacaoNovo() {
      document.getElementById('ip-modal-overlay').style.display = 'none';
    }
    function voltarInstrucaoEnvio() {
      document.getElementById('ip-modal-instrucao').style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'block';
    }
    function voltarDoEndereco() {
      if (enderecoOrigem === 'revisao') {
        montarRevisao();
        mostrarEtapa('revisao');
      } else if (COM_ESCOLHA_RECEBIMENTO) {
        mostrarEtapa('recebimento');
      } else {
        fecharConfirmacaoNovo();
      }
    }
    function editarEndereco() {
      enderecoOrigem = 'revisao';
      mostrarEtapa('endereco');
    }

    function escolherRecebimento(valor) {
      pedidoRecebimento = valor;
      if (valor === 'retirada') {
        mostrarEtapa('pagamento');
      } else {
        enderecoOrigem = 'recebimento';
        mostrarEtapa('endereco');
      }
    }
    function escolherPagamento(valor) {
      pedidoPagamento = valor;
      montarRevisao();
      mostrarEtapa('revisao');
    }
    function confirmarEndereco() {
      var campos = {
        nome: document.getElementById('ip-end-nome').value.trim(),
        rua: document.getElementById('ip-end-rua').value.trim(),
        numero: document.getElementById('ip-end-numero').value.trim(),
        complemento: document.getElementById('ip-end-complemento').value.trim(),
        bairro: document.getElementById('ip-end-bairro').value.trim(),
        referencia: document.getElementById('ip-end-referencia').value.trim()
      };
      var obrigatorios = [
        ['ip-end-nome', campos.nome], ['ip-end-rua', campos.rua],
        ['ip-end-numero', campos.numero], ['ip-end-bairro', campos.bairro]
      ];
      var faltando = false;
      obrigatorios.forEach(function (par) {
        var el = document.getElementById(par[0]);
        var vazio = !par[1];
        el.classList.toggle('ip-input-erro', vazio);
        if (vazio) faltando = true;
      });
      var erroEl = document.getElementById('ip-endereco-erro');
      if (faltando) {
        erroEl.textContent = 'Preencha nome, endereço, número e bairro pra continuar.';
        erroEl.style.display = 'block';
        return;
      }
      erroEl.style.display = 'none';
      pedidoEndereco = campos;
      pedidoPagamento = 'pix'; // entrega sempre paga por Pix — não existe "entrega + pagar depois"
      montarRevisao();
      mostrarEtapa('revisao');
    }
    function enderecoResumoTexto() {
      if (!pedidoEndereco) return '';
      var p = pedidoEndereco;
      var partes = [p.rua + ', ' + p.numero];
      if (p.complemento) partes.push(p.complemento);
      partes.push(p.bairro);
      if (p.referencia) partes.push('Ref.: ' + p.referencia);
      return partes.join(' — ');
    }

    function montarRevisao() {
      var produtos = ultimoResumo.total;
      var temEntrega = pedidoRecebimento === 'entrega';
      var taxa = temEntrega ? TAXA_ENTREGA : 0;
      var totalGeral = produtos + taxa;

      var itensEl = document.getElementById('ip-modal-itens');
      itensEl.innerHTML = '';
      ultimoResumo.itens.forEach(function (it) {
        var linha = document.createElement('div');
        linha.className = 'ip-modal-item';
        var nomeSpan = document.createElement('span');
        nomeSpan.textContent = it.qtd + 'x ' + it.nome;
        var precoSpan = document.createElement('span');
        precoSpan.textContent = fmtBRL(it.subtotal);
        linha.appendChild(nomeSpan);
        linha.appendChild(precoSpan);
        itensEl.appendChild(linha);
      });

      var produtosLinha = document.getElementById('ip-revisao-produtos-linha');
      var entregaLinha = document.getElementById('ip-revisao-entrega-linha');
      if (temEntrega) {
        document.getElementById('ip-revisao-produtos-valor').textContent = fmtBRL(produtos);
        document.getElementById('ip-revisao-entrega-valor').textContent = taxa > 0 ? fmtBRL(taxa) : 'A combinar';
        produtosLinha.style.display = 'flex';
        entregaLinha.style.display = 'flex';
      } else {
        produtosLinha.style.display = 'none';
        entregaLinha.style.display = 'none';
      }
      document.getElementById('ip-modal-total-valor').textContent = fmtBRL(totalGeral);

      document.getElementById('ip-revisao-recebimento').textContent = temEntrega ? 'Entrega' : 'Retirada';
      var recebimentoTrocar = document.getElementById('ip-revisao-recebimento-trocar');
      var recebimentoBtn = document.getElementById('ip-revisao-recebimento-btn');
      if (COM_ESCOLHA_RECEBIMENTO && recebimentoBtn) recebimentoBtn.style.display = 'none';
      if (COM_ESCOLHA_RECEBIMENTO) {
        if (recebimentoTrocar) recebimentoTrocar.style.display = 'inline';
        if (recebimentoBtn) recebimentoBtn.style.pointerEvents = 'auto';
      } else {
        if (recebimentoTrocar) recebimentoTrocar.style.display = 'none';
        if (recebimentoBtn) recebimentoBtn.style.pointerEvents = 'none';
      }

      var enderecoLinha = document.getElementById('ip-revisao-endereco-linha');
      if (temEntrega) {
        document.getElementById('ip-revisao-endereco').textContent = enderecoResumoTexto();
        enderecoLinha.style.display = 'flex';
      } else {
        enderecoLinha.style.display = 'none';
      }

      var pagamentoTrocar = document.getElementById('ip-revisao-pagamento-trocar');
      var pagamentoBtn = document.getElementById('ip-revisao-pagamento-btn');
      if (temEntrega) {
        document.getElementById('ip-revisao-pagamento').textContent = 'Pix';
        if (pagamentoTrocar) pagamentoTrocar.style.display = 'none';
        if (pagamentoBtn) pagamentoBtn.style.pointerEvents = 'none';
      } else {
        document.getElementById('ip-revisao-pagamento').textContent = pedidoPagamento === 'pix' ? 'Pix agora' : 'Pagar depois';
        if (pagamentoTrocar) pagamentoTrocar.style.display = 'inline';
        if (pagamentoBtn) pagamentoBtn.style.pointerEvents = 'auto';
      }

      var pixEl = document.getElementById('ip-modal-pix');
      var posteriorEl = document.getElementById('ip-modal-pagamento-posterior');
      ultimoResumo.valorPix = 0;
      ultimoResumo.valorRestante = 0;
      ultimoResumo.cobrarSinal = false;

      if (pedidoPagamento === 'pix' && CHAVE_PIX && totalGeral > 0) {
        var cobrarSinal = SINAL_ATIVO && SINAL_FRACAO > 0;
        var valorPix = cobrarSinal ? totalGeral * SINAL_FRACAO : totalGeral;
        var valorRestante = cobrarSinal ? totalGeral - valorPix : 0;
        var percentualExibido = Math.round(SINAL_FRACAO * 100);

        document.getElementById('ip-modal-pix-label').textContent = cobrarSinal
          ? 'Sinal a pagar agora (' + percentualExibido + '%)'
          : 'Valor a pagar agora';
        document.getElementById('ip-modal-pix-valor').textContent = fmtBRL(valorPix);

        var restanteEl = document.getElementById('ip-modal-pix-restante');
        if (cobrarSinal) {
          restanteEl.innerHTML = 'Falta pagar n' + (temEntrega ? 'a entrega' : 'a retirada') + ': <b>' + fmtBRL(valorRestante) + '</b>';
          restanteEl.style.display = 'block';
        } else {
          restanteEl.style.display = 'none';
        }

        ultimoResumo.valorPix = valorPix;
        ultimoResumo.valorRestante = valorRestante;
        ultimoResumo.cobrarSinal = cobrarSinal;

        var payloadPix = montarPayloadPix(valorPix, 'PEDIDO');
        document.getElementById('ip-modal-pix-codigo').value = payloadPix;
        ultimoResumo.codigoPix = payloadPix;
        pixEl.style.display = 'block';
        posteriorEl.style.display = 'none';
      } else if (pedidoPagamento === 'depois') {
        pixEl.style.display = 'none';
        posteriorEl.style.display = 'block';
      } else {
        pixEl.style.display = 'none';
        posteriorEl.style.display = 'none';
      }

      var politicaEl = document.getElementById('ip-modal-politica');
      var polAtual = politicaAtual();
      if (polAtual) {
        politicaEl.textContent = polAtual;
        politicaEl.style.display = 'block';
      } else {
        politicaEl.style.display = 'none';
      }

      ultimoResumo.recebimento = pedidoRecebimento;
      ultimoResumo.pagamento = pedidoPagamento;
      ultimoResumo.endereco = pedidoEndereco;
      ultimoResumo.taxaEntrega = taxa;
      ultimoResumo.totalGeral = totalGeral;
    }

    function confirmarEnvioNovo() {
      if (!ultimoResumo) return;
      var temEntrega = ultimoResumo.recebimento === 'entrega';
      var msg = 'Olá! Gostaria de fazer o seguinte pedido:\n\n' + ultimoResumo.linhas.join('\n');
      if (temEntrega) {
        msg += '\n\nProdutos: ' + fmtBRL(ultimoResumo.total);
        msg += '\nEntrega: ' + (ultimoResumo.taxaEntrega > 0 ? fmtBRL(ultimoResumo.taxaEntrega) : 'a combinar');
      }
      msg += '\nTotal: ' + fmtBRL(ultimoResumo.totalGeral);
      msg += COM_ESCOLHA_RECEBIMENTO ? '\n\nEntrega: a combinar' : '\n\nRecebimento: ' + (temEntrega ? 'Entrega' : 'Retirada');
      if (temEntrega && ultimoResumo.endereco) {
        var e = ultimoResumo.endereco;
        msg += '\nNome: ' + e.nome;
        msg += '\nEndereço: ' + e.rua + ', ' + e.numero + (e.complemento ? ' - ' + e.complemento : '');
        msg += '\nBairro: ' + e.bairro;
        if (e.referencia) msg += '\nReferência: ' + e.referencia;
      }
      msg += '\nPagamento: ' + (ultimoResumo.pagamento === 'pix' ? 'Pix' : 'Pagamento posterior');
      if (ultimoResumo.valorPix) {
        msg += ultimoResumo.cobrarSinal
          ? '\n\n💳 Sinal via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (já vou pagar e mando o comprovante aqui)\nRestante n' + (temEntrega ? 'a entrega' : 'a retirada') + ': ' + fmtBRL(ultimoResumo.valorRestante)
          : '\n\n💳 Vou pagar via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (mando o comprovante aqui)';
        if (ultimoResumo.codigoPix) {
          msg += '\n\n📋 Código Pix Copia e Cola (caso eu não tenha copiado ainda):\n' + ultimoResumo.codigoPix;
        }
      }
      var polMsg = politicaAtual(); if (polMsg) msg += '\n\n' + polMsg;

      var linkWhats = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
      document.getElementById('ip-modal-instrucao').style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'none';
      document.getElementById('ip-modal-sucesso').style.display = 'flex';
      // Marca que um pedido ficou "pendente de confirmação" — se a pessoa
      // voltar pro navegador (por não ter conseguido enviar, ou por engano),
      // a gente pergunta e oferece reabrir o WhatsApp. Ver checarRetornoPedido().
      try { sessionStorage.setItem('cb_pedido_pendente', '1'); } catch (e) {}
      setTimeout(function () { window.location.href = linkWhats; }, 900);
    }
    // ═══════════════════════════════════════════════════════════════════
    // Fluxo ORIGINAL — cardápio Festa e/ou modo balcão, sem alterações.
    // ═══════════════════════════════════════════════════════════════════
    function abrirConfirmacao() {
      var linhas = [], itensTotal = 0, itensSelecionados = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var subtotal = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(subtotal));
          itensTotal += subtotal;
          itensSelecionados.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, categoria: ITENS[i].categoria, qtd: qtds[i], subtotal: subtotal });
        }
      }
      for (var kk = 0; kk < kitsPedido.length; kk++) {
        linhas.push('• ' + kitsPedido[kk].qtd + 'x ' + kitsPedido[kk].descricao + ' — ' + fmtBRL(kitsPedido[kk].preco * kitsPedido[kk].qtd));
        itensTotal += kitsPedido[kk].preco * kitsPedido[kk].qtd;
        itensSelecionados.push({ nome: kitsPedido[kk].descricao, categoria: 'Kits', qtd: kitsPedido[kk].qtd, subtotal: kitsPedido[kk].preco * kitsPedido[kk].qtd, kit: { formatoId: kitsPedido[kk].formatoId, componentes: kitsPedido[kk].componentes } });
      }
      if (!itensSelecionados.length) return;
      if (pendenciasMinimo().length) return;
      if (!MODO_BALCAO && !NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }

      // Só exige nome/WhatsApp do cliente quando o pedido tem item de
      // categoria "Festa" (encomenda que precisa de combinação/entrega) —
      // venda avulsa de balcão pode ficar sem identificação.
      var temFesta = itensSelecionados.some(function (it) {
        return String(it.categoria || '').trim().toUpperCase() === CATEGORIA_FESTA;
      });

      ultimoResumo = { linhas: linhas, total: itensTotal, itensTotal: itensTotal, entregaValor: 0, itens: itensSelecionados, exigeCliente: temFesta };

      if (MODO_BALCAO) {
        var hintEl = document.getElementById('ip-cliente-hint');
        var nomeInput = document.getElementById('ip-cliente-nome');
        var telInput = document.getElementById('ip-cliente-telefone');
        if (hintEl) {
          hintEl.textContent = temFesta
            ? 'Esse pedido tem item de Festa — nome e WhatsApp do cliente são obrigatórios pra combinar a entrega.'
            : 'Nome e WhatsApp são opcionais — preencha só se for útil pra esse cliente.';
          hintEl.classList.toggle('ip-modal-cliente-hint--obrigatorio', temFesta);
        }
        if (nomeInput) nomeInput.placeholder = temFesta ? 'Nome completo' : 'Nome completo (opcional)';
        if (telInput) telInput.placeholder = temFesta ? '(21) 99999-9999' : '(21) 99999-9999 (opcional)';
        // Checkbox de entrega começa sempre desmarcado a cada novo pedido.
        var entregaChkAbrir = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChkAbrir) entregaChkAbrir.checked = false;
      }

      // Monta a lista de itens do modal via DOM (não innerHTML) pra não correr
      // risco nenhum de interpretar caracteres do nome do item como HTML.
      var itensEl = document.getElementById('ip-modal-itens');
      itensEl.innerHTML = '';
      itensSelecionados.forEach(function (it) {
        var linha = document.createElement('div');
        linha.className = 'ip-modal-item';
        var nomeSpan = document.createElement('span');
        nomeSpan.textContent = it.qtd + 'x ' + it.nome;
        var precoSpan = document.createElement('span');
        precoSpan.textContent = fmtBRL(it.subtotal);
        linha.appendChild(nomeSpan);
        linha.appendChild(precoSpan);
        itensEl.appendChild(linha);
      });

      recalcularTotalEPixBalcao();

      var politicaEl = document.getElementById('ip-modal-politica');
      var polAtual = politicaAtual();
      if (polAtual) {
        politicaEl.textContent = polAtual;
        politicaEl.style.display = 'block';
      } else {
        politicaEl.style.display = 'none';
      }

      var elInstrucaoAbrir = document.getElementById('ip-modal-instrucao');
      if (elInstrucaoAbrir) elInstrucaoAbrir.style.display = 'none';
      document.getElementById('ip-modal-conteudo').style.display = 'block';
      document.getElementById('ip-modal-overlay').style.display = 'flex';
    }
    // ── Taxa de entrega no balcão: valor fixo, definido em Configurações
    // (TAXA_ENTREGA). Aqui é só um checkbox — marcou, soma o valor já
    // configurado; desmarcou, tira. Nada pra digitar na hora do pedido.
    function recalcularTotalEPixBalcao() {
      if (!ultimoResumo) return;
      var entregaValor = 0;
      if (MODO_BALCAO) {
        var entregaChk = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChk && entregaChk.checked) {
          entregaValor = TAXA_ENTREGA > 0 ? TAXA_ENTREGA : 0;
        }
      }
      ultimoResumo.entregaValor = entregaValor;
      var total = (ultimoResumo.itensTotal || 0) + entregaValor;
      ultimoResumo.total = total;
      document.getElementById('ip-modal-total-valor').textContent = fmtBRL(total);

      if (!PAGAMENTO_ATIVO) {
        ultimoResumo.valorPix = 0;
        ultimoResumo.valorRestante = 0;
        ultimoResumo.cobrarSinal = false;
        return;
      }

      var pixEl = document.getElementById('ip-modal-pix');
      if (CHAVE_PIX && total > 0) {
        var cobrarSinal = SINAL_ATIVO && SINAL_FRACAO > 0;
        var valorPix = cobrarSinal ? total * SINAL_FRACAO : total;
        var valorRestante = cobrarSinal ? total - valorPix : 0;
        var percentualExibido = Math.round(SINAL_FRACAO * 100);

        document.getElementById('ip-modal-pix-label').textContent = cobrarSinal
          ? 'Sinal a pagar agora (' + percentualExibido + '%)'
          : 'Valor a pagar agora';
        document.getElementById('ip-modal-pix-valor').textContent = fmtBRL(valorPix);

        var restanteEl = document.getElementById('ip-modal-pix-restante');
        if (cobrarSinal) {
          restanteEl.innerHTML = 'Falta pagar na entrega: <b>' + fmtBRL(valorRestante) + '</b>';
          restanteEl.style.display = 'block';
        } else {
          restanteEl.style.display = 'none';
        }

        ultimoResumo.valorPix = valorPix;
        ultimoResumo.valorRestante = valorRestante;
        ultimoResumo.cobrarSinal = cobrarSinal;

        var payloadPix = montarPayloadPix(valorPix, 'PEDIDO');
        document.getElementById('ip-modal-pix-codigo').value = payloadPix;
        if (MODO_BALCAO) renderizarQrPix(payloadPix);
        pixEl.style.display = 'block';
      } else {
        pixEl.style.display = 'none';
        ultimoResumo.valorPix = 0;
        ultimoResumo.valorRestante = 0;
        ultimoResumo.cobrarSinal = false;
        if (MODO_BALCAO) renderizarQrPix('');
      }
    }
    function fecharConfirmacao() {
      document.getElementById('ip-modal-overlay').style.display = 'none';
      var elInstrucao = document.getElementById('ip-modal-instrucao');
      if (elInstrucao) elInstrucao.style.display = 'none';
      var elConteudo = document.getElementById('ip-modal-conteudo');
      if (elConteudo) elConteudo.style.display = 'block';
    }
    function confirmarEnvio() {
      if (!ultimoResumo) return;
      var msg = 'Olá! Gostaria de fazer o seguinte pedido:\n\n' + ultimoResumo.linhas.join('\n') + '\n\nTotal: ' + fmtBRL(ultimoResumo.total);
      if (ultimoResumo.valorPix) {
        msg += ultimoResumo.cobrarSinal
          ? '\n\n💳 Sinal via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (já vou pagar e mando o comprovante aqui)\nRestante na entrega: ' + fmtBRL(ultimoResumo.valorRestante)
          : '\n\n💳 Vou pagar via Pix: ' + fmtBRL(ultimoResumo.valorPix) + ' (mando o comprovante aqui)';
      }
      var polMsg = politicaAtual(); if (polMsg) msg += '\n\n' + polMsg;
      // Marca que um pedido ficou "pendente de confirmação" — se a pessoa
      // voltar pro navegador (por não ter conseguido enviar, ou por engano),
      // a gente pergunta e oferece reabrir o WhatsApp. Ver checarRetornoPedido().
      try { sessionStorage.setItem('cb_pedido_pendente', '1'); } catch (e) {}
      window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
    }
if (typeof NOVO_FLUXO !== 'undefined' && NOVO_FLUXO) {
      abrirConfirmacao = abrirConfirmacao;
      fecharConfirmacao = fecharConfirmacao;
      confirmarEnvio = confirmarEnvio;
    }
    var R_COM_ESCOLHA = (typeof R_COM_ESCOLHA !== 'undefined') ? R_COM_ESCOLHA : false;
    // ═══════════════════════════════════════════════════════════════════
    // PEDIDO RÁPIDO — só nas páginas publicadas no servidor (API_PEDIDO).
    // Gaveta: confere/edita os itens → (Dia a dia) retirar ou entrega + pagamento →
    // nome → "Enviar pedido". O pedido vai direto para o servidor (e chega no app da
    // loja); depois aparece o recibo com o nº do pedido, o Pix (se escolhido) e o aviso no WhatsApp.
    // O servidor confere o total antes de gravar e devolve o Pix com o valor certo.
    // ═══════════════════════════════════════════════════════════════════
    var RAPIDO = { id: null, assinatura: '', recebimento: (CARDAPIO_ID === 'festa' ? 'entrega' : null), pagamento: null, enviando: false, concluido: false, dados: null, linhas: null };
    var NOME_PAGAMENTO = { pix: 'PIX', cartao: 'Cartão', dinheiro: 'Dinheiro' };
    function rEl(id) { return document.getElementById(id); }
    function rEsc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function rCent(v) { return Math.round(Number(v) * 100); }
    function rBRL(c) { return fmtBRL(c / 100); }
    function rDigitos(t) { return String(t || '').replace(/\\D/g, ''); }
    // 21999430023 → (21) 99943-0023 (aceita o 55 na frente)
    function rFormatarTel(t) {
      var d = rDigitos(t);
      if (d.length > 11 && d.slice(0, 2) === '55') d = d.slice(2);
      if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
      if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
      return String(t || '');
    }
    function rNovoId() {
      var alfabeto = 'abcdefghjkmnpqrstuvwxyz23456789', id = 'p', i;
      try {
        var buf = new Uint8Array(14);
        crypto.getRandomValues(buf);
        for (i = 0; i < buf.length; i++) id += alfabeto.charAt(buf[i] % alfabeto.length);
      } catch (e) {
        for (i = 0; i < 14; i++) id += alfabeto.charAt(Math.floor(Math.random() * alfabeto.length));
      }
      return id;
    }
    function rLinhas() {
      var r = [];
      for (var i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) r.push({ uuid: ITENS[i].uuid, nome: ITENS[i].nome, preco: ITENS[i].preco, qtd: qtds[i] });
      }
      return r;
    }
    function rTotais() {
      var ls = rLinhas(), sub = 0;
      for (var i = 0; i < ls.length; i++) sub += rCent(ls[i].preco) * ls[i].qtd;
      var taxa = (CARDAPIO_ID === 'diaadia' && RAPIDO.recebimento === 'entrega') ? rCent(TAXA_ENTREGA) : 0;
      return { sub: sub, taxa: taxa, total: sub + taxa };
    }
    function rMarcar(id, ligado) {
      var el = rEl(id);
      if (!el) return;
      el.classList.toggle('ip-r-chip--ativo', !!ligado);
      el.setAttribute('aria-pressed', ligado ? 'true' : 'false');
    }
    function rAtualizar() {
      var t = rTotais(), entrega = RAPIDO.recebimento === 'entrega';
      rEl('ip-r-linha-entrega').style.display = (CARDAPIO_ID === 'diaadia' && entrega) ? 'flex' : 'none';
      rEl('ip-r-entrega').textContent = t.taxa > 0 ? rBRL(t.taxa) : 'a combinar';
      rEl('ip-r-total').textContent = rBRL(t.total);
      rEl('ip-r-end-box').style.display = entrega ? 'flex' : 'none';
      rMarcar('ip-r-ch-retirada', RAPIDO.recebimento === 'retirada');
      rMarcar('ip-r-ch-entrega', entrega);
      rMarcar('ip-r-pg-pix', RAPIDO.pagamento === 'pix');
      rMarcar('ip-r-pg-cartao', RAPIDO.pagamento === 'cartao');
      rMarcar('ip-r-pg-dinheiro', RAPIDO.pagamento === 'dinheiro');
      if (!RAPIDO.enviando) rEl('ip-r-enviar').textContent = 'Enviar pedido · ' + rBRL(t.total);
      var nota;
      if (CARDAPIO_ID === 'festa') {
        nota = (SINAL_ATIVO && SINAL_FRACAO > 0 && SINAL_FRACAO < 1)
          ? 'Para reservar a data é preciso um sinal de ' + rBRL(Math.round(t.total * SINAL_FRACAO)) + '. Você recebe o Pix na próxima tela.'
          : 'Depois de enviar, entro em contato pelo WhatsApp para combinar os detalhes.';
      } else {
        nota = 'Seu pedido chega direto para a gente. Depois é só confirmar os detalhes pelo WhatsApp.';
      }
      rEl('ip-r-nota').textContent = nota;
    }
    function rapidoEscolher(valor) {
      RAPIDO.recebimento = valor === 'retirada' ? 'retirada' : 'entrega';
      rAtualizar();
      if (RAPIDO.recebimento === 'entrega') rEl('ip-r-endereco').focus();
    }
    function rapidoPagamento(valor) {
      RAPIDO.pagamento = valor;
      rAtualizar();
    }
    function abrirPedidoRapido() {
      var ls = rLinhas();
      if (!ls.length || pendenciasMinimo().length) return;
      RAPIDO.recebimento = CARDAPIO_ID === 'festa' ? 'entrega' : null;
      RAPIDO.pagamento = null;
      RAPIDO.concluido = false;
      try {
        var salvo = JSON.parse(localStorage.getItem('cb_cliente') || 'null');
        if (salvo) {
          if (!rEl('ip-r-nome').value) rEl('ip-r-nome').value = salvo.nome || '';
          if (!rEl('ip-r-telefone').value) rEl('ip-r-telefone').value = rFormatarTel(salvo.telefone);
          if (!rEl('ip-r-endereco').value) rEl('ip-r-endereco').value = salvo.endereco || '';
          if (!rEl('ip-r-complemento').value) rEl('ip-r-complemento').value = salvo.complemento || '';
        }
      } catch (e) {}
      var pol = rEl('ip-r-politica');
      var polTxt = politicaAtual();
      if (polTxt) { rEl('ip-r-politica-texto').textContent = polTxt; pol.style.display = 'block'; } else { pol.style.display = 'none'; }
      rEl('ip-r-erro').style.display = 'none';
      rEl('ip-r-alt').style.display = 'none';
      rEl('ip-r-form').style.display = 'block';
      rEl('ip-r-ok').style.display = 'none';
      EDITOR = { itens: rEl('ip-r-itens'), leve: rEl('ip-r-leve'), aoMudar: rAtualizar, aoEsvaziar: fecharPedidoRapido };
      editorDesenhar();
      rEl('ip-r-overlay').style.display = 'flex';
    }
    abrirConfirmacao = function () { abrirPedidoRapido(); };

    function rPost(corpo, cb) {
      var feito = false;
      var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (feito) return;
        feito = true;
        if (ctrl) ctrl.abort();
        cb(new Error('tempo'));
      }, 15000);
      fetch(API_PEDIDO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { return r.json().then(function (d) { return { status: r.status, dados: d }; }, function () { return { status: r.status, dados: {} }; }); })
        .then(function (res) { if (feito) return; feito = true; clearTimeout(timer); cb(null, res.status, res.dados || {}); })
        .catch(function (e) { if (feito) return; feito = true; clearTimeout(timer); cb(e); });
    }
    function rEnviando(sim) {
      RAPIDO.enviando = !!sim;
      rEl('ip-r-enviar').disabled = !!sim;
      if (sim) rEl('ip-r-enviar').textContent = 'Enviando…'; else rAtualizar();
    }
    function rErroCampo(msg, campo) {
      var erro = rEl('ip-r-erro');
      erro.textContent = msg;
      erro.style.display = 'block';
      if (campo && campo.focus) campo.focus();
      else erro.scrollIntoView({ block: 'center' });
    }
    function enviarPedidoRapido() {
      if (RAPIDO.enviando) return;
      var ls = rLinhas();
      if (!ls.length) return;
      var pend = pendenciasMinimo();
      if (pend.length) { rErroCampo('Faltam itens para atingir o pedido mínimo de ' + pend[0].categoria + '. Volte e ajuste a quantidade.'); return; }
      var nomeEl = rEl('ip-r-nome'), telEl = rEl('ip-r-telefone'), endEl = rEl('ip-r-endereco');
      var nome = nomeEl.value.trim(), tel = rDigitos(telEl.value), end = endEl.value.trim(), comp = rEl('ip-r-complemento').value.trim();
      var telObrigatorio = CARDAPIO_ID === 'festa';
      var telOk = telObrigatorio ? (tel.length >= 10 && tel.length <= 13) : (tel.length === 0 || (tel.length >= 10 && tel.length <= 13));
      var nomeOk = nome.length >= 2;
      var recebOk = !!RAPIDO.recebimento;
      var entrega = RAPIDO.recebimento === 'entrega';
      var endOk = !entrega || end.length >= 5;
      var pagOk = !R_COM_ESCOLHA || !!RAPIDO.pagamento;
      nomeEl.classList.toggle('ip-input-erro', !nomeOk);
      telEl.classList.toggle('ip-input-erro', !telOk);
      endEl.classList.toggle('ip-input-erro', !endOk);
      rEl('ip-r-erro').style.display = 'none';
      if (!recebOk) return rErroCampo('Escolha: vou retirar ou quero entrega.');
      if (!nomeOk) return rErroCampo('Informe seu nome.', nomeEl);
      if (!telOk) return rErroCampo('Confira o WhatsApp com DDD. Ex.: (21) 99999-9999', telEl);
      if (!endOk) return rErroCampo('Informe o endereço da entrega (rua, número e bairro).', endEl);
      if (!pagOk) return rErroCampo('Escolha como vai pagar: PIX, cartão ou dinheiro.');
      rEl('ip-r-alt').style.display = 'none';
      try { localStorage.setItem('cb_cliente', JSON.stringify({ nome: nome, telefone: tel, endereco: end, complemento: comp })); } catch (e) {}

      var itensApi = ls.map(function (l) { return { uuid: l.uuid, qtd: l.qtd }; });
      var assinatura = JSON.stringify([itensApi, RAPIDO.recebimento]);
      // Reenviar o MESMO pedido reaproveita o id (o servidor não duplica); pedido diferente ganha id novo.
      if (!RAPIDO.id || assinatura !== RAPIDO.assinatura) { RAPIDO.id = rNovoId(); RAPIDO.assinatura = assinatura; }
      var enderecoTxt = entrega ? (end + (comp ? ' — ' + comp : '')) : '';
      RAPIDO.dados = { nome: nome, tel: tel, end: enderecoTxt };
      RAPIDO.linhas = ls;
      var corpo = {
        cardapio_id: CARDAPIO_ID, pedido_id: RAPIDO.id, itens: itensApi, recebimento: RAPIDO.recebimento,
        cliente_nome: nome, cliente_telefone: tel, endereco: enderecoTxt, total_visto: rTotais().total,
        canal: 'sistema'
      };
      if (RAPIDO.pagamento) corpo.obs = 'Pagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
      rEnviando(true);
      rPost(corpo, function (err, status, d) {
        rEnviando(false);
        if (!err && status === 200 && d.ok) { rSucesso(d); return; }
        if (!err && status === 409) {
          alert('Os preços foram atualizados. A página vai recarregar para você conferir de novo.');
          location.reload();
          return;
        }
        if (!err && status === 422) {
          alert(d.erro || 'Não foi possível confirmar o pedido. A página vai recarregar.');
          location.reload();
          return;
        }
        rErroCampo('Não consegui enviar agora. Toque em "Enviar pedido" para tentar de novo' + (NUMERO ? ' ou envie pelo WhatsApp.' : '.'));
        if (NUMERO) rEl('ip-r-alt').style.display = 'block';
      });
    }
    function rSucesso(d) {
      RAPIDO.concluido = true;
      var entrega = RAPIDO.recebimento === 'entrega';
      var ehFesta = CARDAPIO_ID === 'festa';
      var parcial = d.sinal < d.total;
      var sinalObrigatorio = ehFesta && parcial && !!d.pix;
      var querPix = ehFesta ? !!d.pix : RAPIDO.pagamento === 'pix';
      rEl('ip-r-form').style.display = 'none';
      rEl('ip-r-ok').style.display = 'flex';
      EDITOR = null;
      rEl('ip-r-ok-titulo').textContent = 'Pré-pedido #' + d.codigo + ' registrado!';
      var sub;
      if (ehFesta) {
        sub = parcial ? 'Recebi seu pedido! Para reservar a data, envie o sinal pelo Pix abaixo e depois me mande o comprovante.'
                      : 'Recebi seu pedido! Vou entrar em contato pelo WhatsApp para combinar os detalhes.';
      } else {
        sub = entrega ? 'Recebi seu pedido e já vou separar. Vamos combinar o horário da entrega pelo WhatsApp.'
                      : 'Recebi seu pedido! Te aviso pelo WhatsApp quando estiver pronto para retirar.';
      }
      rEl('ip-r-ok-sub').textContent = sub;
      var recibo = (RAPIDO.linhas || []).map(function (l) {
        return '<div class="ip-recibo-linha"><span>' + l.qtd + '× ' + rEsc(l.nome) + '</span><b>' + rBRL(rCent(l.preco) * l.qtd) + '</b></div>';
      }).join('');
      if (d.taxa > 0) recibo += '<div class="ip-recibo-linha"><span>Entrega</span><b>' + rBRL(d.taxa) + '</b></div>';
      recibo += '<div class="ip-recibo-linha ip-recibo-total"><span>Total</span><b>' + rBRL(d.total) + '</b></div>';
      if (parcial) recibo += '<div class="ip-recibo-linha"><span>Sinal para reservar</span><b>' + rBRL(d.sinal) + '</b></div>';
      rEl('ip-r-ok-itens').innerHTML = recibo;
      var pixBox = rEl('ip-r-pix'), notaPg = rEl('ip-r-ok-pg');
      if (PAGAMENTO_ATIVO && d.pix && d.pix.payload && querPix) {
        pixBox.style.display = 'block';
        rEl('ip-r-pix-codigo').value = d.pix.payload;
        rEl('ip-r-pix-btn').innerHTML = '<svg class="ic ic-copy" aria-hidden="true"><use href="#ic-copy"/></svg>Copiar código PIX · ' + rBRL(d.pix.valor);
        rEl('ip-r-pix-dica').textContent = sinalObrigatorio ? 'Pague o sinal no app do banco (Pix copia e cola) e mande o comprovante.' : 'Cole no app do seu banco, em Pix copia e cola.';
        notaPg.style.display = 'none';
      } else {
        pixBox.style.display = 'none';
        if (RAPIDO.pagamento === 'cartao' || RAPIDO.pagamento === 'dinheiro') {
          notaPg.textContent = 'Pagamento em ' + NOME_PAGAMENTO[RAPIDO.pagamento] + ': combinamos na ' + (entrega ? 'entrega' : 'retirada') + '.';
          notaPg.style.display = 'block';
        } else { notaPg.style.display = 'none'; }
      }
      var w = rEl('ip-r-whats');
      if (NUMERO) {
        var msg = sinalObrigatorio ? 'Oi! Segue o comprovante do sinal do pedido #' + d.codigo + '.' : 'Oi! Fiz o pedido #' + d.codigo + ' pelo site.';
        msg += '\n\n' + (RAPIDO.linhas || []).map(function (l) { return '• ' + l.qtd + 'x ' + l.nome; }).join('\n') + '\n\nTotal: ' + rBRL(d.total);
        msg += entrega ? '\nEntrega: ' + (RAPIDO.dados && RAPIDO.dados.end ? RAPIDO.dados.end : 'a combinar') : '\nRetirada';
        if (RAPIDO.pagamento) msg += '\nPagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
        msg += '\n\nPodemos combinar os detalhes?';
        w.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
        w.innerHTML = '<svg class="ic ic-chat" aria-hidden="true"><use href="#ic-chat"/></svg>' + (sinalObrigatorio ? 'Enviar comprovante no WhatsApp' : 'Avisar no WhatsApp');
        w.style.display = 'flex';
      } else {
        w.style.display = 'none';
      }
      var card = rEl('ip-r-overlay').querySelector('.ip-modal-card');
      if (card) card.scrollTop = 0;
    }
    function copiarPixRapido() {
      var campo = rEl('ip-r-pix-codigo'), btn = rEl('ip-r-pix-btn');
      var rotulo = btn.textContent;
      var marcar = function () {
        btn.innerHTML = '<svg class="ic ic-check" aria-hidden="true"><use href="#ic-check"/></svg>Código copiado';
        setTimeout(function () { btn.textContent = rotulo; }, 2500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(marcar).catch(function () { campo.style.display = 'block'; campo.select(); document.execCommand('copy'); marcar(); });
      } else {
        campo.style.display = 'block'; campo.select(); document.execCommand('copy'); marcar();
      }
    }
    // Plano B se o servidor não responder: a mesma mensagem de sempre, direto pro WhatsApp da loja.
    function rapidoWhatsAppAlternativo() {
      var ls = rLinhas(), t = rTotais(), entrega = RAPIDO.recebimento === 'entrega';
      var linhas = ls.map(function (l) { return '• ' + l.qtd + 'x ' + l.nome + ' — ' + rBRL(rCent(l.preco) * l.qtd); });
      var msg = 'Olá! Quero fazer um pedido:\n\n' + linhas.join('\n') + '\n\nTotal: ' + rBRL(t.total) + (entrega && CARDAPIO_ID === 'diaadia' ? ' + entrega a combinar' : '');
      msg += entrega ? '\n\nEntrega: ' + rEl('ip-r-endereco').value.trim() : '\n\nRetirada';
      if (RAPIDO.pagamento) msg += '\nPagamento: ' + NOME_PAGAMENTO[RAPIDO.pagamento];
      msg += '\nNome: ' + rEl('ip-r-nome').value.trim();
      if (rEl('ip-r-telefone').value.trim()) msg += '\nWhatsApp: ' + rEl('ip-r-telefone').value.trim();
      window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
    }
    function fecharPedidoRapido() {
      if (RAPIDO.enviando) return;
      EDITOR = null;
      if (RAPIDO.concluido) {
        for (var i = 0; i < qtds.length; i++) qtds[i] = 0;
        sincronizarQtdUI();
        atualizarResumo();
        RAPIDO.concluido = false; RAPIDO.id = null; RAPIDO.assinatura = '';
      }
      rEl('ip-r-overlay').style.display = 'none';
    }

    // ═══════════════════════════════════════════════════════════════════
    // PEDIDO DIRETO — WhatsApp ligado, pré-pedido sempre registrado.
    // "Confirmar pedido" abre uma gaveta curta (itens editáveis, "Leve
    // junto", nome opcional); o botão grande grava o PRÉ-PEDIDO no sistema
    // (API_PEDIDO, canal 'whatsapp') e só então abre o WhatsApp da loja com
    // o pedido já escrito e o nº do pré-pedido. A loja confirma ou cancela
    // no app; se não for pra frente, fica no histórico. Entrega/retirada e
    // pagamento se combinam na própria conversa. Sem API (arquivo solto),
    // abre o WhatsApp direto, como antes.
    // ═══════════════════════════════════════════════════════════════════
    function dTotal() {
      var total = 0, i;
      for (i = 0; i < ITENS.length; i++) total += ITENS[i].preco * qtds[i];
      for (i = 0; i < kitsPedido.length; i++) total += kitsPedido[i].preco * kitsPedido[i].qtd;
      return total;
    }
    function dAtualizar() {
      document.getElementById('ip-d-total').textContent = fmtBRL(dTotal());
      document.getElementById('ip-d-enviar').textContent = 'Enviar pedido no WhatsApp • ' + fmtBRL(dTotal());
    }
    abrirConfirmacao = function () {
      var tem = false, i;
      for (i = 0; i < ITENS.length; i++) if (qtds[i] > 0) tem = true;
      if (!tem || pendenciasMinimo().length) return;
      if (!NUMERO) { alert('Este cardápio ainda não tem o WhatsApp da loja configurado. Peça pra loja atualizar o arquivo.'); return; }
      try {
        var salvo = JSON.parse(localStorage.getItem('cb_cliente') || 'null');
        var campoNome = document.getElementById('ip-d-nome');
        if (salvo && salvo.nome && !campoNome.value) campoNome.value = salvo.nome;
      } catch (e) {}
      document.getElementById('ip-d-erro').style.display = 'none';
      EDITOR = { itens: document.getElementById('ip-d-itens'), leve: document.getElementById('ip-d-leve'), aoMudar: dAtualizar, aoEsvaziar: fecharPedidoDireto };
      editorDesenhar();
      document.getElementById('ip-d-overlay').style.display = 'flex';
    };
    function fecharPedidoDireto() {
      EDITOR = null;
      document.getElementById('ip-d-overlay').style.display = 'none';
    }
    var DIRETO = { id: null, assinatura: '', enviando: false };
    function enviarPedidoDireto() {
      if (DIRETO.enviando) return;
      var linhas = [], total = 0, i;
      for (i = 0; i < ITENS.length; i++) {
        if (qtds[i] > 0) {
          var sub = ITENS[i].preco * qtds[i];
          linhas.push('• ' + qtds[i] + 'x ' + ITENS[i].nome + ' — ' + fmtBRL(sub));
          total += sub;
        }
      }
      for (i = 0; i < kitsPedido.length; i++) {
        linhas.push('• ' + kitsPedido[i].qtd + 'x ' + kitsPedido[i].descricao + ' — ' + fmtBRL(kitsPedido[i].preco * kitsPedido[i].qtd));
        total += kitsPedido[i].preco * kitsPedido[i].qtd;
      }
      if (!linhas.length) return;
      var pend = pendenciasMinimo();
      if (pend.length) {
        var er = document.getElementById('ip-d-erro');
        er.textContent = 'Faltam itens para atingir o pedido mínimo de ' + pend[0].categoria + '. Volte e ajuste a quantidade.';
        er.style.display = 'block';
        return;
      }
      var nome = document.getElementById('ip-d-nome').value.trim();
      if (nome) { try { localStorage.setItem('cb_cliente', JSON.stringify({ nome: nome })); } catch (e) {} }
      var abrirWhats = function (codigo) {
        var msg = 'Olá! ' + (nome ? 'Meu nome é ' + nome + '. ' : '') + 'Gostaria de fazer o seguinte pedido' + (codigo ? ' (pré-pedido nº ' + codigo + ')' : '') + ':\n\n' + linhas.join('\n') + '\n\nTotal: ' + fmtBRL(total);
        msg += '\n\nPodemos combinar a entrega ou retirada e o pagamento por aqui? 😊';
        var pol = politicaAtual();
        if (pol) msg += '\n\n' + pol;
        window.location.href = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(msg);
      };
      // Sem servidor (arquivo solto) ou com kit montado (só balcão, o
      // servidor não precifica kit): WhatsApp direto, sem registro.
      if (!API_PEDIDO || kitsPedido.length) { abrirWhats(''); return; }
      var itensApi = [];
      for (i = 0; i < ITENS.length; i++) if (qtds[i] > 0) itensApi.push({ uuid: ITENS[i].uuid, qtd: qtds[i] });
      if (!itensApi.length) { abrirWhats(''); return; }
      var assinatura = JSON.stringify(itensApi);
      if (!DIRETO.id || assinatura !== DIRETO.assinatura) { DIRETO.id = rNovoId(); DIRETO.assinatura = assinatura; }
      var btn = document.getElementById('ip-d-enviar');
      DIRETO.enviando = true;
      if (btn) { btn.disabled = true; btn.textContent = 'Registrando…'; }
      rPost({
        cardapio_id: CARDAPIO_ID, pedido_id: DIRETO.id, itens: itensApi, recebimento: 'retirada',
        cliente_nome: nome, cliente_telefone: '', endereco: '',
        total_visto: Math.round(total * 100), canal: 'whatsapp'
      }, function (err, status, d) {
        DIRETO.enviando = false;
        if (btn) { btn.disabled = false; dAtualizar(); }
        // Registrado: a mensagem leva o nº. Se o servidor não respondeu, o
        // cliente não perde o pedido: cai no WhatsApp do mesmo jeito.
        abrirWhats(!err && status === 200 && d.ok ? d.codigo : '');
      });
    }
    // ── Modo balcão: em vez de abrir o WhatsApp (não faz sentido quando é
    // você segurando o celular na frente do cliente), salva o pedido — com
    // nome e telefone do cliente pra contato depois — e manda pro app
    // principal guardar (window.parent, já que esta tela roda num iframe
    // dentro do app). Depois reseta o carrinho pro próximo cliente.
    function finalizarPedidoBalcao() {
      if (!ultimoResumo || !ultimoResumo.itens.length) return;
      var nomeEl = document.getElementById('ip-cliente-nome');
      var telEl = document.getElementById('ip-cliente-telefone');
      var nome = (nomeEl.value || '').trim();
      var telefone = (telEl.value || '').trim();
      if (ultimoResumo.exigeCliente && (!nome || !telefone)) {
        alert('Esse pedido tem item de Festa — preencha o nome e o WhatsApp do cliente pra combinar a entrega.');
        return;
      }
      var pedido = {
        cardapioId: CARDAPIO_ID,
        clienteNome: nome,
        clienteTelefone: telefone,
        itens: ultimoResumo.itens,
        itensTotal: ultimoResumo.itensTotal || ultimoResumo.total,
        entregaValor: ultimoResumo.entregaValor || 0,
        total: ultimoResumo.total,
        cobrarSinal: !!ultimoResumo.cobrarSinal,
        valorPix: ultimoResumo.valorPix || 0,
        valorRestante: ultimoResumo.valorRestante || 0,
        temFesta: !!ultimoResumo.exigeCliente,
      };
      if (window.parent) {
        window.parent.postMessage({ tipo: 'cardapio:pedido-balcao', pedido: pedido }, '*');
      }
      apagarCesta(); // pedido entregue ao app: não pode voltar se a tela recarregar
      document.getElementById('ip-modal-conteudo').style.display = 'none';
      document.getElementById('ip-modal-sucesso').style.display = 'flex';
      setTimeout(function () {
        qtds = ITENS.map(function () { return 0 });
        kitsPedido = []; if (typeof renderKitsPedido === 'function') renderKitsPedido();
        for (var i = 0; i < ITENS.length; i++) {
          var elQ = document.getElementById('qtd-' + i);
          if (elQ) elQ.value = '0';
        }
        atualizarResumo();
        nomeEl.value = '';
        telEl.value = '';
        var entregaChkReset = document.getElementById('ip-balcao-entrega-chk');
        if (entregaChkReset) entregaChkReset.checked = false;
        document.getElementById('ip-modal-overlay').style.display = 'none';
        document.getElementById('ip-modal-conteudo').style.display = 'block';
        document.getElementById('ip-modal-sucesso').style.display = 'none';
      }, 1700);
    }

    // ── Tela de instrução: aparece ANTES de abrir o WhatsApp, deixando bem
    // claro (com seta animada e destaque verde) que ainda falta tocar no
    // botão de enviar dentro do próprio WhatsApp. Isso não garante o envio
    // — nenhum site consegue apertar esse botão pelo cliente, é uma trava
    // anti-spam do próprio WhatsApp — mas reduz muito quem esquece.
    function mostrarInstrucaoEnvio() {
      var elConteudo = document.getElementById('ip-modal-conteudo');
      var elInstrucao = document.getElementById('ip-modal-instrucao');
      if (elConteudo) elConteudo.style.display = 'none';
      if (elInstrucao) elInstrucao.style.display = 'flex';
    }
    // ── Checagem de retorno: se o app do WhatsApp abriu por cima do
    // navegador (o mais comum no celular), a aba fica pausada em segundo
    // plano e volta a ficar visível quando a pessoa aperta "voltar". Nesse
    // momento perguntamos se deu tudo certo. Não roda no modo balcão (lá
    // quem finaliza o pedido é o botão "Finalizar pedido", sem WhatsApp).
    function checarRetornoPedido() {
      if (MODO_BALCAO) return;
      var pendente;
      try { pendente = sessionStorage.getItem('cb_pedido_pendente'); } catch (e) { pendente = null; }
      var banner = document.getElementById('ip-checagem-banner');
      if (pendente === '1' && banner) banner.style.display = 'block';
    }
    function confirmarEnvioConcluido() {
      try { sessionStorage.removeItem('cb_pedido_pendente'); } catch (e) {}
      var banner = document.getElementById('ip-checagem-banner');
      if (banner) banner.style.display = 'none';
      fecharConfirmacao();
    }
    function reabrirWhatsApp() {
      var banner = document.getElementById('ip-checagem-banner');
      if (banner) banner.style.display = 'none';
      if (ultimoResumo) confirmarEnvio();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') checarRetornoPedido();
    });
    window.addEventListener('pageshow', function () { checarRetornoPedido(); });

    // ── Balcão: o pedido em montagem fica guardado no aparelho, pra não se
    // perder quando a tela recarrega (sincronização, app fechado em 2º plano). ──
    var CHAVE_CESTA = 'cb_cesta_balcao_' + CARDAPIO_ID;
    var cestaPronta = false; // só grava depois de restaurar
    function apagarCesta() { try { localStorage.removeItem(CHAVE_CESTA); } catch (e) {} }
    function salvarCesta() {
      if (!MODO_BALCAO || !cestaPronta) return;
      var itens = {}, aberto = null;
      ITENS.forEach(function (it, i) { if (qtds[i] > 0) itens[it.uuid || it.nome] = qtds[i]; });
      if (kitAtual) {
        var q = {};
        KITS[kitAtual.fi].opcoes.forEach(function (o, i) { q[o.uuid] = kitAtual.q[i]; });
        aberto = { id: KITS[kitAtual.fi].id, q: q };
      }
      if (!aberto && !kitsPedido.length && !Object.keys(itens).length) return apagarCesta();
      var nome = document.getElementById('ip-cliente-nome'), tel = document.getElementById('ip-cliente-telefone');
      try {
        localStorage.setItem(CHAVE_CESTA, JSON.stringify({ em: Date.now(), itens: itens, kits: kitsPedido, aberto: aberto,
          nome: nome ? nome.value : '', tel: tel ? tel.value : '' }));
      } catch (e) {}
    }
    function restaurarCesta() {
      if (!MODO_BALCAO) return;
      var c = null;
      try { c = JSON.parse(localStorage.getItem(CHAVE_CESTA)); } catch (e) {}
      if (c && Date.now() - c.em < 86400000) { // vale por 24h
        ITENS.forEach(function (it, i) {
          qtds[i] = c.itens[it.uuid || it.nome] || 0;
          var el = document.getElementById('qtd-' + i);
          if (el) el.value = qtds[i];
        });
        // Kits da cesta seguem o cadastro atual (nome, preço, sabores). O que
        // deixou de ser possível montar sai, com aviso.
        var fora = [];
        kitsPedido = [];
        (c.kits || []).forEach(function (k) {
          var f = KITS.filter(function (x) { return x.id === k.formatoId; })[0];
          var q = f && f.opcoes.map(function (o) {
            var comp = k.componentes.filter(function (x) { return x.uuid === o.uuid; })[0];
            return comp ? comp.qtd : 0;
          });
          if (!q || q.reduce(function (a, b) { return a + b; }, 0) !== f.capacidade) { fora.push(k.nome); return; }
          var comps = [];
          f.opcoes.forEach(function (o, i) { if (q[i] > 0) comps.push({ uuid: o.uuid, nome: o.nome, qtd: q[i] }); });
          kitsPedido.push({ formatoId: f.id, nome: f.nome, preco: kitPreco(f, q), componentes: comps, qtd: k.qtd,
            descricao: f.nome + ' (' + comps.map(function (x) { return x.qtd + 'x ' + x.nome; }).join(', ') + ')' });
        });
        if (fora.length) setTimeout(function () { alert('O cadastro mudou. Monte de novo: ' + fora.join(', ')); }, 300);
        ['ip-cliente-nome', 'ip-cliente-telefone'].forEach(function (id, n) {
          var el = document.getElementById(id);
          if (el) el.value = (n ? c.tel : c.nome) || '';
        });
        KITS.forEach(function (f, fi) {
          if (!c.aberto || f.id !== c.aberto.id) return;
          abrirKit(fi);
          kitAtual.q = f.opcoes.map(function (o) { return c.aberto.q[o.uuid] || 0; });
          kitRender();
        });
        renderKitsPedido(); atualizarResumo();
      }
      cestaPronta = true;
      salvarCesta();
    }
    ['ip-cliente-nome', 'ip-cliente-telefone'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', salvarCesta);
    });
    restaurarCesta();

    // ── Balcão: lembra a categoria aberta (inclusive "Monte seu kit") e a
    // rolagem, pra voltar no mesmo lugar depois de recarregar. ──
    var CHAVE_VISTA = 'cb_vista_balcao_' + CARDAPIO_ID;
    function salvarVista() {
      var abertas = [].map.call(document.querySelectorAll('.categoria-bloco.aberta'), function (b) { return b.id; });
      try { localStorage.setItem(CHAVE_VISTA, JSON.stringify({ em: Date.now(), abertas: abertas, y: window.pageYOffset })); } catch (e) {}
    }
    function acompanharVista() {
      var espera;
      var agendar = function () { clearTimeout(espera); espera = setTimeout(salvarVista, 250); };
      window.addEventListener('scroll', agendar, { passive: true });
      document.addEventListener('click', agendar, true);
      document.addEventListener('visibilitychange', salvarVista);
    }
    (function () {
      if (!MODO_BALCAO) return;
      var v = null;
      try { v = JSON.parse(localStorage.getItem(CHAVE_VISTA)); } catch (e) {}
      if (!v || Date.now() - v.em > 7200000) return acompanharVista(); // vale por 2h
      [].forEach.call(document.querySelectorAll('.categoria-bloco'), function (b) {
        b.classList.toggle('aberta', v.abertas.indexOf(b.id) >= 0);
      });
      setTimeout(function () { window.scrollTo(0, v.y); acompanharVista(); }, 150);
    })();
  // Telefone formatado enquanto digita: (21) 99999-9999 — vale pro site e pro balcão
  (function () {
    var IDS = ['ip-r-telefone', 'ip-cliente-telefone'];
    function formatar(v) {
      var d = v.replace(/[^0-9]/g, '');
      if ((d.length === 12 || d.length === 13) && d.slice(0, 2) === '55') d = d.slice(2);
      d = d.slice(0, 11);
      if (!d) return '';
      if (d.length <= 2) return '(' + d;
      var corte = d.charAt(2) === '9' ? 7 : 6; // celular 5+4, fixo 4+4
      return '(' + d.slice(0, 2) + ') ' + d.slice(2, corte) + (d.length > corte ? '-' + d.slice(corte) : '');
    }
    // fase de captura: formata antes de o pedido ser guardado
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || IDS.indexOf(el.id) < 0) return;
      var antes = el.value.slice(0, el.selectionStart).replace(/[^0-9]/g, '').length;
      var noFim = el.selectionStart === el.value.length;
      el.value = formatar(el.value);
      if (noFim) return;
      var pos = 0;
      while (pos < el.value.length && antes > 0) { if (/[0-9]/.test(el.value.charAt(pos))) antes--; pos++; }
      el.setSelectionRange(pos, pos);
    }, true);
  })();
