/**
 * Dinheiro escrito solto no Dump da Nova entrada:
 * "recebi 3500 reais dia 5", "caiu o salário de 4.200", "conta de luz 230 vence dia 15",
 * "paguei o cartão nubank dia 10 e o valor era 1200,50", "paguei a Vitória 80".
 * Usa a mesma leitura do Dump (classifyDumpLine) e reconhece pagamento de fatura de cartão,
 * que quita a fatura em vez de virar um gasto novo (senão o gasto contaria duas vezes).
 */
import type { FinanceCategory } from './finance'
import { classifyDumpLine } from './dumpCapture'
import { foldText } from './taskPrompt'
import { localTodayIso } from './dates'

export type DinheiroDumpKind = 'gasto' | 'receita' | 'conta' | 'fatura'

export type DinheiroDump = {
  kind: DinheiroDumpKind
  titulo: string
  /** nulo quando a pessoa não disse o valor */
  cents: number | null
  /** gasto/receita: dia do lançamento; conta: vencimento; fatura: dia do pagamento */
  data: string
  categoria: FinanceCategory
  /** só em fatura */
  card: { id: string; nome: string } | null
}

type CartaoRef = { id: string; nome: string }

const PAGOU = /\b(pague|paguei|pagar|pago|paga|pagamos|pagamento|quitei|quitar|quitado)\b/
const FATURA = /\b(fatura|cartao|cartoes)\b/

function escapar(t: string): string
{
  return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** "paguei a fatura do nubank" → o cartão Nubank cadastrado. Com um cartão só, "paguei a fatura" basta. */
export function cartaoDaFatura(linha: string, cards: CartaoRef[] | null | undefined): CartaoRef | null
{
  const f = foldText(linha)
  if (!PAGOU.test(f)) return null
  const lista = cards ?? []
  for (const c of lista)
  {
    const nome = foldText(c.nome).trim()
    if (!nome) continue
    const palavras = nome.split(/\s+/).filter((p) => p.length >= 3 && !['cartao', 'credito', 'debito'].includes(p))
    const citou = f.includes(nome) || palavras.some((p) => new RegExp(`\\b${escapar(p)}\\b`).test(f))
    // "paguei o nubank 1200" sem a palavra fatura também vale, desde que não pareça compra no cartão
    if (citou && (FATURA.test(f) || !/\b(no|com o|pelo)\s+(cartao|credito)\b/.test(f))) return c
  }
  if (lista.length === 1 && /\bfatura\b/.test(f)) return lista[0]!
  return null
}

/** Leitura de dinheiro de uma linha, ou nulo quando a linha não é sobre dinheiro. */
export function lerDinheiroDump(
  linha: string,
  opts: { ref?: Date; cards?: CartaoRef[] | null } = {},
): DinheiroDump | null
{
  const ref = opts.ref ?? new Date()
  const hoje = localTodayIso(ref)
  const lido = classifyDumpLine(linha, { ref })
  const cents = lido.valor != null && lido.valor > 0 ? Math.round(lido.valor * 100) : null
  const card = cartaoDaFatura(linha, opts.cards)
  if (card)
  {
    return {
      kind: 'fatura',
      titulo: `Fatura ${card.nome}`,
      cents,
      data: lido.data ?? hoje,
      categoria: 'outros',
      card,
    }
  }
  if (lido.kind !== 'gasto' && lido.kind !== 'receita' && lido.kind !== 'conta') return null
  const compraNoCartao = lido.kind === 'gasto' ? cartaoDaCompra(linha, opts.cards) : null
  return {
    kind: lido.kind,
    titulo: compraNoCartao ? tirarCartaoDoTitulo(lido.titulo, compraNoCartao) : lido.titulo,
    cents,
    data: lido.data ?? hoje,
    categoria: lido.categoria ?? 'outros',
    card: compraNoCartao,
  }
}

/** "comprei tênis 300 no cartão nubank" / "no nubank": compra lançada no cartão. */
export function cartaoDaCompra(linha: string, cards: CartaoRef[] | null | undefined): CartaoRef | null
{
  const f = foldText(linha)
  for (const c of cards ?? [])
  {
    const palavras = foldText(c.nome).split(/\s+/).filter((p) => p.length >= 3 && !['cartao', 'credito', 'debito'].includes(p))
    if (palavras.length === 0) continue
    const nome = palavras.map(escapar).join('|')
    if (new RegExp(`\\b(?:no|na|com o|com a|pelo|pela)\\s+(?:cartao\\s+(?:de credito\\s+)?(?:do\\s+|da\\s+)?)?(?:${nome})\\b`).test(f)) return c
  }
  return null
}

function tirarCartaoDoTitulo(titulo: string, card: CartaoRef): string
{
  const palavras = card.nome.split(/\s+/).filter((p) => p.length >= 3).map(escapar).join('|')
  const limpo = titulo
    .replace(new RegExp(`\\s*\\b(?:no|na|com o|com a|pelo|pela)\\s+(?:cart[aã]o\\s+(?:de cr[eé]dito\\s+)?(?:do\\s+|da\\s+)?)?(?:${palavras})(?:\\s+(?:${palavras}))*\\b`, 'i'), '')
    .trim()
  return limpo || titulo
}
