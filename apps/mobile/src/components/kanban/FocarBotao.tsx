import { Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { openFocusForTask } from '../../lib/openFocus'

/** Play discreto na linha da tarefa: abre o foco já nela. */
export function FocarBotao({ taskId }: { taskId: string })
{
  const { colors } = useTheme()
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Focar"
      onPress={(e) =>
      {
        e.stopPropagation()
        openFocusForTask(router, taskId)
      }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.5 : 0.8,
      })}
    >
      <Icon name="play" weight="regular" size={18} color={colors.inkMuted} />
    </Pressable>
  )
}
