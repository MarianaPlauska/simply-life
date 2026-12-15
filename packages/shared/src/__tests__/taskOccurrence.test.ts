import { describe, expect, it } from 'vitest'
import { comMarcas, metaDaTarefa, tarefaNoDia, textoSemMarcas } from '../taskOccurrence'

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

  it('tarefa futura nunca entra na seção Hoje e aparece na data correspondente', () =>
  {
    const hoje = '2026-12-13'
    const amanha = { dataVencimento: '2026-12-14', anotacao: '', status: 'todo' as const }
    const sexta = { dataVencimento: '2026-12-18T15:00:00', anotacao: '', status: 'todo' as const }
    const deHoje = { dataVencimento: hoje, anotacao: '', status: 'todo' as const }

    expect(tarefaNoDia(amanha, hoje, hoje)).toBe(false)
    expect(tarefaNoDia(sexta, hoje, hoje)).toBe(false)
    expect(tarefaNoDia(deHoje, hoje, hoje)).toBe(true)

    expect(tarefaNoDia(amanha, '2026-12-14', hoje)).toBe(true)
    expect(tarefaNoDia(sexta, '2026-12-18', hoje)).toBe(true)
  })

  it('lê duração e link das marcas', () =>
  {
    const meta = metaDaTarefa(base.anotacao)
    expect(meta.durationMin).toBe(45)
    expect(meta.link).toBe('https://exemplo.com/a')
    expect(meta.weekdays).toEqual(['MO', 'WE', 'FR'])
  })
})
describe('textoSemMarcas e comMarcas', () =>
{
  const original = 'ligar antes\nRRULE:FREQ=WEEKLY;BYDAY=MO\nDUR:45\nLINK:https://orbis.app/t/1'

  it('mostra só o texto da pessoa', () =>
  {
    expect(textoSemMarcas(original)).toBe('ligar antes')
    expect(textoSemMarcas(null)).toBe('')
  })

  it('salvar o texto editado mantém recorrência, timer e link', () =>
  {
    const salvo = comMarcas('ligar depois', original)
    expect(textoSemMarcas(salvo)).toBe('ligar depois')
    expect(metaDaTarefa(salvo)).toEqual(metaDaTarefa(original))
  })
})
