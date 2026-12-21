import { describe, expect, it } from 'vitest'
import { adiarParaAmanha } from '../adiarTarefa'

describe('adiarParaAmanha', () =>
{
  it('tarefa de hoje vai para amanhã e o aviso volta na mesma hora', () =>
  {
    const r = adiarParaAmanha({
      hoje: '2026-12-21',
      dataVencimento: '2026-12-21',
      notas: 'levar exame\nAVISO:2026-12-21T16:00',
      avisoAt: '2026-12-21T16:00',
    })
    expect(r).toEqual({
      dataVencimento: '2026-12-22',
      anotacao: 'levar exame\nAVISO:2026-12-22T16:00\nAdiada em 21/12 para 22/12.',
    })
  })

  it('tarefa atrasada ou sem data também vai para amanhã', () =>
  {
    expect(adiarParaAmanha({ hoje: '2026-12-21', dataVencimento: '2026-12-18' }).dataVencimento).toBe('2026-12-22')
    expect(adiarParaAmanha({ hoje: '2026-12-31', dataVencimento: null })).toEqual({
      dataVencimento: '2027-01-01',
      anotacao: 'Adiada em 31/12 para 01/01.',
    })
  })

  it('tarefa futura fica no dia dela; só o aviso passa para amanhã', () =>
  {
    const r = adiarParaAmanha({
      hoje: '2026-12-21',
      dataVencimento: '2026-12-28',
      notas: 'AVISO:2026-12-21T09:00\nAVISO:2026-12-27T19:00',
      avisoAt: '2026-12-21T09:00',
    })
    expect(r).toEqual({
      dataVencimento: '2026-12-28',
      anotacao: 'AVISO:2026-12-27T19:00\nAVISO:2026-12-22T09:00',
    })
  })

  it('não duplica o aviso de amanhã nem aceita horário malformado', () =>
  {
    const r = adiarParaAmanha({
      hoje: '2026-12-21',
      dataVencimento: '2026-12-30',
      notas: 'AVISO:2026-12-21T08:00\nAVISO:2026-12-22T08:00',
      avisoAt: '2026-12-21T08:00',
    })
    expect(r.anotacao).toBe('AVISO:2026-12-22T08:00')
    expect(adiarParaAmanha({ hoje: '2026-12-21', dataVencimento: '2026-12-30', notas: 'x', avisoAt: '21/12 08h' }).anotacao).toBe('x')
  })
})
