import { Pressable } from 'react-native'
import { Icon } from './Icon'
import { useTheme } from '../theme/ThemeProvider'

/**
 * Botão de fechar do app inteiro: só o X, sem círculo nem borda (nada de caixa atrás de ícone).
 * A cor de "dispensar" (ameixa) aparece no toque, como confirmação de que você está saindo.
 */
export function CloseButton({
  onPress,
  label = 'Fechar',
  size = 40,
}: {
  onPress: () => void
  label?: string
  size?: number
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={{
        width: Math.max(size, 44),
        height: Math.max(size, 44),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {({ pressed }) => (
        <Icon name="close" size={22} color={pressed ? colors.dismiss : colors.inkMuted} />
      )}
    </Pressable>
  )
}
