import { Pressable } from 'react-native'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useCaptureStore, type CaptureKind } from '../../store/captureStore'
import { hapticLight } from '../../lib/haptics'

/** Ação nova no cabeçalho. A barra inferior fica só com as abas. */
export function HeaderPlus({ kind }: { kind: CaptureKind })
{
  const { colors } = useTheme()
  const openCapture = useCaptureStore((s) => s.openCapture)

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Nova entrada"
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
      }}
    >
      <Icon name="add" size={26} color={colors.ink} />
    </Pressable>
  )
}
