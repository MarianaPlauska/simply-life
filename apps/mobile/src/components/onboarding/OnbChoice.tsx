import { View } from 'react-native'
import { Text, PressableScale, Icon, type IconName } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  title: string
  hint?: string
  icon?: IconName
  selected: boolean
  onPress: () => void
  /** checkbox = escolha múltipla; radio = uma só */
  kind?: 'checkbox' | 'radio'
  /** Ocupa metade da linha (grade de 2) */
  half?: boolean
}

/**
 * Opção das boas-vindas e de Preferências: uma linha com divisória, sem caixa.
 * Selecionada: ícone e marca em tinta da marca (petróleo no claro, menta no escuro), sem coral.
 */
export function OnbChoice({ title, hint, icon, selected, onPress, kind = 'checkbox', half }: Props)
{
  const { colors, mode } = useTheme()
  const accent = mode === 'dark' ? colors.brandInk : colors.brand
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={title}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        ...(half ? { flexBasis: '46%', flexGrow: 1 } : null),
      }}
    >
      {icon ? <Icon name={icon} size={20} color={selected ? accent : colors.inkMuted} /> : null}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant={selected ? 'bodyStrong' : 'body'}>{title}</Text>
        {hint ? (
          <Text variant="caption" muted>
            {hint}
          </Text>
        ) : null}
      </View>
      <Icon
        name={kind === 'radio' ? (selected ? 'checkmark-circle' : 'ellipse-outline') : selected ? 'checkbox' : 'square-outline'}
        size={22}
        color={selected ? accent : colors.inkFaint}
      />
    </PressableScale>
  )
}
