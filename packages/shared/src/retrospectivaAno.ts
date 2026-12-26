/**
 * Retrospectiva / Flashback do ano: dinheiro (entradas, saídas, categorias,
 * mês mais caro, maior gasto), tarefas concluídas e hábitos de saúde.
 *
 * 100% determinístico e local, sem rede nem IA.
 */
import { FINANCE_CATEGORY_LABELS, effectiveOwnExpense, type FinanceTx } from './finance'
import { minutosDaTarefa, type MobileTask } from './tasks'
import type { HumorRegistro } from './mood'
import type { WorkoutSession } from './workout'

export const MESES_NOME = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

export const MESES_CURTO = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const

export type MesFinanceiroAno = {
  /** 1..12 */
  mes: number
  chave: string
  nome: string
  nomeCurto: string
  entrou: number
  saiu: number
  saldo: number
}

export type CategoriaAno = {
  categoria: string
  label: string
  valor: number
  /** 0..1 sobre o total gasto no ano */
  pct: number
  quantidade: number
}

export type HabitoTrilhaAno = {
  titulo: string
  dias: number
}

export type EntradaRetrospectivaAno = {
  ano: number
  finance: FinanceTx[]
  tasks: MobileTask[]
  humor?: HumorRegistro[]
  workouts?: WorkoutSession[]
  /** Dias ISO (YYYY-MM-DD) marcados no Elo */
  diasElo?: string[]
  /** Histórico diário de água no ano: { data: YYYY-MM-DD, valor: copos } */
  aguaPorDia?: { data: string; valor: number }[]
  mlPorCopo?: number
  metaAguaCopos?: number
  /** Trilhas personalizadas de hábitos */
  trilhasHabitos?: { title: string; marked: string[] }[]
  /** Rótulos personalizados de categorias financeiras */
  categoryLabels?: Record<string, string>
}

export type RetrospectivaAno = {
  ano: number
  temDados: boolean
  dinheiro: {
    entrou: number
    saiu: number
    saldo: number
    taxaGuardadaPct: number | null
    lancamentos: number
    meses: MesFinanceiroAno[]
    mesMaisCaro: { mes: number; nome: string; valor: number } | null
    mesMelhorSaldo: { mes: number; nome: string; saldo: number } | null
    categorias: CategoriaAno[]
    maiorGasto: { titulo: string; valor: number; data: string; categoriaLabel: string } | null
  }
  tarefas: {
    concluidas: number
    horasConcluidas: number
    prioridadeAltaConcluidas: number
    mesMaisProdutivo: { mes: number; nome: string; concluidas: number } | null
  }
  saude: {
    diasAtivos: number
    maiorSequencia: number
    treinos: number
    litrosAgua: number
    diasMetaAgua: number
    registrosHumor: number
    humorMedio: number | null
    humorRotulo: string | null
    habitosMarcadosTotal: number
    principaisHabitos: HabitoTrilhaAno[]
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100

function isoDoAno(raw: string | null | undefined, prefixo: string): string | null
{
  if (!raw) return null
  const dia = String(raw).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null
  return dia.startsWith(prefixo) ? dia : null
}

function mesDeIso(iso: string): number
{
  const m = Number(iso.slice(5, 7))
  return m >= 1 && m <= 12 ? m : 1
}

function rotuloHumor(media: number): string
{
  if (media >= 4.5) return 'Muito bem'
  if (media >= 3.6) return 'Bem'
  if (media >= 2.6) return 'Estável'
  if (media >= 1.8) return 'Cansado'
  return 'Pesado'
}

function calcularMaiorSequencia(diasOrdenados: string[]): number
{
  if (diasOrdenados.length === 0) return 0
  let maior = 1
  let atual = 1
  for (let i = 1; i < diasOrdenados.length; i++)
  {
    const prev = new Date(`${diasOrdenados[i - 1]}T12:00:00Z`).getTime()
    const cur = new Date(`${diasOrdenados[i]}T12:00:00Z`).getTime()
    const diff = Math.round((cur - prev) / 86400000)
    if (diff === 1)
    {
      atual += 1
      if (atual > maior) maior = atual
    }
    else if (diff > 1)
    {
      atual = 1
    }
  }
  return maior
}

/** Lista os anos que aparecem nos dados da pessoa, do mais recente para o mais antigo. */
export function anosDisponiveisRetrospectiva(
  input: Pick<EntradaRetrospectivaAno, 'finance' | 'tasks' | 'humor' | 'workouts' | 'diasElo'>,
  anoAtual = new Date().getFullYear(),
): number[]
{
  const anos = new Set<number>([anoAtual])
  const addIso = (raw: string | null | undefined) =>
  {
    if (!raw) return
    const y = Number(String(raw).slice(0, 4))
    if (y >= 2020 && y <= anoAtual + 1) anos.add(y)
  }
  for (const t of input.finance ?? []) addIso(t.data)
  for (const t of input.tasks ?? [])
  {
    if (t.status === 'done') addIso(t.concluidoEm ?? t.dataVencimento ?? t.criadoEm)
  }
  for (const h of input.humor ?? []) addIso(h.data)
  for (const w of input.workouts ?? []) if (w.finishedAt) addIso(w.finishedAt ?? w.startedAt)
  for (const d of input.diasElo ?? []) addIso(d)
  return [...anos].sort((a, b) => b - a)
}

/** Calcula o resumo completo de um ano. */
export function calcularRetrospectivaAno(input: EntradaRetrospectivaAno): RetrospectivaAno
{
  const { ano } = input
  const prefixo = `${ano}-`
  const labels = input.categoryLabels ?? {}
  const rotuloCat = (c: string) =>
    labels[c] ?? FINANCE_CATEGORY_LABELS[c as keyof typeof FINANCE_CATEGORY_LABELS] ?? (c || 'Outros')

  // ── 1. Dinheiro ────────────────────────────────────────────────────────────
  const meses: MesFinanceiroAno[] = Array.from({ length: 12 }, (_, idx) =>
  {
    const mes = idx + 1
    return {
      mes,
      chave: `${ano}-${String(mes).padStart(2, '0')}`,
      nome: MESES_NOME[idx],
      nomeCurto: MESES_CURTO[idx],
      entrou: 0,
      saiu: 0,
      saldo: 0,
    }
  })

  let entrou = 0
  let saiu = 0
  let lancamentos = 0
  const porCat = new Map<string, { valor: number; quantidade: number }>()
  let maiorGasto: RetrospectivaAno['dinheiro']['maiorGasto'] = null

  for (const tx of input.finance ?? [])
  {
    if (!tx || tx.transferPairId) continue
    const dia = isoDoAno(tx.data, prefixo)
    if (!dia) continue
    const idx = mesDeIso(dia) - 1
    if (tx.tipo === 'receita')
    {
      const v = Math.max(0, Number(tx.valor) || 0)
      if (v <= 0) continue
      lancamentos += 1
      entrou = r2(entrou + v)
      meses[idx].entrou = r2(meses[idx].entrou + v)
    }
    else
    {
      const v = effectiveOwnExpense(tx)
      if (v <= 0) continue
      lancamentos += 1
      saiu = r2(saiu + v)
      meses[idx].saiu = r2(meses[idx].saiu + v)
      const cat = String(tx.categoria || 'outros')
      const prev = porCat.get(cat) ?? { valor: 0, quantidade: 0 }
      porCat.set(cat, { valor: r2(prev.valor + v), quantidade: prev.quantidade + 1 })
      if (!maiorGasto || v > maiorGasto.valor)
      {
        maiorGasto = {
          titulo: (tx.titulo || 'Gasto').trim(),
          valor: v,
          data: dia,
          categoriaLabel: rotuloCat(cat),
        }
      }
    }
  }

  for (const m of meses)
  {
    m.saldo = r2(m.entrou - m.saiu)
  }

  const saldo = r2(entrou - saiu)
  const taxaGuardadaPct = entrou > 0 ? Math.round((saldo / entrou) * 100) : null

  const mesesComGasto = meses.filter((m) => m.saiu > 0)
  const mesMaisCaro = mesesComGasto.length > 0
    ? mesesComGasto.reduce((best, cur) => (cur.saiu > best.valor ? { mes: cur.mes, nome: cur.nome, valor: cur.saiu } : best), {
        mes: mesesComGasto[0].mes,
        nome: mesesComGasto[0].nome,
        valor: mesesComGasto[0].saiu,
      })
    : null

  const mesesMovimentados = meses.filter((m) => m.entrou > 0 || m.saiu > 0)
  const mesMelhorSaldo = mesesMovimentados.length > 0
    ? (() =>
      {
        const top = [...mesesMovimentados].sort((a, b) => b.saldo - a.saldo)[0]
        return top.saldo > 0 ? { mes: top.mes, nome: top.nome, saldo: top.saldo } : null
      })()
    : null

  const categorias: CategoriaAno[] = [...porCat.entries()]
    .map(([categoria, { valor, quantidade }]) => ({
      categoria,
      label: rotuloCat(categoria),
      valor,
      pct: saiu > 0 ? valor / saiu : 0,
      quantidade,
    }))
    .sort((a, b) => b.valor - a.valor)

  // ── 2. Tarefas ─────────────────────────────────────────────────────────────
  const diasAtivosSet = new Set<string>()
  for (const d of input.diasElo ?? [])
  {
    const dia = isoDoAno(d, prefixo)
    if (dia) diasAtivosSet.add(dia)
  }

  let concluidas = 0
  let minutosTotal = 0
  let prioridadeAltaConcluidas = 0
  const concluidasPorMes = new Array<number>(12).fill(0)

  for (const t of input.tasks ?? [])
  {
    if (!t || t.status !== 'done') continue
    const dia = isoDoAno(t.concluidoEm, prefixo)
      ?? isoDoAno(t.dataVencimento, prefixo)
      ?? isoDoAno(t.criadoEm, prefixo)
    if (!dia) continue
    concluidas += 1
    minutosTotal += minutosDaTarefa(t)
    if (t.prioridade === 1) prioridadeAltaConcluidas += 1
    concluidasPorMes[mesDeIso(dia) - 1] += 1
    diasAtivosSet.add(dia)
  }

  let mesMaisProdutivo: RetrospectivaAno['tarefas']['mesMaisProdutivo'] = null
  for (let i = 0; i < 12; i++)
  {
    const qtd = concluidasPorMes[i]
    if (qtd > 0 && (!mesMaisProdutivo || qtd > mesMaisProdutivo.concluidas))
    {
      mesMaisProdutivo = { mes: i + 1, nome: MESES_NOME[i], concluidas: qtd }
    }
  }

  // ── 3. Saúde e hábitos ─────────────────────────────────────────────────────
  let treinos = 0
  for (const w of input.workouts ?? [])
  {
    if (!w || !w.finishedAt) continue
    const dia = isoDoAno(w.finishedAt, prefixo) ?? isoDoAno(w.startedAt, prefixo)
    if (!dia) continue
    treinos += 1
    diasAtivosSet.add(dia)
  }

  const mlPorCopo = input.mlPorCopo && input.mlPorCopo > 0 ? input.mlPorCopo : 200
  const metaAguaCopos = input.metaAguaCopos && input.metaAguaCopos > 0 ? input.metaAguaCopos : 10
  let totalCopos = 0
  let diasMetaAgua = 0
  for (const row of input.aguaPorDia ?? [])
  {
    const dia = isoDoAno(row.data, prefixo)
    if (!dia || !(row.valor > 0)) continue
    totalCopos += row.valor
    if (row.valor >= metaAguaCopos) diasMetaAgua += 1
    diasAtivosSet.add(dia)
  }
  const litrosAgua = Math.round((totalCopos * mlPorCopo) / 100) / 10

  let somaHumor = 0
  let registrosHumor = 0
  for (const h of input.humor ?? [])
  {
    const dia = isoDoAno(h.data, prefixo)
    if (!dia || !(h.humor >= 1 && h.humor <= 5)) continue
    somaHumor += h.humor
    registrosHumor += 1
    diasAtivosSet.add(dia)
  }
  const humorMedio = registrosHumor > 0 ? Math.round((somaHumor / registrosHumor) * 10) / 10 : null

  let habitosMarcadosTotal = 0
  const principaisHabitos: HabitoTrilhaAno[] = []
  for (const tr of input.trilhasHabitos ?? [])
  {
    if (!tr || !Array.isArray(tr.marked)) continue
    const diasUnicos = new Set<string>()
    for (const m of tr.marked)
    {
      const dia = isoDoAno(m, prefixo)
      if (dia)
      {
        diasUnicos.add(dia)
        diasAtivosSet.add(dia)
      }
    }
    if (diasUnicos.size > 0)
    {
      habitosMarcadosTotal += diasUnicos.size
      principaisHabitos.push({ titulo: tr.title.trim() || 'Hábito', dias: diasUnicos.size })
    }
  }
  principaisHabitos.sort((a, b) => b.dias - a.dias)

  const diasOrdenados = [...diasAtivosSet].sort()
  const diasAtivos = diasOrdenados.length
  const maiorSequencia = calcularMaiorSequencia(diasOrdenados)

  const temDados =
    lancamentos > 0
    || concluidas > 0
    || diasAtivos > 0
    || treinos > 0
    || registrosHumor > 0
    || totalCopos > 0

  return {
    ano,
    temDados,
    dinheiro: {
      entrou,
      saiu,
      saldo,
      taxaGuardadaPct,
      lancamentos,
      meses,
      mesMaisCaro,
      mesMelhorSaldo,
      categorias,
      maiorGasto,
    },
    tarefas: {
      concluidas,
      horasConcluidas: Math.round((minutosTotal / 60) * 10) / 10,
      prioridadeAltaConcluidas,
      mesMaisProdutivo,
    },
    saude: {
      diasAtivos,
      maiorSequencia,
      treinos,
      litrosAgua,
      diasMetaAgua,
      registrosHumor,
      humorMedio,
      humorRotulo: humorMedio != null ? rotuloHumor(humorMedio) : null,
      habitosMarcadosTotal,
      principaisHabitos: principaisHabitos.slice(0, 5),
    },
  }
}
