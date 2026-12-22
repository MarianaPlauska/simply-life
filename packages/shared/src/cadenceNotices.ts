import type { NotifyCadence } from './axelVoice'
import type { MobileTask } from './tasks'
import { mondayOfIso, type BlocoOcorrencia } from './meuMundo'
import { addDaysIso, horaCurtaPt, localTodayIso } from './dates'

/**
 * Avisos do ritmo escolhido, só com o que a pessoa tem de verdade.
 * Um por dia. Dia sem tarefa, bloco ou descoberta fica em silêncio.
 */

export type CadenceNotice = { key: string; at: Date; title: string; body: string; url: string }

export type CadenceInput = {
  tarefas: MobileTask[]
  /** ocorrências do Meu Mundo já expandidas, pelo menos de hoje até daqui a 8 dias */
  ocorrencias: BlocoOcorrencia[]
  /** livre de cada dia (ex.: resumoDia), opcional */
  livre?: Record<string, { inicio: number; fim: number } | null>
  /** padrão real que o AXEL achou (carta); sem isso, não há aviso de carta */
  descoberta?: string | null
}

type Item = { titulo: string; inicio: number | null }

const GENERIC_WEEK = 'Uma semana nova começou. Quando quiser, dá uma olhada no que vem e escolha o que importa.'
const BATCH_DAYS = 5

function at(dia: string, hour: number): Date
{
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d, hour, 0, 0)
}

function coisas(n: number): string
{
  return `${n} ${n === 1 ? 'coisa' : 'coisas'}`
}

function itensDoDia(dia: string, input: CadenceInput): Item[]
{
  const out: Item[] = [
    ...input.tarefas
      .filter((t) => t.status !== 'done' && (t.dataVencimento ?? '').slice(0, 10) === dia)
      .map((t) => ({ titulo: t.titulo, inicio: t.horaMinutos })),
    ...input.ocorrencias
      .filter((o) => o.dia === dia && o.status == null)
      .map((o) => ({ titulo: o.bloco.titulo, inicio: o.inicio })),
  ]
  return out.sort((a, b) => (a.inicio ?? 24 * 60) - (b.inicio ?? 24 * 60))
}

/** 9h: "Hoje: 4 coisas. Começa com Academia às 7h." */
export function avisoManha(dia: string, input: CadenceInput): string | null
{
  const itens = itensDoDia(dia, input)
  if (!itens.length) return null
  const first = itens[0]
  return `Hoje: ${coisas(itens.length)}. ${first.inicio != null ? `Começa com ${first.titulo} às ${horaCurtaPt(first.inicio)}.` : `A primeira é ${first.titulo}.`} Uma de cada vez.`
}

/** 15h: o que ainda está pela frente; sem nada, a descoberta da carta (se houver). */
export function avisoTarde(dia: string, input: CadenceInput): string | null
{
  const resto = itensDoDia(dia, input).filter((i) => i.inicio == null || i.inicio >= 15 * 60)
  if (resto.length)
  {
    const nomes = resto.slice(0, 2).map((i) => (i.inicio != null ? `${i.titulo} às ${horaCurtaPt(i.inicio)}` : i.titulo))
    const mais = resto.length > 2 ? ` e mais ${resto.length - 2}` : ''
    return `Ficaram ${resto.length} para hoje: ${nomes.join(' e ')}${mais}. Se não couber, tudo bem.`
  }
  return input.descoberta?.trim() ? `O AXEL notou uma coisa: ${input.descoberta.trim()}` : null
}

/** 21h: "Amanhã: 3 coisas, livre das 15h às 17h." */
export function avisoNoite(amanha: string, input: CadenceInput): string | null
{
  const n = itensDoDia(amanha, input).length
  if (!n) return null
  const livre = input.livre?.[amanha]
  return `Amanhã: ${coisas(n)}${livre ? `, livre das ${horaCurtaPt(livre.inicio)} às ${horaCurtaPt(livre.fim)}` : ''}. Quer dar uma olhada?`
}

/** Segunda 11h: como foi a semana anterior e o que vem nesta. */
export function avisoSemana(segunda: string, input: CadenceInput): string | null
{
  const de = addDaysIso(segunda, -7)
  const feitas = input.tarefas.filter((t) =>
  {
    if (t.status !== 'done' || !t.concluidoEm) return false
    const d = localTodayIso(new Date(t.concluidoEm))
    return d >= de && d < segunda
  }).length
  let plano = 0
  let primeiro: { dia: string; item: Item } | null = null
  for (let i = 0; i < 7; i++)
  {
    const dia = addDaysIso(segunda, i)
    const itens = itensDoDia(dia, input)
    plano += itens.length
    const timed = itens.find((x) => x.inicio != null)
    if (!primeiro && timed) primeiro = { dia, item: timed }
  }
  const partes: string[] = []
  if (feitas) partes.push(`Semana passada: ${feitas} ${feitas === 1 ? 'tarefa concluída' : 'tarefas concluídas'}.`)
  if (plano)
  {
    const dias = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
    const dow = at(primeiro?.dia ?? segunda, 12).getDay()
    partes.push(`Esta semana: ${coisas(plano)} no plano${primeiro ? `, a primeira é ${primeiro.item.titulo} ${dow === 0 || dow === 6 ? 'no' : 'na'} ${dias[dow]} às ${horaCurtaPt(primeiro.item.inicio!)}` : ''}.`)
  }
  if (input.descoberta?.trim()) partes.push(`O AXEL notou: ${input.descoberta.trim()}`)
  return partes.length ? partes.join(' ') : null
}

/** O primeiro horário do dia que ainda vai chegar e tem algo real. Os outros ficam quietos. */
function primeiroAvisoDoDia(dia: string, input: CadenceInput, soon: number): CadenceNotice | null
{
  const slots: { h: number; title: string; body: string | null; url: string }[] = [
    { h: 9, title: 'Bom dia. Seu dia de hoje', body: avisoManha(dia, input), url: '/' },
    { h: 15, title: 'Como está a tarde?', body: avisoTarde(dia, input), url: '/' },
    { h: 21, title: 'Uma olhada no amanhã', body: avisoNoite(addDaysIso(dia, 1), input), url: '/planejar-amanha' },
  ]
  for (const s of slots)
  {
    if (!s.body) continue
    const when = at(dia, s.h)
    if (when.getTime() <= soon) continue
    return { key: `${dia}-${s.h}`, at: when, title: s.title, body: s.body, url: s.url }
  }
  return null
}

/** Lista de avisos locais para o ritmo escolhido. */
export function cadencePlan(cadence: NotifyCadence, now: Date, input: CadenceInput): CadenceNotice[]
{
  const hoje = localTodayIso(now)
  const soon = now.getTime() + 30000
  const out: CadenceNotice[] = []
  if (cadence === 'batch3')
  {
    for (let d = 0; d < BATCH_DAYS; d++)
    {
      const dia = addDaysIso(hoje, d)
      const unico = primeiroAvisoDoDia(dia, input, soon)
      if (unico) out.push(unico)
    }
  }
  if (cadence === 'once')
  {
    let segunda = mondayOfIso(hoje)
    if (at(segunda, 11).getTime() <= soon) segunda = addDaysIso(segunda, 7)
    for (let w = 0; w < 2; w++)
    {
      const dia = addDaysIso(segunda, w * 7)
      const body = w === 0 ? avisoSemana(dia, input) : null
      out.push({ key: `${dia}-11`, at: at(dia, 11), title: 'Sua semana', body: body ?? GENERIC_WEEK, url: '/semana' })
    }
  }
  return out
}
