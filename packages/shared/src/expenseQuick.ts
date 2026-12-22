import { parseBrlNumber } from './taskPrompt'

// "R$ 1.250,00", "1.250", "45,90", "12.5", "500"
const VALOR_RE = /(R\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(\s*reais)?/gi

/**
 * Gasto digitado num campo só: "café 12,50", "12.5 uber", "Mercado R$ 1.250,00".
 * Vale o número com R$ ou "reais"; sem isso, o último número ("2 pizzas 45" é 45).
 */
export function parseExpenseQuick(text: string): { titulo: string; valor: number } | null
{
  const t = text.trim()
  if (!t) return null
  const achados = [...t.matchAll(VALOR_RE)]
  if (!achados.length) return null
  const m = achados.find((a) => a[1] || a[3]) ?? achados[achados.length - 1]
  const valor = parseBrlNumber(m[2])
  if (valor == null) return null
  const titulo = (t.slice(0, m.index) + t.slice((m.index ?? 0) + m[0].length)).replace(/\s+/g, ' ').trim() || 'Gasto'
  return { titulo, valor }
}
