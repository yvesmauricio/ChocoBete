// P2 da auditoria de telas vazias (2027-01-01): checklist de primeiros
// passos no Painel (Admin) e no dashboard (Bete), progresso derivado
// do estado real, some quando o essencial acaba ou é dispensado, e
// quem já opera completo nunca vê.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarPrimeirosPassos } from '../src/modules/primeirosPassos.js'

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const painel = ler('src/views/TabPainel.vue')
const caderneta = ler('src/views/TabCaderneta.vue')
const componente = ler('src/components/PrimeirosPassos.vue')
const ajustes = ler('src/views/TabAjustes.vue')
const clientes = ler('src/views/TabClientes.vue')
const store = ler('src/store.js')

const COMPLETO = {
  empresa: { nome: 'ChocoBete', whatsapp_pedidos: '(21) 99999-0000' },
  pixPronto: true, insumos: 46, receitasComPreco: 61,
  itemCardapioAtivo: true, cardapioPublicado: true,
  clientes: 53, pedidos: 6, lojas: 16, clientesFiado: 53, fiados: 257,
  vendedorConvidado: true,
}

test('zerado: Admin vê os 7 passos, nenhum feito, próximo é a empresa', () => {
  const c = montarPrimeirosPassos({ perfil: 'admin', estado: {} })
  assert.equal(c.visivel, true)
  assert.equal(c.feitos, 0)
  assert.equal(c.total, 7)
  assert.equal(c.proximoId, 'empresa')
  assert.deepEqual(c.passos.map(p => p.id),
    ['empresa', 'insumo', 'receita', 'item-cardapio', 'publicar', 'cliente', 'vendedor'])
})

test('parcial: progresso acompanha o estado real, passo a passo', () => {
  const c = montarPrimeirosPassos({
    perfil: 'admin',
    estado: {
      empresa: { nome: 'Doces da Ana', whatsapp_pedidos: '21999990000' },
      pixPronto: true, insumos: 3,
    },
  })
  assert.equal(c.feitos, 2)
  assert.equal(c.proximoId, 'receita')
  assert.equal(c.visivel, true)
  // Sem Pix (nem WhatsApp como chave), empresa não conta como pronta.
  const semPix = montarPrimeirosPassos({
    perfil: 'admin',
    estado: { empresa: { nome: 'Doces da Ana', whatsapp_pedidos: '21999990000' }, pixPronto: false },
  })
  assert.equal(semPix.passos[0].feito, false)
})

test('completo (quem já opera): checklist não aparece', () => {
  const c = montarPrimeirosPassos({ perfil: 'admin', estado: COMPLETO })
  assert.equal(c.completo, true)
  assert.equal(c.feitos, 7)
  assert.equal(c.visivel, false)
})

test('opcional não segura o cartão: essencial feito sem vendedor some', () => {
  const c = montarPrimeirosPassos({
    perfil: 'admin', estado: { ...COMPLETO, vendedorConvidado: false },
  })
  assert.equal(c.completo, true)
  assert.equal(c.visivel, false)
})

test('dispensado some mesmo zerado', () => {
  const c = montarPrimeirosPassos({ perfil: 'admin', estado: { dispensado: true } })
  assert.equal(c.visivel, false)
})

test('Bete: só passos dela, sem custo/preço de custo no texto', () => {
  const c = montarPrimeirosPassos({ perfil: 'vendedor', estado: {} })
  assert.equal(c.visivel, true)
  assert.deepEqual(c.passos.map(p => p.id), ['produtos', 'pix', 'loja', 'cliente', 'fiado'])
  assert.doesNotMatch(JSON.stringify(c.passos), /custo|margem|lucro/i)
  const pronta = montarPrimeirosPassos({ perfil: 'vendedor', estado: COMPLETO })
  assert.equal(pronta.visivel, false)
})

test('fiação: Painel e dashboard montam o cartão com destinos certos', () => {
  assert.match(painel, /<PrimeirosPassos perfil="admin" @acao="abrirPrimeiroPasso" \/>/)
  assert.match(painel, /empresa: \['ajustes', \{ modo: 'empresa', origem: 'painel' \}\]/)
  assert.match(painel, /insumo: \['insumos', \{ modo: 'novo-insumo', origem: 'painel' \}\]/)
  assert.match(painel, /receita: \['receitas', \{ modo: 'nova-receita', origem: 'painel' \}\]/)
  assert.match(painel, /cliente: \['clientes', \{ modo: 'novo-cliente', origem: 'painel' \}\]/)
  assert.match(painel, /vendedor: \['ajustes', \{ modo: 'vendedor', origem: 'painel' \}\]/)
  assert.match(caderneta, /<PrimeirosPassos perfil="vendedor" @acao="abrirPrimeiroPasso" \/>/)
  assert.match(caderneta, /if \(passo === 'produtos'\) \{ copiarAvisoAdmin\(\); return \}/)
  assert.match(caderneta, /irParaNovaVenda\(\)/)
})

test('modos novos são tipados e consumidos na tela certa', () => {
  assert.match(store, /ajustes: \['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor'\]/)
  assert.match(store, /clientes: \['fiado', 'novo-cliente'\]/)
  assert.match(ajustes, /consumirPedidoNavegacao\('ajustes', \['backup', 'conflitos', 'contas', 'contas-lista', 'empresa', 'vendedor'\]\)/)
  assert.match(ajustes, /pedido\.modo === 'empresa'\) abaAtiva\.value = 'perfil'/)
  assert.match(clientes, /pedido\.modo === 'novo-cliente'\) miolo\.value\?\.abrirNovo\(\)/)
})

test('componente deriva do estado real e dispensa por perfil', () => {
  assert.match(componente, /montarPrimeirosPassos\(\{ perfil: props\.perfil/)
  assert.match(componente, /primeiros_passos_dispensado_\$\{props\.perfil\}/)
  assert.match(componente, /cardapio_publicado_em/)
  assert.match(componente, /role="progressbar"/)
  // Antes de carregar não pisca para quem já opera.
  assert.match(componente, /dispensado: dispensado\.value \|\| !carregado\.value/)
})
