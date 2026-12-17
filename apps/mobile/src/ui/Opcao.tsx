import { Pressable } from 'react-native'
import { Text } from './Text'
import { useTheme } from '../theme/ThemeProvider'

/** Escolha dentro de um formulário: texto, e o selecionado ganha o traço coral (regra de seleção do app). */
export function Opcao({
  label,
  ativo,
  onPress,
  accessibilityLabel,
}: {
  label: string
  ativo: boolean
  onPress: () => void
  accessibilityLabel?: string
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        minWidth: 44,
        paddingHorizontal: 4,
        alignItems: 'center',
        justifyContent: 'center',
        borderBottomWidth: 2,
        borderBottomColor: ativo ? colors.axel : 'transparent',
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </Pressable>
  )
}
