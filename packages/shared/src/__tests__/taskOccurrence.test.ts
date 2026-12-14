import { describe, expect, it } from 'vitest'
import { metaDaTarefa, tarefaNoDia } from '../taskOccurrence'

const base = {
  dataVencimento: '2026-12-14',
  anotacao: 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR\nDUR:45\nLINK:https://exemplo.com/a',
  status: 'todo' as const,
}

describe('tarefaNoDia', () =>
{
  it('repete na segunda, quarta e sexta a partir da primeira data', () =>
  {
    expect(tarefaNoDia(base, '2026-12-14', '2026-12-13')).toBe(true)
    expect(tarefaNoDia(base, '2026-12-16', '2026-12-13')).toBe(true)
    expect(tarefaNoDia(base, '2026-12-18', '2026-12-13')).toBe(true)
    expect(tarefaNoDia(base, '2026-12-15', '2026-12-13')).toBe(false)
    expect(tarefaNoDia(base, '2026-12-13', '2026-12-13')).toBe(false)
  })

  it('tarefa concluída fica só no dia marcado', () =>
  {
    const feita = { ...base, status: 'done' as const }
    expect(tarefaNoDia(feita, '2026-12-14', '2026-12-13')).toBe(true)
    expect(tarefaNoDia(feita, '2026-12-16', '2026-12-13')).toBe(false)
  })

  it('lê duração e link das marcas', () =>
  {
    const meta = metaDaTarefa(base.anotacao)
    expect(meta.durationMin).toBe(45)
    expect(meta.link).toBe('https://exemplo.com/a')
    expect(meta.weekdays).toEqual(['MO', 'WE', 'FR'])
  })
})