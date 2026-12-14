import { classifyDump, type DumpItem } from '@simply-life/shared'

export type DumpReadResult = {
  items: DumpItem[]
  /** A captura fica na leitura local. Os outros valores existem para chamadas antigas. */
  via: 'local' | 'ia' | 'guest' | 'offline' | 'error' | 'quota' | 'no_ai'
}

/** Leitura local instantânea, sem rede. */
export function readDumpLocally(text: string, ref = new Date()): DumpItem[]
{
  return classifyDump(text, { ref })
}

/**
 * Não chama modelo. Quem ainda importa esta função recebe a leitura local.
 */
export async function refineDumpWithAi(
  local: DumpItem[],
  _opts: { isGuest?: boolean; ref?: Date } = {},
): Promise<DumpReadResult>
{
  return { items: local, via: 'local' }
}
