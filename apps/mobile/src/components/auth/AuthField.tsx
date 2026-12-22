import { useState, type ReactNode } from 'react'
import { TextInput, View, type TextInputProps, type TextStyle } from 'react-native'
import { Icon } from '../../ui/Icon'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = TextInputProps & {
  label: string
  error?: string
  leadingIcon: keyof typeof Icon.glyphMap
  trailing?: ReactNode
  compact?: boolean
}

/** Campo de autenticação - label, ícone à esquerda e slot trailing (ex.: Mostrar/Ocultar) */
export function AuthField({
  label,
  error,
  leadingIcon,
  trailing,
  compact = false,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props)
{
  const { colors } = useTheme()
  const [focused, setFocused] = useState(false)

  return (
    <View style={{ gap: compact ? 4 : 6 }}>
      <Text variant="label" color={colors.inkMuted}>
        {label}
      </Text>
      <View
        style={{
          minHeight: 44,
          borderBottomWidth: focused || error ? 2 : 1,
          borderBottomColor: error
            ? colors.danger
            : focused
              ? colors.ink
              : colors.hairlineStrong,
          flexDirection: 'row',
          alignItems: 'center',
          paddingRight: trailing ? 0 : 4,
          gap: 10,
        }}
      >
        <Icon
          name={leadingIcon}
          size={18}
          color={colors.inkMuted}
        />
        <TextInput
          placeholderTextColor={colors.inkFaint}
          onFocus={(e) =>
          {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) =>
          {
            setFocused(false)
            onBlur?.(e)
          }}
          style={[
            {
              flex: 1,
              minHeight: 42,
              fontSize: compact ? 15 : 16,
              fontFamily: 'Lexend_400Regular',
              color: colors.ink,
              // web: o preenchimento automático do navegador pinta o texto de preto
              WebkitTextFillColor: colors.ink,
              caretColor: colors.ink,
              paddingVertical: 0,
            } as TextStyle,
            style,
          ]}
          {...rest}
        />
        {trailing}
      </View>
      {error ? (
        <Text variant="caption" color={colors.danger}>
          {error}
        </Text>
      ) : null}
    </View>
  )
}
