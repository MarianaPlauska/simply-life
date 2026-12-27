import type { NotifyCadence } from './axelVoice'
import type { MobileTask } from './tasks'
import { mondayOfIso, type BlocoOcorrencia } from './meuMundo'
import { addDaysIso, horaCurtaPt, localTodayIso } from './dates'

/**
 * Avisos do ritmo escolhido, só com o que a pessoa tem de verdade.
 *
 * Por que assim:
 * - Horário fixo e previsível: avisos em 3 lotes no dia (9h, 15h, 21h) deram menos estresse e
 *   mais sensação de controle do que avisos a toda hora ou nenhum aviso (Fitz et al., 2019).
 * - Relevância antes de volume: aviso sem nada real ensina a ignorar (habituação). Dia vazio
 *   fica em silêncio.
 * - TDAH: lembrar "na hora certa" é a parte difícil; o aviso dá o primeiro passo concreto e
 *   um item por vez, em vez de lista.
 * - Ansiedade: sem cobrança nem "atrasado"; sempre uma saída ("pode ir para amanhã").
 * - Texto varia com o dia para não virar ruído de fundo.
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
const DIAS_AGENDADOS = 7

function at(dia: string, hour: number): Date
{
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(y, m - 1, d, hour, 0, 0)
}

/** Mesma frase no mesmo dia, frase diferente no dia seguinte. */
function variante<T>(dia: string, opcoes: T[]): T
{
  const n = Math.round(at(dia, 12).getTime() / 86_400_000)
  return opcoes[((n % opcoes.length) + opcoes.length) % opcoes.length]
}

function coisas(n: number): string
{
  return `${n} ${n === 1 ? 'coisa' : 'coisas'}`
}

function itemTxt(i: Item): string
{
  return i.inicio != null ? `${i.titulo} às ${horaCurtaPt(i.inicio)}` : i.titulo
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

function feitasNoDia(dia: string, input: CadenceInput): number
{
  return input.tarefas.filter((t) => t.status === 'done' && t.concluidoEm && localTodayIso(new Date(t.concluidoEm)) === dia).length
}

/** 9h: quantas coisas e qual é a primeira, com um passo só. */
export function avisoManha(dia: string, input: CadenceInput): string | null
{
  const itens = itensDoDia(dia, input)
  if (!itens.length) return null
  const first = itens[0]
  const n = coisas(itens.length)
  if (itens.length === 1)
  {
    return variante(dia, [
      `Hoje tem uma coisa só: ${itemTxt(first)}. O resto do dia é seu.`,
      `Uma coisa para hoje: ${itemTxt(first)}. Dá para fazer com calma.`,
    ])
  }
  return variante(dia, [
    `Hoje: ${n}. ${first.inicio != null ? `Começa com ${itemTxt(first)}.` : `A primeira é ${first.titulo}.`} Uma de cada vez.`,
    `${n[0].toUpperCase()}${n.slice(1)} hoje. Comece por ${itemTxt(first)}; o resto espera a vez.`,
    `Seu dia tem ${n}. Primeiro passo: ${itemTxt(first)}. Só ele já conta.`,
  ])
}

/** 15h: o que ainda está pela frente; dia fechado vira reconhecimento; sem nada, a carta. */
export function avisoTarde(dia: string, input: CadenceInput): string | null
{
  const resto = itensDoDia(dia, input).filter((i) => i.inicio == null || i.inicio >= 15 * 60)
  if (resto.length)
  {
    const nomes = resto.slice(0, 2).map(itemTxt)
    const mais = resto.length > 2 ? ` e mais ${resto.length - 2}` : ''
    const lista = `${nomes.join(' e ')}${mais}`
    return variante(dia, [
      `Ficaram ${resto.length} para hoje: ${lista}. Se não couber, tudo bem.`,
      `Para a tarde: ${lista}. Escolha uma; o resto pode ir para amanhã.`,
      `Ainda dá tempo de ${resto[0].titulo}${resto.length > 1 ? ` (e mais ${resto.length - 1})` : ''}. Se hoje não for o dia, adiar também é decidir.`,
    ])
  }
  const feitas = feitasNoDia(dia, input)
  if (feitas > 0)
  {
    return variante(dia, [
      `Você fechou o que tinha para hoje (${feitas} ${feitas === 1 ? 'feita' : 'feitas'}). O resto da tarde é seu.`,
      `Dia resolvido: ${feitas} ${feitas === 1 ? 'tarefa feita' : 'tarefas feitas'}. Pode desacelerar.`,
    ])
  }
  return input.descoberta?.trim() ? `O AXEL notou uma coisa: ${input.descoberta.trim()}` : null
}

/** 21h: fecha o dia (o que foi feito) e mostra o amanhã, com o primeiro item. */
export function avisoNoite(amanha: string, input: CadenceInput): string | null
{
  const hoje = addDaysIso(amanha, -1)
  const feitas = feitasNoDia(hoje, input)
  const itens = itensDoDia(amanha, input)
  const partes: string[] = []
  if (feitas) partes.push(`Hoje: ${feitas} ${feitas === 1 ? 'feita' : 'feitas'}.`)
  if (itens.length)
  {
    const livre = input.livre?.[amanha]
    const primeira = itens.find((i) => i.inicio != null) ?? itens[0]
    partes.push(`Amanhã: ${coisas(itens.length)}${livre ? `, livre das ${horaCurtaPt(livre.inicio)} às ${horaCurtaPt(livre.fim)}` : ''}; a primeira é ${itemTxt(primeira)}.`)
    partes.push(variante(amanha, [
      'Quer dar uma olhada?',
      'Deixar separado hoje leva 2 minutos e tira isso da cabeça.',
      'Se quiser, escolha agora a mais importante.',
    ]))
  }
  else if (feitas)
  {
    partes.push('Amanhã está livre por enquanto. Bom descanso.')
  }
  return partes.length ? partes.join(' ') : null
}

/** Segunda: como foi a semana anterior e o que vem nesta. */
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

type Slot = { h: number; title: string; body: string | null; url: string }

function slotsDoDia(dia: string, input: CadenceInput): Slot[]
{
  return [
    { h: 9, title: variante(dia, ['Bom dia. Seu dia de hoje', 'Bom dia', 'Seu dia em uma linha']), body: avisoManha(dia, input), url: '/' },
    { h: 15, title: variante(dia, ['Como está a tarde?', 'Metade do dia', 'Uma olhada rápida']), body: avisoTarde(dia, input), url: '/' },
    { h: 21, title: variante(dia, ['Fechando o dia', 'Uma olhada no amanhã', 'Antes de descansar']), body: avisoNoite(addDaysIso(dia, 1), input), url: '/planejar-amanha' },
  ]
}

function aviso(dia: string, s: Slot): CadenceNotice
{
  return { key: `${dia}-${s.h}`, at: at(dia, s.h), title: s.title, body: s.body!, url: s.url }
}

/** Lista de avisos locais para o ritmo escolhido. */
export function cadencePlan(cadence: NotifyCadence, now: Date, input: CadenceInput): CadenceNotice[]
{
  const hoje = localTodayIso(now)
  const soon = now.getTime() + 30000
  const out: CadenceNotice[] = []
  if (cadence === 'off') return out
  for (let d = 0; d < DIAS_AGENDADOS; d++)
  {
    const dia = addDaysIso(hoje, d)
    const segunda = mondayOfIso(dia) === dia
    const slots = slotsDoDia(dia, input).filter((s) => s.body && at(dia, s.h).getTime() > soon)
    if (cadence === 'batch3')
    {
      // três horários fixos; segunda de manhã vira o resumo da semana
      for (const s of slots)
      {
        if (segunda && s.h === 9) out.push({ ...aviso(dia, s), title: 'Sua semana', body: avisoSemana(dia, input) ?? s.body!, url: '/semana' })
        else out.push(aviso(dia, s))
      }
      continue
    }
    // 'once': um por dia. Manhã se houver o que fazer; senão, a noite (fechamento e amanhã).
    if (segunda && at(dia, 9).getTime() > soon)
    {
      out.push({ key: `${dia}-9`, at: at(dia, 9), title: 'Sua semana', body: avisoSemana(dia, input) ?? GENERIC_WEEK, url: '/semana' })
      continue
    }
    const unico = slots.find((s) => s.h === 9) ?? slots.find((s) => s.h === 21) ?? slots[0]
    if (unico) out.push(aviso(dia, unico))
  }
  return out
}
