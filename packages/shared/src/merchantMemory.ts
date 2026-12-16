/**
 * Memória determinística local de estabelecimento -> categoria, aprendida a partir
 * das escolhas anteriores da própria pessoa. Zero IA.
 */
import type { FinanceTx } from './finance'
import { mapImportedCategory } from './financeImportExport'

export function normalizeMerchantKey(title: string): string
{
  return (title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b\d+\s*\/\s*\d+\b/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/[^a-z\s]+/g, ' ')
    .replace(/\b(pix|ted|doc|compra|debito|credito|cartao|pagamento|pag|loja|ltda|me|sa|epp|eireli|em|para|de)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function learnMerchantCategories(
  txs: Pick<FinanceTx, 'titulo' | 'categoria'>[],
): Record<string, string>
{
  const counts = new Map<string, Map<string, number>>()
  for (const tx of txs)
  {
    if (!tx.categoria || tx.categoria === 'outros') continue
    const key = normalizeMerchantKey(tx.titulo)
    if (key.length < 3) continue
    const catMap = counts.get(key) ?? new Map<string, number>()
    catMap.set(tx.categoria, (catMap.get(tx.categoria) ?? 0) + 1)
    counts.set(key, catMap)
  }

  const out: Record<string, string> = {}
  for (const [key, catMap] of counts.entries())
  {
    let bestCat = ''
    let bestCount = 0
    for (const [cat, count] of catMap.entries())
    {
      if (count > bestCount)
      {
        bestCat = cat
        bestCount = count
      }
    }
    if (bestCat) out[key] = bestCat
  }
  return out
}

export function predictCategoryForTitle(
  title: string,
  memory: Record<string, string>,
  known: { id: string; label: string }[] = [],
): string | null
{
  const key = normalizeMerchantKey(title)
  if (key.length >= 3)
  {
    if (memory[key]) return memory[key]!
    for (const [memKey, cat] of Object.entries(memory))
    {
      if (memKey.length >= 4 && (key.includes(memKey) || memKey.includes(key))) return cat
    }
  }
  const byRule = mapImportedCategory(title, known)
  return byRule !== 'outros' ? byRule : null
}
