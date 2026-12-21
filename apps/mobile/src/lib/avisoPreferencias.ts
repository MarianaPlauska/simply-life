import { lembrarPreferenciaAviso, type AvisoCategoria, type AvisoOpcaoId, type AvisoPreferencias } from '@simply-life/shared'
import { readLocalJson, writeLocalJson } from './localJsonStore'

/** Última escolha de aviso por tipo de compromisso, guardada no aparelho. */
const KEY = 'sunfy-aviso-preferencias-v1'

let cache: AvisoPreferencias | null = null

export async function lerPreferenciasAviso(): Promise<AvisoPreferencias>
{
  if (cache) return cache
  cache = (await readLocalJson<AvisoPreferencias>(KEY)) ?? {}
  return cache
}

export function preferenciasAvisoEmCache(): AvisoPreferencias
{
  return cache ?? {}
}

export async function guardarEscolhaAviso(categoria: AvisoCategoria, ids: AvisoOpcaoId[]): Promise<void>
{
  const atual = await lerPreferenciasAviso()
  cache = lembrarPreferenciaAviso(atual, categoria, ids)
  await writeLocalJson(KEY, cache)
}
