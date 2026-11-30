import { View } from 'react-native'
import type { TimeTriad } from '@simply-life/shared'
import { Card, FinanceDonut, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAccents } from '../../theme/useAccents'

type Props = {
  triad: TimeTriad
}

/** Donut + legenda da tríade de tempo (concluído / no prazo / atrasado). */
export function TimeTriadCard({ triad }: Props)
{
  const { colors, space } = useTheme()
  const accents = useAccents()
  const total = triad.done + triad.onTime + triad.late
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  const segments = [
    { color: accents.data, value: triad.done, label: 'Concluído' },
    { color: accents.data2, value: triad.onTime, label: 'No prazo' },
    { color: colors.inkFaint, value: triad.late, label: 'Passou da data' },
  ].filter((s) => s.value > 0)

  const legend = [
    { color: accents.data, label: 'Concluído', value: triad.done, pct: pct(triad.done) },
    { color: accents.data2, label: 'No prazo', value: triad.onTime, pct: pct(triad.onTime) },
    { color: colors.inkFaint, label: 'Passou da data', value: triad.late, pct: pct(triad.late) },
  ]

  return (
    <Card tone="elevated" style={{ gap: space.md, padding: 20 }}>
      <Text variant="section" style={{ fontSize: 16 }}>
        Tríade do tempo
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <FinanceDonut
          segments={segments.length > 0 ? segments : [{ color: colors.hairline, value: 1 }]}
          centerLabel="itens"
          centerValue={String(total)}
          size={132}
          strokeWidth={12}
        />
        <View style={{ flex: 1, gap: 12 }}>
          {legend.map((row) => (
            <View key={row.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: row.color,
                }}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="caption" numberOfLines={1}>
                  {row.label}
                </Text>
                <Text variant="micro" muted>
                  {row.value} · {row.pct}%
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Card>
  )
}
