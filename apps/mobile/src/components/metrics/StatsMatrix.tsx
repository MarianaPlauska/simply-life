import { StyleSheet, View } from 'react-native'
import type { BinaryStat } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAccents } from '../../theme/useAccents'

type Props = {
  rows: BinaryStat[]
}

/** Tabela compacta: o que foi feito e o que ficou para outro dia (sem cor de alerta). */
export function StatsMatrix({ rows }: Props)
{
  const { colors, space } = useTheme()
  const accents = useAccents()
  const visible = rows.filter((r) => r.done + r.missed > 0 || r.id === 'tasks')

  return (
    <View style={{ gap: space.sm, paddingVertical: space.md }}>
      <Text variant="section" style={{ fontSize: 16 }}>
        Estatísticas
      </Text>
      <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
        <View style={{ flex: 1.2 }} />
        <Text variant="micro" muted style={{ flex: 1, textAlign: 'right' }}>
          Feito
        </Text>
        <Text variant="micro" muted style={{ flex: 1, textAlign: 'right' }}>
          Ficou para depois
        </Text>
      </View>
      {visible.map((row) => (
        <View
          key={row.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: 36,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colors.hairline,
            paddingTop: 8,
          }}
        >
          <Text variant="bodyStrong" style={{ flex: 1.2, fontSize: 14 }}>
            {row.label}
          </Text>
          <Text
            variant="bodyStrong"
            color={accents.data}
            style={{ flex: 1, textAlign: 'right', fontSize: 16 }}
          >
            {row.done}
          </Text>
          <Text
            variant="body"
            color={colors.inkMuted}
            style={{ flex: 1, textAlign: 'right', fontSize: 16 }}
          >
            {row.missed}
          </Text>
        </View>
      ))}
    </View>
  )
}
