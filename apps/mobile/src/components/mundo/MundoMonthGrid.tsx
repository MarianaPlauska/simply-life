import { Pressable, View, useWindowDimensions } from 'react-native'
import { addDaysIso, mondayOfIso, todayIso, type BlocoOcorrencia, type CalendarEvent } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** Primeiro dia da grade do mês (a segunda-feira da semana do dia 1) e o último (6 semanas). */
export function gradeDoMes(diaDoMes: string): { from: string; to: string }
{
  const from = mondayOfIso(`${diaDoMes.slice(0, 7)}-01`)
  return { from, to: addDaysIso(from, 41) }
}

/**
 * Meu Mundo, Mês: 6 semanas, cada dia com o que tem (blocos, tarefas e agenda de fora).
 * No celular só a contagem; com espaço, os dois primeiros nomes. Tocar abre o dia.
 */
export function MundoMonthGrid({
  diaDoMes,
  ocorrencias,
  events,
  onPressDay,
}: {
  diaDoMes: string
  ocorrencias: BlocoOcorrencia[]
  events: CalendarEvent[]
  onPressDay: (dia: string) => void
})
{
  const { colors } = useTheme()
  const largo = useWindowDimensions().width >= 700
  const { from } = gradeDoMes(diaDoMes)
  const mes = diaDoMes.slice(0, 7)
  const hoje = todayIso()

  const porDia = new Map<string, string[]>()
  for (const o of ocorrencias)
  {
    if (o.status === 'feito') continue
    porDia.set(o.dia, [...(porDia.get(o.dia) ?? []), o.bloco.titulo])
  }
  for (const e of events)
  {
    porDia.set(e.date, [...(porDia.get(e.date) ?? []), e.titulo])
  }

  const semanas = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (__, d) => addDaysIso(from, w * 7 + d)))

  return (
    <View>
      <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        {SEMANA.map((s) => (
          <Text key={s} variant="micro" color={colors.inkMuted} style={{ flex: 1, textAlign: 'center', paddingVertical: 6 }}>{s}</Text>
        ))}
      </View>
      {semanas.map((semana) => (
        <View key={semana[0]} style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          {semana.map((dia) =>
          {
            const itens = porDia.get(dia) ?? []
            const fora = dia.slice(0, 7) !== mes
            const ehHoje = dia === hoje
            return (
              <Pressable
                key={dia}
                accessibilityRole="button"
                accessibilityLabel={`Dia ${Number(dia.slice(8))}: ${itens.length ? `${itens.length} ${itens.length === 1 ? 'coisa' : 'coisas'}` : 'livre'}`}
                onPress={() => onPressDay(dia)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: largo ? 84 : 56,
                  paddingVertical: 6,
                  paddingHorizontal: 4,
                  gap: 3,
                  opacity: pressed ? 0.6 : fora ? 0.45 : 1,
                })}
              >
                <View style={{ alignSelf: largo ? 'flex-start' : 'center', borderBottomWidth: 2, borderBottomColor: ehHoje ? colors.axelFill : 'transparent' }}>
                  <Text variant="caption" color={colors.ink} style={{ fontVariant: ['tabular-nums'], fontFamily: ehHoje ? 'Lexend_600SemiBold' : undefined }}>
                    {Number(dia.slice(8))}
                  </Text>
                </View>
                {largo ? (
                  <>
                    {itens.slice(0, 2).map((t, i) => (
                      <Text key={i} variant="micro" color={colors.inkMuted} numberOfLines={1}>{t}</Text>
                    ))}
                    {itens.length > 2 ? <Text variant="micro" color={colors.inkFaint}>+{itens.length - 2}</Text> : null}
                  </>
                ) : itens.length ? (
                  <Text variant="micro" color={colors.inkMuted} style={{ textAlign: 'center', fontVariant: ['tabular-nums'] }}>{itens.length}</Text>
                ) : null}
              </Pressable>
            )
          })}
        </View>
      ))}
    </View>
  )
}
