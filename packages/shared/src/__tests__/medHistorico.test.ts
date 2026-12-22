import { describe, expect, it } from 'vitest'
import { historicoDeDoses, resumoDoHistorico } from '../medHistorico'

describe('historicoDeDoses', () =>
{
  it('conta tomadas, puladas e esquecidas; dia sem registro não acusa nada', () =>
  {
    const logs = {
      '2026-12-21': [
        { medId: 1, data: '2026-12-21', status: 'tomado' as const, tomadoEmMinutos: 480 },
        { medId: 2, data: '2026-12-21', status: 'pulado' as const, tomadoEmMinutos: null },
      ],
      '2026-12-20': [{ medId: 1, data: '2026-12-20', status: 'tomado' as const, tomadoEmMinutos: 490 }],
    }
    const h = historicoDeDoses([1, 2], logs, '2026-12-22', 3)
    expect(h.map((d) => d.dia)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21'])
    expect(h[0].esquecidas).toBeNull()
    expect(h[1]).toMatchObject({ tomadas: 1, puladas: 0, esquecidas: 1 })
    expect(h[2]).toMatchObject({ tomadas: 1, puladas: 1, esquecidas: 0 })
    expect(resumoDoHistorico(h)).toEqual({ tomadas: 2, esperadas: 3, esquecidas: 1 })
  })
})
