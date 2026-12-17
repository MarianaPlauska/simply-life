import { describe, expect, it } from 'vitest'
import { adiarTarefa } from '../adiarTarefa'

describe('adiarTarefa', () =>
{
  it('sem data volta em 2 dias', () =>
  {
    const r = adiarTarefa({ hoje: '2026-12-30', motivo: 'Sem tempo' })
    expect(r).toEqual({ ok: true, dataVencimento: '2027-01-01', anotacao: 'Adiada em 30/12 para 01/01: Sem tempo.' })
  })

  it('usa a data escolhida e guarda o motivo abaixo das notas', () =>
  {
    const r = adiarTarefa({ hoje: '2026-12-17', motivo: '  falta o orçamento. ', data: '2026-12-22', notas: 'levar sacola\n' })
    expect(r).toEqual({ ok: true, dataVencimento: '2026-12-22', anotacao: 'levar sacola\nAdiada em 17/12 para 22/12: falta o orçamento.' })
  })

  it('exige motivo', () =>
  {
    expect(adiarTarefa({ hoje: '2026-12-17', motivo: '   ' })).toEqual({ ok: false, erro: 'Diga por que vai adiar.' })
  })

  it('recusa hoje, passado e data malformada', () =>
  {
    expect(adiarTarefa({ hoje: '2026-12-17', motivo: 'x', data: '2026-12-17' }).ok).toBe(false)
    expect(adiarTarefa({ hoje: '2026-12-17', motivo: 'x', data: '2026-12-01' }).ok).toBe(false)
    expect(adiarTarefa({ hoje: '2026-12-17', motivo: 'x', data: '17/12/2026' }).ok).toBe(false)
  })
})
