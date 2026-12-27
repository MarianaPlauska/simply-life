import {
  normalizarTriagem,
  parseDespejo,
  type CargaKanban,
  type FinanceCategory,
  type GastoSugerido,
  type TarefaSugerida,
  type TriagemDoDiario,
} from '@simply-life/shared'
import { apiFetch } from './apiBase'
import { supabase, supabaseConfigured } from './supabase'

const TIMEOUT_MS = 12000

export type ResultadoTriagem =
  | { ok: true; triagem: TriagemDoDiario }
  | { ok: false; aviso: string }

/** Extração local determinística: funciona offline, sem chave de IA e no modo convidado. */
function extrairLocalmente(texto: string, dataReferencia: string): TriagemDoDiario
{
  const [y, m, d] = dataReferencia.split('-').map(Number)
  const ref = new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0)
  const itens = parseDespejo(texto, ref)

  const tarefas: TarefaSugerida[] = []
  const gastos: GastoSugerido[] = []

  for (const item of itens)
  {
    if (item.tipoSugerido === 'gasto' && item.amountCents && item.amountCents > 0)
    {
      gastos.push({
        descricao: item.titulo || item.linha,
        valorCentavos: item.amountCents,
        categoria: 'outros' as FinanceCategory,
        data: item.date ?? dataReferencia,
      })
      if (!item.tambemTarefa) continue
    }
    if (item.tipoSugerido === 'tarefa' || item.tambemTarefa || item.tipoSugerido === 'gasto')
    {
      tarefas.push({
        titulo: item.titulo || item.linha,
        dataSugerida: item.date ?? dataReferencia,
        coluna: 'todo',
        justificativaCurta: '',
      })
    }
  }

  return { tarefas, gastos }
}

/** Só roda quando a pessoa toca em "Extrair tarefas e gastos". Tenta servidor e sempre cai para o leitor local. */
export async function extrairDoDiario(input: {
  texto: string
  dataReferencia: string
  cargaKanban: CargaKanban
  isGuest: boolean
}): Promise<ResultadoTriagem>
{
  const local = extrairLocalmente(input.texto, input.dataReferencia)
  const fallback = (): ResultadoTriagem =>
  {
    if (!local.tarefas.length && !local.gastos.length)
    {
      return { ok: false, aviso: 'Nenhuma tarefa ou gasto encontrado no texto.' }
    }
    return { ok: true, triagem: local }
  }

  if (input.isGuest || !supabaseConfigured) return fallback()

  try
  {
    const token = (await supabase.auth.getSession()).data.session?.access_token
    if (!token) return fallback()
    const res = await Promise.race([
      apiFetch('/api/axel/diario-extrair', {
        method: 'POST',
        token,
        body: { texto: input.texto, dataReferencia: input.dataReferencia, cargaKanban: input.cargaKanban },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ])
    if (!res.ok) return fallback()
    const json = (await res.json().catch(() => null)) as { iaDisponivel?: boolean } | null
    if (!json?.iaDisponivel) return fallback()
    const triagem = normalizarTriagem(json, input.dataReferencia)
    if (!triagem.tarefas.length && !triagem.gastos.length) return fallback()
    return { ok: true, triagem }
  }
  catch
  {
    return fallback()
  }
}
