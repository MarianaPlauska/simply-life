export type ModoCaptura = 'despejar' | 'tarefa' | 'gasto' | 'nota'

export type TomLimite = 'ok' | 'atencao' | 'estouro'

/** Toque no copo N marca N. Toque de novo no último copo cheio volta para N - 1. */
export function copoAlvo(atual: number, tocado: number, meta: number): number
{
  const teto = Math.max(0, Math.floor(meta))
  const agora = Math.max(0, Math.min(teto, Math.floor(atual)))
  const n = Math.floor(tocado)
  if (n < 1 || n > teto) return agora
  if (agora === n) return n - 1
  return n
}

/** Um copo acima do que já está, inclusive depois da meta. Teto para um toque a mais não ir ao infinito. */
export function copoExtra(atual: number, meta: number): number
{
  const teto = Math.max(1, Math.floor(meta)) + 20
  return Math.min(teto, Math.max(0, Math.floor(atual)) + 1)
}

/**
 * Aviso do lançamento contra o limite do mês.
 * A partir de 80% do limite, atenção. Acima de 100%, estouro.
 */
export function tomDoLimite(usado: number, limite: number): TomLimite
{
  if (!(limite > 0)) return usado > 0 ? 'estouro' : 'ok'
  const parte = usado / limite
  if (parte > 1) return 'estouro'
  if (parte >= 0.8) return 'atencao'
  return 'ok'
}

/** O que o + de cada aba pode abrir. Gasto não inclui duração de tarefa. */
export function modosDaAba(aba: string): ModoCaptura[]
{
  if (aba === 'kanban' || aba.includes('kanban')) return ['tarefa', 'despejar']
  if (aba === 'financeiro' || aba.includes('financeiro')) return ['gasto']
  if (aba === 'saude' || aba.includes('saude')) return ['nota']
  return ['despejar', 'tarefa', 'gasto', 'nota']
}

export function gastoTemDuracao(modo: ModoCaptura): boolean
{
  return modo === 'tarefa'
}
