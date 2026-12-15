import { Pressable, View } from 'react-native'
import { CALM_EXERCISES } from '@simply-life/shared'
import { Text, Icon, type IconName } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

const ICONS: Record<string, IconName> = {
  box_breathing: 'pulse',
  grounding_54321: 'leaf-outline',
  sobrecarga: 'volume-mute',
}

/** Guias curtos de "Acalmar agora", em lista plana sem cards nem caixas coloridas. */
export function CalmExerciseList({ onPick }: { onPick: (route: string) => void })
{
  const { colors } = useTheme()

  return (
    <View>
      {CALM_EXERCISES.map((ex, idx) => (
        <Pressable
          key={ex.id}
          accessibilityRole="button"
          accessibilityLabel={`${ex.title}, ${ex.durationMin} minutos`}
          onPress={() => onPick(ex.route)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 52,
            paddingVertical: 10,
            borderTopWidth: idx > 0 ? 1 : 0,
            borderTopColor: colors.hairline,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name={ICONS[ex.id] ?? 'leaf-outline'} size={20} color={colors.inkMuted} weight="regular" />
          <Text variant="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
            {ex.title}
          </Text>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            {ex.durationMin} min
          </Text>
          <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
        </Pressable>
      ))}
    </View>
  )
}

