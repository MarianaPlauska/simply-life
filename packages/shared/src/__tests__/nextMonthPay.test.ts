import { describe, expect, it } from 'vitest'
import { nextMonthYm, projectNextMonthPay, type SalaryConfig } from '../salaryForecast'

const cfg: SalaryConfig = {
  titulo: 'Salário',
  base: 2000,
  horasSemanais: 40,
  heUtilPct: 50,
  heFolgaPct: 100,
  noturnoPct: null,
  dsrSobreHe: false,
  diaFechamento: null,
  quintoDiaUtil: true,
  diaRecebimento: 5,
  taxaDesconto: null,
}

describe('projeção do próximo mês', () =>
{
  it('o mês seguinte a novembro é dezembro', () =>
  {
    expect(nextMonthYm('2026-11-29')).toBe('2026-12')
    expect(nextMonthYm('2026-12-01')).toBe('2027-01')
  })

  it('10h a R$ 10 com adicional de 50% viram R$ 150 em cima do salário', () =>
  {
    const pay = projectNextMonthPay(cfg, 10, '2026-12')
    expect(pay.valorHora).toBe(10)
    expect(pay.horaExtra).toBe(150)
    expect(pay.salario).toBe(2000)
    expect(pay.ganhos).toBe(2150)
  })

  it('sem horas a extra fica zero', () =>
  {
    const pay = projectNextMonthPay(cfg, 0, '2026-12')
    expect(pay.horaExtra).toBe(0)
    expect(pay.ganhos).toBe(2000)
  })
})
