import type { CategoriaPlano, Conselho, PlanoMes } from '@simply-life/shared'
import { apiFetch } from './apiBase'
import { supabase, supabaseConfigured } from './supabase'

export type FinancePlanPatch = {
  renda?: number
  reserva?: number
  metaGuardar?: number
  gastos?: Partial<Record<CategoriaPlano, number>>
}

export type FinancePlanTurn = {
  autor: 'voce' | 'sunfy'
  texto: string
}

export type FinancePlanRemoteResult = {
  iaDisponivel: boolean
  respostas: string[]
  patchPlano: FinancePlanPatch | null
}

const TIMEOUT_MS = 11_000

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T>
{
  return new Promise((resolve, reject) =>
  {
    const id = setTimeout(() => reject(new Error('timeout')), ms)
    p.then(
      (val) =>
      {
        clearTimeout(id)
        resolve(val)
      },
      (err) =>
      {
        clearTimeout(id)
        reject(err)
      },
    )
  })
}

export async function consultarPlanoRemoto(input: {
  isGuest: boolean
  mensagem: string
  plano: PlanoMes
  conselho: Conselho
  tarefas: { titulo: string; prazo: string | null; prioridade: number }[]
  contasAbertas: { titulo: string; valor: number; vencimento: string }[]
  historico: FinancePlanTurn[]
}): Promise<FinancePlanRemoteResult>
{
  if (input.isGuest || !supabaseConfigured)
  {
    return { iaDisponivel: false, respostas: [], patchPlano: null }
  }

  try
  {
    const { data: session } = await supabase.auth.getSession()
    const token = session.session?.access_token
    if (!token)
    {
      return { iaDisponivel: false, respostas: [], patchPlano: null }
    }

    const res = await withTimeout(
      apiFetch('/api/axel/finance-plan', {
        method: 'POST',
        token,
        body: {
          mensagem: input.mensagem,
          plano: input.plano,
          conselho: {
            tom: input.conselho.tom,
            renda: input.conselho.renda,
            totalGastos: input.conselho.totalGastos,
            essenciais: input.conselho.essenciais,
            desejos: input.conselho.desejos,
            sobra: input.conselho.sobra,
            perigos: input.conselho.perigos,
            cortes: input.conselho.cortes,
            economiaPossivel: input.conselho.economiaPossivel,
            guardarSugerido: input.conselho.guardarSugerido,
            reservaIdeal: input.conselho.reservaIdeal,
            faltaReserva: input.conselho.faltaReserva,
            limiteDiario: input.conselho.limiteDiario,
          },
          tarefas: input.tarefas,
          contasAbertas: input.contasAbertas,
          historico: input.historico,
        },
      }),
      TIMEOUT_MS,
    )

    if (!res.ok)
    {
      return { iaDisponivel: false, respostas: [], patchPlano: null }
    }

    const json = (await res.json().catch(() => null)) as {
      iaDisponivel?: boolean
      respostas?: unknown
      patchPlano?: FinancePlanPatch | null
    } | null

    const respostas = Array.isArray(json?.respostas)
      ? json.respostas.map((s) => String(s || '').trim()).filter(Boolean)
      : []

    return {
      iaDisponivel: Boolean(json?.iaDisponivel && respostas.length > 0),
      respostas,
      patchPlano: json?.patchPlano ?? null,
    }
  }
  catch
  {
    return { iaDisponivel: false, respostas: [], patchPlano: null }
  }
}
