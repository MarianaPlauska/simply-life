import { Pressable } from 'react-native'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { useCaptureStore, type CaptureKind } from '../../store/captureStore'
import { hapticLight } from '../../lib/haptics'

/** Ação nova no cabeçalho. Só aparece quando a barra lateral substitui a barra inferior. */
export function HeaderPlus({ kind, destaque = false }: { kind: CaptureKind; destaque?: boolean })
{
  const { colors } = useTheme()
  const { showRail } = useWorkspace()
  const openCapture = useCaptureStore((s) => s.openCapture)

  if (!showRail) return null

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={kind === 'task' ? 'Nova tarefa' : 'Nova entrada'}
      onPress={() =>
      {
        hapticLight()
        openCapture(kind, null, { studio: false })
      }}
      style={{
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 22,
        backgroundColor: destaque ? colors.axelFill : 'transparent',
      }}
    >
      <Icon name="add" size={26} color={destaque ? colors.axelOnFill : colors.ink} />
    </Pressable>
  )
}
