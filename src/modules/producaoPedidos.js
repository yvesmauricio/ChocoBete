// O que produzir para os pedidos de um dia. Soma os sabores de TODOS os pedidos
// antes de arredondar, pra não fazer duas formas quando uma atende.
// Trufa sai sempre em forma completa (30g ou mais: 8 cavidades; menor: 12, mesma regra da Cozinha).
import { componentesKitPedido } from './pedidoItens.js'

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
const semFesta = (n) => norm(n).replace(/\s*-\s*festa\s*\d*g$/, '')

export const cavidades = (r) => {
  if (!norm(r.categoria).includes('trufa')) return 0
  const peso = Number(r.peso_unitario || 0)
  return peso >= 30 ? 8 : peso > 0 ? 12 : 0
}

// Item avulso: pelo uuid (pedidos novos) ou pelo nome (pedidos antigos e do site)
function acharReceita(item, receitas) {
  const porId = receitas.find(r => r.uuid === item.uuid)
  if (porId) return porId
  const iguais = receitas.filter(r => semFesta(r.nome) === semFesta(item.nome))
  const festa = /festa|19g/.test(norm(item.categoria))
  return iguais.find(r => (norm(r.tamanho) === 'festa') === festa) || iguais[0]
}

export function planoDeProducao(pedidos, receitas) {
  const total = new Map(), semReceita = new Set()
  const somar = (r, qtd) => {
    // Presente montado: produz os sabores que vão dentro dele
    if (r.eh_kit) {
      for (const ing of r.ingredientes || []) {
        const sabor = ing.tipo === 'receita' && receitas.find(x => x.uuid === ing.id)
        if (!sabor) continue
        const peso = sabor.unidade_rendimento === 'g' ? Number(sabor.peso_unitario) || 1 : 1
        somar(sabor, qtd * ing.quantidade / peso)
      }
      return
    }
    total.set(r.uuid, (total.get(r.uuid) || 0) + qtd)
  }
  for (const p of pedidos) {
    for (const item of p.itens || []) {
      // Mesma leitura da tela: kit guardado em item.kit ou só descrito no nome (pedidos antigos)
      const comps = componentesKitPedido(item)
      const partes = comps.length ? comps : [item]
      for (const parte of partes) {
        const antigoDaFesta = p.cardapioId === 'festa' && !parte.uuid && !parte.categoria
        const r = acharReceita(antigoDaFesta ? { ...parte, categoria: 'Festa' } : parte, receitas)
        if (r) somar(r, Number(parte.qtd) || 0)
        else semReceita.add(parte.nome)
      }
    }
  }
  const linhas = [...total].map(([uuid, pedido]) => {
    const r = receitas.find(x => x.uuid === uuid)
    const cav = cavidades(r)
    const formas = cav ? Math.ceil(pedido / cav) : 0
    const produzir = cav ? formas * cav : Math.ceil(pedido - 1e-9)
    return { uuid, nome: r.nome, pedido: Math.round(pedido * 1000) / 1000, formas, cavidades: cav, produzir, sobra: produzir - pedido }
  }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return { linhas, semReceita: [...semReceita] }
}

export function vespera(iso) {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

// Inversa da data usada para agendar a produção na véspera da entrega.
export function diaSeguinte(iso) {
  if (!iso) return ''
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

// Lote criado pelos pedidos: o horário fixo diz se é para a véspera ou para o próprio dia da entrega.
// Um lote complementar (pedido que chegou depois da produção feita) ganha os milésimos no fim.
export const ehLotePedido = (data) => /T08:07:0[78]/.test(String(data || ''))

export function entregaDoLote(data) {
  const dia = String(data || '').slice(0, 10)
  return String(data || '').includes('T08:07:08') ? dia : diaSeguinte(dia)
}

// Entrega para hoje (ou já vencida) se produz no próprio dia; data futura, na véspera.
export const diaDeProducao = (entrega, hoje) => entrega <= hoje ? entrega : vespera(entrega)
export const marcaDoLote = (entrega, hoje) => `${diaDeProducao(entrega, hoje)}T08:07:0${entrega <= hoje ? 8 : 7}`

export const textoDaLinha = (l) => l.formas
  ? `${l.nome}: ${l.formas} ${l.formas === 1 ? 'forma' : 'formas'} (${l.produzir} un)`
  : `${l.nome}: ${l.produzir} un`

// Arquivo de agenda (.ics): o calendário do celular avisa no dia de produzir
export function eventoDeProducao(dia, linhas) {
  const limpar = (t) => t.replace(/([\\;,])/g, '\\$1')
  const d = dia.replace(/-/g, '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ChocoBete//Producao//PT', 'BEGIN:VEVENT',
    `UID:producao-${d}@chocobete`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART:${d}T090000`, `DTEND:${d}T110000`, 'SUMMARY:Produzir pedidos',
    `DESCRIPTION:${linhas.map(l => limpar(textoDaLinha(l))).join('\\n')}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Produzir pedidos', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
}
