import { Linking, Pressable, View } from 'react-native'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'

const CVV_NUMBER = '188'

/** Apoio em crise — sempre visível em Saúde. */
export function CrisisSupportCard({ compact = false }: { compact?: boolean })
{
  const { colors, space } = useTheme()

  const callCvv = () =>
  {
    void Linking.openURL(`tel:${CVV_NUMBER}`).catch(() =>
    {
      /* web pode bloquear tel: */
    })
  }

  return (
    <View
      style={{
        gap: compact ? 8 : space.xs,
        paddingVertical: space.sm,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <Icon name="call" size={18} color={colors.inkMuted} />
          <Text variant="bodyStrong">Apoio 24h</Text>
        </View>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          CVV {CVV_NUMBER} · SAMU 192
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Ligar ${CVV_NUMBER}`}
          onPress={callCvv}
          hitSlop={6}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="call-outline" size={16} color={colors.brandInk} />
          <Text variant="label" color={colors.brandInk} style={{ fontVariant: ['tabular-nums'] }}>
            Ligar {CVV_NUMBER}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Site do CVV"
          onPress={() => void Linking.openURL('https://www.cvv.org.br')}
          hitSlop={6}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="globe-outline" size={16} color={colors.inkMuted} />
          <Text variant="label" color={colors.inkMuted}>
            Site do CVV
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

