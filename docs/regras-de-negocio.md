# Regras de negócio do ChocoBete

As regras que não podem mudar sem querer. Se uma alteração de código
contradiz este documento, ou a alteração está errada ou este documento
precisa ser atualizado na mesma entrega.

## Preço e pedido do site

- **O preço que vale é o do servidor.** Ao publicar, o app grava os
  itens com preço em **centavos inteiros** na tabela `itens` do D1.
  Quando o cliente monta o pedido, o servidor recalcula tudo a partir
  dessa tabela — o navegador nunca manda preço. Dinheiro no servidor é
  sempre INTEGER em centavos, nunca float.
- **Item de pedido guarda nome e preço da época.** Mudar o cardápio não
  reescreve o histórico de pedidos já feitos.
- **Reenviar não duplica**: o pedido nasce com uuid gerado na página;
  o mesmo uuid enviado de novo é o mesmo pedido.
- Sinal (Pix agora) e taxa de entrega vêm da configuração publicada do
  cardápio, também decididos no servidor.
- Existem dois cardápios, **Dia a dia** e **Festa**, publicados juntos;
  o link do cliente é um só (`/pedido`) e ele escolhe. Cardápio sem
  item ativo não é publicado (não apaga o que está no ar).

## Custo é informação interna

- **Herança entre cardápios**: o mesmo produto nos dois cardápios herda
  descrição, foto, nome exibido e emoji quando o campo está vazio num
  deles; campo preenchido é override daquele cardápio e vence. Preço
  nunca herda (cada cardápio tem o seu, por mínimo/canal), nem
  ativo/ordem/categoria/sob encomenda. Peso é da receita (igual nos
  dois) e "mostrar peso" ligado num vale nos dois. Herança é só
  leitura na montagem/publicação — nada é gravado nos dados.
- **Custo, margem, lucro e a quebra do kit nunca aparecem para o
  cliente**: nem na mensagem de WhatsApp, nem no comprovante em imagem,
  nem no cardápio público, nem em etiqueta/recibo. Essas saídas mostram
  só valores de venda. (O cardápio público usa lucro só internamente,
  para ordenar destaques — o cliente não vê número nenhum.)
- Quem vê custo: o Admin em tudo, e a **Bete (perfil vendedor)** na
  **formação de custos da encomenda**, dentro do detalhe do pedido:
  custo por item, insumos e embalagens consumidos (sob um segundo
  toque), mão de obra, custo total, lucro bruto e margem. Os custos
  usam preços atuais de insumos/receitas; taxa de entrega fica fora da
  margem.
- Cálculo de custo (`src/store/custos.js`): ingrediente de sub-receita
  entra proporcional ao rendimento; mão de obra fixa entra por lote;
  custo de produção escala pela quantidade pedida. É **custo de
  reposição** (última compra), não custo médio. Ingrediente sem preço,
  removido ou sub-receita inválida marca **custo incompleto/parcial**
  nas telas de margem, preço e formação — nunca vira margem "excelente"
  silenciosa. A margem das Receitas (boa: 50–65%) é sobre a venda sem
  custos fixos/fiados; a "sobra" do Preço Certo desconta isso e por
  isso é menor; a meta do kit é do kit inteiro, com caixa/extras.
- Formação de custos do kit inclui **embalagens + tempo de montar** do
  formato; formato não encontrado ou embalagem itemizada sem custo
  marca custo parcial.

## Kits: trufas + adicional

- Ao criar um kit montável, são **dois lados separados**: o
  **adicional cobrado do cliente** (aba Preço, somado aos sabores no
  modo "soma") e o **custo das embalagens** (aba Embalagem, entra só
  no custo). Ex.: 2 trufas de R$ 7,00 + R$ 5,00 cobrados, gastando
  R$ 2,00 de caixa/laço → sobra de R$ 3,00 da montagem.
- O custo das embalagens pode ser **valor fechado digitado**
  (`custo_embalagem`, R$/kit, opcional/aditivo — formato antigo sem o
  campo vale 0), sem detalhar item a item. Se houver caixa/extras
  itemizados, o manual soma como complemento ("outros custos"), nunca
  substitui nem é ignorado. O tempo de montar é campo à parte,
  opcional: se a sobra do adicional já paga o trabalho, fica zerado.
- No detalhe da encomenda aparece a quebra: **quanto é das trufas e
  quanto é o adicional, por kit** (ex.: 2 trufas de R$ 7,00 + R$ 5,00
  de adicional). O adicional é a diferença para o subtotal gravado no
  pedido. Desde 2026-12-30, custo e quebra são **gravados no pedido
  na hora da venda** (`custoSnapshot`, aditivo): reajuste posterior não
  muda encomenda antiga. Pedido antigo sem snapshot usa o cálculo
  atual como reserva, como antes.
- A quebra aparece **só** no cartão Itens do detalhe, sem duplicar na
  formação de custos — e nunca para o cliente.

## Caderneta e fiado

- A Caderneta é a tela da Bete: fiados em aberto, vencidos, cobranças,
  lançamento de fiado e cobrança com Pix (QR recolhido por padrão,
  expande ao tocar).
- No detalhe do fiado, pagamentos e estornos ficam recolhidos atrás de
  uma linha-resumo ("Recebido R$ X em N pagamentos"); estornar continua
  possível ao expandir.
- Saldo a receber e vencidos alimentam o Painel do Admin (KPI "A
  receber", que soma fiado + falta de pedido fora da Caderneta, sem
  dobrar) e a consulta de Vendas — sem mostrar blocos zerados.
- Fiado nascido de pedido: valor/itens são **só-leitura na Caderneta**
  (corrige-se no pedido); fiado **quitado** não trava cancelar/editar o
  pedido. Receber/quitar relê o banco em transação. Entrega conjunta
  cobra a taxa **uma vez** (complementos zerados, original guardado
  para desfazer). Mínimo do cardápio é valor **ou** quantidade; item
  sem preço não é publicado.
- Financeiro: Pix recebido na **conta da empresa** (a marcada como
  empresarial no cadastro de contas) é de cliente e entra como
  **Receita de Vendas**, mesmo sem correspondência — transferência de
  conta própria continua interna, nunca receita. Na conta **pessoal**,
  Pix novo sem correspondência vai para **"A classificar"** (não vira
  receita sozinho). Histórico já importado não é reclassificado a cada
  abertura; transações gêmeas pedem confirmação em vez de sumir; lucro
  médio inclui meses ruins. "Salvar no Drive" passa
  pelo sync normal (confere/mescla o outro aparelho).

## Estoque e validade

- Edição de estoque é **digitação direta** no campo: sem botões de
  valores rápidos e sem steppers −/+ (decisão do Yves). O stepper −/+
  do **rendimento da receita** foi mantido por decisão expressa.
- Adicionar e editar item usam **o mesmo formulário**, que abre direto
  editando; as únicas diferenças são as necessárias de item já salvo
  (Excluir, Ajustar estoque).
- Na lista de estoque do celular não há botão de ação roubando espaço:
  nome em até duas linhas, preço sempre visível, quantidade em vermelho
  quando precisa repor, e validade próxima/vencida vira uma
  **exclamação clicável** que abre a ficha com o alerta de validade.
  Repor continua pelo toque longo e pela ficha.
- "Ajustar estoque" corrige saldo sem lançar compra nem mexer no
  financeiro; compra de verdade entra pelo cadastro do item. Acerto de
  **contagem** reconcilia o déficit lembrado das produções sem estoque.
- **Estoque zerado/negativo/vencido nunca trava a produção**: concluir
  avisa falta/vencido, a pessoa confirma e produz; o que faltar vira
  déficit **do lote**, para o estorno devolver só o que saiu. Baixa,
  registro do lote, edição (delta) e estorno são transacionais e
  idempotentes por lote.
- Trocar a **unidade base** de item com estoque ou usado em receitas
  (ou a unidade de rendimento de receita em uso) é **bloqueado** com
  explicação, em vez de converter e multiplicar custo/baixa.
- Validade: compra nova **não apaga** o alerta de saldo vencido — ele
  fica até o saldo zerar; saldo zerado limpa a validade antiga.

## Produção

- Produção mostra lotes a produzir (contagem só na aba, sem repetir o
  número em banner e subtítulo) e histórico.
- Na Cozinha, "Total para pesar" abre fechado, com resumo e progresso
  visíveis; o detalhe de pesagem é sob demanda.
- Editar quantidade de produção ajusta o estoque pelo **delta** e não
  reescreve o snapshot de custo/preço; mudar a data do lote também não.
  Lote agendado ganha snapshot **ao concluir**; item de pedido sem
  receita avisa e impede marcar o pedido como pronto ao concluir.
- "Lucro de produção" é **potencial** (preço × produzido, inclui sobra
  não vendida) e exclui agendado, presente e base intermediária. Lote
  de cortesia com valor **zero digitado** continua zero (não volta ao
  valor automático).

## Perfis, PIN e segredos

- **PIN do Admin**: 4 a 6 dígitos, guardado só como hash **PBKDF2**
  com sal (150 mil iterações) — nunca o número. Hash antigo (SHA-256)
  migra automaticamente no primeiro desbloqueio correto. Cinco erros
  seguidos travam por 30 segundos. O PIN é do negócio: viaja no
  backup/sincronização (só o hash) e vale igual em todos os aparelhos
  — decisão confirmada por Yves em 2026-12-30. Se ainda não existe
  PIN, ele pode ser criado no próprio aparelho Vendedor (Área do
  Admin › Definir PIN agora), sem trocar o tipo do aparelho; com PIN
  existente, trocar continua exigindo o PIN atual/Admin. Criar, trocar
  ou remover o PIN grava um carimbo (`atualizadoEm`) e sobe na hora pro
  Drive; no merge do sync o PIN é atômico e **nunca regride**: sem base
  de merge ou com os dois lados alterados, vale o registro inteiro com
  o carimbo mais novo (a remoção é uma lápide com carimbo), nunca a
  cópia antiga do outro aparelho nem sal/hash misturados.
- **Segredos fora do backup**: token do servidor (`ADMIN_TOKEN`) e
  perfil do aparelho ficam só no aparelho onde foram digitados — nunca
  vão para backup nem sincronização (`src/db.js`). Restaurar backup em
  outro aparelho exige digitar a chave de novo. Publicação de cardápio
  é só no servidor (D1); sem a chave, não há publicação nem link.
- Erros do app são registrados só no aparelho (últimos 20, em
  `localStorage`); nada sai sozinho.
- Dados do pedido público (nome, telefone, endereço) e direitos do
  cliente estão descritos em `public/privacidade.html` (LGPD).

## Apresentação (regras do Yves)

- Celular primeiro (~360px): hierarquia clara, estilo SaaS moderno com
  identidade de chocolate/bolos, sem quebra de linha sem necessidade,
  sem nome/tag cortado com reticências.
- Essencial visível, detalhe recolhido, sem duplicação de número na
  mesma tela.
- Lista de clientes sem foto do WhatsApp, sem foto manual e sem
  importação em lote da agenda (decisão expressa).
