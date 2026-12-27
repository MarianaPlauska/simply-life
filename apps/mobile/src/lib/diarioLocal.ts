import { isPersistReady, persistStorage, whenPersistReady } from './persistStorage'

/** Diário: um texto por dia, gravado no aparelho e sincronizado com a conta. */
const NOTAS = 'sunfy-day-notes'

export function lerDiario(): Record<string, string>
{
  try
  {
    const raw = persistStorage.getItem(NOTAS)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed))
    {
      if (typeof value === 'string') out[key] = value
    }
    return out
  }
  catch
  {
    return {}
  }
}

export async function lerDiarioPronto(): Promise<Record<string, string>>
{
  await whenPersistReady()
  return lerDiario()
}

export function salvarDiaNoDiario(dayIso: string, texto: string): void
{
  const aplicar = () =>
  {
    const all = lerDiario()
    if (texto.trim()) all[dayIso] = texto.trim()
    else delete all[dayIso]
    persistStorage.setItem(NOTAS, JSON.stringify(all))
  }
  if (!isPersistReady())
  {
    void whenPersistReady().then(aplicar)
    return
  }
  aplicar()
}
