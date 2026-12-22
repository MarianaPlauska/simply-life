import { describe, expect, it } from 'vitest'
import {
  avisosDaNota,
  categoriaDoAviso,
  lembrarPreferenciaAviso,
  marcasDeAviso,
  rotuloAviso,
  sugerirAvisos,
  textoDoAviso,
} from '../avisoAntes'
import { textoSemMarcas } from '../taskOccurrence'
import { parseEntrada } from '../entryParse'

// domingo, 20 dez 2026, 10h
const REF = new Date(2026, 11, 20, 10, 0, 0)

describe('categoriaDoAviso', () =>
{
  it('acha o tipo do compromisso', () =>
  {
    expect(categoriaDoAviso('tenho médico dia 08')).toBe('saude')
    expect(categoriaDoAviso('exame de sangue')).toBe('exame')
    expect(categoriaDoAviso('voo pra Recife sexta')).toBe('viagem')
    expect(categoriaDoAviso('aniversário da Ana')).toBe('social')
    expect(categoriaDoAviso('reunião com time às 15h')).toBe('trabalho')
    expect(categoriaDoAviso('me lembra às 22h do remédio')).toBe('lembrete')
    expect(categoriaDoAviso('me lembra do dentista dia 8')).toBe('saude')
  })

  it('tarefa comum não vira compromisso', () =>
  {
    expect(categoriaDoAviso('comprar arroz')).toBeNull()
    expect(categoriaDoAviso('lavar roupa amanhã')).toBeNull()
  })
})

describe('sugerirAvisos', () =>
{
  it('médico dia 08 sem hora: pergunta e recomenda a véspera (dia 7)', () =>
  {
    const s = sugerirAvisos({ texto: 'tenho médico dia 08', titulo: 'Médico', date: '2027-01-08', horaMinutos: null, ref: REF })!
    expect(s.categoria).toBe('saude')
    expect(s.pergunta).toBe('Médico é sex, 8 jan. Quer que eu te lembre?')
    expect(s.sugeridas).toEqual(['vespera', 'manha'])
    expect(s.opcoes.find((o) => o.id === 'vespera')?.at).toBe('2027-01-07T19:00')
    expect(s.opcoes.find((o) => o.id === 'semana')?.at).toBe('2027-01-01T09:00')
    expect(s.opcoes.some((o) => o.id === '2h')).toBe(false)
  })

  it('com hora oferece 2h e 1h antes', () =>
  {
    const s = sugerirAvisos({ texto: 'dentista dia 8 às 14h', titulo: 'Dentista', date: '2027-01-08', horaMinutos: 14 * 60, ref: REF })!
    expect(s.sugeridas).toEqual(['vespera', '2h'])
    expect(s.opcoes.find((o) => o.id === '2h')?.at).toBe('2027-01-08T12:00')
    expect(s.pergunta).toContain('às 14:00')
  })

  it('exame avisa na véspera às 20h, por causa do jejum', () =>
  {
    const s = sugerirAvisos({ texto: 'exame de sangue amanhã 7h', titulo: 'Exame de sangue', date: '2026-12-21', horaMinutos: 7 * 60, ref: REF })!
    expect(s.opcoes.find((o) => o.id === 'vespera')?.at).toBe('2026-12-20T20:00')
    expect(s.motivo).toMatch(/jejum/)
  })

  it('não oferece aviso que já passou', () =>
  {
    const s = sugerirAvisos({ texto: 'reunião hoje às 11h', titulo: 'Reunião', date: '2026-12-20', horaMinutos: 11 * 60, ref: REF })
    // 1h antes = 10h, que é agora: não cabe; 2h antes já passou; sobra nada
    expect(s).toBeNull()
  })

  it('lembrete com hora avisa na hora', () =>
  {
    const s = sugerirAvisos({ texto: 'me lembra às 22h do remédio', titulo: 'Remédio', date: '2026-12-20', horaMinutos: 22 * 60, ref: REF })!
    expect(s.sugeridas).toEqual(['na-hora'])
    expect(s.opcoes.find((o) => o.id === 'na-hora')?.at).toBe('2026-12-20T22:00')
  })

  it('sem data não pergunta', () =>
  {
    expect(sugerirAvisos({ texto: 'médico', titulo: 'Médico', date: null, horaMinutos: null, ref: REF })).toBeNull()
  })

  it('tarefa comum com data também pergunta', () =>
  {
    const semHora = sugerirAvisos({ texto: 'comprar arroz amanhã', titulo: 'Comprar arroz', date: '2026-12-21', horaMinutos: null, ref: REF })!
    expect(semHora.categoria).toBe('tarefa')
    expect(semHora.sugeridas).toEqual(['manha'])
    expect(semHora.opcoes.find((o) => o.id === 'manha')?.at).toBe('2026-12-21T09:00')

    const comHora = sugerirAvisos({ texto: 'pagar boleto amanhã 10h', titulo: 'Pagar boleto', date: '2026-12-21', horaMinutos: 10 * 60, ref: REF })!
    expect(comHora.sugeridas).toEqual(['30min'])
    expect(comHora.opcoes.map((o) => o.id)).toEqual(['vespera', 'manha', '2h', '1h', '30min', 'na-hora'])
    expect(comHora.opcoes.find((o) => o.id === '30min')?.at).toBe('2026-12-21T09:30')
  })

  it('tarefa comum dispensada antes vem sem nada marcado', () =>
  {
    const s = sugerirAvisos({ texto: 'pagar boleto amanhã 10h', titulo: 'Pagar boleto', date: '2026-12-21', horaMinutos: 10 * 60, ref: REF, preferencias: { tarefa: [] } })!
    expect(s.sugeridas).toEqual([])
  })

  it('a IA pode trocar a recomendação, e o hábito da pessoa vence a IA', () =>
  {
    const base = { texto: 'consulta dia 08 às 15h', titulo: 'Consulta', date: '2027-01-08', horaMinutos: 15 * 60, ref: REF }
    const ia = sugerirAvisos({ ...base, ia: { ids: ['semana', '1h'], motivo: 'pede exames antes' } })!
    expect(ia.fonte).toBe('ia')
    expect(ia.sugeridas).toEqual(['semana', '1h'])
    const prefs = lembrarPreferenciaAviso({}, 'saude', ['1h'])
    const habito = sugerirAvisos({ ...base, ia: { ids: ['semana'] }, preferencias: prefs })!
    expect(habito.fonte).toBe('habito')
    expect(habito.sugeridas).toEqual(['1h'])
    const dispensa = sugerirAvisos({ ...base, preferencias: { saude: [] } })!
    expect(dispensa.sugeridas).toEqual([])
  })
})

describe('marcas na anotação', () =>
{
  it('grava, lê e some do texto visível', () =>
  {
    const notas = ['#lembrete', ...marcasDeAviso(['2027-01-08T12:00', '2027-01-07T19:00', 'lixo'])].join('\n')
    expect(notas).toBe('#lembrete\nAVISO:2027-01-07T19:00\nAVISO:2027-01-08T12:00')
    expect(avisosDaNota(notas)).toEqual(['2027-01-07T19:00', '2027-01-08T12:00'])
    expect(textoSemMarcas(notas)).toBe('#lembrete')
  })
})

describe('textoDoAviso', () =>
{
  it('diz quando é o compromisso', () =>
  {
    expect(textoDoAviso({ at: '2027-01-07T19:00', titulo: 'Médico', date: '2027-01-08', horaMinutos: null }))
      .toEqual({ title: 'Médico', body: 'É amanhã. Se precisar separar algo, hoje é um bom dia.' })
    expect(textoDoAviso({ at: '2027-01-07T19:00', titulo: 'Dentista', date: '2027-01-08', horaMinutos: 14 * 60 }).body)
      .toBe('Amanhã às 14:00. Se precisar separar algo, hoje é um bom dia.')
    expect(textoDoAviso({ at: '2027-01-08T12:00', titulo: 'Dentista', date: '2027-01-08', horaMinutos: 14 * 60 }).body)
      .toBe('Hoje às 14:00, daqui a 2h. Só para você se organizar.')
    expect(textoDoAviso({ at: '2027-01-08T13:30', titulo: 'Dentista', date: '2027-01-08', horaMinutos: 14 * 60 }).body)
      .toBe('Hoje às 14:00, daqui a 30 min.')
    expect(textoDoAviso({ at: '2027-01-01T09:00', titulo: 'Voo', date: '2027-01-08', horaMinutos: null }).body)
      .toBe('Sex, 8 jan, daqui a 7 dias. Fica anotado para você não carregar isso de cabeça.')
  })
})

describe('a frase inteira, como na Nova entrada', () =>
{
  it('"tenho médico dia 08" vira tarefa no dia 8 e a pergunta fala da véspera', () =>
  {
    const e = parseEntrada('tenho médico dia 08', REF)
    expect(e.date).toBe('2027-01-08')
    expect(e.titulo.toLowerCase()).toBe('tenho médico')
    const s = sugerirAvisos({ texto: 'tenho médico dia 08', titulo: e.titulo, date: e.date, horaMinutos: e.horaMinutos, ref: REF })!
    expect(s.pergunta).toBe('Médico é sex, 8 jan. Quer que eu te lembre?')
    expect(rotuloAviso(s.opcoes.find((o) => o.id === 'vespera')!.at, REF)).toBe('qui, 7 jan às 19:00')
  })

  it('lê "dia 8 às 14h", "8 de janeiro" e tira o "às" do título', () =>
  {
    const a = parseEntrada('dentista dia 8 às 14h', REF)
    expect([a.titulo.toLowerCase(), a.date, a.time]).toEqual(['dentista', '2027-01-08', '14:00'])
    expect(parseEntrada('festa 8 de janeiro', REF).date).toBe('2027-01-08')
    expect(parseEntrada('prova no dia 22', REF).date).toBe('2026-12-22')
    expect(parseEntrada('fim do dia ligar pro banco', REF).date).not.toBe('2027-01-01')
  })

  it('lembrete pergunta sem repetir o "me lembra"', () =>
  {
    const s = sugerirAvisos({ texto: 'me lembra às 22h do remédio', titulo: 'me lembra do remédio', date: '2026-12-20', horaMinutos: 22 * 60, ref: REF })!
    expect(s.pergunta).toBe('Quando eu te aviso do remédio?')
  })
})
