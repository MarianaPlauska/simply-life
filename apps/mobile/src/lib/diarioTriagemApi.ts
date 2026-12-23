import { normalizarTriagem, type CargaKanban, type TriagemDoDiario } from '@simply-life/shared'
import { apiFetch } from './apiBase'
import { supabase, supabaseConfigured } from './supabase'

const TIMEOUT_MS = 20000

export type ResultadoTriagem =
  | { ok: true; triagem: TriagemDoDiario }
  | { ok: false; aviso: string }

/** Só roda quando a pessoa toca em "Extrair tarefas e gastos". Nunca grava nada. */
export async function extrairDoDiario(input: {
  texto: string
  dataReferencia: string
  cargaKanban: CargaKanban
  isGuest: boolean
}): Promise<ResultadoTriagem>
{
  if (input.isGuest || !supabaseConfigured) return { ok: false, aviso: 'Disponível com conta. O diário continua salvo.' }
  try
  {
    const token = (await supabase.auth.getSession()).data.session?.access_token
    if (!token) return { ok: false, aviso: 'Entre de novo na conta para usar. O diário continua salvo.' }
    const res = await Promise.race([
      apiFetch('/api/axel/diario-extrair', {
        method: 'POST',
        token,
        body: { texto: input.texto, dataReferencia: input.dataReferencia, cargaKanban: input.cargaKanban },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ])
    if (res.status === 429) return { ok: false, aviso: 'Limite de hoje atingido. O diário continua salvo.' }
    if (!res.ok) return { ok: false, aviso: 'Não deu para ler agora. O diário continua salvo.' }
    const json = (await res.json().catch(() => null)) as { iaDisponivel?: boolean } | null
    if (!json?.iaDisponivel) return { ok: false, aviso: 'Leitura indisponível agora. O diário continua salvo.' }
    const triagem = normalizarTriagem(json, input.dataReferencia)
    if (!triagem.tarefas.length && !triagem.gastos.length) return { ok: false, aviso: 'Nenhuma tarefa ou gasto encontrado no texto.' }
    return { ok: true, triagem }
  }
  catch
  {
    return { ok: false, aviso: 'Sem conexão agora. O diário continua salvo.' }
  }
}
