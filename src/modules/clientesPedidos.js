// Clientes de PEDIDOS (site e balcão). Lógica pura: junta os pedidos por telefone
// (ou por nome, quando não há telefone) com o cadastro salvo pelo Admin.
// Não tem relação de escrita com a Caderneta.
import { chaveTelefone } from '../composables/useCaderneta.js'

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLowerCase()

export function chaveCliente(nome, telefone) {
  const tel = chaveTelefone(telefone)
  if (tel) return `tel:${tel}`
  const n = semAcento(nome)
  return n ? `nome:${n}` : '' // venda de balcão sem nome nem telefone não vira cliente
}

export function montarClientes(pedidos = [], salvos = []) {
  const clientes = new Map() // uuid → cliente
  const apelidos = new Map() // chave (inclusive a do telefone corrigido) → uuid
  for (const s of salvos) {
    clientes.set(s.uuid, { ...s, pedidos: [], total: 0, salvo: true })
    apelidos.set(s.uuid, s.uuid)
  }
  for (const s of salvos) { // contatos que foram mesclados neste
    for (const k of s.chaves || []) if (!apelidos.has(k)) apelidos.set(k, s.uuid)
  }
  for (const s of salvos) {
    const atual = chaveCliente(s.nome, s.telefone)
    if (atual && !apelidos.has(atual)) apelidos.set(atual, s.uuid)
  }

  const ordem = [...pedidos].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)))
  for (const p of ordem) {
    const chave = chaveCliente(p.clienteNome, p.clienteTelefone)
    if (!chave) continue
    const uuid = apelidos.get(chave) || chave
    if (!clientes.has(uuid)) {
      clientes.set(uuid, { uuid, nome: p.clienteNome || 'Sem nome', telefone: p.clienteTelefone || '', endereco: '', obs: '', pedidos: [], total: 0, salvo: false })
    }
    const c = clientes.get(uuid)
    c.pedidos.push(p)
    if (!c.endereco && !c.salvo && p.endereco) c.endereco = p.endereco
    if (p.status !== 'cancelado') c.total += Number(p.total) || 0
  }
  return [...clientes.values()]
}

/** Registro que vai para o banco (sem os dados calculados). */
export const paraSalvar = (c) => ({
  uuid: c.uuid,
  nome: String(c.nome || '').trim(),
  telefone: String(c.telefone || '').trim(),
  endereco: String(c.endereco || '').trim(),
  obs: String(c.obs || '').trim(),
  chaves: [...(c.chaves || [])],
  // Exemplo continua exemplo ao editar (P3): apagar tudo depende da marca.
  ...(c.exemplo ? { exemplo: true } : {}),
})

/** Junta `outro` em `manter`: os pedidos antigos e futuros dele passam para `manter`. */
export function mesclarClientes(manter, outro) {
  const chaves = [...(manter.chaves || []), outro.uuid, ...(outro.chaves || []), chaveCliente('', outro.telefone)]
  return paraSalvar({
    ...manter,
    telefone: manter.telefone || outro.telefone,
    endereco: manter.endereco || outro.endereco,
    obs: [...new Set([manter.obs, outro.obs].filter(Boolean))].join(' · '),
    chaves: [...new Set(chaves.filter(k => k && k !== manter.uuid))],
  })
}
