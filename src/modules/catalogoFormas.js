// Catálogo de formas e embalagens (fotos + ficha técnica). Fica em config, então entra no backup.
import { configGet, configSet } from '../db.js'

const CHAVE = 'catalogo_formas'

export async function carregarCatalogo() {
  const v = await configGet(CHAVE, [])
  return Array.isArray(v) ? v : []
}
export const salvarCatalogo = (lista) => configSet(CHAVE, lista)

export const resumoDoItem = (f) =>
  [f.cavidades && `${f.cavidades} cavidades`, f.peso, f.medidas, f.comporta, f.local && `guardada: ${f.local}`]
    .filter(Boolean).join(' · ')
