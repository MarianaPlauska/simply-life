import { describe, expect, it } from 'vitest'
import { estadoDoDia, falaDoAxel } from '../axelFala'

const base = { atrasadas: 0, feitas: 0, total: 3, humor: null, proxima: null }

describe('falaDoAxel', () =>
{
  it('atraso vem primeiro', () =>
  {
    expect(falaDoAxel({ ...base, atrasadas: 1 })).toBe('1 atrasada. Começa por ela.')
    expect(falaDoAxel({ ...base, atrasadas: 4, humor: 1 })).toBe('4 atrasadas. Uma de cada vez.')
  })

  it('dia fechado', () =>
  {
    expect(falaDoAxel({ ...base, feitas: 3 })).toBe('Hoje está feito.')
    expect(estadoDoDia(3, 3)).toBe('concluido')
    expect(estadoDoDia(2, 3)).toBe('aberto')
    expect(estadoDoDia(0, 0)).toBe('vazio')
  })

  it('humor baixo pede o essencial', () =>
  {
    expect(falaDoAxel({ ...base, humor: 2 })).toBe('Dia pesado. Só o essencial.')
  })

  it('próxima com hora', () =>
  {
    expect(falaDoAxel({ ...base, proxima: { titulo: 'Dentista', horaMinutos: 15 * 60 } })).toBe('Próxima: Dentista às 15:00.')
  })

  it('sem nada e contagem', () =>
  {
    expect(falaDoAxel({ ...base, total: 0 })).toBe('Nada marcado para hoje.')
    expect(falaDoAxel({ ...base, feitas: 2 })).toBe('Falta 1 para hoje.')
    expect(falaDoAxel(base)).toBe('Faltam 3 para hoje.')
  })

  it('mesma entrada, mesma fala', () =>
  {
    expect(falaDoAxel(base)).toBe(falaDoAxel({ ...base }))
  })
})
