/**
 * Parser determinístico de extratos .OFX (SGML 1.x dos bancos brasileiros e XML 2.x)
 * + detecção automática entre OFX, CSV e texto de comprovante Pix.
 */
import { parseTransactionsCsv, type ImportedTransactionRow } from './financeImportExport'
import { parseBankTextSnippet } from './pixReceiptParse'
import { localTodayIso } from './dates'

function readOfxTag(block: string, tag: string): string | null
{
  const xml = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i').exec(block)
  if (xml) return xml[1]!.trim()
  const sgml = new RegExp(`<${tag}>([^<\\r\\n]+)`, 'i').exec(block)
  return sgml ? sgml[1]!.trim() : null
}

function parseOfxDate(raw: string | null, fallback: string): string
{
  if (!raw) return fallback
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(raw.trim())
  if (!m) return fallback
  return `${m[1]}-${m[2]}-${m[3]}`
}

function parseOfxAmount(raw: string | null): number | null
{
  if (!raw) return null
  const clean = raw.trim().replace(/\s+/g, '')
  const normalized = clean.includes(',') && !clean.includes('.')
    ? clean.replace(',', '.')
    : clean.includes(',') && clean.includes('.')
      ? clean.replace(/\./g, '').replace(',', '.')
      : clean
  const n = Number(normalized)
  return Number.isFinite(n) && n !== 0 ? n : null
}

export function parseOfxTransactions(raw: string, fallbackIso = localTodayIso()): ImportedTransactionRow[]
{
  const text = (raw || '').trim()
  if (!text) return []

  const blocks: string[] = []
  const re = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>|<\/CCSTMTRS>|$))/gi
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null)
  {
    if (match[1]) blocks.push(match[1])
  }

  const out: ImportedTransactionRow[] = []
  for (const block of blocks)
  {
    const amt = parseOfxAmount(readOfxTag(block, 'TRNAMT'))
    if (amt == null) continue
    const trnType = (readOfxTag(block, 'TRNTYPE') ?? '').toUpperCase()
    const tipo: 'receita' | 'despesa' = amt > 0 || trnType === 'CREDIT' && amt >= 0 ? 'receita' : 'despesa'
    const valor = Math.round(Math.abs(amt) * 100) / 100
    const data = parseOfxDate(readOfxTag(block, 'DTPOSTED'), fallbackIso)
    const name = readOfxTag(block, 'NAME')
    const memo = readOfxTag(block, 'MEMO')
    const descricao = (memo && name && memo !== name ? `${name} · ${memo}` : (memo || name || 'Lançamento OFX'))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120)

    out.push({
      descricao,
      valor,
      tipo,
      data,
    })
  }
  return out
}

export function parseAnyBankImport(
  raw: string,
  todayIso = localTodayIso(),
): { format: 'ofx' | 'csv' | 'pix' | 'empty'; rows: ImportedTransactionRow[] }
{
  const text = (raw || '').trim()
  if (!text) return { format: 'empty', rows: [] }

  if (/<OFX\b|<STMTTRN>/i.test(text))
  {
    const rows = parseOfxTransactions(text, todayIso)
    return { format: 'ofx', rows }
  }

  const csvRows = parseTransactionsCsv(text)
  if (csvRows.length > 0)
  {
    return { format: 'csv', rows: csvRows }
  }

  const pixRow = parseBankTextSnippet(text, todayIso)
  if (pixRow)
  {
    return { format: 'pix', rows: [pixRow] }
  }

  return { format: 'empty', rows: [] }
}
