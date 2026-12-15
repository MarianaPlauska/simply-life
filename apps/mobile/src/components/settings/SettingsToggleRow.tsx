import { Pressable, View } from 'react-native'
import { Icon } from '../../ui/Icon'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  icon: keyof typeof Icon.glyphMap
  title: string
  subtitle?: string
  value?: boolean
  onValueChange?: (next: boolean) => void
  onPress?: () => void
}

/** Interruptor nativo compacto. */
function SettingsSwitch({
  value,
  onValueChange,
  label,
}: {
  value: boolean
  onValueChange: (next: boolean) => void
  label: string
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      hitSlop={6}
      style={{
        width: 48,
        height: 28,
        borderRadius: 999,
        paddingHorizontal: 3,
        justifyContent: 'center',
        alignItems: value ? 'flex-end' : 'flex-start',
        backgroundColor: value ? colors.brand : colors.hairlineStrong,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 999,
          backgroundColor: colors.onBrand,
        }}
      />
    </Pressable>
  )
}

/** Linha plana de ajuste: ícone monocromático, rótulo curto e switch (sem card nem caixa no ícone). */
export function SettingsToggleRow({
  icon,
  title,
  subtitle,
  value,
  onValueChange,
  onPress,
}: Props)
{
  const { colors } = useTheme()
  const interactive = Boolean(onPress) && onValueChange == null
  const body = (
    <>
      <Icon name={icon} size={20} color={colors.inkMuted} weight="regular" />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body">{title}</Text>
        {subtitle ? (
          <Text variant="caption" muted numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onValueChange != null ? (
        <SettingsSwitch value={Boolean(value)} onValueChange={onValueChange} label={title} />
      ) : (
        <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
      )}
    </>
  )

  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    minHeight: 52,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  }

  if (interactive)
  {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => ({ ...rowStyle, opacity: pressed ? 0.65 : 1 })}
      >
        {body}
      </Pressable>
    )
  }

  return <View style={rowStyle}>{body}</View>
}

