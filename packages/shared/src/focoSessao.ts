import { firstTinyStep } from './eveningPlan'

export type PassoFoco = { id: string; texto: string; feito: boolean }

/** Minutos que "Mais 10 min" soma ao foco. */
export const MAIS_MINUTOS_FOCO = 10

/** Passo da vez: a primeira subtarefa não feita. */
export function passoAtual<T extends PassoFoco>(checklist: T[]): T | null
{
  return checklist.find((c) => !c.feito) ?? null
}

/** Texto do passo da vez; sem subtarefa pendente, o primeiro passo mínimo pelo título. */
export function textoDoPasso(titulo: string, checklist: PassoFoco[]): string
{
  return passoAtual(checklist)?.texto ?? firstTinyStep(titulo, checklist)
}

/** Marca o passo da vez e devolve o próximo. */
export function avancarPasso<T extends PassoFoco>(checklist: T[]): { checklist: T[]; feitoId: string | null; proximo: T | null }
{
  const atual = passoAtual(checklist)
  if (!atual) return { checklist, feitoId: null, proximo: null }
  const next = checklist.map((c) => (c.id === atual.id ? { ...c, feito: true } : c))
  return { checklist: next, feitoId: atual.id, proximo: passoAtual(next) }
}

/** Soma minutos ao que falta e ao total (o total segura o anel coerente). */
export function estenderFoco(
  remainingSec: number,
  durationSec: number,
  minutos: number = MAIS_MINUTOS_FOCO,
): { remainingSec: number; durationSec: number }
{
  const extra = Math.max(0, Math.round(minutos)) * 60
  const resto = Math.max(0, remainingSec)
  const total = Math.max(durationSec, resto)
  return { remainingSec: resto + extra, durationSec: total + extra }
}

/** Relógio zerado. */
export function focoAcabou(remainingSec: number): boolean
{
  return remainingSec <= 0
}
