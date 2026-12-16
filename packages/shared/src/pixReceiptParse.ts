/**
 * Leitor determinístico de comprovante Pix / notificação bancária colada ou recebida
 * via Compartilhar. Extrai valor, data, tipo (entrada/saída) e estabelecimento/destinatário.
 */
import type { ImportedTransactionRow } from './financeImportExport'
import { localTodayIso } from './dates'

function parseMoneyBr(raw: string): number | null
{
  const s = raw.trim()
  if (!s) return null
  const hasComma = s.includes(',')
  const norm = hasComma ? s.replace(/\./g, '').replace(',', '.') : s
  const n = Number(norm)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100) / 100
}

function extractDate(text: string, fallbackIso: string): string
{
  const iso = /\b(20\d{2}-\d{2}-\d{2})\b/.exec(text)
  if (iso) return iso[1]!
  const br = /\b(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\b/.exec(text)
  if (br)
  {
    const dd = br[1]!
    const mm = br[2]!
    const yy = br[3]
      ? (br[3].length === 2 ? `20${br[3]}` : br[3])
      : fallbackIso.slice(0, 4)
    return `${yy}-${mm}-${dd}`
  }
  return fallbackIso
}

function cleanMerchant(raw: string): string
{
  return raw
    .replace(/\b(?:no valor de|valor|em|às|as|dia|data|via|pelo|pela|com|cartao|cartão|credito|crédito|debito|débito)\b.*$/i, '')
    .replace(/[•|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-:–—\s]+|[-:–—\s]+$/g, '')
}

export function parseBankTextSnippet(raw: string, todayIso = localTodayIso()): ImportedTransactionRow | null
{
  const text = (raw || '').trim()
  if (!text) return null

  const moneyMatch = /(?:R\$\s*)(\d{1,3}(?:\.\d{3})*,\d{2}|\d+(?:[.,]\d{2}))/i.exec(text)
    ?? /\b(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})\b/.exec(text)
  if (!moneyMatch) return null

  const valor = parseMoneyBr(moneyMatch[1]!)
  if (valor == null) return null

  const lower = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const isIncome = /\b(recebeu|recebido|pix recebido|transferencia recebida|credito em conta|estorno|cashback|salario|deposito)\b/.test(lower)
  const tipo: 'receita' | 'despesa' = isIncome ? 'receita' : 'despesa'
  const data = extractDate(text, todayIso)

  const withoutMoney = text
    .replace(/\b(?:no valor de|valor de|valor|de)\s*R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}|\b(?:no valor de|valor de|valor|de)\s*\d+(?:[.,]\d{2})\b/gi, ' ')
    .replace(/R\$\s*[\d.,]+/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()

  let title = ''
  const paraDeEm = /(?:compra aprovada\s+(?:em|no|na)|pagou\s+(?:para|em)|pix enviado\s+para|transfer[êe]ncia\s+(?:para|de)|recebeu\s+(?:de|pix de)|pix recebido\s+de|\bpara|\bem|\bde)\s+([A-ZÀ-ÿ0-9][^\n\r,;]{2,60})/i.exec(withoutMoney)
  if (paraDeEm?.[1])
  {
    title = cleanMerchant(paraDeEm[1])
  }
  if (!title)
  {
    const lines = withoutMoney.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    for (const line of lines)
    {
      if (/^(?:comprovante|pix|valor|data|horario)$/i.test(line)) continue
      const cleaned = cleanMerchant(line)
      if (cleaned.length >= 3)
      {
        title = cleaned.slice(0, 60)
        break
      }
    }
  }
  if (!title) title = tipo === 'receita' ? 'Pix recebido' : 'Lançamento bancário'

  return {
    descricao: title,
    valor,
    tipo,
    data,
  }
}
