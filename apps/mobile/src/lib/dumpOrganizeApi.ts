import {
  addDaysIso,
  agruparItensDespejo,
  avisoIdsValidos,
  buildDumpAiRequest,
  localTodayIso,
  parseDespejo,
  parseEntrada,
  type DespejoItem,
  type DumpAiItem,
  type DumpAiResponse,
  type EntradaLida,
  type EntradaTipo,
} from '@simply-life/shared'
import { apiFetch } from './apiBase'
import { supabase, supabaseConfigured } from './supabase'

const TIMEOUT_MS = 12000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T>
{
  return new Promise((resolve, reject) =>
  {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (v) =>
      {
        clearTimeout(timer)
        resolve(v)
      },
      (e) =>
      {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

function tipoDoItem(raw: DumpAiItem, fallback: EntradaTipo): EntradaTipo
{
  if (raw.kind === 'gasto' || raw.kind === 'conta' || raw.kind === 'receita')
  {
    return 'gasto'
  }
  if (raw.kind === 'tarefa' || raw.kind === 'lembrete') return 'tarefa'
  return fallback
}

function paraDespejoItem(raw: DumpAiItem, ref: Date): (EntradaLida & { linha: string }) | null
{
  const linha = typeof raw.linha === 'string' && raw.linha.trim()
    ? raw.linha.trim()
    : (typeof raw.titulo === 'string' ? raw.titulo.trim() : '')
  if (!linha) return null

  const today = localTodayIso(ref)
  const nowMin = ref.getHours() * 60 + ref.getMinutes()
  const base = parseEntrada(linha, ref)
  const titulo = typeof raw.titulo === 'string' && raw.titulo.trim().length >= 2
    ? raw.titulo.trim()
    : base.titulo
  const valorNum = typeof raw.valor === 'number' && Number.isFinite(raw.valor) && raw.valor > 0
    ? raw.valor
    : null
  const amountCents = valorNum != null ? Math.round(valorNum * 100) : base.amountCents
  const tipoSugerido = tipoDoItem(raw, base.tipoSugerido)
  let date = typeof raw.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.data)
    ? raw.data
    : base.date
  const time = typeof raw.hora === 'string' && /^\d{2}:\d{2}$/.test(raw.hora)
    ? raw.hora
    : base.time
  const horaMinutos = typeof raw.horaMinutos === 'number' && Number.isFinite(raw.horaMinutos)
    ? raw.horaMinutos
    : base.horaMinutos

  if (
    tipoSugerido === 'tarefa'
    && horaMinutos != null
    && horaMinutos < nowMin
    && (!date || date === today)
    && !/(?:^|\s)hoje(?=\s|$|[,.])/i.test(linha)
  )
  {
    date = addDaysIso(today, 1)
  }

  const avisoIds = tipoSugerido === 'tarefa' ? avisoIdsValidos(raw.aviso) : []
  const avisoMotivo = typeof raw.avisoMotivo === 'string' ? raw.avisoMotivo.trim().slice(0, 120) : ''

  return {
    ...base,
    linha,
    tipoSugerido,
    titulo,
    date,
    time,
    horaMinutos,
    amountCents,
    ...(avisoIds.length > 0 ? { avisoIa: { ids: avisoIds, ...(avisoMotivo ? { motivo: avisoMotivo } : {}) } } : {}),
  }
}

export type OrganizeDumpResult = {
  items: DespejoItem[]
  refined: boolean
  notice?: string
}

/**
 * Só roda sob clique explícito do usuário no botão "Organizar texto".
 * Sem sessão, sem rede ou sem serviço ativo, devolve a leitura local intacta.
 */
export async function organizarTextoDump(
  text: string,
  opts: { isGuest?: boolean; ref?: Date } = {},
): Promise<OrganizeDumpResult>
{
  const ref = opts.ref ?? new Date()
  const local = parseDespejo(text, ref)
  if (local.length === 0) return { items: [], refined: false }
  if (opts.isGuest || !supabaseConfigured)
  {
    return { items: local, refined: false, notice: 'Mantido com a leitura local.' }
  }

  try
  {
    const { data: session } = await supabase.auth.getSession()
    const token = session.session?.access_token
    if (!token)
    {
      return { items: local, refined: false, notice: 'Mantido com a leitura local.' }
    }

    const now = `${String(ref.getHours()).padStart(2, '0')}:${String(ref.getMinutes()).padStart(2, '0')}`
    const reqBody = {
      ...buildDumpAiRequest(local.map((item) => item.linha), { ref }),
      now,
      split: true,
    }
    const res = await withTimeout(
      apiFetch('/api/axel/classify-dump', {
        method: 'POST',
        token,
        body: reqBody,
      }),
      TIMEOUT_MS,
    )
    if (res.status === 429)
    {
      return { items: local, refined: false, notice: 'Limite diário atingido. Mantido com a leitura local.' }
    }
    if (!res.ok)
    {
      return { items: local, refined: false, notice: 'Não foi possível organizar agora. Mantido com a leitura local.' }
    }

    const json = (await res.json().catch(() => null)) as DumpAiResponse | null
    if (!json?.iaDisponivel || !Array.isArray(json.items) || json.items.length === 0)
    {
      return { items: local, refined: false, notice: 'Mantido com a leitura local.' }
    }

    const mapped = json.items
      .map((item) => paraDespejoItem(item, ref))
      .filter((item): item is EntradaLida & { linha: string } => item !== null)

    if (mapped.length === 0) return { items: local, refined: false }
    return { items: agruparItensDespejo(mapped, ref), refined: true }
  }
  catch
  {
    return { items: local, refined: false, notice: 'Sem conexão agora. Mantido com a leitura local.' }
  }
}
