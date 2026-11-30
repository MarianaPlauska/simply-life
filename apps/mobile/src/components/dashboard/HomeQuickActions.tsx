import { Platform, ScrollView, View } from 'react-native'
import { Icon } from '../../ui/Icon'
import { Text, PressableScale } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

export type HomeShortcut = {
  id: string
  label: string
  value?: string
  icon: keyof typeof Icon.glyphMap
  /** Cor da área (água, humor, tarefas). Sem ela, o círculo fica no cobre. */
  tint?: string
  /** Ícone sobre o círculo. Padrão: tinta que contrasta com a cor da área. */
  iconColor?: string
  onPress: () => void
}

/** Fileira de atalhos no estilo das categorias de app de entrega: rola na horizontal. */
export function HomeQuickActions({ actions }: { actions: HomeShortcut[] })
{
  const { colors } = useTheme()
  if (actions.length === 0)
  {
    return null
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={Platform.OS === 'web' ? ({ scrollSnapType: 'x proximity' } as object) : undefined}
      contentContainerStyle={{ gap: 12, paddingHorizontal: 4, paddingBottom: 4 }}
    >
      {actions.map((a) => (
        <PressableScale
          key={a.id}
          onPress={a.onPress}
          accessibilityRole="button"
          accessibilityLabel={a.value ? `${a.label} ${a.value}` : a.label}
          style={{ width: 76, alignItems: 'center' }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 999,
              backgroundColor: a.tint ?? colors.axelMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name={a.icon} size={22} color={a.iconColor ?? (a.tint ? colors.glyphInk : colors.ink)} />
            {a.value ? (
              <View
                style={{
                  position: 'absolute',
                  bottom: -7,
                  minWidth: 22,
                  height: 16,
                  paddingHorizontal: 4,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.elevated,
                  borderWidth: 1,
                  borderColor: colors.hairline,
                }}
              >
                <Text variant="micro" numberOfLines={1} style={{ fontSize: 10, lineHeight: 12, fontWeight: '700' }}>
                  {a.value}
                </Text>
              </View>
            ) : null}
          </View>
          <Text
            variant="micro"
            muted
            numberOfLines={2}
            style={{ fontSize: 12, textAlign: 'center', fontWeight: '600', lineHeight: 14, marginTop: 12, minHeight: 28, maxWidth: '100%' }}
          >
            {a.label}
          </Text>
        </PressableScale>
      ))}
    </ScrollView>
  )
}
